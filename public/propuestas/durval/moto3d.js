// Moto 3D por partes (hecha con Three.js, sin modelos de terceros).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function crearMoto(canvas, { onPick, fondo = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  if (fondo) scene.background = new THREE.Color(fondo);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(1.2, 1.25, 4.2);

  const sol = new THREE.DirectionalLight(0xffffff, 1.6);
  sol.position.set(2, 4, 2.5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
  sol.shadow.radius = 6;
  scene.add(sol);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.28 }));
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = true;
  scene.add(piso);

  const root = new THREE.Group();
  root.position.y = -0.52;
  scene.add(root);

  // materiales
  const M = {
    negro: new THREE.MeshPhysicalMaterial({ color: 0x0d0f0e, metalness: 0.3, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
    verde: new THREE.MeshPhysicalMaterial({ color: 0x35c614, metalness: 0.45, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 }),
    caucho: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.92 }),
    cromo: new THREE.MeshStandardMaterial({ color: 0xdadde0, metalness: 1, roughness: 0.14 }),
    aluminio: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.9, roughness: 0.35 }),
    hierro: new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.8, roughness: 0.45 }),
    oro: new THREE.MeshStandardMaterial({ color: 0xc9a043, metalness: 1, roughness: 0.3 }),
    cuero: new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.75 }),
    luz: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6dd, emissiveIntensity: 1.6 }),
    rojo: new THREE.MeshStandardMaterial({ color: 0x8a0d0d, emissive: 0xff2a2a, emissiveIntensity: 0.9 }),
    ambar: new THREE.MeshStandardMaterial({ color: 0x8a5a00, emissive: 0xffa21a, emissiveIntensity: 0.7 })
  };

  const partes = []; // {g, cat, off}
  function parte(cat, off, extra = {}) {
    const g = new THREE.Group();
    g.userData.cat = cat;
    root.add(g);
    partes.push({ g, cat, off: V(...off), ...extra });
    return g;
  }
  function malla(g, geo, mat, pos, rot) {
    const m = new THREE.Mesh(geo, mat);
    if (pos) m.position.copy(pos);
    if (rot) m.rotation.set(...rot);
    m.castShadow = true;
    m.userData.cat = g.userData.cat;
    g.add(m);
    return m;
  }
  function tubo(g, a, b, r, mat) {
    const d = b.clone().sub(a), L = d.length();
    const m = malla(g, new THREE.CylinderGeometry(r, r, L, 18), mat, a.clone().add(b).multiplyScalar(0.5));
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return m;
  }
  function curva(g, pts, r, mat, cerrada = false) {
    const c = new THREE.CatmullRomCurve3(pts, cerrada);
    return malla(g, new THREE.TubeGeometry(c, 120, r, 12, cerrada), mat);
  }

  // ---------- LLANTAS ----------
  function rueda(x, ancho, off) {
    const g = parte('llantas', off);
    malla(g, new THREE.TorusGeometry(0.262, ancho, 22, 72), M.caucho, V(x, 0.33, 0));
    malla(g, new THREE.TorusGeometry(0.225, 0.016, 12, 72), M.negro, V(x, 0.33, 0));
    malla(g, new THREE.CylinderGeometry(0.045, 0.045, 0.16, 24), M.aluminio, V(x, 0.33, 0), [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const s = malla(g, new RoundedBoxGeometry(0.2, 0.028, 0.02, 2, 0.008), M.negro, V(x + Math.cos(a) * 0.13, 0.33 + Math.sin(a) * 0.13, 0));
      s.rotation.z = a;
    }
  }
  rueda(0.76, 0.062, [0.55, 0, 0.1]);
  rueda(-0.76, 0.074, [-0.55, 0, 0.1]);

  // ---------- FRENOS ----------
  function disco(x, r, off) {
    const g = parte('frenos', off);
    malla(g, new THREE.CylinderGeometry(r, r, 0.01, 48), M.cromo, V(x, 0.33, 0.085), [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      malla(g, new THREE.CylinderGeometry(0.012, 0.012, 0.014, 10), M.hierro, V(x + Math.cos(a) * r * 0.72, 0.33 + Math.sin(a) * r * 0.72, 0.085), [Math.PI / 2, 0, 0]);
    }
    malla(g, new RoundedBoxGeometry(0.1, 0.075, 0.05, 2, 0.015), M.verde, V(x - r * 0.5, 0.33 + r * 0.82, 0.1));
  }
  disco(0.76, 0.14, [0.3, 0.12, 0.5]);
  disco(-0.76, 0.11, [-0.3, 0.12, 0.5]);

  // ---------- SUSPENSIÓN ----------
  {
    const g = parte('suspension', [0.32, 0.22, 0]);
    for (const z of [-0.075, 0.075]) {
      tubo(g, V(0.76, 0.33, z), V(0.62, 0.72, z), 0.026, M.oro);
      tubo(g, V(0.62, 0.72, z), V(0.5, 1.03, z), 0.021, M.cromo);
    }
    malla(g, new RoundedBoxGeometry(0.1, 0.05, 0.22, 2, 0.015), M.aluminio, V(0.52, 0.98, 0));
  }
  {
    const g = parte('suspension', [-0.22, 0.35, 0.32]);
    for (const z of [-0.11, 0.11]) {
      tubo(g, V(-0.62, 0.4, z), V(-0.4, 0.8, z), 0.016, M.cromo);
      const a = V(-0.6, 0.44, z), b = V(-0.44, 0.73, z), pts = [];
      for (let i = 0; i <= 90; i++) {
        const t = i / 90, w = t * Math.PI * 2 * 9, p = a.clone().lerp(b, t);
        pts.push(V(p.x + Math.cos(w) * 0.032, p.y + Math.sin(w) * 0.012, p.z + Math.sin(w) * 0.032));
      }
      curva(g, pts, 0.007, M.verde);
    }
    for (const z of [-0.1, 0.1]) tubo(g, V(-0.02, 0.38, z), V(-0.76, 0.33, z), 0.024, M.aluminio);
  }

  // ---------- KIT DE ARRASTRE ----------
  {
    const g = parte('arrastre', [-0.12, -0.22, -0.48]);
    const z = -0.125, f = V(-0.02, 0.36, z), rr = V(-0.76, 0.33, z), pts = [];
    for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + (i / 14) * Math.PI; pts.push(V(f.x + Math.cos(a) * 0.055, f.y + Math.sin(a) * 0.055, z)); }
    for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 + (i / 24) * Math.PI; pts.push(V(rr.x + Math.cos(a) * 0.135, rr.y + Math.sin(a) * 0.135, z)); }
    curva(g, pts, 0.011, M.hierro, true);
    malla(g, new THREE.CylinderGeometry(0.125, 0.125, 0.012, 48), M.oro, rr, [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const d = malla(g, new THREE.BoxGeometry(0.016, 0.018, 0.011), M.oro, V(rr.x + Math.cos(a) * 0.132, rr.y + Math.sin(a) * 0.132, z));
      d.rotation.z = a;
    }
    malla(g, new THREE.CylinderGeometry(0.05, 0.05, 0.016, 20), M.oro, f, [Math.PI / 2, 0, 0]);
  }

  // ---------- MOTOR ----------
  {
    const g = parte('motor', [0.05, -0.32, 0.42]);
    malla(g, new RoundedBoxGeometry(0.4, 0.24, 0.22, 4, 0.05), M.aluminio, V(0.02, 0.43, 0));
    malla(g, new THREE.CylinderGeometry(0.1, 0.1, 0.05, 32), M.cromo, V(0.04, 0.43, 0.12), [Math.PI / 2, 0, 0]);
    const cil = new THREE.Group();
    cil.position.set(0.18, 0.55, 0);
    cil.rotation.z = -0.55;
    g.add(cil);
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.014, 0.19, 2, 0.006), M.negro);
      m.position.y = i * 0.032; m.castShadow = true; m.userData.cat = 'motor'; cil.add(m);
    }
    const tapa = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.06, 0.16, 3, 0.02), M.aluminio);
    tapa.position.y = 0.24; tapa.userData.cat = 'motor'; cil.add(tapa);
    curva(g, [V(0.34, 0.66, 0.06), V(0.4, 0.5, 0.1), V(0.3, 0.24, 0.13), V(0.0, 0.22, 0.16), V(-0.3, 0.34, 0.17), V(-0.42, 0.46, 0.17)], 0.024, M.cromo);
    const mof = malla(g, new THREE.CylinderGeometry(0.055, 0.07, 0.42, 32), M.negro, V(-0.6, 0.53, 0.17));
    mof.rotation.z = Math.PI / 2 - 0.35;
    malla(g, new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20), M.cromo, V(-0.8, 0.6, 0.17), [0, 0, Math.PI / 2 - 0.35]);
  }

  // ---------- ELÉCTRICO ----------
  {
    const g = parte('electrico', [-0.05, 0.12, -0.55]);
    malla(g, new RoundedBoxGeometry(0.15, 0.13, 0.11, 2, 0.01), M.negro, V(-0.28, 0.62, 0));
    malla(g, new THREE.BoxGeometry(0.15, 0.012, 0.11), M.verde, V(-0.28, 0.69, 0));
    for (const x of [-0.32, -0.24]) malla(g, new THREE.CylinderGeometry(0.012, 0.012, 0.03, 12), x < -0.3 ? M.rojo : M.hierro, V(x, 0.71, 0.02));
    malla(g, new THREE.CylinderGeometry(0.014, 0.01, 0.07, 12), M.cromo, V(0.42, 0.84, 0), [0, 0, -0.6]);
    curva(g, [V(-0.24, 0.72, 0.02), V(-0.05, 0.86, 0.05), V(0.2, 0.86, 0.05), V(0.4, 0.86, 0.02)], 0.008, M.rojo);
  }

  // ---------- LUCES ----------
  {
    const g = parte('luces', [0.42, 0.22, 0]);
    malla(g, new THREE.CylinderGeometry(0.085, 0.07, 0.1, 32), M.negro, V(0.6, 1.0, 0), [0, 0, Math.PI / 2]);
    malla(g, new THREE.CircleGeometry(0.075, 32), M.luz, V(0.652, 1.0, 0), [0, Math.PI / 2, 0]);
    for (const z of [-0.13, 0.13]) malla(g, new THREE.SphereGeometry(0.022, 16, 12), M.ambar, V(0.56, 0.98, z));
  }
  {
    const g = parte('luces', [-0.4, 0.18, 0]);
    malla(g, new RoundedBoxGeometry(0.05, 0.05, 0.13, 2, 0.012), M.rojo, V(-0.95, 0.84, 0));
    for (const z of [-0.1, 0.1]) malla(g, new THREE.SphereGeometry(0.02, 16, 12), M.ambar, V(-0.92, 0.8, z));
  }

  // ---------- CARROCERÍA Y CHASIS ----------
  {
    const g = parte('carroceria', [0, 0, 0]);
    curva(g, [V(0.5, 1.0, 0), V(0.35, 0.7, 0), V(0.22, 0.46, 0), V(0.0, 0.3, 0), V(-0.12, 0.42, 0)], 0.026, M.hierro);
    for (const z of [-0.07, 0.07]) curva(g, [V(0.48, 1.0, z), V(0.15, 0.86, z), V(-0.25, 0.76, z), V(-0.9, 0.8, z)], 0.02, M.hierro);
    tubo(g, V(-0.12, 0.42, 0), V(-0.3, 0.77, 0), 0.022, M.hierro);
  }
  {
    const g = parte('carroceria', [0.12, 0.48, 0]);
    const t = malla(g, new THREE.SphereGeometry(1, 48, 32), M.verde, V(0.24, 0.96, 0));
    t.scale.set(0.27, 0.12, 0.15);
    const tf = malla(g, new THREE.SphereGeometry(1, 32, 24), M.negro, V(0.06, 0.93, 0));
    tf.scale.set(0.12, 0.08, 0.135);
  }
  {
    const g = parte('carroceria', [-0.18, 0.55, 0]);
    malla(g, new RoundedBoxGeometry(0.5, 0.07, 0.2, 4, 0.03), M.cuero, V(-0.28, 0.9, 0));
    const c = malla(g, new RoundedBoxGeometry(0.32, 0.09, 0.16, 4, 0.035), M.negro, V(-0.72, 0.86, 0));
    c.rotation.z = 0.18;
  }
  {
    const g = parte('carroceria', [0.38, 0.05, 0]);
    const fe = malla(g, new THREE.TorusGeometry(0.33, 0.045, 10, 40, 1.25), M.verde, V(0.76, 0.33, 0), [0, 0, 0.8]);
    fe.scale.z = 2.2;
  }
  {
    const g = parte('carroceria', [0.28, 0.62, 0]);
    tubo(g, V(0.46, 1.1, -0.3), V(0.46, 1.1, 0.3), 0.014, M.cromo);
    for (const z of [-0.28, 0.28]) {
      tubo(g, V(0.46, 1.1, z - 0.04 * Math.sign(z)), V(0.46, 1.1, z + 0.04 * Math.sign(z)), 0.022, M.caucho);
      tubo(g, V(0.47, 1.1, z * 0.8), V(0.5, 1.3, z * 0.95), 0.007, M.negro);
      const e = malla(g, new THREE.SphereGeometry(1, 24, 16), M.negro, V(0.5, 1.32, z * 0.97));
      e.scale.set(0.02, 0.035, 0.06);
    }
  }

  // ---------- LUBRICANTES (aparece al desarmar) ----------
  {
    const g = parte('lubricantes', [0, 0, 0.85], { crece: true });
    g.position.set(0, 0, 0);
    const b = new THREE.Group(); b.position.set(0.05, 0, 0); g.add(b);
    const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; m.userData.cat = 'lubricantes'; b.add(m); };
    add(new RoundedBoxGeometry(0.16, 0.24, 0.08, 4, 0.025), M.negro, 0.12);
    add(new THREE.BoxGeometry(0.162, 0.08, 0.082), M.verde, 0.12);
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 20), M.oro, 0.26);
    g.userData.cuerpo = b;
  }

  // ---------- interacción ----------
  const mallas = [];
  root.traverse(o => { if (o.isMesh) { o.userData.base = o.material; mallas.push(o); } });

  let dist = 4.6; const DIR = V(1.2, 1.2, 4.2).normalize(); const OBJ = V(0, 0.05, 0);
  let explode = 0, explodeMeta = 0, foco = null, giro = 0;
  function setFoco(cat) {
    foco = cat;
    for (const m of mallas) {
      const b = m.userData.base;
      if (!cat) { m.material = b; continue; }
      if (m.userData.cat === cat) {
        const c = b.clone(); c.emissive = new THREE.Color(0x4ce01e); c.emissiveIntensity = 0.28; m.material = c;
      } else {
        const c = b.clone(); c.transparent = true; c.opacity = 0.14; c.depthWrite = false; m.material = c;
      }
    }
  }

  let controls = null;
  const fino = matchMedia('(pointer: fine)').matches;
  if (fino) {
    controls = new OrbitControls(camera, canvas);
    controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true;
    controls.minPolarAngle = 0.6; controls.maxPolarAngle = 1.5;
    controls.target.set(0, 0.05, 0);
  }
  camera.lookAt(0, 0.05, 0);

  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let abajo = null;
  canvas.addEventListener('pointerdown', e => { abajo = [e.clientX, e.clientY]; });
  canvas.addEventListener('click', e => {
    if (abajo && Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 6) return;
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(mallas, false).find(h => !h.object.material.transparent || h.object.userData.cat === foco);
    if (hit && onPick) onPick(hit.object.userData.cat);
  });
  canvas.addEventListener('pointermove', e => {
    if (!fino) return;
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    canvas.style.cursor = ray.intersectObjects(mallas, false).length ? 'pointer' : 'grab';
  });

  function medir() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = 30;
    const hf = 2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    const ancho = w / h < 0.8 ? 2.5 : 4.6; // cuánto del mundo se ve a lo ancho
    dist = Math.max(4.2, ancho / 2 / Math.tan(hf / 2));
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(medir).observe(canvas);
  medir();

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    explode += (explodeMeta - explode) * Math.min(1, dt * 6);
    const e = explode * explode * (3 - 2 * explode);
    for (const p of partes) {
      p.g.position.copy(p.off).multiplyScalar(e);
      if (p.crece) { const s = Math.max(0.001, e); p.g.scale.setScalar(s); p.g.visible = e > 0.02; }
    }
    if (!controls) root.rotation.y += ((giro) - root.rotation.y) * Math.min(1, dt * 4);
    else if (!reduce && !foco) root.rotation.y += dt * 0.12;
    const alto = canvas.clientWidth / canvas.clientHeight < 0.8;
    OBJ.set(0, 0.05 + (1 - e) * (alto ? 0.42 : 0.52) - e * (alto ? 0.3 : 0), 0);
    root.scale.setScalar(1 - e * (alto ? 0.12 : 0.2));
    piso.position.y = root.position.y;
    if (controls) { const off = camera.position.clone().sub(controls.target).setLength(dist); controls.target.copy(OBJ); camera.position.copy(OBJ).add(off); controls.update(); }
    else { camera.position.copy(OBJ).addScaledVector(DIR, dist); camera.lookAt(OBJ); }
    renderer.render(scene, camera);
  });

  return {
    setExplode(v) { explodeMeta = Math.max(0, Math.min(1, v)); },
    setFoco,
    setGiro(v) { giro = v; },
    cats: [...new Set(partes.map(p => p.cat))]
  };
}
