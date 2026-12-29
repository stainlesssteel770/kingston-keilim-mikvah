/* The 3D model. Sizes are in feet: x = along the front wall, y = into the building, z = up.
   Everything is tied to a building step, so the money decides what stands there.
   ease-in parts:  part(step, share, object, how)   appears once that share of the step is paid
   growing parts:  grow(step, from, to, fn)         fn gets 0..1 as the money for that step comes in */
function MikvahModel(canvas, STEPS, covered = () => 0) {      // covered = how many pixels at the right are behind the giving card
  THREE.ColorManagement.legacyMode = false;                // read the color codes as people see them
  const T = THREE, rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
  const gl = new T.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  gl.outputEncoding = T.sRGBEncoding; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), R = new T.Group(); R.rotation.x = -Math.PI / 2; scene.add(R);
  const cam = new T.PerspectiveCamera(38, 1, .5, 900), P = (x, y, z) => new T.Vector3(x, z, -y);
  const ctl = new T.OrbitControls(cam, canvas);
  Object.assign(ctl, {enableDamping: true, dampingFactor: .08, enablePan: false, enableZoom: false, minDistance: 7, maxDistance: 90, maxPolarAngle: 1.53});
  let dirty = 3, snap = false;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- surfaces ---------- */
  function tex(size, feet, draw, linear) {
    const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / feet, 1 / feet); t.anisotropy = 8;
    if (!linear) t.encoding = T.sRGBEncoding; return t;
  }
  const speck = (g, s, n, lo, hi, r0, r1, a) => { for (let i = 0; i < n; i++) { const v = lo + rnd() * (hi - lo) | 0, r = r0 + rnd() * (r1 - r0), x = rnd() * s, y = rnd() * s; g.fillStyle = `rgba(${v},${v},${v},${a})`; for (const dx of [0, s, -s]) for (const dy of [0, s, -s]) { if (x + dx < -r || x + dx > s + r || y + dy < -r || y + dy > s + r) continue; g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill(); } } };
  const fill = (g, s, c) => { g.fillStyle = c; g.fillRect(0, 0, s, s); };
  const rough = tex(256, 1.6, (g, s) => { fill(g, s, '#808080'); speck(g, s, 2600, 60, 200, 1, 4, .35); }, true);
  const mottle = tex(512, 14, (g, s) => { fill(g, s, '#f4f4f4'); speck(g, s, 500, 205, 255, 14, 60, .12); speck(g, s, 5000, 190, 255, .6, 1.6, .3); });
  const stones = tex(512, 6, (g, s) => { fill(g, s, '#d8d8d8'); speck(g, s, 300, 150, 255, 14, 50, .12); speck(g, s, 9000, 110, 255, .7, 2.4, .4); });
  const soilT = tex(512, 5, (g, s) => { fill(g, s, '#dcdcdc'); speck(g, s, 260, 120, 255, 12, 44, .16); speck(g, s, 3400, 90, 255, .8, 4, .4); });
  const wood = tex(256, 4, (g, s) => { fill(g, s, '#f2f2f2'); for (let i = 0; i < 150; i++) { const v = 170 + rnd() * 80 | 0; g.strokeStyle = `rgba(${v},${v * .92 | 0},${v * .8 | 0},.5)`; g.lineWidth = 1 + rnd() * 2; const y = rnd() * s; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(s * .3, y + 5, s * .6, y - 5, s, y); g.stroke(); } });
  const sideT = tex(128, 2.4, (g, s) => { for (let k = 0; k < 4; k++) { const l = g.createLinearGradient(0, k * s / 4, 0, (k + 1) * s / 4); l.addColorStop(0, '#fff'); l.addColorStop(.86, '#f0f0f0'); l.addColorStop(1, '#8a8a8a'); g.fillStyle = l; g.fillRect(0, k * s / 4, s, s / 4 + 1); } });
  const meshT = tex(128, 1, (g, s) => { fill(g, s, '#3f7fa0'); g.strokeStyle = '#d9e9ee'; g.lineWidth = 3; for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(k * s / 8, 0); g.lineTo(k * s / 8, s); g.moveTo(0, k * s / 8); g.lineTo(s, k * s / 8); g.stroke(); } });
  // rows of shingles: ROW feet of each row stay visible, every row shifted by half a shingle
  const ROW = 2 / 3, shingleT = tex(768, 4, (g, s) => { for (let r = 0; r < 6; r++) for (let k = -1; k < 5; k++) { const v = 196 + rnd() * 59 | 0, x = r * s / 6, y = (k + (r % 2) / 2) * s / 4; g.fillStyle = `rgb(${v},${v - 3},${v - 8})`; g.fillRect(x, y, s / 6 + 1, s / 4); g.fillStyle = '#4a4a4a'; g.fillRect(x + s / 24, y, s / 8, 5); g.fillRect(x + s / 6 - 7, y, 7, s / 4); } speck(g, s, 7000, 110, 255, .5, 1.5, .28); });
  const graniteT = tex(512, 2, (g, s) => { fill(g, s, '#d5d5d5'); speck(g, s, 5000, 60, 255, .8, 3, .5); }), gravelT = tex(512, 3, (g, s) => { fill(g, s, '#8c8c8c'); speck(g, s, 2600, 150, 255, 5, 12, .8); });
  const M = (color, roughness = .8, o = {}) => new T.MeshStandardMaterial({color, roughness, ...o});
  const m = {
    stucco: M('#d9caaf', .95, {map: mottle, bumpMap: rough, bumpScale: .05}), fresh: M('#e6d8bd', .95, {map: mottle, bumpMap: rough, bumpScale: .05}), stripe: M('#2f4260', .85, {bumpMap: rough, bumpScale: .04}),
    siding: M('#e9dfcb', .75, {map: sideT}), white: M('#eeebe4', .5), roof: M('#6d6f72', .85, {map: mottle}), oldroof: M('#8b8883', .95, {map: shingleT}), shingle: M('#777a7c', .92, {map: shingleT, bumpMap: rough, bumpScale: .03}), pvc: M('#f4f4f1', .35, {side: T.DoubleSide}), granite: M('#6b7074', .3, {map: graniteT}), stone: M('#b9b5ab', 1, {map: gravelT, bumpMap: gravelT, bumpScale: .06}),
    asph: M('#6f6c69', .97, {map: stones, bumpMap: rough, bumpScale: .03}), newasph: M('#4b4b4d', .9, {map: stones, bumpMap: rough, bumpScale: .03}), soil: M('#8a6443', 1, {map: soilT, bumpMap: rough, bumpScale: .09}),
    slab: M('#a7a29a', .9, {map: mottle}), conc: M('#98958e', .82, {map: mottle, bumpMap: rough, bumpScale: .015}), wet: M('#97958f', .5, {map: mottle}), hatch: M('#b98352', .95, {bumpMap: rough, bumpScale: .03}),
    ply: M('#d8a968', .8, {map: wood}), stud: M('#e2bd85', .85, {map: wood}), rebar: M('#8a4a30', .6, {metalness: .55}), steel: M('#c4cacd', .32, {metalness: .85}), lvl: M('#c98f4e', .7, {map: wood}),
    membrane: M('#fff', .7, {map: meshT}), dark: M('#23282b', .4, {metalness: .5}), black: M('#17191b', .35), sill: M('#ece8df', .25), door: M('#1f5a60', .4), canvas: M('#1c666c', .85, {side: T.DoubleSide}), cream: M('#f3ead6', .6),
    paint: M('#f1f0ea', .7), orange: M('#e2652a', .7), string: new T.MeshBasicMaterial({color: '#f08a3c'}), skip: M('#59605c', .55, {metalness: .2}), inner: M('#efe9dd', .8), epoxy: M('#c9cfcd', .22), teal: M('#1f7f88', .45), copper: M('#c56b41', .28, {metalness: .85}),
    glass: new T.MeshStandardMaterial({color: '#dcebec', roughness: .06, metalness: .1, transparent: true, opacity: .22, depthWrite: false}), pencil: new T.MeshBasicMaterial({color: '#17627a'}), cut: new T.MeshBasicMaterial({color: '#2a2320'}), wash: new T.MeshBasicMaterial({color: '#8fc6d6', transparent: true, opacity: .3, depthWrite: false}), dust: new T.MeshBasicMaterial({color: '#e9dfcb', transparent: true, opacity: .5, depthWrite: false}), paper: M('#f7f5ee', .9), leaf: M('#5d7a4e', 1), trunk: M('#5b4937', 1), dimglass: M('#1a232b', .15, {metalness: .3})
  };
  const lamp = c => new T.MeshBasicMaterial({color: c});

  /* ---------- shapes ---------- */
  function add(g, mat, parent, shadow = true) { const o = new T.Mesh(g, mat); o.castShadow = shadow; o.receiveShadow = true; (parent || R).add(o); return o; }
  // the pivot is the low corner, so a box can grow along any side
  function box(x0, x1, y0, y1, z0, z1, mat, parent, shadow) {
    const a = x1 - x0, b = y1 - y0, c = z1 - z0, g = new T.BoxGeometry(a, b, c), u = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
    for (let i = 0; i < u.count; i++) { const X = p.getX(i) + (x0 + x1) / 2, Y = p.getY(i) + (y0 + y1) / 2, Z = p.getZ(i) + (z0 + z1) / 2; Math.abs(n.getX(i)) > .5 ? u.setXY(i, Y, Z) : Math.abs(n.getY(i)) > .5 ? u.setXY(i, X, Z) : u.setXY(i, X, Y); }
    g.translate(a / 2, b / 2, c / 2); const o = add(g, mat, parent, shadow); o.position.set(x0, y0, z0); return o;
  }
  // a flat outline in x and z, pushed along y
  function prism(pts, y0, y1, mat, parent) { const g = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), {depth: y1 - y0, bevelEnabled: false}); g.rotateX(Math.PI / 2); const o = add(g, mat, parent); o.position.y = y1; return o; }
  function rod(a, b, r, mat, parent, seg = 10) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), o = add(new T.CylinderGeometry(r, r, d.length(), seg), mat, parent); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return o; }
  function lathe(pts, mat, x, y, z, parent, seg = 32) { const g = new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg); g.rotateX(Math.PI / 2); const o = add(g, mat, parent); o.position.set(x, y, z); return o; }
  const group = parent => { const g = new T.Group(); (parent || R).add(g); return g; };
  const clamp = v => Math.max(0, Math.min(1, v)), smooth = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;

  /* ---------- tying things to the money ---------- */
  const growing = [], parts = [], prog = STEPS.map(() => 0);           // prog[1] is step 2
  const grow = (step, a, b, fn) => growing.push({step: step - 1, a, b, fn, last: -1});
  const HOW = {
    drop: (o, v) => { o.position.z = o.userData.z + (1 - smooth(v)) * 5; }, rise: (o, v) => { o.position.z = o.userData.z - (1 - smooth(v)) * 4; }, fade: (o, v) => { o.scale.setScalar(Math.max(.001, smooth(v))); },
    push: (o, v) => { o.position.y = o.userData.y - (1 - smooth(v)) * 5; }, side: (o, v) => { o.position.x = o.userData.x + (1 - smooth(v)) * 6; }, plain: () => {}
  };
  // from: when it comes. until: when it goes again
  function part(step, at, o, how = 'drop', until) { Object.assign(o.userData, {x: o.position.x, y: o.position.y, z: o.position.z}); parts.push({from: step - 1 + at, until: until || 99, o, fn: typeof how === 'function' ? how : HOW[how], v: 0, last: -1}); o.visible = false; return o; }

  // things that move by themselves while they stand there (a turning blade); each returns true while it moves
  const live = [];
  // Materials first: the thing arrives at share a and waits on the ground, then at share b it goes into place.
  // c = the point it turns around, d = how far from its place it waits, turn = how it lies there
  function lay(step, a, b, o, c, d, turn = [0, 0, 0], until, arc = 1.2) {
    const outer = group(o.parent), q = new T.Quaternion(), e = new T.Euler(), v3 = new T.Vector3(); outer.add(o); part(step, a, outer, 'drop', until);
    const put = k => { const j = 1 - k; q.setFromEuler(e.set(turn[0] * j, turn[1] * j, turn[2] * j)); o.quaternion.copy(q); v3.set(...c).applyQuaternion(q); o.position.set(c[0] + d[0] * j - v3.x, c[1] + d[1] * j - v3.y, c[2] + d[2] * j - v3.z + arc * Math.sin(Math.PI * k)); };
    put(0); parts.push({from: step - 1 + b, until: 99, o, v: 0, last: -1, keep: true, secs: 1.3, fn: (_, v) => put(smooth(v))}); return outer;
  }
  // A stack that shrinks as its pieces are used: piece i lies there from share a until used[i]
  const stack = (step, a, used, bx, mat, parent) => used.forEach((u, i) => { const n = used.length - 1 - i, h = bx[5]; part(step, a, box(bx[0] + (n % 3) * .06, bx[1] + (n % 3) * .06, bx[2] + (n % 2) * .07, bx[3] + (n % 2) * .07, bx[4] + n * h, bx[4] + n * h + h * .86, mat, parent), 'drop', step - 1 + u); });
  // A clean pencil sketch on a wall, drawn stroke by stroke while the money for it comes in. strokes: lists of [along, up]
  const onSide = () => { const g = group(); g.position.set(12, 0, 0); g.rotation.z = Math.PI / 2; return g; };
  function sketch(step, a, b, strokes, o = {}) {
    const g = group(o.parent), w = o.w || .085, segs = []; let len = 0; part(step, a, g, 'plain', o.until);
    for (const s of strokes) for (let i = 1; i < s.length; i++) { const [u0, z0] = s[i - 1], [u1, z1] = s[i], l = Math.hypot(u1 - u0, z1 - z0), q = group(g); q.position.set(u0, o.y || -.05, z0); q.rotation.y = -Math.atan2(z1 - z0, u1 - u0); box(-w / 2, l + w / 2, -.012, .012, -w / 2, w / 2, o.mat || m.pencil, q, false); segs.push([q, len, l]); len += l; }
    grow(step, a, b, p => { for (const [q, f, l] of segs) { const k = clamp((p * len - f) / l); q.visible = k > 0; q.scale.x = Math.max(.001, k); } });
    if (o.tint) for (const t of o.tint) { const f = box(t[0], t[1], (o.y || -.05) + .02, (o.y || -.05) + .025, t[2], t[3], m.wash, g, false); f.receiveShadow = false; parts.push({from: step - 1 + b, until: 99, o: f, v: 0, last: -1, fn: () => {}}); f.visible = false; }
    return g;
  }
  const rect = (a, b, c, d, x = .1) => [[[a - x, d], [b + x, d]], [[b, d + x], [b, c - x]], [[b + x, c], [a - x, c]], [[a, c - x], [a, d + x]]];
  // A saw that follows a line on the wall and leaves a dark cut behind it
  function saw(step, a, b, line, o = {}) {
    sketch(step, a, b, [line], {...o, y: -.06, mat: m.cut, w: .11});
    const g = group(o.parent), t = group(g), head = group(t); g.visible = false;
    const disc = add(new T.CylinderGeometry(.78, .78, .05, 30), m.steel, head); disc.rotation.z = Math.PI / 2; for (let i = 0; i < 10; i++) { const k = i * Math.PI / 5, n = box(-.04, .04, -.07, .07, -.07, .07, m.dark, head); n.position.set(-.04, .74 * Math.cos(k) - .07, .74 * Math.sin(k) - .07); }
    box(-.28, .28, -1.75, -.55, -.3, .42, m.orange, t); box(-.2, .2, -2.3, -1.7, -.18, .2, m.black, t); rod([-.22, -1.2, .4], [-.22, -1.2, .95], .05, m.black, t); rod([.22, -1.2, .4], [.22, -1.2, .95], .05, m.black, t); rod([-.22, -1.2, .95], [.22, -1.2, .95], .06, m.black, t); box(-.1, .1, -.75, .1, .35, .92, m.dark, t);
    const dust = []; for (let i = 0; i < 16; i++) { const d = add(new T.IcosahedronGeometry(1, 1), m.dust, g, false); d.receiveShadow = false; dust.push([d, i / 16, rnd() - .5, rnd()]); }
    let on = false; const L = []; let len = 0; for (let i = 1; i < line.length; i++) { const l = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); L.push([line[i - 1], line[i], len, l]); len += l; }
    grow(step, a, b, p => { on = p > 0 && p < 1; g.visible = on; const at = p * len, s = L.find(q => at <= q[2] + q[3]) || L[L.length - 1], k = clamp((at - s[2]) / s[3]); g.position.set(mix(s[0][0], s[1][0], k), -.35, mix(s[0][1], s[1][1], k)); t.rotation.y = Math.abs(s[1][0] - s[0][0]) > Math.abs(s[1][1] - s[0][1]) ? Math.PI / 2 : 0; });
    live.push((dt, now) => { if (!on) return false; if (!still) head.rotation.x += dt * 26; for (const [d, f, u, w] of dust) { const v = still ? f : (now / 900 + f) % 1; d.position.set(u * (.5 + 2.2 * v), -.4 - 1.6 * v * (.4 + w), .5 * v - 2.6 * v * v); d.scale.setScalar(.08 + .75 * v * (1 - v)); } return !still; });
  }

  /* ---------- ground, cut open in front of the pool when we work below it ---------- */
  const X0 = .9, X1 = 11.1, YF = -7, YB = 4.4, BOT = -3.84;        // the bottom of the dig
  for (const b of [[-260, X0, -200, 0], [X1, 260, -200, 0], [X0, X1, -200, YF], [12, 260, 0, 260]]) box(...b, -.35, 0, m.asph);
  box(-3, X0, YF, 8, -7, -.35, m.soil); box(X1, 15, YF, 8, -7, -.35, m.soil); box(X0, X1, YF - 3, YF, -7, -.35, m.soil); box(X0, X1, YB, 8, -7, -.35, m.soil); box(X0, X1, YF, YB, -7, BOT, m.soil);
  const earth = box(X0, X1, 0, YB, BOT, 0, m.soil); grow(4, 0, 1, p => { earth.scale.z = Math.max(.001, 1 - p); earth.visible = p < 1; });
  const cover = box(X0, X1, YF, 0, -.35, .0, m.asph.clone(), null, false);
  box(0, X0, 0, 130, -.35, .02, m.slab); box(X1, 12, 0, 130, -.35, .02, m.slab); box(X0, X1, YB, 130, -.35, .02, m.slab);
  // the approved pool (drawing "Rev. 2", July 2026): outside 9'-3" x 3'-8", inside 8' x 2'-6" and 5'-2" deep, walls 7" (canal end 8"), 9" below the ledges
  const PX0 = 1.417, PX1 = 10.667, PY1 = 3.667, SB = BOT + .5, FLOOR = SB + 1, RIM = 2.83, LEDGE = RIM - 2, PLATE = LEDGE + .104, WATER = RIM - .167;
  for (const b of [[X0, X1, PY1, YB], [X0, PX0, 0, PY1], [PX1, X1, 0, PY1]]) part(8, .3, box(...b, -.35, .02, m.slab), 'plain');

  /* ---------- the building as it stands today ---------- */
  const lid = group();                                     // roof and top of the wall: turns to glass when we look inside
  box(-90, 0, -3, 130, 0, 14, m.stucco); box(-90.03, .04, -3.05, 130, 10.3, 11.3, m.stripe, null, false); box(-90.6, .5, -3.6, 130.6, 13.5, 14.3, m.white);
  box(-.55, -.15, -3.45, -3.05, 0, 13.6, m.white); box(-26, -20, 8, 14, 14.2, 17.4, m.steel);
  box(0, 12, 0, .5, 6.95, 9.05, m.stucco, lid); box(0, 1, 0, .5, 0, 6.95, m.stucco); box(11, 12, 0, .5, 0, 6.95, m.stucco);
  box(0, 12.04, -.03, .1, 8.2, 8.9, m.stripe, lid, false);
  prism([[0, 9], [12, 9], [12, 9.1], [0, 12.1]], 0, .4, m.siding, lid); box(.5, 3.1, -.06, .1, 9.5, 10.9, m.dimglass, lid); for (const x of [.4, 1.75, 3.05]) box(x, x + .12, -.1, .05, 9.4, 11, m.white, lid); for (const z of [9.4, 10.9]) box(.4, 3.17, -.1, .05, z, z + .12, m.white, lid);
  prism([[0, 12.1], [13.2, 8.93], [13.2, 9.2], [0, 12.4]], -.5, 12, m.roof, lid); prism([[0, 12.5], [0, 11.95], [13.3, 8.75], [13.3, 9.3]], -.66, -.46, m.white, lid);
  prism([[0, 12.1], [13.2, 8.93], [13.2, 9.2], [0, 12.4]], 12, 130, m.roof); box(13.1, 13.5, 12, 130, 8.7, 9.15, m.white);
  const TILT = Math.atan(3.2 / 13.2), onRoof = (o, x, lift) => { o.rotation.y = TILT; o.position.set(x, o.position.y, 12.4 - x * 3.2 / 13.2 + lift); return o; };
  onRoof(box(0, 13.6, -.5, 12, 0, .02, m.oldroof, lid, false), 0, .005); onRoof(box(0, 13.6, 12, 130, 0, .02, m.oldroof, null, false), 0, .005);
  const D0 = 7.3, D1 = 10.3, DZ = 7;
  box(11.5, 12, .5, D0, 0, 9.05, m.stucco); box(11.5, 12, D1, 130, 0, 9.05, m.stucco); box(11.5, 12, D0, D1, DZ, 9.05, m.stucco); box(11.9, 12.04, -.03, 130, 8.2, 8.9, m.stripe, null, false);
  box(0, 11.5, 60, 60.3, 0, 12, m.slab);
  for (const [a, b] of [[46, 48.7], [48.8, 51.5]]) box(12, 12.12, a, b, .05, 6.9, M('#75869c', .5)); box(12, 12.06, 45.8, 51.7, 0, 7.1, m.dark);
  const fallen = box(12.2, 12.6, -1, 9.5, 0, .34, m.white); fallen.rotation.set(.12, 0, -.05); part(1, 0, fallen, 'plain', 2.9);
  // trees far behind
  { const g = new T.IcosahedronGeometry(1, 1), n = 1500, I = new T.InstancedMesh(g, m.leaf, n), o = new T.Object3D(), c = new T.Color(); for (let i = 0; i < n; i++) { const right = i % 3 === 0, k = 1.1 + rnd() * 2.6; right ? o.position.set(74 + rnd() * 26, -10 + rnd() * 190, 5 + rnd() * 17) : o.position.set(-120 + rnd() * 240, 158 + rnd() * 22, 6 + rnd() * 26); o.scale.set(k, k, k * .85); o.rotation.set(rnd() * 3, rnd() * 3, 0); o.updateMatrix(); I.setMatrixAt(i, o.matrix); I.setColorAt(i, c.setHSL(.27 + rnd() * .06, .2 + rnd() * .12, .5 + rnd() * .3)); } R.add(I); }

  /* ---------- 1 drawings: a table with the plans, then one clean sketch after another ---------- */
  const lines = [];
  {
    const G = 2.56, SLOPE = .42, desk = group(); desk.position.set(12.6, -12.2, 0); desk.rotation.z = .35; const t = group(desk); t.rotation.x = SLOPE; t.position.z = .25;    // sketches on the front wall go when the wall comes out
    box(-4.1, 4.1, -1.35, 1.35, 2.75, 2.9, m.ply, t); for (const x of [-3.7, 3.5]) for (const [a, b] of [[-1.2, -.5], [1.2, .5]]) rod([x + .1, a, 0], [x + .1, b, 3 + b * .44], .08, m.stud, desk); part(1, .03, desk, 'drop', 2.33);
    const sheet = (mat, x, y, w, h, z, turn) => { const o = group(t), f = add(new T.PlaneGeometry(w, h), mat, o, false); f.position.set(w / 2, 0, 0); o.position.set(x, y, z); o.rotation.z = turn; const roll = add(new T.CylinderGeometry(.1, .1, h, 14), m.paper, o); return [o, f, roll, w]; };
    const unroll = (q, a, b) => { const uv = q[1].geometry.attributes.uv; part(1, a, q[0], 'plain'); grow(1, a, b, p => { const k = Math.max(.02, p); q[1].scale.x = k; q[1].position.x = q[3] * k / 2; for (const j of [1, 3]) uv.setX(j, k); uv.needsUpdate = true; q[2].position.set(q[3] * p + .04, 0, .1); q[2].visible = p < 1; }); };
    const kit = group(t); rod([2.2, -1, 2.98], [3.5, -.85, 2.98], .045, m.orange, kit, 6); box(2.1, 3.7, -1.25, -1.1, 2.91, 2.94, m.steel, kit); lathe([[.62, 0], [.62, .05], [.46, .09], [.43, .24], [.31, .43], [0, .5]], m.orange, 2.95, .3, 2.92, kit); part(1, .15, kit, 'drop', 1.73);
        const F = {until: G}, W1 = [1.5, 5.5, 2.93, 5.93], W2 = [6.5, 10.5, 2.93, 5.93];
    sketch(1, .15, .22, [[[1, 0], [1, 6.93]], [[.9, 6.93], [11.1, 6.93]], [[11, 6.93], [11, 0]]], {...F, w: .13});
    sketch(1, .22, .28, [...rect(...W1), [[3.5, 5.93], [3.5, 2.93]]], {...F, tint: [W1]}); sketch(1, .28, .34, [...rect(...W2), [[8.5, 5.93], [8.5, 2.93]]], {...F, tint: [W2]});
    const side = onSide(); sketch(1, .34, .42, [[[7.3, 0], [7.3, 7]], [[7.2, 7], [10.4, 7]], [[10.3, 7], [10.3, 0]], [[7.7, 3.1], [7.7, 3.9]]], {parent: side, until: 11.55, tint: [[7.3, 10.3, 0, 7]]});
    sketch(1, .42, .5, rect(1.33, 10.67, .06, 2.6), F);
    const wave = []; for (let x = 1.45; x <= 10.6; x += .3) wave.push([x, 1.95 + .11 * Math.sin((x - 1.45) * 2.6)]); sketch(1, .5, .55, [wave], {...F, w: .07, tint: [[1.4, 10.6, .1, 1.9]]});
    sketch(1, .55, .62, [[[.4, 8.1], [11.6, 8.1]], [[11.6, 8.1], [11.9, 7.25]], [[11.9, 7.25], [.1, 7.25]], [[.1, 7.25], [.4, 8.1]], ...[2, 3.6, 5.2, 6.8, 8.4, 10].map(x => [[x, 8.1], [x + (x - 6) * .05, 7.25]])], F);
    sketch(1, .825, .86, [...rect(.45, .9, 4.2, 5.2, .04), ...rect(11.1, 11.55, 4.2, 5.2, .04)], {...F, w: .08});

    // The blueprints lie on the table; more of them, a color picture and the forms go on the poster board
    const page = (w, h, draw, paper) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), x = new T.CanvasTexture(c); x.encoding = T.sRGBEncoding; x.anisotropy = 8; const go = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = paper; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; draw(g); x.needsUpdate = true; dirty = 3; }; go(); document.fonts && document.fonts.load('700 50px Plus Jakarta Sans').then(go, () => {}); return new T.MeshStandardMaterial({map: x, roughness: .9, color: '#c9c9c9'}); };
    const L = (g, w, ...pts) => { g.lineWidth = w; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); }, say = (g, t, x, y, size, al = 'center') => { g.font = `700 ${size}px Plus Jakarta Sans,sans-serif`; g.textAlign = al; g.fillText(t, x, y); };
    const span = (g, x0, y0, x1, y1) => { L(g, 4, [x0, y0], [x1, y1]); const v = x0 === x1; for (const [x, y] of [[x0, y0], [x1, y1]]) L(g, 4, v ? [x - 12, y] : [x, y - 12], v ? [x + 12, y] : [x, y + 12]); };
    const blue = (title, draw) => page(880, 640, g => { g.strokeStyle = 'rgba(255,255,255,.13)'; for (let i = 40; i < 880; i += 40) L(g, 2, [i, 0], [i, 640]); for (let i = 40; i < 640; i += 40) L(g, 2, [0, i], [880, i]); g.strokeStyle = g.fillStyle = '#f4faff'; g.lineWidth = 6; g.strokeRect(20, 20, 840, 600); L(g, 4, [20, 540], [860, 540]); say(g, title, 50, 598, 50, 'left'); draw(g); }, '#0f4272');
    const front = blue('Front view', g => { L(g, 8, [70, 480], [810, 480]); L(g, 7, [110, 480], [110, 95], [760, 165], [760, 480]); L(g, 7, [80, 78], [800, 156]); L(g, 5, [175, 180], [695, 180], [725, 228], [145, 228], [175, 180]); for (let i = 1; i < 7; i++) L(g, 3, [175 + i * 74, 180], [145 + i * 83, 228]); for (const x of [185, 460]) { g.lineWidth = 6; g.strokeRect(x, 260, 225, 130); L(g, 4, [x + 112, 260], [x + 112, 390]); } g.setLineDash([14, 12]); L(g, 4, [185, 410], [685, 410], [685, 480]); L(g, 4, [185, 410], [185, 480]); g.setLineDash([]); span(g, 110, 510, 760, 510); });
    const pit = blue('The pool', g => { g.fillStyle = 'rgba(143,212,240,.35)'; g.fillRect(150, 160, 520, 320); g.fillStyle = '#f4faff'; L(g, 9, [110, 110], [110, 500], [710, 500], [710, 110]); L(g, 7, [150, 110], [150, 290], [165, 290], [165, 470], [655, 470], [655, 290], [670, 290], [670, 110]); g.lineWidth = 5; for (let i = 0; i < 3; i++) g.strokeRect(153 + i * 172, 276, 168, 15); L(g, 3, [165, 160], [655, 160]); g.fillStyle = '#0f4272'; for (const x of [368, 444]) g.fillRect(x, 270, 20, 28); g.fillStyle = '#f4faff'; span(g, 150, 78, 670, 78); say(g, "8'", 410, 64, 40); span(g, 760, 110, 760, 470); say(g, "5'-2\"", 812, 305, 36); say(g, 'Pool water', 410, 230, 38); say(g, 'Rainwater', 410, 400, 38); });
    const flank = blue('Side view', g => { L(g, 8, [60, 480], [820, 480]); L(g, 7, [110, 480], [110, 170], [820, 170]); L(g, 7, [90, 140], [820, 140]); for (let i = 0; i < 9; i++) L(g, 3, [130 + i * 84, 105], [110 + i * 84, 140]); L(g, 5, [110, 105], [820, 105]); g.lineWidth = 7; g.strokeRect(420, 235, 150, 245); g.beginPath(); g.arc(545, 365, 7, 0, 7); g.stroke(); L(g, 9, [235, 150], [205, 215], [205, 375]); L(g, 4, [225, 150], [193, 218], [193, 375]); say(g, 'Rain pipe', 230, 420, 32, 'left'); say(g, 'Door', 495, 220, 32); });
    const colors = page(880, 640, g => { g.fillStyle = '#cfe3ee'; g.fillRect(0, 0, 880, 540); g.fillStyle = '#9db98a'; g.fillRect(0, 60, 880, 90); g.fillStyle = '#8c9096'; g.fillRect(0, 440, 880, 110); const f = (c, ...q) => { g.fillStyle = c; g.beginPath(); q.forEach((a, i) => i ? g.lineTo(...a) : g.moveTo(...a)); g.fill(); }; f('#efe3cb', [90, 470], [90, 75], [790, 165], [790, 470]); f('#75787b', [60, 66], [60, 40], [830, 138], [830, 166]); f('#2f4f86', [90, 150], [790, 195], [790, 218], [90, 178]); f('#0f5a60', [170, 195], [710, 195], [745, 265], [135, 265]); g.fillStyle = '#f3ead6'; say(g, 'Kingston Keilim Mikvah', 440, 247, 40); for (const x of [185, 460]) { g.fillStyle = '#20282c'; g.fillRect(x, 285, 235, 120); g.fillStyle = '#ffe7b0'; g.fillRect(x + 9, 294, 104, 102); g.fillRect(x + 122, 294, 104, 102); g.fillStyle = '#5cc0cb'; g.fillRect(x + 9, 360, 104, 36); g.fillRect(x + 122, 360, 104, 36); g.fillStyle = '#fff'; g.fillRect(x - 10, 405, 255, 12); } g.fillStyle = '#24282b'; for (const x of [215, 640]) g.fillRect(x, 415, 26, 95); g.fillStyle = '#fffdf6'; g.fillRect(0, 540, 880, 100); g.fillStyle = '#123f44'; say(g, 'The finished mikvah', 440, 607, 52); g.strokeStyle = '#fffdf6'; g.lineWidth = 26; g.strokeRect(0, 0, 880, 640); }, '#fffdf6');
    unroll(sheet(front, -3.95, .02, 3, 2.18, 2.92, .025), .04, .08); unroll(sheet(pit, -.85, -.02, 2.85, 2.07, 2.93, -.02), .08, .12);
    const tick = page(200, 200, g => { g.fillStyle = '#2f9b62'; g.fillRect(0, 0, 200, 200); g.strokeStyle = '#fff'; L(g, 26, [48, 104], [88, 144], [154, 62]); }, '#2f9b62');
    const check = (parent, x, y, z, flat, size, at) => { const h = group(parent), c = add(new T.CircleGeometry(size, 36), tick, h, false); h.position.set(x, y, z); if (!flat) c.rotation.x = Math.PI / 2; part(1, at, h, 'fade'); };
    check(t, -1.3, -.72, 2.96, true, .34, .905); check(t, 1.62, -.74, 2.97, true, .34, .93);
    // the three stone plates in the pool, with the two holes in the middle one
    sketch(1, .86, .895, [[[1.45, 1.05], [5.2, 1.05]], [[5.5, 1.05], [6.5, 1.05]], [[6.8, 1.05], [10.55, 1.05]], ...[4.45, 7.55].map(x => [[x, 1.25], [x, .85]]), ...[5.2, 5.5, 6.5, 6.8].map(x => [[x, 1.17], [x, .93]])], {...F, w: .1});

    // The board for the permits, next to the corner. The permit is only a picture of one, and says so
    const board = group(), BW = 7.7; board.position.set(13.4, -1.9, 0); board.rotation.z = .3; for (const x of [0, BW]) box(x - .1, x + .1, -.1, .1, 0, 7.6, m.stud, board); box(-.1, BW + .1, -.16, -.06, 2.5, 7.2, m.ply, board); prism([[-.45, 7.5], [BW / 2, 8.4], [BW + .45, 7.5], [BW + .45, 7.66], [BW / 2, 8.58], [-.45, 7.66]], -.5, .3, m.dark, board); part(1, .67, board, 'rise', 2.3);
    const form = title => page(300, 400, g => { g.fillStyle = '#17627a'; g.fillRect(0, 0, 300, 96); g.fillStyle = '#fff'; say(g, title, 150, 74, 50); g.fillStyle = '#a9b8b8'; for (let i = 0; i < 9; i++) g.fillRect(34, 116 + i * 29, i % 3 === 2 ? 130 : 232, 10); }, '#fdfcf7');
    const permit = page(480, 720, g => { g.fillStyle = '#1f7f4f'; g.fillRect(0, 0, 480, 150); g.fillStyle = '#fff'; say(g, 'PERMIT', 240, 104, 96); g.fillStyle = '#a9b8b8'; for (let i = 0; i < 4; i++) g.fillRect(56, 196 + i * 40, i % 2 ? 280 : 368, 14); g.fillStyle = '#2f9b62'; g.beginPath(); g.arc(240, 480, 112, 0, 7); g.fill(); g.strokeStyle = '#fff'; L(g, 30, [186, 484], [226, 526], [298, 434]); g.fillStyle = '#0b2a2e'; say(g, 'Picture only', 240, 670, 58); g.strokeStyle = '#1f7f4f'; g.lineWidth = 16; g.strokeRect(8, 8, 464, 704); }, '#fdfcf7');
    const pin = (mat, x, z, w, h, a) => { const g = group(board), o = add(new T.PlaneGeometry(w, h), mat, g, false); o.rotation.x = Math.PI / 2; g.position.set(x, -.2, z); const n = add(new T.SphereGeometry(.07, 12, 8), m.orange, g); n.position.set(0, -.04, h / 2 - .02); part(1, a, g, 'fade'); };
    pin(colors, 1.72, 6.03, 3.05, 2.1, .72); pin(flank, 1.72, 3.7, 3.05, 2.1, .755); pin(form('Plans'), 4.12, 6, 1.4, 1.87, .79); pin(form('Forms'), 4.12, 3.76, 1.4, 1.87, .825); pin(permit, 6.25, 4.86, 2.6, 3.9, 1);
    check(board, 2.95, -.26, 5.28, false, .32, .95); check(board, 2.95, -.26, 2.95, false, .32, .965);
  }

  /* ---------- 2 the specialist marks it out ---------- */
  { [[-1.5, -15], [11.4, -15.6], [2.6, -12.6], [7.6, -12.8]].forEach(([x, y], i) => { const c = lathe([[.55, 0], [.55, .08], [.34, .1], [.06, 1.9], [0, 1.9]], m.orange, x, y, 0, null, 20); lathe([[.255, .72], [.19, 1.15]], m.white, 0, 0, 0, c, 20); part(2, .07 + i * .03, c, 'drop', 10.5); });
    const tri = group(); for (const a of [0, 2.1, 4.2]) rod([4 + 1.5 * Math.cos(a), -9 + 1.5 * Math.sin(a), 0], [4, -9, 4.3], .06, m.stud, tri); box(3.65, 4.35, -9.35, -8.65, 4.3, 5, m.orange, tri); rod([4, -8.4, 4.68], [4, -9.6, 4.68], .16, m.black, tri); part(2, .2, tri, 'drop', 2.97);
    const o = {mat: m.orange, w: .3, y: -.07, until: 2.56}; sketch(2, .24, .33, [[[1, 0], [1, 6.93]]], o); sketch(2, .33, .44, [[[1, 6.93], [11, 6.93]]], o); sketch(2, .44, .53, [[[11, 6.93], [11, 0]]], o);
    // the wall that comes out is filled in with slanted stripes, from left to right
    { const n = [], u0 = 1.2, u1 = 10.8, z1 = 6.75; for (let c = u0 - z1 + .7; c < u1; c += 1.15) { const a = Math.max(u0, c), b = Math.min(u1, c + z1); if (b - a > .3) n.push([[a, a - c], [b, b - c]]); } sketch(2, .53, .62, n, {...o, w: .13}); }
    { const blue = M('#1f8fd0', .6); sketch(2, .62, .69, [[[-.1, 2.66], [12, 2.66]]], {...o, mat: blue, w: .2, y: -.1}); for (const x of [.45, 11.55]) { const f = group(); prism([[x - .32, 3.3], [x + .32, 3.3], [x, 2.78]], -.16, -.1, blue, f); part(2, .69, f, 'plain', 2.56); } }
    // a red line of light from the measuring tool
    { const red = new T.MeshBasicMaterial({color: '#ff2a1f', transparent: true, opacity: .85}), g = group(); box(-.1, 12.02, -.13, -.11, 4.62, 4.7, red, g, false); box(5.96, 6.04, -.13, -.11, .02, 8.1, red, g, false); for (const x of [.2, 6, 11.8]) rod([4, -8.4, 4.68], [x, -.12, 4.66], .018, red, g, 6); g.traverse(q => { q.castShadow = false; }); part(2, .225, g, 'plain', 1.93); }
    // the specialist's pickup truck, backed in: the open bed is toward the work
    { const t = group(), u = group(t), paint = new T.MeshStandardMaterial({color: '#0f5f68', roughness: .28, metalness: .35}), chrome = M('#d5d9db', .25), lamp = new T.MeshStandardMaterial({color: '#fff6dd', roughness: .2, emissive: '#fff0c4', emissiveIntensity: .35}), red = M('#c23a2b', .35); t.position.set(-8.3, -11.2, 0); u.rotation.z = Math.PI;
      const ext = (pts, y0, y1, mat, bevel = .1) => { const s = new T.Shape(); pts.forEach((q, i) => i ? q.length > 2 ? s.absarc(...q) : s.lineTo(...q) : s.moveTo(...q)); const g = new T.ExtrudeGeometry(s, {depth: y1 - y0 - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 20}); g.rotateX(Math.PI / 2); const o = add(g, mat, u); o.position.y = y1 - bevel; return o; };
      const arch = x => [x, 1.35, 1.62, Math.PI, 0, true];
      ext([[-.9, 1.35], [4.03, 1.35], arch(5.65), [8.85, 1.35], [9, 2.2], [8.9, 3.1], [8.5, 3.45], [4.4, 3.78], [-.9, 3.78]], -3, 3, paint);          // cabin floor, doors and hood
      for (const y of [-3, 2.7]) ext([[-8.9, 1.55], [-7.27, 1.35], arch(-5.65), [-.9, 1.35], [-.9, 3.78], [-8.9, 3.78]], y, y + .3, paint, .06);     // sides of the bed
      box(-8.9, -.9, -2.75, 2.75, 2.2, 2.32, m.dark, u); for (const y of [-2.75, 1.95]) box(-7.1, -4.2, y, y + .8, 2.3, 3.05, m.dark, u); ext([[-9, 1.75], [-8.75, 1.75], [-8.75, 3.7], [-9, 3.7]], -2.75, 2.75, paint, .05); box(-9.12, -9.05, -.5, .5, 3.1, 3.35, m.black, u);
      ext([[-.75, 3.75], [-.45, 5.95], [2.6, 6], [4.35, 3.75]], -2.62, 2.62, paint, .16);                                                             // cabin
      for (const y of [-2.66, 2.61]) { prism([[-.4, 4.05], [-.18, 5.72], [1.02, 5.75], [1.02, 4.05]], y, y + .05, m.dimglass, u); prism([[1.26, 4.05], [1.26, 5.75], [2.5, 5.75], [3.85, 4.05]], y, y + .05, m.dimglass, u); }
      prism([[2.86, 5.86], [4.42, 3.9], [4.56, 3.9], [2.98, 5.9]], -2.25, 2.25, m.dimglass, u); prism([[-.98, 4.05], [-.72, 5.75], [-.64, 5.75], [-.9, 4.05]], -2.1, 2.1, m.dimglass, u);
      for (const y of [-3.03, 2.99]) { for (const x of [-.7, 1.14, 3.7]) box(x, x + .04, y, y + .04, 1.6, 3.72, m.black, u); for (const x of [-.45, 1.4]) box(x, x + .5, y - .03, y + .07, 3.28, 3.4, chrome, u); box(-3.7, 3.8, y - .06, y + .1, 1.28, 1.48, m.black, u); }
      for (const y of [-3.45, 2.95]) box(3.35, 3.65, y, y + .5, 4.05, 4.6, m.black, u);
      ext([[8.95, 1.3], [9.3, 1.3], [9.3, 1.95], [8.95, 1.95]], -3, 3, chrome, .08); ext([[-9.3, 1.3], [-8.95, 1.3], [-8.95, 1.7], [-9.3, 1.7]], -2.9, 2.9, chrome, .06); box(8.98, 9.12, -1.75, 1.75, 2.2, 3, m.black, u); for (const z of [2.4, 2.6, 2.8]) box(9.1, 9.15, -1.7, 1.7, z, z + .06, chrome, u);
      for (const y of [-2.85, 1.95]) box(8.92, 9.12, y, y + .9, 2.45, 3, lamp, u); for (const y of [-3.02, 2.62]) box(-9.12, -8.8, y, y + .4, 2.5, 3.55, red, u);
      for (const x of [-5.65, 5.65]) for (const y of [-2.62, 2.62]) { const w = add(new T.CylinderGeometry(1.28, 1.28, .85, 36), m.black, u); w.position.set(x, y, 1.28); const o = y < 0 ? -1 : 1, h = add(new T.CylinderGeometry(.82, .82, .1, 28), chrome, u); h.position.set(x, y + o * .42, 1.28); const c = add(new T.CylinderGeometry(.22, .22, .16, 16), m.dark, u); c.position.set(x, y + o * .44, 1.28); for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4, q = add(new T.CylinderGeometry(.16, .16, .12, 12), m.dark, u); q.position.set(x + .53 * Math.cos(a), y + o * .43, 1.28 + .53 * Math.sin(a)); } }
      ext([[-2.1, 2.9], [-1.1, 2.9], [-1.1, 4.15], [-2.1, 4.15]], -2.7, 2.7, m.steel, .05);                                                            // tool box, pipes, a crate and cones in the bed
      for (const y of [-1.9, -1.55, -1.2]) rod([-8.7, y, 2.55], [-2.2, y, 3.95], .15, m.pvc, u, 16); box(-4.6, -2.7, .3, 2, 2.35, 3.75, m.stud, u); for (const z of [0, .3]) lathe([[.55, 0], [.55, .08], [.34, .1], [.06, 1.9], [0, 1.9]], m.orange, -7.4, .9, 2.35 + z, u, 20);
      part(2, .035, t, (o, v) => { o.position.x = o.userData.x - (1 - smooth(v)) * 50; }, 2.28); Object.assign(parts[parts.length - 1], {secs: 2.2}); }
    // a small model of the pool on the table, with its three stone plates
    { const g = group(); g.position.set(12.6, -12.2, .25); g.rotation.z = .35; const q = group(g), t = group(q); q.rotation.x = .42; t.position.set(2.95, .1, 2.92); t.scale.setScalar(.72); const a = m.conc, deep = new T.MeshStandardMaterial({color: '#1f5f96', roughness: .2}), W = new T.MeshStandardMaterial({color: '#39aebb', roughness: .2, transparent: true, opacity: .8}); box(-1.5, 1.5, -.75, .75, 0, .12, a, t); box(-1.5, 1.5, .6, .75, .12, 1.3, a, t); box(-1.5, -1.35, -.75, .6, .12, 1.3, a, t); box(1.35, 1.5, -.75, .6, .12, 1.3, a, t); box(-1.35, 1.35, -.7, .6, .12, .55, deep, t, false); for (const x of [-1.35, -.44, .47]) box(x, x + .87, -.74, .6, .55, .63, m.granite, t); box(-1.35, 1.35, -.7, .6, .63, 1.14, W, t, false); part(2, .735, g, 'drop', 2.33); }
    // the place to dig, painted on the ground
    { const q = box(1.1, 10.9, -5.2, -.7, .015, .03, new T.MeshStandardMaterial({color: '#f08a3c', roughness: 1, transparent: true, opacity: .6}), null, false); q.visible = false; part(2, .95, q, 'plain', 2.97); grow(2, .95, 1, p => { q.scale.x = Math.max(.001, p); }); }
    const C = [[1.1, -.7], [10.9, -.7], [10.9, -5.2], [1.1, -5.2]]; C.forEach(([x, y], i) => { const g = group(); rod([x, y, 0], [x, y, 1.5], .08, m.stud, g); lay(2, .77, .795 + i * .025, g, [x, y, 0], [7.4 - x, -7.6 - i * .3 - y, .1], [0, 1.5, 0], 2.97); });
    C.forEach(([x, y], i) => { const n = C[(i + 1) % 4], g = group(), l = Math.hypot(n[0] - x, n[1] - y), q = group(g); q.position.set(x, y, 1.25); q.rotation.z = Math.atan2(n[1] - y, n[0] - x); const b = box(0, l, -.03, .03, -.03, .03, m.string, q, false); part(2, .88 + i * .0175, g, 'plain', 2.97); grow(2, .88 + i * .0175, .8975 + i * .0175, p => { b.scale.x = Math.max(.001, p); }); }); }

  /* ---------- 3 the wall opens ---------- */
  { const nx = 8, nz = 5, gx = [], gz = []; for (let j = 0; j <= nz; j++) { gx.push([]); gz.push([]); for (let i = 0; i <= nx; i++) { gx[j].push(1 + 10 * i / nx + (i && i < nx ? (rnd() - .5) * .6 : 0)); gz[j].push(6.95 * j / nz + (j && j < nz ? (rnd() - .5) * .5 : 0)); } }
    const all = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]].map(([a, b]) => [gx[a][b], gz[a][b]]), cx = (q[0][0] + q[2][0]) / 2, cz = (q[0][1] + q[2][1]) / 2, o = prism(q.map(p => [p[0] - cx, p[1] - cz]), -.25, .25, m.stucco); const holder = group(); holder.position.set(cx, .25, cz); holder.add(o); all.push({holder, far: Math.hypot(cx - 6, (6.95 - cz) * .8) + rnd() * 1.4, r: [rnd() - .5, rnd() - .5, rnd() - .5], cx, cz}); }
    all.sort((a, b) => a.far - b.far).forEach((c, i) => { parts.push({from: 2 + .56 + .42 * (i + 1) / all.length, until: 99, o: c.holder, v: 0, last: -1, keep: true, fn: (o, v) => { o.visible = v < 1; const t = v * v; o.position.set(c.cx + c.r[0] * 3 * v, .25 - 4.5 * v, Math.max(.3, c.cz + 2 * v * (1 - v) - (c.cz + .3) * t)); o.rotation.set(c.r[1] * 4 * v, c.r[2] * 4 * v, c.r[0] * 3 * v); o.scale.setScalar(Math.max(.001, 1 - Math.max(0, v - .7) / .3)); }}); });
    // the supports lie on the ground first: two steel posts and a long beam
    [.45, 11.55].forEach((x, i) => { const g = group(); rod([x, -.55, 0], [x, -.55, 3.4], .15, m.steel, g); rod([x, -.55, 3.4], [x, -.55, 6.95], .1, m.steel, g); box(x - .3, x + .3, -.85, -.25, 0, .06, m.steel, g); lay(3, .03, .13 + i * .05, g, [x, -.55, 0], [i ? -8 : 2.4, -7.5 - i * .9, .3], [0, 1.571, 0], 7.86); });
    const beam = group(); box(0, 12, -.8, -.03, 6.95, 7.3, m.stud, beam); lay(3, .08, .24, beam, [6, -.4, 7.1], [0, -5.2, -6.9], [0, 0, 0], 7.86, .3);
    saw(3, .36, .55, [[1, .1], [1, 6.9], [11, 6.9], [11, .1]], {until: 3});
    const skip = group(); prism([[16.5, .3], [26, .3], [27, 4.2], [15.5, 4.2]], 5, 5.15, m.skip, skip); prism([[16.5, .3], [26, .3], [27, 4.2], [15.5, 4.2]], 10.4, 10.55, m.skip, skip); box(16.5, 26, 5, 10.5, .3, .5, m.skip, skip); for (const [a, b] of [[15.45, 16.6], [25.9, 27.05]]) { const w = prism(a < 20 ? [[a, 4.2], [a + .15, 4.2], [b + .1, .3], [b - .05, .3]] : [[a, .3], [a + .15, .3], [b, 4.2], [b - .15, 4.2]], 5, 10.5, m.skip, skip); } part(3, .31, skip, 'side', 9);
    const rub = add(new T.IcosahedronGeometry(1, 3), m.soil, skip); { const p = rub.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .16 * Math.sin(p.getX(i) * 9 + p.getY(i) * 7) * Math.cos(p.getZ(i) * 8); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } rub.geometry.computeVertexNormals(); } rub.position.set(21.2, 7.75, .6); grow(3, .57, 1, p => { rub.visible = p > 0; rub.scale.set(4.4, 2.4, .3 + 3.4 * p); }); }

  /* ---------- 4 digging ---------- */
  { const pile = add(new T.ConeGeometry(4.2, 3.6, 40, 10), m.soil); pile.geometry.rotateX(Math.PI / 2); pile.geometry.translate(0, 0, 1.8); const p = pile.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (z > .02) p.setXYZ(i, x + .22 * Math.sin(y * 3 + z), y + .22 * Math.sin(x * 4), z * .86 + .16 * Math.sin(x * 2.6 + y * 3.1)); } pile.geometry.computeVertexNormals(); const holder = group(); holder.position.set(19.5, -2.5, 0); holder.add(pile); part(4, .02, holder, 'plain', 7.8); grow(4, 0, 1, p => { const k = Math.cbrt(Math.max(.002, p)); pile.scale.setScalar(k); }); }

  /* ---------- 4 the small excavator. It works for as long as the digging is not fully paid ---------- */
  const digger = group(), DIG = {x: 15.4, y: -8.6, t: 0, pose: null, busy: false};
  {
    digger.position.set(DIG.x, DIG.y, 0);
    const paint = M('#eceae4', .4), trim = M('#e4571f', .45), body = group(digger), under = group(digger); under.rotation.z = 1.9; body.position.z = 1.75;
    const capsule = (len, h) => { const r = h / 2, s = new T.Shape(); s.absarc(len / 2 - r, r, r, -Math.PI / 2, Math.PI / 2); s.absarc(-len / 2 + r, r, r, Math.PI / 2, Math.PI * 1.5); return s; };
    for (const y of [-2.35, 1.25]) {
      const g = new T.ExtrudeGeometry(capsule(7, 1.6), {depth: 1.1, bevelEnabled: false, curveSegments: 14}); g.rotateX(Math.PI / 2); add(g, m.black, under).position.y = y + 1.1;
      for (let i = 0; i < 16; i++) for (const z of [-.05, 1.57]) box(-2.75 + i * .36, -2.55 + i * .36, y - .03, y + 1.13, z, z + .1, m.dark, under);
      for (const x of [-2.7, 2.7]) for (const yy of [y - .02, y + 1.02]) { const w = add(new T.CylinderGeometry(.55, .55, .1, 20), m.steel, under); w.position.set(x, yy + .05, .8); }
    }
    box(-1.6, 1.6, -1.4, 1.4, .7, 1.7, m.dark, under); box(3.7, 3.95, -2.5, 2.5, .1, 1.35, trim, under); for (const y of [-1, .8]) box(1.4, 3.8, y, y + .2, .5, .8, m.dark, under);
    // upper body: rounded back, engine cover, cab
    { const s = new T.Shape(); s.moveTo(1.9, -2.2); s.lineTo(1.9, 2.2); s.lineTo(-1.6, 2.2); s.bezierCurveTo(-3.4, 2.1, -3.4, -2.1, -1.6, -2.2); s.closePath(); const g = new T.ExtrudeGeometry(s, {depth: 1.2, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 3, curveSegments: 20}); add(g, paint, body).position.z = .1; const b = new T.ExtrudeGeometry(s, {depth: .32, bevelEnabled: false, curveSegments: 20}); const o = add(b, trim, body); o.scale.set(1.055, 1.055, 1); o.position.z = .42; const e = new T.Shape(); e.moveTo(-.9, -1.9); e.lineTo(-.9, 1.9); e.bezierCurveTo(-3, 1.8, -3, -1.8, -.9, -1.9); add(new T.ExtrudeGeometry(e, {depth: 1.1, bevelEnabled: true, bevelSize: .08, bevelThickness: .08, bevelSegments: 2, curveSegments: 16}), paint, body).position.z = 1.4; }
    const c = [-1, 1.7, -.35, 2.1], zc = 1.4, zt = 5.9; for (const x of [c[0], c[1] - .14]) for (const y of [c[2], c[3] - .14]) box(x, x + .14, y, y + .14, zc, zt, m.dark, body); box(c[0] - .15, c[1] + .25, c[2] - .1, c[3] + .1, zt, zt + .22, paint, body); box(c[0], c[1], c[2], c[3], zc, zc + 1, paint, body);
    for (const b of [[c[0] + .14, c[1] - .14, c[2] + .04, c[2] + .08], [c[0] + .14, c[1] - .14, c[3] - .08, c[3] - .04], [c[1] - .09, c[1] - .05, c[2] + .14, c[3] - .14], [c[0] + .05, c[0] + .09, c[2] + .14, c[3] - .14]]) box(...b, zc + 1, zt, m.glass, body, false);
    box(-.6, .4, .3, 1.4, 2.4, 2.75, m.black, body); box(-.75, -.5, .3, 1.4, 2.7, 4.3, m.black, body); rod([-1.8, -1.2, 2.5], [-1.8, -1.2, 3.5], .1, m.dark, body);
    // boom, stick and bucket lie in one upright plane, at the right of the cab
    const L1 = 8.2, L2 = 5.6, arm = group(body); arm.position.set(1.9, -1.05, .9); box(-.5, .35, -.45, .45, -.5, .4, m.dark, arm);
    const plate = (pts, w, mat, parent) => prism(pts, -w / 2, w / 2, mat, parent);
    const boom = group(arm), stick = group(arm), bucket = group(arm);
    plate([[-.3, -.3], [.4, -.35], [3.6, 1.15], [8.1, -.28], [8.5, 0], [8.2, .34], [4.2, 2.1], [3.2, 2.05], [-.25, .35]], .62, paint, boom); plate([[2.4, 1.05], [3.6, 1.5], [5.2, 1.05], [5.2, 1.3], [3.7, 1.8], [2.4, 1.35]], .66, trim, boom);
    plate([[-1.3, .25], [-.9, .6], [.3, .42], [5.5, .2], [5.8, 0], [5.5, -.2], [.2, -.36], [-1.2, -.1]], .5, paint, stick);
    { const cheek = [[-.35, .35], [.35, .3], [1.05, -.5], [1.1, -1.5], [.3, -2.05], [-.75, -1.9], [-.55, -.6]]; for (const y of [-.85, .77]) prism(cheek, y, y + .08, m.dark, bucket); const shell = [[.35, .3], [1.05, -.5], [1.1, -1.5], [.3, -2.05]]; for (let i = 0; i < 3; i++) { const [a, b] = [shell[i], shell[i + 1]], n = [(b[1] - a[1]), -(b[0] - a[0])], l = Math.hypot(...n) / -.09; prism([a, b, [b[0] + n[0] / l, b[1] + n[1] / l], [a[0] + n[0] / l, a[1] + n[1] / l]], -.85, .85, m.dark, bucket); } prism([[-.35, .35], [.35, .3], [.35, .2], [-.35, .25]], -.85, .85, m.dark, bucket); for (let i = 0; i < 5; i++) prism([[.35, -2.1], [-.0, -2.02], [-.35, -2.45]], -.82 + i * .38, -.7 + i * .38, m.steel, bucket); }
    const load = add(new T.IcosahedronGeometry(1, 2), m.soil, bucket); load.position.set(.1, 0, -1.15); load.scale.set(.85, .74, .85);
    // hydraulic rams: stretched between two points each time
    const ram = (r1, r2) => ({a: add(new T.CylinderGeometry(r1, r1, 1, 12), m.dark, arm), b: add(new T.CylinderGeometry(r2, r2, 1, 12), m.steel, arm)}), up = new T.Vector3(0, 1, 0), lay = (o, A, B, f, t) => { const d = B.clone().sub(A), l = d.length(); o.position.copy(A).addScaledVector(d, (f + t) / 2); o.scale.y = l * (t - f); o.quaternion.setFromUnitVectors(up, d.divideScalar(l)); };
    const R1 = ram(.17, .1), R2 = ram(.15, .09), R3 = ram(.13, .08), at = (o, x, z, y = 0) => new T.Vector3(x, y, z).applyAxisAngle(new T.Vector3(0, 1, 0), o.rotation.y).add(o.position);
    // r and z say where the bucket hangs, seen from the foot of the boom. w is the bucket's own tilt
    DIG.pose = (turn, r, z, w, full) => {
      body.rotation.z = turn; r -= 1.9; z -= 2.65; const d = Math.min(L1 + L2 - .1, Math.max(3.4, Math.hypot(r, z))), a = Math.atan2(z, r), A = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)), b = a + A, ex = L1 * Math.cos(b), ez = L1 * Math.sin(b), tx = d * Math.cos(a), tz = d * Math.sin(a);
      boom.rotation.y = -b; stick.position.set(ex, 0, ez); stick.rotation.y = -Math.atan2(tz - ez, tx - ex); bucket.position.set(tx, 0, tz); bucket.rotation.y = -w; load.visible = full > .02; load.scale.z = .85 * Math.max(.02, full);
      const q = [[R1, new T.Vector3(.45, 0, -.45), at(boom, 3.3, 1.1)], [R2, at(boom, 3.6, 2.15), at(stick, -1.1, .4)], [R3, at(stick, .3, .55), at(bucket, .3, .3)]]; for (const [o, p0, p1] of q) { lay(o.a, p0, p1, 0, .58); lay(o.b, p0, p1, .5, 1); }
    };
    // one round: down, scoop, lift, turn to the pile, tip, turn back
    const PIT = 2.21, HEAP = .98, KEYS = d => [[0, PIT, 12.4, 5, .3, 0], [.16, PIT, 12.6, d + 2.3, .5, 0], [.38, PIT, 9.9, d + 2, -1.15, 1], [.5, PIT - .03, 9.4, 7.2, -1.5, 1], [.66, HEAP, 8.6, 7.6, -1.5, 1], [.76, HEAP, 9, 7.4, .9, 0], [.84, HEAP, 9, 7.4, .8, 0], [1, PIT, 12.4, 5, .3, 0]];
    DIG.at = (t, p) => { const K = KEYS(BOT * p); let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const k = smooth(clamp((t - K[i][0]) / (K[i + 1][0] - K[i][0]))), v = [1, 2, 3, 4, 5].map(j => mix(K[i][j], K[i + 1][j], k)); DIG.pose(...v); };
    DIG.pose(PIT, 9, 5.4, -1, 0);
    part(4, .01, digger, (o, v) => { const k = 1 - smooth(v); o.position.set(DIG.x + 9 * k, DIG.y - 34 * k, 0); }, 4.03); parts[parts.length - 1].secs = 1.8; parts[parts.length - 1].wide = 'digger';
  }

  /* ---------- 5 rebar ---------- */
  { const o = box(X0, X1, 0, YB, BOT, SB, m.stone); o.visible = false; grow(5, .05, .12, p => { o.visible = p > 0; o.scale.x = Math.max(.001, p); }); }
  for (let i = 0; i < 18; i++) part(5, .02, rod([1.6 + (i % 3) * .2, -8.3 - (i % 6) * .16, .1 + (i / 6 | 0) * .13], [10.6 + (i % 4) * .2, -8.3 - (i % 6) * .16, .1 + (i / 6 | 0) * .13], .06, m.rebar, null, 7), 'drop', 4 + .15 + .85 * (18 - i) / 18);
  { const bars = [], q = [1.7, 10.4, .27, 3.4], BB = SB + .28, zs = []; for (let z = BB; z < 2.7; z += .85) zs.push(z);
    for (let x = q[0]; x <= q[1] + .01; x += (q[1] - q[0]) / 11) bars.push([x, q[2], BB, x, q[3], BB]); for (let y = q[2]; y <= q[3] + .01; y += (q[3] - q[2]) / 4) bars.push([q[0], y, BB, q[1], y, BB]);
    for (let i = 0; i <= 11; i++) { const x = mix(q[0], q[1], i / 11); bars.push([x, q[2], BB, x, q[2], 2.72], [x, q[3], BB, x, q[3], 2.72]); } for (const y of [1.1, 1.9, 2.7]) bars.push([q[0], y, BB, q[0], y, 2.72], [q[1], y, BB, q[1], y, 2.72]);
    for (const z of zs) bars.push([q[0], q[2], z, q[1], q[2], z], [q[0], q[3], z, q[1], q[3], z], [q[0], q[2], z, q[0], q[3], z], [q[1], q[2], z, q[1], q[3], z]);
    const I = new T.InstancedMesh(new T.CylinderGeometry(.045, .045, 1, 7), m.rebar, bars.length), o = new T.Object3D(), up = new T.Vector3(0, 1, 0); bars.forEach((b, i) => { const A = new T.Vector3(b[0], b[1], b[2]), B = new T.Vector3(b[3], b[4], b[5]), d = B.clone().sub(A); o.position.copy(A).add(B).multiplyScalar(.5); o.scale.set(1, d.length(), 1); o.quaternion.setFromUnitVectors(up, d.normalize()); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); I.castShadow = true; I.frustumCulled = false; R.add(I); grow(5, .13, 1, p => { I.count = Math.round(p * bars.length); I.visible = p > 0; }); }

  /* ---------- 6 forms ---------- */
  const frontForm = m.ply.clone(), frontStud = m.stud.clone(); Object.assign(frontForm, {transparent: true}); Object.assign(frontStud, {transparent: true});
  { const sheets = []; for (let i = 0; i < 4; i++) { const a = PX0 + i * 2.3125, g = group(); box(a + .02, a + 2.2925, -.09, -.02, SB, 2.95, frontForm, g); for (const k of [.1, .95, 1.8, 2.1]) box(a + k, a + k + .15, -.4, -.09, SB, 2.95, frontStud, g); sheets.push([g, .1 + i * .1]); }
    const wale = group(); for (const z of [-2.8, -1.1, .6, 2.2]) box(1.2, 10.8, -.56, -.4, z, z + .3, frontStud, wale); sheets.push([wale, .5]);
    for (const s of [0, 1]) { const g = group(), x = s ? PX1 + .02 : PX0 - .09; box(x, x + .07, 0, PY1, SB, 2.95, m.ply, g); sheets.push([g, .6 + s * .08]); } { const g = group(); box(PX0, PX1, PY1 + .02, PY1 + .09, SB, 2.95, m.ply, g); sheets.push([g, .75]); }
    const inn = group(); for (const [y0, y1, z0, z1] of [[.583, 3.083, LEDGE, 2.95], [.75, 2.917, FLOOR, LEDGE]]) { box(2, 2.07, y0, y1, z0, z1, m.ply, inn); box(9.93, 10, y0, y1, z0, z1, m.ply, inn); box(2, 10, y0, y0 + .07, z0, z1, m.ply, inn); box(2, 10, y1 - .07, y1, z0, z1, m.ply, inn); } for (const x of [3.9, 6, 8.1]) box(x - .08, x + .08, .65, 3.01, 2.55, 2.85, m.stud, inn); sheets.push([inn, 1]);
    const at = i => .12 + .86 * (i + 1) / sheets.length; stack(6, .03, sheets.map((_, i) => at(i)), [1.4, 9.4, -11, -8, .02, .2], m.ply); sheets.forEach(([g], i) => part(6, at(i), g, 'drop', 6.965 + i * .004)); }

  /* ---------- 7 concrete, pit and pool in one pour ---------- */
  const pour = (step, a, b, bx, mat = m.conc) => { const o = box(...bx, mat); o.visible = false; grow(step, a, b, p => { o.visible = p > 0; o.scale.z = Math.max(.001, p); }); return o; };
  const ring = (a, b, y0, y1, z0, z1, front) => { pour(7, a, b, [PX0, PX1, 0, y0, z0, z1], front); pour(7, a, b, [PX0, PX1, y1, PY1, z0, z1]); pour(7, a, b, [PX0, 2, y0, y1, z0, z1]); pour(7, a, b, [10, PX1, y0, y1, z0, z1]); };
  pour(7, .06, .22, [PX0, PX1, 0, PY1, SB, FLOOR]); ring(.22, .5, .75, 2.917, FLOOR, LEDGE - .15); ring(.5, .56, .75, 2.917, LEDGE - .15, LEDGE);     // slab, lower walls, the two ledges
  ring(.56, .88, .583, 3.083, LEDGE, RIM);
  // the canal: 4 inches wide, 2 deep, on top of the end wall, so that its floor is above the rim. The rabbi asked for that. Rain drops in at the back and runs out at the front
  const CZ = RIM + .1, CT = CZ + .2; for (const b of [[10, PX1, .6, 3.5, RIM, CZ], [10.5, PX1, .6, 3.5, CZ, CT], [10, 10.167, 1.08, 3.5, CZ, CT], [10.167, 10.5, .6, .75, CZ, CT], [10, 10.167, .6, .75, CZ, CT], [10.167, 10.5, 3.35, 3.5, CZ, CT], [9.86, 10, .7, 1.13, RIM, CZ]]) pour(7, .89, .96, b);
  { const t = group(); t.position.set(-12.4, -8.2, 0); const W = (x, y) => { const w = add(new T.CylinderGeometry(1.55, 1.55, .9, 28), m.black, t); w.position.set(x, y, 1.55); const h = add(new T.CylinderGeometry(.75, .75, .96, 20), m.steel, t); h.position.copy(w.position); }; for (const x of [-7.4, 2.4, 6]) for (const y of [-3.2, 3.2]) W(x, y); box(-10, 8.5, -1.4, 1.4, 1.9, 2.6, m.dark, t); const cabin = prism([[-11, 2], [-11, 5], [-10.2, 8.6], [-6, 8.8], [-6, 2]], -3.6, 3.6, m.white, t); prism([[-10.95, 5.2], [-10.3, 8.1], [-10.1, 8.1], [-10.75, 5.2]], -3.2, 3.2, m.dimglass, t); for (const y of [-3.63, 3.57]) prism([[-10, 5.3], [-9.6, 7.9], [-7, 7.9], [-7, 5.3]], y, y + .06, m.dimglass, t);
    const drum = group(t); drum.position.set(1.2, 0, 6.5); drum.rotation.y = .16; const d = add(new T.LatheGeometry([[0, -6], [1.6, -6], [3.1, -3.4], [3.5, -.5], [3.1, 2.4], [1.5, 6], [1.1, 6]].map(p => new T.Vector2(...p)), 36), m.teal, drum); d.rotation.z = -Math.PI / 2; for (let k = -1; k < 2; k++) { const r = add(new T.TorusGeometry(3.34 - Math.abs(k) * .1, .09, 8, 40), m.cream, drum); r.rotation.y = Math.PI / 2; r.position.x = k * 1.3 - .5; } rod([7.4, 0, 6.6], [10.6, 0, 3.4], .5, m.steel, t); box(6, 7.4, -.5, .5, 2.4, 6.4, m.dark, t); part(7, .02, t, (o, v) => { o.position.x = o.userData.x - (1 - smooth(v)) * 62; }, 6.965); Object.assign(parts[parts.length - 1], {secs: 2.6, wide: 'truck'}); }

  /* ---------- 8 one long wood header on a wood frame ---------- */
  const Z0 = 2.93, Z1 = 5.93, WIN = [[1.5, 5.5], [6.5, 10.5]];
  { const posts = [[1.02, 0], [1.2, 0], [1.36, Z0], [5.51, Z0], [5.68, Z0], [6.16, Z0], [6.33, Z0], [10.51, Z0], [10.67, 0], [10.83, 0]];
    const plate = box(1.35, 10.65, .04, .46, 2.83, Z0, m.stud); part(8, .16, plate, 'push'); stack(8, .03, [.2, .25, .3, .35, .4, .45, .5, .54], [14, 21, -8.5, -7.6, .02, .22], m.stud);
    posts.forEach(([x, z], i) => part(8, .2 + i * .037, box(x, x + .145, .04, .46, z, 5.95, m.stud), 'rise'));
    const h = group(lid); for (const y of [.03, .18, .33]) box(1.01, 10.99, y, y + .14, 5.95, 6.93, m.lvl, h); lay(8, .08, .66, h, [6, .25, 6.4], [0, -7.6, -5.9], [0, 0, 0], undefined, .4);
    [[1, 1.5], [5.5, 6.5], [10.5, 11]].forEach(([x0, x1], i) => part(8, .8 + i * .1, box(x0, x1, -.02, .03, i === 1 ? Z0 : 0, 5.95, m.ply), 'push')); [[1, 1.5], [5.5, 6.5], [10.5, 11]].forEach(([x0, x1], i) => part(15, .6 + i * .15, box(x0, x1, .46, .52, 2.83, 5.95, m.inner), 'fade')); }

  /* ---------- 9 waterproofing and stucco ---------- */
  { const mem = box(1, 11, -.03, .0, -.3, 2.83, m.membrane); mem.visible = false; grow(9, .08, .38, p => { mem.visible = p > 0; mem.scale.x = Math.max(.001, p); });
    const mask = [[0, 12, 0, Z0 - .02], [0, 1.5, Z0 - .02, Z1 + .02], [5.5, 6.5, Z0 - .02, Z1 + .02], [10.5, 12, Z0 - .02, Z1 + .02], [0, 12, Z1 + .02, 8.2], [0, 12, 8.9, 9.05]];
    mask.forEach(([a, b, c, d], i) => { const o = box(a, b + (b === 12 ? .02 : 0), -.08, .0, c, d, m.fresh, i > 3 ? lid : null); o.visible = false; grow(9, .46, 1, p => { const x = p * 12, k = clamp((x - a) / (b - a)); o.visible = k > 0; o.scale.x = Math.max(.001, k); }); });
    const roll = add(new T.CylinderGeometry(.34, .34, 3.1, 20), m.membrane); roll.rotation.x = Math.PI / 2; roll.position.set(1, -.4, 1.55); part(9, .03, roll, 'drop', 8.4); grow(9, .08, .38, p => { roll.position.x = 1.2 + 9.9 * p; });
    for (let i = 0; i < 9; i++) part(9, .4 + (i / 3 | 0) * .01, box(14 + (i % 3) * 1.7, 15.6 + (i % 3) * 1.7, -7, -5.9, .02 + (i / 3 | 0) * .42, .42 + (i / 3 | 0) * .42, m.cream), 'drop', 8.46 + .54 * (9 - i) / 9);
    const sc = group(); for (const x of [0, 4]) for (const y of [-2.7, -.9]) rod([x, y, 0], [x, y, 7.4], .06, m.steel, sc); for (const y of [-2.7, -.9]) for (const z of [3.1, 6.9]) rod([0, y, z], [4, y, z], .045, m.steel, sc); for (const x of [0, 4]) for (const z of [1.6, 3.1, 6.9]) rod([x, -2.7, z], [x, -.9, z], .045, m.steel, sc); box(-.2, 4.2, -2.7, -.9, 3.12, 3.24, m.stud, sc); lathe([[0, 0], [.3, 0], [.38, .7], [.34, .7], [.27, .06], [0, .06]], m.white, 1, -1.7, 3.24, sc); part(9, .44, sc, 'side', 8.985); grow(9, .46, 1, p => { sc.userData.x = mix(.2, 7.8, p); sc.position.x = sc.userData.x; });
    const st = box(0, 12.06, -.1, 0, 8.2, 8.9, m.stripe, lid, false); part(9, 1, st, 'plain'); }

  /* ---------- 10 roof, gutter, rain ---------- */
  const slope = x => 12.4 - x * 3.2 / 13.2, ROWS = 20;
  for (let i = 0; i < 12; i++) part(10, .03, box(3.4 + (i % 4) * 2.3, 5.4 + (i % 4) * 2.3, -5.2, -4.1, .02 + (i / 4 | 0) * .3, .3 + (i / 4 | 0) * .3, i % 2 ? m.shingle : m.oldroof), 'drop', 9.08 + .47 * (12 - i) / 12);
  for (let i = 0; i < ROWS; i++) { const x = (ROWS - 1 - i) * ROW, g = group(lid), o = box(x, x + ROW * 1.12, -.44, 12, 0, .05, m.shingle, g); onRoof(o, x, .035); o.rotation.y -= .05; part(10, .08 + (i + 1) * .47 / ROWS, g, 'drop'); }     // from the edge up, each row over the one below
  // Plain PVC pipe, no elbows or fittings: one pipe slants from the gutter to the wall and ends inside an opening cut into the pipe that runs straight down the wall
  const PVC = [13.5, 2.3], DX = 12.19, half = (r, l, parent) => { const g = new T.CylinderGeometry(r, r, l, 28, 1, true, 0, Math.PI * 1.25); g.rotateY(Math.PI * .375); return add(g, m.pvc, parent); };
  { const g = group(lid), o = half(.25, 12.8, g); o.position.set(PVC[0], 5.6, 9.02); for (const y of [-.8, 12]) { const c = add(new T.CylinderGeometry(.25, .25, .03, 28), m.pvc, g); c.position.set(PVC[0], y, 9.02); }
    lay(10, .06, .62, g, [PVC[0], 6, 9], [3, 0, -8.7], [0, 0, 0], undefined, .6);
    const v = group(); rod([DX, PVC[1], 7.95], [DX, PVC[1], 2.98], .19, m.pvc, v, 32); rod([DX, PVC[1], 3.2], [10.27, PVC[1], 3.2], .15, m.pvc, v, 28); part(10, .7, v, 'side');
    const h = group(lid); rod([PVC[0] - .02, PVC[1], 8.87], [DX, PVC[1], 7.58], .15, m.pvc, h, 28); part(10, .75, h, 'side'); }
  const ripple = tex(256, 3.2, (g, s) => { const im = g.createImageData(s, s), k = 2 * Math.PI / s, h = (x, y) => Math.sin(k * (3 * x + 2 * y)) + .7 * Math.sin(k * (-2 * x + 5 * y) + 1) + .5 * Math.sin(k * (6 * x - 3 * y) + 2) + .35 * Math.sin(k * (4 * x + 8 * y)); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const i = (y * s + x) * 4; im.data[i] = 128 + (h(x - 1, y) - h(x + 1, y)) * 210; im.data[i + 1] = 128 + (h(x, y - 1) - h(x, y + 1)) * 210; im.data[i + 2] = 255; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }, true);
  const water = new T.MeshStandardMaterial({color: '#2f9fa8', roughness: .2, metalness: .05, transparent: true, opacity: .52, normalMap: ripple, normalScale: new T.Vector2(.35, .35), emissive: '#0d5a62', emissiveIntensity: .3}), deep = new T.MeshStandardMaterial({color: '#2b7fb0', roughness: .15, transparent: true, opacity: .85, emissive: '#104a70', emissiveIntensity: .35});
  { const o = box(2, 10, .75, 2.917, FLOOR, LEDGE - .02, deep, null, false); o.visible = false; grow(10, .78, 1, p => { o.visible = p > 0; o.scale.z = Math.max(.001, p); });
    // the rain on its way: out of the pipe, along the canal, into the pool
    const f = group(), W = new T.MeshStandardMaterial({color: '#6fc3e6', roughness: .1, transparent: true, opacity: .8, emissive: '#2a7fa8', emissiveIntensity: .35}); rod([10.33, PVC[1], 3.2], [10.33, PVC[1], CZ], .07, W, f); box(10.18, 10.49, .76, 2.5, CZ, CZ + .1, W, f, false); box(9.84, 10.18, .77, 1.06, CZ, CZ + .08, W, f, false); const fall = box(9.78, 9.86, .79, 1.04, LEDGE - .3, CZ + .06, W, f, false); part(10, .78, f, 'plain', 10.002); }
  const N = 700, rainG = new T.BufferGeometry(), rp = new Float32Array(N * 6), seed = []; for (let i = 0; i < N; i++) seed.push([-12 + rnd() * 42, -20 + rnd() * 40, rnd() * 30]); rainG.setAttribute('position', new T.BufferAttribute(rp, 3)); const rain = new T.LineSegments(rainG, new T.LineBasicMaterial({color: '#dcecf5', transparent: true, opacity: .0})); rain.frustumCulled = false; R.add(rain);

  /* ---------- 11 windows and sills ---------- */
  WIN.forEach(([a, b], i) => { const g = group(), f = (x0, x1, z0, z1, y = .02, mat = m.dark) => box(x0, x1, y, y + .22, z0, z1, mat, g), t = .13; f(a, b, Z0, Z0 + t); f(a, b, Z1 - t, Z1); f(a, a + t, Z0, Z1); f(b - t, b, Z0, Z1); const c = (a + b) / 2; f(c - .08, c + .08, Z0, Z1, .0); box(a + t, c, .12, .14, Z0 + t, Z1 - t, m.glass, g, false); box(c, b - t, .06, .08, Z0 + t, Z1 - t, m.glass, g, false); rod([c + .22, -.08, 4.1], [c + .22, -.08, 4.8], .035, m.steel, g); lay(11, .05 + i * .08, .4 + i * .36, g, [c, .13, Z0], [0, -6.4 - i * .5, -Z0 + .12], [-.16, 0, 0], undefined, .5); const s = box(a - .14, b + .14, -.62, .1, 2.8, 2.93, m.sill); { const h = group(); h.add(s); lay(11, .22 + i * .06, .55 + i * .42, h, [c, -.2, 2.85], [i ? 4.6 : -4.4, -4, -2.75], [0, 0, 0], undefined, .4); } });

  /* ---------- 12 middle wall and door ---------- */
  { stack(12, .02, [.1, .14, .18, .22, .26, .3], [14.5, 22, .5, 1.5, .02, .22], m.stud); stack(12, .05, [.36, .4, .44], [15, 21, 2.6, 6, .02, .14], m.inner); const side = onSide(); saw(12, .47, .57, [[D0, .1], [D0, DZ], [D1, DZ], [D1, .1]], {parent: side, until: 11.62});
    for (let i = 0; i < 9; i++) part(12, .08 + i * .028, box(.1 + i * 1.4, .25 + i * 1.4, 11.8, 12.1, .02, slope(i * 1.4) - .4, m.stud), 'rise'); const w = prism([[0, .02], [11.5, .02], [11.5, 9.1], [0, 11.95]], 11.7, 11.8, m.inner); w.visible = false; grow(12, .34, .46, p => { w.visible = p > 0; w.scale.z = Math.max(.001, p); });
    const plug = box(11.5, 12, D0, D1, 0, DZ, m.stucco); parts.push({from: 11.6, until: 99, o: plug, v: 0, last: -1, keep: true, fn: (o, v) => { o.visible = v < 1; o.position.x = 11.5 + 5 * v; o.scale.setScalar(1 - v * .6); }});
    const d = group(); box(11.86, 12.02, D0 + .12, D1 - .12, .04, DZ - .12, m.door, d); for (const b of [[D0, D0 + .14, 0, DZ], [D1 - .14, D1, 0, DZ], [D0, D1, DZ - .14, DZ]]) box(11.6, 12.08, b[0], b[1], b[2], b[3], m.white, d); box(12.02, 12.05, D0 + .3, D1 - .3, .15, .95, m.steel, d); rod([12.16, D0 + .55, 3.2], [12.16, D0 + .55, 4.1], .05, m.steel, d); lay(12, .65, .8, d, [12, 8.8, 0], [4.4, 1.4, .05], [0, -.12, 0], undefined, .3); const k = group(); box(12, 12.12, D0 - .7, D0 - .4, 3.9, 4.5, m.black, k); box(12.12, 12.13, D0 - .65, D0 - .45, 4.05, 4.4, lamp('#9fe0dd'), k); box(12.02, 12.25, D0 + .8, D0 + 1.8, 6.45, 6.75, m.steel, k); part(12, 1, k, 'plain'); }

  /* ---------- 13 lights ---------- */
  const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const dy = y / 128, w = .1 + dy * .75, dx = Math.abs(x - 64) / 64 / w, v = Math.max(0, 1 - dx * dx) * Math.exp(-dy * 2.6) * Math.min(1, dy * 26) * (1 - dy), i = (y * 128 + x) * 4; im.data[i] = 255; im.data[i + 1] = 205; im.data[i + 2] = 140; im.data[i + 3] = 255 * v; } g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; })();
  const glow = new T.MeshBasicMaterial({map: glowT, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false}), bulb = lamp('#ffe2b0');
  let nth = 0;
  function sconce(x, y, z, side, at) { { const j = group(); j.position.set(x, y, z); if (side) j.rotation.z = Math.PI / 2; box(-.2, .2, -.1, 0, .2, .65, m.steel, j); rod([0, -.08, .4], [.12, -.3, -.3], .03, m.orange, j, 6); rod([.02, -.08, .4], [-.1, -.32, -.2], .03, m.black, j, 6); part(13, .1 + nth++ * .05, j, 'fade', 12 + at); } const g = group(); g.position.set(x, y, z); if (side) g.rotation.z = Math.PI / 2; box(-.16, .16, -.34, 0, 0, .9, m.dark, g); box(-.12, .12, -.3, -.04, -.03, .0, bulb, g, false); const p = add(new T.PlaneGeometry(6.5, 7), glow, g, false); p.receiveShadow = false; p.rotation.x = Math.PI / 2; p.position.set(0, -.06, -3.45); part(13, at, g, 'fade'); }
  [-4.7, -15, -27].forEach((x, i) => sconce(x, -3.05, 7.4, false, .6 + i * .05)); [3.8, 17, 31, 66].forEach((y, i) => sconce(12.05, y, 7, true, .75 + i * .05));
  { const s = group(); s.position.set(15.5, -6, 1.1); for (const y of [-.7, .6]) { const w = add(new T.CylinderGeometry(1.1, 1.1, .1, 28), m.ply, s); w.position.y = y + .05; } const c = add(new T.CylinderGeometry(.8, .8, 1.2, 28), m.orange, s); part(13, .04, s, 'side', 12.97); grow(13, .1, .45, p => { c.scale.set(1 - .5 * p, 1, 1 - .5 * p); });
    const l = group(); for (const x of [0, 1.4]) rod([x, 0, 0], [x, 1.9, 8.6], .06, m.steel, l); for (let i = 1; i < 9; i++) rod([0, i * .211, i * .955], [1.4, i * .211, i * .955], .045, m.steel, l); l.position.set(-4, -5.1, 0); part(13, .07, l, 'push', 12.97); }
  const inside = [new T.PointLight('#ffdfb4', 0, 26, 1.4), new T.PointLight('#ffdfb4', 0, 24, 1.4)], under = new T.PointLight('#ffcf94', 0, 17, 1.5); inside[0].position.set(3.6, 5.6, 7.6); inside[1].position.set(9, 6, 7.2); under.position.set(6, -2.1, 6.3); R.add(...inside, under);
  { const g = group(lid); for (const x of [3.6, 8.6]) box(x - .2, x + .2, 3.5, 8.5, 8.2, 8.35, bulb, g, false); part(13, .5, g, 'fade'); const p = group(); box(.02, .3, 8.6, 9.8, 4, 6, m.steel, p); rod([.2, 9.2, 6], [.2, 9.2, 9.6], .05, m.steel, p); part(13, .25, p, 'fade'); const v = group(); box(12, 12.35, 5.3, 6.4, 7.1, 7.9, m.steel, v); for (let i = 0; i < 4; i++) box(12.35, 12.42, 5.35, 6.35, 7.16 + i * .18, 7.24 + i * .18, m.dark, v); part(13, 1, v, 'side'); }

  /* ---------- 14 water and heating ---------- */
  const pool = box(2, 10, .583, 3.083, PLATE, WATER, water, null, false); pool.visible = false; grow(14, .74, .97, p => { pool.visible = p > 0; pool.scale.z = Math.max(.001, p); });
  { const g = group(); box(1, 2.6, 8.6, 9.8, 0, .3, m.dark, g); const t = add(new T.CylinderGeometry(.62, .62, 2.6, 28), m.white, g); t.rotation.x = Math.PI / 2; t.position.set(1.8, 9.2, 1.6); part(14, .05, g, 'drop'); const h = group(); box(3.2, 5, 10.6, 11.5, 1.8, 3.6, m.teal, h); box(3.6, 4.6, 10.55, 10.6, 2.9, 3.3, lamp('#c9f1ee'), h); part(14, .11, h, 'drop'); [[[2.4, 9.2, 1], [4.1, 9.2, 1]], [[4.1, 9.2, 1], [4.1, 11, 1.9]], [[1.8, 9.2, 2.8], [1.8, 9.2, 3.3]], [[1.8, 9.2, 3.3], [2.4, 2.8, 3.3]], [[2.4, 2.8, 3.38], [2.4, 2.8, 2.95]], [[4.8, 11, 1.9], [4.8, 3.9, .5]]].forEach((q, i) => part(14, .16 + i * .035, rod(q[0], q[1], .1, m.white), 'drop')); }
  { const b = group(); b.position.set(8.5, 1.8, 2.42); for (const [z, r] of [[0, .5], [.32, .57], [.62, .64]]) { const t = add(new T.TorusGeometry(r, .022, 8, 40), m.steel, b); t.position.z = z; } for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; rod([.5 * Math.cos(a), .5 * Math.sin(a), 0], [.64 * Math.cos(a), .64 * Math.sin(a), .62], .012, m.steel, b, 5); } const h = add(new T.TorusGeometry(.62, .025, 8, 30, Math.PI), m.steel, b); h.rotation.x = Math.PI / 2; h.position.z = .62; lathe([[0, .08], [.32, .08], [.34, .12], [.34, .5], [.37, .52], [.33, .53], [.31, .5], [.31, .14], [0, .12]], m.copper, 0, 0, 0, b); part(14, 1, b, 'drop'); }

  // three granite plates on the ledges; only the middle one has the two holes, 4 by 4 inches. They wait on the floor, then go up, over and down
  [2, 7.36, 4.68].forEach((x0, i) => { const w = 2.64, s = new T.Shape(); s.moveTo(-w / 2, -1.23); s.lineTo(w / 2, -1.23); s.lineTo(w / 2, 1.23); s.lineTo(-w / 2, 1.23); s.closePath(); if (i === 2) for (const x of [-w / 4, w / 4]) { const p = new T.Path(); p.moveTo(x - .167, -.167); p.lineTo(x - .167, .167); p.lineTo(x + .167, .167); p.lineTo(x + .167, -.167); p.closePath(); s.holes.push(p); }
    const o = add(new T.ExtrudeGeometry(s, {depth: .1, bevelEnabled: false}), m.granite), A = [7.2, 6.3, .3 - i * .12], B = [x0 + w / 2, 1.833, LEDGE], UP = 3.9; part(14, .38, o, 'plain');
    parts.push({from: 13 + .42 + i * .08, until: 99, o, v: 0, last: -1, keep: true, secs: 1.4, fn: (_, v) => { const a = smooth(clamp(v / .3)), b = smooth(clamp((v - .25) / .45)), c = smooth(clamp((v - .7) / .3)); o.position.set(mix(A[0], B[0], b), mix(A[1], B[1], b), mix(mix(A[2], UP, a), B[2], c)); }}); });

  /* ---------- 15 inside ---------- */
  { const f = box(.02, 11.5, 3.68, 11.7, .02, .06, m.epoxy, null, false); f.visible = false; { const o = group(); const c = add(new T.CylinderGeometry(.2, .2, 1.6, 18), m.white, o); c.rotation.z = Math.PI / 2; c.position.z = .28; rod([0, 0, .28], [0, 1.6, 3.4], .045, m.orange, o); part(15, .04, o, 'plain', 14.52); grow(15, .06, .5, p => { o.position.set(1.4 + 8.6 * Math.abs((p * 5) % 2 - 1), 3.9 + 7.6 * p, 0); }); [[1.2, 10.6], [2.1, 10.9], [1.6, 10]].forEach(([x, y], i) => part(15, .02, lathe([[0, 0], [.34, 0], [.38, .75], [0, .78]], i ? m.white : m.teal, x, y, .06), 'drop', 14.98)); }
    grow(15, .06, .5, p => { f.visible = p > 0; f.scale.y = Math.max(.001, p); }); const w = [box(.0, .06, .5, 11.7, 0, 9.5, m.inner, null, false), box(11.44, 11.5, .5, D0, 0, 8.9, m.inner, null, false), box(11.44, 11.5, D1, 11.7, 0, 8.9, m.inner, null, false)]; w.forEach(o => { o.visible = false; grow(15, .54, 1, p => { o.visible = p > 0; o.scale.z = Math.max(.001, p); }); }); }

  /* ---------- 16 tablets and card readers ---------- */
  const scr = (() => { const c = document.createElement('canvas'); c.width = 192; c.height = 272; const g = c.getContext('2d'); g.fillStyle = '#d6efee'; g.fillRect(0, 0, 192, 272); g.fillStyle = '#123f44'; g.textAlign = 'center'; g.font = '600 30px Plus Jakarta Sans,sans-serif'; g.fillText('Welcome', 96, 78); g.fillStyle = '#1c666c'; g.fillRect(28, 176, 136, 48); g.fillStyle = '#fff'; g.font = '600 24px Plus Jakarta Sans,sans-serif'; g.fillText('Open', 96, 208); g.strokeStyle = '#1c8a92'; g.lineWidth = 6; for (const y of [116, 136]) { g.beginPath(); for (let x = 40; x <= 152; x += 4) g.lineTo(x, y + 6 * Math.sin((x - 40) / 9)); g.stroke(); } const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; })();
  [.75, 11.25].forEach((x, i) => { part(16, .08 + i * .42, box(x - .2, x + .2, -.11, -.06, 3.8, 5.05, m.steel), 'push'); { const w = group(); rod([x, -.12, 4.7], [x + .12, -.3, 4.2], .025, m.orange, w, 6); rod([x, -.12, 4.0], [x - .1, -.28, 3.6], .025, m.black, w, 6); part(16, .16 + i * .42, w, 'plain', 15 + .3 + i * .42); } const g = group(), e = group(); box(x - .32, x + .32, -.24, -.06, 4.35, 5.25, m.black, g); const s = add(new T.PlaneGeometry(.54, .77), new T.MeshBasicMaterial({map: scr}), g, false); s.rotation.x = Math.PI / 2; s.position.set(x, -.245, 4.8); box(x - .2, x + .2, -.3, -.06, 3.72, 4.16, m.black, e); box(x - .13, x + .13, -.31, -.3, 3.84, 3.87, lamp('#9fe0dd'), e, false); part(16, .3 + i * .42, g, 'push'); part(16, .46 + i * .54, e, 'push'); });

  /* ---------- 17 awning ---------- */
  { const f = group(); for (const x of [.5, 4.2, 7.8, 11.5]) { rod([x, -.08, 8], [x, -2.82, 7.24], .05, m.steel, f); rod([x, -.08, 6.75], [x, -2.82, 6.62], .04, m.steel, f); rod([x, -2.82, 6.62], [x, -2.82, 7.24], .05, m.steel, f); } for (const [y, z] of [[-.1, 8], [-2.82, 7.24], [-2.82, 6.62]]) rod([.5, y, z], [11.5, y, z], .05, m.steel, f); lay(17, .06, .34, f, [6, -1.4, 6.6], [0, -5.2, -6.55], [0, 0, 0], undefined, .5);
    const roll = add(new T.CylinderGeometry(.24, .24, 11.2, 20), m.canvas); roll.rotation.z = Math.PI / 2; const h = group(); h.add(roll); roll.position.set(6, -.3, 8.2); lay(17, .16, .5, h, [6, -.3, 8.2], [0, -9.4, -7.95], [0, 0, 0], 16.99, .3); grow(17, .56, .95, p => { roll.scale.set(1 - .7 * p, 1, 1 - .7 * p); });
    const g = group(), A = .4, B = 11.6, D = 2.9, zt = 8.1, zf = 7.3, zb = 6.55, n = 40, k = 10, v = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { const t = j / k; v.push(mix(A, B, i / n), -.08 - (D - .08) * t, mix(zt, zf, t) - .07 * Math.sin(Math.PI * t) * (1 - Math.pow(Math.abs(Math.cos(Math.PI * i / n * 4)), 4))); } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j; ix.push(a, a + 1, a + k + 2, a, a + k + 2, a + k + 1); }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(v, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); q.setIndex(ix); q.computeVertexNormals(); add(q, m.canvas, g); box(A, B, -D - .03, -D, zb, zf, m.canvas, g);
    for (const x of [A, B]) { const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute([x, -.08, zt, x, -D, zf, x, -D, zb, x, -.08, zb + .1], 3)); s.setIndex([0, 1, 2, 0, 2, 3]); s.computeVertexNormals(); add(s, m.canvas, g); rod([x, -.08, zt + .02], [x, -D, zf + .02], .035, m.cream, g, 8); } for (const z of [zb, zf]) rod([A, -D - .03, z], [B, -D - .03, z], .035, m.cream, g, 8);
    const c = document.createElement('canvas'); c.width = 2048; c.height = 160; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; const write = () => { const x = c.getContext('2d'); x.clearRect(0, 0, 2048, 160); x.fillStyle = '#f3ead6'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 134px "Plus Jakarta Sans",sans-serif'; x.fillText('Kingston Keilim Mikvah', 1024, 84); t.needsUpdate = true; dirty = 3; }; const s = add(new T.PlaneGeometry(9.6, .75), new T.MeshStandardMaterial({map: t, transparent: true, emissiveMap: t, emissive: '#fff', emissiveIntensity: .25, roughness: .8}), null, false); s.rotation.x = Math.PI / 2; s.position.set(6, -D - .045, (zb + zf) / 2); part(17, 1, s, 'fade');
    write(); document.fonts && document.fonts.load('600 112px "Plus Jakarta Sans"').then(write, () => {}); g.visible = false; grow(17, .54, .95, p => { g.visible = p > 0; g.scale.y = Math.max(.02, p); g.position.z = (1 - p) * .5; }); }

  /* ---------- 18 bollards, paving, parking ---------- */
  { const p = box(-23, 14, -17, -.1, .0, .02, m.newasph, null, false); p.visible = false; grow(18, 0, .4, k => { p.visible = k > 0; p.scale.x = Math.max(.001, k); }); { const o = group(); for (const x of [-1.7, 1.7]) { const w = add(new T.CylinderGeometry(.85, .85, 2.9, 28), m.steel, o); w.position.set(x, 0, .87); } box(-2, 2, -1.1, 1.1, 1.3, 2.5, m.orange, o); box(-.6, .3, -.5, .5, 2.5, 3, m.black, o); for (const y of [-1, 1]) for (const x of [-1.2, .9]) rod([x, y, 2.5], [x, y, 5], .05, m.dark, o); box(-1.4, 1.1, -1.15, 1.15, 5, 5.15, m.orange, o); part(18, .02, o, 'plain', 17.44); grow(18, 0, .4, k => { o.position.set(-23 + 36.4 * k, -8.6, .02); }); }
    [2.3, 9.7].forEach((x, i) => { const g = group(); lathe([[0, 0], [.42, 0], [.42, .06], [.28, .1], [.28, 3.35], [.22, 3.5], [0, 3.54]], m.dark, x, -4.5, .02, g); lathe([[.285, 2.6], [.285, 2.9]], m.steel, x, -4.5, .02, g); lay(18, .44, .52 + i * .08, g, [x, -4.5, 0], [i ? -4 : 1.6, -4, .45], [0, 1.571, 0], undefined, .4); });
    [[-22, -1.5, -5.0, -4.7], [-22, -1.5, -13.3, -13], [-22, -21.7, -13.3, -4.7], [-1.8, -1.5, -13.3, -4.7]].forEach((b, i) => part(18, .7 + i * .05, box(...b, .02, .035, m.paint, null, false), 'plain')); const c = document.createElement('canvas'); c.width = 512; c.height = 288; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; const w = () => { x.fillStyle = '#1f5a60'; x.fillRect(0, 0, 512, 288); x.fillStyle = '#f3ead6'; x.textAlign = 'center'; x.font = '600 88px "Plus Jakarta Sans",sans-serif'; x.fillText('Reserved', 256, 130); x.font = '600 66px "Plus Jakarta Sans",sans-serif'; x.fillText('for keilim', 256, 220); t.needsUpdate = true; dirty = 3; }; w(); document.fonts && document.fonts.load('600 88px "Plus Jakarta Sans"').then(w, () => {}); const g = group(); box(-11.6, -8.4, -3.2, -3.05, 4.6, 6.4, m.door, g); const s = add(new T.PlaneGeometry(3.1, 1.74), new T.MeshStandardMaterial({map: t, roughness: .6}), g, false); s.rotation.x = Math.PI / 2; s.position.set(-10, -3.21, 5.5); part(18, 1, g, 'push'); }

  /* ---------- light and sky ---------- */
  const sun = new T.DirectionalLight('#fff1da', 2.4), hemi = new T.HemisphereLight('#dfeaf5', '#8d7a66', .95), fillL = new T.DirectionalLight('#cfe0f2', .35); sun.position.copy(P(34, -48, 46)); sun.target.position.copy(P(5, 4, 2)); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -34, right: 34, top: 30, bottom: -26, near: 10, far: 140}); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; fillL.position.copy(P(-40, -30, 20)); scene.add(sun, sun.target, hemi, fillL);
  const U = {a: {value: new T.Color()}, b: {value: new T.Color()}, c: {value: new T.Color()}}, sky = new T.Mesh(new T.SphereGeometry(600, 32, 20), new T.ShaderMaterial({side: T.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b,c;void main(){float h=max(p.y,0.);vec3 k=mix(a,b,smoothstep(0.,.16,h));gl_FragColor=vec4(mix(k,c,smoothstep(.1,.6,h)),1.);\n#include <encodings_fragment>\n}'})); scene.add(sky); scene.fog = new T.Fog('#fff', 120, 480);
  { const e = new T.Scene(); e.add(new T.Mesh(new T.SphereGeometry(50, 24, 16), new T.ShaderMaterial({side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){vec3 g=mix(vec3(.16,.14,.12),vec3(.62,.66,.72),smoothstep(-.1,.15,p.y));gl_FragColor=vec4(mix(g,vec3(.35,.5,.72),smoothstep(.2,.9,p.y)),1.);}'}))); const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(e, .03).texture; }
  const C = (a, b, t, o) => o.set(a).lerp(new T.Color(b), t);
  const lidMeshes = []; const cache = new Map(); lid.traverse(o => { if (!o.isMesh) return; if (!cache.has(o.material)) { const c = o.material.clone(); c.transparent = true; cache.set(o.material, c); } o.userData.solid = o.material; o.userData.ghost = cache.get(o.material); lidMeshes.push(o); });

  /* ---------- where to stand for each step: eye, look at, [cut open the ground, see through the roof] ---------- */
  const VIEW = [null, [[20, -31.5, 10], [8.6, -2, 3]], [[17.5, -41, 13.5], [3.3, -4.2, 2]], [[17, -27, 8], [6.4, 0, 3.6]], [[12, -30, 15], [11, -3.5, .6], 1], [[13, -19, 10.5], [6.2, .8, -.5], 1], [[14, -20, 9.5], [6.2, .5, -.4], 1], [[11, -24, 12.5], [3, -1, .8], 1], [[15, -24, 7], [6.2, 0, 4]], [[13, -22, 5.6], [6.2, 0, 3.8]], [[27, -21, 12.5], [8.2, 1, 5]], [[12.5, -18, 6.4], [6.2, 0, 4.2]], [[32, -5, 15], [8.4, 6, 3], 0, 1], [[31, -29, 6.4], [6.6, 0, 5]], [[4.4, 8.8, 15], [6.2, 2.5, 1], 0, 1], [[13.6, 9.2, 20], [6, 5.6, 0], 0, 1], [[13, -15.5, 5.7], [6.8, 0, 4.4]], [[21, -24, 5.9], [5.6, 0, 5.6]], [[28, -28, 5.8], [3.4, 0, 5.8]]];

  const RAIN = VIEW.push([[4.6, 10.6, 11.6], [7.9, 1.7, 1.6], 0, 1]) - 1, TANK = VIEW.push([[13.8, 6.6, 17.6], [6, 4.6, 1.2], 0, 1]) - 1;
  const seenFrom = s => s === 10 && prog[9] > .765 ? RAIN : s === 14 && prog[13] < .365 ? TANK : s;       // the rain is seen from inside; the water step starts at the tank and then goes to the pool

  /* ---------- running it ---------- */
  // the camera steps back to these while something drives in, then returns by itself
  const WIDE = {truck: [[6, -50, 19], [-9, -4, 3]], digger: [[15, -52, 22], [12, -10, 1]]};
  let wide = null, hold = 0;
  let W = 1, H = 1, seen = true, step = 0, from = 0, amount = 0, move = null, cut = 0, ghost = 0, dusk = 0, duskTo = 0, last = 0, shadowAge = 0, spinAt = 0;
  const far = () => Math.pow(Math.max(1, 1.45 / (W / H)), .6);
  function eye(s) { const v = wide ? WIDE[wide] : VIEW[seenFrom(s)], a = P(...v[0]), b = P(...v[1]); return {p: a.sub(b).multiplyScalar(far()).add(b), t: b}; }
  function go(s, now) { const e = eye(s); if (now || still) { cam.position.copy(e.p); ctl.target.copy(e.t); move = null; } else move = {p0: cam.position.clone(), t0: ctl.target.clone(), ...e, k: 0}; dirty = 3; }
  ctl.addEventListener('start', () => { move = null; wide = null; }); ctl.addEventListener('change', () => { dirty = Math.max(dirty, 1); });
  function set(a) {
    if (Math.abs(a - amount) > 2500) snap = true;            // a big jump shows its result at once
    amount = a; let c = 0, s = STEPS.length; STEPS.forEach((q, i) => { prog[i] = clamp((a - c) / q.cost); c += q.cost; if (a <= c && s === STEPS.length) s = i + 1; });
    if (s !== step) { const first = !step; step = s; wide = null; from = seenFrom(s); go(s, first); } else if (from !== seenFrom(s)) { from = seenFrom(s); go(s); }
    duskTo = .7 * smooth(prog[12]) + .1 * prog[13] + .2 * clamp((prog[16] + prog[17]) / 2); dirty = 3;
  }
  const total = () => { let t = 0; for (const p of prog) { t += p; if (p < 1) break; } return t; };
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (!seen) return; tick(dt, now);
  }
  function tick(dt, now) {
    let busy = false; const at = total(), quick = still || snap; snap = false;
    for (const g of growing) { const v = clamp((prog[g.step] - g.a) / (g.b - g.a)); if (v !== g.last) { g.fn(v); g.last = v; busy = true; } }
    for (const p of parts) { const to = at >= p.from - 1e-6 && at < p.until ? 1 : 0; if (p.v !== to || p.last < 0) { const arrives = p.wide && to && !still && Math.ceil(p.from) === step, fast = quick && !arrives ? 1 : dt / (p.secs || .75); if (arrives && p.v === 0) { wide = p.wide; hold = .7; go(step); } p.v = to > p.v ? Math.min(1, p.v + fast) : Math.max(0, p.v - fast); if (!p.keep) p.o.visible = p.v > 0; p.fn(p.o, p.v); p.last = p.v; busy = true; } }
    for (const f of live) if (f(dt, now)) busy = true;
    const v = VIEW[seenFrom(step)], ease = (a, b) => still || Math.abs(b - a) < .004 ? b : a + (b - a) * Math.min(1, dt * 4.5), c0 = cut, g0 = ghost, d0 = dusk; cut = ease(cut, v[2] || 0); ghost = ease(ghost, v[3] || 0); dusk = ease(dusk, duskTo);
    if (c0 !== cut || busy) { cover.material.transparent = cut > 0; cover.material.opacity = 1 - cut; cover.material.depthWrite = cut < .5; cover.visible = cut < .99; }
    const ff = step === 7 ? .3 : 1; if (frontForm.opacity !== ff) { frontForm.opacity = frontStud.opacity = ff; frontForm.depthWrite = frontStud.depthWrite = ff > .5; frontForm.needsUpdate = frontStud.needsUpdate = true; }
    if (g0 !== ghost || busy) { const on = ghost > .01; for (const o of lidMeshes) { o.material = on ? o.userData.ghost : o.userData.solid; o.castShadow = ghost < .4; } cache.forEach((c, k) => { c.opacity = 1 - .98 * ghost; c.depthWrite = ghost < .4; }); }
    if (d0 !== dusk || dirty > 2) { const n = dusk; C('#eceae3', '#e7b496', n, U.a.value); C('#cfdde8', '#8f93ab', n, U.b.value); C('#86aed3', '#2c5480', n, U.c.value); C('#dfe3e4', '#b7a3a3', n, scene.fog.color); sun.intensity = mix(2.3, .34, n); C('#fff0d8', '#ffb98f', n, sun.color); hemi.intensity = mix(.8, .42, n); C('#e3edf6', '#8fa3c8', n, hemi.color); C('#a08a72', '#57504c', n, hemi.groundColor); fillL.intensity = mix(.3, .16, n); scene.traverse(o => { if (o.isMesh && o.material.envMapIntensity !== undefined) o.material.envMapIntensity = mix(.75, .3, n); }); }
    const on = clamp((prog[12] - .5) * 3); inside.forEach(l => { l.intensity = on * mix(.45, 1.15, dusk); }); under.intensity = clamp(prog[16] * 1.4 + on * .35) * mix(0, 1.5, dusk); glow.opacity = on * mix(.12, .85, dusk);
    for (const l of lines) { const nx = l.step === step || l.step === step - 1; l.I.count = Math.ceil(l.n * smooth(prog[0])); const done = prog[l.step] > (l.step === 6 ? .02 : .35); l.I.visible = l.I.count > 0 && !done && (step < 3 || nx); l.I.material.opacity = step < 3 ? .95 : .8; l.I.material.color.set(step > 2 && nx ? '#c9602f' : '#0e8a95'); if (l.step === 6 && step > 2) l.I.visible = false; }
    rain.visible = step === 10; if (rain.visible) { rain.material.opacity = .55; for (let i = 0; i < N; i++) { const s = seed[i]; if (!still) s[2] = (s[2] - dt * 38 + 60) % 30; const roof = s[1] > -.6 && s[1] < 12 && s[0] > 0 && s[0] < 13.6 ? slope(s[0]) : s[0] < .5 && s[1] > -3 ? 14.3 : 0, z = s[2] < roof ? -90 : s[2]; rp.set([s[0], s[1], z, s[0] - .05, s[1], z + .9], i * 6); } rainG.attributes.position.needsUpdate = true; dirty = Math.max(dirty, 1); }
    if (wide && !parts.some(p => p.wide === wide && p.v > 0 && p.v < 1) && (hold -= dt) < 0) { wide = null; go(step); }
    if (digger.visible && step === 4 && parts.find(p => p.wide === 'digger').v === 1) { const p = prog[3]; if (p < 1 || DIG.t > 0) { DIG.t = still ? .3 : DIG.t + dt / 4.2; if (DIG.t >= 1) DIG.t = p < 1 ? DIG.t - 1 : 0; DIG.at(DIG.t, p); busy = true; } }
    if (move) { move.k = Math.min(1, move.k + dt / 1.5); const k = smooth(smooth(move.k)); cam.position.lerpVectors(move.p0, move.p, k); ctl.target.lerpVectors(move.t0, move.t, k); if (move.k === 1) move = null; busy = true; }
    ctl.update();
    if (pool.visible && !still) { ripple.offset.set(now / 26000, now / 34000); dirty = Math.max(dirty, 1); }
    if (busy || c0 !== cut || g0 !== ghost || d0 !== dusk) dirty = 3;
    if (dirty > 0) { if (dirty > 1) gl.shadowMap.needsUpdate = true; gl.render(scene, cam); dirty--; }
  }
  function size() { const r = canvas.parentElement.getBoundingClientRect(); if (!r.width || !r.height) return; const full = r.width, pad = covered(); W = full - pad; H = r.height; gl.setSize(full, H, false); cam.aspect = W / H; if (pad) cam.setViewOffset(W, H, 0, 0, full, H); else cam.clearViewOffset(); cam.updateProjectionMatrix(); if (step) go(step, true); dirty = 3; }
  const ro = new ResizeObserver(size); ro.observe(canvas.parentElement); size();
  const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; dirty = 3; }); io.observe(canvas);
  requestAnimationFrame(frame);
  return {set, view: () => { wide = null; go(step); }, zoom: k => { move = null; wide = null; const d = cam.position.clone().sub(ctl.target); d.setLength(Math.max(7, Math.min(90, d.length() * k))); cam.position.copy(ctl.target).add(d); dirty = 3; }, get step() { return step; }, settle: () => { const r = gl.render; gl.render = () => {}; for (let i = 0; i < 90; i++) tick(.05, last); gl.render = r; dirty = 3; tick(.001, last); }};
}
