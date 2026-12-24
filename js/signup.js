$('form').onsubmit = async e => {
  e.preventDefault();
  if ($('#password').value !== $('#confirm').value) return say('كلمتا المرور غير متطابقتين');
  localStorage.removeItem('gz_temp');
  const { data, error } = await db.auth.signUp({ email: $('#email').value, password: $('#password').value });
  if (error) return say(/already/i.test(error.message) ? 'تعذّر إنشاء الحساب. إن كان لديك حساب فسجّل الدخول.' : 'تعذّر إنشاء الحساب، تحقّق من البيانات وحاول لاحقاً');
  if (!data.session) return say('عطّل خيار Confirm email في إعدادات Supabase');
  location.href = 'complete-profile.html?new=1';
};
