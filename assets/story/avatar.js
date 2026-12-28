import * as THREE from 'three';
import { GLTFLoader } from '../js/vendor/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../js/vendor/addons/libs/meshopt_decoder.module.js';
import { Physics, Look, Face } from './rig.js';
import { sewPatches, patchPictures } from './patches.js';

const LENS = 1.7;
const HALF = Math.tan(13 * Math.PI / 180);
const FADE = .5;
const { clamp, smoothstep } = THREE.MathUtils;

function light(scene, color, power, position, shadow) {
  const l = new THREE.DirectionalLight(color, power);
  l.position.set(...position);
  l.target.position.set(0, .9, 0);
  if (shadow) {
    l.castShadow = true;
    l.shadow.mapSize.set(shadow, shadow);
    l.shadow.radius = 5;
    l.shadow.bias = -6e-4;
    l.shadow.normalBias = .012;
    l.shadow.intensity = .72;
    Object.assign(l.shadow.camera, { left: -1, right: 1, top: 1.2, bottom: -1.1, near: .5, far: 8 });
  }
  scene.add(l, l.target);
}

function softbox(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(.13, .1, .15);
  for (const [x, y, z, w, h, color, power] of [
    [-2, 3.2, 2.7, 1.8, 1.8, 0xffe4c5, 24], [2.8, 1.3, 2.6, 2.4, 2.4, 0xe6d8ef, 2.2], [.2, 1.5, 4.6, 2.6, 2.2, 0xffeed8, 1.3],
    [-1.9, 1.7, -1.5, .7, 2.6, 0xffc09a, 20], [2, 1.6, -1.4, .7, 2.6, 0xcfc0ff, 18], [.1, 3.3, -.8, 1.6, 1.2, 0xffeed6, 16]
  ]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    panel.position.set(x, y - 1, z); panel.lookAt(0, 0, 0); room.add(panel);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(room, .02, .1, 20).texture;
  pmrem.dispose();
  return texture;
}

function contactShadow() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 1, 64, 64, 64);
  r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.45, 'rgba(0,0,0,.45)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.15, .62), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .002; m.renderOrder = -2;
  return m;
}

