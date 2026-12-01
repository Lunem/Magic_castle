// The cave dragon: an original design, low-poly like the castle. A long tapering head with swept-back
// horns and almond eyes, a supple neck, a deep chest, slim digitigrade legs, two bat-like wings,
// olive-green scales with sand-coloured belly plates, and fire from the back of its throat.
// Model units: about 1 = 1 m, y up, head towards +z, feet on y = 0. One dragon per page.
//
//   import { dragon } from './dragon.js';
//   scene.add(dragon.root);              // place, turn and scale dragon.root as you like
//   dragon.wake(); dragon.fire(); dragon.stand(true); dragon.sleep();
//   dragon.step(dt) every frame; dragon.setViewHeight(innerHeight) on resize
import * as THREE from 'three';

// ---------- small helpers ----------
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

function jitter(geo, amount) {   // a little irregularity, same for vertices that share a spot
  const P = geo.attributes.position, seen = new Map();
  for (let i = 0; i < P.count; i++) {
    const key = `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`;
    if (!seen.has(key)) seen.set(key, [(rnd() - 0.5) * amount, (rnd() - 0.5) * amount, (rnd() - 0.5) * amount]);
    const d = seen.get(key);
    P.setXYZ(i, P.getX(i) + d[0], P.getY(i) + d[1], P.getZ(i) + d[2]);
  }
  return geo;
}

// A shape lofted through cross-sections along z: [z, half width, height above, depth below, y offset].
function loft(sections, sides = 12, squareness = 2.6) {
  const pos = [], idx = [];
  for (const [z, hw, top, bot, yo] of sections)
    for (let k = 0; k < sides; k++) {
      const a = k / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const cx = Math.sign(c) * Math.abs(c) ** (2 / squareness), sy = Math.sign(s) * Math.abs(s) ** (2 / squareness);
      pos.push(cx * hw, yo + sy * (sy > 0 ? top : bot), z);
    }
  const n = sections.length;
  for (let i = 0; i < n - 1; i++)
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k, b = i * sides + (k + 1) % sides, c = a + sides, d = b + sides;
      idx.push(a, c, b, b, c, d);
    }
  const c0 = pos.length / 3; pos.push(0, sections[0][4], sections[0][0]);
  const c1 = c0 + 1; pos.push(0, sections[n - 1][4], sections[n - 1][0]);
  for (let k = 0; k < sides; k++) {
    idx.push(c0, k, (k + 1) % sides);
    idx.push(c1, (n - 1) * sides + (k + 1) % sides, (n - 1) * sides + k);
  }
  for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];   // faces turned outwards
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

