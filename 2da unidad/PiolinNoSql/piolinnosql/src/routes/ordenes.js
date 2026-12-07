// Órdenes (comandas). Cada orden vive en "ordenes" y sus renglones en
// "orden_tacos" y "orden_bebidas"; se unen con $lookup al consultarlas.
const router = require('express').Router();
const { db, siguienteId, fechaLocal } = require('../db');
const { soloRoles } = require('../middleware/auth');
const { entero, texto, opcion } = require('../middleware/validar');

const ESTADOS = ['pendiente', 'en_preparacion', 'servida', 'pagada'];
// Transiciones válidas del flujo de una comanda
const SIGUIENTE = { pendiente: ['en_preparacion'], en_preparacion: ['servida'], servida: ['pagada'], pagada: [] };

// Pipeline reutilizable que arma la orden completa en un solo viaje a Atlas
function pipelineDetalle(filtro = {}) {
  return [
    { $match: filtro },
    { $lookup: { from: 'mesas', localField: 'id_mesa', foreignField: 'id', as: 'mesa' } },
    { $lookup: { from: 'usuarios', localField: 'id_usuario', foreignField: 'id', as: 'mesero' } },
    { $lookup: { from: 'orden_tacos', let: { idOrden: '$id' }, as: 'tacos', pipeline: [
        { $match: { $expr: { $eq: ['$id_orden', '$$idOrden'] } } },
        { $lookup: { from: 'tacos', localField: 'id_taco', foreignField: 'id', as: 't' } },
        { $project: { _id: 0, id: 1, id_taco: 1, cantidad: 1, precio_unitario: 1, notas: 1,
                      nombre: { $ifNull: [{ $first: '$t.nombre' }, 'Taco eliminado'] } } } ] } },
    { $lookup: { from: 'orden_bebidas', let: { idOrden: '$id' }, as: 'bebidas', pipeline: [
        { $match: { $expr: { $eq: ['$id_orden', '$$idOrden'] } } },
        { $lookup: { from: 'bebidas', localField: 'id_bebida', foreignField: 'id', as: 'b' } },
        { $project: { _id: 0, id: 1, id_bebida: 1, cantidad: 1, precio_unitario: 1, notas: 1,
                      nombre: { $concat: [{ $ifNull: [{ $first: '$b.sabor' }, 'Bebida'] }, ' ',
                                          { $ifNull: [{ $first: '$b.presentacion' }, ''] }] } } } ] } },
    { $set: { numero_mesa: { $first: '$mesa.numero_mesa' }, mesero: { $first: '$mesero.nombre' } } },
    { $project: { _id: 0, mesa: 0 } },
    { $sort: { id: -1 } }
  ];
}

// GET /api/ordenes?estado=pendiente,en_preparacion
router.get('/', async (req, res, next) => {
  try {
    const filtro = {};
    if (req.query.estado) {
      const lista = String(req.query.estado).split(',').filter(e => ESTADOS.includes(e));
      if (lista.length) filtro.estado = { $in: lista };
    }
    const ordenes = await db().collection('ordenes').aggregate(pipelineDetalle(filtro)).toArray();
    res.json(ordenes);
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = entero(req.params.id, 'id');
    const [orden] = await db().collection('ordenes').aggregate(pipelineDetalle({ id })).toArray();
    if (!orden) return res.status(404).json({ error: 'Orden no encontrada' });
    res.json(orden);
  } catch (e) { next(e); }
});

