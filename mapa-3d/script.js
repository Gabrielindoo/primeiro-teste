import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// ─── Config ─────────────────────────────────────────────────────────────────

const CONFIG = {
  bgColor: 0xeef2f7,
  parallaxLerp: 0.06,
  floatAmplitude: 0.25,
  floatSpeed: 0.4,
  maxTilt: 5,
  hoverScale: 1.06,
  hoverLerp: 0.12,
  colorLerp: 0.12,
};

const ICONS = {
  lock: '🔒',
  laptop: '💻',
  chart: '📊',
  door: '🚪',
};

// ─── Estado ─────────────────────────────────────────────────────────────────

const container = document.getElementById('canvas-container');
const tooltipEl = document.getElementById('tooltip');
const mouse = { x: 0, y: 0, targetX: 0, targetY: 0, px: 0, py: 0 };
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const interactiveBuildings = [];
let hoveredBuilding = null;

// ─── Cena ───────────────────────────────────────────────────────────────────

const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.bgColor);

const mapGroup = new THREE.Group();
scene.add(mapGroup);

// ─── Câmera isométrica ──────────────────────────────────────────────────────

const camera = new THREE.PerspectiveCamera(28, window.innerWidth / window.innerHeight, 0.1, 300);

const BASE_RADIUS = 58;
const BASE_AZIMUTH = Math.PI / 4;
const BASE_ELEVATION = THREE.MathUtils.degToRad(35);
const lookAtTarget = new THREE.Vector3(0, 2, 2);

function sphericalToOffset(azimuth, elevation, radius) {
  return new THREE.Vector3(
    radius * Math.cos(elevation) * Math.sin(azimuth),
    radius * Math.sin(elevation),
    radius * Math.cos(elevation) * Math.cos(azimuth)
  );
}

// ─── Renderers ──────────────────────────────────────────────────────────────

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.inset = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
container.appendChild(labelRenderer.domElement);

// ─── OrbitControls (zoom/rotação desabilitados) ─────────────────────────────

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(lookAtTarget);
controls.enableZoom = false;
controls.enableRotate = false;
controls.enablePan = false;

// ─── Iluminação ─────────────────────────────────────────────────────────────

scene.add(new THREE.AmbientLight(0xffffff, 0.72));

const sun = new THREE.DirectionalLight(0xffffff, 0.88);
sun.position.set(20, 32, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 90;
sun.shadow.camera.left = -35;
sun.shadow.camera.right = 35;
sun.shadow.camera.top = 35;
sun.shadow.camera.bottom = -35;
sun.shadow.bias = -0.001;
scene.add(sun);

const fill = new THREE.DirectionalLight(0xe8f0ff, 0.28);
fill.position.set(-16, 12, -10);
scene.add(fill);

// ─── Chão ───────────────────────────────────────────────────────────────────

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 90),
  new THREE.MeshStandardMaterial({ color: 0xeef2f7, roughness: 1, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
mapGroup.add(ground);

const platform = new THREE.Mesh(
  new THREE.BoxGeometry(22, 0.08, 26),
  new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.75,
    metalness: 0,
    transparent: true,
    opacity: 0.55,
  })
);
platform.position.set(0, 0.04, 1);
platform.receiveShadow = true;
mapGroup.add(platform);

// ─── Helpers ────────────────────────────────────────────────────────────────

function darkenColor(hex, factor = 0.78) {
  const c = new THREE.Color(hex);
  c.r *= factor;
  c.g *= factor;
  c.b *= factor;
  return c;
}

function createBuildingLabel(title, subtitle, iconKey) {
  const el = document.createElement('div');
  el.className = 'building-label';

  const iconEl = document.createElement('span');
  iconEl.className = 'building-label__icon';
  iconEl.textContent = ICONS[iconKey] || '🏢';
  el.appendChild(iconEl);

  const titleEl = document.createElement('span');
  titleEl.className = 'building-label__title';
  titleEl.textContent = title;
  el.appendChild(titleEl);

  if (subtitle) {
    const subEl = document.createElement('span');
    subEl.className = 'building-label__subtitle';
    subEl.textContent = subtitle;
    el.appendChild(subEl);
  }

  const label = new CSS2DObject(el);
  return label;
}

