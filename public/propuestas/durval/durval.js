(() => {
  // Número de WhatsApp de Durval: vacío hasta que el negocio lo confirme.
  // Cuando esté vacío, los botones muestran cómo llegaría el mensaje en vez de abrir WhatsApp.
  const WA = '';
  const $ = (s) => document.querySelector(s);

  function enviar(msg) {
    if (WA) { window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent(msg), '_blank', 'noopener'); return; }
    $('#avisoMsg').textContent = msg;
    $('#aviso').hidden = false;
    $('#cerrarAviso').focus();
  }
  const cerrar = () => { $('#aviso').hidden = true; };
  $('#cerrarAviso').onclick = cerrar;
  $('#aviso').addEventListener('click', (e) => { if (e.target.id === 'aviso') cerrar(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });
  document.querySelectorAll('.js-wa').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); enviar(a.dataset.msg); }));

  // Menú en celular
  const nav = $('#nav'), mb = $('#menuBtn');
  mb.onclick = () => mb.setAttribute('aria-expanded', nav.classList.toggle('abierto'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) { nav.classList.remove('abierto'); mb.setAttribute('aria-expanded', 'false'); } });

  // Buscador: arma el mensaje mientras escribes
  const f = $('#buscar'), marca = $('#fMarca'), modelo = $('#fModelo'), pieza = $('#fPieza'), vista = $('#vistaMsg');
  function mensaje() {
    const moto = [marca.value && marca.value !== 'Otra' ? marca.value : '', modelo.value.trim()].filter(Boolean).join(' ');
    const p = pieza.value ? pieza.value.toLowerCase() : 'un repuesto';
    return `Hola Durval, busco ${p}${moto ? ' para mi moto ' + moto : ''}. ¿Lo tienen y cuánto vale?`;
  }
  function pintar() {
    const listo = marca.value || modelo.value.trim() || pieza.value;
    vista.innerHTML = listo ? 'Tu mensaje: <b></b>' : 'Escoge tu moto y la pieza: armamos el mensaje por ti.';
    if (listo) vista.querySelector('b').textContent = mensaje();
  }
  [marca, modelo, pieza].forEach((el) => el.addEventListener('input', pintar));
  pintar();
  f.addEventListener('submit', (e) => { e.preventDefault(); enviar(mensaje()); });

  // Despiece: tocar una parte (en el dibujo o en la lista) la marca y la deja escogida en el buscador
  const botones = [...document.querySelectorAll('#partes button')], puntos = [...document.querySelectorAll('#puntos g')];
  function marcar(i, llevar) {
    botones.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); });
    puntos.forEach((g, k) => g.classList.toggle('on', k === i));
    pieza.value = botones[i].dataset.pieza; pintar();
    if (llevar) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => modelo.focus({ preventScroll: true }), 600); }
  }
  botones.forEach((b, i) => {
    b.addEventListener('click', () => marcar(i, true));
    b.addEventListener('mouseenter', () => puntos.forEach((g, k) => g.classList.toggle('on', k === i)));
  });
  puntos.forEach((g, i) => g.addEventListener('click', () => marcar(i, true)));

  // Aparecer al llegar + la varilla del aceite sube cuando ves la sección
  document.querySelectorAll('.sec-cab,.des-grid,.acc-lista,.pasos,.ubi-grid').forEach((el) => el.classList.add('revela'));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('ver'); io.unobserve(e.target); } }), { threshold: 0.2 });
  document.querySelectorAll('.revela,.lubricantes').forEach((el) => io.observe(el));
})();
