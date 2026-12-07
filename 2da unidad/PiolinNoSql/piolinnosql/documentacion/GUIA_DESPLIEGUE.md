# Guía de despliegue — PiolinNoSQL

Todo lo de esta guía usa planes gratuitos. Ningún paso pide tarjeta.

## 1. Preparar MongoDB Atlas

1. Entra a <https://cloud.mongodb.com> → proyecto **Project 0** → clúster **Cluster0** (M0, gratis).
2. **Database Access**: usa tu usuario de base de datos (o crea uno solo para la app con rol `readWrite` sobre `taqueria_nosql`, que es más seguro que `atlasAdmin`).
3. **Connect → Drivers → Node.js**: copia la cadena `mongodb+srv://...` y pon tu contraseña.
4. **Network Access**:
   - Para pruebas en tu PC basta con tu IP actual.
   - Para Render Free agrega `0.0.0.0/0`, porque Render no da IP fija gratis. Así cualquier IP puede *intentar* conectarse; la protección queda en el usuario, la contraseña (SCRAM-SHA-256) y TLS. Usa una contraseña larga.

## 2. Probar en tu PC con Podman

```powershell
cd piolinnosql
copy .env.example .env
notepad .env                      # pega MONGODB_URI, inventa JWT_SECRET y PASSWORD_INICIAL
podman build -t piolinnosql .
podman run --rm --env-file .env piolinnosql node tools/verificar.js
podman run --rm --env-file .env piolinnosql node tools/crear-indices.js
podman run --rm --env-file .env piolinnosql node tools/migrar-passwords.js
podman run -d --name piolin -p 3000:3000 --env-file .env piolinnosql
podman logs -f piolin             # debe decir "Conectado a taqueria_nosql"
```

Abre <http://localhost:3000>. Para detenerlo: `podman rm -f piolin`.

## 3. Subir a GitHub

```powershell
git init
git add .
git commit -m "PiolinNoSQL: sistema de comandas sobre MongoDB Atlas"
git branch -M main
git remote add origin https://github.com/<tu-usuario>/piolinnosql.git
git push -u origin main
```

Antes de hacer push revisa con `git status` que **no** aparezca `.env`.

## 4. Render (plan Free)

1. <https://render.com> → entra con GitHub.
2. **New → Web Service** → elige el repo `piolinnosql`.
3. Runtime: **Docker** (lo detecta solo). Instance type: **Free**.
4. **Environment**: `MONGODB_URI`, `DB_NAME=taqueria_nosql`, `JWT_SECRET` (frase larga), `JWT_EXPIRES=8h`.
5. Health check path: `/api/salud`.
6. **Create Web Service**. Al terminar tendrás `https://piolinnosql.onrender.com` (o parecido).

También puedes usar **New → Blueprint** con el archivo `render.yaml`.

## 5. Mantenerlo despierto (cron-job.org)

Render Free apaga el servicio tras 15 min sin visitas y tarda ~1 min en despertar.

1. <https://cron-job.org> → cuenta gratis → **Create cronjob**.
2. URL: `https://<tu-app>.onrender.com/api/salud`.
3. Cada **10 minutos**. Guardar.

> Render Free da 750 horas al mes por cuenta: alcanza para un servicio encendido todo el mes.

## 6. Dominio propio (opcional)

Con el GitHub Student Developer Pack, Namecheap regala un dominio `.me` por un año. En Render: **Settings → Custom Domains** → agrega el dominio y crea en Namecheap el registro `CNAME` que Render indica. Render emite el certificado HTTPS automáticamente.

## Problemas comunes

| Mensaje | Causa | Solución |
|---|---|---|
| `querySrv ENOTFOUND` | URI mal copiada | Vuelve a copiarla de Atlas |
| `bad auth : authentication failed` | Usuario o contraseña de Atlas | Revisa Database Access; codifica caracteres especiales (`@` → `%40`) |
| `Server selection timed out` | IP no autorizada | Agrega tu IP o `0.0.0.0/0` en Network Access |
| `JWT_SECRET falta o es muy corto` | `.env` incompleto | Pon al menos 16 caracteres |
| Login siempre falla | Hash de ejemplo | Corre `tools/migrar-passwords.js` |
