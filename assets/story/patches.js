// The life-path patches: soft 3D badges built in code and bent onto Alex's face.
import * as THREE from 'three';
import { mergeGeometries } from '../js/vendor/addons/utils/BufferGeometryUtils.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
const TAU = Math.PI * 2;

// Where each patch sits, measured on the model in metres: p and q are the place and turn on
// the bone, c is a fourth-order surface fitted to the skin (in units of 5 cm) that bends it.
const SEATS = {
  cheekR: { bone: 'Head', p: [-.0857, .1002, .1417], q: [.0323, -.3467, -.0277, .937], c: [.00031, -.00395, -.00007, -.00891, -.00703, -.01003, .00067, -.00147, .00211, .00027, -.00068, .00055, -.00051, .00047, .00282] },
  brow: { bone: 'Head', p: [.009, .2534, .1627], q: [-.0893, .0243, -.0169, .9956], c: [-.00056, -.00041, .00019, -.00838, -.00681, .0009, .00014, -.00526, -.00081, .0047, -.00006, .00081, -.00217, .01301, -.01716] },
  chin: { bone: 'Head', p: [-.0023, .0187, .1685], q: [.1994, -.0058, -.0151, .9798], c: [-.00005, .00089, -.00448, -.02066, .00002, -.01511, -.00071, .00442, -.00017, .00485, .0026, -.00028, -.00309, -.0004, -.00033] },
  nose: { bone: 'Head', p: [.0001, .1633, .1747], q: [-.0584, .0031, .0451, .9973], c: [-.0027, -.00011, -.00683, -.03527, .00694, .01753, .00043, .01142, -.00176, -.01744, .01393, -.00403, -.01562, .00397, .02518] },
  cheekL: { bone: 'Head', p: [.0858, .0951, .1411], q: [.017, .3432, -.0096, .9391], c: [.00037, .0027, .00226, -.00915, .00689, -.00908, -.00071, -.00111, -.00204, -.00093, -.00075, -.00059, -.00094, -.00041, .0026] },
  chest: { bone: 'Spine2', p: [.0807, -.0086, .1089], q: [.0293, .1723, -.0043, .9846], c: [.00044, .00374, .00464, -.0033, .0076, .00605, -.00385, -.00225, -.00331, -.00495, -.00258, -.00329, -.00811, -.00708, -.00285] }
};

/* ---- shapes, drawn in a box about 2 units wide ---- */

function rounded(corners, radius, steps = 10) {
  const out = [], n = corners.length;
  corners.forEach((c, i) => {
    const p = V2(...c), a = V2(...corners[(i + n - 1) % n]).sub(p), b = V2(...corners[(i + 1) % n]).sub(p);
    const r = Array.isArray(radius) ? radius[i] : radius;
    const from = p.clone().addScaledVector(a.clone().normalize(), Math.min(r, a.length() / 2));
    const to = p.clone().addScaledVector(b.clone().normalize(), Math.min(r, b.length() / 2));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, u = 1 - t;
      out.push(V2(u * u * from.x + 2 * u * t * p.x + t * t * to.x, u * u * from.y + 2 * u * t * p.y + t * t * to.y));
    }
  });
  return out;
}
const circle = (r, x = 0, y = 0, squash = 1) => Array.from({ length: 56 }, (_, i) => V2(x + Math.cos(i / 56 * TAU) * r, y + Math.sin(i / 56 * TAU) * r * squash));
const box = (w, h, r, x = 0, y = 0) => rounded([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], r);
const star = (R, r, points, x = 0, y = 0, soft = .1) => rounded(Array.from({ length: points * 2 }, (_, i) => {
  const a = Math.PI / 2 + i / (points * 2) * TAU, d = i % 2 ? r : R; return [x + Math.cos(a) * d, y + Math.sin(a) * d];
}), soft, 5);

function paint(geometry, color) {
  const c = new THREE.Color(color), n = geometry.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geometry.deleteAttribute('uv');
  return geometry;
}

