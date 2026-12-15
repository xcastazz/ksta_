import { crearMoto } from './moto3d.js?v=25';

const D = window.DURVAL, db = D.cargar(), $ = s => document.querySelector(s);
const WA = (db.ajustes.wa || '').replace(/\D/g, '');
const ico = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- datos de contacto desde el panel ---------- */
$('#dDir').innerHTML = esc(db.ajustes.direccion || '') || '<em>Por confirmar</em>';
$('#dHor').innerHTML = db.ajustes.horario ? esc(db.ajustes.horario) : '<em>Por confirmar</em>';
$('#dWa').innerHTML = WA ? esc(db.ajustes.wa) : '<em>Por confirmar</em>';

/* ---------- WhatsApp ---------- */
function enviarWA(msg, items = []) {
  db.solicitudes.unshift({ id: 'S' + Date.now(), fecha: new Date().toISOString(), nombre: $('#miNombre').value.trim(), moto: $('#miMoto').value.trim(), items, msg, estado: 'Nueva' });
  D.guardar(db);
  if (WA) { open('https://wa.me/' + (WA.length === 10 ? '57' + WA : WA) + '?text=' + encodeURIComponent(msg), '_blank', 'noopener'); return; }
  $('#avMsg').textContent = msg;
  $('#aviso').hidden = false;
  $('#avOk').focus();
}
$('#avOk').onclick = () => { $('#aviso').hidden = true; };

/* ---------- moto 3D ---------- */
const TEXTOS = {
  motor: 'Cilindros, empaques, embrague y todo lo que hace andar tu moto.',
  frenos: 'Pastillas, bandas y discos para frenar seguro.',
  arrastre: 'Cadena, piñón y corona. El kit que mueve la rueda trasera.',
  electrico: 'Baterías, bujías y reguladores.',
  suspension: 'Amortiguadores y retenedores para andar cómodo.',
  luces: 'Farolas, direccionales y bombillos para ver y que te vean.',
  llantas: 'Llantas y neumáticos para moto y scooter.',
  lubricantes: 'Aceites y lubricantes para el motor y la cadena.',
  carroceria: 'Guardabarros, sillines, espejos y más.'
};
const ORDEN = ['motor', 'frenos', 'arrastre', 'suspension', 'electrico', 'luces', 'llantas', 'carroceria', 'lubricantes'];
let moto = null, fijo = null;
const portada = v => { ['#capaPortada', '#capaPie'].forEach(s => $(s).classList.toggle('fuera', !v)); ['#chipsPartes', '#pista'].forEach(s => $(s).classList.toggle('oculto', v)); };
const chips = $('#chipsPartes');
chips.innerHTML = ORDEN.map(c => `<button type="button" data-p="${c}" aria-pressed="false">${D.CATS[c].n}</button>`).join('');

function mostrarParte(cat) {
  chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === cat)));
  if (moto) moto.setFoco(cat);
  const cp = $('#capaParte');
  if (!cat) { cp.hidden = true; return; }
  if (cp.dataset.cat !== cat) {
    cp.dataset.cat = cat;
    $('#parteIco').setAttribute('href', '#i-' + D.CATS[cat].i);
    $('#parteNombre').textContent = D.CATS[cat].n;
    $('#parteTexto').textContent = TEXTOS[cat];
    cp.hidden = false;
    cp.style.animation = 'none'; cp.offsetHeight; cp.style.animation = '';
  }
}
$('#parteVer').onclick = () => irCategoria($('#capaParte').dataset.cat);

try {
  moto = crearMoto($('#lienzo'), {
    onPick(cat) { fijo = cat; if (moto) moto.setExplode(1); portada(false); mostrarParte(cat); }
  });
} catch (e) { console.warn('3D no disponible', e); $('#lienzo').hidden = true; }

chips.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  fijo = b.dataset.p; moto && moto.setExplode(1); portada(false); mostrarParte(fijo);
});
$('#desarmar').onclick = () => {
  const esc = $('.escena');
  scrollTo({ top: esc.offsetTop + esc.offsetHeight * 0.2, behavior: 'smooth' });
};