function createMapMarker(text, variant) {
  const el = document.createElement('div');
  el.className = `map-marker map-marker--${variant}`;
  const span = document.createElement('span');
  span.className = 'map-marker__text';
  span.textContent = text;
  el.appendChild(span);
  return new CSS2DObject(el);
}

function createFloorLabel(text) {
  const el = document.createElement('div');
  el.className = 'floor-label';
  el.textContent = text;
  return new CSS2DObject(el);
}

function addOutlinedBox(group, w, h, d, y, color, edgeColor, opts = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.52,
    metalness: 0.06,
    transparent: opts.transparent || false,
    opacity: opts.opacity ?? 1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y + h / 2;
  mesh.castShadow = !opts.transparent;
  mesh.receiveShadow = true;
  group.add(mesh);

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo),
    new THREE.LineBasicMaterial({ color: edgeColor, transparent: true, opacity: 0.7 })
  );
  edges.position.y = y + h / 2;
  group.add(edges);

  return { mesh, material: mat, edges };
}

function addSideFloors(group, labels, totalHeight, baseY, sideX, depth, lineColor = 0xffffff) {
  const step = totalHeight / labels.length;
  labels.forEach((text, i) => {
    const y = baseY + step * i + step * 0.5;
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(sideX, y, depth * 0.1),
        new THREE.Vector3(sideX + 0.5, y, depth * 0.1),
      ]),
      new THREE.LineBasicMaterial({ color: lineColor, transparent: true, opacity: 0.55 })
    );
    group.add(line);

    const lbl = createFloorLabel(text);
    lbl.position.set(sideX + 0.75, y, depth * 0.1);
    group.add(lbl);
  });
}

function registerBuilding(group, meshes, meta) {
  const entry = {
    group,
    meshes: Array.isArray(meshes) ? meshes : [meshes],
    meta,
    currentScale: 1,
    targetScale: 1,
  };
  entry.meshes.forEach((m) => {
    m.userData.building = entry;
    m.userData.baseColor = m.material.color.clone();
    m.userData.hoverColor = darkenColor(m.userData.baseColor.getHex());
  });
  interactiveBuildings.push(entry);
  mapGroup.add(group);
  return entry;
}

// ─── Blocos ─────────────────────────────────────────────────────────────────

function buildRecepcao() {
  const group = new THREE.Group();
  group.position.set(1.5, 0, 8);

  const w = 11;
  const h = 1.6;
  const d = 4.8;
  const { mesh } = addOutlinedBox(group, w, h, d, 0, 0xe8b020, 0x9a7209);

  // Marquise laranja na frente
  const awningGroup = new THREE.Group();
  awningGroup.position.set(-2, 0, d / 2 + 0.55);
  addOutlinedBox(awningGroup, 3.5, 0.35, 1.2, 0, 0xf97316, 0xc2410c);
  group.add(awningGroup);

  const label = createBuildingLabel('Recepção', '→ Mirely / Lascani', 'lock');
  label.position.set(0, h + 0.15, 0);
  group.add(label);

  registerBuilding(group, mesh, { id: 'recepcao', name: 'Recepção' });
}

function buildEscada() {
  const group = new THREE.Group();
  group.position.set(8.5, 0, 8);

  const w = 3.5;
  const h = 2.4;
  const d = 3.5;
  const { mesh } = addOutlinedBox(group, w, h, d, 0, 0x9b59b6, 0x6c3483, {
    transparent: true,
    opacity: 0.82,
  });

  // Degraus internos
  for (let i = 0; i < 5; i++) {
    const step = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-w * 0.35, 0.3 + i * 0.38, -d * 0.1 + i * 0.08),
        new THREE.Vector3(w * 0.35, 0.3 + i * 0.38, -d * 0.1 + i * 0.08),
      ]),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3 })
    );
    group.add(step);
  }

  const label = createBuildingLabel('Escada', '', 'chart');
  label.position.set(0, h + 0.15, 0);
  group.add(label);

  registerBuilding(group, mesh, { id: 'escada', name: 'Escada' });
}

