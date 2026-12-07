// Mesas del local y la orden abierta de cada una
const router = require('express').Router();
const { db, siguienteId } = require('../db');
const { soloRoles } = require('../middleware/auth');
const { entero, opcion } = require('../middleware/validar');

router.get('/', async (req, res, next) => {
  try {
    const mesas = await db().collection('mesas').aggregate([
      { $sort: { numero_mesa: 1 } },
      { $lookup: {
          from: 'ordenes', let: { idMesa: '$id' }, as: 'abiertas',
          pipeline: [ { $match: { $expr: { $and: [ { $eq: ['$id_mesa', '$$idMesa'] }, { $ne: ['$estado', 'pagada'] } ] } } },
                      { $project: { _id: 0, id: 1, estado: 1, total: 1, fecha_hora: 1 } } ] } },
      { $project: { _id: 0 } }
    ]).toArray();
    res.json(mesas);
  } catch (e) { next(e); }
});

router.post('/', soloRoles('administrador'), async (req, res, next) => {
  try {
    const numero_mesa = entero(req.body.numero_mesa, 'numero_mesa', { max: 999 });
    const existe = await db().collection('mesas').findOne({ numero_mesa });
    if (existe) return res.status(409).json({ error: `La mesa ${numero_mesa} ya existe` });
    const doc = { id: await siguienteId('mesas'), numero_mesa, estado: 'disponible' };
    await db().collection('mesas').insertOne(doc);
    res.status(201).json(doc);
  } catch (e) { next(e); }
});

router.patch('/:id/estado', async (req, res, next) => {
  try {
    const id = entero(req.params.id, 'id');
    const estado = opcion(req.body.estado, 'estado', ['disponible', 'ocupada', 'reservada']);
    const r = await db().collection('mesas').updateOne({ id }, { $set: { estado } });
    if (!r.matchedCount) return res.status(404).json({ error: 'Mesa no encontrada' });
    res.json({ id, estado });
  } catch (e) { next(e); }
});

router.delete('/:id', soloRoles('administrador'), async (req, res, next) => {
  try {
    const id = entero(req.params.id, 'id');
    const abiertas = await db().collection('ordenes').countDocuments({ id_mesa: id, estado: { $ne: 'pagada' } });
    if (abiertas) return res.status(409).json({ error: 'La mesa tiene órdenes abiertas' });
    const r = await db().collection('mesas').deleteOne({ id });
    if (!r.deletedCount) return res.status(404).json({ error: 'Mesa no encontrada' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