let ultimo = -1;
function alBajar() {
  const s = $('.escena'), alto = s.offsetHeight - innerHeight;
  const p = Math.min(1, Math.max(0, (scrollY - s.offsetTop) / alto));
  if (moto) moto.setGiro(p * Math.PI * 1.2 - 0.35);
  if (p < 0.1) {
    if (ultimo !== -2) { fijo = null; mostrarParte(null); ultimo = -2; }
    portada(true);
    moto && moto.setExplode(0);
    return;
  }
  portada(false);
  moto && moto.setExplode(Math.min(1, (p - 0.1) / 0.14));
  if (p < 0.24) { if (!fijo && ultimo !== -3) { mostrarParte(null); ultimo = -3; } return; }
  const i = Math.min(ORDEN.length - 1, Math.floor(((p - 0.24) / 0.76) * ORDEN.length));
  if (i !== ultimo) { ultimo = i; fijo = null; mostrarParte(ORDEN[i]); }
}
addEventListener('scroll', alBajar, { passive: true });
alBajar();

/* ---------- catálogo ---------- */
const prods = () => db.productos.filter(p => p.visible);
let fCat = '', fMarca = '', q = '';
$('#fMarca').insertAdjacentHTML('beforeend', D.MARCAS.map(m => `<option>${m}</option>`).join(''));
$('#fCats').innerHTML = `<button type="button" data-c="" aria-pressed="true">Todo</button>` +
  Object.entries(D.CATS).map(([k, c]) => `<button type="button" data-c="${k}" aria-pressed="false">${ico(c.i)}${c.n}</button>`).join('');

const sinTilde = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'para', 'mi', 'una', 'un', 'y', 'con', 'moto', 'motos', 'repuesto', 'repuestos', 'busco', 'necesito', 'que', 'en', 'a', 'por', 'original']);
const raiz = w => w.length > 4 ? w.replace(/(es|s)$/, '') : w;
const SINON = { frenos: 'freno frenar pastilla banda disco zapata', arrastre: 'cadena pinon corona sprocket transmision', motor: 'cilindro piston empaque embrague clutch', electrico: 'bateria bujia regulador cdi electrico', suspension: 'amortiguador retenedor barra tijera', luces: 'farola bombillo direccional stop luz led', llantas: 'llanta neumatico rin tubo', lubricantes: 'aceite lubricante grasa 4t 2t', carroceria: 'guardabarro sillin espejo tanque chasis', accesorios: 'casco guante candado protector' };
function pintar() {
  // Búsqueda por palabras: ignora "de", "para", plurales y tildes; la marca escrita filtra por compatibilidad.
  const palabras = sinTilde(q).replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/).filter(w => w && !VACIAS.has(w)).map(raiz);
  const marcasQ = D.MARCAS.filter(m => palabras.includes(raiz(sinTilde(m))));
  const resto = palabras.filter(w => !marcasQ.some(m => raiz(sinTilde(m)) === w));
  const base = prods().filter(p => (!fCat || p.cat === fCat) && (!fMarca || p.motos.includes(fMarca) || p.motos.includes(D.TODAS)) &&
    (!marcasQ.length || p.motos.includes(D.TODAS) || marcasQ.some(m => p.motos.includes(m))));
  const puntos = p => { const txt = ' ' + sinTilde(p.nombre + ' ' + p.ref + ' ' + D.CATS[p.cat].n + ' ' + (SINON[p.cat] || '')).replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/).map(raiz).join(' ') + ' ';
    return resto.filter(w => txt.includes(' ' + w) ).length; };
  let lista = resto.length ? base.map(p => [p, puntos(p)]).filter(x => x[1] === resto.length).map(x => x[0]) : base;
  let parecidos = false;
  if (!lista.length && resto.length) { lista = base.map(p => [p, puntos(p)]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]).map(x => x[0]); parecidos = lista.length > 0; }
  $('#fCats').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === fCat)));
  $('#resultado').textContent = lista.length ? (parecidos ? 'No encontramos exactamente eso. Te mostramos lo más parecido: ' : '') + `${lista.length} ${lista.length === 1 ? 'producto' : 'productos'}` + (marcasQ.length ? ' para ' + marcasQ.join(' y ') : '') : '';
  $('#vacio').hidden = !!lista.length;
  const corto = matchMedia('(max-width:820px)').matches && !verTodo && lista.length > 8;
  const total = lista.length; if (corto) lista = lista.slice(0, 8);
  $('#masProd').hidden = !corto; $('#masProd').textContent = `Ver los ${total} productos`;
  $('#rejilla').innerHTML = lista.map(p => {
    const est = p.stock <= 0 ? ['agotado', 'Agotado'] : p.stock <= p.min ? ['poco', 'Últimas unidades'] : ['', 'Disponible'];
    const en = carrito.find(i => i.id === p.id);
    return `<li class="prod">
      <button type="button" class="prod-foto" data-ficha="${p.id}" aria-label="Ver ${esc(p.nombre)} en 3D">${p.foto ? `<img src="${p.foto}" alt="" loading="lazy">` : ico(D.CATS[p.cat].i)}<span class="estado ${est[0]}">${est[1]}</span><span class="ver3d">${ico('cube')}Ver en 3D</span></button>
      <div class="prod-info">
        <h3>${esc(p.nombre)}</h3>
        <p class="compat">${p.motos.includes(D.TODAS) ? 'Sirve para la mayoría de motos' : 'Para ' + p.motos.join(', ')}</p>
        <p class="ref">Ref. ${esc(p.ref)}</p>
        <div class="prod-pie"><span class="precio">${D.pesos(p.precio)}</span>
        <button type="button" class="agregar${en ? ' listo' : ''}" data-id="${p.id}" aria-label="${en ? 'Ya está en tu lista' : 'Agregar a mi lista'}: ${esc(p.nombre)}">${ico(en ? 'check' : 'plus')}${en ? 'En tu lista' : 'Agregar'}</button></div>
      </div></li>`;
  }).join('');
}
let verTodo = false;
$('#masProd').onclick = () => { verTodo = true; pintar(); };
function irCategoria(cat) { fCat = cat || ''; q = ''; $('#q').value = ''; pintar(); $('#catalogo').scrollIntoView({ behavior: 'smooth' }); }
$('#fCats').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { fCat = b.dataset.c; pintar(); } });
$('#fMarca').onchange = e => { fMarca = e.target.value; pintar(); };
$('#q').oninput = e => { q = e.target.value; pintar(); };
document.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => irCategoria(b.dataset.cat));
$('#pedirRaro').onclick = () => enviarWA(`Hola Durval, estoy buscando: ${q || 'un repuesto'}${fMarca ? ' para moto ' + fMarca : ''}. ¿Lo tienen?`);
$('#queAceite').onclick = () => enviarWA('Hola Durval, ¿qué aceite le echo a mi moto? Mi moto es: ');

