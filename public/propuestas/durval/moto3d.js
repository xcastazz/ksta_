// Moto 3D por partes: carga un modelo real (moto.glb) y lo separa en zonas
// (llantas, frenos, motor, arrastre, suspensión, luces, eléctrico, carrocería)
// para que se pueda "desarmar" al bajar y tocar cada parte.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let FRENTE = 1;

// Zonas en coordenadas normalizadas de la moto: u = 0 atrás → 1 adelante, v = 0 piso → 1 arriba.
// Las ruedas se detectan como círculos; lo demás por cajas. El orden importa: gana la primera que coincide.
export const ZONAS = {
  ruedaT: { u: 0.17, v: 0.25, r: 0.25 },   // centro y radio (en unidades de alto) de la rueda trasera
  ruedaD: { u: 0.83, v: 0.25, r: 0.25 },
  cajas: [
    ['luces', 0.8, 1.01, 0.66, 0.92],
    ['luces', -0.01, 0.07, 0.5, 0.64],
    ['suspension', 0.7, 0.88, 0.32, 0.85],
    ['suspension', 0.12, 0.3, 0.4, 0.66],
    ['electrico', 0.3, 0.42, 0.42, 0.58],
    ['arrastre', 0.18, 0.42, 0.1, 0.36],
    ['motor', 0.36, 0.66, 0.06, 0.5]
  ]
};

// Hacia dónde sale cada parte al desarmar (x adelante, y arriba, z hacia la cámara)
const SALIDA = {
  llantasT: V(-0.55, 0, 0), llantasD: V(0.55, 0, 0),
  frenosT: V(-0.4, -0.05, 0.55), frenosD: V(0.4, -0.05, 0.55),
  motor: V(0.05, -0.28, 0.5), arrastre: V(-0.12, -0.2, -0.5),
  suspension: V(0.1, 0.25, -0.35), luces: V(0.3, 0.3, 0.1),
  electrico: V(-0.05, 0.1, -0.6), carroceria: V(0, 0.42, 0)
};

