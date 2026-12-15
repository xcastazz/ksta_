/* Factura electrónica de venta (vista previa) con los requisitos de Colombia:
   Art. 617 del Estatuto Tributario y Resolución DIAN 000165 de 2023.
   En la vista previa NO se envía a la DIAN: queda marcada como documento de ejemplo. */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $p = n => '$' + Math.round(n).toLocaleString('es-CO');
  const $d = n => '$' + n.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const FISCAL = {
    razon: 'INVERSIONES DURVAL S.A.S', nit: '', dv: '', regimen: 'Responsable de IVA', actividad: '4541 - Comercio de motocicletas y de sus partes, piezas y accesorios',
    direccion: '', ciudad: 'Chigorodó, Antioquia', telefono: '', correo: '',
    resolucion: '', resFecha: '', prefijo: 'FE', desde: 1, hasta: 1000, vigencia: 24, iva: 19
  };

  // número en letras (pesos colombianos)
  function letras(n) {
    n = Math.round(n);
    const U = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIÚN', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
    const D = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
    const C = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];
    const cien = x => { if (x === 100) return 'CIEN'; const c = Math.floor(x / 100), r = x % 100; let t = C[c]; if (r) t += (t ? ' ' : '') + (r < 30 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' Y ' + U[r % 10] : '')); return t; };
    if (!n) return 'CERO PESOS M/CTE';
    const mill = Math.floor(n / 1e6), mil = Math.floor((n % 1e6) / 1000), r = n % 1000; let t = '';
    if (mill) t += mill === 1 ? 'UN MILLÓN' : cien(mill) + ' MILLONES';
    if (mil) t += (t ? ' ' : '') + (mil === 1 ? 'MIL' : cien(mil) + ' MIL');
    if (r) t += (t ? ' ' : '') + cien(r);
    return t + ((!mil && !r) ? ' DE' : '') + ' PESOS M/CTE';
  }

  async function sha384(txt) {
    const b = await crypto.subtle.digest('SHA-384', new TextEncoder().encode(txt));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  // Precios del almacén incluyen IVA: se separa la base y el impuesto por línea
  function calcular(items, ivaPct) {
    const k = 1 + ivaPct / 100;
    const lineas = items.map(i => { const total = i.cant * i.precio, base = total / k; return { ...i, unit: i.precio / k, base, iva: total - base, total }; });
    const base = lineas.reduce((a, l) => a + l.base, 0), total = lineas.reduce((a, l) => a + l.total, 0);
    return { lineas, base, iva: total - base, total };
  }

  function faltantes(f) {
    const m = [];
    if (!f.nit) m.push('NIT de Durval'); if (!f.direccion) m.push('dirección'); if (!f.resolucion) m.push('número de resolución DIAN'); if (!f.resFecha) m.push('fecha de la resolución');
    return m;
  }

  // Formulario: datos del comprador, forma y medio de pago
  function abrir({ venta, db, guardar, modal, cerrar, toast }) {
    db.fiscal = Object.assign({}, FISCAL, db.fiscal || {});
    db.facturas = db.facturas || [];
    const ya = db.facturas.find(x => x.venta === venta.id);
    if (ya) return imprimir(ya, db.fiscal);
    const n = db.facturas.reduce((a, x) => Math.max(a, x.numero), db.fiscal.desde - 1) + 1;
    const falta = faltantes(db.fiscal);
    modal(`<h2 id="mTit">Factura electrónica ${esc(db.fiscal.prefijo)}${n}</h2>
      <p style="color:#6e6e73;margin:6px 0 14px">Venta ${venta.id} · ${$p(venta.total)}</p>
      ${falta.length ? `<p class="aviso-f">Faltan datos de Durval para que la factura quede completa: ${falta.join(', ')}. Se llenan en <b>Ajustes → Datos para facturar</b>. Mientras tanto sale marcada "por confirmar".</p>` : ''}
      <form class="form" id="fFac">
        <label class="campo">Tipo de documento<select name="tdoc"><option value="CC">Cédula de ciudadanía</option><option value="NIT">NIT</option><option value="CE">Cédula de extranjería</option><option value="PP">Pasaporte</option><option value="CF">Consumidor final</option></select></label>
        <label class="campo">Número<input name="doc" inputmode="numeric" required></label>
        <label class="campo todo">Nombre o razón social<input name="nombre" required value="${/mostrador/i.test(venta.cliente) ? '' : esc(venta.cliente)}"></label>
        <label class="campo">Correo (para enviar la factura)<input name="correo" type="email"></label>
        <label class="campo">Teléfono<input name="tel" inputmode="tel"></label>
        <label class="campo todo">Dirección<input name="dir"></label>
        <label class="campo">Forma de pago<select name="forma"><option>Contado</option><option>Crédito</option></select></label>
        <label class="campo">Medio de pago<select name="medio"><option${/efect/i.test(venta.pago) ? ' selected' : ''}>Efectivo</option><option${/transf|nequi|davi/i.test(venta.pago) ? ' selected' : ''}>Transferencia</option><option${/tarj/i.test(venta.pago) ? ' selected' : ''}>Tarjeta débito o crédito</option></select></label>
        <label class="campo" id="lVence" hidden>Fecha de vencimiento<input name="vence" type="date"></label>
        <div class="todo modal-pie"><button type="button" class="btn" data-cerrar>Cancelar</button><button class="btn btn-p">Generar factura</button></div>
      </form>`, c => {
      const f = c.querySelector('form');
      f.tdoc.onchange = () => { const cf = f.tdoc.value === 'CF'; if (cf) { f.doc.value = '222222222222'; f.nombre.value = 'Consumidor final'; } f.doc.readOnly = f.nombre.readOnly = cf; };
      f.forma.onchange = () => { c.querySelector('#lVence').hidden = f.forma.value !== 'Crédito'; f.vence.required = f.forma.value === 'Crédito'; };
      f.onsubmit = async e => {
        e.preventDefault();
        const win = open('', '_blank');
        const fecha = new Date();
        const cuentas = calcular(venta.items, db.fiscal.iva);
        const fac = {
          numero: n, prefijo: db.fiscal.prefijo, venta: venta.id, fecha: fecha.toISOString(),
          comprador: { tdoc: f.tdoc.value, doc: f.doc.value.trim(), nombre: f.nombre.value.trim(), correo: f.correo.value.trim(), tel: f.tel.value.trim(), dir: f.dir.value.trim() },
          forma: f.forma.value, medio: f.medio.value, vence: f.vence.value || null, items: venta.items, iva: db.fiscal.iva, total: cuentas.total
        };
        // CUFE: SHA-384 de los datos de la factura, como lo pide la DIAN (en la vista previa es de ejemplo)
        fac.cufe = await sha384([fac.prefijo + fac.numero, fac.fecha, cuentas.base.toFixed(2), '01', cuentas.iva.toFixed(2), fac.total.toFixed(2), db.fiscal.nit || '0', fac.comprador.doc, 'EJEMPLO'].join(''));
        db.facturas.push(fac); guardar(); cerrar(); toast('Factura generada'); imprimir(fac, db.fiscal, win);
      };
    });
  }

  function imprimir(fac, fis, ventana) {
    const k = calcular(fac.items, fac.iva), fecha = new Date(fac.fecha);
    const pc = v => v ? esc(v) : '<i class="pc">por confirmar</i>';
    const w = ventana || open('', '_blank');
    if (!w) { alert('Permite las ventanas emergentes para ver la factura.'); return; }
    const qrTxt = `NumFac: ${fac.prefijo}${fac.numero}\nFecFac: ${fecha.toISOString().slice(0, 10)}\nNitFac: ${fis.nit || 'por confirmar'}\nDocAdq: ${fac.comprador.doc}\nValFac: ${k.base.toFixed(2)}\nValIva: ${k.iva.toFixed(2)}\nValTotal: ${k.total.toFixed(2)}\nCUFE: ${fac.cufe}\nhttps://catalogo-vpfe.dian.gov.co/document/searchqr?documentkey=${fac.cufe}`;
    let qr = '';
    try { const q = qrcode(0, 'M'); q.addData(qrTxt); q.make(); qr = q.createSvgTag({ cellSize: 2, margin: 0, scalable: true }); } catch (e) { }
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Factura ${fac.prefijo}${fac.numero}</title>
<style>
*{box-sizing:border-box;margin:0}body{font:13px/1.45 Inter,system-ui,sans-serif;color:#1d1d1f;padding:28px;max-width:860px;margin:0 auto}
.marca-agua{border:2px dashed #b3261e;color:#b3261e;padding:8px 12px;border-radius:8px;font-weight:600;margin-bottom:18px;text-align:center}
header{display:grid;grid-template-columns:auto 1fr auto;gap:18px;align-items:start;border-bottom:2px solid #1d1d1f;padding-bottom:14px}
header img{width:64px;height:64px}h1{font-size:18px}h2{font-size:15px;text-align:right}.num{font-size:20px;font-weight:700;text-align:right}
.p{color:#555}.pc{color:#b3261e}
.dos{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:16px 0}.caja{border:1px solid #d2d2d7;border-radius:8px;padding:10px 12px}.caja b{display:block;font-size:11px;color:#6e6e73;text-transform:none;margin-bottom:4px}
table{width:100%;border-collapse:collapse;margin-top:6px}th,td{padding:7px 6px;border-bottom:1px solid #e5e5ea;text-align:left;vertical-align:top}th{font-size:11px;color:#6e6e73;border-bottom:1.5px solid #1d1d1f}td.r,th.r{text-align:right}
.tot{margin-left:auto;width:320px;margin-top:10px}.tot td{border:0;padding:4px 6px}.tot tr:last-child td{font-size:16px;font-weight:700;border-top:2px solid #1d1d1f}
.letras{margin-top:8px;font-weight:600}.pie{display:grid;grid-template-columns:110px 1fr;gap:16px;margin-top:18px;border-top:1px solid #d2d2d7;padding-top:14px;font-size:11px}
.pie svg{width:110px;height:110px}.cufe{word-break:break-all;font-family:ui-monospace,monospace;font-size:10px}
.bot{margin:18px 0;display:flex;gap:8px}.bot button{font:inherit;padding:10px 18px;border-radius:99px;border:0;background:#1f8a0a;color:#fff;font-weight:600;cursor:pointer}
@media print{.bot{display:none}body{padding:0}}
</style></head><body>
<div class="bot"><button onclick="print()">Imprimir o guardar en PDF</button></div>
<p class="marca-agua">DOCUMENTO DE EJEMPLO. Sin validez ante la DIAN: en la versión real se envía a la DIAN por medio de un proveedor tecnológico autorizado, que valida y devuelve el CUFE oficial.</p>
<header>
  <img src="${location.origin}/propuestas/durval/logo-negro.svg" alt="">
  <div><h1>${esc(fis.razon)}</h1>
    <p>NIT ${pc(fis.nit ? fis.nit + (fis.dv ? '-' + fis.dv : '') : '')}</p>
    <p class="p">${esc(fis.regimen)}. Actividad económica ${esc(fis.actividad)}</p>
    <p class="p">${pc(fis.direccion)}, ${esc(fis.ciudad)}${fis.telefono ? ' · Tel. ' + esc(fis.telefono) : ''}${fis.correo ? ' · ' + esc(fis.correo) : ''}</p></div>
  <div><h2>FACTURA ELECTRÓNICA DE VENTA</h2><p class="num">No. ${esc(fac.prefijo)}${fac.numero}</p></div>
</header>
<p class="p" style="margin-top:8px">Autorización de numeración de facturación DIAN No. ${pc(fis.resolucion)} del ${pc(fis.resFecha)}, prefijo ${esc(fis.prefijo)} del ${fis.desde} al ${fis.hasta}, vigencia ${fis.vigencia} meses.</p>
<div class="dos">
  <div class="caja"><b>Cliente (adquiriente)</b>${esc(fac.comprador.nombre)}<br>${esc(fac.comprador.tdoc === 'CF' ? 'Consumidor final' : fac.comprador.tdoc)} ${esc(fac.comprador.doc)}${fac.comprador.dir ? '<br>' + esc(fac.comprador.dir) : ''}${fac.comprador.tel ? '<br>Tel. ' + esc(fac.comprador.tel) : ''}${fac.comprador.correo ? '<br>' + esc(fac.comprador.correo) : ''}</div>
  <div class="caja"><b>Datos de la factura</b>Fecha y hora de expedición: ${fecha.toLocaleString('es-CO')}<br>Forma de pago: ${esc(fac.forma)}${fac.vence ? ' · Vence: ' + esc(fac.vence) : ''}<br>Medio de pago: ${esc(fac.medio)}<br>Moneda: COP · Venta ${esc(fac.venta)}</div>
</div>
<table><thead><tr><th>#</th><th>Descripción</th><th class="r">Cant.</th><th class="r">Valor unitario</th><th class="r">IVA</th><th class="r">Valor sin IVA</th></tr></thead><tbody>
${k.lineas.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.nombre)}</td><td class="r">${l.cant}</td><td class="r">${$d(l.unit)}</td><td class="r">${fac.iva} %</td><td class="r">${$d(l.base)}</td></tr>`).join('')}
</tbody></table>
<table class="tot"><tbody>
<tr><td>Subtotal (base gravable)</td><td class="r">${$d(k.base)}</td></tr>
<tr><td>IVA ${fac.iva} %</td><td class="r">${$d(k.iva)}</td></tr>
<tr><td>Total a pagar</td><td class="r">${$p(k.total)}</td></tr>
</tbody></table>
<p class="letras">Son: ${letras(k.total)}</p>
<div class="pie"><div>${qr}</div><div>
<p><b>CUFE:</b> <span class="cufe">${fac.cufe}</span></p>
<p style="margin-top:6px">Esta factura de venta se asimila en todos sus efectos a una letra de cambio (Art. 774 del Código de Comercio). Factura electrónica conforme al Art. 617 del Estatuto Tributario y a la Resolución DIAN 000165 de 2023.</p>
<p style="margin-top:6px">Proveedor tecnológico: <i class="pc">por confirmar</i>. Elaborada por ${esc(fis.razon)}.</p>
</div></div>
</body></html>`);
    w.document.close();
  }

  window.DurvalFactura = { abrir, imprimir, FISCAL };
})();