export async function createAvatar(canvas, { reduced = false, small = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.environment = softbox(renderer);
  scene.environmentIntensity = .34;
  const map = small ? 1024 : 2048;
  light(scene, 0xefe1ce, 2.05, [-2.2, 3.2, 2.7], map);
  light(scene, 0xddc8df, .16, [2.8, 1.4, 2.4]);
  light(scene, 0xffa06c, 2, [-2.4, 2, -2]);
  light(scene, 0xb8a4ff, 1.45, [2.5, 1.9, -1.9]);
  scene.add(new THREE.HemisphereLight(0xe8dfe8, 0xd8809c, .42));

  const camera = new THREE.PerspectiveCamera(2 * Math.atan(HALF / LENS) * 180 / Math.PI, 1, .1, 60);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL('./alex-avatar.glb', import.meta.url).href);
  const pivot = new THREE.Group(), rig = gltf.scene, floor = contactShadow();
  pivot.add(rig, floor); scene.add(pivot);
  const props = [];
  rig.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = !/Eyes/.test(o.material.name);
    o.castShadow = true; o.frustumCulled = false;
    for (const t of ['map', 'normalMap']) if (o.material[t]) o.material[t].anisotropy = 8;
    if (/Props/.test(o.material.name)) { o.visible = false; props.push(o); }
  });

  const head = rig.getObjectByName('Head'), hips = rig.getObjectByName('Hips');
  const physics = new Physics(rig), look = new Look(rig), face = new Face(rig), mixer = new THREE.AnimationMixer(rig);

  const patches = sewPatches(rig);

  // Each clip stores only what differs from Idle, so the rest is filled in from there.
  const idle = gltf.animations.find(a => a.name === 'Idle'), actions = {};
  for (const clip of gltf.animations) {
    const own = new Set(clip.tracks.map(t => t.name));
    if (clip !== idle) clip.tracks.push(...idle.tracks.filter(t => !own.has(t.name)));
    actions[clip.name] = mixer.clipAction(physics.liveClip(clip));
  }
  let now = null, hold = null, mix = 1;
  const weights = new Map();
  function play(name, { loop = null, from = 0, once = false } = {}) {
    const next = actions[name];
    if (now === next) return;
    for (const w of weights.values()) w.from = w.w;
    if (!weights.has(next)) weights.set(next, { w: 0, from: 0 });
    next.reset(); next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    next.clampWhenFinished = true; next.time = from; next.play();
    mix = now && !reduced ? 0 : 1; now = next; hold = loop;
    blend(0);
  }
  function blend(dt) {
    mix = Math.min(1, mix + dt / FADE);
    const t = mix * mix * (3 - 2 * mix);
    for (const [a, w] of weights) {
      w.w = a === now ? w.from + (1 - w.from) * t : w.from * (1 - t);
      a.setEffectiveWeight(w.w);
      if (mix === 1 && a !== now) { a.stop(); weights.delete(a); }
    }
  }
  mixer.addEventListener('finished', e => { if (e.action === now) play('Idle'); });
  play('Idle');

  const shot = { x: 0, y: .75, z: 0, d: 5, yaw: 0, pitch: .04, ox: 0, oy: 0, head: 0, lookX: 0, lookY: 0 }, wanted = { ...shot };
  const pointer = new THREE.Vector2(), ray = new THREE.Raycaster(), plane = new THREE.Plane(), aim = new THREE.Vector3(), at = new THREE.Vector3(), dir = new THREE.Vector3(), target = new THREE.Vector3(), crown = new THREE.Vector3();
  let pointerAge = Infinity, width = 1, height = 1, first = true;

  // Alex looks at the pointer, or at the viewer, turned by as much as the shot asks for.
  function gaze() {
    const point = sight(), d = camera.position.distanceTo(head.getWorldPosition(at));
    point.x += shot.lookX * d; point.y += shot.lookY * d;
    return point;
  }
  function sight() {
    head.getWorldPosition(at); at.y += .17;
    if (pointerAge > 6) return aim.copy(camera.position);
    camera.getWorldDirection(dir);
    plane.setFromNormalAndCoplanarPoint(dir, at.addScaledVector(dir, -clamp(.17 * camera.position.distanceTo(at), .4, 1.6)));
    ray.setFromCamera(pointer, camera);
    return ray.ray.intersectPlane(plane, aim) || aim.copy(camera.position);
  }

  function place(dt) {
    const k = first || reduced ? 1 : 1 - Math.exp(-dt * 7);
    for (const key in shot) shot[key] += (wanted[key] - shot[key]) * k;
    first = false;
    pivot.rotation.y = shot.yaw;
    pivot.updateMatrixWorld(true);
    target.set(shot.x, shot.y, shot.z);
    if (shot.head > .001) {
      head.localToWorld(crown.set(0, .2, 0));
      crown.y += shot.y - 1.49; crown.x += shot.x;
      target.lerp(crown, shot.head);
    }
    const d = shot.d * LENS;
    camera.position.set(target.x, target.y + Math.sin(shot.pitch) * d, target.z + Math.cos(shot.pitch) * d);
    camera.lookAt(target);
    camera.setViewOffset(width, height, -shot.ox * width, -shot.oy * height, width, height);
  }

  function step(dt) {
    pointerAge += dt;
    look.restore(); face.restore();
    if (hold && now.time >= hold[1]) now.time -= hold[1] - hold[0];
    blend(dt); mixer.update(dt);
    face.update(dt);
    pivot.updateMatrixWorld(true);
    look.update(reduced ? 1 : dt, gaze(), now === actions.Laptop);
    physics.update(dt);
    for (const p of patches) p.step(dt, reduced);
    place(dt);
    hips.getWorldPosition(at); pivot.worldToLocal(at);
    floor.position.x = at.x; floor.position.z = at.z;
    const seated = now === actions.Laptop || weights.has(actions.Laptop);
    for (const p of props) p.visible = seated;
  }

  return {
    THREE, renderer, scene, camera, rig, head, face, patches, play, shot, wanted, step,
    aimAt(x, y) { pointer.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); pointerAge = 0; },
    cut() { first = true; },
    pictures: () => patchPictures(renderer, scene.environment),
    render: () => renderer.render(scene, camera),
    resize(w, h) {
      width = w; height = h;
      renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2)); renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
  };
}
