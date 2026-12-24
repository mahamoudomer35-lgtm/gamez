create extension if not exists pgcrypto with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  first_name text not null check (length(trim(first_name)) between 1 and 40),
  last_name text not null check (length(trim(last_name)) between 1 and 40),
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  country text not null check (country ~ '^[A-Z]{2}$'),
  phone text check (length(phone) <= 20),
  avatar_path text check (avatar_path like id::text || '/%'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 40),
  image_path text,
  is_private boolean not null,
  password_hash text,
  created_at timestamptz not null default now()
);
create table public.room_members (
  room_id uuid references public.rooms on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  joined_at timestamptz not null default clock_timestamp(),
  is_admin boolean not null default false,
  was_admin boolean not null default false,
  admin_muted boolean not null default false,
  primary key (room_id, user_id)
);
create unique index one_admin on public.room_members (room_id) where is_admin;
-- الحظر والكتم يبقيان حتى لو غادر العضو
create table public.room_bans (room_id uuid references public.rooms on delete cascade, user_id uuid, primary key (room_id, user_id));
create table public.room_mutes (room_id uuid references public.rooms on delete cascade, user_id uuid, primary key (room_id, user_id));
create table public.join_attempts (user_id uuid, at timestamptz default now());

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_bans enable row level security;
alter table public.room_mutes enable row level security;
alter table public.join_attempts enable row level security;
revoke all on public.profiles, public.rooms, public.room_members, public.room_bans, public.room_mutes, public.join_attempts from anon, authenticated;
grant select, insert on public.profiles to authenticated;
grant update (avatar_path) on public.profiles to authenticated;
grant select on public.room_members to service_role;
create policy own_read on public.profiles for select using (id = auth.uid());
create policy own_insert on public.profiles for insert with check (id = auth.uid());
create policy own_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create function public.touch() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create trigger touch before update on public.profiles for each row execute function public.touch();

create function public.list_rooms() returns table (id uuid, name text, image_path text, is_private boolean, members bigint)
language sql security definer set search_path = public as $$
  select r.id, r.name, r.image_path, r.is_private, count(m.user_id) from rooms r join room_members m on m.room_id = r.id group by r.id order by r.created_at desc $$;

create function public.create_room(p_name text, p_image text, p_private boolean, p_password text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare rid uuid;
begin
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'profile incomplete'; end if;
  if p_private and coalesce(length(p_password), 0) < 4 then raise exception 'password required'; end if;
  if p_image is not null and p_image not like auth.uid()::text || '/%' then raise exception 'bad image'; end if;
  if (select count(*) from room_members where user_id = auth.uid()) >= 5 then raise exception 'too many rooms'; end if;
  insert into rooms (name, image_path, is_private, password_hash)
    values (p_name, p_image, p_private, case when p_private then crypt(p_password, gen_salt('bf')) end) returning id into rid;
  insert into room_members (room_id, user_id, is_admin, was_admin) values (rid, auth.uid(), true, true);
  return rid;
end $$;

create function public.join_room(p_room uuid, p_password text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare r rooms;
begin
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'profile incomplete'; end if;
  select * into r from rooms where id = p_room for update;
  if not found then return 'gone'; end if;
  if exists (select 1 from room_bans where room_id = p_room and user_id = auth.uid()) then return 'banned'; end if;
  if exists (select 1 from room_members where room_id = p_room and user_id = auth.uid()) then return 'ok'; end if;
  if r.is_private then
    if (select count(*) from join_attempts where user_id = auth.uid() and at > now() - interval '10 minutes') >= 10 then return 'rate'; end if;
    if crypt(coalesce(p_password, ''), r.password_hash) <> r.password_hash then
      insert into join_attempts (user_id) values (auth.uid()); return 'bad_password';
    end if;
  end if;
  insert into room_members (room_id, user_id, admin_muted)
    values (p_room, auth.uid(), exists (select 1 from room_mutes where room_id = p_room and user_id = auth.uid()));
  return 'ok';
end $$;

-- داخلية: المغادرة ونقل الإشراف وإغلاق الغرفة الفارغة
create function public.drop_member(p_room uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m room_members;
begin
  perform 1 from rooms where id = p_room for update;
  delete from room_members where room_id = p_room and user_id = p_user returning * into m;
  if not found then return; end if;
  if m.was_admin then insert into room_bans values (p_room, p_user) on conflict do nothing; end if;
  if not exists (select 1 from room_members where room_id = p_room) then delete from rooms where id = p_room;
  elsif m.is_admin then
    update room_members set is_admin = true, was_admin = true, admin_muted = false
    where room_id = p_room and user_id = (select user_id from room_members where room_id = p_room order by joined_at limit 1);
    delete from room_mutes where room_id = p_room and user_id in (select user_id from room_members where room_id = p_room and is_admin);
  end if;
end $$;
create function public.leave_room(p_room uuid) returns void language sql security definer set search_path = public as $$ select drop_member(p_room, auth.uid()) $$;
create function public.leave_all() returns void language sql security definer set search_path = public as $$ select drop_member(room_id, auth.uid()) from room_members where user_id = auth.uid() $$;

create function public.assert_admin(p_room uuid, p_target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from rooms where id = p_room for update;
  if p_target = auth.uid()
    or not exists (select 1 from room_members where room_id = p_room and user_id = auth.uid() and is_admin)
    or not exists (select 1 from room_members where room_id = p_room and user_id = p_target)
  then raise exception 'not allowed'; end if;
end $$;
create function public.kick_member(p_room uuid, p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin(p_room, p_user);
  insert into room_bans values (p_room, p_user) on conflict do nothing;
  perform drop_member(p_room, p_user);
end $$;
create function public.set_admin_mute(p_room uuid, p_user uuid, p_muted boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin(p_room, p_user);
  update room_members set admin_muted = p_muted where room_id = p_room and user_id = p_user;
  if p_muted then insert into room_mutes values (p_room, p_user) on conflict do nothing;
  else delete from room_mutes where room_id = p_room and user_id = p_user; end if;
end $$;
create function public.transfer_admin(p_room uuid, p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin(p_room, p_user);
  update room_members set is_admin = false where room_id = p_room and user_id = auth.uid();
  update room_members set is_admin = true, was_admin = true, admin_muted = false where room_id = p_room and user_id = p_user;
  delete from room_mutes where room_id = p_room and user_id = p_user;
end $$;
create function public.room_members_list(p_room uuid)
returns table (room_name text, user_id uuid, first_name text, username text, country text, avatar_path text, is_admin boolean, admin_muted boolean)
language sql security definer set search_path = public as $$
  select r.name, p.id, p.first_name, p.username, p.country, p.avatar_path, m.is_admin, m.admin_muted
  from room_members m join profiles p on p.id = m.user_id join rooms r on r.id = m.room_id
  where m.room_id = p_room and exists (select 1 from room_members x where x.room_id = p_room and x.user_id = auth.uid())
  order by m.joined_at $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.list_rooms() to anon, authenticated;
grant execute on function public.create_room(text,text,boolean,text), public.join_room(uuid,text), public.leave_room(uuid), public.leave_all(), public.kick_member(uuid,uuid), public.set_admin_mute(uuid,uuid,boolean), public.transfer_admin(uuid,uuid), public.room_members_list(uuid) to authenticated;
grant execute on function public.drop_member(uuid,uuid) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', true, 2000000, array['image/png','image/jpeg','image/webp']);
create policy gz_upload on storage.objects for insert to authenticated with check (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy gz_select on storage.objects for select to authenticated using (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy gz_delete on storage.objects for delete to authenticated using (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