// A tapering tube through points (horns, claws, legs, wing bones). aTube = (distance along the tube,
// distance round it): the scales follow it, pointing down the tube.
function taper(points, r0, r1, sides = 7) {
  const pos = [], tube = [], idx = [], n = points.length, S = sides + 1;   // the seam column is doubled
  let along = 0;
  for (let i = 0; i < n; i++) {
    const p = points[i], t = points[Math.min(i + 1, n - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize();
    if (i) along += p.distanceTo(points[i - 1]);
    const ref = Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(t, ref).normalize(), v = new THREE.Vector3().crossVectors(u, t);
    const r = lerp(r0, r1, i / (n - 1));
    for (let k = 0; k <= sides; k++) {
      const a = k / sides * Math.PI * 2 + Math.PI / 2;   // the seam on top
      pos.push(p.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r, p.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r, p.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r);
      tube.push(along, (k / sides) * Math.PI * 2 * Math.max(r, 0.15));
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let k = 0; k < sides; k++) {
      const a = i * S + k, b = a + 1;
      idx.push(a, a + S, b, b, a + S, b + S);
    }
  const tip = pos.length / 3, last = points[n - 1];
  pos.push(last.x, last.y, last.z); tube.push(along, 0);
  for (let k = 0; k < sides; k++) idx.push((n - 1) * S + k, tip, (n - 1) * S + k + 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aTube', new THREE.Float32BufferAttribute(tube, 2));
  geo.setIndex(idx);
  return geo;
}
const curve = (pts, n = 10) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))).getPoints(n);

// ---------- skin: olive-green scales with a bronze sheen, sand-coloured belly plates, ember cracks that glow with the heat ----------
const heat = { value: 0 }, flick = { value: 0 };
let neon = false;   // the Electro look (see setNeon)
const SKIN_COLORS = { uGreen: { value: new THREE.Color(0x46552c) }, uBronze: { value: new THREE.Color(0x6e5a32) }, uBelly: { value: new THREE.Color(0xb8a06a) } };
function skin({ metal = 0.25, rough = 0.6 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: metal, roughness: rough, flatShading: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.uHeat = heat; sh.uniforms.uFlick = flick; Object.assign(sh.uniforms, SKIN_COLORS);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSkin;\nattribute float aHeat, aBelly;\nvarying vec3 vSk;\nvarying float vHeat, vBelly;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSk = aSkin; vHeat = aHeat; vBelly = aBelly;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uHeat, uFlick;
        uniform vec3 uGreen, uBronze, uBelly;
        varying vec3 vSk; varying float vHeat, vBelly;
        float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {   // back and flanks: overlapping rounded scales, each one olive green to bronze, darker at its edge
          float row = floor(vSk.x * 4.0);                        // rows across the flow
          vec2 f = vec2(fract(vSk.y * 4.0 + 0.5 * row), fract(vSk.x * 4.0));
          float edge = f.y - 0.4 * (1.0 - pow(2.0 * f.x - 1.0, 2.0));   // the rounded edge of the scale before, pointing downstream
          vec3 id = vec3(floor(vSk.y * 4.0 + 0.5 * row), row, 1.0);
          float far = smoothstep(0.3, 0.8, max(fwidth(vSk.x * 4.0), fwidth(vSk.y * 4.0)));   // scales under a pixel or two: averaged, no shimmer
          float h = mix(h3(id), 0.4, far), h2 = mix(h3(id + 5.3), 0.5, far);
          // edge < 0: still on the scale before (lit, a little brighter towards its rim);
          // just past the rim, the shadow it casts on this one, fading out
          float shade = edge < 0.0 ? 1.0 + 0.12 * smoothstep(-0.25, 0.0, edge) : mix(0.5, 1.0, smoothstep(0.0, 0.3, edge));
          shade = mix(shade, 0.9, far);
          vec3 scales = mix(uGreen, uBronze, smoothstep(0.45, 1.0, h)) * (0.82 + 0.3 * h2) * shade;
          // belly: broad crosswise plates, sand-coloured, with a groove between them
          float g = fract(vSk.x * 1.6);
          float groove = mix(smoothstep(0.0, 0.09, g) * smoothstep(1.0, 0.9, g), 0.85, smoothstep(0.3, 0.8, fwidth(vSk.x * 1.6)));
          vec3 plates = uBelly * mix(0.6, 1.0, groove) * (0.93 + 0.14 * h3(vec3(floor(vSk.x * 1.6), 0.0, 2.0))) * mix(0.92, 1.0, smoothstep(0.0, 0.3, g));
          diffuseColor.rgb *= mix(scales, plates, smoothstep(0.3, 0.7, vBelly));
        }`)
      ;
  };
  m.customProgramCacheKey = () => 'dragonSkin';
  return m;
}
// pattern coordinates (x runs along the body), how much the cracks glow, and how much is belly
// (by default nothing; underside() = the faces turned down)
// Scales overlap like roof tiles: x runs the way their rounded edges point (towards the tail, or down a
// leg), y round the body. Tubes use their own length; other parts head to tail (-z) and round.
const HEAD_SCALES = p => [-p.z * 1.4, Math.atan2(p.x, -p.y) * 0.75, 0];
function skinAttrs(geo, heatOf = () => 0, coords = null, bellyOf = () => 0, density = 1) {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const P = geo.attributes.position, N = geo.attributes.normal, T = geo.attributes.aTube, n = P.count;
  const sk = new Float32Array(n * 3), ht = new Float32Array(n), bl = new Float32Array(n), p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(P, i); q.fromBufferAttribute(N, i);
    const c = coords ? coords(p) : T ? [T.getX(i), T.getY(i), 0] : HEAD_SCALES(p);
    sk.set([c[0] * density, c[1] * density, c[2]], i * 3); ht[i] = heatOf(p); bl[i] = bellyOf(p, q);
  }
  geo.setAttribute('aSkin', new THREE.BufferAttribute(sk, 3));
  geo.setAttribute('aHeat', new THREE.BufferAttribute(ht, 1));
  geo.setAttribute('aBelly', new THREE.BufferAttribute(bl, 1));
  return geo;
}
const underside = (p, n) => ease((-n.y - 0.2) / 0.4);

const skinMat = skin(), neckMat = skinMat, bellyMat = skinMat;
const hornMat = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.45, metalness: 0.2, flatShading: true });
const toothMat = new THREE.MeshStandardMaterial({ color: 0xb8a684, roughness: 0.75, flatShading: true });   // matt old ivory
const clawMat = new THREE.MeshStandardMaterial({ color: 0x1c1712, roughness: 0.35, metalness: 0.3, flatShading: true });
const wingMat = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.8, metalness: 0.1, flatShading: true, side: THREE.DoubleSide });
const mouthMat = new THREE.MeshStandardMaterial({ color: 0x8a3236, emissive: 0xff5a10, emissiveIntensity: 0, roughness: 0.6, side: THREE.DoubleSide });   // the inside of the mouth: dark pink-red flesh
const eyeMat = new THREE.MeshStandardMaterial({ color: 0x4a2a08, emissive: 0xff7a20, emissiveIntensity: 0.05, roughness: 0.15, metalness: 0.1 });   // dark amber iris
const pupilMat = new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 0.2 });   // the slit: black, thin
for (const m of [skinMat, bellyMat]) m.userData.solid = true;


// ---------- the dragon ----------
// Built along +z (head forward) round a spine at height bodyY. One continuous trunk: a deep ribcage,
// a narrower waist, the hips, and the tail going on from them. Slim digitigrade legs (it walks on its
// toes, with long hocks), and two bat-like wings on the shoulders.
const dragon = new THREE.Group();   // the root: place, turn and scale it in any scene
const LIE_Y = 1.75, STAND_Y = 5.6;   // spine height lying down / standing
let bodyY = LIE_Y, tilt = 0;   // standing, the body leans forward a little (shoulders lower than hips)
const PIVOT_Z = -7.3;   // the lean pivots round the hips: the shoulders come down
const bodyPt = (x, y, z) => { const c = Math.cos(tilt), s = Math.sin(tilt), dz = z - PIVOT_Z; return new THREE.Vector3(x, bodyY + y * c - dz * s, PIVOT_Z + y * s + dz * c); };   // a point on the trunk, in the scene
const trunk = new THREE.Group(); dragon.add(trunk);
const TRUNK = [   // [z, half width, above the spine, below it, y offset]
  [0.0, 0.55, 0.55, 0.3, 0.6],     // the front of the chest ends inside the base of the neck, well off the ground
  [-0.6, 1.3, 1.25, 0.95, 0.25],   // the chest deepens behind it, between the forelegs
  [-1.4, 1.75, 1.5, 2.1, 0],      // ribcage, deep
  [-3.2, 1.75, 1.45, 2.15, 0],    // the belly hangs low between the legs
  [-4.8, 1.4, 1.2, 1.6, 0],       // waist
  [-6.2, 1.15, 1.1, 1.15, 0.05],
  [-7.4, 1.32, 1.25, 1.0, 0.1],   // hips
  [-8.8, 1.05, 1.0, 0.85, 0.05],
  [-10.0, 0.78, 0.72, 0.68, 0],
];
// (the loft runs towards +z, the table from the front back)
const trunkMesh = new THREE.Mesh(skinAttrs(jitter(loft([...TRUNK].reverse(), 14, 2.0), 0.05), () => 0, p => [-p.z * 0.6, Math.atan2(p.x, -p.y) * 1.0, 0], underside), skinMat);
trunk.add(trunkMesh);
const topAt = z => {   // height of the back above the spine at z
  for (let i = 0; i < TRUNK.length - 1; i++) {
    const [z0, , t0, , y0] = TRUNK[i], [z1, , t1, , y1] = TRUNK[i + 1];
    if (z <= z0 && z >= z1) { const f = (z0 - z) / (z0 - z1); return lerp(t0 + y0, t1 + y1, f); }
  }
  return 0;
};
const PLATE_GEO = skinAttrs(jitter(new THREE.SphereGeometry(1, 8, 6), 0.03));
for (let z = -0.5; z > -9.8; z -= 0.85) {   // rounded plates along the back, from where the trunk is full height
  const plate = new THREE.Mesh(PLATE_GEO, skinMat), h = 0.28 + 0.22 * Math.sin(Math.min(1, (-0.5 - z) / 9) * Math.PI);
  plate.position.set(0, topAt(z) + h * 0.45, z); plate.scale.set(0.09, h, 0.42);
  trunk.add(plate);
}

// tail: goes on from the hips, sweeps down and curls round on the floor
const tailGroup = new THREE.Group(); dragon.add(tailGroup);
function buildTail(Y) {
  for (const m of tailGroup.children) if (m.geometry !== PLATE_GEO) m.geometry.dispose();
  tailGroup.clear();
  const pts = curve([bodyPt(0, 0, -9.6).toArray(), bodyPt(0.2, 0.25 - Y * 0.28, -12.6).toArray(), [-0.4, Math.max(Y * 0.3, 0.75), -15.4], [-3, 0.5, -17.8],
    [-6.6, 0.38, -17.6], [-8.8, 0.32, -14.8], [-8.4, 0.28, -11.8], [-6.8, 0.25, -10.6]], 34);
  tailGroup.add(new THREE.Mesh(skinAttrs(taper(pts, 0.8, 0.06, 9), () => 0, null, underside, 0.7), skinMat));
  pts.forEach((p, i) => {
    if (i % 2 || i > 31) return;
    const r = lerp(0.8, 0.06, i / 34), up = new THREE.Vector3(0, r * 0.85, 0);
    const plate = new THREE.Mesh(PLATE_GEO, skinMat);
    plate.position.copy(p).add(up); plate.lookAt(pts[i + 1].clone().add(up)); plate.scale.set(0.07, r * 0.42, r * 0.45);
    tailGroup.add(plate);
  });
}

// legs: shoulder/hip on the trunk, then two long bones to the wrist/hock (two-bone reach), a long
// slender metacarpal/metatarsal, and slim toes with hooked claws. Elbows point back, knees forward.
const legGroup = new THREE.Group(); dragon.add(legGroup);
const LEGS = [];
for (const side of [-1, 1]) {
  LEGS.push({ side, root: [1.55, -0.4, -1.3], lens: [2.2, 2.1], r: [[0.82, 0.5], [0.5, 0.32], [0.32, 0.2]], bend: [0, -0.25, -1],
    // lying: forearms stretched out flat, crossed like a cat's, the right paw over the left
    lie: side > 0 ? { toe: [-0.35, 3.3], up: [0, 0.1, -1.25], lift: 0.42 } : { toe: [0.75, 3.6], up: [0, 0.1, -1.25] },
    stand: { toe: [2.1, 0.4], up: [0, 0.95, -0.45] } });
  LEGS.push({ side, root: [1.4, -0.25, -7.3], lens: [2.9, 2.8], r: [[1.08, 0.6], [0.56, 0.34], [0.34, 0.22]], bend: [0, 0, 1],
    lie: { toe: [1.75, -3.6], up: [0, 0.3, -1.7] }, stand: { toe: [2.05, -6.6], up: [0, 1.55, -0.9] } });   // lying: tucked in along the flank
  // the muscles where the legs meet the trunk
  const sh = new THREE.Mesh(PLATE_GEO, skinMat); sh.position.set(side * 1.35, 0.15, -1.5); sh.scale.set(0.85, 1.05, 1.0);   // high on the flank, clear of the ground trunk.add(sh);
  const th = new THREE.Mesh(PLATE_GEO, skinMat); th.position.set(side * 1.15, 0.15, -7.2); th.scale.set(0.95, 1.3, 1.5); trunk.add(th);
}
function twoBone(root, target, a, b, bendHint) {
  const axis = target.clone().sub(root); let d = axis.length(); axis.normalize();
  d = Math.min(Math.max(d, Math.abs(a - b) + 0.01), a + b - 0.01);
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(a * a - x * x, 0));
  const perp = bendHint.clone().addScaledVector(axis, -bendHint.dot(axis)).normalize();
  return { knee: root.clone().addScaledVector(axis, x).addScaledVector(perp, h), end: root.clone().addScaledVector(axis, d) };
}
function buildLegs(Y, s) {
  for (const m of legGroup.children) m.geometry.dispose();
  legGroup.clear();
  const add = (geo, mat = skinMat) => legGroup.add(new THREE.Mesh(geo, mat));
  for (const L of LEGS) {
    const sx = L.side, toeXZ = [lerp(L.lie.toe[0], L.stand.toe[0], s), lerp(L.lie.toe[1], L.stand.toe[1], s)];
    const toe = new THREE.Vector3(sx * toeXZ[0], 0.2 + (L.lie.lift || 0) * (1 - s), toeXZ[1]);
    const up = new THREE.Vector3().fromArray(L.lie.up).lerp(new THREE.Vector3().fromArray(L.stand.up), s);
    const wrist = toe.clone().add(up);
    const root = bodyPt(sx * L.root[0], L.root[1], L.root[2]);
    const bend = new THREE.Vector3(sx * 0.35, L.bend[1], L.bend[2]);
    const { knee, end } = twoBone(root, wrist, L.lens[0], L.lens[1], bend);
    add(skinAttrs(taper([root, root.clone().lerp(knee, 0.5), knee], L.r[0][0], L.r[0][1], 9)));
    add(skinAttrs(taper([knee, knee.clone().lerp(end, 0.5), end], L.r[1][0], L.r[1][1], 8)));
    add(skinAttrs(taper([end, end.clone().lerp(toe, 0.5), toe], L.r[2][0], L.r[2][1], 7)));
    const j = new THREE.Mesh(PLATE_GEO, skinMat); j.position.copy(knee); j.scale.setScalar(L.r[0][1] * 1.05); legGroup.add(j);
    const w = new THREE.Mesh(PLATE_GEO, skinMat); w.position.copy(end); w.scale.setScalar(L.r[1][1] * 1.1); legGroup.add(w);
    for (const a of [-0.4, 0, 0.4]) {   // three toes forward, and claws
      const dir = new THREE.Vector3(Math.sin(a) * sx * (a ? 1 : 0) + Math.sin(a) * (a ? 0 : 1), 0, Math.cos(a));
      const t1 = toe.clone().addScaledVector(dir, 0.6).setY(0.16), t2 = toe.clone().addScaledVector(dir, 1.05).setY(0.1);
      add(skinAttrs(taper([toe, t1, t2], 0.19, 0.08, 6)));
      add(taper([t2, t2.clone().addScaledVector(dir, 0.22).setY(0.07), t2.clone().addScaledVector(dir, 0.42).setY(0.0)], 0.09, 0.005, 5), clawMat);
    }
    const back = toe.clone().add(new THREE.Vector3(sx * 0.2, 0.12, -0.45));   // dewclaw
    add(taper([toe, back, back.clone().add(new THREE.Vector3(0, -0.1, -0.2))], 0.1, 0.005, 5), clawMat);
    const pad = new THREE.Mesh(PLATE_GEO, skinMat); pad.position.copy(toe); pad.scale.set(0.42, 0.24, 0.5); legGroup.add(pad);   // the ball of the foot
  }
}

// wings: arm bones from the shoulder to the elbow and wrist, four long fingers, and a scalloped
// membrane between them and the flank. spread: 0 folded along the body, 1 fully open.
const wingGroup = new THREE.Group(); dragon.add(wingGroup);
const WING = {
  folded: { root: [1.0, 1.2, -1.6], elbow: [1.85, 1.7, -5.4], wrist: [1.9, 3.0, -0.9], attach: [1.4, 0.55, -8.6],
            tips: [[1.75, 2.5, -12.6], [1.95, 1.7, -11.8], [2.0, 1.0, -10.4], [1.9, 0.55, -8.6]] },   // laid flat against the flank   // long fingers laid back along the flank
  open:   { root: [1.0, 1.2, -1.6], elbow: [5.0, 3.6, -3.4], wrist: [9.8, 7.6, -2.6], attach: [1.4, 0.5, -9.0],
            tips: [[20.5, 6.0, -6.2], [18.6, 1.6, -10.2], [13.6, -0.4, -11.8], [8.0, 0.3, -11.0]] },
};
function buildWings(Y, s) {
  for (const m of wingGroup.children) if (m.geometry !== PLATE_GEO) m.geometry.dispose();
  wingGroup.clear();
  const P = (k, sx) => { const a = WING.folded[k], b = WING.open[k]; return bodyPt(sx * lerp(a[0], b[0], s), lerp(a[1], b[1], s), lerp(a[2], b[2], s)); };
  for (const sx of [-1, 1]) {
    const root = P('root', sx), elbow = P('elbow', sx), wrist = P('wrist', sx), attach = P('attach', sx);
    const tips = WING.folded.tips.map((a, i) => { const b = WING.open.tips[i]; return bodyPt(sx * lerp(a[0], b[0], s), lerp(a[1], b[1], s), lerp(a[2], b[2], s)); });
    wingGroup.add(new THREE.Mesh(skinAttrs(taper([root, root.clone().lerp(elbow, 0.5).add(new THREE.Vector3(0, 0.15, 0)), elbow], 0.34, 0.22, 8)), skinMat));
    wingGroup.add(new THREE.Mesh(skinAttrs(taper([elbow, elbow.clone().lerp(wrist, 0.5), wrist], 0.22, 0.16, 7)), skinMat));
    const knob = new THREE.Mesh(PLATE_GEO, skinMat); knob.position.copy(wrist); knob.scale.setScalar(0.24); wingGroup.add(knob);
    wingGroup.add(new THREE.Mesh(taper([wrist, wrist.clone().add(new THREE.Vector3(sx * 0.1, 0.45, 0.25)), wrist.clone().add(new THREE.Vector3(sx * 0.05, 0.6, 0.55))], 0.09, 0.005, 5), clawMat));   // thumb claw
    const edge = [];   // trailing edge: tips with the membrane sagging between them
    const all = [...tips, attach];
    for (let i = 0; i < all.length; i++) {
      edge.push(all[i]);
      if (i < all.length - 1) edge.push(all[i].clone().lerp(all[i + 1], 0.5).lerp(wrist, 0.16));
    }
    for (const t of tips) {
      const mid = wrist.clone().lerp(t, 0.5).add(new THREE.Vector3(0, 0.25 * s, 0));
      wingGroup.add(new THREE.Mesh(taper([wrist, mid, t], 0.13, 0.03, 6), skinMat));
    }
    const pos = [];
    for (let i = 0; i < edge.length - 1; i++) pos.push(...wrist.toArray(), ...edge[i].toArray(), ...edge[i + 1].toArray());
    pos.push(...root.toArray(), ...elbow.toArray(), ...attach.toArray(), ...elbow.toArray(), ...wrist.toArray(), ...attach.toArray());
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wingGroup.add(new THREE.Mesh(g, wingMat));
  }
}
let built = { Y: -1, s: -1, w: -1 };
// lying down, the belly rests on the ground: what would go below it is pressed flat, softly
const TRUNK_REST = trunkMesh.geometry.attributes.position.array.slice();
function settleBelly(Y) {
  const P = trunkMesh.geometry.attributes.position, R = TRUNK_REST, floor = Y - 0.02;   // spine height above the ground
  for (let i = 0; i < P.count; i++) {
    const y = R[i * 3 + 1];
    const d = -y, k = 0.35;   // a smooth min(d, floor): the belly lies flat on the ground, rounded where it leaves it
    P.setY(i, y >= 0 ? y : -(d + floor - Math.sqrt((d - floor) ** 2 + k * k)) / 2);
  }
  P.needsUpdate = true; trunkMesh.geometry.computeVertexNormals();
}
function setStance(stand, spread) {
  const Y = lerp(LIE_Y, STAND_Y, ease(stand));
  bodyY = Y; tilt = 0.14 * ease(stand); trunk.position.copy(bodyPt(0, 0, 0)); trunk.rotation.x = tilt;
  if (Math.abs(Y - built.Y) > 0.004) { buildLegs(Y, ease(stand)); buildTail(Y); settleBelly(Y); }
  const rebuilt = Math.abs(Y - built.Y) > 0.004 || Math.abs(spread - built.w) > 0.004;
  if (rebuilt) { buildWings(Y, spread); built.w = spread; }
  built.Y = Y;
  if (rebuilt && neon) applyNeon();
}
setStance(0, 0);

// neck: a tube rebuilt every frame along a curve from the shoulders to the head
const NR = 34, NS = 12;
const neckGeo = new THREE.BufferGeometry();
const neckPos = new Float32Array(NR * NS * 3);
neckGeo.setAttribute('position', new THREE.BufferAttribute(neckPos, 3));
{
  const idx = [], bl = new Float32Array(NR * NS), sk = new Float32Array(NR * NS * 3), ht = new Float32Array(NR * NS);
  for (let i = 0; i < NR; i++)
    for (let k = 0; k < NS; k++) {
      const a = k / NS * Math.PI * 2, j = i * NS + k;
      bl[j] = ease((-Math.cos(a) - 0.25) * 1.8);   // k = 0 on top, belly plates underneath
      sk.set([(NR - i) * 0.2, a * 0.7, 0], j * 3);   // towards the body is downstream; the seam on top, under the plates
      ht[j] = ease(i / NR * 1.3 - 0.1);
      if (i < NR - 1) { const b = i * NS + (k + 1) % NS; idx.push(j, b, j + NS, b, b + NS, j + NS); }
    }
  neckGeo.setIndex(idx);
  neckGeo.setAttribute('aBelly', new THREE.BufferAttribute(bl, 1));
  neckGeo.setAttribute('aSkin', new THREE.BufferAttribute(sk, 3));
  neckGeo.setAttribute('aHeat', new THREE.BufferAttribute(ht, 1));
}
const neck = new THREE.Mesh(neckGeo, neckMat); neck.frustumCulled = false; dragon.add(neck);
const neckPlates = [];
for (let i = 0; i < Math.ceil((NR - 1) / 3); i++) {   // one every third ring of the neck (see updateNeck)
  const m = new THREE.Mesh(skinAttrs(jitter(new THREE.SphereGeometry(1, 8, 6), 0.03)), skinMat);
  dragon.add(m); neckPlates.push(m);
}

// head: a long tapering wedge, built along +z (snout forward), hinged jaw underneath
const head = new THREE.Group(); dragon.add(head);
head.scale.setScalar(1.15);   // a little larger than the neck alone would suggest
const skull = loft([
  [-0.95, 0.5, 0.5, 0.45, 0.12],   // the back of the skull, rounded
  [-0.4, 0.74, 0.64, 0.78, 0.0],   // the jaw muscles: broad and deep behind the corner of the mouth
  [0.25, 0.8, 0.78, 0.72, 0.03],
  [0.9, 0.7, 0.86, 0.38, 0.08],    // brow ridge, high; the cheek comes down low
  [1.3, 0.58, 0.7, 0.17, 0.05],    // the upper lip: rises,
  [1.75, 0.5, 0.56, 0.37, 0.02],   // dips,
  [2.2, 0.43, 0.46, 0.17, 0.0],    // rises again
  [2.8, 0.36, 0.36, 0.22, -0.04],
  [3.45, 0.3, 0.29, 0.18, -0.06],
  [3.85, 0.25, 0.3, 0.16, -0.06],
  [4.1, 0.2, 0.33, 0.13, -0.06],   // the nose swells up at the tip
  [4.32, 0.07, 0.12, 0.07, -0.12],
], 12, 2.8);
const skullMesh = new THREE.Mesh(skinAttrs(jitter(skull, 0.05), p => 1), skinMat);
head.add(skullMesh);
// eyes deep under the brow, slit by a lid when asleep
const ALMOND = (() => {   // a unit sphere pinched to points front and back: an almond
  const g = new THREE.SphereGeometry(1, 18, 12), P = g.attributes.position;
  g.rotateX(Math.PI / 2);   // poles front and back (z)
  for (let i = 0; i < P.count; i++) { const z = P.getZ(i), k = Math.sqrt(Math.max(1 - z * z, 0)); P.setXY(i, P.getX(i) * k, P.getY(i) * k); }
  g.computeVertexNormals(); return g;
})();
// where a line from the side meets the skull: the point and the outward normal (head coordinates)
const skullHit = (() => {
  const probe = new THREE.Mesh(skull, skinMat), ray = new THREE.Raycaster();
  return (side, y, z) => {
    ray.set(new THREE.Vector3(side * 3, y, z), new THREE.Vector3(-side, 0, 0));
    const h = ray.intersectObject(probe)[0];
    return h ? { p: h.point, n: h.face.normal.clone().multiplyScalar(Math.sign(h.face.normal.x) === side ? 1 : -1) } : null;
  };
})();
const eyes = [-1, 1].map(s => {   // almond eyes set in the side of the skull, a vertical slit in each, raised lids
  const c = skullHit(s, 0.44, 1.1);
  const X = c.n.clone().normalize(), Z = new THREE.Vector3(0, 0, 1).addScaledVector(X, -X.z).normalize(), Y = new THREE.Vector3().crossVectors(Z, X);
  const e = new THREE.Group(); e.matrix.makeBasis(X, Y, Z).setPosition(c.p.clone().addScaledVector(X, -0.015));
  e.matrix.decompose(e.position, e.quaternion, e.scale); e.rotateX(s * 0.3);   // slanted, the back corner higher
  head.add(e); e.updateMatrix();
  const iris = new THREE.Mesh(ALMOND, eyeMat); iris.scale.set(0.035, 0.2, 0.32); e.add(iris);   // a flat lens, nearly flush
  const slit = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 8), pupilMat);
  slit.position.set(0.042, 0, 0.01); slit.scale.set(0.012, 0.18, 0.026); e.add(slit);   // a little proud of the iris, wide enough to survive the glow
  const inv = e.matrix.clone().invert();
  for (const up of [1, -1]) {   // eyelids: each point of the almond's edge laid on the skin, a little proud of it
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const z = lerp(-0.36, 0.36, k / 12), local = new THREE.Vector3(0, up * 0.215 * (1 - (z / 0.36) ** 2), z);
      const w = local.clone().applyMatrix4(e.matrix), h = skullHit(s, w.y, w.z);
      pts.push((h ? h.p.addScaledVector(h.n, 0.02) : w).applyMatrix4(inv));
    }
    e.add(new THREE.Mesh(skinAttrs(taper(pts, 0.045, 0.02, 6)), skinMat));
  }
  e.userData.baseScale = e.scale.clone();
  return e;
});
// a horn growing out of the back of each cheek, curling back and up towards the neck
for (const sd of [-1, 1]) {
  const h = skullHit(sd, -0.35, -0.45), r = h.p.clone().addScaledVector(h.n, -0.12);   // its root sunk in the skin
  head.add(new THREE.Mesh(taper(curve([r.toArray(), [r.x + sd * 0.14, r.y + 0.02, r.z - 0.5], [r.x + sd * 0.12, r.y + 0.35, r.z - 0.95], [r.x + sd * 0.02, r.y + 0.72, r.z - 1.12]], 12), 0.2, 0.012, 8), hornMat));
}
// brow crests and the two long swept-back horns
for (const s of [-1, 1]) {
  const crest = new THREE.Mesh(skinAttrs(jitter(new THREE.SphereGeometry(1, 7, 5), 0.02)), skinMat);
  crest.position.set(s * 0.5, 0.78, 0.85); crest.scale.set(0.16, 0.12, 0.5); crest.rotation.z = s * 0.3; head.add(crest);
  head.add(new THREE.Mesh(taper(curve([[s * 0.45, 0.65, 0.2], [s * 0.62, 1.0, -0.6], [s * 0.72, 1.12, -1.6], [s * 0.66, 0.95, -2.5], [s * 0.5, 0.6, -3.1]], 12), 0.24, 0.015, 7), hornMat));
  head.add(new THREE.Mesh(taper(curve([[s * 0.6, 0.2, -0.1], [s * 0.85, 0.25, -0.7], [s * 0.95, 0.1, -1.2]], 6), 0.12, 0.01, 6), hornMat));   // a smaller one at the cheek
}
// nostrils: two raised mounds on top of the snout tip, the dark opening at their front
for (const sd of [-1, 1]) {
  const mound = new THREE.Mesh(PLATE_GEO, skinMat);
  mound.position.set(sd * 0.13, 0.24, 3.98); mound.scale.set(0.14, 0.15, 0.28); mound.rotation.x = 0.25; head.add(mound);
  // the opening: a flat dark patch sunk into the front of the mound, inside a raised rim
  const hole = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), clawMat);
  hole.position.set(sd * 0.165, 0.27, 4.2); hole.scale.set(0.05, 0.045, 0.012); hole.rotation.y = sd * 0.5; head.add(hole);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.02, 6, 12), skinMat);
  skinAttrs(rim.geometry); rim.position.copy(hole.position); rim.rotation.y = sd * 0.5; rim.scale.set(1, 0.9, 1); head.add(rim);
}
// the back of the jaw: a hooked plate behind the corner of the mouth, curling back and up towards the neck
// a few long fangs only, at the front of the upper jaw
for (const [x, z, l] of [[0.17, 3.85, 0.34], [-0.17, 3.85, 0.34], [0.26, 3.3, 0.22], [-0.26, 3.3, 0.22], [0.31, 2.7, 0.16], [-0.31, 2.7, 0.16]]) {
  const t = new THREE.Mesh(new THREE.ConeGeometry(0.045, l, 5), toothMat);
  t.position.set(x, -0.16 - l / 2, z); t.rotation.x = Math.PI; head.add(t);
}
// lower jaw on its hinge, with the glowing throat inside
const jaw = new THREE.Group(); jaw.position.set(0, -0.2, 0.35); head.add(jaw);
// a trough: rounded underneath, hollow inside like a mouth. sections: [z, half width, depth, y of the lips]
function trough(sections, n = 10, wall = 0.07) {
  const outer = [], inner = [], lips = [], idxO = [], idxI = [], idxL = [];
  for (const [z, hw, depth, yo] of sections)
    for (let k = 0; k <= n; k++) {
      const a = k / n * Math.PI, c = Math.cos(a), sn = Math.sin(a);
      outer.push(c * hw, yo - sn * depth, z);
      const t = Math.min(wall, hw * 0.35, depth * 0.35);
      inner.push(c * (hw - t), yo + 0.01 - sn * (depth - t), z);
    }
  const S = n + 1, m = sections.length;
  for (let i = 0; i < m - 1; i++)
    for (let k = 0; k < n; k++) {
      const a = i * S + k, b = a + 1, c = a + S, d = c + 1;
      idxO.push(a, b, c, b, d, c); idxI.push(a, c, b, b, c, d);
    }
  // the lips: the top edge joining outside and inside, on both sides, and the back closed off
  for (let i = 0; i < m; i++) for (const k of [0, n]) lips.push(...outer.slice((i * S + k) * 3, (i * S + k) * 3 + 3), ...inner.slice((i * S + k) * 3, (i * S + k) * 3 + 3));
  for (let i = 0; i < m - 1; i++) for (const side of [0, 1]) {
    const a = (i * 2 + side) * 2, c = ((i + 1) * 2 + side) * 2;
    idxL.push(a, a + 1, c, a + 1, c + 1, c);
  }
  const mk = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  return { outer: mk(outer, idxO), inner: mk(inner, idxI), lips: mk(lips, idxL) };
}
const JAW = trough([
  [-0.75, 0.32, 0.2, 0.1],     // the angle of the jaw
  [-0.45, 0.54, 0.68, 0.04],   // deep and heavy at the back
  [-0.2, 0.56, 0.64, 0.05],
  [0.6, 0.53, 0.54, 0.05],
  [1.6, 0.45, 0.43, 0.05],
  [2.6, 0.36, 0.33, 0.05],
  [3.45, 0.26, 0.23, 0.05],
  [3.72, 0.14, 0.12, 0.05],
  [3.8, 0.01, 0.01, 0.05],     // the chin, closed to a point
]);
const jawSkin = skin(); jawSkin.side = THREE.DoubleSide;
jaw.add(new THREE.Mesh(skinAttrs(JAW.outer, () => 1, undefined, (p, n) => underside(p, n) * 0.6 + 0.4), jawSkin));
jaw.add(new THREE.Mesh(skinAttrs(JAW.lips, () => 1), jawSkin));
const throat = new THREE.Mesh(JAW.inner, mouthMat); jaw.add(throat);   // the inside of the mouth: dark red, glowing with the fire
// the roof of the mouth, under the skull: a shallow vault of the same flesh
const PALATE = trough([[-0.2, 0.46, 0.14, 0], [0.9, 0.5, 0.16, 0], [2.0, 0.4, 0.12, 0], [3.0, 0.3, 0.09, 0], [3.8, 0.18, 0.05, 0], [4.05, 0.02, 0.01, 0]], 10);
PALATE.inner.scale(1, -1, 1); PALATE.inner.translate(0, -0.2, 0.35); PALATE.inner.computeVertexNormals();
const palate = new THREE.Mesh(PALATE.inner, mouthMat); head.add(palate);
// the corners of the mouth: a web of skin on each side, from the upper lip to the lower jaw, that
// stretches as the mouth opens and folds in as it closes. Rebuilt every frame (updateCheeks).
const CHEEK = [[0.15, 0.6], [0.55, 0.6], [0.95, 0.57], [1.3, 0.53], [1.6, 0.49], [1.85, 0.46]];   // [z, half width] along the lip
const cheekGeo = new THREE.BufferGeometry(), CR = 4, CN = CHEEK.length;   // rows from the upper lip down to the lower one
cheekGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * CR * CN * 3), 3));
{
  const idx = [];
  for (let side = 0; side < 2; side++)
    for (let r = 0; r < CR - 1; r++)
      for (let k = 0; k < CN - 1; k++) {
        const a = side * CR * CN + r * CN + k, b = a + 1, c = a + CN, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
  cheekGeo.setIndex(idx);
}
const cheeks = new THREE.Mesh(cheekGeo, jawSkin); head.add(cheeks);
const _lo = new THREE.Vector3();
function updateCheeks() {
  const P = cheekGeo.attributes.position, a = jaw.rotation.x, ca = Math.cos(a), sa = Math.sin(a);
  for (let side = 0; side < 2; side++) {
    const sd = side ? 1 : -1;
    for (let k = 0; k < CN; k++) {
      const [z, w] = CHEEK[k], f = k / (CN - 1);
      // the web reaches less far forward the wider the mouth: its free edge curves back
      const reach = 1 - f * Math.min(1, a * 1.6) * 0.75;
      const ux = sd * w, uy = -0.2, uz = lerp(CHEEK[0][0], z, reach);
      const lz = uz - 0.35, ly = 0.04;   // the same point on the lower lip, in the jaw's frame, then turned with it
      _lo.set(sd * w * 0.98, jaw.position.y + ly * ca - lz * sa, jaw.position.z + ly * sa + lz * ca);
      for (let r = 0; r < CR; r++) {
        const t = r / (CR - 1), sag = Math.sin(t * Math.PI);   // pulled in at the middle, like a fold of skin
        const i = side * CR * CN + r * CN + k;
        P.setXYZ(i, lerp(ux, _lo.x, t) * (1 - 0.14 * sag), lerp(uy, _lo.y, t), lerp(uz, _lo.z, t) - 0.06 * sag * a);
      }
    }
  }
  P.needsUpdate = true; cheekGeo.computeVertexNormals(); cheekGeo.computeBoundingSphere();
}
skinAttrs(cheekGeo, () => 1); updateCheeks();
// a forked reptile tongue lying in the hollow
const tongueMat = new THREE.MeshStandardMaterial({ color: 0x6e2232, roughness: 0.45, flatShading: true });
{
  const tongue = taper(curve([[0, -0.2, -0.2], [0, -0.17, 1.0], [0, -0.12, 2.1], [0, -0.07, 2.85]], 12), 0.15, 0.055, 7);
  tongue.scale(1, 0.4, 1); tongue.translate(0, -0.08, 0);   // flat, lying on the floor of the mouth
  jaw.add(new THREE.Mesh(tongue, tongueMat));
  for (const sd of [-1, 1]) jaw.add(new THREE.Mesh(taper(curve([[0, -0.1, 2.8], [sd * 0.05, -0.1, 3.05], [sd * 0.11, -0.09, 3.25]], 4), 0.04, 0.008, 5), tongueMat));
}
for (const [x, z] of [[0.21, 3.2], [-0.21, 3.2], [0.27, 2.5], [-0.27, 2.5], [0.33, 1.7], [-0.33, 1.7]]) {
  const t = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 5), toothMat);
  t.position.set(x, 0.14, z); jaw.add(t);
}
// out in front of the snout, not on the teeth. A child of the root, not of the head (placed from the head each
// frame): hiding the body must not take a light out of the scene, which would recompile every material in it
const mouthLight = new THREE.PointLight(0xff6a20, 0, 18, 2), MOUTH_AT = new THREE.Vector3(0, -0.9, 6.0); dragon.add(mouthLight);

// ---------- poses: where the head is and which way it looks; the neck follows ----------
const NECK_BASE = new THREE.Vector3(0, 0.4, -1.7), NECK_OUT = new THREE.Vector3(0, 0.22, 1).normalize();   // as wide as the chest, in line with the body, then it rises   // base: on the front of the trunk, above the spine
const POSES = {
  sleep: { at: [3.2, 0.68, 5.4], dir: [-0.35, -0.02, 1], roll: 0.05, jaw: 0, eye: 0 },   // chin on the ground
  awake: { at: [0.6, 7.0, 5.6], dir: [-0.1, -0.12, 1], roll: 0, jaw: 0.08, eye: 1 },
  rear:  { at: [0.4, 8.2, 3.8], dir: [0, 0.35, 1], roll: 0, jaw: 0.25, eye: 1 },
  blast: { at: [0.4, 6.3, 7.6], dir: [0, -0.32, 1], roll: 0, jaw: 0.62, eye: 1 },
};
const pose = { at: new THREE.Vector3(...POSES.sleep.at), dir: new THREE.Vector3(...POSES.sleep.dir).normalize(), roll: 0, jaw: 0, eye: 0 };
let from = { ...POSES.sleep }, to = POSES.sleep, tweenStart = 0, tweenDur = 1;
const base = { at: new THREE.Vector3(...POSES.sleep.at), dir: new THREE.Vector3(...POSES.sleep.dir).normalize() };
function goTo(name, dur, now) {
  from = { at: base.at.toArray(), dir: base.dir.toArray(), roll: pose.roll, jaw: pose.jaw, eye: pose.eye };   // the pose without the look, sweep and breathing on top
  to = POSES[name]; tweenStart = now; tweenDur = dur;
}

const bez = (a, b, c, d, t) => {
  const u = 1 - t;
  return a.clone().multiplyScalar(u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
};
const UP = new THREE.Vector3(0, 1, 0);
function updateNeck(t) {
  const base = bodyPt(NECK_BASE.x, NECK_BASE.y, NECK_BASE.z);   // the neck and head ride up with the body
  const at = pose.at.clone(); at.y += (bodyY - LIE_Y) * 0.9;
  const len = base.distanceTo(at);
  const end = at.clone().addScaledVector(pose.dir, -0.15);
  const c1 = base.clone().addScaledVector(NECK_OUT, len * 0.45), c2 = end.clone().addScaledVector(pose.dir, -len * 0.45);
  const pts = [];
  for (let i = 0; i < NR; i++) pts.push(bez(base, c1, c2, end, i / (NR - 1)));
  // a slow sideways sway, more towards the head
  for (let i = 0; i < NR; i++) pts[i].x += Math.sin(t * 0.7 - i * 0.12) * 0.12 * (i / NR) * (0.4 + pose.eye);
  const T = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i < NR; i++) {
    T.copy(pts[Math.min(i + 1, NR - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize();
    S.crossVectors(T, UP).normalize(); N.crossVectors(S, T);
    const f = i / (NR - 1), r = lerp(1.25, 0.47, Math.pow(f, 0.55)) * (1 + 0.05 * Math.sin(i * 1.9));
    for (let k = 0; k < NS; k++) {
      const a = k / NS * Math.PI * 2, ca = Math.cos(a) * r, sa = Math.sin(a) * r * 1.08;
      const j = (i * NS + k) * 3;
      neckPos[j] = pts[i].x + N.x * ca + S.x * sa; neckPos[j + 1] = pts[i].y + N.y * ca + S.y * sa; neckPos[j + 2] = pts[i].z + N.z * ca + S.z * sa;
    }
    const pi = Math.round(i / 2.6);   // plates along the top of the neck
    if (i % 3 === 1 && pi < neckPlates.length) {
      const p = neckPlates[(i - 1) / 3];
      if (!p) continue;
      p.position.copy(pts[i]).addScaledVector(N, r * 0.92);
      p.lookAt(p.position.clone().add(T));
      p.scale.set(0.1, lerp(0.55, 0.22, f), lerp(0.6, 0.3, f));
      p.visible = true;
    }
  }
  neckGeo.attributes.position.needsUpdate = true;
  neckGeo.computeBoundingSphere();
  head.position.copy(at);
  dragon.updateMatrixWorld();
  head.lookAt(dragon.localToWorld(at.clone().add(pose.dir)));   // lookAt wants a point in the scene
  head.rotateZ(pose.roll);
}
neckPlates.forEach(p => (p.visible = false));

// ---------- fire: glowing particles from the mouth, then a little smoke ----------
const FIRE_N = 2600;
const fire = { pos: new Float32Array(FIRE_N * 3), vel: new Float32Array(FIRE_N * 3), age: new Float32Array(FIRE_N).fill(99),
  life: new Float32Array(FIRE_N), col: new Float32Array(FIRE_N * 3), size: new Float32Array(FIRE_N), next: 0 };
const fireGeo = new THREE.BufferGeometry();
fireGeo.setAttribute('position', new THREE.BufferAttribute(fire.pos, 3));
fireGeo.setAttribute('color', new THREE.BufferAttribute(fire.col, 3));
fireGeo.setAttribute('size', new THREE.BufferAttribute(fire.size, 1));
const fireMat = new THREE.ShaderMaterial({
  uniforms: { uScale: { value: innerHeight / 2 }, uWorld: { value: 1 } },
  vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float uScale, uWorld;
    void main() { vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = size * uWorld * uScale / max(-mv.z, 0.1); }`,
  fragmentShader: `varying vec3 vC;
    void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
      gl_FragColor = vec4(vC * pow(1.0 - d, 1.6), 1.0); }`,
  blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
});
const firePts = new THREE.Points(fireGeo, fireMat); firePts.frustumCulled = false; dragon.add(firePts);   // in the dragon's own space, so it scales with it

const SMOKE_N = 300;
const smoke = { pos: new Float32Array(SMOKE_N * 3), vel: new Float32Array(SMOKE_N * 3), age: new Float32Array(SMOKE_N).fill(99),
  life: new Float32Array(SMOKE_N), size: new Float32Array(SMOKE_N), alpha: new Float32Array(SMOKE_N), next: 0 };
const smokeGeo = new THREE.BufferGeometry();
smokeGeo.setAttribute('position', new THREE.BufferAttribute(smoke.pos, 3));
smokeGeo.setAttribute('size', new THREE.BufferAttribute(smoke.size, 1));
smokeGeo.setAttribute('alpha', new THREE.BufferAttribute(smoke.alpha, 1));
const smokeMat = new THREE.ShaderMaterial({
  uniforms: { uScale: fireMat.uniforms.uScale, uWorld: fireMat.uniforms.uWorld },
  vertexShader: `attribute float size; attribute float alpha; varying float vA; uniform float uScale, uWorld;
    void main() { vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = size * uWorld * uScale / max(-mv.z, 0.1); }`,
  fragmentShader: `varying float vA;
    void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
      gl_FragColor = vec4(vec3(0.16, 0.14, 0.13), vA * (1.0 - d) * (1.0 - d)); }`,
  depthWrite: false, transparent: true,
});
const smokePts = new THREE.Points(smokeGeo, smokeMat); smokePts.frustumCulled = false; dragon.add(smokePts);

// the body of the flame: the same particles drawn opaque, yellow to orange to dark red, under the glow.
// The glow alone only lightens what is behind it, so in daylight the jet vanishes; this keeps it solid.
const coreCol = new Float32Array(FIRE_N * 3), coreA = new Float32Array(FIRE_N);
const coreGeo = new THREE.BufferGeometry();
coreGeo.setAttribute('position', fireGeo.attributes.position);
coreGeo.setAttribute('size', fireGeo.attributes.size);
coreGeo.setAttribute('color', new THREE.BufferAttribute(coreCol, 3));
coreGeo.setAttribute('alpha', new THREE.BufferAttribute(coreA, 1));
const coreMat = new THREE.ShaderMaterial({
  uniforms: { uScale: fireMat.uniforms.uScale, uWorld: fireMat.uniforms.uWorld },
  vertexShader: `attribute float size; attribute vec3 color; attribute float alpha; varying vec3 vC; varying float vA; uniform float uScale, uWorld;
    void main() { vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = size * 0.85 * uWorld * uScale / max(-mv.z, 0.1); }`,
  fragmentShader: `varying vec3 vC; varying float vA;
    void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
      gl_FragColor = vec4(vC * (1.0 - 0.35 * d), vA * smoothstep(1.0, 0.45, d)); }`,
  depthWrite: false, transparent: true,
});
const corePts = new THREE.Points(coreGeo, coreMat); corePts.frustumCulled = false; corePts.renderOrder = 1; dragon.add(corePts);
firePts.renderOrder = 2;

// thick billowing clouds that hide the dragon as it comes and goes: grey, opaque at their peak
const CLOUD_N = 1100;
const cloud = { pos: new Float32Array(CLOUD_N * 3), vel: new Float32Array(CLOUD_N * 3), age: new Float32Array(CLOUD_N).fill(99),
  life: new Float32Array(CLOUD_N), size: new Float32Array(CLOUD_N), alpha: new Float32Array(CLOUD_N), shade: new Float32Array(CLOUD_N), grow: new Float32Array(CLOUD_N), next: 0 };
const cloudGeo = new THREE.BufferGeometry();
cloudGeo.setAttribute('position', new THREE.BufferAttribute(cloud.pos, 3));
cloudGeo.setAttribute('size', new THREE.BufferAttribute(cloud.size, 1));
cloudGeo.setAttribute('alpha', new THREE.BufferAttribute(cloud.alpha, 1));
cloudGeo.setAttribute('shade', new THREE.BufferAttribute(cloud.shade, 1));
// a lumpy, wispy puff (soft blobs bunched together), so the smoke reads as vapour, not grey balls
const puffTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 12; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * 32, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = 16 + rnd() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
})();
const cloudMat = new THREE.ShaderMaterial({
  uniforms: { uScale: fireMat.uniforms.uScale, uWorld: fireMat.uniforms.uWorld, uTint: { value: new THREE.Color(0.66, 0.64, 0.62) }, tPuff: { value: puffTex } },
  vertexShader: `attribute float size, alpha, shade; varying float vA, vS, vR; uniform float uScale, uWorld;
    void main() { vA = alpha; vS = shade; vR = shade * 37.0; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = size * uWorld * uScale / max(-mv.z, 0.1); }`,
  fragmentShader: `varying float vA, vS, vR; uniform vec3 uTint; uniform sampler2D tPuff;
    void main() { vec2 q = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR);
      vec2 r = vec2(c * q.x - s * q.y, s * q.x + c * q.y) + 0.5;   // each puff turned its own way
      float a = texture2D(tPuff, r).a; if (a < 0.01) discard;
      float lit = 0.8 + 0.35 * (0.5 - q.y);   // lighter on top
      gl_FragColor = vec4(uTint * vS * lit, vA * a); }`,
  depthWrite: false, transparent: true,
});
const cloudPts = new THREE.Points(cloudGeo, cloudMat); cloudPts.frustumCulled = false; cloudPts.renderOrder = 3; dragon.add(cloudPts);
function emitCloud(n, where, dir, speed, spread, life = 5) {
  for (let k = 0; k < n; k++) {
    const i = cloud.next; cloud.next = (cloud.next + 1) % CLOUD_N;
    cloud.pos.set([where.x + (rnd() - 0.5) * spread, where.y + (rnd() - 0.5) * spread * 0.7, where.z + (rnd() - 0.5) * spread], i * 3);
    const v = new THREE.Vector3(dir.x + (rnd() - 0.5) * 0.9, dir.y + (rnd() - 0.3) * 0.7, dir.z + (rnd() - 0.5) * 0.9).normalize().multiplyScalar(speed * (0.5 + rnd()));
    cloud.vel.set(v.toArray(), i * 3);
    cloud.age[i] = 0; cloud.life[i] = life * (0.8 + rnd() * 0.6); cloud.shade[i] = 0.85 + rnd() * 0.25; cloud.grow[i] = 7 + rnd() * 7;   // big puffs
  }
}
function stepClouds(dt) {
  let any = false;
  for (let i = 0; i < CLOUD_N; i++) {
    const a = (cloud.age[i] += dt), L = cloud.life[i];
    if (a > L) { cloud.alpha[i] = 0; cloud.size[i] = 0; continue; }
    any = true;
    const f = a / L, j = i * 3, drag = Math.pow(0.25, dt);
    cloud.vel[j] *= drag; cloud.vel[j + 1] = cloud.vel[j + 1] * drag + 0.9 * dt; cloud.vel[j + 2] *= drag;   // bursts out, slows, drifts up
    cloud.pos[j] += cloud.vel[j] * dt; cloud.pos[j + 1] = Math.max(cloud.pos[j + 1] + cloud.vel[j + 1] * dt, 0.5); cloud.pos[j + 2] += cloud.vel[j + 2] * dt;
    cloud.size[i] = cloud.grow[i] * (0.45 + 1.6 * Math.sqrt(f));   // keeps swelling as it thins
    cloud.alpha[i] = Math.min(1, f / 0.1) * (1 - smoothstepJS(0.25, 1, f)) * 0.9;   // each puff faint, together they cover; slow to clear
  }
  for (const a of ['position', 'size', 'alpha', 'shade']) cloudGeo.attributes[a].needsUpdate = true;
  return any;
}
const smoothstepJS = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
let lite = 1, fireGain = 1, fireReach = 1, wingMax = 1, fireTilt = 0, fireBody = 0, lookSide = 0, lookTarget = 0, lookRate = 1;   // brighter, longer, flatter flames; wings kept in (no room)
function emitFire(n) {
  // from the back of the throat, along the middle of the open mouth (half way between the two jaws);
  // the head is a child of the root, so its own matrix gives the dragon's space
  head.updateMatrix();
  const fwd = new THREE.Vector3(0, -Math.sin(pose.jaw * 0.5) - 0.04 + fireTilt, Math.cos(pose.jaw * 0.5)).applyQuaternion(head.quaternion).normalize();
  const mouth = new THREE.Vector3(0, -0.32, 1.3).applyMatrix4(head.matrix);
  for (let k = 0; k < n; k++) {
    const i = fire.next; fire.next = (fire.next + 1) % FIRE_N;
    const sp = (13 + rnd() * 6) * fireReach, spread = 0.2;   // a wide, thick jet
    tmpV.set(fwd.x + (rnd() - 0.5) * spread, fwd.y + (rnd() - 0.5) * spread, fwd.z + (rnd() - 0.5) * spread).normalize();
    fire.pos.set([mouth.x + (rnd() - 0.5) * 0.2, mouth.y + (rnd() - 0.5) * 0.2, mouth.z], i * 3);
    fire.vel.set([tmpV.x * sp, tmpV.y * sp, tmpV.z * sp], i * 3);
    fire.age[i] = 0; fire.life[i] = 0.7 + rnd() * 0.55;
  }
}
function emitSmoke(n, where, up = 1.2) {
  for (let k = 0; k < n; k++) {
    const i = smoke.next; smoke.next = (smoke.next + 1) % SMOKE_N;
    smoke.pos.set([where.x + (rnd() - 0.5) * 0.6, where.y + (rnd() - 0.5) * 0.4, where.z + (rnd() - 0.5) * 0.6], i * 3);
    smoke.vel.set([(rnd() - 0.5) * 0.6, up * (0.6 + rnd() * 0.6), (rnd() - 0.5) * 0.6 + 0.4], i * 3);
    smoke.age[i] = 0; smoke.life[i] = 2.5 + rnd() * 2;
  }
}
function stepParticles(dt) {
  for (let i = 0; i < FIRE_N; i++) {
    const a = (fire.age[i] += dt), L = fire.life[i];
    if (a > L) { fire.size[i] = 0; coreA[i] = 0; continue; }
    const f = a / L, j = i * 3;
    const drag = Math.pow(0.35, dt);
    fire.vel[j] *= drag; fire.vel[j + 1] = fire.vel[j + 1] * drag + 5.5 * dt; fire.vel[j + 2] *= drag;   // slows, and rises with the heat
    const tb = 9 * f * dt; fire.vel[j] += (rnd() - 0.5) * tb * 4; fire.vel[j + 1] += (rnd() - 0.5) * tb * 3; fire.vel[j + 2] += (rnd() - 0.5) * tb * 4;   // billows as it goes
    fire.pos[j] += fire.vel[j] * dt; fire.pos[j + 1] += fire.vel[j + 1] * dt; fire.pos[j + 2] += fire.vel[j + 2] * dt;
    if (fire.pos[j + 1] < 0.15) { fire.pos[j + 1] = 0.15; fire.vel[j + 1] = Math.abs(fire.vel[j + 1]) * 0.3; }   // spreads over the floor
    fire.size[i] = lerp(1.1, 6.2, Math.sqrt(f));   // fat from the mouth, swelling as it goes
    // white-hot at the mouth, orange, then deep red as it dies
    const fade = (1 - f) * (1 - f) * 0.16 * fireGain / Math.sqrt(lite);   // many overlap: each one faint
    const r = f < 0.12 ? 1.6 : lerp(1.4, 0.7, (f - 0.12) / 0.88), g = f < 0.12 ? 1.3 : lerp(0.6, 0.08, Math.min(1, (f - 0.12) / 0.5)), b = f < 0.12 ? 0.7 : lerp(0.15, 0.02, f);
    fire.col[j] = r * fade; fire.col[j + 1] = g * fade; fire.col[j + 2] = b * fade;
    if (fireBody > 0) {   // the solid flame: pale yellow at the mouth, orange, then a dark red as it breaks up
      const c = f < 0.6 ? [1, lerp(0.92, 0.6, f / 0.6), lerp(0.45, 0.08, f / 0.6)] : [1, lerp(0.6, 0.32, (f - 0.6) / 0.4), 0.06];   // bright yellow to orange, red only at the tips
      coreCol.set(c, j); coreA[i] = fireBody * (1 - f * f * f);   // dense right to the end
    }
    if (f > 0.7 && rnd() < dt * 1.5) emitSmoke(1, new THREE.Vector3(fire.pos[j], fire.pos[j + 1], fire.pos[j + 2]), 1.6);
  }
  for (let i = 0; i < SMOKE_N; i++) {
    const a = (smoke.age[i] += dt), L = smoke.life[i];
    if (a > L) { smoke.alpha[i] = 0; smoke.size[i] = 0; continue; }
    const f = a / L, j = i * 3;
    smoke.pos[j] += smoke.vel[j] * dt; smoke.pos[j + 1] += smoke.vel[j + 1] * dt; smoke.pos[j + 2] += smoke.vel[j + 2] * dt;
    smoke.size[i] = lerp(0.8, 4.5, f); smoke.alpha[i] = Math.sin(f * Math.PI) * 0.35;
  }
  for (const a of ['position', 'color', 'size']) fireGeo.attributes[a].needsUpdate = true;
  coreGeo.attributes.color.needsUpdate = coreGeo.attributes.alpha.needsUpdate = true;
  corePts.visible = fireBody > 0;
  for (const a of ['position', 'size', 'alpha']) smokeGeo.attributes[a].needsUpdate = true;
}