/* ---------- lista de cotización ---------- */
let carrito = JSON.parse(sessionStorage.getItem('durval-lista') || '[]');
function guardarLista() { sessionStorage.setItem('durval-lista', JSON.stringify(carrito)); pintarLista(); pintar(); }
function pintarLista() {
  const n = carrito.reduce((a, i) => a + i.cant, 0);
  $('#cuenta').textContent = n;
  $('#listaVacia').hidden = !!carrito.length;
  $('#listaPie').hidden = !carrito.length;
  $('#items').innerHTML = carrito.map(i => `<li><span class="n">${esc(i.nombre)}</span>
    <span class="cant"><button type="button" data-m="${i.id}" aria-label="Quitar uno">${ico(i.cant > 1 ? 'minus' : 'trash')}</button><b>${i.cant}</b><button type="button" data-s="${i.id}" aria-label="Agregar uno">${ico('plus')}</button></span>
    <span class="p">${D.pesos(i.precio * i.cant)}</span></li>`).join('');
  $('#total').textContent = D.pesos(carrito.reduce((a, i) => a + i.precio * i.cant, 0));
}
$('#rejilla').addEventListener('click', e => {
  const f = e.target.closest('[data-ficha]'); if (f) { abrirFicha(f.dataset.ficha); return; }
  const b = e.target.closest('.agregar'); if (!b) return;
  const p = db.productos.find(x => x.id === b.dataset.id), ya = carrito.find(i => i.id === p.id);
  if (ya) { abrirLista(); return; }
  carrito.push({ id: p.id, nombre: p.nombre, precio: p.precio, cant: 1 });
  guardarLista();
});
$('#items').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const i = carrito.find(x => x.id === (b.dataset.m || b.dataset.s));
  if (b.dataset.s) i.cant++; else if (--i.cant < 1) carrito = carrito.filter(x => x !== i);
  guardarLista();
});
function abrirLista() { $('#lista').hidden = $('#velo').hidden = false; $('#cerrarLista').focus(); }
function cerrarLista() { $('#lista').hidden = $('#velo').hidden = true; $('#abrirLista').focus(); }
$('#abrirLista').onclick = abrirLista;
$('#cerrarLista').onclick = cerrarLista;
$('#velo').onclick = cerrarLista;
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#aviso').hidden) $('#aviso').hidden = true; else if (!$('#lista').hidden) cerrarLista(); } });
$('#enviar').onclick = () => {
  const moto = $('#miMoto').value.trim(), nom = $('#miNombre').value.trim();
  const msg = `Hola Durval${nom ? ', soy ' + nom : ''}. Quiero cotizar${moto ? ' para mi moto ' + moto : ''}:\n` +
    carrito.map(i => `- ${i.cant} x ${i.nombre}`).join('\n') + `\n¿Lo tienen y cuánto vale?`;
  enviarWA(msg, carrito.map(i => ({ ...i })));
};
pintarLista();
pintar();

