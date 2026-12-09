Auth.redirectIfLoggedIn();

$('#themeBtn').addEventListener('click', toggleTheme);

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errorBox = $('#error');
  const button = $('#submitBtn');
  errorBox.classList.add('hidden');
  button.disabled = true;
  button.textContent = 'Signing in...';

  try {
    const data = await API.post('/auth/login', {
      email: $('#email').value.trim(),
      password: $('#password').value,
    });
    Auth.save(data.token, data.user);
    window.location.href = '/pages/dashboard.html';
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.classList.remove('hidden');
    button.disabled = false;
    button.textContent = 'Sign in';
  }
});