// ---------- neon look (the castle's Electro mode): a dark body with glowing outlines, green lasers ----------
// Each part gets the same shader: nearly black, with a rim of light where the surface turns away from
// the eye (worked out from the faces, so it needs no normals). Lasers replace the flames.
const NEON = { body: new THREE.Color(0x3dff6a), horn: new THREE.Color(0xff2fd0), eye: new THREE.Color(0xff2fd0) };   // the castle's neon green
const neonMat = col => new THREE.ShaderMaterial({
  uniforms: { uCol: { value: col } },
  vertexShader: `varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = mv.xyz; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 uCol; varying vec3 vV;
    void main() { vec3 n = normalize(cross(dFdx(vV), dFdy(vV))); float f = 1.0 - abs(dot(n, normalize(-vV)));
      gl_FragColor = vec4(uCol * (0.05 + 1.6 * pow(f, 2.2)), 1.0); }`,
  side: THREE.DoubleSide,
});
const NEON_MATS = { body: neonMat(NEON.body), horn: neonMat(NEON.horn), eye: neonMat(NEON.eye) };
function applyNeon() {   // (again after legs, tail or wings are rebuilt)
  const on = neon;
  dragon.traverse(o => {
    if (!o.isMesh || o.parent?.parent === laserGroup) return;
    if (on) {
      if (o.userData.realMat === undefined) o.userData.realMat = o.material;
      const m = o.userData.realMat;
      o.material = m === hornMat || m === clawMat || m === toothMat ? NEON_MATS.horn
        : m === eyeMat || m === pupilMat ? NEON_MATS.eye : NEON_MATS.body;
    } else if (o.userData.realMat) o.material = o.userData.realMat;
  });
}
function setNeon(on) {
  if (on === neon) return;
  neon = on; applyNeon();
  mouthLight.color.set(on ? 0x3dff6a : 0xff6a20);
}
// a fan of laser beams from the mouth, in the head's frame, along the open mouth
const laserGroup = new THREE.Group(); head.add(laserGroup); laserGroup.visible = false;
const LASER = new THREE.MeshBasicMaterial({ color: 0x5dff7a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
const LASER_HALO = new THREE.MeshBasicMaterial({ color: 0x1a8a30, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.5, depthWrite: false });
const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); beamGeo.rotateX(Math.PI / 2); beamGeo.translate(0, 0, 0.5);   // along +z, from 0 to 1
const beams = [];
for (let k = 0; k < 5; k++) {
  const b = new THREE.Group();
  const core = new THREE.Mesh(beamGeo, LASER); core.scale.set(0.04, 0.04, 1); b.add(core);
  const halo = new THREE.Mesh(beamGeo, LASER_HALO); halo.scale.set(0.14, 0.14, 1); b.add(halo);
  b.position.set(0, -0.32, 1.3); b.scale.z = 70;
  laserGroup.add(b); beams.push(b);
}
function stepLasers(on, t) {
  laserGroup.visible = on;
  if (!on) return;
  const a = pose.jaw * 0.5;
  beams.forEach((b, k) => {   // a fan that sweeps and flickers
    const spread = (k - 2) * 0.09 + Math.sin(t * 6 + k * 1.7) * 0.05;
    b.rotation.set(a + 0.04 - fireTilt + Math.sin(t * 9 + k) * 0.03, spread, 0);
    b.children[0].material.opacity = 1;
    b.visible = Math.sin(t * 40 + k * 2.3) > -0.85;   // a little stutter
  });
}

// ---------- the show ----------
// asleep -> wake (eyes open, the head comes up) -> fire (rears back, then a long blast, wings wide)
// -> awake, swaying -> back to sleep. stand: up on its four legs or lying down, while awake.
let stand = 0, standTarget = 0, spread = 0;   // 0 lying, 1 up on its four legs; wings 0 folded, 1 open
let state = 'sleep', stateT = 0, now = 0;
const listeners = [];
function start(s) { state = s; stateT = now; for (const f of listeners) f(state); }
const tmpS = new THREE.Vector3();

function step(dt) {
  now += dt;
  const st = now - stateT;
  // tween the pose
  const k = ease((now - tweenStart) / tweenDur);
  pose.at.fromArray(from.at).lerp(new THREE.Vector3(...to.at), k);
  pose.dir.fromArray(from.dir).lerp(new THREE.Vector3(...to.dir), k);
  base.at.copy(pose.at); base.dir.copy(pose.dir).normalize();
  lookSide += (lookTarget - lookSide) * (1 - Math.exp(-dt * lookRate));   // eased, never a jump
  pose.dir.x += lookSide * pose.eye; pose.dir.normalize();   // turned to one side when awake
  pose.at.x += lookSide * 1.6 * pose.eye;
  pose.roll = lerp(from.roll, to.roll, k); pose.jaw = lerp(from.jaw, to.jaw, k); pose.eye = lerp(from.eye, to.eye, k);

  let targetHeat = 0;
  if (state === 'sleep') {   // slow breathing, a wisp of smoke from the nostrils now and then
    trunkMesh.scale.y = 1 + Math.sin(now * 0.9) * 0.025;
    pose.at.y += Math.sin(now * 0.9) * 0.04;
    if (Math.sin(now * 0.9) > 0.995 && rnd() < 0.5) { head.updateMatrix(); emitSmoke(2, new THREE.Vector3(0, 0.15, 4.1).applyMatrix4(head.matrix), 0.5); }
  }
  if (state === 'waking') {
    pose.eye = Math.max(pose.eye, ease(st / 0.9));
    if (st > 4.3) start('awake');
  }
  if (state === 'awake') { trunkMesh.scale.y = 1 + Math.sin(now * 1.3) * 0.03; }
  if (state === 'firing') {
    targetHeat = st < 1.3 ? ease(st / 1.3) : st < 4.6 ? 1 : 1 - ease((st - 4.6) / 1.2);
    if (st > 1.3 && st < 1.4 && to !== POSES.blast) goTo('blast', 0.45, now);
    if (st > 1.55 && st < 4.4) {
      if (!neon) emitFire(Math.round(dt * 650 * lite));
      pose.dir.x += Math.sin((st - 1.55) * 1.6) * 0.22;   // sweeps the flame from side to side
    }
    if (st > 4.4 && to === POSES.blast) { goTo('awake', 1.6, now); head.updateMatrix(); emitSmoke(14, new THREE.Vector3(0, 0, 3.6).applyMatrix4(head.matrix), 1.0); }
    if (st > 6.2) start('awake');
  }
  if (state === 'exhaling') {   // a long breath of thick smoke from the open mouth
    if (st < 1.8) { head.updateMatrix();
      const m = new THREE.Vector3(0, -0.3, 3.2).applyMatrix4(head.matrix), d = new THREE.Vector3(0, -0.15, 1).applyQuaternion(head.quaternion);
      emitCloud(Math.round(dt * 70 * lite), m, d, 8, 1.4, 7); }
    if (st > 1.9 && to === POSES.blast) goTo('awake', 1.2, now);
    if (st > 3.2) start('awake');
  }
  if (state === 'settling') {
    pose.eye = Math.min(pose.eye, 1 - ease((st - 2.2) / 1));
    if (st > 3.6) start('sleep');
  }
  heat.value = lerp(heat.value, targetHeat, 1 - Math.pow(0.02, dt));
  flick.value = 0.5 + 0.5 * Math.sin(now * 23) * Math.sin(now * 7.3);

  // eyes, jaw, throat, firelight (a light's reach does not scale with its parent: scale it here)
  const s = dragon.getWorldScale(tmpS).x;
  fireMat.uniforms.uWorld.value = s;
  for (const e of eyes) e.scale.y = lerp(0.1, 0.55, pose.eye);   // never wide open: narrowed, menacing
  eyeMat.emissiveIntensity = lerp(0.05, 0.75, pose.eye) + heat.value * 0.35;   // amber eyes that glow
  jaw.rotation.x = pose.jaw;
  updateCheeks();
  mouthMat.emissiveIntensity = heat.value * (0.45 + flick.value * 0.25);
  mouthMat.emissive.setRGB(1, 0.35, 0.06); if (heat.value < 0.01) { mouthMat.emissive.setRGB(0.35, 0.08, 0.08); mouthMat.emissiveIntensity = 0.25; }   // a little flesh tone even in shadow   // a warm glow inside, not a bright line
  throat.visible = palate.visible = pose.jaw > 0.04;
  const blasting = state === 'firing' && st > 1.55 && st < 4.4;
  stepLasers(neon && blasting, now);
  mouthLight.intensity = (heat.value * 25 + (blasting ? 110 + flick.value * 50 : 0)) * s * s;
  mouthLight.distance = 18 * s;
  head.updateMatrix(); mouthLight.position.copy(MOUTH_AT).applyMatrix4(head.matrix);

  stand += (standTarget - stand) * (1 - Math.pow(0.25, dt));
  // wings: folded asleep, half open awake (more when standing), wide open for the fire
  const wingTarget = state === 'sleep' || state === 'settling' ? 0 : state === 'firing' && st > 0.6 && st < 5 ? 0.95 : 0.25 + 0.25 * stand;
  spread += (Math.min(wingTarget, wingMax) - spread) * (1 - Math.pow(0.3, dt));
  setStance(stand, spread);
  updateNeck(now);
  stepParticles(dt);
  stepClouds(dt);
}

const api = {
  root: dragon,
  step,
  get state() { return state; },          // 'sleep' | 'waking' | 'awake' | 'firing' | 'settling'
  get standing() { return standTarget === 1; },
  get busy() { return state !== 'sleep' || stand > 0.01 || heat.value > 0.01; },
  onChange(f) { listeners.push(f); },
  wake() { if (state === 'sleep') { start('waking'); goTo('awake', 3.2, now + 1.0); } },
  fire() { if (state === 'awake') { start('firing'); goTo('rear', 1.2, now); } },
  stand(on) { if (state === 'awake') { standTarget = on ? 1 : 0; for (const f of listeners) f(state); } },
  sleep() { if (state === 'awake') { standTarget = 0; start('settling'); goTo('sleep', 3.5, now); } },
  setViewHeight(h) { fireMat.uniforms.uScale.value = h / 2; },
  // for a scene where it is seen from afar or has little room: flame brightness, length (speed),
  // upward tilt of the jet, and how far the wings may open (0 folded .. 1 wide)
  setFire({ gain = 1, reach = 1, tilt = 0 } = {}) { fireGain = gain; fireReach = reach; fireTilt = tilt; },
  setWingLimit(k) { wingMax = k; },
  setNeon,   // true: the Electro look (glowing outlines, green lasers instead of flames)
  setFireBody(k) { fireBody = k; },          // 0: glow only (dark scenes) .. 1: a solid flame (daylight)
  setLook(x) { lookSide = lookTarget = x; },  // turns head and neck to its right (+) or left (-) while awake
  lookTo(x, seconds = 2) { lookTarget = x; lookRate = 3 / seconds; },   // the same, slowly
  // light devices (phones): fewer fire and smoke particles (each a little brighter), and no firelight on
  // the scene around it (a light costs on every pixel of every lit material). Call it before the first render.
  setLite(on) { lite = on ? 0.5 : 1; if (on) mouthLight.removeFromParent(); else if (!mouthLight.parent) dragon.add(mouthLight); },
  setCloudTint(c) { cloudMat.uniforms.uTint.value.set(c); },
  // a cloud bursting out in front of the chest (in the dragon's own space, so it follows its scale)
  puff(n = 170) { emitCloud(Math.round(n * lite), new THREE.Vector3(0, 3.2, 3.5), new THREE.Vector3(0, 0.25, 1), 10, 4.5, 6.5); },
  exhale() { if (state === 'awake') { start('exhaling'); goTo('blast', 0.5, now); } },
  setHidden(h) {   // hides the body, keeps the fire and smoke; showing it again restores what was shown before
    for (const c of dragon.children) {
      if (c === cloudPts || c === smokePts || c === firePts || c === corePts || c === mouthLight) continue;
      if (h) { if (c.userData.shown === undefined) c.userData.shown = c.visible; c.visible = false; }
      else if (c.userData.shown !== undefined) { c.visible = c.userData.shown; delete c.userData.shown; }
    }
  },
  // jump straight to a pose, no tween (while hidden)
  awakeNow() { standTarget = 0; from = { ...POSES.awake }; to = POSES.awake; tweenStart = now - 1; tweenDur = 0.01; pose.eye = 1; start('awake'); },
  sleepNow() { standTarget = 0; heat.value = 0; from = { ...POSES.sleep }; to = POSES.sleep; tweenStart = now - 1; tweenDur = 0.01; start('sleep'); },
};
export { api as dragon, rnd, jitter };
