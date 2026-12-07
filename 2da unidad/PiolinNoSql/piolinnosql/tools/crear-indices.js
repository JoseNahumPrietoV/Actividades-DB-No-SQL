// Crea los índices que usa la aplicación. Es idempotente: se puede correr varias veces.
// Uso: node tools/crear-indices.js
require('dotenv').config();
const { conectar, db, cerrar } = require('../src/db');

const INDICES = [
  ['usuarios',      { id: 1 },                       { unique: true, name: 'ux_usuarios_id' }],
  ['usuarios',      { correo: 1 },                   { unique: true, name: 'ux_usuarios_correo' }],
  ['mesas',         { id: 1 },                       { unique: true, name: 'ux_mesas_id' }],
  ['mesas',         { numero_mesa: 1 },              { unique: true, name: 'ux_mesas_numero' }],
  ['tacos',         { id: 1 },                       { unique: true, name: 'ux_tacos_id' }],
  ['tacos',         { nombre: 1 },                   { name: 'ix_tacos_nombre' }],
  ['bebidas',       { id: 1 },                       { unique: true, name: 'ux_bebidas_id' }],
  ['bebidas',       { sabor: 1, presentacion: 1 },   { name: 'ix_bebidas_sabor_pres' }],
  ['ordenes',       { id: 1 },                       { unique: true, name: 'ux_ordenes_id' }],
  ['ordenes',       { estado: 1, fecha_hora: -1 },   { name: 'ix_ordenes_estado_fecha' }],
  ['ordenes',       { id_mesa: 1, estado: 1 },       { name: 'ix_ordenes_mesa_estado' }],
  ['orden_tacos',   { id: 1 },                       { unique: true, name: 'ux_orden_tacos_id' }],
  ['orden_tacos',   { id_orden: 1 },                 { name: 'ix_orden_tacos_orden' }],
  ['orden_tacos',   { id_taco: 1 },                  { name: 'ix_orden_tacos_taco' }],
  ['orden_bebidas', { id: 1 },                       { unique: true, name: 'ux_orden_bebidas_id' }],
  ['orden_bebidas', { id_orden: 1 },                 { name: 'ix_orden_bebidas_orden' }],
  ['orden_bebidas', { id_bebida: 1 },                { name: 'ix_orden_bebidas_bebida' }]
];

(async () => {
  await conectar();
  let ok = 0, fallos = 0;
  for (const [col, llave, opciones] of INDICES) {
    try { await db().collection(col).createIndex(llave, opciones); ok++; console.log('✔', col.padEnd(14), opciones.name); }
    catch (e) { fallos++; console.log('✘', col.padEnd(14), opciones.name, '→', e.codeName || e.message); }
  }
  console.log(`\n${ok} índices listos, ${fallos} con error.`);
  if (fallos) console.log('Un error E11000 indica datos duplicados; revisa con: node tools/reporte-duplicados.js');
  await cerrar();
})().catch(async e => { console.error('Error:', e.message); await cerrar(); process.exit(1); });
