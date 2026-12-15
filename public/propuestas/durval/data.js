/* Datos compartidos entre el catálogo y el panel (vista previa).
   Todo se guarda solo en este navegador (localStorage). Productos y precios son DE EJEMPLO. */
(function () {
  const K = 'durval-demo-v2';
  const CATS = {
    motor: { n: 'Motor', i: 'engine' },
    frenos: { n: 'Frenos', i: 'disc' },
    arrastre: { n: 'Kit de arrastre', i: 'link' },
    electrico: { n: 'Parte eléctrica', i: 'lightning' },
    suspension: { n: 'Suspensión', i: 'arrows-down-up' },
    luces: { n: 'Luces', i: 'headlights' },
    llantas: { n: 'Llantas', i: 'tire' },
    lubricantes: { n: 'Lubricantes', i: 'drop' },
    carroceria: { n: 'Carrocería y chasis', i: 'motorcycle' },
    accesorios: { n: 'Accesorios', i: 'shield-check' }
  };
  const MARCAS = ['AKT', 'Bajaj', 'Honda', 'Yamaha', 'Suzuki', 'Hero', 'TVS', 'Kymco', 'Victory'];
  const T = 'Todas';
  const P = (id, nombre, cat, motos, precio, costo, stock, min, ref) =>
    ({ id, nombre, cat, motos, precio, costo, stock, min, ref, foto: '', visible: true });
  const SEED = [
    P('p1', 'Kit de arrastre 428 (cadena, piñón y corona)', 'arrastre', ['AKT', 'Bajaj', 'Hero', 'TVS'], 98000, 68000, 14, 4, 'KA-428'),
    P('p2', 'Cadena reforzada 428H x 120 pasos', 'arrastre', [T], 52000, 34000, 9, 3, 'CD-428H'),
    P('p3', 'Pastillas de freno delanteras', 'frenos', ['Yamaha', 'Honda', 'Suzuki'], 28000, 15500, 22, 6, 'PF-D01'),
    P('p4', 'Bandas de freno traseras', 'frenos', ['AKT', 'Bajaj', 'Hero', 'TVS', 'Victory'], 24000, 13000, 18, 6, 'BF-T02'),
    P('p5', 'Disco de freno delantero NMAX', 'frenos', ['Yamaha'], 145000, 98000, 3, 2, 'DF-NMX'),
    P('p6', 'Kit de cilindro 150 cc', 'motor', ['Bajaj', 'AKT'], 235000, 168000, 4, 2, 'KC-150'),
    P('p7', 'Empaquetadura completa de motor', 'motor', ['Yamaha', 'Honda', 'Suzuki', 'AKT'], 38000, 21000, 11, 4, 'EM-COM'),
    P('p8', 'Kit de embrague (discos y resortes)', 'motor', ['Bajaj', 'Hero', 'TVS'], 76000, 49000, 6, 3, 'KE-001'),
    P('p9', 'Batería 12V 7Ah libre de mantenimiento', 'electrico', [T], 165000, 118000, 7, 3, 'BT-7AH'),
    P('p10', 'Bujía de iridio', 'electrico', [T], 42000, 26000, 25, 8, 'BJ-IRI'),
    P('p11', 'Regulador de voltaje', 'electrico', ['AKT', 'Bajaj', 'Victory'], 48000, 29000, 2, 3, 'RV-12'),
    P('p12', 'Amortiguadores traseros (par)', 'suspension', ['Honda', 'Suzuki', 'AKT'], 185000, 128000, 5, 2, 'AT-PAR'),
    P('p13', 'Retenedores de barra delantera', 'suspension', [T], 22000, 11000, 16, 5, 'RB-31'),
    P('p14', 'Farola LED completa', 'luces', ['Yamaha', 'AKT', 'Victory'], 128000, 84000, 4, 2, 'FL-LED'),
    P('p15', 'Direccionales LED (par)', 'luces', [T], 36000, 19000, 20, 6, 'DL-PAR'),
    P('p16', 'Bombillo halógeno H4', 'luces', [T], 14000, 6500, 30, 10, 'BH-H4'),
    P('p17', 'Llanta 90/90-18 tubeless', 'llantas', [T], 168000, 121000, 6, 3, 'LL-9018'),
    P('p18', 'Llanta 130/70-13 para scooter', 'llantas', ['Yamaha', 'Kymco', 'Suzuki'], 189000, 138000, 2, 2, 'LL-13070'),
    P('p19', 'Neumático (tubo) 2.75-18', 'llantas', [T], 26000, 14500, 15, 5, 'TB-27518'),
    P('p20', 'Aceite 4T 20W-50 mineral (1 L)', 'lubricantes', [T], 32000, 21500, 48, 12, 'AC-2050'),
    P('p21', 'Aceite 4T 10W-40 semisintético (1 L)', 'lubricantes', [T], 42000, 28500, 30, 10, 'AC-1040'),
    P('p22', 'Lubricante de cadena en spray', 'lubricantes', [T], 28000, 16000, 12, 4, 'LC-SPR'),
    P('p23', 'Guardabarros delantero', 'carroceria', ['AKT', 'Bajaj', 'Victory'], 45000, 27000, 5, 2, 'GB-DEL'),
    P('p24', 'Espejos retrovisores (par)', 'carroceria', [T], 34000, 18000, 14, 4, 'ES-PAR'),
    P('p25', 'Sillín completo', 'carroceria', ['AKT', 'Hero'], 120000, 78000, 1, 2, 'SL-001'),
    P('p26', 'Casco integral certificado', 'accesorios', [T], 260000, 182000, 6, 2, 'CS-INT'),
    P('p27', 'Guantes de protección', 'accesorios', [T], 48000, 27000, 10, 3, 'GU-PRO'),
    P('p28', 'Impermeable de dos piezas', 'accesorios', [T], 85000, 52000, 8, 3, 'IM-2P')
  ];

  function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function dia(off) { const d = new Date(); d.setHours(9 + (off % 9), 15, 0, 0); d.setDate(d.getDate() - off); return d.toISOString(); }

  function semilla() {
    const r = rnd(42), ventas = [], gastos = [], pagos = ['Efectivo', 'Nequi', 'Tarjeta', 'Daviplata'];
    const nombres = ['Cliente de mostrador', 'Taller El Pistón', 'Andrés M.', 'Luisa F.', 'Moto Servicio Urabá', 'Cliente de mostrador', 'Carlos R.'];
    let n = 1;
    for (let off = 59; off >= 0; off--) {
      const k = 2 + Math.floor(r() * 6);
      for (let j = 0; j < k; j++) {
        const items = [], m = 1 + Math.floor(r() * 3);
        for (let q = 0; q < m; q++) {
          const p = SEED[Math.floor(r() * SEED.length)];
          items.push({ id: p.id, nombre: p.nombre, cant: 1 + Math.floor(r() * 2), precio: p.precio, costo: p.costo });
        }
        ventas.push({ id: 'V' + String(n++).padStart(4, '0'), fecha: (() => { const d = new Date(dia(off)); d.setHours(8 + Math.floor(r() * 10), Math.floor(r() * 60)); return new Date(Math.min(+d, Date.now() - 6e4)).toISOString(); })(), items, total: items.reduce((a, b) => a + b.cant * b.precio, 0), pago: pagos[Math.floor(r() * 4)], cliente: nombres[Math.floor(r() * nombres.length)] });
      }
    }
    for (let mes = 0; mes < 2; mes++) {
      const b = mes * 30;
      gastos.push({ id: 'G' + (b + 1), fecha: dia(b + 27), concepto: 'Arriendo del local', cat: 'Arriendo', valor: 1800000 });
      gastos.push({ id: 'G' + (b + 2), fecha: dia(b + 20), concepto: 'Energía y agua', cat: 'Servicios', valor: 340000 });
      gastos.push({ id: 'G' + (b + 3), fecha: dia(b + 15), concepto: 'Internet y celular', cat: 'Servicios', valor: 120000 });
      gastos.push({ id: 'G' + (b + 4), fecha: dia(b + 14), concepto: 'Pago de nómina (quincena)', cat: 'Nómina', valor: 1300000 });
      gastos.push({ id: 'G' + (b + 5), fecha: dia(b + 1), concepto: 'Pago de nómina (quincena)', cat: 'Nómina', valor: 1300000 });
      gastos.push({ id: 'G' + (b + 6), fecha: dia(b + 9), concepto: 'Publicidad en Facebook', cat: 'Publicidad', valor: 150000 });
    }
    return {
      productos: SEED.map(p => ({ ...p })), ventas, gastos, solicitudes: [],
      ajustes: { wa: '', horario: '', direccion: 'Calle 96 # 96A-03, Chigorodó (por confirmar)' }
    };
  }

  function cargar() {
    try { const d = JSON.parse(localStorage.getItem(K)); if (d && d.productos) return d; } catch (e) {}
    const d = semilla(); guardar(d); return d;
  }
  function guardar(d) { try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) { alert('No hay espacio para guardar. Usa fotos más pequeñas.'); } }
  function reiniciar() { localStorage.removeItem(K); return cargar(); }
  const pesos = v => '$' + Math.round(v).toLocaleString('es-CO');

  window.DURVAL = { CATS, MARCAS, cargar, guardar, reiniciar, pesos, TODAS: T };
})();
