const store = localStorage.getItem('gz_temp') ? sessionStorage : localStorage;
const db = supabase.createClient(GZ.url, GZ.key, { auth: { storage: {
  getItem: k => sessionStorage.getItem(k) || localStorage.getItem(k),
  setItem: (k, v) => (localStorage.getItem('gz_temp') ? sessionStorage : localStorage).setItem(k, v),
  removeItem: k => { sessionStorage.removeItem(k); localStorage.removeItem(k); }
} } });
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const icons = () => lucide.createIcons();
const say = t => { $('#msg').textContent = t; };
const imageUrl = p => db.storage.from('images').getPublicUrl(p).data.publicUrl;
// مصدر واحد للصورة الرمزية في كل المنصة
const avatar = u => u.avatar_path
  ? `<img class="avatar" src="${esc(imageUrl(u.avatar_path))}" alt="">`
  : `<span class="avatar">${esc([...(u.first_name || '?')][0].toUpperCase())}</span>`;
let user = null, profile = null;
async function upload(file, prefix) {
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 2e6) throw new Error('الصورة يجب أن تكون PNG أو JPG أو WEBP وبحجم أقل من 2MB');
  const path = `${user.id}/${prefix}-${crypto.randomUUID()}`;
  const { error } = await db.storage.from('images').upload(path, file, { contentType: file.type });
  if (error) throw new Error('تعذّر رفع الصورة');
  return path;
}
async function api(body) {
  const { data } = await db.auth.getSession();
  const r = await fetch('/.netlify/functions/room', { method: 'POST', headers: { Authorization: 'Bearer ' + data.session?.access_token }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'تعذّر الاتصال بخادم الغرف');
  return j;
}
const ready = (async () => {
  user = (await db.auth.getSession()).data.session?.user || null;
  if (user) profile = (await db.from('profiles').select('*').eq('id', user.id).maybeSingle()).data;
  const link = (h, i, t) => `<a href="${h}"><i data-lucide="${i}"></i><span>${t}</span></a>`;
  document.body.insertAdjacentHTML('afterbegin', `<nav>${link('index.html','house','الرئيسية')}${link('rooms.html','mic','الغرف')}${user
    ? link('profile.html','user','حسابي') + '<button id="logout"><i data-lucide="log-out"></i><span>خروج</span></button>'
    : link('login.html','log-in','لديّ حساب') + link('signup.html','user-plus','حساب جديد')}</nav>`);
  if (user) $('#logout').onclick = async () => {
    await db.rpc('leave_all');
    await db.auth.signOut();
    location.href = 'login.html';
  };
  document.querySelectorAll('.eye').forEach(b => b.onclick = () => {
    const i = b.previousElementSibling, show = i.type === 'password';
    i.type = show ? 'text' : 'password';
    b.setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
    b.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}"></i>`; icons();
  });
  icons();
})();
// حماية الصفحات (الحماية الحقيقية في قاعدة البيانات)
function need(complete = true) {
  if (!user) location.replace('login.html');
  else if (complete && !profile) location.replace('complete-profile.html');
  else return true;
  return false;
}
