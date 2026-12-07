// Conexión única (patrón Singleton) al clúster de MongoDB Atlas.
// Se crea un solo MongoClient para todo el proceso y se reutiliza su pool.
const { MongoClient, ServerApiVersion } = require('mongodb');

let cliente = null;
let base = null;

async function conectar() {
  if (base) return base;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Falta la variable MONGODB_URI (revisa tu archivo .env)');
  cliente = new MongoClient(uri, {
    serverApi: { version: ServerApiVersion.v1, strict: false, deprecationErrors: true },
    maxPoolSize: 10,
    appName: 'piolinnosql'
  });
  await cliente.connect();
  base = cliente.db(process.env.DB_NAME || 'taqueria_nosql');
  await base.command({ ping: 1 });
  console.log(`[db] Conectado a ${base.databaseName}`);
  return base;
}

function db() {
  if (!base) throw new Error('La base de datos todavía no está conectada');
  return base;
}

// Siguiente id numérico de una colección (la base usa el campo "id" entero).
// El índice único sobre "id" evita duplicados si dos peticiones chocan.
async function siguienteId(coleccion) {
  const ultimo = await db().collection(coleccion)
    .find({}, { projection: { id: 1 } }).sort({ id: -1 }).limit(1).toArray();
  return ultimo.length ? Number(ultimo[0].id) + 1 : 1;
}

// Fecha con el mismo formato que ya usa la colección ordenes: "2026-10-14 00:43:49"
function fechaLocal(d = new Date()) {
  const f = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  });
  return f.format(d).replace('T', ' ');
}

async function cerrar() { if (cliente) await cliente.close(); }

module.exports = { conectar, db, siguienteId, fechaLocal, cerrar };
