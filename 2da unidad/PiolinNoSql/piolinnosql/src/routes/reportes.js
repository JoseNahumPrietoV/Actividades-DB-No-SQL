// Reportes con el framework de agregación ($group, $facet, $lookup)
const router = require('express').Router();
const { db } = require('../db');

router.get('/', async (req, res, next) => {
  try {
    const [resumen] = await db().collection('ordenes').aggregate([
      { $facet: {
          porEstado: [ { $group: { _id: '$estado', ordenes: { $sum: 1 }, importe: { $sum: '$total' } } }, { $sort: { _id: 1 } } ],
          totales: [ { $group: { _id: null, ordenes: { $sum: 1 }, vendido: { $sum: { $cond: [{ $eq: ['$estado', 'pagada'] }, '$total', 0] } },
                                 ticketPromedio: { $avg: '$total' } } } ],
          porDia: [ { $group: { _id: { $substrBytes: ['$fecha_hora', 0, 10] }, ordenes: { $sum: 1 }, importe: { $sum: '$total' } } },
                    { $sort: { _id: -1 } }, { $limit: 7 } ]
      } }
    ]).toArray();

    const topTacos = await db().collection('orden_tacos').aggregate([
      { $group: { _id: '$id_taco', piezas: { $sum: '$cantidad' }, importe: { $sum: { $multiply: ['$cantidad', '$precio_unitario'] } } } },
      { $lookup: { from: 'tacos', localField: '_id', foreignField: 'id', as: 't' } },
      { $project: { _id: 0, id_taco: '$_id', nombre: { $ifNull: [{ $first: '$t.nombre' }, 'Eliminado'] }, piezas: 1, importe: 1 } },
      { $sort: { piezas: -1 } }, { $limit: 5 }
    ]).toArray();

    const topBebidas = await db().collection('orden_bebidas').aggregate([
      { $group: { _id: '$id_bebida', piezas: { $sum: '$cantidad' } } },
      { $lookup: { from: 'bebidas', localField: '_id', foreignField: 'id', as: 'b' } },
      { $project: { _id: 0, nombre: { $concat: [{ $ifNull: [{ $first: '$b.sabor' }, 'Eliminada'] }, ' ', { $ifNull: [{ $first: '$b.presentacion' }, ''] }] }, piezas: 1 } },
      { $sort: { piezas: -1 } }, { $limit: 5 }
    ]).toArray();

    res.json({ ...resumen, totales: resumen.totales[0] || { ordenes: 0, vendido: 0, ticketPromedio: 0 }, topTacos, topBebidas });
  } catch (e) { next(e); }
});

module.exports = router;
