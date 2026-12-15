/* Panel Durval (vista previa). Todo vive en localStorage a través de data.js */
(function () {
  const D = window.DURVAL, $ = s => document.querySelector(s);
  let db = D.cargar();
  db.compras = db.compras || [];
  const $p = D.pesos, V = $('#vista');
  const ico = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const guardar = () => { D.guardar(db); burbujas(); };
  const hoy0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const fCorta = iso => new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
  const fLarga = iso => new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const costoV = v => v.items.reduce((a, i) => a + i.cant * i.costo, 0);
  const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const coincide = (txt, q) => { const n = norm(txt); return norm(q).split(/\s+/).filter(Boolean).every(w => n.includes(w)); };
  const textoP = p => p.nombre + ' ' + p.ref + ' ' + D.CATS[p.cat].n + ' ' + p.motos.join(' ');
  const prod = id => db.productos.find(p => p.id === id);
  const toast = t => { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.k); toast.k = setTimeout(() => e.hidden = true, 2600); };

  function rango(per) {
    const h = hoy0(), y = h.getFullYear(), m = h.getMonth();
    if (per === 'hoy') return [h, new Date(+h + 864e5)];
    if (per === 'semana') return [new Date(+h - 6 * 864e5), new Date(+h + 864e5)];
    if (per === 'mesant') return [new Date(y, m - 1, 1), new Date(y, m, 1)];
    if (per === '30') return [new Date(+h - 29 * 864e5), new Date(+h + 864e5)];
    if (per === 'ano') return [new Date(y, 0, 1), new Date(y + 1, 0, 1)];
    return [new Date(y, m, 1), new Date(y, m + 1, 1)];
  }
  const en = (arr, [a, b]) => arr.filter(x => { const d = new Date(x.fecha); return d >= a && d < b; });
  const suma = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
  const PER = { hoy: 'Hoy', semana: 'Últimos 7 días', mes: 'Este mes', mesant: 'Mes pasado', 30: 'Últimos 30 días', ano: 'Este año' };
  const selPer = (id, v) => `<select id="${id}" aria-label="Periodo">${Object.entries(PER).map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${n}</option>`).join('')}</select>`;

  function burbujas() {
    const n = db.solicitudes.filter(s => s.estado === 'Nueva').length, b = $('#nSol');
    b.textContent = n; b.hidden = !n;
    const k = db.productos.filter(p => p.stock <= p.min).length, c = $('#nInv');
    c.textContent = k; c.hidden = !k;
  }

  function modal(html, alMontar) {
    $('#modalCaja').innerHTML = html; $('#modal').hidden = false;
    const f = $('#modalCaja').querySelector('input,select,button'); f && f.focus();
    alMontar && alMontar($('#modalCaja'));
  }
  const cerrarModal = () => { $('#modal').hidden = true; };
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-cerrar]')) cerrarModal(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') cerrarModal(); });

  /* ---------------- gráfica de barras ---------------- */
  function grafDias(dias) {
    const h = hoy0(), datos = [];
    for (let i = dias - 1; i >= 0; i--) {
      const a = new Date(+h - i * 864e5), b = new Date(+a + 864e5);
      datos.push({ d: a, v: suma(en(db.ventas, [a, b]), v => v.total) });
    }
    const W = 640, H = 200, max = Math.max(...datos.map(d => d.v), 1), bw = W / dias;
    let s = `<svg viewBox="0 0 ${W} ${H + 22}" role="img" aria-label="Ventas por día de los últimos ${dias} días">`;
    [0.5, 1].forEach(f => { s += `<line x1="0" x2="${W}" y1="${H - H * f}" y2="${H - H * f}" stroke="#eee"/><text x="0" y="${H - H * f - 4}" font-size="10" fill="#8e8e93">${$p(max * f)}</text>`; });
    datos.forEach((d, i) => {
      const h = (d.v / max) * (H - 16);
      s += `<rect x="${i * bw + 2}" y="${H - h}" width="${bw - 4}" height="${h}" rx="3" fill="${i === dias - 1 ? '#2fb312' : '#1d1d1f'}"><title>${fCorta(d.d)}: ${$p(d.v)}</title></rect>`;
      if (i % 5 === 0 || i === dias - 1) s += `<text x="${i * bw + bw / 2}" y="${H + 16}" font-size="10" text-anchor="middle" fill="#8e8e93">${fCorta(d.d)}</text>`;
    });
    return s + '</svg>';
  }

  /* ---------------- vistas ---------------- */
  const VISTAS = {
    resumen() {
      const mes = en(db.ventas, rango('mes')), ant = en(db.ventas, rango('mesant')), hoy = en(db.ventas, rango('hoy'));
      const vm = suma(mes, v => v.total), va = suma(ant, v => v.total);
      const dia = new Date().getDate(), finAnt = new Date(new Date().getFullYear(), new Date().getMonth(), 0).getDate();
      const comp = va ? ((vm / dia) / (va / finAnt) - 1) * 100 : 0;
      const ub = vm - suma(mes, costoV);
      const bajos = db.productos.filter(p => p.stock <= p.min);
      const top = {}; mes.forEach(v => v.items.forEach(i => { top[i.nombre] = (top[i.nombre] || 0) + i.cant; }));
      const topL = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 5);
      return `<div class="cab"><div><h1>Resumen</h1><p>${new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
        </div>
      <div class="atajos">
        <button class="atajo verde" data-ir="caja">${ico('shopping-bag')}<b>Vender</b><span>Registrar una venta</span></button>
        <button class="atajo" data-accion="gasto">${ico('currency-circle-dollar')}<b>Anotar un gasto</b><span>Arriendo, servicios, nómina</span></button>
        <button class="atajo" data-accion="entrada">${ico('truck')}<b>Llegó mercancía</b><span>Sumar al inventario</span></button>
        <button class="atajo" data-accion="producto">${ico('plus')}<b>Nuevo producto</b><span>Sale en la página</span></button>
      </div>
      <div class="kpis">
        <div class="kpi"><span>Ventas de hoy</span><b>${$p(suma(hoy, v => v.total))}</b><small>${hoy.length} ventas</small></div>
        <div class="kpi"><span>Ventas del mes</span><b>${$p(vm)}</b><small class="${comp >= 0 ? 'sube' : 'baja'}">${comp >= 0 ? '+' : ''}${comp.toFixed(0)}% por día frente al mes pasado</small></div>
        <div class="kpi"><span>Ganancia bruta del mes</span><b>${$p(ub)}</b><small>${vm ? Math.round(ub / vm * 100) : 0}% de margen</small></div>
        <div class="kpi"><span>Por agotarse</span><b>${bajos.length}</b><small>productos con poco stock</small></div>
      </div>
      <div class="dos">
        <section class="panel graf"><h2>Ventas de los últimos 30 días</h2>${grafDias(30)}</section>
        <section class="panel"><h2>Lo más vendido este mes</h2>
          ${topL.length ? `<table class="tabla"><tbody>${topL.map(([n, c]) => `<tr><td>${esc(n)}</td><td class="num">${c} und.</td></tr>`).join('')}</tbody></table>` : '<p class="vacio">Aún no hay ventas este mes.</p>'}
        </section>
      </div>
      <div class="dos" style="margin-top:20px">
        <section class="panel"><h2>Últimas ventas <button class="btn btn-chico" data-ir="ventas">Ver todas</button></h2>
          <div class="envolver"><table class="tabla"><tbody>${db.ventas.slice(-6).reverse().map(v => `<tr><td>${v.id}</td><td>${fLarga(v.fecha)}</td><td>${esc(v.cliente)}</td><td class="num">${$p(v.total)}</td></tr>`).join('')}</tbody></table></div>
        </section>
        <section class="panel"><h2>Para pedir al proveedor <button class="btn btn-chico" data-ir="inventario">Inventario</button></h2>
          ${bajos.length ? `<table class="tabla"><tbody>${bajos.slice(0, 6).map(p => `<tr><td>${esc(p.nombre)}</td><td class="num"><span class="etq ${p.stock <= 0 ? 'ro' : 'am'}">${p.stock} und.</span></td></tr>`).join('')}</tbody></table>` : '<p class="vacio">Todo el inventario está bien.</p>'}
        </section>
      </div>`;
    },

    caja() {
      return `<div class="cab"><div><h1>Vender</h1><p>Toca los productos para agregarlos a la venta.</p></div></div>
      <div class="caja">
        <div><div class="filtro"><input id="cq" type="search" placeholder="Escribe y presiona Enter para agregar (ej: pastillas yamaha)" aria-label="Buscar producto"></div><div class="prods-caja" id="cprods"></div></div>
        <section class="panel ticket"><h2>Venta actual</h2><ul id="tItems"></ul><p class="vacio" id="tVacio">Agrega productos.</p>
          <label class="campo">Cliente<input id="tCli" placeholder="Cliente de mostrador" list="lCli"></label>
          <datalist id="lCli">${[...new Set(db.ventas.map(v => v.cliente))].map(c => `<option value="${esc(c)}">`).join('')}</datalist>
          <div class="tot"><span>Total</span><b id="tTot">$0</b></div>
          <label class="campo">Con cuánto paga (opcional)<input id="tRec" type="number" inputmode="numeric" min="0" placeholder="Ej: 50000"></label>
          <div class="rapidos" id="tRap"><button type="button" class="btn btn-chico" data-r="exacto">Exacto</button>${[20000, 50000, 100000].map(v => `<button type="button" class="btn btn-chico" data-r="${v}">${$p(v)}</button>`).join('')}</div>
          <p class="vue" id="tVue" aria-live="polite"></p>
          <fieldset style="border:0"><legend class="campo" style="margin-bottom:6px">Forma de pago</legend><div class="pagos">${['Efectivo', 'Nequi', 'Daviplata', 'Tarjeta'].map((p, i) => `<label><input type="radio" name="pago" value="${p}"${i ? '' : ' checked'}>${p}</label>`).join('')}</div></fieldset>
          <button class="btn btn-v" style="width:100%" id="cobrar">${ico('check')}Cobrar y registrar</button>
        </section>
      </div>`;
    },

    solicitudes() {
      return `<div class="cab"><div><h1>Solicitudes web</h1><p>Lo que la gente arma en el catálogo y envía por WhatsApp.</p></div></div>
      <section class="panel">${db.solicitudes.length ? db.solicitudes.map(s => `<div class="sol"><div>
        <b>${esc(s.nombre || 'Sin nombre')}</b> · <span style="color:#6e6e73">${fLarga(s.fecha)}${s.moto ? ' · ' + esc(s.moto) : ''}</span>
        <pre>${esc(s.msg)}</pre></div>
        <div style="display:grid;gap:8px;align-content:start">
          <select data-est="${s.id}" aria-label="Estado de la solicitud">${['Nueva', 'Respondida', 'Vendida', 'Perdida'].map(e => `<option${e === s.estado ? ' selected' : ''}>${e}</option>`).join('')}</select>
          ${s.items && s.items.length ? `<button class="btn btn-chico" data-vender="${s.id}">${ico('shopping-bag')}Pasar a venta</button>` : ''}
        </div></div>`).join('') : `<p class="vacio">Aún no llegan solicitudes. Prueba: abre la página, agrega repuestos a la lista y toca "Enviar por WhatsApp".</p>`}</section>`;
    },

    productos() {
      return `<div class="cab"><div><h1>Productos</h1><p>${db.productos.length} productos. Lo que marques como visible sale en el catálogo.</p></div>
        <div class="acc"><button class="btn" id="expP">${ico('download-simple')}Exportar</button><button class="btn btn-p" id="nuevoP">${ico('plus')}Nuevo producto</button></div></div>
      <section class="panel"><div class="filtro"><input id="pq" type="search" placeholder="Buscar por nombre, referencia, categoría o moto" aria-label="Buscar producto">
        <select id="pc" aria-label="Categoría"><option value="">Todas las categorías</option>${Object.entries(D.CATS).map(([k, c]) => `<option value="${k}">${c.n}</option>`).join('')}</select>
        <select id="ps" aria-label="Mostrar"><option value="">Todos</option><option value="bajo">Solo los que se acaban</option><option value="oculto">Solo ocultos</option></select></div>
        <div class="envolver"><table class="tabla"><thead><tr><th>Producto</th><th>Categoría</th><th class="num">Precio</th><th class="num">Costo</th><th class="num">Margen</th><th class="num">Stock</th><th>Catálogo</th><th></th></tr></thead><tbody id="ptb"></tbody></table></div></section>`;
    },

    inventario() {
      const val = suma(db.productos, p => p.stock * p.costo), valv = suma(db.productos, p => p.stock * p.precio);
      const lista = [...db.productos].sort((a, b) => (a.stock - a.min) - (b.stock - b.min));
      return `<div class="cab"><div><h1>Inventario</h1><p>Entradas de mercancía y existencias.</p></div>
        <div class="acc"><button class="btn btn-p" id="entrada">${ico('truck')}Registrar entrada de mercancía</button></div></div>
      <div class="kpis">
        <div class="kpi"><span>Unidades en bodega</span><b>${suma(db.productos, p => Math.max(0, p.stock))}</b></div>
        <div class="kpi"><span>Valor al costo</span><b>${$p(val)}</b></div>
        <div class="kpi"><span>Valor a precio de venta</span><b>${$p(valv)}</b></div>
        <div class="kpi"><span>Agotados</span><b>${db.productos.filter(p => p.stock <= 0).length}</b></div>
      </div>
      <section class="panel"><h2>Existencias</h2><div class="envolver"><table class="tabla"><thead><tr><th>Producto</th><th>Ref.</th><th class="num">Stock</th><th class="num">Mínimo</th><th>Estado</th><th></th></tr></thead><tbody>
      ${lista.map(p => `<tr><td>${esc(p.nombre)}</td><td>${esc(p.ref)}</td><td class="num">${p.stock}</td><td class="num">${p.min}</td>
        <td>${p.stock <= 0 ? '<span class="etq ro">Agotado</span>' : p.stock <= p.min ? '<span class="etq am">Pedir pronto</span>' : '<span class="etq">Bien</span>'}</td>
        <td class="num"><button class="btn btn-chico" data-ajuste="${p.id}">Ajustar</button></td></tr>`).join('')}</tbody></table></div></section>
      <section class="panel"><h2>Últimas entradas</h2>${db.compras.length ? `<table class="tabla"><thead><tr><th>Fecha</th><th>Producto</th><th>Proveedor</th><th class="num">Cant.</th><th class="num">Total</th></tr></thead><tbody>${db.compras.slice(0, 10).map(c => `<tr><td>${fCorta(c.fecha)}</td><td>${esc(c.nombre)}</td><td>${esc(c.proveedor)}</td><td class="num">${c.cant}</td><td class="num">${$p(c.cant * c.costo)}</td></tr>`).join('')}</tbody></table>` : '<p class="vacio">Aún no registras entradas.</p>'}</section>`;
    },

    ventas() {
      const per = VISTAS.ventas.per || 'mes', l = en(db.ventas, rango(per)).reverse();
      return `<div class="cab"><div><h1>Ventas</h1><p>${l.length} ventas · ${$p(suma(l, v => v.total))}</p></div>
        <div class="acc filtro">${selPer('vPer', per)}<button class="btn btn-v" data-ir="caja">${ico('plus')}Nueva venta</button></div></div>
      <section class="panel"><div class="envolver"><table class="tabla"><thead><tr><th>N.º</th><th>Fecha</th><th>Cliente</th><th>Pago</th><th class="num">Productos</th><th class="num">Total</th><th></th></tr></thead><tbody>
      ${l.map(v => `<tr><td>${v.id}</td><td>${fLarga(v.fecha)}</td><td>${esc(v.cliente)}</td><td>${v.pago}</td><td class="num">${suma(v.items, i => i.cant)}</td><td class="num"><b>${$p(v.total)}</b></td><td class="num"><button class="btn btn-chico" data-ver="${v.id}">Ver</button></td></tr>`).join('') || '<tr><td colspan="7" class="vacio">No hay ventas en este periodo.</td></tr>'}
      </tbody></table></div></section>`;
    },

    gastos() {
      const per = VISTAS.gastos.per || 'mes', l = en(db.gastos, rango(per)).sort((a, b) => b.fecha.localeCompare(a.fecha));
      return `<div class="cab"><div><h1>Gastos</h1><p>Arriendo, servicios, nómina y todo lo que sale del negocio.</p></div>
        <div class="acc filtro">${selPer('gPer', per)}<button class="btn btn-p" id="nuevoG">${ico('plus')}Registrar gasto</button></div></div>
      <section class="panel"><h2>${PER[per]} <span>${$p(suma(l, g => g.valor))}</span></h2><div class="envolver"><table class="tabla"><thead><tr><th>Fecha</th><th>Concepto</th><th>Tipo</th><th class="num">Valor</th><th></th></tr></thead><tbody>
      ${l.map(g => `<tr><td>${fCorta(g.fecha)}</td><td>${esc(g.concepto)}</td><td><span class="etq gr">${esc(g.cat)}</span></td><td class="num">${$p(g.valor)}</td><td class="num"><button class="btn btn-chico ico btn-r" data-borrarg="${g.id}" aria-label="Borrar gasto ${esc(g.concepto)}">${ico('trash')}</button></td></tr>`).join('') || '<tr><td colspan="5" class="vacio">Sin gastos en este periodo.</td></tr>'}
      </tbody></table></div></section>`;
    },

    contabilidad() {
      const per = VISTAS.contabilidad.per || 'mes', r = rango(per);
      const vs = en(db.ventas, r), gs = en(db.gastos, r), cs = en(db.compras, r);
      const ing = suma(vs, v => v.total), cv = suma(vs, costoV), ub = ing - cv, gt = suma(gs, g => g.valor), un = ub - gt;
      const porCat = {}; gs.forEach(g => porCat[g.cat] = (porCat[g.cat] || 0) + g.valor);
      const porPago = {}; vs.forEach(v => porPago[v.pago] = (porPago[v.pago] || 0) + v.total);
      const bar = (o) => { const m = Math.max(...Object.values(o), 1); return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="barra-f"><span>${esc(k)}</span><i style="width:${(v / m) * 100}%"></i><span class="num">${$p(v)}</span></div>`).join('') || '<p class="vacio">Sin datos.</p>'; };
      const iva = ing - ing / 1.19, comp = suma(cs, c => c.cant * c.costo);
      return `<div class="cab"><div><h1>Contabilidad</h1><p>Cuánto entra, cuánto sale y cuánto queda.</p></div>
        <div class="acc filtro">${selPer('cPer', per)}<button class="btn" id="expL">${ico('download-simple')}Libro en Excel (CSV)</button><button class="btn" id="facturar">${ico('receipt')}${(db.facturas || []).some(f => f.venta === v.id) ? 'Ver factura' : 'Hacer factura electrónica'}</button></div></div>
      <div class="kpis">
        <div class="kpi"><span>Ingresos por ventas</span><b>${$p(ing)}</b><small>${vs.length} ventas</small></div>
        <div class="kpi"><span>Ganancia bruta</span><b>${$p(ub)}</b><small>${ing ? Math.round(ub / ing * 100) : 0}% de margen</small></div>
        <div class="kpi"><span>Gastos</span><b>${$p(gt)}</b></div>
        <div class="kpi"><span>Ganancia neta</span><b style="color:${un >= 0 ? '#1f8a0a' : '#c4281c'}">${$p(un)}</b></div>
      </div>
      <div class="dos">
        <section class="panel"><h2>Estado de resultados · ${PER[per]}</h2>
          <table class="er"><tbody>
            <tr><td>Ventas</td><td>${$p(ing)}</td></tr>
            <tr class="sub"><td>Costo de la mercancía vendida</td><td>− ${$p(cv)}</td></tr>
            <tr class="fuerte"><td>Ganancia bruta</td><td>${$p(ub)}</td></tr>
            ${Object.entries(porCat).map(([k, v]) => `<tr class="sub"><td>${esc(k)}</td><td>− ${$p(v)}</td></tr>`).join('')}
            <tr class="fuerte"><td>Ganancia neta</td><td>${$p(un)}</td></tr>
          </tbody></table>
          <p class="nota">IVA aproximado incluido en las ventas (19 %): ${$p(iva)}. Es una guía: las cifras oficiales las confirma el contador.</p>
        </section>
        <div>
          <section class="panel"><h2>Ventas por forma de pago</h2><div class="barras">${bar(porPago)}</div></section>
          <section class="panel"><h2>Gastos por tipo</h2><div class="barras">${bar(porCat)}</div></section>
          <section class="panel"><h2>Flujo de caja</h2><table class="er"><tbody>
            <tr><td>Entró por ventas</td><td>${$p(ing)}</td></tr>
            <tr class="sub"><td>Salió en gastos</td><td>− ${$p(gt)}</td></tr>
            <tr class="sub"><td>Salió en compras de mercancía</td><td>− ${$p(comp)}</td></tr>
            <tr class="fuerte"><td>Saldo del periodo</td><td>${$p(ing - gt - comp)}</td></tr></tbody></table></section>
        </div>
      </div>`;
    },

    clientes() {
      const m = {};
      db.ventas.forEach(v => { if (/mostrador/i.test(v.cliente)) return; const c = m[v.cliente] ||= { n: v.cliente, k: 0, t: 0, u: v.fecha }; c.k++; c.t += v.total; if (v.fecha > c.u) c.u = v.fecha; });
      const l = Object.values(m).sort((a, b) => b.t - a.t);
      return `<div class="cab"><div><h1>Clientes</h1><p>Quién te compra más. Los nombres son de ejemplo.</p></div></div>
      <section class="panel"><div class="envolver"><table class="tabla"><thead><tr><th>Cliente</th><th class="num">Compras</th><th class="num">Total comprado</th><th>Última compra</th></tr></thead><tbody>
      ${l.map(c => `<tr><td>${esc(c.n)}</td><td class="num">${c.k}</td><td class="num">${$p(c.t)}</td><td>${fCorta(c.u)}</td></tr>`).join('') || '<tr><td colspan="4" class="vacio">Aún no hay clientes con nombre.</td></tr>'}</tbody></table></div></section>`;
    },

    facturas() {
      const l = (db.facturas || []).slice().reverse(), sin = db.ventas.filter(v => !(db.facturas || []).some(f => f.venta === v.id)).slice(-8).reverse();
      return `<div class="cab"><div><h1>Facturas</h1><p>${l.length} facturas electrónicas · ${$p(suma(l, f => f.total))}</p></div></div>
      <p class="nota" style="margin-bottom:16px">Vista previa: las facturas tienen todo lo que pide la ley en Colombia, pero quedan marcadas como ejemplo. Para que sean válidas, la página se conecta con un proveedor tecnológico autorizado por la DIAN y con la resolución de numeración de Durval.</p>
      <section class="panel"><h2>Facturas hechas</h2><div class="envolver"><table class="tabla"><thead><tr><th>Número</th><th>Fecha</th><th>Cliente</th><th>Documento</th><th>Pago</th><th class="num">Total</th><th></th></tr></thead><tbody>
      ${l.map(f => `<tr><td><b>${esc(f.prefijo)}${f.numero}</b></td><td>${fLarga(f.fecha)}</td><td>${esc(f.comprador.nombre)}</td><td>${esc(f.comprador.tdoc)} ${esc(f.comprador.doc)}</td><td>${esc(f.forma)}</td><td class="num">${$p(f.total)}</td><td class="num"><button class="btn btn-chico" data-fac="${f.numero}">${ico('printer')}Ver</button></td></tr>`).join('') || '<tr><td colspan="7" class="vacio">Aún no hay facturas. Hazlas desde una venta.</td></tr>'}
      </tbody></table></div></section>
      <section class="panel"><h2>Ventas sin factura</h2><div class="envolver"><table class="tabla"><tbody>
      ${sin.map(v => `<tr><td>${v.id}</td><td>${fLarga(v.fecha)}</td><td>${esc(v.cliente)}</td><td class="num">${$p(v.total)}</td><td class="num"><button class="btn btn-chico btn-p" data-facv="${v.id}">${ico('receipt')}Facturar</button></td></tr>`).join('') || '<tr><td class="vacio">Todas las ventas tienen factura.</td></tr>'}
      </tbody></table></div></section>`;
    },
    ajustes() {
      const a = db.ajustes, F = db.fiscal = Object.assign({}, window.DurvalFactura.FISCAL, db.fiscal || {});
      return `<div class="cab"><div><h1>Ajustes</h1><p>Estos datos salen en la página.</p></div></div>
      <section class="panel"><form class="form" id="fAj">
        <label class="campo">WhatsApp del almacén<input name="wa" inputmode="tel" value="${esc(a.wa)}" placeholder="Ej: 300 123 4567"></label>
        <label class="campo">Horario<input name="horario" value="${esc(a.horario)}" placeholder="Ej: Lunes a sábado, 8 a. m. a 6 p. m."></label>
        <label class="campo todo">Dirección<input name="direccion" value="${esc(a.direccion)}"></label>
        <div class="todo"><button class="btn btn-p">${ico('check')}Guardar</button></div>
      </form></section>
      <section class="panel"><h2>Datos para facturar</h2><p class="nota" style="margin-bottom:12px">Salen en cada factura electrónica. Los da el RUT y la resolución de numeración que entrega la DIAN.</p>
      <form class="form" id="fFis">
        <label class="campo todo">Razón social<input name="razon" value="${esc(F.razon)}"></label>
        <label class="campo">NIT (sin dígito de verificación)<input name="nit" inputmode="numeric" value="${esc(F.nit)}" placeholder="Por confirmar"></label>
        <label class="campo">Dígito de verificación<input name="dv" inputmode="numeric" maxlength="1" value="${esc(F.dv)}"></label>
        <label class="campo">Régimen<select name="regimen">${['Responsable de IVA', 'No responsable de IVA', 'Régimen Simple de Tributación'].map(r => `<option${r === F.regimen ? ' selected' : ''}>${r}</option>`).join('')}</select></label>
        <label class="campo">IVA de los productos (%)<input name="iva" type="number" min="0" max="19" value="${F.iva}"></label>
        <label class="campo todo">Actividad económica (CIIU)<input name="actividad" value="${esc(F.actividad)}"></label>
        <label class="campo todo">Dirección fiscal<input name="direccion" value="${esc(F.direccion)}" placeholder="Por confirmar"></label>
        <label class="campo">Teléfono<input name="telefono" value="${esc(F.telefono)}"></label>
        <label class="campo">Correo de facturación<input name="correo" type="email" value="${esc(F.correo)}"></label>
        <label class="campo">Resolución DIAN No.<input name="resolucion" inputmode="numeric" value="${esc(F.resolucion)}" placeholder="Por confirmar"></label>
        <label class="campo">Fecha de la resolución<input name="resFecha" type="date" value="${esc(F.resFecha)}"></label>
        <label class="campo">Prefijo<input name="prefijo" value="${esc(F.prefijo)}"></label>
        <label class="campo">Vigencia (meses)<input name="vigencia" type="number" min="1" value="${F.vigencia}"></label>
        <label class="campo">Numeración desde<input name="desde" type="number" min="1" value="${F.desde}"></label>
        <label class="campo">Hasta<input name="hasta" type="number" min="1" value="${F.hasta}"></label>
        <div class="todo"><button class="btn btn-p">${ico('check')}Guardar datos para facturar</button></div>
      </form></section>
      <section class="panel"><h2>Datos</h2><div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn" id="copia">${ico('download-simple')}Descargar copia de seguridad</button>
        <button class="btn btn-r" id="reinicio">${ico('arrow-counter-clockwise')}Volver a los datos de ejemplo</button></div>
        <p class="nota">En la versión real los datos se guardan en la nube, con usuario y contraseña, y puedes entrar desde el celular o el computador.</p></section>`;
    }
  };

  /* ---------------- montaje por vista ---------------- */
  let ticket = [];
  const MONTAR = {
    caja() {
      const pintarP = () => {
        const t = $('#cq').value;
        $('#cprods').innerHTML = db.productos.filter(p => coincide(textoP(p), t)).map(p =>
          `<button type="button" data-add="${p.id}"${p.stock <= 0 ? ' disabled' : ''}><b>${esc(p.nombre)}</b><span>${$p(p.precio)} · ${p.stock} en bodega</span></button>`).join('');
      };
      const pintarT = () => {
        $('#tVacio').hidden = !!ticket.length;
        $('#tItems').innerHTML = ticket.map((i, k) => `<li><span>${esc(i.nombre)}</span><span>${i.cant} × ${$p(i.precio)}</span><button class="btn btn-chico ico" data-q="${k}" aria-label="Quitar ${esc(i.nombre)}">${ico(i.cant > 1 ? 'minus' : 'trash')}</button></li>`).join('');
        $('#tTot').textContent = $p(suma(ticket, i => i.cant * i.precio));
        vueltas();
      };
      const vueltas = () => { const r = +$('#tRec').value || 0, t = suma(ticket, i => i.cant * i.precio); $('#tVue').textContent = r ? (r >= t ? 'Vueltas: ' + $p(r - t) : 'Faltan ' + $p(t - r)) : ''; };
      $('#tRec').oninput = vueltas;
      $('#tRap').onclick = e => { const b = e.target.closest('[data-r]'); if (b) { $('#tRec').value = b.dataset.r === 'exacto' ? suma(ticket, i => i.cant * i.precio) : b.dataset.r; vueltas(); } };
      $('#cq').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const b = $('#cprods [data-add]:not(:disabled)'); if (b) { b.click(); $('#cq').value = ''; pintarP(); } } };
      $('#cq').oninput = pintarP;
      setTimeout(() => $('#cq').focus(), 0);
      $('#cprods').onclick = e => {
        const b = e.target.closest('[data-add]'); if (!b) return;
        const p = prod(b.dataset.add), y = ticket.find(i => i.id === p.id);
        if (y) { if (y.cant < p.stock) y.cant++; else return toast('No hay más unidades en bodega'); }
        else ticket.push({ id: p.id, nombre: p.nombre, cant: 1, precio: p.precio, costo: p.costo });
        pintarT(); toast('+1 ' + p.nombre);
      };
      $('#tItems').onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; const i = ticket[b.dataset.q]; if (--i.cant < 1) ticket.splice(b.dataset.q, 1); pintarT(); };
      $('#cobrar').onclick = () => {
        if (!ticket.length) return toast('Agrega al menos un producto');
        const n = db.ventas.reduce((m, v) => Math.max(m, +v.id.slice(1) || 0), 0) + 1;
        const v = { id: 'V' + String(n).padStart(4, '0'), fecha: new Date().toISOString(), items: ticket, total: suma(ticket, i => i.cant * i.precio), pago: document.querySelector('[name=pago]:checked').value, cliente: $('#tCli').value.trim() || 'Cliente de mostrador' };
        ticket.forEach(i => { const p = prod(i.id); if (p) p.stock -= i.cant; });
        db.ventas.push(v); ticket = []; guardar();
        toast(`Venta ${v.id} registrada: ${$p(v.total)}`);
        verVenta(v.id); ir('caja');
      };
      pintarP(); pintarT();
    },
    solicitudes() {
      V.querySelectorAll('[data-est]').forEach(s => s.onchange = () => { db.solicitudes.find(x => x.id === s.dataset.est).estado = s.value; guardar(); toast('Estado guardado'); });
      V.querySelectorAll('[data-vender]').forEach(b => b.onclick = () => {
        const s = db.solicitudes.find(x => x.id === b.dataset.vender);
        ticket = s.items.map(i => { const p = prod(i.id); return p ? { id: p.id, nombre: p.nombre, cant: Math.min(i.cant, Math.max(p.stock, 0)) || 1, precio: p.precio, costo: p.costo } : null; }).filter(Boolean);
        s.estado = 'Vendida'; guardar(); ir('caja'); if (s.nombre) $('#tCli').value = s.nombre;
      });
    },
    productos() {
      const pintar = () => {
        const t = $('#pq').value, c = $('#pc').value, so = $('#ps').value;
        $('#ptb').innerHTML = db.productos.filter(p => (!c || p.cat === c) && (!so || (so === 'bajo' ? p.stock <= p.min : !p.visible)) && coincide(textoP(p), t)).map(p => `<tr>
          <td><div class="celda-p"><span class="mini">${p.foto ? `<img src="${p.foto}" alt="">` : ico(D.CATS[p.cat].i)}</span><span>${esc(p.nombre)}<br><small style="color:#6e6e73">Ref. ${esc(p.ref)}</small></span></div></td>
          <td>${D.CATS[p.cat].n}</td><td class="num">${$p(p.precio)}</td><td class="num">${$p(p.costo)}</td><td class="num">${p.precio ? Math.round((1 - p.costo / p.precio) * 100) : 0}%</td>
          <td class="num"><span class="paso"><button class="btn btn-chico ico" data-st="-1" data-id="${p.id}" aria-label="Restar uno a ${esc(p.nombre)}">${ico('minus')}</button><span class="etq ${p.stock <= 0 ? 'ro' : p.stock <= p.min ? 'am' : ''}">${p.stock}</span><button class="btn btn-chico ico" data-st="1" data-id="${p.id}" aria-label="Sumar uno a ${esc(p.nombre)}">${ico('plus')}</button></span></td>
          <td>${p.visible ? '<span class="etq">Visible</span>' : '<span class="etq gr">Oculto</span>'}</td>
          <td class="num" style="white-space:nowrap"><button class="btn btn-chico ico" data-edit="${p.id}" aria-label="Editar ${esc(p.nombre)}">${ico('pencil-simple')}</button> <button class="btn btn-chico ico btn-r" data-del="${p.id}" aria-label="Borrar ${esc(p.nombre)}">${ico('trash')}</button></td></tr>`).join('');
      };
      $('#pq').oninput = pintar; $('#pc').onchange = pintar; $('#ps').onchange = pintar;
      $('#nuevoP').onclick = () => editarP(null);
      $('#ptb').onclick = e => {
        const st = e.target.closest('[data-st]'); if (st) { const p = prod(st.dataset.id); p.stock = Math.max(0, p.stock + +st.dataset.st); guardar(); pintar(); return; }
        const ed = e.target.closest('[data-edit]'), dl = e.target.closest('[data-del]');
        if (ed) editarP(ed.dataset.edit);
        if (dl && confirm('¿Borrar este producto? Las ventas pasadas no se tocan.')) { db.productos = db.productos.filter(p => p.id !== dl.dataset.del); guardar(); pintar(); toast('Producto borrado'); }
      };
      $('#expP').onclick = () => csv('productos-durval.csv', [['Referencia', 'Producto', 'Categoría', 'Motos', 'Precio', 'Costo', 'Stock', 'Mínimo', 'Visible'], ...db.productos.map(p => [p.ref, p.nombre, D.CATS[p.cat].n, p.motos.join(' / '), p.precio, p.costo, p.stock, p.min, p.visible ? 'Sí' : 'No'])]);
      pintar();
    },
    inventario() {
      $('#entrada').onclick = () => entrada();
      V.querySelectorAll('[data-ajuste]').forEach(b => b.onclick = () => {
        const p = prod(b.dataset.ajuste);
        modal(`<h2 id="mTit">Ajustar existencias</h2><p style="margin-bottom:14px">${esc(p.nombre)}</p><form class="form" id="fA">
          <label class="campo">Unidades contadas<input name="s" type="number" min="0" required value="${p.stock}"></label>
          <label class="campo">Mínimo para avisar<input name="m" type="number" min="0" required value="${p.min}"></label>
          <div class="modal-pie todo"><button type="button" class="btn" data-cerrar>Cancelar</button><button class="btn btn-p">Guardar</button></div></form>`, c => c.querySelector('form').onsubmit = e => {
          e.preventDefault(); p.stock = +e.target.s.value; p.min = +e.target.m.value; guardar(); cerrarModal(); ir('inventario'); toast('Existencias actualizadas');
        });
      });
    },
    ventas() { $('#vPer').onchange = e => { VISTAS.ventas.per = e.target.value; ir('ventas'); }; V.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => verVenta(b.dataset.ver)); },
    gastos() {
      $('#gPer').onchange = e => { VISTAS.gastos.per = e.target.value; ir('gastos'); };
      V.querySelectorAll('[data-borrarg]').forEach(b => b.onclick = () => { if (confirm('¿Borrar este gasto?')) { db.gastos = db.gastos.filter(g => g.id !== b.dataset.borrarg); guardar(); ir('gastos'); } });
      $('#nuevoG').onclick = () => nuevoGasto();
    },
    _g() {
      return modal(`<h2 id="mTit">Registrar gasto</h2><form class="form" id="fG">
        <div class="rapidos todo">${[['Arriendo del local', 'Arriendo'], ['Energía', 'Servicios'], ['Agua', 'Servicios'], ['Internet y celular', 'Servicios'], ['Nómina', 'Nómina'], ['Transporte', 'Transporte']].map(([c, t]) => `<button type="button" class="btn btn-chico" data-gc="${c}" data-gt="${t}">${c}</button>`).join('')}</div>
        <label class="campo todo">Concepto<input name="c" required placeholder="Ej: Recibo de energía"></label>
        <label class="campo">Tipo<select name="t">${['Arriendo', 'Servicios', 'Nómina', 'Publicidad', 'Transporte', 'Impuestos', 'Mantenimiento', 'Otros'].map(x => `<option>${x}</option>`).join('')}</select></label>
        <label class="campo">Valor<input name="v" type="number" min="1" required inputmode="numeric"></label>
        <label class="campo">Fecha<input name="f" type="date" required value="${new Date().toISOString().slice(0, 10)}"></label>
        <div class="modal-pie todo"><button type="button" class="btn" data-cerrar>Cancelar</button><button class="btn btn-p">Guardar gasto</button></div></form>`, c => { const f0 = c.querySelector('form'); c.querySelector('.rapidos').onclick = e => { const b = e.target.closest('[data-gc]'); if (b) { f0.c.value = b.dataset.gc; f0.t.value = b.dataset.gt; f0.v.focus(); } }; f0.onsubmit = e => {
        e.preventDefault(); const f = e.target;
        db.gastos.push({ id: 'G' + Date.now(), fecha: new Date(f.f.value + 'T12:00').toISOString(), concepto: f.c.value.trim(), cat: f.t.value, valor: +f.v.value });
        guardar(); cerrarModal(); ir(actual); toast('Gasto guardado');
      }; });
    },
    contabilidad() {
      $('#cPer').onchange = e => { VISTAS.contabilidad.per = e.target.value; ir('contabilidad'); };
      $('#expL').onclick = () => {
        const r = rango(VISTAS.contabilidad.per || 'mes'), filas = [['Fecha', 'Tipo', 'Detalle', 'Ingreso', 'Egreso']];
        en(db.ventas, r).forEach(v => filas.push([v.fecha.slice(0, 10), 'Venta ' + v.id, v.cliente + ' (' + v.pago + ')', v.total, '']));
        en(db.gastos, r).forEach(g => filas.push([g.fecha.slice(0, 10), 'Gasto: ' + g.cat, g.concepto, '', g.valor]));
        en(db.compras, r).forEach(c => filas.push([c.fecha.slice(0, 10), 'Compra de mercancía', c.cant + ' x ' + c.nombre + ' (' + c.proveedor + ')', '', c.cant * c.costo]));
        filas.splice(1, filas.length, ...filas.slice(1).sort((a, b) => a[0].localeCompare(b[0])));
        csv('libro-durval.csv', filas);
      };
    },
    facturas() {
      V.querySelectorAll('[data-fac]').forEach(b => b.onclick = () => window.DurvalFactura.imprimir(db.facturas.find(f => f.numero === +b.dataset.fac), db.fiscal));
      V.querySelectorAll('[data-facv]').forEach(b => b.onclick = () => facturar(db.ventas.find(v => v.id === b.dataset.facv)));
    },
    ajustes() {
      $('#fFis').onsubmit = e => { e.preventDefault(); const f = e.target; ['razon', 'nit', 'dv', 'regimen', 'actividad', 'direccion', 'telefono', 'correo', 'resolucion', 'resFecha', 'prefijo'].forEach(k => db.fiscal[k] = f[k].value.trim()); ['iva', 'vigencia', 'desde', 'hasta'].forEach(k => db.fiscal[k] = +f[k].value || 0); guardar(); toast('Datos para facturar guardados'); };
      $('#fAj').onsubmit = e => { e.preventDefault(); const f = e.target; Object.assign(db.ajustes, { wa: f.wa.value.trim(), horario: f.horario.value.trim(), direccion: f.direccion.value.trim() }); guardar(); toast('Guardado. Ya se ve en la página.'); };
      $('#copia').onclick = () => bajar('durval-copia.json', JSON.stringify(db, null, 1), 'application/json');
      $('#reinicio').onclick = () => { if (confirm('¿Borrar todo y volver a los datos de ejemplo?')) { db = D.reiniciar(); db.compras = []; ir('resumen'); toast('Listo'); } };
    }
  };

  function nuevoGasto() { MONTAR._g(); }

  function verVenta(id) {
    const v = db.ventas.find(x => x.id === id);
    modal(`<h2 id="mTit">Venta ${v.id}</h2><p style="color:#6e6e73;margin-bottom:12px">${fLarga(v.fecha)} · ${esc(v.cliente)} · ${v.pago}</p>
      <table class="tabla"><tbody>${v.items.map(i => `<tr><td>${i.cant} × ${esc(i.nombre)}</td><td class="num">${$p(i.cant * i.precio)}</td></tr>`).join('')}
      <tr><td><b>Total</b></td><td class="num"><b>${$p(v.total)}</b></td></tr></tbody></table>
      <div class="modal-pie"><button class="btn btn-r" id="anular">${ico('arrow-counter-clockwise')}Anular venta</button><button class="btn" onclick="print()">${ico('printer')}Imprimir</button><button class="btn btn-p" data-cerrar>Listo</button></div>`,
      c => { c.querySelector('#facturar').onclick = () => { cerrarModal(); facturar(v); }; c.querySelector('#anular').onclick = () => {
        if ((db.facturas || []).some(f => f.venta === v.id)) return alert('Esta venta ya tiene factura electrónica. Para anularla se hace una nota crédito (la hace el contador o el proveedor de facturación).');
        if (!confirm('¿Anular esta venta? Los productos vuelven al inventario.')) return;
        v.items.forEach(i => { const p = prod(i.id); if (p) p.stock += i.cant; });
        db.ventas = db.ventas.filter(x => x !== v); guardar(); cerrarModal(); ir(actual); toast('Venta anulada');
      }; });
  }

  function facturar(v) { window.DurvalFactura.abrir({ venta: v, db, guardar: () => { guardar(); if (actual === 'facturas') ir('facturas'); }, modal, cerrar: cerrarModal, toast }); }

  function entrada() {
    modal(`<h2 id="mTit">Entrada de mercancía</h2><form class="form">
      <label class="campo todo">Producto<select name="p">${db.productos.map(p => `<option value="${p.id}">${esc(p.nombre)} (${p.stock} en bodega)</option>`).join('')}</select></label>
      <label class="campo">Cantidad<input name="c" type="number" min="1" required value="1"></label>
      <label class="campo">Costo por unidad<input name="u" type="number" min="0" required></label>
      <label class="campo todo">Proveedor<input name="v" placeholder="Ej: Distribuidora de Medellín"></label>
      <div class="modal-pie todo"><button type="button" class="btn" data-cerrar>Cancelar</button><button class="btn btn-p">Sumar al inventario</button></div></form>`, c => {
      const f = c.querySelector('form'), sync = () => { f.u.value = prod(f.p.value).costo; };
      f.p.onchange = sync; sync();
      f.onsubmit = e => {
        e.preventDefault(); const p = prod(f.p.value), n = +f.c.value, u = +f.u.value;
        p.stock += n; p.costo = u;
        db.compras.unshift({ id: 'C' + Date.now(), fecha: new Date().toISOString(), pid: p.id, nombre: p.nombre, cant: n, costo: u, proveedor: f.v.value.trim() || 'Sin proveedor' });
        guardar(); cerrarModal(); ir('inventario'); toast(`+${n} ${p.nombre}`);
      };
    });
  }

  function editarP(id) {
    const p = id ? prod(id) : { id: 'p' + Date.now(), nombre: '', cat: 'motor', motos: [D.TODAS], precio: '', costo: '', stock: 0, min: 2, ref: '', foto: '', visible: true };
    let foto = p.foto;
    modal(`<h2 id="mTit">${id ? 'Editar producto' : 'Nuevo producto'}</h2><form class="form">
      <div class="campo todo foto-campo"><span class="mini" id="fPrev">${foto ? `<img src="${foto}" alt="">` : ico('camera')}</span>
        <label class="btn btn-chico">${ico('upload-simple')}Subir foto<input type="file" accept="image/*" id="fArch" hidden></label></div>
      <label class="campo todo">Nombre<input name="n" required value="${esc(p.nombre)}" placeholder="Ej: Pastillas de freno delanteras"></label>
      <label class="campo">Categoría<select name="c">${Object.entries(D.CATS).map(([k, c]) => `<option value="${k}"${k === p.cat ? ' selected' : ''}>${c.n}</option>`).join('')}</select></label>
      <label class="campo">Referencia<input name="r" value="${esc(p.ref)}"></label>
      <label class="campo">Precio de venta<input name="pv" type="number" min="0" required value="${p.precio}"></label>
      <label class="campo">Costo<input name="co" type="number" min="0" required value="${p.costo}"></label>
      <label class="campo">Stock<input name="s" type="number" required value="${p.stock}"></label>
      <label class="campo">Avisar cuando queden<input name="m" type="number" min="0" required value="${p.min}"></label>
      <fieldset class="campo todo" style="border:0"><legend style="margin-bottom:6px">Sirve para</legend><div class="marcas">${[D.TODAS, ...D.MARCAS].map(m => `<label><input type="checkbox" name="mo" value="${m}"${p.motos.includes(m) ? ' checked' : ''}>${m === D.TODAS ? 'Casi todas las motos' : m}</label>`).join('')}</div></fieldset>
      <label class="check todo"><input type="checkbox" name="vi"${p.visible ? ' checked' : ''}>Mostrar en el catálogo de la página</label>
      <div class="modal-pie todo"><button type="button" class="btn" data-cerrar>Cancelar</button><button class="btn btn-p">Guardar</button></div></form>`, c => {
      c.querySelector('#fArch').onchange = async e => {
        const a = e.target.files[0]; if (!a) return;
        const img = await createImageBitmap(a), k = Math.min(1, 600 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas'); cv.width = img.width * k; cv.height = img.height * k;
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        foto = cv.toDataURL('image/webp', 0.8);
        c.querySelector('#fPrev').innerHTML = `<img src="${foto}" alt="">`;
      };
      c.querySelector('form').onsubmit = e => {
        e.preventDefault(); const f = e.target, motos = [...f.querySelectorAll('[name=mo]:checked')].map(x => x.value);
        Object.assign(p, { nombre: f.n.value.trim(), cat: f.c.value, ref: f.r.value.trim() || '—', precio: +f.pv.value, costo: +f.co.value, stock: +f.s.value, min: +f.m.value, motos: motos.length ? motos : [D.TODAS], visible: f.vi.checked, foto });
        if (!id) db.productos.unshift(p);
        guardar(); cerrarModal(); ir('productos'); toast('Producto guardado');
      };
    });
  }

  function bajar(nombre, texto, tipo) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nombre; a.click(); }
  function csv(nombre, filas) { bajar(nombre, '﻿' + filas.map(f => f.map(x => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\n'), 'text/csv'); }

  /* ---------------- buscador general ---------------- */
  const bt = $('#bt'), btr = $('#btRes');
  function buscarTodo() {
    const q = bt.value.trim();
    if (q.length < 2) { btr.hidden = true; return; }
    const ps = db.productos.filter(p => coincide(textoP(p), q)).slice(0, 6);
    const vs = db.ventas.filter(v => coincide(v.id + ' ' + v.cliente + ' ' + v.items.map(i => i.nombre).join(' '), q)).slice(-4).reverse();
    const cs = [...new Set(db.ventas.map(v => v.cliente))].filter(c => !/mostrador/i.test(c) && coincide(c, q)).slice(0, 3);
    let h = '';
    if (ps.length) h += '<p class="gr-t">Productos</p>' + ps.map(p => `<button type="button" data-bp="${p.id}"><span>${esc(p.nombre)}</span><small>${$p(p.precio)} · ${p.stock} en bodega</small></button>`).join('');
    if (vs.length) h += '<p class="gr-t">Ventas</p>' + vs.map(v => `<button type="button" data-bv="${v.id}"><span>${v.id} · ${esc(v.cliente)}</span><small>${fCorta(v.fecha)} · ${$p(v.total)}</small></button>`).join('');
    if (cs.length) h += '<p class="gr-t">Clientes</p>' + cs.map(c => `<button type="button" data-bc><span>${esc(c)}</span><small>Ver clientes</small></button>`).join('');
    btr.innerHTML = h || '<p class="gr-n">No encontramos nada con esa palabra.</p>';
    btr.hidden = false;
  }
  bt.oninput = buscarTodo;
  bt.onkeydown = e => { if (e.key === 'Enter') { const b = btr.querySelector('button'); b && b.click(); } if (e.key === 'Escape') { bt.value = ''; btr.hidden = true; } };
  btr.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    btr.hidden = true; bt.value = '';
    if (b.dataset.bp) editarP(b.dataset.bp); else if (b.dataset.bv) verVenta(b.dataset.bv); else ir('clientes');
  };
  document.addEventListener('click', e => { if (!e.target.closest('.buscador')) btr.hidden = true; });
  addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); bt.focus(); } });

  /* ---------------- navegación ---------------- */
  let actual = 'resumen';
  function ir(v) {
    actual = v;
    V.innerHTML = VISTAS[v]();
    MONTAR[v] && MONTAR[v]();
    document.querySelectorAll('.lado button').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    history.replaceState(null, '', '#' + v);
  }
  document.querySelector('.lado').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { ir(b.dataset.v); V.focus({ preventScroll: true }); scrollTo(0, 0); } });
  V.addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (b) ir(b.dataset.ir); const a = e.target.closest('[data-accion]'); if (a) ({ gasto: nuevoGasto, entrada, producto: () => editarP(null) })[a.dataset.accion](); });
  addEventListener('storage', () => { db = D.cargar(); db.compras = db.compras || []; burbujas(); });
  burbujas();
  ir(VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : 'resumen');
})();
