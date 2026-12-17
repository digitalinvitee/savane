/* SAVANE: შენობის 3D მოდელი. იგივე ფასადია, რაც ფოტოზე, ნამდვილი სიღრმით.
   წინა სიბრტყეები ფოტოს იყენებს (assets/img/tower-on, tower-off), აივნები, ბოძები და სახურავი კი გეომეტრიაა.
   გვერდს window.SAVANE_BRIDGE-ით ელაპარაკება (იხ. js/app.js). */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const bridge = window.SAVANE_BRIDGE;
const host = document.querySelector("[data-viewer-canvas]");
const labels = document.querySelector("[data-viewer-labels]");
const units = window.SAVANE_DATA.UNITS;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ფოტოს პიქსელები მეტრებად: ერთი სართული 108 პიქსელია, ანუ 3.3 მეტრი */
const PW = 1536, PH = 1132, K = 3.3 / 108, MID = 768, GROUND = 1118;
const X = (px) => (px - MID) * K, Y = (py) => (GROUND - py) * K;
const HALF_W = 585 * K, HALF_D = 240.5 * K, DEPTH = 1.1, LIP = 0.1;
const ROWS = [[970, 1118], [862, 970], [754, 862], [647, 754], [539, 647], [431, 539], [322, 431], [213, 322], [99, 213]];
const PIER = "pier", BAY = "bay";
const LONG = [[PIER, 183, 221], [BAY, 221, 352, 0], [PIER, 352, 411], [BAY, 411, 667, 1], [PIER, 667, 727], [BAY, 727, 1041, 2], [PIER, 1041, 1100], [BAY, 1100, 1315, 3], [PIER, 1315, 1353]];
const SHORT = [[PIER, 1315, 1353], [BAY, 1100, 1315], [PIER, 1041, 1100], [BAY, 221, 352], [PIER, 183, 221]];

const TRAV = [360, 404];           // სუფთა ტრავერტინი ფოტოზე
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

start().catch((e) => { console.error(e); bridge.viewerStatus("error"); });

