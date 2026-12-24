const names = new Intl.DisplayNames(['ar'], { type: 'region', fallback: 'none' }), list = [];
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
for (const a of A) for (const b of A) {
  const c = a + b, n = names.of(c);
  if (n && !['EU','EZ','UN','QO','XA','XB','ZZ'].includes(c) && Intl.getCanonicalLocales('und-' + c)[0] === 'und-' + c) list.push([c, n]);
}
$('#country').innerHTML = '<option value="">اختر</option>' + list.sort((x, y) => x[1].localeCompare(y[1], 'ar')).map(([c, n]) => `<option value="${c}">${n}</option>`).join('');
ready.then(() => {
  if (!need(false)) return;
  if (profile) return location.replace('profile.html');
  if (location.search) $('#ok').textContent = 'تم إنشاء حسابك بنجاح.';
});
$('form').onsubmit = async e => {
  e.preventDefault(); await ready;
  try {
    const f = $('#photo').files[0];
    const { error } = await db.from('profiles').insert({ id: user.id, first_name: $('#first').value.trim(), last_name: $('#last').value.trim(), username: $('#username').value, country: $('#country').value, phone: $('#phone').value.trim() || null, avatar_path: f ? await upload(f, 'avatar') : null });
    if (error) return say(error.code === '23505' ? 'اسم المستخدم محجوز' : 'تحقّق من البيانات');
    location.href = 'index.html';
  } catch (x) { say(x.message); }
};
