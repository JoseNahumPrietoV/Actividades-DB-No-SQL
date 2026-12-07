// Catálogo: tacos y bebidas (lectura para todos, escritura solo administrador)
const router = require('express').Router();
const { db, siguienteId } = require('../db');
const { soloRoles } = require('../middleware/auth');
const { entero, numero, texto, opcion } = require('../middleware/validar');

router.get('/', async (req, res, next) => {
  try {
    const [tacos, bebidas] = await Promise.all([
      db().collection('tacos').find({}, { projection: { _id: 0 } }).sort({ nombre: 1, id: 1 }).toArray(),
      db().collection('bebidas').find({}, { projection: { _id: 0 } }).sort({ sabor: 1, presentacion: 1, id: 1 }).toArray()
    ]);
    res.json({ tacos, bebidas });
  } catch (e) { next(e); }
});

// ---- Tacos ----
router.post('/tacos', soloRoles('administrador'), async (req, res, next) => {
  try {
    const doc = { id: await siguienteId('tacos'), nombre: texto(req.body.nombre, 'nombre', { max: 40 }),
                  precio: numero(req.body.precio, 'precio', { min: 1, max: 1000 }) };
    await db().collection('tacos').insertOne(doc);
    delete doc._id; res.status(201).json(doc);
  } catch (e) { next(e); }
});
router.put('/tacos/:id', soloRoles('administrador'), async (req, res, next) => {
  try {
    const id = entero(req.params.id, 'id');
    const cambios = { nombre: texto(req.body.nombre, 'nombre', { max: 40 }),
                      precio: numero(req.body.precio, 'precio', { min: 1, max: 1000 }) };
    const r = await db().collection('tacos').updateOne({ id }, { $set: cambios });
    if (!r.matchedCount) return res.status(404).json({ error: 'Taco no encontrado' });
    res.json({ id, ...cambios });
  } catch (e) { next(e); }
});
router.delete('/tacos/:id', soloRoles('administrador'), async (req, res, next) => {
  try {
    const id = entero(req.params.id, 'id');
    const usos = await db().collection('orden_tacos').countDocuments({ id_taco: id });
    if (usos) return res.status(409).json({ error: `No se puede borrar: aparece en ${usos} orden(es)` });
    const r = await db().collection('tacos').deleteOne({ id });
    if (!r.deletedCount) return res.status(404).json({ error: 'Taco no encontrado' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// ---- Bebidas ----
const PRESENTACIONES = ['500ml', '1L'];
router.post('/bebidas', soloRoles('administrador'), async (req, res, next) => {
  try {
    const doc = { id: await siguienteId('bebidas'), sabor: texto(req.body.sabor, 'sabor', { max: 40 }),
                  presentacion: opcion(req.body.presentacion, 'presentacion', PRESENTACIONES),
                  precio: numero(req.body.precio, 'precio', { min: 1, max: 1000 }) };
    await db().collection('bebidas').insertOne(doc);
    delete doc._id; res.status(201).json(doc);
  } catch (e) { next(e); }
});
router.put('/bebidas/:id', soloRoles('administrador'), async (req, res, next) => {
  try {
    const id = entero(req.params.id, 'id');
    const cambios = { sabor: texto(req.body.sabor, 'sabor', { max: 40 }),
                      presentacion: opcion(req.body.presentacion, 'presentacion', PRESENTACIONES),
                      precio: numero(req.body.precio, 'precio', { min: 1, max: 1000 }) };
    const r = await db().collection('bebidas').updateOne({ id }, { $set: cambios });
    if (!r.matchedCount) return res.status(404).json({ error: 'Bebida no encontrada' });
    res.json({ id, ...cambios });
  } catch (e) { next(e); }
});
router.delete('/bebidas/:id', soloRoles('administrador'), async (req, res, next) => {
  try {
    const id = entero(req.params.id, 'id');
    const usos = await db().collection('orden_bebidas').countDocuments({ id_bebida: id });
    if (usos) return res.status(409).json({ error: `No se puede borrar: aparece en ${usos} orden(es)` });
    const r = await db().collection('bebidas').deleteOne({ id });
    if (!r.deletedCount) return res.status(404).json({ error: 'Bebida no encontrada' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
