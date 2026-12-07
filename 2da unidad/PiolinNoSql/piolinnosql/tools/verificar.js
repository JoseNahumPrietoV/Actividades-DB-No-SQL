// Verifica la conexión a Atlas y muestra conteo de documentos e índices por colección.
// Uso: node tools/verificar.js
require('dotenv').config();
const { conectar, db, cerrar } = require('../src/db');

(async () => {
  await conectar();
  const cols = (await db().listCollections().toArray()).map(c => c.name).sort();
  console.log(`\nBase: ${db().databaseName}  ·  ${cols.length} colecciones\n`);
  console.log('Colección'.padEnd(16), 'Docs'.padStart(6), 'Índices'.padStart(9));
  let totD = 0, totI = 0;
  for (const c of cols) {
    const [n, idx] = await Promise.all([db().collection(c).countDocuments(), db().collection(c).indexes()]);
    totD += n; totI += idx.length;
    console.log(c.padEnd(16), String(n).padStart(6), String(idx.length).padStart(9));
  }
  console.log('-'.repeat(33));
  console.log('TOTAL'.padEnd(16), String(totD).padStart(6), String(totI).padStart(9));
  const pendientes = await db().collection('usuarios').countDocuments({ password_hash: { $not: /^\$2/ } });
  if (pendientes) console.log(`\n⚠  ${pendientes} usuario(s) sin hash bcrypt. Corre: node tools/migrar-passwords.js`);
  await cerrar();
})().catch(async e => { console.error('Error:', e.message); await cerrar(); process.exit(1); });
