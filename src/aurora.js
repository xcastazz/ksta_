// Aurora de seda: muchas líneas finas que ondulan juntas, como una cinta de luz.
export function initAurora(canvas) {
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 720px)').matches;
  const N = mobile ? 46 : 84;
  let W, H, dpr, t = 0, last = 0, dim = 1;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size(); addEventListener('resize', size);
  addEventListener('scroll', () => { dim = Math.max(0.45, 1 - scrollY / (H * 1.6)); }, { passive: true });

  function frame(now) {
    if (!reduced) requestAnimationFrame(frame);
    if (now - last < (mobile ? 40 : 16)) return;
    last = now; t += 0.0045;
    ctx.clearRect(0, 0, W, H);
    // brillo de fondo detrás de la cinta
    const gx = W * (mobile ? 0.7 : 0.72), gy = H * 0.28;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(W, H) * 0.6);
    g.addColorStop(0, `rgba(147,51,234,${0.22 * dim})`); g.addColorStop(0.5, `rgba(91,33,182,${0.08 * dim})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    ctx.globalCompositeOperation = 'lighter';
    const x0 = W * (mobile ? -0.1 : 0.18), x1 = W * 1.08, step = mobile ? 14 : 10;
    const stroke = ctx.createLinearGradient(x0, 0, x1, 0);
    stroke.addColorStop(0, 'rgba(124,58,237,0)');
    stroke.addColorStop(0.35, 'rgba(139,92,246,1)');
    stroke.addColorStop(0.7, 'rgba(217,70,239,1)');
    stroke.addColorStop(1, 'rgba(168,85,247,.6)');
    ctx.strokeStyle = stroke; ctx.lineWidth = 1;
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1), c = k - 0.5;
      ctx.globalAlpha = (0.08 + 0.7 * Math.pow(1 - Math.abs(c) * 1.8, 2)) * dim * (mobile ? 0.6 : 1);
      ctx.beginPath();
      for (let x = x0; x <= x1; x += step) {
        const u = (x - x0) / (x1 - x0);
        const base = H * (1.05 - 0.85 * Math.sin(u * Math.PI * 0.85)) + Math.sin(u * 3.1 + t * 2) * H * 0.08;
        const twist = Math.sin(u * 4.2 - t * 1.6 + k * 0.8) * (H * 0.22) * (0.4 + u);
        const y = base + c * (H * 0.3 * (0.25 + u) + twist) + Math.sin(u * 9 + t * 3 + k * 2) * 6;
        x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  requestAnimationFrame(frame);
}
