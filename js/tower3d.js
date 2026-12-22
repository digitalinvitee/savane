/* SAVANE: შენობის 3D მოდელი. პროპორციები და ბინების განლაგება იგივეა, რაც ფასადის ფოტოზე.
   ქვა, მოაჯირი, სახურავი და ბაღი ნამდვილი გეომეტრიაა მზის სინათლითა და ჩრდილით, მინის უკან კი ფოტოს ინტერიერი ჩანს (assets/img/glazing-*).
   გვერდს window.SAVANE_BRIDGE-ით ელაპარაკება (იხ. js/app.js). სურათებს ამზადებს tools/grade-assets.py. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const bridge = window.SAVANE_BRIDGE;
const host = document.querySelector("[data-viewer-canvas]");
const labels = document.querySelector("[data-viewer-labels]");
const units = window.SAVANE_DATA.UNITS;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = Math.min(innerWidth, innerHeight) < 600;

/* ფოტოს პიქსელები მეტრებად: ერთი სართული 108 პიქსელია, ანუ 3.3 მეტრი */
const PW = 1536, PH = 1132, K = 3.3 / 108, MID = 768, GROUND = 1118;
const X = (px) => (px - MID) * K, Y = (py) => (GROUND - py) * K;
const HALF_W = 585 * K, HALF_D = 240.5 * K, DEPTH = 1.1, LIP = 0.08;
const ROWS = [[970, 1118], [862, 970], [754, 862], [647, 754], [539, 647], [431, 539], [322, 431], [213, 322], [99, 213]];
const PIER = "pier", BAY = "bay";
const LONG = [[PIER, 183, 221], [BAY, 221, 352, 0], [PIER, 352, 411], [BAY, 411, 667, 1], [PIER, 667, 727], [BAY, 727, 1041, 2], [PIER, 1041, 1100], [BAY, 1100, 1315, 3], [PIER, 1315, 1353]];
const SHORT = [[PIER, 1315, 1353], [BAY, 1100, 1315], [PIER, 1041, 1100], [BAY, 221, 352], [PIER, 183, 221]];

const BRONZE = [0.2, 0.15, 0.1], OAK = [0.2, 0.115, 0.06], CHAR = [0.035, 0.04, 0.036], PALE = [0.6, 0.53, 0.42];
const SUN = new THREE.Vector3(0.7, 0.56, 0.72).normalize();
const LAMPS = [[-19, 9.6], [-12, 13.4], [-6, 13.4], [6, 13.4], [12, 13.4], [19, 9.6], [-5, 20], [5, 20], [-5, 28], [5, 28], [-24, 0], [24, 0], [-24, -9], [24, -9], [-12, -14], [0, -14], [12, -14]];
const HOME = { th: -0.6, ph: 1.4 }, UP = 15.2;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const breathe = () => new Promise((r) => setTimeout(r, 0));

start().catch((e) => { console.error(e); bridge.viewerStatus("error"); });

