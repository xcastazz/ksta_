// Moto 3D por partes: "Plusar" de raobott en Sketchfab (licencia Sketchfab Standard).
// El modelo trae cada pieza por separado; cada una se asigna a una categoría por su
// nombre o su material, y si no lo dice, por su posición. Así se desarma sin cortes.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

const POR_NOMBRE = [
  [/seat|side_gaurd|main_body|fueltank|numberplate/, 'carroceria'],
  [/tyre|tire/, 'llantas'],
  [/caliperwires|cable|hose/, 'electrico'],
  [/chain|sprocket|piñon/, 'arrastre'],
  [/disk|disc|caliper|break|brake|d_cylinder|d_polysurface/, 'frenos'],
  [/suspension|spring|fork|shock|b_s_[lr]/, 'suspension'],
  [/headlight|indicator|tail|lamp|bulb|reflector|light|glass/, 'luces'],
  [/engine|cylinder|exhaust|clutch|crank|muffler|radiator/, 'motor'],
  [/battery|instrument|cluster|switch|wire|horn|speedo/, 'electrico'],
  [/wheel|rim|hub/, 'llantas']
];
const SALIDA = {
  llantasT: V(-0.62, 0, 0), llantasD: V(0.62, 0, 0), frenosT: V(-0.45, 0, 0.6), frenosD: V(0.45, 0, 0.6),
  motor: V(0, -0.22, 0.7), arrastre: V(-0.2, -0.15, -0.7), suspension: V(0.15, 0.28, -0.5),
  luces: V(0.4, 0.3, 0.15), electrico: V(0.1, 0.45, -0.35), carroceria: V(0, 0.38, 0)
};

