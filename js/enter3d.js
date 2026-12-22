/* SAVANE: ბინაში შესვლა. კედლები, ავეჯი და მცენარეები თავად გეგმის სურათიდან იზრდება, კამერა აივნიდან შემოდის,
   ზემოთ ადის და ბინა ისევ გეგმად იქცევა. იტვირთება მხოლოდ ბინის არჩევისას (იხ. js/app.js). */
import * as THREE from "three";
import WALLS from "./plan-walls.js";

const S = 180, HIGH = 2.6;                          // პიქსელი ერთ მეტრში, კედლის სიმაღლე
/* box: x0, y0, x1, y1, სიმაღლე.  disc: x, y, რადიუსი, სიმაღლე, მეორე რადიუსი.  ყველაფერი დიდი გეგმის პიქსელებშია */
const HOMES = {
  1: {
    w: 1640, h: 1856, door: 550, room: [480, 760],
    box: [[188, 582, 360, 1018, .42], [360, 582, 522, 736, .42], [190, 598, 246, 1005, .74], [215, 584, 358, 625, .74], [796, 615, 880, 1012, .45], [845, 680, 855, 942, 1.2], [1095, 625, 1500, 1005, .5], [1492, 625, 1514, 1005, 1.05], [1410, 517, 1506, 625, .5], [1410, 1008, 1506, 1120, .5], [1120, 1220, 1540, 1330, 2.1], [154, 1445, 260, 1738, .9], [260, 1625, 650, 1738, .9], [650, 1517, 694, 1738, 2.2], [1160, 1360, 1373, 1455, .85], [1290, 1625, 1358, 1738, .42], [1133, 1665, 1245, 1738, .85]],
    disc: [[518, 880, 70, .38], [372, 1275, 100, .75], [297, 1200, 42, .46], [448, 1200, 42, .46], [297, 1352, 42, .46], [448, 1352, 42, .46], [1130, 228, 61, .7], [1020, 243, 48, .45], [1233, 243, 48, .45]],
    green: [[125, 95, 405, 365], [1275, 25, 1535, 260], [175, 432, 352, 580], [786, 495, 876, 592]],
    rail: [[108, 98, 1540, 98], [108, 98, 108, 200]], glass: [[246, 400, 857, 400], [930, 400, 1415, 400]]
  },
  2: {
    w: 2048, h: 1746, door: 480, room: [500, 800],
    box: [[218, 546, 370, 970, .42], [326, 506, 557, 657, .42], [226, 572, 276, 935, .74], [238, 552, 330, 592, .74], [238, 922, 364, 962, .62], [765, 588, 837, 977, .45], [794, 650, 804, 912, 1.2], [1000, 583, 1300, 890, .5], [1300, 588, 1318, 884, 1.05], [1238, 882, 1310, 962, .5], [1016, 1069, 1330, 1147, 2.1], [1356, 588, 1388, 952, .45], [1564, 586, 1920, 932, .5], [1916, 590, 1930, 925, 1.05], [1852, 507, 1928, 595, .5], [1852, 926, 1928, 1015, .5], [1564, 1148, 1930, 1223, 2.1], [326, 1189, 469, 1326, .75], [134, 1383, 221, 1535, .9], [134, 1535, 612, 1637, .9], [612, 1453, 654, 1640, 2.2], [912, 1333, 980, 1637, 2.2], [1048, 1573, 1154, 1635, .85], [1497, 1573, 1604, 1635, .85], [1200, 1545, 1260, 1635, .42], [1650, 1545, 1708, 1635, .42], [1573, 1246, 1702, 1308, .85]],
    disc: [[501, 793, 79, .38], [563, 948, 58, .5], [326, 1257, 68.5, .75], [469, 1257, 68.5, .75], [316, 1184, 36, .46], [397, 1184, 36, .46], [479, 1184, 36, .46], [316, 1334, 36, .46], [397, 1334, 36, .46], [479, 1334, 36, .46], [250, 1257, 38, .46], [545, 1257, 38, .46], [581, 218, 53, .7], [466, 248, 48, .45], [699, 246, 48, .45]],
    green: [[105, 25, 412, 262], [1550, 75, 1930, 320], [118, 400, 328, 560], [870, 455, 966, 555], [1205, 435, 1310, 550], [1362, 455, 1468, 560], [145, 982, 238, 1070]],
    rail: [[100, 128, 1930, 128]], glass: [[145, 380, 813, 380], [895, 380, 1303, 380], [1366, 380, 1850, 380]]
  },
  3: {
    w: 2150, h: 1502, door: 1700, room: [1700, 700],
    box: [[1450, 400, 1592, 773, .42], [1592, 400, 1770, 536, .42], [1458, 420, 1508, 765, .74], [1480, 404, 1662, 455, .74], [1491, 1126, 1840, 1218, .92], [1342, 1352, 1870, 1420, .9], [1870, 1352, 2060, 1420, 2.2], [1253, 996, 1322, 1240, 2.2], [100, 430, 370, 670, .5], [683, 430, 925, 630, .5], [1055, 430, 1292, 630, .5], [90, 430, 102, 670, 1.05], [92, 353, 152, 430, .5], [92, 672, 152, 750, .5], [884, 377, 935, 430, .5], [884, 630, 935, 690, .5], [1250, 377, 1302, 430, .5], [1250, 630, 1302, 690, .5], [702, 790, 933, 860, 2.1], [1087, 790, 1300, 860, 2.1], [66, 768, 140, 895, 2.1], [330, 918, 398, 1240, 2.1], [562, 1015, 625, 1240, 2.1], [398, 1178, 560, 1240, 1.1], [496, 428, 540, 765, .45], [888, 1015, 974, 1210, .55], [750, 1168, 884, 1224, .85], [64, 915, 133, 1095, .85], [683, 1150, 720, 1224, .42], [1072, 1150, 1168, 1222, .85]],
    disc: [[1723, 665, 70, .38], [1872, 763, 50, .5], [1847, 964, 110, .75, 61], [1777, 902, 26, .46], [1846, 898, 26, .46], [1915, 902, 26, .46], [1728, 967, 24, .46], [1966, 965, 24, .46], [1780, 1028, 26, .46], [1846, 1032, 26, .46], [1914, 1028, 26, .46], [1545, 1113, 26, .65], [1622, 1113, 26, .65], [1697, 1113, 26, .65], [1833, 165, 77, .72, 55], [1790, 110, 26, .45], [1875, 110, 26, .45], [1743, 170, 26, .45], [1922, 170, 26, .45], [1790, 226, 26, .45], [1873, 226, 26, .45]],
    green: [[388, 130, 575, 248], [858, 140, 1126, 240], [1214, 30, 1378, 155], [1970, 40, 2092, 222], [456, 345, 524, 420], [568, 340, 648, 428], [1338, 340, 1416, 425], [1985, 1100, 2082, 1252]],
    rail: [[380, 140, 1210, 140], [1210, 140, 1210, 42], [1210, 42, 2100, 42], [2100, 42, 2100, 250], [380, 140, 380, 260]], glass: [[235, 290, 508, 290], [590, 290, 883, 290], [997, 290, 1255, 290], [1378, 290, 2012, 290]]
  }
};

