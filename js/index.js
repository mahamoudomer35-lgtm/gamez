ready.then(() => { $('#hello').innerHTML = profile ? `أهلاً ${esc(profile.first_name)}`
  : user ? '<a href="complete-profile.html">أكمل ملفك لتدخل الغرف</a>' : 'سجّل الدخول لتنضم إلى الغرف.'; });
