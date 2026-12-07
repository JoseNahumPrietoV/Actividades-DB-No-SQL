// Validaciones pequeñas para no confiar en lo que manda el navegador.
function entero(valor, nombre, { min = 1, max = 1e9 } = {}) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < min || n > max) {
    const e = new Error(`El campo "${nombre}" debe ser un número entero entre ${min} y ${max}`);
    e.status = 400; throw e;
  }
  return n;
}
function numero(valor, nombre, { min = 0, max = 1e6 } = {}) {
  const n = Number(valor);
  if (!Number.isFinite(n) || n < min || n > max) {
    const e = new Error(`El campo "${nombre}" debe ser un número entre ${min} y ${max}`);
    e.status = 400; throw e;
  }
  return Math.round(n * 100) / 100;
}
function texto(valor, nombre, { min = 1, max = 80, opcional = false } = {}) {
  if ((valor === undefined || valor === null || valor === '') && opcional) return '';
  if (typeof valor !== 'string') { const e = new Error(`El campo "${nombre}" es obligatorio`); e.status = 400; throw e; }
  const t = valor.trim();
  if (t.length < min || t.length > max) {
    const e = new Error(`El campo "${nombre}" debe tener entre ${min} y ${max} caracteres`); e.status = 400; throw e;
  }
  return t;
}
function opcion(valor, nombre, opciones) {
  if (!opciones.includes(valor)) {
    const e = new Error(`"${nombre}" debe ser uno de: ${opciones.join(', ')}`); e.status = 400; throw e;
  }
  return valor;
}
module.exports = { entero, numero, texto, opcion };
