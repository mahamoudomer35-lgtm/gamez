$('form').onsubmit = async e => {
  e.preventDefault();
  $('#remember').checked ? localStorage.removeItem('gz_temp') : localStorage.setItem('gz_temp', '1');
  const { data, error } = await db.auth.signInWithPassword({ email: $('#email').value, password: $('#password').value });
  if (error) return say(error.status === 429 ? 'محاولات كثيرة، انتظر قليلاً' : 'البريد أو كلمة المرور غير صحيحة');
  const p = await db.from('profiles').select('id').eq('id', data.user.id).maybeSingle();
  location.href = p.data ? 'index.html' : 'complete-profile.html';
};