export function crearMoto(canvas, { onPick, url = 'pulsar.glb?v=2', alListo, pieza = false } = {}) {
  const verZonas = location.search.includes('zonas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
  const sol = new THREE.DirectionalLight(0xffffff, 1.5);
  sol.position.set(1.5, 4, 2.5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
  sol.shadow.radius = 8;
  scene.add(sol);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe8e8ed, 0.5));
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.ShadowMaterial({ opacity: 0.13 }));
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = true;
  scene.add(piso);

  const root = new THREE.Group();
  scene.add(root);
  const partes = [], mallas = [];
  let listo = false;

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.load(url, gltf => {
    const modelo = gltf.scene;
    modelo.updateMatrixWorld(true);
    const caja = new THREE.Box3().setFromObject(modelo), tam = caja.getSize(V(0, 0, 0));
    const largoEnX = tam.x >= tam.z, L = largoEnX ? tam.x : tam.z, esc = 2 / L, alto = tam.y * esc;
    const ctr = caja.getCenter(V(0, 0, 0));
    // frente = lado de la farola
    let frente = 1;
    modelo.traverse(o => { if (o.isMesh && /headlight/i.test(nombreDe(o))) { const c = new THREE.Box3().setFromObject(o).getCenter(V(0, 0, 0)); frente = ((largoEnX ? c.x - ctr.x : c.z - ctr.z) >= 0) ? 1 : -1; } });
    // contenedor que lleva la moto a: largo 2 en X, frente hacia +X, apoyada en y=0
    const ajuste = new THREE.Group();
    ajuste.scale.setScalar(esc);
    ajuste.rotation.y = (largoEnX ? 0 : Math.PI / 2) + (frente < 0 ? Math.PI : 0) * (largoEnX ? 1 : -1);
    const lista = [];
    modelo.traverse(o => { if (o.isMesh) lista.push(o); });
    const grupos = {};
    const COL = { llantas: 0x222222, frenos: 0xff3b30, motor: 0x0a84ff, arrastre: 0xff9f0a, suspension: 0x30d158, luces: 0xffd60a, electrico: 0xbf5af2, carroceria: 0xdddddd };
    for (const o of lista) {
      const m = new THREE.Mesh(o.geometry, o.material);
      o.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      m.position.sub(V(ctr.x, caja.min.y, ctr.z));
      // centro de la pieza ya acomodada
      const c = new THREE.Box3().setFromObject(o).getCenter(V(0, 0, 0)).sub(V(ctr.x, caja.min.y, ctr.z)).applyEuler(ajuste.rotation).multiplyScalar(esc);
      const u = c.x / 2 + 0.5, v = c.y / alto;
      const txt = (nombreDe(o) + ' ' + (o.material.name || '')).toLowerCase();
      const tamP = new THREE.Box3().setFromObject(o).getSize(V(0, 0, 0)).length() * esc;
      let cat = (POR_NOMBRE.find(([re]) => re.test(txt)) || [])[1] || (tamP > 0.55 ? 'carroceria' : porZona(u, v, alto));
      const zona = /llantas|frenos/.test(cat) ? cat + (u < 0.5 ? 'T' : 'D') : cat;
      if (verZonas) m.material = new THREE.MeshStandardMaterial({ color: COL[cat] });
      m.castShadow = true;
      m.userData.cat = cat; m.userData.zona = zona; m.userData.base = m.material;
      mallas.push(m);
      if (!grupos[zona]) { const g = new THREE.Group(); const a = ajuste.clone(); g.add(a); grupos[zona] = { g, a }; }
      grupos[zona].a.add(m);
    }
    for (const [zona, { g }] of Object.entries(grupos)) {
      g.userData.cat = zona.replace(/[TD]$/, '');
      root.add(g);
      partes.push({ g, cat: g.userData.cat, off: (SALIDA[zona] || V(0, 0.3, 0)).clone() });
    }
    root.position.y = -alto / 2 - 0.05;
    if (verZonas) console.table(lista.slice(0, 400).map(o => ({ n: nombreDe(o), mat: o.material.name })));
    listo = true;
    if (pendiente) api.mostrarPieza(...pendiente);
    alListo && alListo();
  }, undefined, e => console.warn('No se pudo cargar la moto', e));

  function nombreDe(o) { let s = '', p = o; for (let i = 0; i < 4 && p; i++, p = p.parent) s += ' ' + (p.name || ''); return s; }
  function porZona(u, v) {
    if (v < 0.55 && (u < 0.3 || u > 0.72)) return 'llantas';
    if (u > 0.3 && u < 0.62 && v < 0.5) return 'motor';
    if (u > 0.68 && v >= 0.55) return 'suspension';
    return 'carroceria';
  }

  // ---------- interacción ----------
  let dist = 5; const DIR = V(1.7, 0.75, 3).normalize(); const OBJ = V(0, 0.12, 0);
  let explode = 0, explodeMeta = 0, foco = null, giro = 0, zoomP = 1;
  function setFoco(cat) {
    foco = cat;
    for (const m of mallas) {
      const b = m.userData.base;
      if (!cat || m.userData.cat === cat) { m.material = b; continue; }
      const c = b.clone(); c.transparent = true; c.opacity = 0.16; c.depthWrite = false; m.material = c;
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
    const ancho = w / h < 0.8 ? 2.35 : 4.6;
    if (!pieza) dist = Math.max(4.4, ancho / 2 / Math.tan(hf / 2));
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(medir).observe(canvas);
  medir();
  camera.position.copy(OBJ).addScaledVector(DIR, dist);
  if (controls) controls.target.copy(OBJ);

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();
  // modo pieza: muestra solo una categoría, centrada y girando (vista de producto)
  let ladoZ = null, pendiente = null, solo = true, mira = null, radio = 1, vaiven = 0;
  const cajaCat = () => {
    root.updateMatrixWorld(true);
    const b = new THREE.Box3(); const r0 = root.rotation.y; root.rotation.y = 0; root.updateMatrixWorld(true);
    const lista = mallas.filter(x => x.visible && x.userData.cat === foco && (!ladoZ || x.userData.zona === ladoZ));
    if (!solo && lista.length > 1) {
      // sin lado: se enfoca el grupo alrededor de la malla más grande (ej. la farola, no también el stop)
      const tam = x => new THREE.Box3().setFromObject(x).getSize(V(0, 0, 0)).length();
      const mayor = lista.reduce((a, x) => tam(x) > tam(a) ? x : a);
      const cm = new THREE.Box3().setFromObject(mayor).getCenter(V(0, 0, 0));
      for (const x of lista) if (new THREE.Box3().setFromObject(x).getCenter(V(0, 0, 0)).distanceTo(cm) < 0.35) b.expandByObject(x);
    } else for (const x of lista) b.expandByObject(x);
    root.rotation.y = r0; root.updateMatrixWorld(true);
    if (b.isEmpty()) return;
    mira = b.getCenter(V(0, 0, 0)).sub(root.position); radio = Math.max(0.12, b.getSize(V(0, 0, 0)).length() / 2);
  };
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    if (pieza) {
      if (!reduce) { if (solo) root.rotation.y += dt * 0.35; else { vaiven += dt; root.rotation.y = 0.15 + Math.sin(vaiven * 0.6) * 0.4; } }
      const c = mira ? mira.clone().applyAxisAngle(V(0, 1, 0), root.rotation.y).add(root.position) : V(0, 0, 0);
      const hf = Math.min(camera.fov, camera.fov * camera.aspect) * Math.PI / 360;
      const conPieza = mira && foco;
      const d = (solo ? radio : conPieza ? Math.max(0.45, Math.min(radio * 2.6, 0.35 + radio * 1.2)) : 0.95) / Math.sin(hf) * 1.05;
      const objetivo = solo ? c : conPieza ? c.clone().lerp(V(0, 0, 0), 0.2) : V(0, 0, 0);
      OBJ.lerp(objetivo, Math.min(1, dt * 5));
      dist += (d - dist) * Math.min(1, dt * 5);
      if (controls) { controls.autoRotate = false; const off = camera.position.clone().sub(controls.target).setLength(dist); controls.target.copy(OBJ); camera.position.copy(OBJ).add(off); controls.update(); }
      else { camera.position.copy(OBJ).addScaledVector(DIR, dist); camera.lookAt(OBJ); }
      piso.visible = !solo; piso.position.y = root.position.y;
      renderer.render(scene, camera);
      return;
    }
    explode += (explodeMeta - explode) * Math.min(1, dt * 5);
    const e = explode * explode * (3 - 2 * explode);
    for (const p of partes) p.g.position.copy(p.off).multiplyScalar(e);
    if (!controls) root.rotation.y += (giro - root.rotation.y) * Math.min(1, dt * 4);
    else if (!reduce && !foco && e < 0.02) root.rotation.y += dt * 0.1;
    const altoV = canvas.clientWidth / canvas.clientHeight < 0.8;
    root.scale.setScalar(1 - e * (altoV ? 0.22 : 0.2));
    piso.position.y = root.position.y * root.scale.y;
    // zoom a la parte elegida: la cámara se acerca a su caja y la deja al lado del texto
    const meta = V(altoV ? 0 : -0.5 * e, 0.12 - e * (altoV ? 0.25 : 0.05), 0);
    let zMeta = 1;
    if (foco && e > 0.3) {
      root.updateMatrixWorld(true);
      const bx = new THREE.Box3(); const lado = mallas.some(x => x.userData.zona === foco + 'D') ? foco + 'D' : null;
      for (const x of mallas) if (x.userData.cat === foco && x.visible && (!lado || x.userData.zona === lado)) bx.expandByObject(x);
      if (!bx.isEmpty()) {
        const r = Math.max(0.18, bx.getSize(V(0, 0, 0)).length() / 2);
        const hf = Math.min(camera.fov, camera.fov * camera.aspect) * Math.PI / 360;
        zMeta = Math.min(1, (r * (altoV ? 1.5 : 2.1)) / Math.sin(hf) / dist);
        meta.copy(bx.getCenter(V(0, 0, 0)));
        const der = V(1, 0, 0).applyQuaternion(camera.quaternion), arr = V(0, 1, 0).applyQuaternion(camera.quaternion);
        if (altoV) meta.addScaledVector(arr, -r * 0.55); else meta.addScaledVector(der, -r * 0.75);
      }
    }
    OBJ.lerp(meta, Math.min(1, dt * 3.5));
    zoomP += (zMeta - zoomP) * Math.min(1, dt * 3.5);
    if (controls) { const off = camera.position.clone().sub(controls.target).setLength(dist * zoomP); controls.target.copy(OBJ); camera.position.copy(OBJ).add(off); controls.update(); }
    else { camera.position.copy(OBJ).addScaledVector(DIR, dist * zoomP); camera.lookAt(OBJ); }
    renderer.render(scene, camera);
  });

  const api = {
    mostrarPieza(cat, soloPieza = true, lado = null) {
      if (!listo) { pendiente = [cat, soloPieza, lado]; return; }
      solo = soloPieza && !!cat; setFoco(cat);
      const z = ladoZ = lado && mallas.some(x => x.userData.zona === cat + lado) ? cat + lado : null;
      for (const x of mallas) x.visible = !solo || (x.userData.cat === cat && (!z || x.userData.zona === z));
      if (!solo && cat) for (const x of mallas) if (x.userData.cat === cat && (!z || x.userData.zona === z)) x.material = Object.assign(x.userData.base.clone(), { emissive: new THREE.Color(0x35c614), emissiveIntensity: 0.45 });
      if (!solo && z) for (const x of mallas) if (x.userData.cat === cat && x.userData.zona !== z) x.material = x.userData.fantasma || (x.userData.fantasma = Object.assign(x.userData.base.clone(), { transparent: true, opacity: 0.16, depthWrite: false }));
      root.rotation.y = solo ? -0.5 : 0.15;
      cajaCat();
    },
    setExplode(v) { explodeMeta = Math.max(0, Math.min(1, v)); },
    setFoco,
    setGiro(v) { giro = v; }
  };
  return api;
}