async function start() {
  let done = 0;
  const step = () => bridge.viewerStatus("loading", Math.round(++done / 8 * 100));
  bridge.viewerStatus("loading", 0);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  let ratio = Math.min(devicePixelRatio || 1, small ? 1.6 : 2);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.domElement.setAttribute("aria-hidden", "true");
  renderer.domElement.addEventListener("webglcontextlost", () => bridge.viewerStatus("error"));
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const sharp = small || renderer.capabilities.maxTextureSize < 8192 ? "1536.webp" : "3072.webp";   // ტელეფონს მცირე ფაილი ჰყოფნის
  const load = (f) => new THREE.TextureLoader().loadAsync(bridge.img + f).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; step(); return t; });
  const [on, off, dusk, trav] = await Promise.all([load("glazing-on-" + sharp), load("glazing-off-" + sharp), load(small ? "sky-2048.webp" : "sky-4096.webp"), load("travertine-512.webp")]);
  dusk.wrapS = THREE.RepeatWrapping; dusk.generateMipmaps = false; dusk.minFilter = THREE.LinearFilter;
  trav.colorSpace = THREE.NoColorSpace; trav.wrapS = trav.wrapT = THREE.RepeatWrapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 2, 900);

  /* ---- შენობა ---- */
  const stone = buffer(), glass = buffer(), solid = buffer(), metal = buffer(), rails = buffer(), lampB = buffer();
  const faces = [];                // ბინის ღიობები ყველა მხარეს: მონიშვნისა და წარწერისთვის
  const sides = [
    { segs: LONG, u0: -585, at: (u, y, d) => [u * K, y, HALF_D - d], n: [0, 0, 1] },
    { segs: LONG, u0: -585, at: (u, y, d) => [u * K, y, d - HALF_D], n: [0, 0, -1] },
    { segs: SHORT, u0: -240.5, at: (u, y, d) => [HALF_W - d, y, -u * K], n: [1, 0, 0], unit: 3 },
    { segs: SHORT, u0: -240.5, at: (u, y, d) => [d - HALF_W, y, u * K], n: [-1, 0, 0], unit: 0 }
  ];
  sides.forEach((side, si) => {
    let u = side.u0;
    side.segs.forEach((seg) => {
      const [kind, p0, p1] = seg, a = u, b = u + p1 - p0, long = si < 2;
      u = b;
      if (kind === PIER) {
        const tall = long && p0 > 183 && p1 < 1353, centre = long && p0 === 667;
        const top = tall ? 62 : 99, bottom = centre ? 970 : GROUND;
        wall(stone, side, a, b, top, centre ? bottom : 1060, 0, 1);
        if (!centre) wall(stone, side, a, b, 1060, GROUND, 0, 1, 0.62);
        else flat(stone, side, a, b, 970, 0, DEPTH, 0.8, 0.5);
        if (tall) {                // ბოძის თავი სახურავის ზემოთ
          returnWall(stone, side, a, 62, 99, 0, 1.9, 1, 1); returnWall(stone, side, b, 62, 99, 0, 1.9, 1, 1);
          flat(stone, side, a, b, 62, 0, 1.9, 1, 1); wall(stone, side, a, b, 62, 99, 1.9, 1);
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
    const lip = top + 9, id = unit < 0 ? (unit === -2 ? 33 : 32) : unit;
    wall(stone, side, a, b, top, lip, LIP, 1);                                                     // ფილის კიდე
    flat(stone, side, a, b, lip, LIP, DEPTH, 0.8, 0.5, id, 0.5, 1);                                // ჭერი აივანზე
    pane(glass, side, a, b, lip, bottom, DEPTH, [p0, p1, top + (ground ? 13 : 23), bottom - 2], id);   // მინა
    returnWall(stone, side, a, top, bottom, 0, DEPTH, 0.95, 0.5, id, 0.1, 0.8); returnWall(stone, side, b, top, bottom, 0, DEPTH, 0.95, 0.5, id, 0.1, 0.8);
    bar(metal, side, a, b, Y(lip) - 0.09, Y(lip), DEPTH - 0.05, DEPTH, CHAR);
    if (ground) return;
    flat(stone, side, a, b, bottom, LIP, DEPTH, 0.95, 0.55, id, 0.12, 0.7);
    const y = Y(bottom), h = 1.04;
    wall(rails, side, a, b, bottom - h / K, bottom - 0.06 / K, LIP + 0.05, 1);                     // მინის მოაჯირი
    bar(metal, side, a, b, y + h, y + h + 0.045, LIP + 0.02, LIP + 0.08, BRONZE);
    bar(metal, side, a, b, y, y + 0.07, LIP + 0.02, LIP + 0.09, BRONZE);
    const posts = Math.max(1, Math.round((b - a) * K / 1.7));
    for (let i = 1; i < posts; i++) { const q = a + (b - a) * i / posts; bar(metal, side, q - 0.5, q + 0.5, y, y + h, LIP + 0.06, LIP + 0.09, BRONZE); }
    faces.push({ unit, side, a, b, top: lip, bottom, si });
  }

  /* სახურავი: ხის იატაკი, პერგოლა, დასაჯდომები */
  const roof = Y(99), pz0 = -HALF_D + 2.2, pz1 = HALF_D - 2.1, px0 = X(303), px1 = X(1235), pt = Y(26);
  box(solid, 0, roof - 0.06, 0, HALF_W * 2 - 0.1, 0.1, HALF_D * 2 - 0.1, [0.32, 0.25, 0.18]);
  [HALF_D - 0.35, -HALF_D + 0.35].forEach((z) => box(solid, 0, roof + 0.2, z, 1094 * K, 0.42, 0.5, BRONZE));
  [HALF_W - 0.35, -HALF_W + 0.35].forEach((x) => box(solid, x, roof + 0.2, 0, 0.5, 0.42, HALF_D * 2 - 1.4, BRONZE));
  [pz0, pz1].forEach((z) => box(metal, 0, pt, z, px1 - px0 + 0.5, 0.26, 0.16, BRONZE));
  for (let i = 0; i <= 5; i++) [pz0, pz1].forEach((z) => box(metal, px0 + (px1 - px0) * i / 5, (roof + pt) / 2, z, 0.16, pt - roof, 0.16, BRONZE));
  for (let x = px0; x <= px1 + 0.01; x += 0.42) box(solid, x, pt + 0.22, (pz0 + pz1) / 2, 0.07, 0.2, pz1 - pz0 + 1.1, OAK);
  box(stone, 0, roof + 1.05, -0.6, 4.6, 2.1, 3, [0.9, 0.9, 0.9]);
  [-9, 8].forEach((x) => { box(solid, x, roof + 0.25, 1.6, 3.4, 0.42, 0.95, PALE); box(solid, x, roof + 0.55, 1.2, 3.4, 0.5, 0.25, PALE); box(solid, x, roof + 0.2, 3, 1.3, 0.34, 0.8, [0.3, 0.24, 0.17]); });

  /* შესასვლელი: საჩრდილობელი, საფეხურები, ქოთნები, სკამები */
  const F = HALF_D, slab = [0.95, 0.95, 0.95];
  box(metal, 0, 4.62, F + 1.15, 10.6, 0.16, 2.5, BRONZE); box(solid, 0, 4.52, F + 1.15, 10.3, 0.05, 2.2, OAK);
  [-5, 5].forEach((x) => box(metal, x, 2.27, F + 2.2, 0.1, 4.54, 0.1, BRONZE));
  box(stone, 0, 0.09, F + 1.5, 10.4, 0.18, 3.2, slab); box(stone, 0, 0.05, F + 1.75, 11.2, 0.1, 3.7, slab);
  const POTS = [[-6.6, F + 1.8], [6.6, F + 1.8], [-3.9, 26.5], [3.9, 26.5]];
  POTS.forEach(([x, z]) => box(stone, x, 0.42, z, 1.25, 0.84, 1.25, [0.8, 0.8, 0.8]));
  [[-14.5, 17.6], [14.5, 17.6]].forEach(([x, z]) => { box(stone, x, 0.2, z, 3.4, 0.4, 0.6, slab); box(solid, x, 0.44, z, 3.4, 0.08, 0.66, OAK); });
  LAMPS.forEach(([x, z]) => { box(metal, x, 0.34, z, 0.13, 0.68, 0.13, CHAR); box(lampB, x, 0.74, z, 0.13, 0.13, 0.13, [1, 1, 1]); });

  /* ---- მასალები ---- */
  const lit = new Float32Array(34), dim = new Float32Array(34).fill(1), goal = new Float32Array(34), dimGoal = new Float32Array(34).fill(1);
  lit[33] = goal[33] = 1; lit[32] = goal[32] = 0.5;
  /* კურსორის ნათება. w ამბობს, რამდენად იცვლება სინათლის ფერი */
  const TONE = { available: 0xffc476, reserved: 0xe0d6c4, sold: 0xb9c4b6 };
  const glow = new Float32Array(34), glowGoal = new Float32Array(34), tint = Array.from({ length: 34 }, (_, i) => {
    const s = units[i] && units[i].availability, c = new THREE.Color(TONE[s] || 0xffffff);
    return new THREE.Vector4(c.r, c.g, c.b, !s || s === "available" ? 0.1 : 0.8);
  });
  const shared = { uLit: { value: lit }, uDim: { value: dim }, uGlow: { value: glow }, uTint: { value: tint }, tSky: { value: dusk }, tTrav: { value: trav } };
  const VERT = "attribute float unit; attribute vec3 aux; varying vec3 vW; varying vec3 vWN; varying vec3 vAux; flat out int vU;\nvoid main(){ vW=position; vWN=normal; vAux=aux; vU=int(unit+.5);";
  const FRAG = `uniform float uLit[34], uDim[34], uGlow[34]; uniform vec4 uTint[34]; uniform sampler2D tSky, tTrav;
    varying vec3 vW; varying vec3 vWN; varying vec3 vAux; flat in int vU; ${skyFn()} ${slabFn()}`;
  function material(o, map, emissive, extra) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, side: THREE.DoubleSide }, o));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, extra || {});
      s.vertexShader = s.vertexShader.replace("void main() {", VERT);
      s.fragmentShader = s.fragmentShader.replace("void main() {", FRAG + (extra ? "uniform sampler2D tOn;" : "") + "\nvoid main() {")
        .replace("#include <color_fragment>", "#include <color_fragment>\n" + map).replace("#include <emissivemap_fragment>", emissive);
    };
    m.customProgramCacheKey = () => map + emissive;
    return m;
  }
  const stoneMat = material({ color: 0xd0bda0, roughness: 0.86, envMapIntensity: 0.75 },
    "diffuseColor.rgb*=slab(vW,vWN,vec2(1.2,.6));",
    "totalEmissiveRadiance+=vec3(1.,.56,.24)*vAux.z*vAux.z*(uLit[vU]*.3+uGlow[vU]*.22)*uDim[vU]*slab(vW,vWN,vec2(1.2,.6));");
  /* ფანჯრები: ანთებული და ჩამქრალი ფოტო ერევა თითო ბინაზე, მინაზე ცა ირეკლება */
  const glassMat = material({ map: off, roughness: 0.16, envMapIntensity: 0.5 },
    `float lamp=uLit[vU]; float shade=mix(.5,1.,smoothstep(0.,.4,vAux.y))*mix(.62,1.,smoothstep(0.,.09,min(vAux.x,1.-vAux.x)));
     diffuseColor.rgb*=shade*(1.-lamp*.6)*uDim[vU];`,
    `vec3 room=texture2D(tOn,vMapUv).rgb; float g=uGlow[vU]; vec4 k=uTint[vU];
     vec3 beam=room*(.55+room*1.15)*lamp*uDim[vU];
     beam=mix(beam, mix(room*1.9, k.rgb*dot(room,vec3(.3,.55,.15))*3.2, k.w)+k.rgb*.03, g);
     vec3 V=normalize(cameraPosition-vW), N=normalize(vWN); N*=sign(dot(N,V)); float f=pow(1.-clamp(dot(V,N),0.,1.),4.);
     totalEmissiveRadiance+=beam*mix(.72,1.,shade)+sky(reflect(-V,N))*(.035+f*.6)*(1.-g*.6);`, { tOn: { value: on } });
  const railMat = material({ color: 0x9fb0a6, roughness: 0.1, transparent: true, depthWrite: false, envMapIntensity: 0.6 },
    "", `vec3 V=normalize(cameraPosition-vW), N=normalize(vWN); N*=sign(dot(N,V)); float f=pow(1.-clamp(dot(V,N),0.,1.),3.);
     diffuseColor.a=.1+f*.5; totalEmissiveRadiance+=sky(reflect(-V,N))*f*.9;`);
  const plain = { vertexColors: true, side: THREE.DoubleSide };
  const add = (b, m, cast, get) => { const x = new THREE.Mesh(geometry(b), m); x.castShadow = cast; x.receiveShadow = get; scene.add(x); return x; };
  const walls = add(stone, stoneMat, true, true), windows = add(glass, glassMat, false, true);
  add(solid, new THREE.MeshStandardMaterial({ ...plain, roughness: 0.8 }), true, true);
  add(metal, new THREE.MeshStandardMaterial({ ...plain, roughness: 0.38, metalness: 0.55 }), true, true);
  add(rails, railMat, false, false).renderOrder = 3;
  add(lampB, new THREE.MeshBasicMaterial({ color: 0xffe2b0, toneMapped: false }), false, false);
  step(); await breathe();

  /* ---- ცა, მზე და მიწა ---- */
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { tSky: { value: dusk } },
    vertexShader: "varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `uniform sampler2D tSky; varying vec3 vD; ${skyFn()} void main(){ gl_FragColor=vec4(sky(normalize(vD)),1.);
      #include <colorspace_fragment>
      }`
  }));
  dome.renderOrder = -2;
  const envScene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); envScene.add(dome);
  scene.environment = pm.fromScene(envScene, 0.02, 1, 700).texture; pm.dispose(); scene.add(dome);
  const sun = new THREE.DirectionalLight(0xffd3a0, 3.5);
  sun.position.copy(SUN).multiplyScalar(110); sun.target.position.set(0, 10, 0); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 2048 : 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.2;
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 44, bottom: -44, near: 20, far: 220 });
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xd5dbe0, 0x75694e, 0.95));

  const grass = grassTexture(), mask = maskTexture(); grass.anisotropy = aniso;
  const groundU = { tGrass: { value: grass }, tMask: { value: mask }, tTrav: { value: trav }, uDist: { value: 80 } };
  const groundMat = new THREE.MeshStandardMaterial({ roughness: 0.95, transparent: true, depthWrite: false, envMapIntensity: 0.6 });
  groundMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, groundU);
    s.vertexShader = s.vertexShader.replace("void main() {", "varying vec3 vW;\nvoid main(){ vW=(modelMatrix*vec4(position,1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", `uniform sampler2D tGrass, tMask, tTrav; uniform float uDist; varying vec3 vW; ${slabFn()}\nvoid main() {`)
      .replace("#include <map_fragment>", `
        vec3 g=texture2D(tGrass, vW.xz/6.).rgb; float big=texture2D(tGrass, vW.zx/57.).g;
        g*=(.8+big*3.2)*vec3(1.15,1.08,.8);
        vec4 m=texture2D(tMask, vec2(vW.x,-vW.z)/${PAVE.toFixed(1)}+.5); if(max(abs(vW.x),abs(vW.z))>${(PAVE / 2 - 0.1).toFixed(1)}) m=vec4(0.);
        vec3 stoneC=vec3(.50,.43,.33)*slab(vW,vec3(0.,1.,0.),vec2(1.6,.8));
        diffuseColor.rgb=mix(g,stoneC,m.r)*(1.-m.b*.7);
        float d=distance(cameraPosition.xz,vW.xz)+(big-.12)*40.; diffuseColor.a=1.-smoothstep(uDist+34., uDist+50., d);`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=vec3(1.,.6,.27)*m.g*m.g*(.1+diffuseColor.rgb*2.4);");
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.renderOrder = -1; ground.receiveShadow = true; scene.add(ground);
  step(); await breathe();
  scene.add(greenery(POTS)); step(); await breathe();

  /* ---- მონიშვნა ---- */
  const frameMat = new THREE.MeshBasicMaterial({ color: 0xfff6e4, side: THREE.DoubleSide, toneMapped: false }), frame = new THREE.Mesh(new THREE.BufferGeometry(), frameMat);
  const hoverMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), hoverFrame = new THREE.Mesh(new THREE.BufferGeometry(), hoverMat);
  hoverFrame.visible = false; scene.add(frame, hoverFrame);
  const tag = document.createElement("span");
  tag.className = "viewer__tag"; labels.textContent = ""; labels.appendChild(tag);
  let picked = -1, hover = -1;
  function outline(mesh, i, t) {
    const b = buffer();
    faces.filter((f) => f.unit === i).forEach((f) => {
      [[f.a, f.b, f.top, f.top + t], [f.a, f.b, f.bottom - t, f.bottom], [f.a, f.a + t, f.top, f.bottom], [f.b - t, f.b, f.top, f.bottom]]
        .forEach(([a, c, y0, y1]) => wall(b, f.side, a, c, y0, y1, -0.03, 1));
    });
    mesh.geometry.dispose(); mesh.geometry = geometry(b);
  }
  function label() {
    const i = hover >= 0 ? hover : picked;
    tag.hidden = i < 0; if (i < 0) return;
    tag.innerHTML = bridge.tag(units[i].id); tag.className = "viewer__tag is-" + units[i].availability;
  }
  function mark(i) { picked = i; outline(frame, i, 3); label(); }
  function setHover(i) {
    if (i === hover) return;
    hover = i; hoverFrame.visible = i >= 0 && i !== picked;
    if (i >= 0) { outline(hoverFrame, i, 2.4); hoverMat.color.set(TONE[units[i].availability]); }
    label(); light(); wake(3);
  }

  /* ---- კამერა ---- */
  host.appendChild(renderer.domElement);
  const el = renderer.domElement;
  const controls = new OrbitControls(camera, el), target = controls.target.set(0, UP, 0);
  Object.assign(controls, { enablePan: false, enableDamping: !calm, dampingFactor: 0.06, rotateSpeed: 0.5, zoomSpeed: 0.6, minPolarAngle: 1.08, maxPolarAngle: 1.53 });
  /* გვერდის გადახვევა კამერას არ უნდა დარჩეს: ბორბალი ადიდებს მხოლოდ Ctrl-ით ან თაჩპედის ორი თითით */
  host.addEventListener("wheel", (e) => { if (!e.ctrlKey) e.stopPropagation(); else fly = null; }, { capture: true, passive: true });
  const pose = { th: calm ? HOME.th : -1.45, ph: calm ? HOME.ph : 1.47, r: 80, x: 0, y: UP, z: 0 };
  let base = 0, fly = null, dirty = 20, visible = true, running = false, last = 0;
  const wake = (n) => { dirty = Math.max(dirty, n); run(); };
  controls.addEventListener("start", () => { fly = null; el.style.cursor = "grabbing"; });
  controls.addEventListener("end", () => { el.style.cursor = "grab"; });
  controls.addEventListener("change", () => { dirty = Math.max(dirty, 2); });
  function read() {
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
    Object.assign(pose, { th: s.theta, ph: s.phi, r: s.radius, x: target.x, y: target.y, z: target.z });
  }
  function put() { if (dive) return; target.set(pose.x, pose.y, pose.z); camera.position.setFromSphericalCoords(pose.r, pose.ph, pose.th).add(target); camera.lookAt(target); }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function flyTo(to, time) {
    if (camera.position.lengthSq() > 1) read();
    const from = { ...pose }; to = { x: 0, y: UP, z: 0, ...to }; to.th = from.th + wrap(to.th - from.th);
    if (calm) { Object.assign(pose, to); put(); controls.update(); wake(3); return; }
    fly = { from, to, t: 0, time }; wake(2);
  }
  const home = () => flyTo({ ...HOME, r: base }, 1.6);
  /* ბინასთან მიახლოება: ირჩევა ის მხარე, რომელიც კამერას უკვე ყველაზე კარგად უყურებს */
  function facing(i) {
    let best = null, score = -9;
    faces.forEach((f) => {
      if (f.unit !== i) return;
      const p = f.side.at((f.a + f.b) / 2, (Y(f.top) + Y(f.bottom)) / 2, 0), n = f.side.n, l = Math.hypot(camera.position.x - p[0], camera.position.z - p[2]);
      const s = ((camera.position.x - p[0]) * n[0] + (camera.position.z - p[2]) * n[2]) / l * (f.b - f.a);
      if (s > score) { score = s; best = { f, p, n }; }
    });
    return best;
  }
  function approach(i) {
    const b = facing(i); if (!b) return;
    const face = Math.atan2(b.n[0], b.n[2]); read();
    const turn = THREE.MathUtils.clamp(wrap(pose.th - face), -0.5, 0.5);
    flyTo({ th: face + (Math.abs(turn) < 0.22 ? (turn < 0 ? -0.22 : 0.22) : turn), ph: 1.42, r: base * 0.6, x: b.p[0] * 0.75, y: THREE.MathUtils.clamp(b.p[1], 9, 25), z: b.p[2] * 0.75 }, 1.5);
  }
  /* შესვლა ბინაში: კამერა ფანჯარას უახლოვდება და მინამდე მიდის. near გამოიძახება, როცა ფანჯარა კადრს ავსებს */
  let dive = null;
  function enterUnit(id, time, near, was) {
    const i = units.findIndex((u) => u.id === id), back = camera.position.z < 0 ? 1 : 0, f = faces.find((x) => x.unit === i && x.si === back);
    if (!f) { near(); return; }
    const mid = f.side.at((f.a + f.b) / 2, Y(f.bottom) + 1.75, 0), n = f.side.n, at = (d, up) => new THREE.Vector3(mid[0], mid[1] + up, mid[2] + n[2] * d);
    const w = host.clientWidth, h = host.clientHeight, off = camera.view ? camera.view.offsetX : 0;
    renderer.setSize(w, h, false); camera.aspect = w / h;                 // კადრი მთელ ეკრანზე იშლება, შენობა კი თავის ადგილზე რჩება
    fly = null; controls.enabled = false; frame.visible = hoverFrame.visible = false; lit[i] = goal[i] = 1; glowGoal[i] = 0.5;
    dive = { t: 0, time, near, a: camera.position.clone(), b: at(24, 1.2), c: at(-0.35, 0), look: target.clone(), aim: at(-DEPTH - 3, -0.1), x: off + w / 2 - was.x, y: h / 2 - was.y, fov: Math.atan(Math.tan(Math.PI / 12) * h / was.h) * 360 / Math.PI };
    wake(2);
  }
  function plunge(dt) {
    const d = dive, w = host.clientWidth, h = host.clientHeight;
    d.t = Math.min(1, d.t + dt / d.time);
    const e = d.t * d.t * (1.7 - 0.7 * d.t), q = 1 - e, s = Math.min(1, d.t * 1.7), l = s * s * (3 - 2 * s);
    camera.position.set(0, 0, 0).addScaledVector(d.a, q * q).addScaledVector(d.b, 2 * q * e).addScaledVector(d.c, e * e);
    camera.lookAt(new THREE.Vector3().lerpVectors(d.look, d.aim, l));
    camera.near = Math.min(2, Math.max(0.12, camera.position.distanceTo(d.aim) * 0.06)); camera.fov = d.fov + (48 - d.fov) * e;
    camera.setViewOffset(w, h, d.x * (1 - l), d.y * (1 - l), w, h);
    if (d.near && d.t > 0.86) { d.near(); d.near = null; }
    return d.t < 1;
  }
  function leaveUnit() {
    if (!dive) return;
    dive = null; controls.enabled = true; camera.near = 2; camera.fov = 30; frame.visible = true;
    Object.assign(pose, { ...HOME, r: base, x: 0, y: UP, z: 0 }); put(); resize(); light(); wake(3);
  }
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h || dive) return;
    renderer.setSize(w, h, false);
    const card = w >= 900 ? 400 : 0, side = w >= 900 ? 60 : 0, free = (w - card - side) / h, tan = Math.tan(camera.fov * Math.PI / 360);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, (card + side) / 2, 0, w, h);
    const next = Math.max(20.5 / tan, 21.5 / (tan * free)) + 8, k = base ? next / base : 1;
    if (base) read(); else pose.r = calm ? next : next * 1.12;
    base = next; pose.r *= k; if (fly) { fly.from.r *= k; fly.to.r *= k; }
    controls.minDistance = Math.max(30, base * 0.4); controls.maxDistance = base * 1.15;
    camera.updateProjectionMatrix(); put(); controls.update(); wake(3);
  }

  /* ---- არჩევა ---- */
  const ray = new THREE.Raycaster(), pt2 = new THREE.Vector2();
  function unitAt(e) {
    const r = el.getBoundingClientRect();
    pt2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(pt2, camera);
    const hit = ray.intersectObjects([windows, walls], false)[0];      // კედლის უკან მდგარი ფანჯარა არ ირჩევა
    const i = hit ? Math.round(hit.object.geometry.attributes.unit.getX(hit.face.a)) : 99;
    return i < 32 ? i : -1;
  }
  let down = null;
  el.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
  el.addEventListener("pointerup", (e) => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 7) { const i = unitAt(e); if (i >= 0) bridge.selectUnit(units[i].id); }
    down = null;
  });
  el.addEventListener("pointercancel", () => { down = null; });
  el.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || e.buttons) return; const i = unitAt(e); el.style.cursor = i >= 0 ? "pointer" : "grab"; setHover(i); });
  el.addEventListener("pointerleave", () => setHover(-1));

  /* ---- ხატვა მხოლოდ მაშინ, როცა რაღაც იცვლება ---- */
  function run() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const settle = (now, to, n, k) => { let busy = false; for (let i = 0; i < n; i++) { const d = to[i] - now[i]; if (Math.abs(d) > 0.004) { now[i] += d * Math.min(1, k); busy = true; } else now[i] = to[i]; } return busy; };
  let slow = 0;
  function loop(now) {
    const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
    let busy = settle(lit, goal, 34, dt * 4); busy = settle(dim, dimGoal, 34, dt * 5) || busy; busy = settle(glow, glowGoal, 32, dt * 8) || busy;
    if (dive) busy = plunge(Math.min(0.1, raw)) || busy;
    else if (fly) {
      fly.t = Math.min(1, fly.t + dt / fly.time);
      const e = ease(fly.t); for (const k in fly.to) pose[k] = fly.from[k] + (fly.to[k] - fly.from[k]) * e;
      put(); busy = true; if (fly.t === 1) fly = null;
      /* სუსტ ვიდეობარათზე გარჩევადობა ერთხელ იკლებს, რომ მოძრაობა გლუვი დარჩეს */
      if (raw > 0.045 && raw < 1 && ratio > 1 && ++slow > 14) { ratio = 1; slow = 0; renderer.setPixelRatio(1); renderer.setSize(host.clientWidth, host.clientHeight, false); }
    }
    if (!dive && controls.update()) busy = true;
    if (busy) dirty = 2;
    if (dirty > 0) { dirty--; groundU.uDist.value = Math.hypot(camera.position.x, camera.position.z); renderer.render(scene, camera); placeTag(); }
    if (visible && !document.hidden && (dirty > 0 || down || busy)) requestAnimationFrame(loop); else running = false;
  }
  ["pointerdown", "pointermove", "touchstart", "wheel"].forEach((n) => el.addEventListener(n, run, { passive: true }));
  const v = new THREE.Vector3();
  function placeTag() {
    const b = facing(hover >= 0 ? hover : picked); if (!b) return;
    v.set(b.p[0], Y(b.f.top), b.p[2]).project(camera);
    tag.style.transform = `translate(${(v.x + 1) / 2 * host.clientWidth}px,${(1 - v.y) / 2 * host.clientHeight}px) translate(-50%,-100%)`;
  }
  let state = bridge.getState();
  function light() {
    units.forEach((u, i) => {
      const out = state.out.indexOf(u.id) >= 0 || (state.floor && u.floor !== state.floor), group = state.glow === u.availability && !out;
      glowGoal[i] = i === hover || group ? 1 : i === picked && !out ? 0.35 : 0;
      goal[i] = out || (state.glow && !group) ? 0 : u.availability === "available" ? 1 : u.availability === "reserved" ? 0.3 : 0;
      dimGoal[i] = out ? 0.5 : 1;
    });
    if (calm) { lit.set(goal); glow.set(glowGoal); dim.set(dimGoal); }
  }
  function update(s) {
    const before = state.floor; state = s;
    const i = units.findIndex((u) => u.id === s.unit);
    if (i !== picked) mark(i);
    light(); hoverFrame.visible = hover >= 0 && hover !== picked;
    if (s.fly && i >= 0) approach(i);
    else if (s.floor && s.floor !== before) { read(); flyTo({ th: pose.th, ph: 1.44, r: base * 0.74, y: THREE.MathUtils.clamp(Y(ROWS[s.floor][0] + 54), 10, 24) }, 1.3); }
    else if (before && !s.floor) home();
    wake(3);
  }
  function zoom(k) { read(); flyTo({ ...pose, r: THREE.MathUtils.clamp((fly ? fly.to.r : pose.r) * k, controls.minDistance, controls.maxDistance) }, 0.6); }
  function turn(a) { read(); flyTo({ ...pose, th: (fly ? fly.to.th : pose.th) + a }, 0.7); }
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; wake(2); }, { rootMargin: "80px" }).observe(host);
  document.addEventListener("visibilitychange", () => wake(2));

  resize(); mark(units.findIndex((u) => u.id === state.unit)); light();
  renderer.shadowMap.needsUpdate = true;
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  step();
  new ResizeObserver(resize).observe(host);
  bridge.register3D({ enterUnit, leaveUnit, update, zoom, turn, home, enter: () => { resize(); if (!calm) flyTo({ ...HOME, r: base }, 3.4); } });
  bridge.viewerStatus("ready");
}

/* ---- გეომეტრიის დამხმარეები ---- */
function buffer() { return { p: [], uv: [], c: [], n: [], unit: [], aux: [], i: [] }; }
const E1 = new THREE.Vector3(), E2 = new THREE.Vector3();
/* cols: ერთი ფერი ან ოთხი, თითო კუთხისთვის. aux: ადგილი ღიობში (x, y) და ოთახის სინათლე ქვაზე */
function quad(b, pts, cols, uv, unit, aux) {
  const s = b.p.length / 3;
  E1.set(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]); E2.set(pts[3][0] - pts[0][0], pts[3][1] - pts[0][1], pts[3][2] - pts[0][2]); E1.cross(E2).normalize();
  pts.forEach((q, k) => {
    const c = typeof cols[0] === "number" ? cols : cols[k], t = uv ? uv[k] : [0, 0], x = aux ? aux[k] : [0.5, 0.5, 0];
    b.p.push(q[0], q[1], q[2]); b.c.push(c[0], c[1], c[2]); b.n.push(E1.x, E1.y, E1.z); b.uv.push(t[0] / PW, 1 - t[1] / PH); b.unit.push(unit === undefined ? 32 : unit); b.aux.push(x[0], x[1], x[2]);
  });
  b.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
}
const grey = (s) => [s, s, s];
function rect(side, a, b, y0, y1, d) { return [side.at(a, Y(y1), d), side.at(b, Y(y1), d), side.at(b, Y(y0), d), side.at(a, Y(y0), d)]; }
function wall(b, side, a, c, y0, y1, d, top, low) { const t = grey(top), l = grey(low || top); quad(b, rect(side, a, c, y0, y1, d), [l, l, t, t]); }
function pane(b, side, a, c, y0, y1, d, r, unit) { quad(b, rect(side, a, c, y0, y1, d), [1, 1, 1], [[r[0], r[3]], [r[1], r[3]], [r[1], r[2]], [r[0], r[2]]], unit, [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]]); }
function flat(b, side, a, c, y, d0, d1, s0, s1, unit, e0, e1) {
  const o = grey(s0), i = grey(s1);
  quad(b, [side.at(a, Y(y), d0), side.at(c, Y(y), d0), side.at(c, Y(y), d1), side.at(a, Y(y), d1)], [o, o, i, i], null, unit, [e0, e0, e1, e1].map((e) => [0.5, 0.5, e || 0]));
}
function returnWall(b, side, u, y0, y1, d0, d1, s0, s1, unit, e0, e1) {
  const o = grey(s0), i = grey(s1);
  quad(b, [side.at(u, Y(y1), d0), side.at(u, Y(y1), d1), side.at(u, Y(y0), d1), side.at(u, Y(y0), d0)], [o, i, i, o], null, unit, [e0, e1, e1, e0].map((e) => [0.5, 0.5, e || 0]));
}
function hexa(b, P, col) { [[0, 1, 2, 3], [5, 4, 7, 6], [1, 5, 6, 2], [4, 0, 3, 7], [3, 2, 6, 7], [4, 5, 1, 0]].forEach((f) => quad(b, f.map((i) => P[i]), col)); }
function bar(b, side, a, c, y0, y1, d0, d1, col) { hexa(b, [side.at(a, y0, d0), side.at(c, y0, d0), side.at(c, y1, d0), side.at(a, y1, d0), side.at(a, y0, d1), side.at(c, y0, d1), side.at(c, y1, d1), side.at(a, y1, d1)], col); }
function box(b, x, y, z, w, h, d, col) {
  const X0 = x - w / 2, X1 = x + w / 2, Y0 = y - h / 2, Y1 = y + h / 2, Z0 = z - d / 2, Z1 = z + d / 2;
  hexa(b, [[X0, Y0, Z1], [X1, Y0, Z1], [X1, Y1, Z1], [X0, Y1, Z1], [X0, Y0, Z0], [X1, Y0, Z0], [X1, Y1, Z0], [X0, Y1, Z0]], col);
}
function limb(b, p, q, r0, r1, col) {
  const d = new THREE.Vector3().subVectors(q, p).normalize(), s = new THREE.Vector3(1, 0, 0.3).cross(d).normalize(), t = new THREE.Vector3().crossVectors(d, s), n = 6;
  const at = (c, r, i) => { const a = i / n * 6.2832; return [c.x + (s.x * Math.cos(a) + t.x * Math.sin(a)) * r, c.y + (s.y * Math.cos(a) + t.y * Math.sin(a)) * r, c.z + (s.z * Math.cos(a) + t.z * Math.sin(a)) * r]; };
  for (let i = 0; i < n; i++) quad(b, [at(p, r0, i), at(p, r0, i + 1), at(q, r1, i + 1), at(q, r1, i)], col);
}
function geometry(b) {
  const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute("position", f(b.p, 3)); g.setAttribute("normal", f(b.n, 3)); g.setAttribute("uv", f(b.uv, 2));
  g.setAttribute("color", f(b.c, 3)); g.setAttribute("aux", f(b.aux, 3)); g.setAttribute("unit", f(b.unit, 1));
  g.setIndex(b.i); return g;
}
/* პანორამა წრეს ოთხჯერ შემოუვლის: ერთ კადრში მხოლოდ ერთი მეოთხედი ჩანს, ამიტომ ქალაქი მკაფიოა და არ მეორდება */
function skyFn() {
  return `vec3 sky(vec3 d){ float u=atan(d.x,-d.z)/1.5707963+.405; float v=.515+asin(clamp(d.y,-1.,1.))/.8177; return textureLod(tSky, vec2(u, clamp(v,.01,.99)), 0.).rgb; }`;
}
/* ტრავერტინის ფილები: ნახატი, ფილის ტონი და ნაკერი მსოფლიო კოორდინატებში, ამიტომ ახლოდანაც მკვეთრია */
function slabFn() {
  return `float slab(vec3 w, vec3 n, vec2 size){ vec3 a=abs(n); vec2 q=a.y>.6?w.xz:(a.x>a.z?w.zy:w.xy);
      float grain=texture2D(tTrav, q*.42).g, wide=texture2D(tTrav, q.yx*.061).g;
      vec2 t=q/size; t.x+=.5*mod(floor(t.y),2.); vec2 id=floor(t), e=min(fract(t),1.-fract(t))*size, px=fwidth(q);
      float tone=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453);
      vec2 j=(1.-smoothstep(vec2(.005),vec2(.009)+px,e))*clamp(vec2(.016)/max(px,vec2(.001)),0.,1.);
      return (grain*.75+wide*.55)*(.93+tone*.14)*(1.-max(j.x,j.y)*.5); }`;
}

const PAVE = 76;
function grassTexture() {
  const c = document.createElement("canvas"), n = c.width = c.height = 1024, g = c.getContext("2d");
  g.fillStyle = "#2c3322"; g.fillRect(0, 0, n, n); g.lineCap = "round";
  for (let i = 0; i < 26000; i++) {
    const x = rnd() * n, y = rnd() * n, a = rnd() * 6.28, l = 4 + rnd() * 10, k = rnd();
    g.strokeStyle = `rgba(${66 + k * 66 | 0},${76 + k * 62 | 0},${42 + k * 34 | 0},${0.35 + k * 0.5})`; g.lineWidth = 1 + rnd() * 1.4;
    for (const ox of [0, x < 20 ? n : x > n - 20 ? -n : 0]) for (const oy of [0, y < 20 ? n : y > n - 20 ? -n : 0]) {
      g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
      if (!ox && !oy) break;
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/* მიწის ნიღაბი: წითელი ბილიკია, მწვანე სანათის შუქი, ლურჯი ჩრდილი შენობის ძირში */
function maskTexture() {
  const c = document.createElement("canvas"), n = c.width = c.height = 2048, g = c.getContext("2d"), m = n / PAVE, o = n / 2, E = HALF_D, W = HALF_W;
  g.fillStyle = "#000"; g.fillRect(0, 0, n, n); g.globalCompositeOperation = "lighter";
  g.save(); g.filter = "blur(34px)"; g.fillStyle = "#0000ff"; g.fillRect(o - (W + 0.8) * m, o - (E + 0.8) * m, (W * 2 + 1.6) * m, (E * 2 + 1.6) * m); g.restore();
  g.fillStyle = "#ff0000";
  const path = (x0, z0, x1, z1) => g.fillRect(o + x0 * m, o + z0 * m, (x1 - x0) * m, (z1 - z0) * m);
  path(-W - 6.4, -E - 6.6, W + 6.4, -E - 4.4); path(-W - 6.4, -E - 4.4, -W - 4.2, E + 3.2); path(W + 4.2, -E - 4.4, W + 6.4, E + 3.2);
  path(-W - 6.4, E + 3.2, W + 6.4, E + 7.4); path(-5.6, E, 5.6, E + 3.2); path(-3.6, E + 7.4, 3.6, PAVE / 2);
  const glow = (x, z, r, k, sx) => { g.save(); g.translate(o + x * m, o + z * m); g.scale(sx || 1, 1); const s = g.createRadialGradient(0, 0, 0, 0, 0, r * m); s.addColorStop(0, `rgba(0,255,0,${k})`); s.addColorStop(0.3, `rgba(0,255,0,${k * 0.45})`); s.addColorStop(1, "rgba(0,255,0,0)"); g.fillStyle = s; g.fillRect(-r * m, -r * m, r * 2 * m, r * 2 * m); g.restore(); };
  glow(0, E + 1.6, 6, 0.75, 1.6); LAMPS.forEach(([x, z]) => glow(x, z, 2.8, 0.7));
  return new THREE.CanvasTexture(c);
}

function greenery(pots) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"); g.scale(2, 2);
  for (let i = 0; i < 58; i++) {
    const r = Math.sqrt(rnd()) * 50, t = rnd() * 6.28, l = 6 + rnd() * 4.5, k = 135 + rnd() * 120 | 0;
    g.save(); g.translate(64 + Math.cos(t) * r, 64 + Math.sin(t) * r); g.rotate(rnd() * 6.28); g.fillStyle = `rgb(${k},${k},${k})`;
    g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.6, l, 0); g.quadraticCurveTo(0, l * 0.6, -l, 0); g.fill(); g.restore();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const P = [], N = [], U = [], C = [], I = [], wood = buffer(), o = new THREE.Object3D(), q = new THREE.Vector3(), col = new THREE.Color();
  /* ერთი ფოთლოვანი ფირფიტა. ნორმალი ვარჯის ცენტრიდან მიდის, ამიტომ მზე მთელ ვარჯს რბილად აშუქებს */
  const leaf = (x, y, z, s, nx, ny, nz, cr, cg, cb) => {
    const b = P.length / 3; o.position.set(x, y, z); o.rotation.set((rnd() - 0.5) * 2, rnd() * 6.28, rnd() * 6.28); o.scale.setScalar(s * (0.8 + rnd() * 0.5)); o.updateMatrix(); col.setRGB(cr, cg, cb, THREE.SRGBColorSpace);
    [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].forEach(([a, d]) => { q.set(a, d, 0).applyMatrix4(o.matrix); P.push(q.x, q.y, q.z); N.push(nx, ny, nz); U.push(a + 0.5, d + 0.5); C.push(col.r, col.g, col.b); });
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const OLIVE = [0.62, 0.66, 0.42], DEEP = [0.52, 0.58, 0.35], SAGE = [0.72, 0.74, 0.56], LAV = [0.58, 0.52, 0.62], STRAW = [0.74, 0.66, 0.44];
  const hedge = (x0, z0, x1, z1, h, depth, size, tone, accent, y0) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len * 16 * h * (small ? 0.7 : 1));
    for (let i = 0; i < n; i++) {
      const t = rnd(), bump = 0.74 + 0.26 * Math.sin(t * len * 1.7 + x0), k0 = Math.pow(rnd(), 0.6), w = (rnd() - 0.5) * 2, y = k0 * h * bump * (1 - w * w * 0.35);
      const nx = (z1 - z0) / len, nz = (x1 - x0) / len, k = 0.5 + 0.5 * k0, bloom = accent && k0 > 0.55 && Math.sin(t * len * 1.1) > 0.2 && rnd() > 0.5, a = bloom ? accent : tone;
      leaf(x0 + (x1 - x0) * t + nx * w * depth / 2, (y0 || 0) + y + 0.1, z0 + (z1 - z0) * t + nz * w * depth / 2, size * (bloom ? 0.62 : 0.9), nx * w, 0.75, nz * w, a[0] * k, a[1] * k, a[2] * k);
    }
  };
  const F = HALF_D + 1, S = HALF_W + 1, WHITE = [0.95, 0.92, 0.84];
  hedge(-20.4, F, -7.6, F, 1.3, 1.6, 0.75, OLIVE, WHITE); hedge(7.6, F, 20.4, F, 1.3, 1.6, 0.75, OLIVE, WHITE);
  hedge(-S, -8, -S, 8, 1.2, 1.4, 0.8, DEEP, WHITE); hedge(S, -8, S, 8, 1.2, 1.4, 0.8, DEEP, WHITE); hedge(-19, -F, 19, -F, 1.3, 1.4, 0.8, DEEP);
  hedge(-22, 16, -5.4, 16, 0.6, 1.3, 0.6, SAGE, LAV); hedge(5.4, 16, 22, 16, 0.6, 1.3, 0.6, SAGE, LAV);
  hedge(-4.6, 17, -4.6, 36, 0.6, 1.1, 0.6, SAGE, STRAW); hedge(4.6, 17, 4.6, 36, 0.6, 1.1, 0.6, SAGE, STRAW);
  const top = Y(99) + 0.35;
  [[-16.4, HALF_D - 0.4, 16.4, HALF_D - 0.4], [-16.4, 0.4 - HALF_D, 16.4, 0.4 - HALF_D], [0.4 - HALF_W, -6, 0.4 - HALF_W, 6], [HALF_W - 0.4, -6, HALF_W - 0.4, 6]].forEach((r) => hedge(...r, 0.8, 0.6, 0.55, OLIVE, null, top));

  const A = new THREE.Vector3(), B = new THREE.Vector3(), BARK = [0.16, 0.12, 0.085];
  const tree = (x, z, h, tone, cards, y0) => {
    y0 = y0 || 0; const fork = y0 + h * 0.34;
    A.set(x, y0, z); B.set(x + (rnd() - 0.5) * 0.3, fork, z + (rnd() - 0.5) * 0.3); limb(wood, A, B, h * 0.026, h * 0.018, BARK);
    /* ვარჯი სხვადასხვა ზომის გუნდებისგან: ქვემოთ განიერი, ზემოთ ვიწრო, ყოველ ხეს თავისი ტონი აქვს */
    const trunk = B.clone(), blobs = 17, hue = 0.88 + rnd() * 0.24, gold = (rnd() - 0.35) * 0.12, lean = rnd() * 6.28;
    for (let b = 0; b < blobs; b++) {
      const v = b / (blobs - 1), a = b * 2.4 + lean, spread = Math.sin((0.2 + v * 0.75) * Math.PI) * 0.3 * (0.6 + rnd() * 0.55), r = h * spread, cy = y0 + h * (0.4 + 0.5 * v + (rnd() - 0.5) * 0.07), R = h * (0.075 + 0.075 * rnd()) * (1.15 - v * 0.35), blob = hue * (0.9 + rnd() * 0.2);
      B.set(x + Math.cos(a) * r, cy, z + Math.sin(a) * r); if (b % 2) limb(wood, trunk, B, h * 0.01, h * 0.003, BARK);
      for (let i = 0; i < cards; i++) {
        const u = rnd() * 2 - 1, t = rnd() * 6.28, p = Math.sqrt(1 - u * u), d = R * (0.5 + 0.75 * rnd()), lx = B.x + p * Math.cos(t) * d * 1.15, ly = cy + u * d * 0.8, lz = B.z + p * Math.sin(t) * d * 1.15;
        q.set(lx - x, (ly - y0 - h * 0.55) * 1.1, lz - z); const deep = Math.min(1, q.length() / (h * 0.32)); q.normalize();
        q.set(q.x + p * Math.cos(t) * 0.7, q.y + u * 0.7, q.z + p * Math.sin(t) * 0.7).normalize();
        const k = blob * (0.42 + 0.38 * deep + 0.2 * Math.max(0, u));
        leaf(lx, ly, lz, h * 0.092, q.x, q.y + 0.2, q.z, (tone[0] + gold) * k, tone[1] * k, tone[2] * k);
      }
    }
  };
  const full = small ? 34 : 64;
  pots.forEach(([x, z]) => tree(x, z, 3.6, SAGE, full * 0.6, 0.6));
  [[-26, 15, 7], [26.5, 14, 7.4], [-30, 2, 8], [30.5, -1, 7.6], [-28, -14, 8], [28, -14, 8.4], [-12.5, 23, 5.4], [12.5, 23.5, 5.6], [-22, 26, 6.6], [22, 25, 6.4]].forEach(([x, z, h], i) => tree(x, z, h, i % 3 ? OLIVE : SAGE, full));
  /* შორეული ხეები პანორამის ბუჩქებს უერთდება */
  for (let i = 0; i < 34; i++) { const a = i / 34 * 6.2832 + rnd() * 0.12, r = 42 + rnd() * 15; if (Math.abs(Math.sin(a) * r) < 9 && Math.cos(a) > 0) continue; tree(Math.sin(a) * r, Math.cos(a) * r, 5.5 + rnd() * 3.5, i % 2 ? DEEP : OLIVE, full * 0.42); }

  /* ბუჩქების გუნდები ხეებთან, რომ გაზონი ცარიელი არ დარჩეს */
  [[-26, 14, 5], [27, 13, 5], [-31, 1, 6], [31, -2, 6], [-23, 26, 5], [23, 25, 5], [36, 14, 7], [-37, 12, 7], [35, 28, 6], [-35, 27, 6], [30, -15, 6], [-30, -16, 6], [44, 2, 8], [-45, -2, 8], [18, -24, 8], [-16, -25, 8], [2, -28, 8], [40, -18, 8], [-40, -20, 8]].forEach(([x, z, w], i) => {
    const a = rnd() * 3.14, dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2;
    hedge(x - dx, z - dz, x + dx, z + dz, 0.9 + rnd() * 0.7, 3, 0.85, i % 2 ? DEEP : SAGE, i % 3 === 0 ? LAV : i % 3 === 1 ? STRAW : WHITE);
  });

  const geo = new THREE.BufferGeometry();
  [["position", P, 3], ["normal", N, 3], ["uv", U, 2], ["color", C, 3]].forEach(([n, a, s]) => geo.setAttribute(n, new THREE.Float32BufferAttribute(a, s))); geo.setIndex(I);
  const mat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=diffuseColor.rgb*vec3(.5,.46,.3);"); };
  const leaves = new THREE.Mesh(geo, mat), trunks = new THREE.Mesh(geometry(wood), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 }));
  const all = new THREE.Group();
  [leaves, trunks].forEach((m) => { m.castShadow = m.receiveShadow = true; all.add(m); });
  return all;
}
