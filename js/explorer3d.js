/* ==========================================================================
   SAVANE Residences · 3D building explorer (+ 360° panorama viewer)
   --------------------------------------------------------------------------
   ES module. Loads Three.js r160 from the import map in index.html and talks
   to js/main.js through window.SAVANE_BRIDGE.

   Model conventions (data/3d_unit_mapping_schema.json):
   - Floors are found by object name: Floor_01_*, Floor_02_* …
   - Apartments would be Unit_{unit_number}. The starter model has no unit
     objects, so apartments are drawn as conceptual volumes from
     SAVANE_DATA.CONCEPT_LAYOUT. When a model with Unit_* objects is
     supplied, those objects are used instead (see unitObjects below).
   ========================================================================== */

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const bridge = window.SAVANE_BRIDGE;
const DATA = window.SAVANE_DATA;
const CONFIG = window.SAVANE_CONFIG || {};
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (bridge) {
  initExplorer();
  initTour();
}

/* ------------------------------------------------------------------------
   Building explorer
   ------------------------------------------------------------------------ */
function initExplorer() {
  const host = document.querySelector("[data-viewer-canvas]");
  if (!host) return;

  if (!webglAvailable()) {
    bridge.viewerStatus("error", "webgl");
    return;
  }

  const COLORS = {
    stone: 0xe4dccd, travertine: 0xd6c8b0, slab: 0xefe9de, bronze: 0x7a6748,
    glass: 0xa9bab3, glassWarm: 0xe9cf9f, green: 0x5f7a5d, trunk: 0x6b5a45,
    planter: 0xc9b9a3, path: 0xb5a18a,
    highlight: 0xcbbba6, hover: 0xf3f0e8,
    available: 0xcbbba6, reserved: 0x8c7457, on_request: 0xf3f0e8, sold: 0x6b6b6b
  };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const useShadows = window.innerWidth > 900;
  renderer.shadowMap.enabled = useShadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 600);

  scene.add(new THREE.HemisphereLight(0xf6efe2, 0x1f2d26, 1.25));
  const sun = new THREE.DirectionalLight(0xffe8c8, 2.4);
  sun.position.set(-26, 46, 30);
  sun.castShadow = useShadows;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe7e2, 0.55);
  fill.position.set(30, 18, -24);
  scene.add(fill);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !reducedMotion;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.rotateSpeed = 0.6;
  controls.zoomSpeed = 0.8;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI / 2 - 0.06;

  const floors = new Map();     // floor number → { meshes, box }
  const overlays = new THREE.Group();
  scene.add(overlays);
  let unitObjects = new Map();  // unit id → mesh (real Unit_* objects or conceptual volumes)
  let selectedFloorBox = null;
  let hoverFloorBox = null;
  let building = null;
  let home = null;              // initial camera framing
  let tween = null;
  let state = bridge.getState();
  let visible = true;

  const labelLayer = document.querySelector("[data-viewer-labels]");

  /* ---- Load ------------------------------------------------------------ */
  bridge.viewerStatus("loading", 0);
  const loader = new GLTFLoader();
  loader.load(
    DATA.MODEL.url,
    (gltf) => {
      try {
        setupModel(gltf.scene);
        bridge.viewerStatus("ready");
        bridge.register3D({ update, resetView, refreshText });
        update(bridge.getState(), true);
        resize();
        startLoop();
      } catch (err) {
        console.error(err);
        bridge.viewerStatus("error", "model");
      }
    },
    (event) => {
      if (event.total) bridge.viewerStatus("loading", Math.round((event.loaded / event.total) * 100));
    },
    (err) => {
      console.error("SAVANE model failed to load", err);
      bridge.viewerStatus("error", location.protocol === "file:" ? "file" : "model");
    }
  );

  function setupModel(root) {
    // The starter model is exported Z-up. Find "up" from how the floors stack and
    // stand it upright for Three.js (Y-up) when the floors stack along Z.
    if (stackAxis(root) === "z") root.rotation.x = -Math.PI / 2;
    root.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(root);
    const center = box.getCenter(new THREE.Vector3());
    root.position.set(-center.x, -box.min.y, -center.z);
    root.updateMatrixWorld(true);

    root.traverse((obj) => {
      if (!obj.isMesh) return;
      // The starter GLB ships without normals; lit materials need them. Flat normals suit the box geometry.
      if (!obj.geometry.attributes.normal) {
        if (obj.geometry.index) obj.geometry = obj.geometry.toNonIndexed();
        obj.geometry.computeVertexNormals();
      }
      obj.material = materialFor(obj.name);
      obj.castShadow = useShadows && !/Glazing|Glass/.test(obj.name);
      obj.receiveShadow = useShadows;
      const m = obj.name.match(/^Floor_(\d{2})_/);
      if (m) {
        const f = Number(m[1]);
        if (!floors.has(f)) floors.set(f, { meshes: [], box: new THREE.Box3() });
        floors.get(f).meshes.push(obj);
      }
      const u = obj.name.match(/^Unit_(.+)$/);
      if (u) unitObjects.set(u[1], obj);
    });

    // Floor volumes from the main floor parts (balconies protrude, so they are left out).
    floors.forEach((entry) => {
      entry.meshes.forEach((mesh) => {
        if (!/Balcony/.test(mesh.name)) entry.box.expandByObject(mesh);
      });
    });

    scene.add(root);
    building = root;

    // Ground
    const bbox = new THREE.Box3().setFromObject(root);
    const bsize = bbox.getSize(new THREE.Vector3());
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(Math.max(bsize.x, bsize.z) * 1.6, 64),
      useShadows ? new THREE.ShadowMaterial({ opacity: 0.28 }) : new THREE.MeshBasicMaterial({ color: 0x2d4137, transparent: true, opacity: 0.5 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0.01;
    ground.receiveShadow = true;
    scene.add(ground);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(bsize.x, bsize.z) * 1.05, Math.max(bsize.x, bsize.z) * 1.06, 96),
      new THREE.MeshBasicMaterial({ color: 0xcbbba6, transparent: true, opacity: 0.35 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    scene.add(ring);

    const s = Math.max(bsize.x, bsize.z) * 1.3;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 160 });
    sun.shadow.camera.updateProjectionMatrix();

    // Framing
    const height = bsize.y;
    const radius = Math.max(height, bsize.x) * 2.7;
    home = {
      target: new THREE.Vector3(0, height * 0.42, 0),
      position: new THREE.Vector3(radius * 0.55, height * 1.15, radius * 0.72)
    };
    camera.position.copy(home.position);
    controls.target.copy(home.target);
    controls.minDistance = radius * 0.35;
    controls.maxDistance = radius * 1.5;
    controls.update();

    // Conceptual unit volumes (only when the model has no Unit_* objects)
    if (!unitObjects.size) buildConceptUnits();

    // Floor highlight frames
    selectedFloorBox = makeFloorFrame(COLORS.highlight, 0.22, 0.95);
    hoverFloorBox = makeFloorFrame(COLORS.hover, 0.08, 0.45);
    overlays.add(selectedFloorBox, hoverFloorBox);
  }

  function stackAxis(root) {
    root.updateMatrixWorld(true);
    const byFloor = new Map();
    root.traverse((obj) => {
      const m = obj.isMesh && obj.name.match(/^Floor_(\d{2})_/);
      if (!m) return;
      const f = Number(m[1]);
      if (!byFloor.has(f)) byFloor.set(f, new THREE.Box3());
      byFloor.get(f).expandByObject(obj);
    });
    const keys = [...byFloor.keys()].sort((a, b) => a - b);
    if (keys.length < 2) {
      const s = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
      return s.z > s.y ? "z" : "y";
    }
    const lo = byFloor.get(keys[0]).getCenter(new THREE.Vector3());
    const hi = byFloor.get(keys[keys.length - 1]).getCenter(new THREE.Vector3());
    return Math.abs(hi.z - lo.z) > Math.abs(hi.y - lo.y) ? "z" : "y";
  }

  function materialFor(name) {
    const std = (color, opts) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0 }, opts || {}));
    if (/Tree_\d+_Crown/.test(name)) return std(COLORS.green, { roughness: 1 });
    if (/Trunk/.test(name)) return std(COLORS.trunk);
    if (/Podium_Glass/.test(name)) return std(COLORS.glassWarm, { roughness: 0.2, metalness: 0.1, emissive: 0xd9a95e, emissiveIntensity: 0.35, transparent: true, opacity: 0.8 });
    if (/Glazing|Glass/.test(name)) return std(COLORS.glass, { roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.55 });
    if (/Mullion|Rail|Pergola|Canopy|Mechanical/.test(name)) return std(COLORS.bronze, { roughness: 0.45, metalness: 0.55 });
    if (/Facade/.test(name)) return std(COLORS.travertine, { roughness: 0.82 });
    if (/Slab|Crown|Terrace/.test(name)) return std(COLORS.slab, { roughness: 0.9 });
    if (/Planter/.test(name)) return std(COLORS.planter);
    if (/Entry_Path/.test(name)) return std(COLORS.path, { roughness: 1 });
    if (/Podium/.test(name)) return std(COLORS.stone);
    return std(COLORS.stone);
  }

  function makeFloorFrame(color, fillOpacity, lineOpacity) {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const fillMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: fillOpacity, depthWrite: false }));
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color, transparent: true, opacity: lineOpacity }));
    fillMesh.renderOrder = 2;
    lines.renderOrder = 3;
    group.add(fillMesh, lines);
    group.visible = false;
    return group;
  }

  function placeFrame(frame, floor) {
    const entry = floors.get(floor);
    if (!entry) { frame.visible = false; return; }
    const size = entry.box.getSize(new THREE.Vector3());
    const center = entry.box.getCenter(new THREE.Vector3());
    frame.scale.set(size.x + 0.6, size.y + 0.15, size.z + 0.6);
    frame.position.copy(center);
    frame.visible = true;
  }

  function buildConceptUnits() {
    const L = DATA.CONCEPT_LAYOUT;
    const [fx0, fy0, fx1, fy1] = L.footprint;
    DATA.UNITS.forEach((u) => {
      const entry = floors.get(u.floor);
      const slot = L.units[u.layoutSide];
      if (!entry || !slot) return;
      const box = entry.box;
      const size = box.getSize(new THREE.Vector3());
      const xs = slot.shape.map((p) => p[0]);
      const ys = slot.shape.map((p) => p[1]);
      const nx0 = (Math.min(...xs) - fx0) / (fx1 - fx0), nx1 = (Math.max(...xs) - fx0) / (fx1 - fx0);
      const nz0 = (Math.min(...ys) - fy0) / (fy1 - fy0), nz1 = (Math.max(...ys) - fy0) / (fy1 - fy0);
      const inset = 0.25;
      const w = (nx1 - nx0) * size.x - inset * 2;
      const d = (nz1 - nz0) * size.z - inset * 2;
      const h = size.y * 0.72;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshBasicMaterial({ color: COLORS[u.availability] || COLORS.on_request, transparent: true, opacity: 0.4, depthTest: false, depthWrite: false })
      );
      mesh.position.set(
        box.min.x + ((nx0 + nx1) / 2) * size.x,
        box.min.y + size.y * 0.45,
        box.min.z + ((nz0 + nz1) / 2) * size.z
      );
      mesh.renderOrder = 4;
      mesh.userData.unitId = u.id;
      mesh.visible = false;
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: 0xf3f0e8, transparent: true, opacity: 0.55, depthTest: false }));
      edges.renderOrder = 5;
      mesh.add(edges);
      overlays.add(mesh);
      unitObjects.set(u.id, mesh);
    });
  }

  /* ---- State from the page --------------------------------------------- */
  function update(next, instant) {
    const floorChanged = !state || next.floor !== state.floor;
    state = Object.assign({}, next);
    placeFrame(selectedFloorBox, state.floor);
    unitObjects.forEach((mesh, id) => {
      const unit = DATA.UNITS.find((u) => u.id === id);
      if (!unit) return;
      const onFloor = unit.floor === state.floor;
      const typeMatch = state.type === "all" || String(unit.bedrooms) === String(state.type);
      if (mesh.userData.unitId) {
        mesh.visible = onFloor;
        const selected = state.unit === id;
        mesh.material.opacity = !typeMatch ? 0.08 : selected ? 0.85 : 0.38;
        mesh.material.color.setHex(selected ? 0xf3f0e8 : (COLORS[unit.availability] || COLORS.on_request));
        mesh.children[0].material.opacity = selected ? 1 : typeMatch ? 0.5 : 0.12;
      }
    });
    if (floorChanged && home) focusFloor(state.floor, instant);
    renderLabels();
  }

  function focusFloor(floor, instant) {
    const entry = floors.get(floor);
    if (!entry) return;
    const center = entry.box.getCenter(new THREE.Vector3());
    const offset = camera.position.clone().sub(controls.target);
    const distance = Math.min(Math.max(offset.length() * 0.92, controls.minDistance * 1.6), home.position.distanceTo(home.target) * 0.95);
    offset.setLength(distance);
    const targetTo = new THREE.Vector3(0, center.y, 0);
    animateTo(targetTo, targetTo.clone().add(offset), instant);
  }

  function resetView() {
    if (!home) return;
    animateTo(home.target.clone(), home.position.clone(), false);
  }

  function animateTo(target, position, instant) {
    if (instant || reducedMotion) {
      controls.target.copy(target);
      camera.position.copy(position);
      controls.update();
      tween = null;
      return;
    }
    tween = {
      t: 0,
      fromT: controls.target.clone(), toT: target,
      fromP: camera.position.clone(), toP: position
    };
  }

  function refreshText() { renderLabels(); }

  /* ---- Labels for the apartments on the selected floor ------------------ */
  function renderLabels() {
    if (!labelLayer) return;
    const units = DATA.UNITS.filter((u) => u.floor === state.floor);
    labelLayer.innerHTML = units.map((u) =>
      `<button type="button" class="viewer-label is-${u.availability}${state.unit === u.id ? " is-selected" : ""}" data-viewer-unit="${u.id}" tabindex="-1">${u.apartmentNumber}</button>`
    ).join("");
    labelLayer.querySelectorAll("[data-viewer-unit]").forEach((el) => {
      el.addEventListener("click", () => bridge.selectUnit(el.getAttribute("data-viewer-unit")));
    });
    positionLabels();
  }

  const tmp = new THREE.Vector3();
  function positionLabels() {
    if (!labelLayer) return;
    const rect = host.getBoundingClientRect();
    labelLayer.querySelectorAll("[data-viewer-unit]").forEach((el) => {
      const mesh = unitObjects.get(el.getAttribute("data-viewer-unit"));
      if (!mesh) { el.hidden = true; return; }
      mesh.getWorldPosition(tmp);
      tmp.y += 0.4;
      tmp.project(camera);
      const visibleOnScreen = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
      el.hidden = !visibleOnScreen;
      el.style.transform = `translate(${((tmp.x + 1) / 2) * rect.width}px, ${((1 - tmp.y) / 2) * rect.height}px) translate(-50%, -50%)`;
    });
  }

  /* ---- Picking ---------------------------------------------------------- */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let down = null;

  function pick(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const unitHits = raycaster.intersectObjects([...unitObjects.values()].filter((m) => m.visible), false);
    if (unitHits.length) return { unit: unitHits[0].object.userData.unitId || nameToUnit(unitHits[0].object.name) };
    if (!building) return null;
    const hits = raycaster.intersectObject(building, true);
    for (const h of hits) {
      const m = h.object.name.match(/^Floor_(\d{2})_/);
      if (m) return { floor: Number(m[1]) };
    }
    return null;
  }
  const nameToUnit = (name) => (name.match(/^Unit_(.+)$/) || [])[1];

  renderer.domElement.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down = null; return; }
    down = null;
    const hit = pick(e.clientX, e.clientY);
    if (!hit) return;
    if (hit.unit) bridge.selectUnit(hit.unit);
    else if (hit.floor) bridge.selectFloor(hit.floor);
  });
  renderer.domElement.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || e.buttons) return;
    const hit = pick(e.clientX, e.clientY);
    renderer.domElement.style.cursor = hit ? "pointer" : "grab";
    if (hit && hit.floor && hit.floor !== state.floor) placeFrame(hoverFloorBox, hit.floor);
    else hoverFloorBox.visible = false;
  });
  renderer.domElement.addEventListener("pointerleave", () => { hoverFloorBox.visible = false; });

  /* ---- Loop: render only while the explorer is on screen ---------------- */
  let running = false;
  function startLoop() {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }
  function frame() {
    if (!visible || document.hidden) { running = false; return; }
    if (tween) {
      tween.t = Math.min(1, tween.t + 0.045);
      const k = 1 - Math.pow(1 - tween.t, 3);
      controls.target.lerpVectors(tween.fromT, tween.toT, k);
      camera.position.lerpVectors(tween.fromP, tween.toP, k);
      if (tween.t >= 1) tween = null;
    }
    controls.update();
    renderer.render(scene, camera);
    positionLabels();
    requestAnimationFrame(frame);
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible && home) startLoop();
  }, { rootMargin: "120px" }).observe(host);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && visible && home) startLoop(); });
}

/* ------------------------------------------------------------------------
   360° panorama viewer: only runs when CONFIG.TOUR_360.src is set
   ------------------------------------------------------------------------ */
function initTour() {
  const cfg = CONFIG.TOUR_360 || {};
  const host = document.querySelector("[data-tour-canvas]");
  if (!host || !cfg.src || cfg.type !== "panorama") return;
  if (!webglAvailable()) { bridge.tourStatus("error"); return; }

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 100);
  camera.position.set(0, 0, 0.1);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.rotateSpeed = -0.35;
  controls.enableDamping = !reducedMotion;

  bridge.tourStatus("loading");
  new THREE.TextureLoader().load(cfg.src, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(50, 64, 40), new THREE.MeshBasicMaterial({ map: texture }));
    sphere.geometry.scale(-1, 1, 1);
    scene.add(sphere);
    bridge.tourStatus("ready");
    const loop = () => { controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop); };
    loop();
  }, undefined, () => bridge.tourStatus("error"));

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(host);
  resize();
}

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch (e) {
    return false;
  }
}