// A soft pillow: rings of the outline shrink to the middle while the surface swells.
function puff(outline, color, { h = .16, z = 0, full = 5, rings = 14 } = {}) {
  if (THREE.ShapeUtils.area(outline) < 0) outline = [...outline].reverse();
  const mid = outline.reduce((s, p) => s.add(p), V2(0, 0)).divideScalar(outline.length), n = outline.length;
  const pos = [], index = [];
  const ring = (k, height) => outline.forEach(p => pos.push(mid.x + (p.x - mid.x) * k, mid.y + (p.y - mid.y) * k, height));
  ring(1, z - .1);
  for (let i = 0; i <= rings; i++) { const k = Math.cos(i / rings * Math.PI / 2); ring(Math.max(k, .001), z + h * (1 - Math.max(k, .001) ** full) ** (1 / 2.4)); }
  for (let r = 0; r <= rings; r++) for (let i = 0; i < n; i++) {
    const a = r * n + i, b = r * n + (i + 1) % n, c = a + n, d = b + n;
    index.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  return paint(g, color);
}

function cord(points, r, color, { z = .2, closed = false, steps = 90 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2] ?? z)), closed, 'centripetal');
  const parts = [paint(new THREE.TubeGeometry(curve, steps, r, 10, closed), color)];
  if (!closed) for (const end of [0, 1]) { const p = curve.getPoint(end); parts.push(ball(p.x, p.y, p.z, r, color)); }
  return mergeGeometries(parts);
}
function ball(x, y, z, r, color, sx = 1, sy = 1, sz = 1) {
  const g = new THREE.SphereGeometry(r, 20, 14); g.scale(sx, sy, sz); g.translate(x, y, z); return paint(g, color);
}

// The sewn edge: short fat stitches laid side by side, or a running stitch with gaps.
function sewn(outline, color, { r = .062, z = .06, inset = 1, gap = 0 } = {}) {
  const mid = outline.reduce((s, p) => s.add(p), V2(0, 0)).divideScalar(outline.length);
  const loop = new THREE.CatmullRomCurve3(outline.map(p => new THREE.Vector3(mid.x + (p.x - mid.x) * inset, mid.y + (p.y - mid.y) * inset, z)), true);
  const length = loop.getLength(), count = Math.round(length / (gap ? r * 5.2 : r * 1.45)), parts = [];
  for (let i = 0; i < count; i++) {
    const p = loop.getPointAt(i / count), t = loop.getTangentAt(i / count), g = new THREE.CapsuleGeometry(r, gap ? r * 2.1 : r * 1.5, 3, 8);
    g.rotateZ(Math.atan2(t.y, t.x) + (gap ? Math.PI / 2 : .5)); g.translate(p.x, p.y, p.z); parts.push(paint(g, color));
  }
  return mergeGeometries(parts);
}

/* ---- the six patches ---- */

