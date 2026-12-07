<div align="center">

# 🌮 PiolinNoSQL — Taquería Piolín

**Sistema web de comandas para una taquería, conectado a MongoDB Atlas**

![Node.js](https://img.shields.io/badge/Node.js-20-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![MongoDB Atlas](https://img.shields.io/badge/MongoDB_Atlas-M0_Free-47A248?logo=mongodb&logoColor=white)
![Podman](https://img.shields.io/badge/Podman%20%2F%20Docker-listo-892CA0?logo=podman&logoColor=white)
![Render](https://img.shields.io/badge/Render-plan_gratis-46E3B7?logo=render&logoColor=white)
![Licencia](https://img.shields.io/badge/licencia-MIT-blue)

</div>

---

## 📖 ¿Qué es?

**PiolinNoSQL** digitaliza el trabajo diario de la *Taquería Piolín*: el mesero toma la orden desde la mesa, la comanda aparece al instante en el tablero de cocina y, cuando el cliente paga, la mesa se libera sola. Todo vive en la base **`taqueria_nosql`** de MongoDB Atlas (7 colecciones: `usuarios`, `mesas`, `tacos`, `bebidas`, `ordenes`, `orden_tacos`, `orden_bebidas`).

Proyecto de la materia **Bases de Datos NoSQL** — Instituto Tecnológico de Veracruz.
Autor: **Jesús Castellanos Portugal** (21021154) · Profesor: José Nahum Prieto Velázquez.

## ✨ Características

| Módulo | Qué hace |
|---|---|
| 🔐 **Acceso seguro** | Login con correo y contraseña cifrada con **bcrypt**; sesión con **JWT** de 8 h; límite de 10 intentos cada 15 min. |
| 👥 **Roles (RBAC)** | `administrador` ve todo; `mesero` toma órdenes, usa cocina e historial. |
| 🪑 **Mesas** | Tarjetas por mesa con su estado y la orden abierta (consulta con `$lookup`). |
| 🧾 **Nueva orden** | Catálogo de tacos y bebidas, cantidades, notas por renglón y total. Los precios se toman del servidor. Se guarda en una **transacción multi-documento**. |
| ♨️ **Cocina en vivo** | Tablero Kanban (pendiente → en preparación → servida → pagada) que se actualiza cada 5 s. |
| 📋 **Historial** | Todas las órdenes con mesero, mesa, detalle y total. El admin puede borrar en cascada. |
| 🍽️ **Menú** | CRUD de tacos y bebidas; impide borrar productos que ya aparecen en órdenes. |
| 👤 **Usuarios** | Alta de personal, activar/desactivar y cambio de contraseña. |
| 📊 **Reportes** | KPIs, órdenes por estado y productos más pedidos con `aggregate()` (`$facet`, `$group`, `$lookup`). |

## 🛠️ Tecnologías

| Capa | Herramienta | Por qué |
|---|---|---|
| Base de datos | MongoDB Atlas M0 (gratis) | Clúster gestionado con réplica de 3 nodos y TLS. |
| Backend | Node.js 20 + Express 4 | Un solo lenguaje (JavaScript) en front y back. |
| Driver | `mongodb` (oficial) 6.x | Consultas nativas, agregaciones y transacciones. |
| Seguridad | bcryptjs, jsonwebtoken, helmet, express-rate-limit | Hash de contraseñas, sesiones sin estado, cabeceras seguras y freno a fuerza bruta. |
| Frontend | HTML + CSS + JavaScript sin frameworks | No necesita compilar nada. |
| Contenedor | Dockerfile (Podman o Docker) | La misma imagen corre en tu PC y en Render. |
| Nube | Render (plan Free) + cron-job.org | Hosting y "despertador" gratuitos. |

## 📁 Estructura

```
piolinnosql/
├── src/
│   ├── server.js            # Arranque de Express, rutas y manejo de errores
│   ├── db.js                # Conexión única (Singleton) a Atlas + utilidades
│   ├── middleware/          # auth.js (JWT + roles) y validar.js
│   └── routes/              # auth, mesas, menu, ordenes, usuarios, reportes
├── public/                  # index.html (login), app.html (panel), css/, js/
├── tools/                   # verificar, crear-indices, migrar-passwords, reporte-duplicados
├── documentacion/           # Guías, documento técnico (PDF/DOCX) y capturas
├── Dockerfile · render.yaml · .env.example · package.json
```

## 🚀 Instalación local

### Opción A — con Podman (no necesitas instalar Node)

```powershell
git clone https://github.com/<tu-usuario>/piolinnosql.git
cd piolinnosql
copy .env.example .env        # y edita MONGODB_URI, JWT_SECRET y PASSWORD_INICIAL
podman build -t piolinnosql .
podman run --rm --env-file .env piolinnosql node tools/verificar.js
podman run --rm --env-file .env piolinnosql node tools/crear-indices.js
podman run --rm --env-file .env piolinnosql node tools/migrar-passwords.js
podman run -d --name piolin -p 3000:3000 --env-file .env piolinnosql
```

Abre **http://localhost:3000**.

### Opción B — con Node.js 20

```bash
npm install
cp .env.example .env          # llena tus datos
npm run verificar && npm run indices && npm run passwords
npm start
```

> **Importante:** tu IP debe estar en *Atlas → Network Access*. Los usuarios originales de `taqueria_nosql` tienen hashes de ejemplo (`hash_password_...`) que no son bcrypt; `migrar-passwords` les pone la contraseña de `PASSWORD_INICIAL` ya cifrada. Después cámbiala desde la vista **Usuarios** y borra esa variable.

## 👤 Cuentas de la base

| Rol | Nombre | Correo | Contraseña |
|---|---|---|---|
| Administrador | Carlos Administrador | `admin@taqueria.com` | la de `PASSWORD_INICIAL` |
| Mesero | Ana Mesera | `ana@taqueria.com` | la de `PASSWORD_INICIAL` |

## ☁️ Despliegue gratuito

1. Sube el repositorio a GitHub (el `.env` queda fuera gracias a `.gitignore`).
2. En **Render → New → Web Service**, conecta el repo; Render detecta el `Dockerfile`. Plan **Free**.
3. Agrega las variables `MONGODB_URI`, `DB_NAME`, `JWT_SECRET` y `JWT_EXPIRES`.
4. En **Atlas → Network Access** agrega `0.0.0.0/0` (Render Free no tiene IP fija; la protección queda en usuario + contraseña + TLS).
5. En **cron-job.org** crea un trabajo cada 10 min a `https://<tu-app>.onrender.com/api/salud` para que no se duerma.
6. *(Opcional)* Dominio `.me` gratis con Namecheap desde el GitHub Student Pack.

Guía paso a paso: [`documentacion/GUIA_DESPLIEGUE.md`](documentacion/GUIA_DESPLIEGUE.md).

## 📡 API REST

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| POST | `/api/auth/login` | público | Devuelve token JWT |
| GET | `/api/salud` | público | Ping a Atlas |
| GET / POST / PATCH / DELETE | `/api/mesas` | todos / admin | Mesas y su orden abierta |
| GET / POST / PUT / DELETE | `/api/menu`, `/api/menu/tacos`, `/api/menu/bebidas` | todos / admin | Catálogo |
| GET / POST | `/api/ordenes` | todos | Listar (con filtro `?estado=`) y crear |
| PATCH | `/api/ordenes/:id/estado` | todos | Avanzar el flujo de la comanda |
| DELETE | `/api/ordenes/:id` | admin | Borrado en cascada |
| GET / POST / PATCH | `/api/usuarios` | admin | Personal |
| GET | `/api/reportes` | admin | KPIs y rankings |

## 📸 Capturas

| Login | Nueva orden | Cocina |
|---|---|---|
| ![](documentacion/capturas/01_login.png) | ![](documentacion/capturas/04_nueva_orden.png) | ![](documentacion/capturas/05_cocina.png) |

| Mesas | Menú | Reportes |
|---|---|---|
| ![](documentacion/capturas/08_mesas_admin.png) | ![](documentacion/capturas/09_menu.png) | ![](documentacion/capturas/11_reportes.png) |

## 📚 Documentación adicional

- [Documento técnico (PDF)](documentacion/Documento_Tecnico_PiolinNoSQL.pdf)
- [Documentación técnica con diagramas](documentacion/DOCUMENTACION_TECNICA.md)
- [Guía de despliegue](documentacion/GUIA_DESPLIEGUE.md)
- [Catálogo de scripts](documentacion/SCRIPTS.md)
- [Reglas del negocio y del código](documentacion/REGLAS.md)
- [Historial de cambios](documentacion/CHANGELOG.md)

## 📄 Licencia

MIT © 2026 Jesús Castellanos Portugal
