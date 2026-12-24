const id = new URLSearchParams(location.search).get('id');
const room = new LivekitClient.Room();
let members = [], last = '';
const out = () => { room.disconnect(); location.replace('rooms.html'); };
function micButton() {
  const me = members.find(m => m.user_id === user.id), on = room.localParticipant.isMicrophoneEnabled;
  $('#mic').disabled = !!me?.admin_muted;
  $('#mic').innerHTML = `<i data-lucide="${on ? 'mic' : 'mic-off'}"></i>${me?.admin_muted ? 'كتمك المشرف' : on ? 'كتم الميكروفون' : 'تشغيل الميكروفون'}`;
  icons();
}
async function refresh() {
  const { data, error } = await db.rpc('room_members_list', { p_room: id });
  if (error) return;
  if (!data.some(m => m.user_id === user.id)) return out();
  members = data;
  const snap = JSON.stringify(data);
  if (snap !== last) {
    last = snap; $('#title').textContent = data[0].room_name;
    const admin = data.find(m => m.user_id === user.id).is_admin;
    const b = (act, m, icon, text) => `<button class="ghost" data-act="${act}" data-user="${m.user_id}" aria-label="${text}" title="${text}"><i data-lucide="${icon}"></i></button>`;
    $('#members').innerHTML = data.map(m => `<li>${avatar(m)}<bdi>${esc(m.first_name)} @${esc(m.username)}</bdi>${m.is_admin ? '<i data-lucide="star" aria-label="المشرف"></i>' : ''}${m.admin_muted ? '<i data-lucide="mic-off" aria-label="مكتوم"></i>' : ''}<span class="actions">${admin && m.user_id !== user.id
      ? b(m.admin_muted ? 'unmute' : 'mute', m, m.admin_muted ? 'mic' : 'mic-off', m.admin_muted ? 'رفع الكتم' : 'كتم') + b('transfer', m, 'star', 'نقل الإشراف') + b('kick', m, 'user-x', 'طرد') : ''}</span></li>`).join('');
  }
  micButton();
}
$('#members').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  const { act, user: target } = b.dataset;
  if (act === 'kick' && !confirm('طرد العضو نهائياً من الغرفة؟')) return;
  try {
    if (act === 'transfer') { const { error } = await db.rpc('transfer_admin', { p_room: id, p_user: target }); if (error) throw error; }
    else await api({ action: act, room: id, user: target });
    refresh();
  } catch (x) { say(x.message); }
};
$('#mic').onclick = async () => {
  try { await room.localParticipant.setMicrophoneEnabled(!room.localParticipant.isMicrophoneEnabled); }
  catch { say('اسمح للمتصفح باستخدام الميكروفون'); }
  micButton();
};
$('#leave').onclick = async () => { await db.rpc('leave_room', { p_room: id }); out(); };
$('#audio').onclick = () => room.startAudio();
const E = LivekitClient.RoomEvent;
room.on(E.TrackSubscribed, t => $('#sounds').append(t.attach()))
  .on(E.TrackUnsubscribed, t => t.detach().forEach(x => x.remove()))
  .on(E.AudioPlaybackStatusChanged, () => $('#audio').hidden = room.canPlaybackAudio)
  .on(E.ParticipantPermissionsChanged, refresh);
ready.then(async () => {
  if (!need()) return;
  await refresh(); setInterval(refresh, 3000);
  try {
    const t = await api({ action: 'token', room: id });
    await room.connect(t.url, t.token);
    if (!t.muted) await room.localParticipant.setMicrophoneEnabled(true);
  } catch (x) { say(x.message); }
  micButton();
});