const DRAW = {
  // Private Python lessons: a friendly snake on a round badge.
  python() {
    const base = circle(1);
    return [
      puff(base, '#1f5f78', { h: .14 }), sewn(base, '#f3c64b'),
      cord([[-.56, -.5], [-.1, -.62], [.42, -.52], [.5, -.2], [.1, -.04], [-.36, .08], [-.46, .36], [-.12, .56], [.2, .5]], .155, '#ffd045', { z: .27 }),
      ball(.34, .44, .34, .235, '#ffd045', 1.2, .92, .8),
      ball(.3, .56, .5, .062, '#201a1c'), ball(.5, .5, .47, .062, '#201a1c'),
      cord([[.56, .34, .4], [.7, .26, .36], [.8, .28, .32]], .028, '#ef5a4c', { steps: 12 })
    ];
  },
  // Ben-Gurion University of the Negev: a graduation cap over a desert sun.
  university() {
    const shield = rounded([[-.86, .86], [-.86, -.3], [0, -1.02], [.86, -.3], [.86, .86]], [.3, .5, .4, .5, .3]);
    const top = rounded([[-.72, .2], [0, -.1], [.72, .2], [0, .5]], .07);
    return [
      puff(shield, '#f28a3c', { h: .14 }), sewn(shield, '#fff0dc'),
      puff(circle(.36, 0, -.42), '#ffd878', { z: .1, h: .1 }),
      puff(rounded([[-.4, .12], [-.38, -.24], [0, -.36], [.38, -.24], [.4, .12]], .1), '#1f2a52', { z: .13, h: .2 }),
      puff(top, '#31407a', { z: .28, h: .13, full: 9 }),
      cord([[0, .2, .44], [.36, .16, .44], [.58, .06, .42], [.6, -.18, .34]], .034, '#ffd878', { steps: 24 }),
      ball(.6, -.3, .32, .085, '#ffd878', .9, 1.5, .9)
    ];
  },
  // Cyber Education Center: a small robot on a classroom board.
  teaching() {
    const base = box(.98, .86, .26);
    return [
      puff(base, '#d08a4e', { h: .13 }), sewn(base, '#fbe6c8'),
      puff(box(.78, .66, .16), '#23705a', { z: .1, h: .09, full: 9 }),
      cord([[0, .3, .3], [0, .5, .3]], .04, '#dfe6ee', { steps: 8 }), ball(0, .55, .32, .09, '#ff6f59'),
      ball(-.5, -.02, .26, .12, '#9fb2c8', .7, 1.1, .8), ball(.5, -.02, .26, .12, '#9fb2c8', .7, 1.1, .8),
      puff(box(.46, .36, .17, 0, -.04), '#eef2f6', { z: .15, h: .24 }),
      puff(box(.34, .22, .11, 0, -.02), '#23304a', { z: .36, h: .06, full: 9 }),
      ball(-.14, .03, .43, .062, '#7ff0d0', 1, 1.25, .6), ball(.14, .03, .43, .062, '#7ff0d0', 1, 1.25, .6),
      cord([[-.1, -.12, .44], [0, -.16, .44], [.1, -.12, .44]], .022, '#7ff0d0', { steps: 14 })
    ];
  },
  // Millimedical Solutions: a plaster with a heartbeat.
  medical() {
    const base = box(1.5, .44, .43), parts = [
      puff(base, '#8fd9cf', { h: .13, full: 7 }),
      puff(box(.62, .36, .1), '#f7fbfa', { z: .1, h: .09, full: 9 }),
      cord([[-.5, -.02], [-.24, -.02], [-.12, .2], [.04, -.22], [.18, .1], [.26, -.02], [.5, -.02]], .046, '#ee4f5c', { z: .22, steps: 70 })
    ];
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) parts.push(ball(side * (.82 + i * .19), j * .19, .128, .036, '#5aada4', 1, 1, .35));
    return parts;
  },
  // CrazyLabs: a game controller with a spark, for AI work at a games studio.
  games() {
    const body = rounded([[-.62, .56], [.62, .56], [1.06, -.1], [.98, -.72], [.56, -.62], [.3, -.26], [-.3, -.26], [-.56, -.62], [-.98, -.72], [-1.06, -.1]], [.4, .4, .5, .34, .24, .2, .2, .24, .34, .5]);
    const parts = [
      puff(body, '#3f6df0', { h: .27, full: 4 }), sewn(body, '#ffb35c', { z: .05 }),
      puff(rounded([[-.66, .3], [-.5, .3], [-.5, .18], [-.38, .18], [-.38, .02], [-.5, .02], [-.5, -.1], [-.66, -.1], [-.66, .02], [-.78, .02], [-.78, .18], [-.66, .18]], .035, 4), '#16204a', { z: .22, h: .12 }),
      puff(star(.24, .085, 4, 0, .16, .04), '#ffe27a', { z: .24, h: .12, full: 3 })
    ];
    for (const [x, y, c] of [[.58, .26, '#ff6f91'], [.74, .1, '#ffd45e'], [.58, -.06, '#63e0c0'], [.42, .1, '#6fb7ff']]) parts.push(ball(x, y, .27, .085, c, 1, 1, .75));
    return parts;
  },
  // The next one: an empty patch, already sewn on.
  next() {
    const base = circle(1);
    return [
      puff(base, '#f4e9da', { h: .13 }), sewn(base, '#ff8a3d', { inset: .84, z: .16, r: .038, gap: 1 }),
      cord([[-.3, 0], [.3, 0]], .085, '#ff8a3d', { z: .19, steps: 12 }), cord([[0, -.3], [0, .3]], .085, '#ff8a3d', { z: .19, steps: 12 })
    ];
  }
};

export const PATCHES = [
  { id: 'python', seat: 'cheekR', size: .043, roll: .16 },
  { id: 'university', seat: 'brow', size: .029, roll: -.1, dy: -.007 },
  { id: 'teaching', seat: 'chin', size: .031, roll: .08 },
  { id: 'medical', seat: 'nose', size: .036, roll: 0 },
  { id: 'games', seat: 'cheekL', size: .044, roll: -.14 },
  { id: 'next', seat: 'chest', size: .046, roll: -.12 }
];

