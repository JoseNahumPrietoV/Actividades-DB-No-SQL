if (API.token()) location.href = '/app';
document.getElementById('formLogin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const error = document.getElementById('error');
  error.textContent = '';
  try {
    const { token, usuario } = await API.post('/auth/login', {
      correo: document.getElementById('correo').value, password: document.getElementById('password').value });
    API.guardar(token, usuario);
    location.href = '/app';
  } catch (err) { error.textContent = err.message; }
});