// POST /api/ordenes  { id_mesa, tacos:[{id_taco,cantidad,notas}], bebidas:[{id_bebida,cantidad,notas}] }
// Los precios se leen del catálogo en el servidor, nunca del navegador.
router.post('/', async (req, res, next) => {
  const base = db();
  const sesion = base.client.startSession();
  try {
    const id_mesa = entero(req.body.id_mesa, 'id_mesa');
    const pedTacos = Array.isArray(req.body.tacos) ? req.body.tacos : [];
    const pedBebidas = Array.isArray(req.body.bebidas) ? req.body.bebidas : [];
    if (!pedTacos.length && !pedBebidas.length) return res.status(400).json({ error: 'La orden está vacía' });
    if (pedTacos.length + pedBebidas.length > 40) return res.status(400).json({ error: 'Demasiados renglones' });

    const mesa = await base.collection('mesas').findOne({ id: id_mesa });
    if (!mesa) return res.status(404).json({ error: 'Mesa no encontrada' });

    const idsT = pedTacos.map(t => entero(t.id_taco, 'id_taco'));
    const idsB = pedBebidas.map(b => entero(b.id_bebida, 'id_bebida'));
    const [catT, catB] = await Promise.all([
      base.collection('tacos').find({ id: { $in: idsT } }).toArray(),
      base.collection('bebidas').find({ id: { $in: idsB } }).toArray()
    ]);
    const precioT = new Map(catT.map(t => [t.id, t.precio]));
    const precioB = new Map(catB.map(b => [b.id, b.precio]));

    let total = 0;
    const renglonesT = pedTacos.map(t => {
      const id_taco = entero(t.id_taco, 'id_taco');
      if (!precioT.has(id_taco)) { const e = new Error(`El taco ${id_taco} no existe`); e.status = 400; throw e; }
      const cantidad = entero(t.cantidad, 'cantidad', { max: 99 });
      total += cantidad * precioT.get(id_taco);
      return { id_taco, cantidad, precio_unitario: precioT.get(id_taco), notas: texto(t.notas, 'notas', { opcional: true, max: 120 }) };
    });
    const renglonesB = pedBebidas.map(b => {
      const id_bebida = entero(b.id_bebida, 'id_bebida');
      if (!precioB.has(id_bebida)) { const e = new Error(`La bebida ${id_bebida} no existe`); e.status = 400; throw e; }
      const cantidad = entero(b.cantidad, 'cantidad', { max: 99 });
      total += cantidad * precioB.get(id_bebida);
      return { id_bebida, cantidad, precio_unitario: precioB.get(id_bebida), notas: texto(b.notas, 'notas', { opcional: true, max: 120 }) };
    });

    let orden;
    // Transacción multi-documento: o se guarda todo, o no se guarda nada
    await sesion.withTransaction(async () => {
      const id = await siguienteId('ordenes');
      orden = { id, id_mesa, id_usuario: req.usuario.id, fecha_hora: fechaLocal(), estado: 'pendiente', total };
      await base.collection('ordenes').insertOne(orden, { session: sesion });
      if (renglonesT.length) {
        let sig = await siguienteId('orden_tacos');
        await base.collection('orden_tacos').insertMany(renglonesT.map(r => ({ id: sig++, id_orden: id, ...r })), { session: sesion });
      }
      if (renglonesB.length) {
        let sig = await siguienteId('orden_bebidas');
        await base.collection('orden_bebidas').insertMany(renglonesB.map(r => ({ id: sig++, id_orden: id, ...r })), { session: sesion });
      }
      await base.collection('mesas').updateOne({ id: id_mesa }, { $set: { estado: 'ocupada' } }, { session: sesion });
    });
    delete orden._id;
    res.status(201).json(orden);
  } catch (e) { next(e); } finally { await sesion.endSession(); }
});

// PATCH /api/ordenes/:id/estado  { estado }
router.patch('/:id/estado', async (req, res, next) => {
  try {
    const id = entero(req.params.id, 'id');
    const estado = opcion(req.body.estado, 'estado', ESTADOS);
    const orden = await db().collection('ordenes').findOne({ id });
    if (!orden) return res.status(404).json({ error: 'Orden no encontrada' });
    if (!(SIGUIENTE[orden.estado] || []).includes(estado)) {
      return res.status(409).json({ error: `No se puede pasar de "${orden.estado}" a "${estado}"` });
    }
    // Se filtra también por el estado anterior para evitar dobles clics simultáneos
    const r = await db().collection('ordenes').updateOne({ id, estado: orden.estado }, { $set: { estado } });
    if (!r.modifiedCount) return res.status(409).json({ error: 'La orden cambió, recarga la pantalla' });
    if (estado === 'pagada') {
      const quedan = await db().collection('ordenes').countDocuments({ id_mesa: orden.id_mesa, estado: { $ne: 'pagada' } });
      if (!quedan) await db().collection('mesas').updateOne({ id: orden.id_mesa }, { $set: { estado: 'disponible' } });
    }
    res.json({ id, estado });
  } catch (e) { next(e); }
});

// DELETE /api/ordenes/:id  (solo administrador, borra en cascada sus renglones)
router.delete('/:id', soloRoles('administrador'), async (req, res, next) => {
  const sesion = db().client.startSession();
  try {
    const id = entero(req.params.id, 'id');
    const orden = await db().collection('ordenes').findOne({ id });
    if (!orden) return res.status(404).json({ error: 'Orden no encontrada' });
    await sesion.withTransaction(async () => {
      await db().collection('orden_tacos').deleteMany({ id_orden: id }, { session: sesion });
      await db().collection('orden_bebidas').deleteMany({ id_orden: id }, { session: sesion });
      await db().collection('ordenes').deleteOne({ id }, { session: sesion });
    });
    const quedan = await db().collection('ordenes').countDocuments({ id_mesa: orden.id_mesa, estado: { $ne: 'pagada' } });
    if (!quedan) await db().collection('mesas').updateOne({ id: orden.id_mesa }, { $set: { estado: 'disponible' } });
    res.json({ ok: true });
  } catch (e) { next(e); } finally { await sesion.endSession(); }
});

module.exports = router;
