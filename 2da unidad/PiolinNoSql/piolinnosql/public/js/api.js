// Pequeño cliente para la API REST; guarda el token en sessionStorage
const API = {
  token() { return sessionStorage.getItem('token'); },
  usuario() { try { return JSON.parse(sessionStorage.getItem('usuario')); } catch { return null; } },
  guardar(token, usuario) { sessionStorage.setItem('token', token); sessionStorage.setItem('usuario', JSON.stringify(usuario)); },
  salir() { sessionStorage.clear(); location.href = '/'; },
  async pedir(metodo, ruta, cuerpo) {
    const r = await fetch('/api' + ruta, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(this.token() ? { Authorization: 'Bearer ' + this.token() } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    });
    const datos = await r.json().catch(() => ({}));
    if (r.status === 401 && ruta !== '/auth/login') { this.salir(); throw new Error('Sesión expirada'); }
    if (!r.ok) throw new Error(datos.error || 'Error ' + r.status);
    return datos;
  },
  get(r) { return this.pedir('GET', r); }, post(r, c) { return this.pedir('POST', r, c); },
  put(r, c) { return this.pedir('PUT', r, c); }, patch(r, c) { return this.pedir('PATCH', r, c); }, del(r) { return this.pedir('DELETE', r); }
};
// Escapa texto antes de meterlo al HTML (evita XSS)
function esc(v) { return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function dinero(n) { return '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
