function show() {
  const p = profile, country = new Intl.DisplayNames(['ar'], { type: 'region' }).of(p.country);
  const flag = String.fromCodePoint(...[...p.country].map(c => 127397 + c.charCodeAt(0)));
  $('#info').innerHTML = avatar(p) + [['الاسم', p.first_name + ' ' + p.last_name], ['المستخدم', '@' + p.username], ['البريد', user.email], ['الدولة', flag + ' ' + country], ['الهاتف', p.phone]]
    .filter(x => x[1]).map(([k, v]) => `<p><span class="muted">${k}:</span> <bdi>${esc(v)}</bdi></p>`).join('');
  $('#remove').hidden = !p.avatar_path;
}
async function setAvatar(path) {
  const old = profile.avatar_path;
  const { error } = await db.from('profiles').update({ avatar_path: path }).eq('id', user.id);
  if (error) return say('تعذّر الحفظ');
  if (old) await db.storage.from('images').remove([old]);
  profile.avatar_path = path; show(); say('تم الحفظ');
}
ready.then(() => need() && show());
$('#photo').onchange = async e => { try { await setAvatar(await upload(e.target.files[0], 'avatar')); } catch (x) { say(x.message); } };
$('#remove').onclick = () => setAvatar(null);
