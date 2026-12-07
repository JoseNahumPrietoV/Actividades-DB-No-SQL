// Administración de usuarios (solo rol administrador). Nunca se devuelve el hash.
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { db, siguienteId, fechaLocal } = require('../db');
const { entero, texto, opcion } = require('../middleware/validar');

const ROLES = ['administrador', 'mesero'];
const SIN_HASH = { projection: { _id: 0, password_hash: 0 } };

router.get('/', async (req, res, next) => {
  try { res.json(await db().collection('usuarios').find({}, SIN_HASH).sort({ id: 1 }).toArray()); }
  catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    const correo = texto(req.body.correo, 'correo', { max: 120 }).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return res.status(400).json({ error: 'Correo inválido' });
    const password = texto(req.body.password, 'password', { min: 8, max: 72 });
    if (await db().collection('usuarios').findOne({ correo })) return res.status(409).json({ error: 'Ese correo ya está registrado' });
    const doc = { id: await siguienteId('usuarios'), nombre: texto(req.body.nombre, 'nombre', { max: 60 }), correo,
      password_hash: await bcrypt.hash(password, 12), rol: opcion(req.body.rol, 'rol', ROLES), activo: 1, fecha_registro: fechaLocal() };
    await db().collection('usuarios').insertOne(doc);
    const { password_hash, _id, ...publico } = doc;
    res.status(201).json(publico);
  } catch (e) { next(e); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const id = entero(req.params.id, 'id');
    const cambios = {};
    if (req.body.rol !== undefined) cambios.rol = opcion(req.body.rol, 'rol', ROLES);
    if (req.body.activo !== undefined) cambios.activo = req.body.activo ? 1 : 0;
    if (req.body.password) cambios.password_hash = await bcrypt.hash(texto(req.body.password, 'password', { min: 8, max: 72 }), 12);
    if (id === req.usuario.id && (cambios.activo === 0 || cambios.rol === 'mesero')) {
      return res.status(400).json({ error: 'No puedes quitarte tu propio acceso de administrador' });
    }
    if (!Object.keys(cambios).length) return res.status(400).json({ error: 'No hay cambios' });
    const r = await db().collection('usuarios').updateOne({ id }, { $set: cambios });
    if (!r.matchedCount) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