export function crearMoto(canvas, { onPick, url = 'moto.glb', alListo } = {}) {
  if (location.search.includes('frente=-1')) FRENTE = -1;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  const sol = new THREE.DirectionalLight(0xffffff, 1.4);
  sol.position.set(1.5, 4, 2.5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
  sol.shadow.radius = 8;
  scene.add(sol);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe8e8ed, 0.6));
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.ShadowMaterial({ opacity: 0.12 }));
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = true;
  scene.add(piso);

  const root = new THREE.Group();
  root.position.y = -0.62;
  scene.add(root);

  const partes = [], mallas = [];
  let listo = false;

  new GLTFLoader().load(url, gltf => {
    const modelo = gltf.scene;
    modelo.updateMatrixWorld(true);
    // 1) medir y llevar a tamaño 2 de largo, apoyada en el piso
    const caja = new THREE.Box3().setFromObject(modelo), tam = caja.getSize(V(0, 0, 0));
    const largoEnX = tam.x >= tam.z;
    const escala = 2 / Math.max(tam.x, tam.z);
    const alto = tam.y * escala;
    // 2) separar triángulos por zona
    const cubetas = {};
    const P = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)], c = V(0, 0, 0);
    modelo.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      const pos = g.attributes.position, uv = g.attributes.uv, nor = g.attributes.normal;
      for (let t = 0; t < pos.count; t += 3) {
        for (let k = 0; k < 3; k++) P[k].fromBufferAttribute(pos, t + k);
        c.copy(P[0]).add(P[1]).add(P[2]).divideScalar(3);
        let x = largoEnX ? c.x : c.z, z = largoEnX ? c.z : -c.x;
        const u = (x - (largoEnX ? caja.min.x : caja.min.z)) / (largoEnX ? tam.x : tam.z);
        const v = (c.y - caja.min.y) / tam.y;
        const w = (z - (largoEnX ? caja.min.z + tam.z / 2 : -(caja.min.x + tam.x / 2))) / (largoEnX ? tam.x : tam.z);
        const zona = clasificar(u, v, alto / 2, w);
        const clave = zona + '|' + (Array.isArray(o.material) ? 0 : o.material.uuid);
        (cubetas[clave] ||= { zona, mat: o.material, p: [], n: [], uv: [] });
        const b = cubetas[clave];
        for (let k = 0; k < 3; k++) {
          const q = P[k];
          const qx = largoEnX ? q.x : q.z, qz = largoEnX ? q.z : -q.x;
          b.p.push((qx - (largoEnX ? caja.min.x + tam.x / 2 : caja.min.z + tam.z / 2)) * escala, (q.y - caja.min.y) * escala, (qz - (largoEnX ? caja.min.z + tam.z / 2 : -(caja.min.x + tam.x / 2))) * escala * (largoEnX ? 1 : 1));
          if (nor) { const nx = nor.getX(t + k), nz = nor.getZ(t + k); b.n.push(largoEnX ? nx : nz, nor.getY(t + k), largoEnX ? nz : -nx); }
          if (uv) b.uv.push(uv.getX(t + k), uv.getY(t + k));
        }
      }
    });
    const grupos = {};
    for (const b of Object.values(cubetas)) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      if (b.n.length) geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); else geo.computeVertexNormals();
      if (b.uv.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      const COL = { llantas: 0x222222, frenos: 0xff0000, motor: 0x0066ff, arrastre: 0xffaa00, suspension: 0x00cc66, luces: 0xffff00, electrico: 0xff00ff, carroceria: 0xdddddd };
      const m = new THREE.Mesh(geo, location.search.includes('zonas') ? new THREE.MeshStandardMaterial({ color: COL[b.zona.replace(/[TD]$/, '')] }) : b.mat);
      m.castShadow = true;
      const cat = b.zona.replace(/[TD]$/, '');
      m.userData.cat = cat; m.userData.base = b.mat;
      mallas.push(m);
      (grupos[b.zona] ||= new THREE.Group()).add(m);
    }
    for (const [zona, g] of Object.entries(grupos)) {
      g.userData.cat = zona.replace(/[TD]$/, '');
      root.add(g);
      const cz = new THREE.Box3().setFromObject(g).getCenter(V(0, 0, 0)); cz.y += root.position.y;
      partes.push({ g, cat: g.userData.cat, off: V(0, 0, 0), centro: cz });
    }
    listo = true;
    alListo && alListo();
  }, undefined, e => console.warn('No se pudo cargar la moto', e));

  function clasificar(u, v, mitadAlto, w) {
    // radio de rueda en unidades u: r (en altos) * alto / largo
    const ancho = w;
    if (w > 0.1 && v < 0.38 && u < 0.62) return 'motor'; // exhosto (lado derecho)
    for (const [k, w] of [['T', ZONAS.ruedaT], ['D', ZONAS.ruedaD]]) {
      const du = (u - w.u) * 2 / (mitadAlto * 2), dv = v - w.v;
      const d = Math.hypot(du, dv);
      if (d < w.r && (Math.abs(ancho) < 0.07 || d > w.r * 0.62)) return (d > w.r * 0.62 ? 'llantas' : 'frenos') + k;
    }
    for (const [cat, u0, u1, v0, v1] of ZONAS.cajas) if (u >= u0 && u <= u1 && v >= v0 && v <= v1) return cat;
    return 'carroceria';
  }

  // ---------- interacción ----------
  let dist = 5; const DIR = V(1.7, 0.75, 3).normalize(); const OBJ = V(0, 0, 0);
  let explode = 0, explodeMeta = 0, foco = null, giro = 0, zoom = 1;
  function setFoco(cat) {
    foco = cat;
    for (const m of mallas) {
      const b = m.userData.base;
      if (!cat) { m.material = b; continue; }
      if (m.userData.cat === cat) { const c = b.clone(); c.emissive = new THREE.Color(0x35c614); c.emissiveIntensity = 0.55; m.material = c; }
      else { const c = b.clone(); c.color = c.color.clone().lerp(new THREE.Color(0xffffff), 0.55); m.material = c; }
    }
  }

  let controls = null;
  const fino = matchMedia('(pointer: fine)').matches;
  if (fino) {
    controls = new OrbitControls(camera, canvas);
    controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true;
    controls.minPolarAngle = 0.9; controls.maxPolarAngle = 1.5;
  }

  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let abajo = null;
  const tocar = e => { const r = canvas.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera); return ray.intersectObjects(mallas, false).find(h => !h.object.material.transparent || h.object.userData.cat === foco); };
  canvas.addEventListener('pointerdown', e => { abajo = [e.clientX, e.clientY]; });
  canvas.addEventListener('click', e => {
    if (abajo && Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 6) return;
    const hit = tocar(e); if (hit && onPick) onPick(hit.object.userData.cat);
  });
  canvas.addEventListener('pointermove', e => { if (fino && listo) canvas.style.cursor = tocar(e) ? 'pointer' : 'grab'; });

  function medir() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const hf = 2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    const ancho = w / h < 0.8 ? 2.9 : 4.6;
    dist = Math.max(4.4, ancho / 2 / Math.tan(hf / 2));
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(medir).observe(canvas);
  medir();
  camera.position.copy(DIR).multiplyScalar(dist);
  if (controls) controls.target.set(0, 0, 0);

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    explode += (explodeMeta - explode) * Math.min(1, dt * 5);
    const e = explode * explode * (3 - 2 * explode);
    for (const p of partes) p.g.position.copy(p.off).multiplyScalar(e);
    if (!controls) root.rotation.y += (giro - root.rotation.y) * Math.min(1, dt * 4);
    else if (!reduce && !foco && e < 0.02) root.rotation.y += dt * 0.1;
    const altoV = canvas.clientWidth / canvas.clientHeight < 0.8;
    const zs = foco ? partes.filter(p => p.cat === foco) : [];
    const meta = V(0, 0.12 - e * (altoV ? 0.25 : 0), 0);
    if (zs.length) { meta.set(0, 0, 0); zs.forEach(p => meta.add(p.centro.clone().applyAxisAngle(V(0, 1, 0), root.rotation.y))); meta.divideScalar(zs.length); meta.multiplyScalar(0.5); if (altoV) meta.y -= 0.3; else meta.x -= 0.5; }
    OBJ.lerp(meta, Math.min(1, dt * 4));
    zoom += ((zs.length ? 0.9 : 1) - zoom) * Math.min(1, dt * 4);
    piso.position.y = root.position.y;
    if (controls) { const off = camera.position.clone().sub(controls.target).setLength(dist * zoom); controls.target.copy(OBJ); camera.position.copy(OBJ).add(off); controls.update(); }
    else { camera.position.copy(OBJ).addScaledVector(DIR, dist * zoom); camera.lookAt(OBJ); }
    renderer.render(scene, camera);
  });

  return {
    setExplode(v) { explodeMeta = Math.max(0, Math.min(1, v)); },
    setFoco,
    setGiro(v) { giro = v; }
  };
}
