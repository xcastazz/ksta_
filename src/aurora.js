// Ola de puntos: una tela de puntos en perspectiva que ondula, de verde agua a morado.
export function initAurora(canvas) {
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 720px)').matches;
  const COLS = mobile ? 70 : 130, ROWS = mobile ? 34 : 56;
  const TEAL = [94, 234, 212], LILA = [168, 110, 255], ROSA = [217, 120, 255];
  const PAL = Array.from({ length: 48 }, (_, i) => {
    const m = i / 47, a = m < 0.6 ? TEAL : LILA, b = m < 0.6 ? LILA : ROSA, q = m < 0.6 ? m / 0.6 : (m - 0.6) / 0.4;
    return `rgb(${a.map((v, j) => (v + (b[j] - v) * q) | 0).join(',')})`;
  });
  let W, H, dpr, t = 0, last = 0, dim = 1, mx = 0, my = 0;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size(); addEventListener('resize', size);
  addEventListener('scroll', () => { dim = Math.max(0.35, 1 - scrollY / (H * 1.5)); }, { passive: true });
  if (!mobile) addEventListener('pointermove', (e) => { mx = e.clientX / W - 0.5; my = e.clientY / H - 0.5; }, { passive: true });

  function frame(now) {
    if (!reduced) requestAnimationFrame(frame);
    if (now - last < (mobile ? 40 : 16)) return;
    last = now; t += 0.006;
    ctx.clearRect(0, 0, W, H);
    const cx = W * (mobile ? 0.6 : 0.62) + mx * 30, cy = H * (mobile ? 0.6 : 0.52) + my * 20;
    const f = Math.min(W, H) * (mobile ? 1.3 : 1.5), rot = -0.42; // la tela va en diagonal
    const cr = Math.cos(rot), sr = Math.sin(rot);
    ctx.globalCompositeOperation = 'lighter';
    for (let r = 0; r < ROWS; r++) {
      const v = r / (ROWS - 1), Z = 1.0 + v * 3.2;
      for (let c = 0; c < COLS; c++) {
        const u = c / (COLS - 1), X = (u - 0.5) * 5.2;
        const Y = Math.sin(X * 1.1 + t * 1.6 + v * 1.5) * 0.42 * Math.cos(Z * 0.9 - t) +
                  Math.sin(X * 0.55 - Z * 0.7 + t * 0.9) * 0.5 - 0.25;
        const s = f / (Z + 1.4);
        let px = X * s, py = (Y * 1.5 + 0.1 - (Z - 2.6) * 0.42) * s;
        const sx = cx + px * cr - py * sr, sy = cy + px * sr + py * cr;
        if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 10) continue;
        const crest = Math.max(0, Math.min(1, (-Y + 0.7) / 1.6));
        const edge = Math.min(1, u * 4, (1 - u) * 4) * Math.min(1, v * 3, (1 - v) * 2.5);
        ctx.globalAlpha = (0.14 + 1.1 * crest * crest) * edge * dim * (mobile ? 0.65 : 1);
        ctx.fillStyle = PAL[Math.min(47, Math.max(0, ((u * 1.15 - 0.12 + crest * 0.1) * 47) | 0))];
        const sz = (0.9 + 1.9 * crest) * s / f * 2.8;
        ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  requestAnimationFrame(frame);
}
