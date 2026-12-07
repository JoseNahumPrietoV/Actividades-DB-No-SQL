// Panel principal: cada vista es una función que pinta <main id="vista">
const yo = API.usuario();
if (!API.token() || !yo) location.href = '/';
const esAdmin = yo && yo.rol === 'administrador';
const $vista = document.getElementById('vista');
let temporizador = null;           // polling de la vista de cocina
let carrito = { mesa: null, tacos: new Map(), bebidas: new Map() };

document.getElementById('nombreUsuario').textContent = yo?.nombre || '';
document.getElementById('rolUsuario').textContent = yo?.rol || '';
document.getElementById('salir').onclick = () => API.salir();
if (!esAdmin) document.querySelectorAll('.solo-admin').forEach(b => b.classList.add('oculto'));
document.querySelectorAll('.nav').forEach(b => b.onclick = () => ir(b.dataset.vista));

function aviso(texto, mal = false) {
  const d = document.createElement('div'); d.className = 'aviso' + (mal ? ' mal' : ''); d.textContent = texto;
  document.body.appendChild(d); setTimeout(() => d.remove(), 2800);
}
function cabeza(titulo, sub, extra = '') {
  return `<div class="cabeza"><div><h1>${titulo}</h1><p>${sub}</p></div>${extra}</div>`;
}
const ETQ = { pendiente: 'Pendiente', en_preparacion: 'En preparación', servida: 'Servida', pagada: 'Pagada' };
const SIG = { pendiente: ['en_preparacion', 'A cocina'], en_preparacion: ['servida', 'Marcar servida'], servida: ['pagada', 'Cobrar'] };

async function ir(nombre) {
  clearInterval(temporizador);
  document.querySelectorAll('.nav').forEach(b => b.classList.toggle('activo', b.dataset.vista === nombre));
  location.hash = nombre;
  try { await VISTAS[nombre](); } catch (e) { $vista.innerHTML = `<div class="caja">${esc(e.message)}</div>`; }
}