async function start() {
  bridge.viewerStatus("loading");
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.domElement.setAttribute("aria-hidden", "true");

  const load = (f) => new THREE.TextureLoader().loadAsync(bridge.img + f);
  const [on, off, dusk] = await Promise.all([load("tower-on-1536.webp"), load("tower-off-1536.webp"), load(innerWidth * devicePixelRatio > 1100 ? "dusk-4096.webp" : "dusk-2048.webp")]);
  [on, off].forEach((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); });
  dusk.colorSpace = THREE.SRGBColorSpace; dusk.wrapS = THREE.RepeatWrapping; dusk.generateMipmaps = false; dusk.minFilter = THREE.LinearFilter;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 900);

  /* ---- შენობა ---- */
  const stone = buffer(), glass = buffer(), solid = buffer();
  const faces = [];                // ბინის ღიობები ყველა მხარეს: მონიშვნისა და წარწერისთვის

  const sides = [
    { segs: LONG, u0: -585, at: (u, y, d) => [u * K, y, HALF_D - d], n: [0, 0, 1], shade: 1 },
    { segs: LONG, u0: -585, at: (u, y, d) => [u * K, y, d - HALF_D], n: [0, 0, -1], shade: 0.86 },
    { segs: SHORT, u0: -240.5, at: (u, y, d) => [HALF_W - d, y, -u * K], n: [1, 0, 0], shade: 0.8, unit: 3 },
    { segs: SHORT, u0: -240.5, at: (u, y, d) => [d - HALF_W, y, u * K], n: [-1, 0, 0], shade: 0.8, unit: 0 }
  ];
  sides.forEach((side, si) => {
    let u = side.u0;
    side.segs.forEach((seg) => {
      const [kind, p0, p1] = seg, w = p1 - p0, a = u, b = u + w, long = si < 2;
      u = b;
      if (kind === PIER) {
        const tall = long && p0 > 183 && p1 < 1353, centre = long && p0 === 667;
        const top = tall ? 62 : 99, bottom = centre ? 970 : GROUND;
        wall(stone, side, a, b, top, Math.min(bottom, 1060), 0, [p0, p1, top, Math.min(bottom, 1060)], side.shade);
        if (!centre) wall(stone, side, a, b, 1060, GROUND, 0, [p0, p1, 844, 902], side.shade * 0.94);
        else flat(stone, side, a, b, 970, 0, DEPTH, 0.42);
        if (tall) {              // ბოძის თავი სახურავის ზემოთ
          returnWall(stone, side, a, 62, 99, 0, 1.9, 0.62); returnWall(stone, side, b, 62, 99, 0, 1.9, 0.62);
          flat(stone, side, a, b, 62, 0, 1.9, 1.02);
          wall(stone, side, a, b, 62, 99, 1.9, [p0, p1, 62, 99], 0.6);
        }
        return;
      }
      const bay = long ? seg[3] : side.unit;
      ROWS.forEach(([top, bottom], r) => {
        const ground = r === 0;
        if (ground && long && (bay === 1 || bay === 2)) return;   // ლობი ცალკეა
        opening(side, a, b, p0, p1, top, bottom, ground ? -1 : (r - 1) * 4 + bay, ground, si);
      });
    });
    if (si < 2) opening(side, 411 - MID, 1041 - MID, 411, 1041, 970, GROUND, -2, true, si);
  });

  function opening(side, a, b, p0, p1, top, bottom, unit, ground, si) {
    const lip = top + 9, rail = ground ? bottom : bottom - 33, back = side.shade;
    const id = unit < 0 ? (unit === -2 ? 33 : 32) : unit;
    wall(stone, side, a, b, top, lip, LIP, [p0, p1, top + 1, lip], back);                               // ფილის კიდე
    level(glass, side, a, b, lip, LIP, DEPTH, [p0, p1, top + 10, top + 23], id, back);                  // ჭერი აივანზე
    pane(glass, side, a, b, lip, rail, DEPTH, [p0, p1, top + (ground ? 13 : 23), rail], id, 1, back);   // მინა
    returnWall(stone, side, a, top, bottom, 0, DEPTH, 0.6 * back); returnWall(stone, side, b, top, bottom, 0, DEPTH, 0.6 * back);
    if (ground) return;
    pane(glass, side, a, b, rail, bottom, DEPTH, [p0, p1, rail, bottom], id, 0, back * 0.7);
    pane(glass, side, a, b, rail, bottom, LIP, [p0, p1, rail, bottom], id, 0.6, back);                  // მინის მოაჯირი
    flat(stone, side, a, b, bottom, LIP, DEPTH, 0.5 * back);
    faces.push({ unit, side, a, b, top: lip, bottom, si });
  }

  /* სახურავი, ხის პერგოლა, ლობის წინა ბილიკი */
  const WOOD = [0.42, 0.25, 0.17], DECK = [0.33, 0.25, 0.22];
  const roof = Y(99);
  box(solid, 0, roof - 0.06, 0, HALF_W * 2 - 0.1, 0.1, HALF_D * 2 - 0.1, DECK);
  [[HALF_D - 0.35, 1], [-HALF_D + 0.35, 1]].forEach(([z]) => box(solid, 0, roof + 0.2, z, 1094 * K, 0.42, 0.5, [0.35, 0.23, 0.17]));
  [HALF_W - 0.35, -HALF_W + 0.35].forEach((x) => box(solid, x, roof + 0.2, 0, 0.5, 0.42, HALF_D * 2 - 1.4, [0.35, 0.23, 0.17]));
  const pz0 = -HALF_D + 2.2, pz1 = HALF_D - 2.1, px0 = X(303), px1 = X(1235), pt = Y(26);
  [pz0, pz1].forEach((z) => box(solid, 0, pt, z, px1 - px0 + 0.5, 0.26, 0.2, WOOD));
  for (let i = 0; i <= 5; i++) {
    const x = px0 + (px1 - px0) * i / 5;
    [pz0, pz1].forEach((z) => box(solid, x, (roof + pt) / 2, z, 0.2, pt - roof, 0.2, WOOD));
  }
  for (let x = px0; x <= px1 + 0.01; x += 0.56) box(solid, x, pt + 0.22, (pz0 + pz1) / 2, 0.08, 0.2, pz1 - pz0 + 1.1, WOOD);
  box(solid, 0, 0.06, HALF_D + 1.3, 9.6, 0.12, 3.2, [0.72, 0.62, 0.56]);

  const photo = new THREE.MeshBasicMaterial({ map: off, vertexColors: true, side: THREE.DoubleSide });
  const walls = new THREE.Mesh(geometry(stone), photo); scene.add(walls);
  scene.add(new THREE.Mesh(geometry(solid), new THREE.MeshBasicMaterial({ vertexColors: true })));

  /* ფანჯრები: ანთებული და ჩამქრალი ფოტო ერევა თითო ბინაზე, მინაზე ცა ირეკლება */
  const lit = new Float32Array(34), dim = new Float32Array(34).fill(1), goal = new Float32Array(34);
  lit[33] = goal[33] = 1;
  /* კურსორის ნათება: თავისუფალი თბილი, დაჯავშნილი ვარდისფერი, გაყიდული ლურჯი. w ამბობს, რამდენად იცვლება სინათლის ფერი */
  const TONE = { available: 0xffb950, reserved: 0xff7fa3, sold: 0x7ea6ff };
  const glow = new Float32Array(34), glowGoal = new Float32Array(34), tint = Array.from({ length: 34 }, (_, i) => {
    const s = units[i] && units[i].availability, c = new THREE.Color(TONE[s] || 0xffffff);
    return new THREE.Vector4(c.r, c.g, c.b, !s || s === "available" ? 0.15 : s === "reserved" ? 0.62 : 0.85);
  });
  const glassMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { tOn: { value: on }, tOff: { value: off }, tSky: { value: dusk }, uLit: { value: lit }, uDim: { value: dim }, uGlow: { value: glow }, uTint: { value: tint } },
    vertexShader: `attribute float unit; attribute vec3 tint; varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying vec3 vT; flat out int vU;
      void main(){ vUv=uv; vN=normal; vP=(modelMatrix*vec4(position,1.)).xyz; vT=tint; vU=int(unit+.5); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `uniform sampler2D tOn, tOff, tSky; uniform float uLit[34]; uniform float uDim[34]; uniform float uGlow[34]; uniform vec4 uTint[34];
      varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying vec3 vT; flat in int vU;
      ${skyFn()}
      void main(){
        vec3 V=normalize(cameraPosition-vP), N=normalize(vN); float l=uLit[vU];
        vec3 c=mix(texture2D(tOff,vUv).rgb, texture2D(tOn,vUv).rgb*1.06, l)*vT.x*uDim[vU];
        float w=uGlow[vU]; vec3 o=texture2D(tOn,vUv).rgb; vec4 k=uTint[vU];
        c=mix(c, mix(o*1.5, k.rgb*dot(o,vec3(.3,.55,.15))*3.2, k.w)+k.rgb*.035, w);
        float f=pow(1.-clamp(abs(dot(V,N)),0.,1.),4.);
        c=mix(c, sky(reflect(-V,N))*.8, f*.75*vT.y*(1.-w*.6));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  const windows = new THREE.Mesh(geometry(glass), glassMat);
  scene.add(windows);

  /* ---- ცა და მიწა ---- */
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { tSky: { value: dusk } },
    vertexShader: "varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `uniform sampler2D tSky; varying vec3 vD; ${skyFn()} void main(){ gl_FragColor=vec4(sky(normalize(vD)),1.);
      #include <colorspace_fragment>
      }`
  }));
  dome.renderOrder = -2; scene.add(dome);
  /* მიწა: ბალახი მეორდება, ქვაფენილი ცალკე მკვეთრი სურათია. შენობის უკან მიწა მთავრდება და პანორამის ნამდვილი ხეები იწყება */
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), grass = grassTexture(), paving = pavingTexture();
  grass.anisotropy = paving.anisotropy = aniso;
  const groundMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { tGrass: { value: grass }, tPave: { value: paving }, uDist: { value: 80 } },
    vertexShader: "varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }",
    fragmentShader: `uniform sampler2D tGrass, tPave; uniform float uDist; varying vec3 vP;
      void main(){
        vec3 g=texture2D(tGrass, vP.xz/7.).rgb; float big=texture2D(tGrass, vP.zx/61.).g;
        g*=(.7+big*2.4)*vec3(1.1,.97,.86);
        vec4 p=texture2D(tPave, vec2(vP.x,-vP.z)/${PAVE.toFixed(1)}+.5);
        vec3 c=g*(1.-p.a)+p.rgb;
        float d=distance(cameraPosition.xz,vP.xz)+(big-.12)*26.;
        gl_FragColor=vec4(c, 1.-smoothstep(uDist+13., uDist+19., d));
        #include <colorspace_fragment>
      }`
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.renderOrder = -1; scene.add(ground);
  scene.add(greenery());

  /* ---- მონიშვნა ---- */
  const frameMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const frame = new THREE.Mesh(new THREE.BufferGeometry(), frameMat);
  scene.add(frame);
  const tag = document.createElement("span");
  tag.className = "viewer__tag"; labels.textContent = ""; labels.appendChild(tag);
  const hoverMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), hoverFrame = new THREE.Mesh(new THREE.BufferGeometry(), hoverMat);
  hoverFrame.visible = false; scene.add(hoverFrame);
  let picked = -1, hover = -1;
  function outline(mesh, i, t) {
    const b = buffer();
    faces.filter((f) => f.unit === i).forEach((f) => {
      [[f.a, f.b, f.top, f.top + t], [f.a, f.b, f.bottom - t, f.bottom], [f.a, f.a + t, f.top, f.bottom], [f.b - t, f.b, f.top, f.bottom]]
        .forEach(([a, c, y0, y1]) => wall(b, f.side, a, c, y0, y1, 0.03, [0, 1, 0, 1], 1));
    });
    mesh.geometry.dispose(); mesh.geometry = geometry(b);
  }
  function label() {
    const i = hover >= 0 ? hover : picked;
    tag.hidden = i < 0; if (i < 0) return;
    tag.textContent = units[i].id; tag.className = "viewer__tag is-" + units[i].availability;
  }
  function mark(i) { picked = i; outline(frame, i, 5); label(); }
  function setHover(i) {
    if (i === hover) return;
    hover = i; hoverFrame.visible = i >= 0 && i !== picked;
    if (i >= 0) { outline(hoverFrame, i, 5); hoverMat.color.set(TONE[units[i].availability]); }
    label(); light(); dirty = 3; run();
  }

  /* ---- კამერა ---- */
  host.appendChild(renderer.domElement);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enablePan: false, enableZoom: false, enableDamping: !calm, dampingFactor: 0.07, rotateSpeed: 0.55, minPolarAngle: 1.27, maxPolarAngle: 1.53 });
  let angle = calm ? -0.6 : -0.05, dist = 80, entering = !calm, dirty = 20;
  controls.addEventListener("start", () => { entering = false; });
  controls.addEventListener("change", () => { dirty = Math.max(dirty, 2); });
  function place() {
    const p = 1.4, t = controls.target;
    camera.position.set(t.x + Math.sin(angle) * Math.sin(p) * dist, t.y + Math.cos(p) * dist, t.z + Math.cos(angle) * Math.sin(p) * dist);
  }
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const card = w >= 900 ? 400 : 0, free = (w - card) / h, tan = Math.tan(camera.fov * Math.PI / 360);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, card / 2, 0, w, h);
    const next = Math.max(20.5 / tan, 22.5 / (tan * free)) + 8;
    const dir = camera.position.clone().sub(controls.target);
    dist = next; groundMat.uniforms.uDist.value = next; controls.target.set(0, 15.2, 0);
    if (dir.length() < 2) place(); else camera.position.copy(controls.target).add(dir.setLength(next));
    camera.updateProjectionMatrix(); controls.update(); dirty = 3; run();
  }

  /* ---- არჩევა ---- */
  const ray = new THREE.Raycaster(), pt2 = new THREE.Vector2();
  function unitAt(e) {
    const r = renderer.domElement.getBoundingClientRect();
    pt2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(pt2, camera);
    const hit = ray.intersectObjects([windows, walls], false)[0];      // კედლის უკან მდგარი ფანჯარა არ ირჩევა
    const i = hit && hit.object === windows ? Math.round(windows.geometry.attributes.unit.getX(hit.face.a)) : 99;
    return i < 32 ? i : -1;
  }
  let down = null;
  const el = renderer.domElement;
  el.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
  el.addEventListener("pointerup", (e) => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 7) { const i = unitAt(e); if (i >= 0) bridge.selectUnit(units[i].id); }
    down = null;
  });
  el.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || e.buttons) return; const i = unitAt(e); el.style.cursor = i >= 0 ? "pointer" : "grab"; setHover(i); });
  el.addEventListener("pointerleave", () => setHover(-1));

  /* ---- ხატვა მხოლოდ მაშინ, როცა რაღაც იცვლება ---- */
  let visible = true, running = false, last = 0;
  function run() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
  const v = new THREE.Vector3();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let busy = false;
    for (let i = 0; i < 34; i++) { const d = goal[i] - lit[i]; if (Math.abs(d) > 0.004) { lit[i] += d * Math.min(1, dt * 5); busy = true; } else lit[i] = goal[i]; }
    for (let i = 0; i < 32; i++) { const d = glowGoal[i] - glow[i]; if (Math.abs(d) > 0.004) { glow[i] += d * Math.min(1, dt * 9); busy = true; } else glow[i] = glowGoal[i]; }
    if (entering) { angle += (-0.62 - angle) * Math.min(1, dt * 1.5); place(); busy = true; if (angle < -0.612) entering = false; }
    if (controls.update()) busy = true;
    if (busy) dirty = 2;
    if (dirty > 0) { dirty--; renderer.render(scene, camera); placeTag(); }
    if (visible && !document.hidden && (dirty > 0 || down || busy)) requestAnimationFrame(loop); else running = false;
  }
  ["pointerdown", "pointermove", "touchstart"].forEach((n) => el.addEventListener(n, run, { passive: true }));
  function placeTag() {
    const shown = hover >= 0 ? hover : picked;
    if (shown < 0) return;
    let best = null, score = 0;
    faces.forEach((f) => {
      if (f.unit !== shown) return;
      const p = f.side.at((f.a + f.b) / 2, Y(f.top), 0), n = f.side.n;
      v.set(camera.position.x - p[0], 0, camera.position.z - p[2]).normalize();
      const s = (v.x * n[0] + v.z * n[2]) * (f.b - f.a);
      if (s > score) { score = s; best = p; }
    });
    if (!best) return;
    v.set(best[0], best[1], best[2]).project(camera);
    tag.style.transform = `translate(${(v.x + 1) / 2 * host.clientWidth}px,${(1 - v.y) / 2 * host.clientHeight}px) translate(-50%,-100%)`;
  }
  let state = bridge.getState();
  function light() {
    units.forEach((u, i) => {
      const out = state.out.indexOf(u.id) >= 0, group = state.glow === u.availability && !out;
      glowGoal[i] = i === hover || group ? 1 : 0;
      goal[i] = out || (state.glow && !group) ? 0 : u.availability === "available" ? 1 : u.availability === "reserved" ? 0.34 : 0;
      dim[i] = out ? 0.7 : 1;
    });
    if (calm) { lit.set(goal); glow.set(glowGoal); }
  }
  function update(s) {
    state = s; light();
    const i = units.findIndex((u) => u.id === s.unit);
    if (i !== picked) mark(i);
    hoverFrame.visible = hover >= 0 && hover !== picked;
    dirty = 3; run();
  }
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; dirty = 2; run(); }, { rootMargin: "80px" }).observe(host);
  document.addEventListener("visibilitychange", () => { dirty = 2; run(); });
  resize();
  update(bridge.getState());
  bridge.register3D({ update });
  bridge.viewerStatus("ready");
}

/* ---- გეომეტრიის დამხმარეები ---- */
function buffer() { return { p: [], uv: [], c: [], n: [], unit: [], i: [] }; }
function quad(b, pts, uv, color, normal, unit) {
  const s = b.p.length / 3;
  pts.forEach((q, k) => { b.p.push(q[0], q[1], q[2]); b.uv.push(uv[k][0] / PW, 1 - uv[k][1] / PH); b.c.push(color[0], color[1], color[2]); b.n.push(normal[0], normal[1], normal[2]); b.unit.push(unit === undefined ? 32 : unit); });
  b.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
}
/* ფოტოს ფერი sRGB-შია, ჩრდილი კი წრფივ სივრცეში მრავლდება */
const tone = (s) => Math.pow(s, 1.6);
function rect(side, a, b, y0, y1, d) { return [side.at(a, Y(y1), d), side.at(b, Y(y1), d), side.at(b, Y(y0), d), side.at(a, Y(y0), d)]; }
function rectUv(r) { return [[r[0], r[3]], [r[1], r[3]], [r[1], r[2]], [r[0], r[2]]]; }
function wall(b, side, a, c, y0, y1, d, r, s) { const t = tone(s); quad(b, rect(side, a, c, y0, y1, d), rectUv(r), [t, t, t], side.n); }
function pane(b, side, a, c, y0, y1, d, r, unit, shine, s) { quad(b, rect(side, a, c, y0, y1, d), rectUv(r), [tone(s), shine, 0], side.n, unit); }
function level(b, side, a, c, y, d0, d1, r, unit, s) { quad(b, [side.at(a, Y(y), d0), side.at(c, Y(y), d0), side.at(c, Y(y), d1), side.at(a, Y(y), d1)], rectUv([r[0], r[1], r[3], r[2]]), [tone(s), 0, 0], [0, -1, 0], unit); }
function flat(b, side, a, c, y, d0, d1, s) {
  const t = tone(s), w = Math.abs(d1 - d0) / K;
  quad(b, [side.at(a, Y(y), d0), side.at(c, Y(y), d0), side.at(c, Y(y), d1), side.at(a, Y(y), d1)], [[TRAV[0], 300], [TRAV[0], 300 + Math.min(500, c - a)], [TRAV[0] + Math.min(w, 44), 300 + Math.min(500, c - a)], [TRAV[0] + Math.min(w, 44), 300]], [t, t, t], [0, 1, 0]);
}
function returnWall(b, side, u, y0, y1, d0, d1, s) {
  const t = tone(s);
  quad(b, [side.at(u, Y(y1), d0), side.at(u, Y(y1), d1), side.at(u, Y(y0), d1), side.at(u, Y(y0), d0)], rectUv([TRAV[0], TRAV[1], Math.min(y0, 900), Math.min(y1, 1010)]), [t, t * 0.97, t * 0.95], [1, 0, 0]);
}
function box(b, x, y, z, w, h, d, col) {
  const X0 = x - w / 2, X1 = x + w / 2, Y0 = y - h / 2, Y1 = y + h / 2, Z0 = z - d / 2, Z1 = z + d / 2, uv = [[0, 0], [0, 0], [0, 0], [0, 0]];
  [[[[X0, Y0, Z1], [X1, Y0, Z1], [X1, Y1, Z1], [X0, Y1, Z1]], 0.9], [[[X1, Y0, Z0], [X0, Y0, Z0], [X0, Y1, Z0], [X1, Y1, Z0]], 0.7],
    [[[X1, Y0, Z1], [X1, Y0, Z0], [X1, Y1, Z0], [X1, Y1, Z1]], 0.65], [[[X0, Y0, Z0], [X0, Y0, Z1], [X0, Y1, Z1], [X0, Y1, Z0]], 0.65],
    [[[X0, Y1, Z1], [X1, Y1, Z1], [X1, Y1, Z0], [X0, Y1, Z0]], 1.05], [[[X0, Y0, Z0], [X1, Y0, Z0], [X1, Y0, Z1], [X0, Y0, Z1]], 0.55]]
    .forEach(([pts, s]) => quad(b, pts, uv, col.map((c) => Math.pow(c * s, 2.2)), [0, 1, 0]));
}
function geometry(b) {
  const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute("position", f(b.p, 3)); g.setAttribute("normal", f(b.n, 3)); g.setAttribute("uv", f(b.uv, 2));
  g.setAttribute("color", f(b.c, 3)); g.setAttribute("tint", f(b.c, 3)); g.setAttribute("unit", f(b.unit, 1));
  g.setIndex(b.i); return g;
}
/* პანორამა წრეს ოთხჯერ შემოუვლის: ერთ კადრში მხოლოდ ერთი მეოთხედი ჩანს, ამიტომ ქალაქი მკაფიოა და არ მეორდება */
function skyFn() {
  return `vec3 sky(vec3 d){ float u=atan(d.x,-d.z)/1.5707963+.405; float v=.515+asin(clamp(d.y,-1.,1.))/.8177; return texture2D(tSky, vec2(u, clamp(v,.01,.99))).rgb; }`;
}

const PAVE = 72;
function grassTexture() {
  const c = document.createElement("canvas"), n = c.width = c.height = 1024, g = c.getContext("2d");
  g.fillStyle = "#20291b"; g.fillRect(0, 0, n, n); g.lineCap = "round";
  for (let i = 0; i < 30000; i++) {
    const x = rnd() * n, y = rnd() * n, a = rnd() * 6.28, l = 5 + rnd() * 12, k = rnd();
    g.strokeStyle = `rgba(${52 + k * 66 | 0},${66 + k * 66 | 0},${34 + k * 34 | 0},${0.35 + k * 0.5})`; g.lineWidth = 1 + rnd() * 1.4;
    for (const ox of [0, x < 20 ? n : x > n - 20 ? -n : 0]) for (const oy of [0, y < 20 ? n : y > n - 20 ? -n : 0]) {
      g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
      if (!ox && !oy) break;
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

const LAMPS = [[-19, 9.6], [-12, 13.4], [-6, 13.4], [6, 13.4], [12, 13.4], [19, 9.6], [-5, 20], [5, 20], [-24, 0], [24, 0], [-24, -9], [24, -9], [-12, -14], [0, -14], [12, -14]];
function pavingTexture() {
  const c = document.createElement("canvas"), n = c.width = c.height = 2048, g = c.getContext("2d"), m = n / PAVE, o = n / 2;
  const P = (x, z) => [o + x * m, o + z * m];
  /* ქვის ფილები: ტონი ოდნავ იცვლება, ნაკერი მუქია */
  const slabs = (x0, z0, x1, z1, w, h) => {
    const [a, b] = P(x0, z0); g.fillStyle = "#4d4347"; g.fillRect(a, b, (x1 - x0) * m, (z1 - z0) * m);
    for (let z = z0, r = 0; z < z1 - 0.01; z += h, r++) for (let x = x0 - (r % 2) * w / 2; x < x1 - 0.01; x += w) {
      const xa = Math.max(x, x0), xb = Math.min(x + w, x1), zb = Math.min(z + h, z1), k = rnd() * 22 - 11, [p, q] = P(xa, z);
      g.fillStyle = `rgb(${148 + k | 0},${131 + k | 0},${128 + k | 0})`; g.fillRect(p + 1, q + 1, (xb - xa) * m - 2, (zb - z) * m - 2);
    }
  };
  const E = HALF_D, W = HALF_W;
  slabs(-W - 6.4, -E - 6.6, W + 6.4, -E - 4.4, 1.1, 1.1); slabs(-W - 6.4, -E - 4.4, -W - 4.2, E + 3.2, 1.1, 1.1); slabs(W + 4.2, -E - 4.4, W + 6.4, E + 3.2, 1.1, 1.1);
  slabs(-W - 6.4, E + 3.2, W + 6.4, E + 7.4, 1.6, 0.84); slabs(-3.6, E, 3.6, E + 3.2, 1.2, 0.8); slabs(-3.6, E + 7.4, 3.6, PAVE / 2, 1.2, 0.8);
  /* ჩრდილი შენობასთან */
  g.save(); g.shadowColor = "rgba(8,10,20,.85)"; g.shadowBlur = 3.4 * m; g.fillStyle = "#14161f"; const [a, b] = P(-W, -E); g.fillRect(a, b, W * 2 * m, E * 2 * m); g.restore();
  const glow = (x, z, r, al, sx) => { const [p, q] = P(x, z); g.save(); g.translate(p, q); g.scale(sx || 1, 1); const s = g.createRadialGradient(0, 0, 0, 0, 0, r * m); s.addColorStop(0, `rgba(255,190,104,${al})`); s.addColorStop(0.35, `rgba(255,178,92,${al * 0.38})`); s.addColorStop(1, "rgba(255,170,80,0)"); g.fillStyle = s; g.fillRect(-r * m, -r * m, r * 2 * m, r * 2 * m); g.restore(); };
  glow(0, E + 1.6, 6.5, 0.8, 1.6);
  LAMPS.forEach(([x, z]) => glow(x, z, 3.2, 0.75));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = true; return t;
}

function greenery() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"); g.scale(2, 2);
  for (let i = 0; i < 64; i++) {
    const r = Math.sqrt(rnd()) * 52, t = rnd() * 6.28, l = 7 + rnd() * 4, k = 120 + rnd() * 135 | 0;
    g.save(); g.translate(64 + Math.cos(t) * r, 64 + Math.sin(t) * r); g.rotate(rnd() * 6.28);
    g.fillStyle = `rgb(${k},${k},${k})`;
    g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.62, l, 0); g.quadraticCurveTo(0, l * 0.62, -l, 0); g.fill(); g.restore();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const list = [], trunks = buffer(), col = new THREE.Color();
  const leaf = (x, y, z, s, r, gr, b) => list.push([x, y, z, s, r, gr, b]);
  /* ბუჩქების რიგი: თეთრი ჰორტენზიებით, როგორც ფოტოზე */
  const hedge = (x0, z0, x1, z1, h, depth, size, bloom) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len * 20 * h);
    for (let i = 0; i < n; i++) {
      const t = rnd(), bump = 0.72 + 0.28 * Math.sin(t * len * 1.7 + x0), y = Math.pow(rnd(), 0.7) * h * bump;
      const o = (rnd() - 0.5) * depth, nx = (z1 - z0) / len, nz = (x1 - x0) / len, k = 0.45 + 0.55 * y / h;
      const w = bloom && y > h * 0.45 && Math.sin(t * len * 1.1) > 0.35 && rnd() > 0.55;
      leaf(x0 + (x1 - x0) * t + nx * o, y + 0.1, z0 + (z1 - z0) * t + nz * o, size * (w ? 0.6 : 0.82), ...(w ? [0.93 * k, 0.88 * k, 0.85 * k] : [0.44 * k, 0.5 * k, 0.24 * k]));
    }
  };
  const F = HALF_D + 1, S = HALF_W + 1;
  hedge(-20.4, F, -5.4, F, 1.5, 1.5, 0.75, 1); hedge(5.4, F, 20.4, F, 1.5, 1.5, 0.75, 1);
  hedge(-S, -8, -S, 8, 1.3, 1.4, 0.8, 1); hedge(S, -8, S, 8, 1.3, 1.4, 0.8, 1); hedge(-19, -F, 19, -F, 1.4, 1.4, 0.8);
  const top = Y(99) + 0.35;
  const before = list.length;
  hedge(-16.4, HALF_D - 0.4, 16.4, HALF_D - 0.4, 0.75, 0.5, 0.55); hedge(-16.4, 0.4 - HALF_D, 16.4, 0.4 - HALF_D, 0.75, 0.5, 0.55);
  hedge(-HALF_W + 0.4, -6, -HALF_W + 0.4, 6, 0.75, 0.5, 0.55); hedge(HALF_W - 0.4, -6, HALF_W - 0.4, 6, 0.75, 0.5, 0.55);
  for (let i = before; i < list.length; i++) list[i][1] += top;
  /* ხეები: ქვემოდან თბილი განათებით */
  [[-25.5, 15, 5], [25.5, 15, 5], [-30, 2, 5.6], [30, 0, 5.6], [-28, -13, 5.6], [28, -13, 5.6], [-12, 21, 4.6], [12, 21, 4.6], [-21, 24, 5], [21, 24, 5]].forEach(([x, z, h]) => {
    box(trunks, x, h * 0.25, z, 0.2, h * 0.55, 0.2, [0.4, 0.29, 0.2]);
    for (let b = 0; b < 11; b++) {
      const a = b * 2.4 + x, r = b ? h * (0.12 + 0.13 * rnd()) : 0, cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r, cy = h * (0.5 + 0.4 * rnd()), R = h * (0.11 + 0.06 * rnd());
      for (let i = 0; i < 80; i++) {
        const u = rnd() * 2 - 1, t = rnd() * 6.28, q = Math.sqrt(1 - u * u), dd = R * (0.6 + 0.45 * rnd());
        const y = cy + u * dd, warm = Math.max(0, 1 - (y - h * 0.32) / (h * 0.4)), k = 0.52 + 0.3 * u + 0.12 * (y / h);
        leaf(cx + q * Math.cos(t) * dd, y, cz + q * Math.sin(t) * dd, 0.62, 0.46 * k + 0.3 * warm, 0.52 * k + 0.2 * warm, 0.25 * k + 0.04 * warm);
      }
    }
  });
  /* ბაღის დაბალი სანათები */
  LAMPS.forEach(([x, z]) => { box(trunks, x, 0.34, z, 0.14, 0.68, 0.14, [0.16, 0.15, 0.17]); box(trunks, x, 0.74, z, 0.2, 0.14, 0.2, [1, 0.86, 0.6]); });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide }), list.length);
  const o = new THREE.Object3D();
  list.forEach((l, i) => {
    o.position.set(l[0], l[1], l[2]); o.rotation.set((rnd() - 0.5) * 1.6, rnd() * 6.28, rnd() * 6.28); o.scale.setScalar(l[3] * (0.8 + rnd() * 0.5)); o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, col.setRGB(l[4], l[5], l[6], THREE.SRGBColorSpace));
  });
  const all = new THREE.Group();
  all.add(mesh, new THREE.Mesh(geometry(trunks), new THREE.MeshBasicMaterial({ vertexColors: true })));
  return all;
}
