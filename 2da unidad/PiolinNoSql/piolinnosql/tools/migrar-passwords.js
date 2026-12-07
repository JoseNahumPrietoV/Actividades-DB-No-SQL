// La base original trae hashes de ejemplo ("hash_password_mesero"), que no son bcrypt.
// Este script les asigna una contraseña inicial cifrada con bcrypt (costo 12).
// Uso: PASSWORD_INICIAL en .env  →  node tools/migrar-passwords.js
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { conectar, db, cerrar } = require('../src/db');

(async () => {
  const inicial = process.env.PASSWORD_INICIAL || '';
  if (inicial.length < 8) throw new Error('Define PASSWORD_INICIAL (mínimo 8 caracteres) en tu .env');
  await conectar();
  const sinBcrypt = await db().collection('usuarios').find({ password_hash: { $not: /^\$2/ } }).toArray();
  if (!sinBcrypt.length) { console.log('Todos los usuarios ya tienen hash bcrypt. Nada que hacer.'); return cerrar(); }
  for (const u of sinBcrypt) {
    await db().collection('usuarios').updateOne({ _id: u._id }, { $set: { password_hash: await bcrypt.hash(inicial, 12) } });
    console.log(`✔ ${u.correo} (${u.rol}) ya tiene contraseña cifrada`);
  }
  console.log('\nListo. Entra con la contraseña inicial y cámbiala desde la vista Usuarios.');
  console.log('Después borra PASSWORD_INICIAL de tu .env.');
  await cerrar();
})().catch(async e => { console.error('Error:', e.message); await cerrar(); process.exit(1); });