const VISTAS = {
  // ---------------- Mesas ----------------
  async mesas() {
    const mesas = await API.get('/mesas');
    const libres = mesas.filter(m => m.estado === 'disponible').length;
    $vista.innerHTML = cabeza('Mesas', `${mesas.length} mesas · ${libres} disponibles · toca una mesa para tomar su orden`, '<span class="en-vivo">Conectado a Atlas</span>') +
      `<div class="rejilla">${mesas.map(m => {
        const o = m.abiertas[0];
        return `<div class="mesa ${esc(m.estado)}" data-id="${m.id}">
          <div class="est">${esc(m.estado)}</div><div class="num">${esc(m.numero_mesa)}</div>
          <div class="det">${o ? `Orden #${o.id} · ${ETQ[o.estado]} · ${dinero(o.total)}` : 'Sin orden abierta'}</div></div>`;
      }).join('')}</div>` +
      (esAdmin ? `<div class="caja separada"><h3>Agregar mesa</h3><div class="fila-form"><div><label>Número de mesa</label><input id="nuevaMesa" type="number" min="1"></div><button class="btn prim" id="btnMesa">Agregar</button></div></div>` : '');
    $vista.querySelectorAll('.mesa').forEach(el => el.onclick = () => { carrito = { mesa: Number(el.dataset.id), tacos: new Map(), bebidas: new Map() }; ir('nueva'); });
    const b = document.getElementById('btnMesa');
    if (b) b.onclick = async () => { try { await API.post('/mesas', { numero_mesa: Number(document.getElementById('nuevaMesa').value) }); aviso('Mesa agregada'); ir('mesas'); } catch (e) { aviso(e.message, true); } };
  },

  // ---------------- Nueva orden ----------------
  async nueva() {
    const [mesas, menuCompleto] = await Promise.all([API.get('/mesas'), API.get('/menu')]);
    // El catálogo original trae productos repetidos: para tomar la orden se muestra uno de cada uno
    const unicos = (lista, llave) => [...new Map(lista.map(x => [llave(x), x]).reverse()).values()].reverse();
    const menu = { tacos: unicos(menuCompleto.tacos, t => t.nombre + '|' + t.precio),
                   bebidas: unicos(menuCompleto.bebidas, b => b.sabor + '|' + b.presentacion + '|' + b.precio) };
    let pestaña = 'tacos';
    const pintar = () => {
      const lista = pestaña === 'tacos'
        ? menu.tacos.map(t => `<button class="prod" data-tipo="tacos" data-id="${t.id}"><b>${esc(t.nombre)}</b><span>${dinero(t.precio)}</span></button>`)
        : menu.bebidas.map(b => `<button class="prod" data-tipo="bebidas" data-id="${b.id}"><b>${esc(b.sabor)}</b><small>${esc(b.presentacion)}</small><span>${dinero(b.precio)}</span></button>`);
      const renglones = [...carrito.tacos.entries()].map(([id, c]) => ({ tipo: 'tacos', id, c, p: menu.tacos.find(t => t.id === id) }))
        .concat([...carrito.bebidas.entries()].map(([id, c]) => ({ tipo: 'bebidas', id, c, p: menu.bebidas.find(b => b.id === id) })));
      const total = renglones.reduce((s, r) => s + r.c.cantidad * r.p.precio, 0);
      $vista.innerHTML = cabeza('Nueva orden', 'Elige la mesa, agrega tacos y bebidas y envía la comanda a cocina') +
        `<div class="columnas"><div class="caja">
          <div class="tabs"><button class="tab ${pestaña === 'tacos' ? 'activo' : ''}" data-p="tacos">Tacos (${menu.tacos.length})</button>
          <button class="tab ${pestaña === 'bebidas' ? 'activo' : ''}" data-p="bebidas">Bebidas (${menu.bebidas.length})</button></div>
          <div class="productos">${lista.join('')}</div></div>
        <div class="caja"><h3>Comanda</h3>
          <label>Mesa</label><select id="selMesa"><option value="">Selecciona…</option>${mesas.map(m => `<option value="${m.id}" ${carrito.mesa === m.id ? 'selected' : ''}>Mesa ${esc(m.numero_mesa)} (${esc(m.estado)})</option>`).join('')}</select>
          <div>${renglones.length ? renglones.map(r => `<div class="renglon"><div class="n">${esc(r.tipo === 'tacos' ? r.p.nombre : r.p.sabor + ' ' + r.p.presentacion)}
            <input class="nota" data-tipo="${r.tipo}" data-id="${r.id}" placeholder="Nota (sin cebolla…)" value="${esc(r.c.notas)}"></div>
            <div class="cant"><button data-tipo="${r.tipo}" data-id="${r.id}" data-d="-1">−</button><b>${r.c.cantidad}</b><button data-tipo="${r.tipo}" data-id="${r.id}" data-d="1">+</button></div></div>`).join('')
            : '<div class="vacio">Toca un producto para agregarlo</div>'}</div>
          <div class="total"><span>Total</span><span>${dinero(total)}</span></div>
          <button class="btn prim ancho" id="enviar" ${renglones.length ? '' : 'disabled'}>Enviar a cocina</button></div></div>`;
      $vista.querySelectorAll('.tab').forEach(t => t.onclick = () => { pestaña = t.dataset.p; pintar(); });
      $vista.querySelectorAll('.prod').forEach(p => p.onclick = () => {
        const m = carrito[p.dataset.tipo], id = Number(p.dataset.id);
        m.set(id, { cantidad: (m.get(id)?.cantidad || 0) + 1, notas: m.get(id)?.notas || '' }); pintar();
      });
      $vista.querySelectorAll('.cant button').forEach(b => b.onclick = () => {
        const m = carrito[b.dataset.tipo], id = Number(b.dataset.id), r = m.get(id);
        r.cantidad += Number(b.dataset.d); if (r.cantidad <= 0) m.delete(id); pintar();
      });
      $vista.querySelectorAll('.nota').forEach(i => i.onchange = () => { carrito[i.dataset.tipo].get(Number(i.dataset.id)).notas = i.value; });
      document.getElementById('selMesa').onchange = e => { carrito.mesa = Number(e.target.value) || null; };
      document.getElementById('enviar').onclick = async () => {
        if (!carrito.mesa) return aviso('Selecciona una mesa', true);
        try {
          const o = await API.post('/ordenes', { id_mesa: carrito.mesa,
            tacos: [...carrito.tacos].map(([id_taco, c]) => ({ id_taco, ...c })),
            bebidas: [...carrito.bebidas].map(([id_bebida, c]) => ({ id_bebida, ...c })) });
          aviso(`Orden #${o.id} enviada · ${dinero(o.total)}`);
          carrito = { mesa: null, tacos: new Map(), bebidas: new Map() }; ir('cocina');
        } catch (e) { aviso(e.message, true); }
      };
    };
    pintar();
  },

  // ---------------- Cocina (tablero en vivo) ----------------
  async cocina() {
    const pintar = async () => {
      const ordenes = await API.get('/ordenes?estado=pendiente,en_preparacion,servida');
      const carril = (estado) => {
        const lista = ordenes.filter(o => o.estado === estado).reverse();
        return `<div class="carril"><h3>${ETQ[estado]} <span>${lista.length}</span></h3>${lista.map(o => `
          <div class="comanda ${o.estado}"><div class="top"><b>Mesa ${esc(o.numero_mesa)}</b><span>#${o.id} · ${esc(o.fecha_hora.slice(11, 16))}</span></div>
          <ul>${o.tacos.map(t => `<li>${t.cantidad} × ${esc(t.nombre)} ${t.notas ? `<em>· ${esc(t.notas)}</em>` : ''}</li>`).join('')}
              ${o.bebidas.map(b => `<li>${b.cantidad} × ${esc(b.nombre)} ${b.notas ? `<em>· ${esc(b.notas)}</em>` : ''}</li>`).join('')}</ul>
          <button class="btn peq prim" data-id="${o.id}" data-e="${SIG[o.estado][0]}">${SIG[o.estado][1]}</button>
          <span class="det"> ${dinero(o.total)}</span></div>`).join('') || '<div class="vacio">Nada por aquí</div>'}</div>`;
      };
      $vista.innerHTML = cabeza('Cocina', 'Tablero de comandas; se actualiza solo cada 5 segundos', '<span class="en-vivo">En vivo</span>') +
        `<div class="kanban">${carril('pendiente')}${carril('en_preparacion')}${carril('servida')}</div>`;
      $vista.querySelectorAll('.comanda button').forEach(b => b.onclick = async () => {
        try { await API.patch(`/ordenes/${b.dataset.id}/estado`, { estado: b.dataset.e }); aviso(`Orden #${b.dataset.id}: ${ETQ[b.dataset.e]}`); pintar(); }
        catch (e) { aviso(e.message, true); }
      });
    };
    await pintar();
    temporizador = setInterval(() => pintar().catch(() => {}), 5000);
  },

  // ---------------- Historial de órdenes ----------------
  async ordenes() {
    const ordenes = await API.get('/ordenes');
    $vista.innerHTML = cabeza('Órdenes', `${ordenes.length} órdenes registradas en la colección ordenes`) +
      `<div class="caja"><table><thead><tr><th>#</th><th>Fecha</th><th>Mesa</th><th>Mesero</th><th>Detalle</th><th>Estado</th><th>Total</th>${esAdmin ? '<th></th>' : ''}</tr></thead><tbody>
      ${ordenes.map(o => `<tr><td>${o.id}</td><td>${esc(o.fecha_hora)}</td><td>${esc(o.numero_mesa)}</td><td>${esc(o.mesero || '—')}</td>
        <td>${[...o.tacos, ...o.bebidas].map(x => `${x.cantidad}× ${esc(x.nombre)}`).join(', ')}</td>
        <td><span class="pill ${o.estado}">${ETQ[o.estado]}</span></td><td>${dinero(o.total)}</td>
        ${esAdmin ? `<td><button class="btn peq rojo" data-id="${o.id}">Eliminar</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
    $vista.querySelectorAll('.rojo').forEach(b => b.onclick = async () => {
      if (!confirm(`¿Eliminar la orden #${b.dataset.id} y sus renglones?`)) return;
      try { await API.del('/ordenes/' + b.dataset.id); aviso('Orden eliminada'); ir('ordenes'); } catch (e) { aviso(e.message, true); }
    });
  },

  // ---------------- Menú (CRUD tacos y bebidas) ----------------
  async menu() {
    const menu = await API.get('/menu');
    $vista.innerHTML = cabeza('Menú', 'Catálogo de las colecciones tacos y bebidas') +
      `<div class="dos"><div class="caja"><h3>Tacos (${menu.tacos.length})</h3>
        <div class="fila-form"><div><label>Nombre</label><input id="tNombre" placeholder="Suadero"></div><div><label>Precio</label><input id="tPrecio" type="number" min="1" placeholder="20"></div><button class="btn prim" id="tAgregar">Agregar</button></div>
        <table><thead><tr><th>id</th><th>Nombre</th><th>Precio</th><th></th></tr></thead><tbody>
        ${menu.tacos.map(t => `<tr><td>${t.id}</td><td>${esc(t.nombre)}</td><td>${dinero(t.precio)}</td><td><button class="btn peq" data-ed="tacos" data-id="${t.id}">Editar</button> <button class="btn peq rojo" data-del="tacos" data-id="${t.id}">Borrar</button></td></tr>`).join('')}</tbody></table></div>
      <div class="caja"><h3>Bebidas (${menu.bebidas.length})</h3>
        <div class="fila-form"><div><label>Sabor</label><input id="bSabor" placeholder="Tamarindo"></div><div><label>Presentación</label><select id="bPres"><option>500ml</option><option>1L</option></select></div><div><label>Precio</label><input id="bPrecio" type="number" min="1" placeholder="20"></div><button class="btn prim" id="bAgregar">Agregar</button></div>
        <table><thead><tr><th>id</th><th>Sabor</th><th>Tamaño</th><th>Precio</th><th></th></tr></thead><tbody>
        ${menu.bebidas.map(b => `<tr><td>${b.id}</td><td>${esc(b.sabor)}</td><td>${esc(b.presentacion)}</td><td>${dinero(b.precio)}</td><td><button class="btn peq" data-ed="bebidas" data-id="${b.id}">Editar</button> <button class="btn peq rojo" data-del="bebidas" data-id="${b.id}">Borrar</button></td></tr>`).join('')}</tbody></table></div></div>`;
    const accion = async (fn, ok) => { try { await fn(); aviso(ok); ir('menu'); } catch (e) { aviso(e.message, true); } };
    document.getElementById('tAgregar').onclick = () => accion(() => API.post('/menu/tacos', { nombre: tNombre.value, precio: Number(tPrecio.value) }), 'Taco agregado');
    document.getElementById('bAgregar').onclick = () => accion(() => API.post('/menu/bebidas', { sabor: bSabor.value, presentacion: bPres.value, precio: Number(bPrecio.value) }), 'Bebida agregada');
    $vista.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirm('¿Borrar este producto?') && accion(() => API.del(`/menu/${b.dataset.del}/${b.dataset.id}`), 'Producto borrado'));
    $vista.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => {
      const tipo = b.dataset.ed, id = Number(b.dataset.id), p = menu[tipo].find(x => x.id === id);
      const precio = prompt('Nuevo precio', p.precio); if (precio === null) return;
      if (tipo === 'tacos') { const nombre = prompt('Nombre', p.nombre); if (nombre === null) return; accion(() => API.put(`/menu/tacos/${id}`, { nombre, precio: Number(precio) }), 'Taco actualizado'); }
      else accion(() => API.put(`/menu/bebidas/${id}`, { sabor: p.sabor, presentacion: p.presentacion, precio: Number(precio) }), 'Bebida actualizada');
    });
  },

  // ---------------- Usuarios ----------------
  async usuarios() {
    const us = await API.get('/usuarios');
    $vista.innerHTML = cabeza('Usuarios', 'Personal con acceso al sistema (colección usuarios)') +
      `<div class="caja"><h3>Nuevo usuario</h3><div class="fila-form">
        <div><label>Nombre</label><input id="uNombre"></div><div><label>Correo</label><input id="uCorreo" type="email"></div>
        <div><label>Contraseña (mín. 8)</label><input id="uPass" type="password"></div>
        <div><label>Rol</label><select id="uRol"><option>mesero</option><option>administrador</option></select></div>
        <button class="btn prim" id="uAgregar">Crear</button></div></div><br>
      <div class="caja"><table><thead><tr><th>id</th><th>Nombre</th><th>Correo</th><th>Rol</th><th>Registro</th><th>Estado</th><th></th></tr></thead><tbody>
      ${us.map(u => `<tr><td>${u.id}</td><td>${esc(u.nombre)}</td><td>${esc(u.correo)}</td><td><span class="pill">${esc(u.rol)}</span></td><td>${esc(u.fecha_registro || '')}</td>
        <td>${u.activo ? '<span class="pill servida">activo</span>' : '<span class="pill">inactivo</span>'}</td>
        <td><button class="btn peq" data-act="${u.id}" data-v="${u.activo ? 0 : 1}">${u.activo ? 'Desactivar' : 'Activar'}</button> <button class="btn peq" data-pw="${u.id}">Cambiar clave</button></td></tr>`).join('')}</tbody></table></div>`;
    const accion = async (fn, ok) => { try { await fn(); aviso(ok); ir('usuarios'); } catch (e) { aviso(e.message, true); } };
    document.getElementById('uAgregar').onclick = () => accion(() => API.post('/usuarios', { nombre: uNombre.value, correo: uCorreo.value, password: uPass.value, rol: uRol.value }), 'Usuario creado');
    $vista.querySelectorAll('[data-act]').forEach(b => b.onclick = () => accion(() => API.patch('/usuarios/' + b.dataset.act, { activo: b.dataset.v === '1' }), 'Usuario actualizado'));
    $vista.querySelectorAll('[data-pw]').forEach(b => b.onclick = () => { const p = prompt('Nueva contraseña (mínimo 8 caracteres)'); if (p) accion(() => API.patch('/usuarios/' + b.dataset.pw, { password: p }), 'Contraseña cambiada'); });
  },

  // ---------------- Reportes ----------------
  async reportes() {
    const r = await API.get('/reportes');
    const maxT = Math.max(1, ...r.topTacos.map(t => t.piezas));
    $vista.innerHTML = cabeza('Reportes', 'Calculados en Atlas con aggregate(): $facet, $group y $lookup') +
      `<div class="kpis"><div class="kpi"><small>Órdenes</small><b>${r.totales.ordenes}</b></div>
       <div class="kpi"><small>Vendido (pagadas)</small><b>${dinero(r.totales.vendido)}</b></div>
       <div class="kpi"><small>Ticket promedio</small><b>${dinero(r.totales.ticketPromedio)}</b></div>
       <div class="kpi"><small>Abiertas</small><b>${r.porEstado.filter(e => e._id !== 'pagada').reduce((s, e) => s + e.ordenes, 0)}</b></div></div>
      <div class="dos"><div class="caja"><h3>Tacos más pedidos</h3>${r.topTacos.map(t => `<div class="renglon"><div class="n">${esc(t.nombre)}<div class="barra"><i data-w="${Math.round(t.piezas / maxT * 100)}"></i></div></div><b>${t.piezas} pz</b></div>`).join('') || '<div class="vacio">Sin datos</div>'}</div>
      <div class="caja"><h3>Órdenes por estado</h3><table><thead><tr><th>Estado</th><th>Órdenes</th><th>Importe</th></tr></thead><tbody>
        ${r.porEstado.map(e => `<tr><td><span class="pill ${e._id}">${ETQ[e._id] || esc(e._id)}</span></td><td>${e.ordenes}</td><td>${dinero(e.importe)}</td></tr>`).join('')}</tbody></table>
        <h3 class="sep">Bebidas más pedidas</h3>${r.topBebidas.map(b => `<div class="renglon"><div class="n">${esc(b.nombre)}</div><b>${b.piezas} pz</b></div>`).join('') || '<div class="vacio">Sin datos</div>'}</div></div>`;
    $vista.querySelectorAll('.barra i').forEach(i => { i.style.width = i.dataset.w + '%'; });
  }
};

ir((location.hash.slice(1) in VISTAS && (esAdmin || !['menu', 'usuarios', 'reportes'].includes(location.hash.slice(1)))) ? location.hash.slice(1) : 'mesas');
