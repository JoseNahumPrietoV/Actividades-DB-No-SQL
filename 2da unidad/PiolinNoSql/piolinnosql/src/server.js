// Punto de entrada del servidor web de Taquería Piolín
require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const { conectar, db, cerrar } = require('./db');
const { requiereSesion, soloRoles } = require('./middleware/auth');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error('[config] JWT_SECRET falta o es muy corto (mínimo 16 caracteres). Revisa tu .env');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render pone un proxy delante
app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:'], styleSrc: ["'self'"], scriptSrc: ["'self'"] } } }));
app.use(express.json({ limit: '50kb' }));

// Salud: la usa Render y cron-job.org para mantener el servicio despierto
app.get('/api/salud', async (req, res) => {
  try { await db().command({ ping: 1 }); res.json({ ok: true, base: db().databaseName, hora: new Date().toISOString() }); }
  catch { res.status(503).json({ ok: false }); }
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/mesas', requiereSesion, require('./routes/mesas'));
app.use('/api/menu', requiereSesion, require('./routes/menu'));
app.use('/api/ordenes', requiereSesion, require('./routes/ordenes'));
app.use('/api/usuarios', requiereSesion, soloRoles('administrador'), require('./routes/usuarios'));
app.use('/api/reportes', requiereSesion, soloRoles('administrador'), require('./routes/reportes'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));

// Manejador central de errores: no se filtran detalles internos al navegador
app.use((err, req, res, next) => {
  const status = err.status || (err.code === 11000 ? 409 : 500);
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({ error: status >= 500 ? 'Error interno del servidor' : (err.code === 11000 ? 'Registro duplicado' : err.message) });
});

const PORT = Number(process.env.PORT) || 3000;
conectar()
  .then(() => {
    const servidor = app.listen(PORT, () => console.log(`[web] Taquería Piolín en http://localhost:${PORT}`));
    const apagar = () => servidor.close(async () => { await cerrar(); process.exit(0); });
    process.on('SIGTERM', apagar); process.on('SIGINT', apagar);
  })
  .catch(err => { console.error('[db] No se pudo conectar a MongoDB Atlas:', err.message); process.exit(1); });

module.exports = app;