/* ამზადებს სცენას. rect: სად უნდა დაჯდეს გეგმა ბოლო კადრში (ეკრანის პიქსელებში) */
export async function prepare({ beds, img, host, rect }) {
  const P = HOMES[beds], W = P.w, H = P.h, x = (p) => (p - W / 2) / S, z = (p) => (p - H / 2) / S;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight);
  host.appendChild(renderer.domElement);
  const map = await new THREE.TextureLoader().loadAsync(img + "plan-" + beds + "br-2x.webp");
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene(), up = new THREE.Group(), camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.08, 200);
  const dusk = new THREE.Color("#D9CBB6"), paper = new THREE.Color("#F6F3ED");
  scene.background = dusk.clone(); scene.add(up);

  const mesh = (b, o) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(b.t, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o }));
  };
  const buf = () => ({ p: [], t: [], c: [], i: [] });
  /* ოთხკუთხედი: წერტილები, სურათის კოორდინატები (გეგმის პიქსელებში) და ფერი ზედა და ქვედა კიდეზე */
  function quad(b, pts, uv, low, top) {
    const n = b.p.length / 3;
    pts.forEach((q, k) => { b.p.push(...q); b.t.push(uv[k][0] / W, 1 - uv[k][1] / H); b.c.push(...(k < 2 ? low : top)); });
    b.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const col = (hex, k) => { const c = new THREE.Color(hex).multiplyScalar(k); return [c.r, c.g, c.b]; };
  const grey = (k) => [k, k, k];

  /* იატაკი: თავად გეგმა, კიდეებზე ფურცელში გამქრალი */
  const fade = document.createElement("canvas"); fade.width = fade.height = 256;
  const f = fade.getContext("2d"), px = f.createImageData(256, 256);
  for (let i = 0; i < 65536; i++) { const u = i % 256, v = i >> 8, e = Math.min(1, Math.min(u, 255 - u, v, 255 - v) / 5); px.data.set([e * 255, e * 255, e * 255, 255], i * 4); }
  f.putImageData(px, 0, 0);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W / S, H / S), new THREE.MeshBasicMaterial({ map, alphaMap: new THREE.CanvasTexture(fade), transparent: true }));
  floor.rotation.x = -Math.PI / 2; floor.renderOrder = -1; scene.add(floor);

  /* კედლები: ღია ბათქაში, ზემოთ კი გეგმის მუქი ჭრილი */
  const walls = buf(), O = [[0, 0], [0, 0], [0, 0], [0, 0]], cut = col("#36312A", 1);
  WALLS[beds].forEach(([a, b, c, d]) => {
    const X0 = x(a), X1 = x(c), Z0 = z(b), Z1 = z(d), side = (p, q, k) => quad(walls, [[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], HIGH, q[1]], [p[0], HIGH, p[1]]], O, col("#DCCDB8", k * 0.72), col("#EADFCF", k));
    side([X0, Z0], [X1, Z0], 0.86); side([X0, Z1], [X1, Z1], 1); side([X0, Z0], [X0, Z1], 0.8); side([X1, Z0], [X1, Z1], 0.92);
    quad(walls, [[X0, HIGH, Z1], [X1, HIGH, Z1], [X1, HIGH, Z0], [X0, HIGH, Z0]], O, cut, cut);
  });
  up.add(mesh(walls, {}));

  /* ავეჯი: ზემოდან ფოტოა, გვერდები მისივე კიდის ფერს იღებს */
  const things = buf(), IN = 9;
  P.box.forEach(([a, b, c, d, h]) => {
    const e = Math.min(IN, (c - a) / 3, (d - b) / 3), side = (p, q, u, v, k) => quad(things, [[x(p[0]), 0, z(p[1])], [x(q[0]), 0, z(q[1])], [x(q[0]), h, z(q[1])], [x(p[0]), h, z(p[1])]], [u, v, v, u], grey(k * 0.6), grey(k));
    side([a, b], [c, b], [a + e, b + e], [c - e, b + e], 0.72); side([a, d], [c, d], [a + e, d - e], [c - e, d - e], 0.86);
    side([a, b], [a, d], [a + e, b + e], [a + e, d - e], 0.68); side([c, b], [c, d], [c - e, b + e], [c - e, d - e], 0.8);
    quad(things, [[x(a), h, z(d)], [x(c), h, z(d)], [x(c), h, z(b)], [x(a), h, z(b)]], [[a, d], [c, d], [c, b], [a, b]], grey(1), grey(1));
  });
  P.disc.forEach(([cx, cy, r, h, r2 = r]) => {
    const N = 28, at = (i, k = 1) => [cx + Math.cos(i / N * 2 * Math.PI) * r * k, cy + Math.sin(i / N * 2 * Math.PI) * r2 * k];
    for (let i = 0; i < N; i++) {
      const p = at(i), q = at(i + 1), u = at(i, 0.88), v = at(i + 1, 0.88), k = 0.76 + 0.12 * Math.sin((i + 0.5) / N * 2 * Math.PI);
      quad(things, [[x(p[0]), h > 0.6 ? h - 0.06 : 0.02, z(p[1])], [x(q[0]), h > 0.6 ? h - 0.06 : 0.02, z(q[1])], [x(q[0]), h, z(q[1])], [x(p[0]), h, z(p[1])]], [u, v, v, u], grey(k * 0.7), grey(k));
      quad(things, [[x(cx), h, z(cy)], [x(p[0]), h, z(p[1])], [x(q[0]), h, z(q[1])], [x(cx), h, z(cy)]], [[cx, cy], p, q, [cx, cy]], grey(1), grey(1));
    }
  });
  up.add(mesh(things, { map }));

  /* მცენარეები: სურათის მწვანე ნაწილი რამდენიმე ფენად, ამიტომ მოცულობა აქვს */
  const cv = document.createElement("canvas"); cv.width = W / 2; cv.height = H / 2;
  const g = cv.getContext("2d", { willReadFrequently: true }), leaves = buf();
  P.green.forEach(([a, b, c, d], n) => {
    const w = (c - a) / 2 | 0, h = (d - b) / 2 | 0;
    g.drawImage(map.image, a, b, w * 2, h * 2, a / 2 | 0, b / 2 | 0, w, h);
    const q = g.getImageData(a / 2 | 0, b / 2 | 0, w, h);
    for (let i = 0; i < q.data.length; i += 4) q.data[i + 3] = q.data[i + 1] > q.data[i + 2] * 1.32 && q.data[i + 1] > q.data[i] * 0.93 ? 255 : 0;
    g.putImageData(q, a / 2 | 0, b / 2 | 0);
    const mx = (a + c) / 2, my = (b + d) / 2, tall = b < 280 ? 0.95 : 0.8;
    for (let i = 0; i < 20; i++) {
      const y = tall * (0.16 + i / 19 * 0.84), k = 0.62 + 0.4 * Math.sin((0.2 + i / 19 * 0.8) * 2.2), s = 0.42 + i / 19 * 0.58, X = (p) => x(mx + (p - mx) * k), Z = (p) => z(my + (p - my) * k);
      quad(leaves, [[X(a), y, Z(d)], [X(c), y, Z(d)], [X(c), y, Z(b)], [X(a), y, Z(b)]], [[a, d], [c, d], [c, b], [a, b]], grey(s), grey(s));
    }
  });
  const leaf = new THREE.CanvasTexture(cv); leaf.colorSpace = THREE.SRGBColorSpace;
  up.add(mesh(leaves, { map: leaf, alphaTest: 0.5 }));

  /* აივნის მოაჯირი და ვიტრაჟი */
  const panes = buf(), bars = buf(), bronze = col("#4A3A2A", 1);
  const plate = (b, [a, c, d, e], y0, y1, c0) => quad(b, [[x(a), y0, z(c)], [x(d), y0, z(e)], [x(d), y1, z(e)], [x(a), y1, z(c)]], O, c0, c0);
  P.rail.forEach((r) => { plate(panes, r, 0.05, 1.02, grey(1)); plate(bars, r, 1.02, 1.07, bronze); });
  P.glass.forEach((r) => {
    plate(panes, r, 0.05, 2.45, grey(1)); plate(bars, r, 2.42, HIGH, bronze);
    const n = Math.round((r[2] - r[0]) / 210); for (let i = 0; i <= n; i++) { const m = r[0] + (r[2] - r[0]) * i / n; if (Math.abs(m - P.door) > 60) plate(bars, [m - 4, r[1], m + 4, r[3]], 0, 2.45, bronze); }
  });
  up.add(mesh(bars, {}), mesh(panes, { transparent: true, opacity: 0.13, depthWrite: false }));

  /* კამერის გზა: აივანი, მისაღები, აწევა მოტრიალებით, ზემოდან ხედი */
  const END = 24, far = (H / S) * (innerHeight / rect.height) / (2 * Math.tan(END * Math.PI / 360));
  const dx = -(rect.left + rect.width / 2 - innerWidth / 2) / rect.height * H / S, dz = -(rect.top + rect.height / 2 - innerHeight / 2) / rect.height * H / S;
  const mid = Math.max(9.5, far * 0.7), near = z(P.glass[0][1]), wide = innerHeight > innerWidth ? 70 : 53;
  const KEY = [
    /* დრო, კუთხე, დახრა, მანძილი, სამიზნე x y z, ხედვის კუთხე */
    [0, Math.PI, 1.44, 4.6, x(P.door), 1.35, near + 1.2, wide],
    [0.34, Math.PI * 0.98, 1.24, 4.2, x(P.room[0]), 0.95, near + 6.2, wide + 3],
    [0.5, Math.PI * 0.84, 0.72, 6.8, x(P.room[0]) * 0.8, 0.4, near + 5, wide],
    [0.72, Math.PI * 0.44, 0.56, mid, x(P.room[0]) * 0.3, 0, 0.3, 40],
    [1, 0, 0.0005, far, dx, 0, dz, END]
  ];
  const slope = KEY.map((k, i) => k.map((v, j) => (i === 0 ? (KEY[1][j] - v) / KEY[1][0] : i === KEY.length - 1 ? 0 : (KEY[i + 1][j] - KEY[i - 1][j]) / (KEY[i + 1][0] - KEY[i - 1][0]))));
  function at(t) {
    let i = 0; while (i < KEY.length - 2 && t > KEY[i + 1][0]) i++;
    const a = KEY[i], b = KEY[i + 1], d = b[0] - a[0], s = (t - a[0]) / d, s2 = s * s, s3 = s2 * s;
    return a.map((v, j) => v * (2 * s3 - 3 * s2 + 1) + slope[i][j] * d * (s3 - 2 * s2 + s) + b[j] * (3 * s2 - 2 * s3) + slope[i + 1][j] * d * (s3 - s2));
  }
  const smooth = (a, b, t) => { const s = Math.min(1, Math.max(0, (t - a) / (b - a))); return s * s * (3 - 2 * s); };
  const aim = new THREE.Vector3();
  function draw(t) {
    const [, th, ph, r, tx, ty, tz, fov] = at(t);
    aim.set(tx, ty, tz); camera.position.setFromSphericalCoords(r, Math.max(0.0005, ph), th).add(aim); camera.lookAt(aim);
    camera.fov = fov; camera.updateProjectionMatrix();
    up.scale.y = Math.max(0.0008, 1 - smooth(0.74, 0.97, t));
    scene.background.lerpColors(dusk, paper, smooth(0.12, 0.5, t));
    renderer.render(scene, camera);
  }
  draw(0);
  let alive = true;
  return {
    draw,
    play(time) {
      return new Promise((done) => {
        let from = 0;
        (function frame(now) {
          if (!alive) return;
          if (now && !from) from = now;
          const t = now ? Math.min(1, (now - from) / time) : 0;
          draw(t); if (t < 1) requestAnimationFrame(frame); else done();
        })();
      });
    },
    stop() { alive = false; renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); }
  };
}
