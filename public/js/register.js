Auth.redirectIfLoggedIn();

$('#themeBtn').addEventListener('click', toggleTheme);

$('#registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errorBox = $('#error');
  const button = $('#submitBtn');
  errorBox.classList.add('hidden');

  const password = $('#password').value;
  if (password !== $('#confirm').value) {
    errorBox.textContent = 'Passwords do not match';
    errorBox.classList.remove('hidden');
    return;
  }

  button.disabled = true;
  button.textContent = 'Creating account...';

  try {
    const data = await API.post('/auth/register', {
      name: $('#name').value.trim(),
      email: $('#email').value.trim(),
      password,
    });
    Auth.save(data.token, data.user);
    window.location.href = '/pages/dashboard.html';
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.classList.remove('hidden');
    button.disabled = false;
    button.textContent = 'Create account';
  }
});
