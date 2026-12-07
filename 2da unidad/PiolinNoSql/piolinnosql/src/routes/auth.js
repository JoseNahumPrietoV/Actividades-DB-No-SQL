// POST /api/auth/login  → valida correo + contraseña (bcrypt) y entrega un JWT
// GET  /api/auth/yo     → datos del usuario de la sesión
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { db } = require('../db');
const { requiereSesion } = require('../middleware/auth');
const { texto } = require('../middleware/validar');

// Máximo 10 intentos de login cada 15 minutos por IP
const limiteLogin = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Demasiados intentos, espera unos minutos' } });

router.post('/login', limiteLogin, async (req, res, next) => {
  try {
    const correo = texto(req.body.correo, 'correo', { max: 120 }).toLowerCase();
    const password = texto(req.body.password, 'password', { max: 120 });
    const u = await db().collection('usuarios').findOne({ correo });
    const valido = u && typeof u.password_hash === 'string' && u.password_hash.startsWith('$2')
      && await bcrypt.compare(password, u.password_hash);
    if (!valido) return res.status(401).json({ error: 'Correo o contraseña incorrectos' });
    if (!(u.activo === 1 || u.activo === true)) return res.status(403).json({ error: 'Usuario desactivado' });
    const datos = { id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol };
    const token = jwt.sign(datos, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '8h' });
    res.json({ token, usuario: datos });
  } catch (e) { next(e); }
});

router.get('/yo', requiereSesion, (req, res) => res.json({ usuario: req.usuario }));

module.exports = router;