const cloth = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .62, sheen: .35, sheenRoughness: .6, sheenColor: new THREE.Color(1, .9, .82) });

function flat(id) { return mergeGeometries(DRAW[id]()); }

// Scale the drawing, turn it, then drape it over the seat's surface, normals included.
function drape(geometry, { size, roll, dy = 0 }, c) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, cos = Math.cos(roll), sin = Math.sin(roll), K = 20;
  for (let i = 0; i < p.count; i++) {
    const x = (p.getX(i) * cos - p.getY(i) * sin) * size, y = (p.getX(i) * sin + p.getY(i) * cos) * size + dy, X = x * K, Y = y * K;
    let h = 0, hx = 0, hy = 0, k = 0;
    for (let d = 0; d <= 4; d++) for (let e = 0; e <= d; e++, k++) {
      const a = d - e;
      h += c[k] * X ** a * Y ** e;
      if (a) hx += c[k] * a * X ** (a - 1) * Y ** e;
      if (e) hy += c[k] * e * X ** a * Y ** (e - 1);
    }
    p.setXYZ(i, x, y, h + p.getZ(i) * size);
    const nx = n.getX(i) * cos - n.getY(i) * sin, ny = n.getX(i) * sin + n.getY(i) * cos, nz = n.getZ(i), gx = nx - hx * K * nz, gy = ny - hy * K * nz, l = Math.hypot(gx, gy, nz) || 1;
    n.setXYZ(i, gx / l, gy / l, nz / l);
  }
  return geometry;
}

export function sewPatches(rig) {
  return PATCHES.map(patch => {
    const seat = SEATS[patch.seat], bone = rig.getObjectByName(seat.bone);
    const holder = new THREE.Group(), mesh = new THREE.Mesh(drape(flat(patch.id), patch, seat.c), cloth);
    holder.position.fromArray(seat.p); holder.quaternion.fromArray(seat.q);
    mesh.castShadow = mesh.receiveShadow = true;
    holder.add(mesh); bone.add(holder); holder.visible = false;
    let t = 0, press = 0, speed = 0;
    return {
      ...patch, holder,
      // t: 0 away, 1 on the skin. The patch flies in from the front and lands with a squash.
      set(value) {
        if (value >= 1 && t < 1) speed = -9;
        t = value; holder.visible = t > .001;
      },
      step(dt, still) {
        if (!holder.visible) return;
        const away = 1 - t, ease = away * away;
        if (still) press = speed = 0;
        else { speed += (-420 * press - 17 * speed) * Math.min(dt, .033); press += speed * Math.min(dt, .033); }
        mesh.position.set(ease * (patch.seat === 'cheekR' ? -.16 : .16), ease * .06, ease * .55);
        mesh.rotation.set(ease * -1.1, ease * 2.4, ease * 1.6);
        const s = Math.min(1, t * 5);
        mesh.scale.set(s * (1 - press * .35), s * (1 - press * .35), s * (1 + press));
      }
    };
  });
}

// Small pictures of the patches, for the list beside the face.
export function patchPictures(renderer, environment, px = 144) {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1.2, 1.2, 1.2, -1.2, .1, 10), out = {};
  scene.environment = environment; scene.environmentIntensity = .5;
  const key = new THREE.DirectionalLight(0xffeedd, 2.6); key.position.set(-1.5, 2.4, 3); scene.add(key, new THREE.HemisphereLight(0xffffff, 0xd8809c, .6));
  camera.position.set(0, -.6, 4); camera.lookAt(0, 0, 0);
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), target = new THREE.WebGLRenderTarget(px, px, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  canvas.width = canvas.height = px;
  const pixels = new Uint8Array(px * px * 4), image = ctx.createImageData(px, px);
  for (const { id } of PATCHES) {
    const mesh = new THREE.Mesh(flat(id), cloth); mesh.scale.setScalar(id === 'medical' ? .76 : 1); mesh.rotation.z = id === 'medical' ? .5 : 0; scene.add(mesh);
    renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, px, px, pixels);
    for (let y = 0; y < px; y++) image.data.set(pixels.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);
    ctx.putImageData(image, 0, 0); out[id] = canvas.toDataURL();
    scene.remove(mesh); mesh.geometry.dispose();
  }
  renderer.setRenderTarget(null); target.dispose();
  return out;
}
