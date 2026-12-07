// Solo lectura: lista productos repetidos en el catálogo (mismo nombre/sabor y precio).
// No borra nada; sirve para decidir qué limpiar desde la vista Menú.
require('dotenv').config();
const { conectar, db, cerrar } = require('../src/db');

(async () => {
  await conectar();
  const tacos = await db().collection('tacos').aggregate([
    { $group: { _id: { nombre: '$nombre', precio: '$precio' }, ids: { $push: '$id' }, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } }, { $sort: { '_id.nombre': 1 } }]).toArray();
  const bebidas = await db().collection('bebidas').aggregate([
    { $group: { _id: { sabor: '$sabor', presentacion: '$presentacion', precio: '$precio' }, ids: { $push: '$id' }, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } }, { $sort: { '_id.sabor': 1 } }]).toArray();
  const idsRepetidos = {};
  for (const c of ['usuarios', 'mesas', 'tacos', 'bebidas', 'ordenes', 'orden_tacos', 'orden_bebidas']) {
    idsRepetidos[c] = await db().collection(c).aggregate([{ $group: { _id: '$id', n: { $sum: 1 } } }, { $match: { n: { $gt: 1 } } }]).toArray();
  }
  console.log('\nTacos repetidos:'); tacos.forEach(t => console.log(`  ${t._id.nombre} $${t._id.precio} → ${t.n} veces (ids ${t.ids.join(', ')})`));
  console.log('\nBebidas repetidas:'); bebidas.forEach(b => console.log(`  ${b._id.sabor} ${b._id.presentacion} $${b._id.precio} → ${b.n} veces (ids ${b.ids.join(', ')})`));
  console.log('\nCampo "id" repetido (impide el índice único):');
  for (const [c, l] of Object.entries(idsRepetidos)) console.log(`  ${c}: ${l.length ? l.map(x => x._id).join(', ') : 'ninguno'}`);
  await cerrar();
})().catch(async e => { console.error('Error:', e.message); await cerrar(); process.exit(1); });
