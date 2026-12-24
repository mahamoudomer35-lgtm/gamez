// LiveKit يبلغنا بانقطاع الأعضاء: الانقطاع = مغادرة
import { createClient } from '@supabase/supabase-js';
import { WebhookReceiver, RoomServiceClient } from 'livekit-server-sdk';
const env = process.env;

export default async req => {
  let e;
  try { e = await new WebhookReceiver(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET).receive(await req.text(), req.headers.get('authorization')); }
  catch { return new Response('unauthorized', { status: 401 }); }
  const room = e.room?.name, user = e.participant?.identity;
  const db = createClient('https://wukxbjouzagzwjahdinc.supabase.co', env.SUPABASE_SERVICE_ROLE_KEY);
  if (e.event === 'participant_left' && e.participant.disconnectReason !== 2) // 2 = نفس المستخدم من نافذة أخرى
    await db.rpc('drop_member', { p_room: room, p_user: user });
  if (e.event === 'participant_joined') {
    const { data, error } = await db.from('room_members').select('admin_muted').match({ room_id: room, user_id: user }).maybeSingle();
    if (error) return new Response('error', { status: 500 });
    const lk = new RoomServiceClient(env.LIVEKIT_URL.replace(/^ws/, 'http'), env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
    if (!data) await lk.removeParticipant(room, user);
    else if (data.admin_muted) await lk.updateParticipant(room, user, undefined, { canPublish: false, canSubscribe: true });
  }
  return new Response('ok');
};