function buildCasa1() {
  const group = new THREE.Group();
  group.position.set(0, 0, 4.5);

  const w = 13;
  const h = 2.2;
  const d = 5.5;
  const { mesh } = addOutlinedBox(group, w, h, d, 0, 0x2db5a9, 0x1a7a72);

  addSideFloors(group, ['1º', '2º'], h, 0, w / 2 + 0.05, d);

  const label = createBuildingLabel('Casa 1 Mirelly', '2º → Casa', 'laptop');
  label.position.set(0, h + 0.15, 0);
  group.add(label);

  registerBuilding(group, mesh, { id: 'casa1', name: 'Casa 1 Mirelly' });
}

function buildCasa8() {
  const group = new THREE.Group();
  group.position.set(0, 0, -0.5);

  const w = 11;
  const h = 5;
  const d = 5.2;
  const { mesh } = addOutlinedBox(group, w, h, d, 0, 0xe85454, 0xb91c1c);

  addSideFloors(group, ['1º', '2º', '3º'], h, 0, w / 2 + 0.05, d);

  const label = createBuildingLabel('Casa 8', '3 andares', 'laptop');
  label.position.set(0, h + 0.15, 0);
  group.add(label);

  registerBuilding(group, mesh, { id: 'casa8', name: 'Casa 8' });
}

function buildAnexo() {
  const group = new THREE.Group();
  group.position.set(0, 0, -6.5);

  const w = 11;
  const d = 5.2;
  const basementH = 2.4;
  const upperH = 5.2;

  const basement = addOutlinedBox(group, w, basementH, d, 0, 0x1e3a5f, 0x0f1f33);
  addSideFloors(group, ['S2', 'S1'], basementH, 0, w / 2 + 0.05, d, 0x94a3b8);

  const upper = addOutlinedBox(group, w, upperH, d, basementH, 0x5b9bd5, 0x2563a8);
  addSideFloors(group, ['1º', '2º', '3º'], upperH, basementH, w / 2 + 0.05, d);

  const totalH = basementH + upperH;
  const label = createBuildingLabel('Edifício Anexo', '2S+3A', 'laptop');
  label.position.set(0, totalH + 0.15, 0);
  group.add(label);

  registerBuilding(group, [basement.mesh, upper.mesh], {
    id: 'anexo',
    name: 'Edifício Anexo',
  });
}

function buildEntrada() {
  const group = new THREE.Group();
  group.position.set(-7, 0, 12);

  const { mesh } = addOutlinedBox(group, 2, 0.45, 1.5, 0, 0x22c55e, 0x15803d);

  const label = createBuildingLabel('Porta de Entrada', '', 'door');
  label.position.set(0, 1.2, 0);
  group.add(label);

  mapGroup.add(group);
}

function buildArrows() {
  // Fluxo principal
  const fluxoPoints = [
    new THREE.Vector3(-7, 0.15, 11.5),
    new THREE.Vector3(-4, 0.15, 10),
    new THREE.Vector3(-1, 0.15, 9),
    new THREE.Vector3(1.5, 0.15, 8.2),
  ];
  const fluxoCurve = new THREE.CatmullRomCurve3(fluxoPoints);
  const fluxoTube = new THREE.Mesh(
    new THREE.TubeGeometry(fluxoCurve, 40, 0.07, 6, false),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
  );
  mapGroup.add(fluxoTube);

  // Ponta da seta fluxo
  const arrowHead = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.45, 8),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
  );
  arrowHead.position.set(2.2, 0.15, 7.8);
  arrowHead.rotation.z = -Math.PI / 2;
  arrowHead.rotation.y = -0.3;
  mapGroup.add(arrowHead);

  const fluxoLabel = createMapMarker('Fluxo principal', 'fluxo');
  fluxoLabel.position.set(-3.5, 0.9, 10.2);
  mapGroup.add(fluxoLabel);

  // Você está aqui
  const aquiGroup = new THREE.Group();
  aquiGroup.position.set(-9, 0, 13.5);

  const aquiArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
  );
  aquiArrow.position.set(0.6, 0.3, -0.8);
  aquiArrow.rotation.x = Math.PI / 2;
  aquiArrow.rotation.z = -Math.PI / 4;
  aquiGroup.add(aquiArrow);

  const aquiLabel = createMapMarker('Você está aqui', 'aqui');
  aquiLabel.position.set(0, 0.8, 0);
  aquiGroup.add(aquiLabel);

  mapGroup.add(aquiGroup);
}

