import { createClient } from '@supabase/supabase-js';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
const env = process.env;
const URL_ = 'https://wukxbjouzagzwjahdinc.supabase.co';
const KEY = 'sb_publishable_JK6DgYG3injKmbuGS93J9w_xIp-Q2HD';
const reply = (body, status = 200) => Response.json(body, { status });

export default async req => {
  const auth = req.headers.get('authorization') || '';
  const db = createClient(URL_, KEY, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await db.auth.getUser(auth.replace('Bearer ', ''));
  if (!user) return reply({ error: 'سجّل الدخول' }, 401);
  const { action, room, user: target } = await req.json();
  const { data: members, error } = await db.rpc('room_members_list', { p_room: room });
  const me = members?.find(m => m.user_id === user.id);
  if (error || !me) return reply({ error: 'لست عضواً في الغرفة' }, 403);

  if (action === 'token') {
    const at = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, { identity: user.id, ttl: '2m' });
    at.addGrant({ roomJoin: true, room, canPublish: !me.admin_muted, canSubscribe: true });
    return reply({ url: env.LIVEKIT_URL, token: await at.toJwt(), muted: me.admin_muted });
  }
  const service = new RoomServiceClient(env.LIVEKIT_URL.replace(/^ws/, 'http'), env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
  // قاعدة البيانات هي التي تتحقق أن المستدعي هو المشرف
  const res = action === 'kick'
    ? await db.rpc('kick_member', { p_room: room, p_user: target })
    : await db.rpc('set_admin_mute', { p_room: room, p_user: target, p_muted: action === 'mute' });
  if (res.error) return reply({ error: 'غير مسموح' }, 403);
  try {
    if (action === 'kick') await service.removeParticipant(room, target);
    else await service.updateParticipant(room, target, undefined, { canPublish: action !== 'mute', canSubscribe: true });
  } catch { /* العضو غير متصل بالصوت */ }
  return reply({ ok: true });
};
