// Aurora de seda: varias cintas de líneas finas que ondulan como tela, con brillo suave.
export function initAurora(canvas) {
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 720px)').matches;
  const N = mobile ? 40 : 70;
  // cada cinta: dónde empieza/termina, altura, ancho, fase y colores
  const RIBBONS = [
    { x0: 0.05, x1: 1.1, y0: 1.08, y1: 0.05, arc: 0.35, w: 0.46, ph: 0,   a: 1,   c0: [124, 58, 237], c1: [217, 70, 239] },
    { x0: 0.42, x1: 1.15, y0: 1.1,  y1: 0.55, arc: 0.25, w: 0.3, ph: 2.1, a: 0.8, c0: [139, 92, 246], c1: [232, 121, 249] },
  ];
  let W, H, dpr, t = 0, last = 0, dim = 1, mx = 0, my = 0;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size(); addEventListener('resize', size);
  addEventListener('scroll', () => { dim = Math.max(0.4, 1 - scrollY / (H * 1.5)); }, { passive: true });
  if (!mobile) addEventListener('pointermove', (e) => { mx = e.clientX / W - 0.5; my = e.clientY / H - 0.5; }, { passive: true });

  const path = (r, k, steps) => {
    const pts = [], c = k - 0.5;
    const X0 = W * r.x0, X1 = W * r.x1;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps, x = X0 + (X1 - X0) * u;
      const lin = H * (r.y0 + (r.y1 - r.y0) * u);
      const bow = -Math.sin(u * Math.PI) * H * r.arc + Math.sin(u * 2.6 + t * 1.4 + r.ph) * H * 0.07 + my * 30 * u;
      const fold = Math.sin(u * 3.4 - t * 1.1 + r.ph + k * 0.9) * (0.35 + u) ;
      const y = lin + bow + c * H * r.w * (0.25 + 0.75 * u) * (0.55 + 0.45 * fold) + Math.sin(u * 10 + t * 2.4 + k * 3) * 3;
      pts.push(x + mx * 24 * u, y);
    }
    return pts;
  };

  function frame(now) {
    if (!reduced) requestAnimationFrame(frame);
    if (now - last < (mobile ? 40 : 16)) return;
    last = now; t += 0.004;
    ctx.clearRect(0, 0, W, H);
    const gx = W * 0.7, gy = H * 0.35;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(W, H) * 0.55);
    g.addColorStop(0, `rgba(124,58,237,${0.2 * dim})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const steps = mobile ? 70 : 120;
    for (const r of RIBBONS) {
      const grad = ctx.createLinearGradient(W * r.x0, 0, W * r.x1, 0);
      const [a0, a1] = [r.c0.join(','), r.c1.join(',')];
      grad.addColorStop(0, `rgba(${a0},0)`); grad.addColorStop(0.3, `rgba(${a0},1)`); grad.addColorStop(0.75, `rgba(${a1},1)`); grad.addColorStop(1, `rgba(${a1},.4)`);
      ctx.strokeStyle = grad;
      // brillo ancho y suave en el centro de la cinta
      const mid = path(r, 0.5, steps);
      ctx.lineWidth = mobile ? 40 : 90; ctx.globalAlpha = 0.05 * r.a * dim;
      ctx.beginPath(); mid.forEach((v, i) => i % 2 || (i ? ctx.lineTo(v, mid[i + 1]) : ctx.moveTo(v, mid[1]))); ctx.stroke();
      ctx.lineWidth = 1;
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1), c = Math.abs(k - 0.5) * 2;
        ctx.globalAlpha = (0.05 + 0.55 * (1 - c) * (1 - c)) * r.a * dim * (mobile ? 0.6 : 1);
        const p = path(r, k, steps);
        ctx.beginPath(); ctx.moveTo(p[0], p[1]);
        for (let j = 2; j < p.length; j += 2) ctx.lineTo(p[j], p[j + 1]);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  requestAnimationFrame(frame);
}