// ─── Montagem ───────────────────────────────────────────────────────────────

buildAnexo();
buildCasa8();
buildCasa1();
buildRecepcao();
buildEscada();
buildEntrada();
buildArrows();

// Posição inicial da câmera
camera.position.copy(lookAtTarget).add(sphericalToOffset(BASE_AZIMUTH, BASE_ELEVATION, BASE_RADIUS));
camera.lookAt(lookAtTarget);

// ─── Interação ──────────────────────────────────────────────────────────────

window.addEventListener('mousemove', (e) => {
  mouse.targetX = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.targetY = (e.clientY / window.innerHeight) * 2 - 1;
  mouse.px = e.clientX;
  mouse.py = e.clientY;

  pointer.x = mouse.targetX;
  pointer.y = -mouse.targetY;
});

window.addEventListener('mouseleave', () => {
  mouse.targetX = 0;
  mouse.targetY = 0;
  hoveredBuilding = null;
  tooltipEl.classList.remove('visible');
});

function updateHover() {
  raycaster.setFromCamera(pointer, camera);
  const meshes = interactiveBuildings.flatMap((b) => b.meshes);
  const hits = raycaster.intersectObjects(meshes, false);

  const hit = hits.length > 0 ? hits[0].object.userData.building : null;

  if (hit !== hoveredBuilding) {
    if (hoveredBuilding) hoveredBuilding.targetScale = 1;
    hoveredBuilding = hit;
    if (hoveredBuilding) {
      hoveredBuilding.targetScale = CONFIG.hoverScale;
      tooltipEl.textContent = hoveredBuilding.meta.name;
      tooltipEl.classList.add('visible');
      container.style.cursor = 'pointer';
    } else {
      tooltipEl.classList.remove('visible');
      container.style.cursor = 'default';
    }
  }

  if (hoveredBuilding) {
    tooltipEl.style.left = `${mouse.px}px`;
    tooltipEl.style.top = `${mouse.py}px`;
  }
}

function updateBuildingAnimations() {
  interactiveBuildings.forEach((building) => {
    building.currentScale += (building.targetScale - building.currentScale) * CONFIG.hoverLerp;
    building.group.scale.setScalar(building.currentScale);

    const isHovered = building === hoveredBuilding;
    building.meshes.forEach((mesh) => {
      const target = isHovered ? mesh.userData.hoverColor : mesh.userData.baseColor;
      mesh.material.color.lerp(target, CONFIG.colorLerp);
    });
  });
}

// ─── Resize ─────────────────────────────────────────────────────────────────

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
});

// ─── Animação ───────────────────────────────────────────────────────────────

function updateCamera() {
  mouse.x += (mouse.targetX - mouse.x) * CONFIG.parallaxLerp;
  mouse.y += (mouse.targetY - mouse.y) * CONFIG.parallaxLerp;

  const tiltX = THREE.MathUtils.clamp(mouse.y * CONFIG.maxTilt, -CONFIG.maxTilt, CONFIG.maxTilt);
  const tiltY = THREE.MathUtils.clamp(mouse.x * CONFIG.maxTilt, -CONFIG.maxTilt, CONFIG.maxTilt);

  const azimuth = BASE_AZIMUTH + THREE.MathUtils.degToRad(tiltY);
  const elevation = BASE_ELEVATION + THREE.MathUtils.degToRad(tiltX * 0.5);

  const floatY = Math.sin(clock.elapsedTime * CONFIG.floatSpeed) * CONFIG.floatAmplitude;
  const floatX = Math.cos(clock.elapsedTime * CONFIG.floatSpeed * 0.7) * CONFIG.floatAmplitude * 0.3;

  const offset = sphericalToOffset(azimuth, elevation, BASE_RADIUS);
  offset.x += floatX;
  offset.y += floatY;

  camera.position.copy(lookAtTarget).add(offset);
  camera.lookAt(lookAtTarget);

  mapGroup.rotation.y = THREE.MathUtils.degToRad(mouse.x * 0.8);
  mapGroup.rotation.x = THREE.MathUtils.degToRad(mouse.y * 0.25);
}

function animate() {
  requestAnimationFrame(animate);
  updateHover();
  updateBuildingAnimations();
  updateCamera();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

animate();
