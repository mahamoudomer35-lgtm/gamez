$('#type').onchange = e => { const p = e.target.value === 'private'; $('#passbox').hidden = !p; $('#roompass').required = p; };
async function load() {
  const { data, error } = await db.rpc('list_rooms');
  if (error) return say('تعذّر تحميل الغرف');
  $('#list').innerHTML = data.map(r => `<div class="card"><img class="cover" src="${esc(r.image_path ? imageUrl(r.image_path) : 'assets/room.svg')}" alt=""><h2>${esc(r.name)}</h2><p class="muted row">${r.is_private ? '<i data-lucide="lock"></i>خاصة' : 'عامة'}، الأعضاء: ${r.members}</p><button data-id="${r.id}" data-private="${r.is_private}">انضمام</button></div>`).join('') || '<p>لا توجد غرف بعد. أنشئ أول غرفة.</p>';
  icons();
}
$('#list').onclick = async e => {
  const b = e.target.closest('button'); if (!b || !need()) return;
  let pass = null;
  if (b.dataset.private === 'true') { pass = prompt('كلمة مرور الغرفة'); if (pass === null) return; }
  const { data, error } = await db.rpc('join_room', { p_room: b.dataset.id, p_password: pass });
  if (data === 'ok') location.href = 'room.html?id=' + b.dataset.id;
  else alert({ banned: 'لا يمكنك العودة إلى هذه الغرفة', bad_password: 'كلمة المرور غير صحيحة', rate: 'محاولات كثيرة، انتظر 10 دقائق' }[data] || error?.message || 'الغرفة لم تعد متاحة');
};
$('form').onsubmit = async e => {
  e.preventDefault(); await ready; if (!need()) return;
  try {
    const f = $('#photo').files[0];
    const { data, error } = await db.rpc('create_room', { p_name: $('#name').value.trim(), p_image: f ? await upload(f, 'room') : null, p_private: $('#type').value === 'private', p_password: $('#roompass').value || null });
    if (error) return say('تعذّر إنشاء الغرفة');
    location.href = 'room.html?id=' + data;
  } catch (x) { say(x.message); }
};
ready.then(() => { load(); setInterval(load, 5000); });
