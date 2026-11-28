// Hero 3D scene: a softly lit, pearl-finish tooth with gentle sparkles.
// Built with three.js (bundled locally by esbuild → public/assets/hero3d.js).
// Follows the threejs-skills guidance: capped pixel ratio, alpha canvas over CSS,
// RoomEnvironment reflections, modest segment counts, reduced-motion aware,
// pauses when off-screen, aria-labelled canvas, full dispose on teardown.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export function mountHero3D(container) {
  // WebGL check: fall back to the static CSS illustration if unavailable.
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return null;

  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  let noMotion = mq.matches;
  mq.addEventListener("change", (e) => { noMotion = e.matches; if (noMotion) renderOnce(); });

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-label", "Decorative 3D illustration of a healthy, gleaming tooth");
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.9;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0.15, 7.2);

  // Lights: soft key + brand-tinted rims.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe9e1f5, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rimPurple = new THREE.PointLight(0x7b3fe4, 18, 12);
  rimPurple.position.set(-3.2, 1.2, -1.5);
  scene.add(rimPurple);
  const rimLime = new THREE.PointLight(0x9ed93f, 10, 10);
  rimLime.position.set(3, -1.6, -1);
  scene.add(rimLime);

  // ---- Tooth geometry: a deformed sphere (crown with cusps, two tapered roots).
  const geo = new THREE.SphereGeometry(1, 96, 96);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const cusps = [[0.45, 0.42], [-0.45, 0.42], [0.45, -0.42], [-0.45, -0.42]];
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const ox = v.x, oy = v.y, oz = v.z;
    let x = ox, y = oy, z = oz;
    // Shared widths so the crown and root halves meet without a step.
    const W = 1.05, D = 0.97;
    // Crown (y > 0): soft cusps + central groove, blended in smoothly from the equator.
    const crownW = smooth(0, 0.35, oy);
    let bump = 0;
    for (const [cx, cz] of cusps) bump = Math.max(bump, Math.exp(-((ox - cx) ** 2 + (oz - cz) ** 2) / 0.09));
    const groove = Math.exp(-(ox * ox) / 0.02) * 0.06 + Math.exp(-(oz * oz) / 0.02) * 0.04;
    const crownY = oy * 0.8 + oy * oy * (0.16 * bump - groove);
    // Roots (y < 0): elongate, taper and split, blended in smoothly below the neck.
    const t = Math.max(0, -oy);
    const rootW = smooth(0, 0.3, t);
    const side = Math.sign(ox) || 1;
    const taper = 1 - 0.62 * Math.pow(t, 1.25) * rootW;
    const rootX = ox * taper + side * 0.26 * Math.pow(t, 1.4);
    const rootZ = oz * (1 - 0.5 * t * rootW);
    const rootY = oy * 1.95 + Math.exp(-(ox * ox) / 0.05) * Math.pow(t, 1.6) * 0.95;
    if (oy >= 0) { x = ox; z = oz; y = oy * 0.8 + (crownY - oy * 0.8) * crownW; }
    else { x = rootX; z = rootZ; y = rootY; }
    // Gentle cervical waist around the neck (continuous across both halves).
    const neck = Math.exp(-((oy + 0.06) ** 2) / 0.03) * 0.045;
    x *= W * (1 - neck); z *= D * (1 - neck);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();

  const enamel = new THREE.MeshPhysicalMaterial({
    color: 0xfbf8f3,
    roughness: 0.22,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xd9c8f5),
    sheenRoughness: 0.5,
    ior: 1.6,
  });
  const tooth = new THREE.Mesh(geo, enamel);
  tooth.scale.setScalar(1.05);

  // Thin orbit ring in the brand lime.
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.95, 0.012, 8, 160),
    new THREE.MeshBasicMaterial({ color: 0x9ed93f, transparent: true, opacity: 0.85 }),
  );
  ring.rotation.set(Math.PI / 2.25, 0.25, 0);
  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.25, 0.006, 6, 160),
    new THREE.MeshBasicMaterial({ color: 0x7b3fe4, transparent: true, opacity: 0.45 }),
  );
  ring2.rotation.set(Math.PI / 1.9, -0.35, 0.2);

  // Sparkles: one Points draw call, soft round sprite made on a canvas.
  const spriteCanvas = document.createElement("canvas");
  spriteCanvas.width = spriteCanvas.height = 64;
  const g = spriteCanvas.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const sprite = new THREE.CanvasTexture(spriteCanvas);
  sprite.colorSpace = THREE.SRGBColorSpace;

  const COUNT = 90;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(COUNT * 3);
  const pCol = new Float32Array(COUNT * 3);
  const palette = [new THREE.Color(0x7b3fe4), new THREE.Color(0x9ed93f), new THREE.Color(0xffffff)];
  for (let i = 0; i < COUNT; i++) {
    const r = 2.3 + Math.random() * 1.4;
    const a = Math.random() * Math.PI * 2;
    pPos[i * 3] = Math.cos(a) * r;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 3.4;
    pPos[i * 3 + 2] = Math.sin(a) * r * 0.6 - 0.6;
    const c = palette[i % 3];
    pCol[i * 3] = c.r; pCol[i * 3 + 1] = c.g; pCol[i * 3 + 2] = c.b;
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
  const sparkles = new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.09, map: sprite, vertexColors: true, transparent: true, depthWrite: false, opacity: 0.9,
  }));

  // Soft contact shadow under the tooth.
  const shCanvas = document.createElement("canvas");
  shCanvas.width = shCanvas.height = 128;
  const sg = shCanvas.getContext("2d");
  const sgrad = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  sgrad.addColorStop(0, "rgba(60,20,110,0.28)");
  sgrad.addColorStop(1, "rgba(60,20,110,0)");
  sg.fillStyle = sgrad; sg.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(shCanvas);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -2.35;

  const group = new THREE.Group();
  group.add(tooth, ring, ring2);
  scene.add(group, sparkles, shadow);
  group.rotation.set(0.12, -0.5, 0.06);

  // Pointer parallax (desktop) — eased toward target each frame.
  const target = { x: 0, y: 0 };
  const onPointer = (e) => {
    const r = container.getBoundingClientRect();
    target.x = ((e.clientX - r.left) / r.width - 0.5) * 0.6;
    target.y = ((e.clientY - r.top) / r.height - 0.5) * 0.35;
  };
  window.addEventListener("pointermove", onPointer, { passive: true });

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
  }
  const ro = new ResizeObserver(() => { resize(); if (noMotion) renderOnce(); });
  ro.observe(container);
  resize();

  const timer = new THREE.Timer();
  timer.connect(document);
  let elapsed = 0;
  function frame() {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    elapsed += dt;
    group.rotation.y += dt * 0.35;
    group.rotation.x += (0.12 + target.y - group.rotation.x) * 0.04;
    group.position.y = Math.sin(elapsed * 0.9) * 0.12;
    group.position.x += (target.x * 0.6 - group.position.x) * 0.04;
    ring.rotation.z += dt * 0.25;
    ring2.rotation.z -= dt * 0.18;
    sparkles.rotation.y += dt * 0.05;
    shadow.scale.setScalar(1 - group.position.y * 0.6);
    renderer.render(scene, camera);
  }
  function renderOnce() { renderer.render(scene, camera); }

  let running = false;
  const start = () => { if (!running && !noMotion) { running = true; renderer.setAnimationLoop(frame); } };
  const stop = () => { running = false; renderer.setAnimationLoop(null); };
  const io = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) { noMotion ? renderOnce() : start(); } else stop();
  });
  io.observe(container);
  renderOnce();
  container.classList.add("is-3d");

  return function dispose() {
    stop(); io.disconnect(); ro.disconnect(); timer.dispose();
    window.removeEventListener("pointermove", onPointer);
    scene.traverse((o) => { o.geometry?.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
    envRT.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
  };
}