/* ---------- varilla de aceite ---------- */
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { $('#nivel').style.height = '78%'; o.disconnect(); } }, { threshold: 0.5 }).observe($('.varilla'));

/* ---------- ficha del producto con su pieza en 3D ---------- */
let visor = null, fichaP = null;
const piezaDe = p => /cadena/i.test(p.nombre) ? 'arrastre' : p.cat === 'lubricantes' ? 'motor' : p.cat === 'accesorios' ? null : p.cat;
const ladoDe = p => /traser/i.test(p.nombre) ? 'T' : /delanter|disco/i.test(p.nombre) ? 'D' : null;
function abrirFicha(id) {
  const p = db.productos.find(x => x.id === id); if (!p) return;
  fichaP = p;
  const est = p.stock <= 0 ? 'Agotado' : p.stock <= p.min ? 'Últimas unidades' : 'Disponible';
  $('#fNom').textContent = p.nombre;
  $('#fCat').textContent = D.CATS[p.cat].n;
  $('#fCompat').textContent = p.motos.includes(D.TODAS) ? 'Sirve para la mayoría de motos' : 'Para ' + p.motos.join(', ');
  $('#fRef').textContent = 'Ref. ' + p.ref + ' · ' + est;
  $('#fPrecio').textContent = D.pesos(p.precio);
  const cat = piezaDe(p);
  $('#fPieza').textContent = cat ? 'Así se ubica en la moto: ' + D.CATS[cat].n.toLowerCase() + '. Modelo de referencia, la pieza real puede variar según tu moto.' : 'Accesorio para tu moto. Modelo de referencia.';
  $('#fEnMoto').hidden = !cat; $('#fEnMoto').setAttribute('aria-pressed', 'true'); $('#fEnMoto').lastChild.textContent = 'Ver solo la pieza';
  pintarAgregarFicha();
  $('#ficha').hidden = false; document.body.style.overflow = 'hidden';
  try { if (!visor) visor = crearMoto($('#fLienzo'), { pieza: true }); visor.mostrarPieza(cat, false, ladoDe(p)); } catch (e) { $('#fLienzo').hidden = true; }
  $('#fCerrar').focus();
}
function pintarAgregarFicha() { const en = carrito.find(i => i.id === fichaP.id); $('#fAgregar').innerHTML = ico(en ? 'check' : 'plus') + (en ? 'En tu lista' : 'Agregar a mi lista'); $('#fAgregar').classList.toggle('listo', !!en); }
function cerrarFicha() { $('#ficha').hidden = true; document.body.style.overflow = ''; }
$('#fCerrar').onclick = cerrarFicha;
$('#ficha').addEventListener('click', e => { if (e.target.id === 'ficha') cerrarFicha(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#ficha').hidden) cerrarFicha(); });
$('#fEnMoto').onclick = () => { const on = $('#fEnMoto').getAttribute('aria-pressed') !== 'true'; $('#fEnMoto').setAttribute('aria-pressed', String(on)); $('#fEnMoto').lastChild.textContent = on ? 'Ver solo la pieza' : 'Ver dónde va en la moto'; visor && visor.mostrarPieza(piezaDe(fichaP), !on, ladoDe(fichaP)); };
$('#fAgregar').onclick = () => { if (!carrito.find(i => i.id === fichaP.id)) { carrito.push({ id: fichaP.id, nombre: fichaP.nombre, precio: fichaP.precio, cant: 1 }); guardarLista(); pintarAgregarFicha(); } else { cerrarFicha(); abrirLista(); } };
