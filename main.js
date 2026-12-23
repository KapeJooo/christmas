import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';

const MESSAGE = ['for', 'Ella'];   // change the name here
THREE.ColorManagement.enabled = false;

let seed = 7;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const pick = a => a[rnd() * a.length | 0];
const U = 4.5;                      // reference-video pixels per voxel
const W = (px, py, z = 0) => [(px - 506) / U, (288 - py) / U, z];
const cubes = new Map();
function add(key, o) { cubes.set(key, o); }
function voxel(px, py, z, color, t0, extra = {}) {
  const gx = Math.round(px / U), gy = Math.round(py / U);
  const p = W(gx * U, gy * U, z);
  const start = [p[0] + (rnd() - .5) * 3, 75 + rnd() * 25, z + (rnd() - .5) * 14];
  add(`${gx},${gy},${Math.round(z / 2)},${extra.g || ''}`,
    {start, bud: p, end: p, c0: color, c1: color, t0, dur: .7 + rnd() * .35, open: 20, size: .94, ...extra});
}
const GREEN = ['#6fca25', '#85d62c', '#4ea51f', '#a3df38', '#5bb822'];
const YG = ['#c3d755', '#d8e06c', '#a9c93c', '#e6e58e'];
const growth = (px, py) => .15 + Math.min(1, Math.hypot(px - 506, py - 420) / 420) * 1.5 + rnd() * .3;

// curved stem with small leaves
function stem(tx, ty, z) {
  const cx = 506 + (tx - 506) * .35, cy = 320 + (ty - 320) * .35;
  for (let i = 0; i <= 90; i++) {
    const s = i / 90, m = 1 - s;
    const x = m * m * 506 + 2 * m * s * cx + s * s * tx;
    const y = m * m * 405 + 2 * m * s * cy + s * s * ty;
    for (const d of [-3, 2]) voxel(x + d, y, z * s, pick(GREEN), growth(x, y));
    if (i % 13 === 7 && s < .85) {
      const side = i % 2 ? 1 : -1;
      for (let j = 1; j < 8; j++) {
        const lx = x + side * j * 3.6, ly = y - j * 3;
        for (const d of [0, 4]) if (j < 6 || !d) voxel(lx, ly + d, z * s + 1, pick(GREEN), growth(lx, ly));
      }
    }
  }
}
// stem foot and dense leafy body
for (let y = 355; y <= 420; y += U) {
  const half = y > 388 ? 10 : 10 + (388 - y) * .8;
  for (let x = 506 - half; x <= 506 + half; x += U) for (const z of [-2, 2]) voxel(x, y, z, pick(GREEN), growth(x, y));
}
for (let y = 270; y < 360; y += U) for (let x = 415; x < 600; x += U)
  if (Math.abs(x - 506) < (375 - y) * 1.1 + rnd() * 16 && rnd() < .8) voxel(x, y, rnd() * 3 - 2, pick(GREEN), growth(x, y));

// closed buds: tip x, tip y, length, depth
for (const [x, y, len, z] of [[490,20,66,-3],[546,7,62,-4],[584,36,66,-2],[624,30,68,-5],[414,48,70,-2],[348,68,66,-5],
  [296,190,56,0],[724,168,56,0],[470,75,50,-6],[560,100,48,-7]]) {
  let ux = x - 506, uy = y - 400; const n = Math.hypot(ux, uy); ux /= n; uy /= n;
  stem(x - ux * len * .8, y - uy * len * .8, z);
  for (let s = 0; s <= 1; s += .06) for (let q = -1; q <= 1; q += .25) {
    const w = Math.sin(Math.PI * (.08 + s * .86)) * len * .17;
    const px = x - ux * len * (1 - s) - uy * q * w, py = y - uy * len * (1 - s) + ux * q * w;
    const color = s > .65 && rnd() < .4 ? pick(['#d9b7a6', '#e8cfc0']) : pick(YG);
    for (const side of [1, -1]) voxel(px, py, z + side * Math.sqrt(1 - q * q) * w / U, color, 1.1 + s * .7 + rnd() * .5);
  }
}

// lilies: cubes first form a bud, then travel into six open petals
function lily(cx, cy, R, z, rot, openAt, white, id) {
  stem(cx, cy, z - 2);
  let ux = cx - 506, uy = cy - 420; const n = Math.hypot(ux, uy); ux /= n; uy /= n;
  for (let i = 0; i < 6; i++) {
    const a = rot + i * Math.PI / 3, dx = Math.cos(a), dy = Math.sin(a), len = R * (i % 2 ? .86 : 1.05);
    for (let s = .04; s <= 1; s += 3.6 / len) {
      const w = Math.sin(Math.PI * Math.pow(s, .75)) * R * .25 * (1 - s * .2) + 1;
      for (let q = -1; q <= 1; q += 3.6 / w) {
        const vein = Math.abs(q) < .2;
        let color;
        if (white) color = s < .3 ? pick(YG) : vein ? '#c9d49a' : pick(['#e4e2d6', '#cfd0c6', '#f4efe4', '#b9bbae']);
        else color = vein && s < .68 ? pick(['#e2b45c', '#d8c070', '#e58aa8']) : Math.abs(q) > .68 ? pick(['#f0b4cf', '#e394b9'])
          : s > .18 && s < .55 && rnd() < .17 ? '#4a0f2e' : pick(i % 2 ? ['#8e2f62', '#a33b70', '#7d2958'] : ['#b84a82', '#a83e75', '#c45a8c']);
        const px = cx + dx * s * len - dy * q * w, py = cy + dy * s * len + dx * q * w;
        const along = s * R * .95 - R * .45, across = q * w * .4 + (i % 3 - 1) * R * .14 * Math.sin(Math.PI * s);
        const budP = W(cx + ux * along - uy * across, cy + uy * along + ux * across, z + (i - 2.5) * .5);
        const depth = z + Math.sin(s * 2.4) * len / U * .42 - (vein ? 1 : 0) + i % 2 * -.8;
        voxel(px, py, depth, color, 1.2 + s * .8 + rnd() * .5,
          {g: id + '-' + i, bud: budP, c0: pick(YG), open: openAt + s * .35 + rnd() * .15});
      }
    }
    for (let s = .08; s <= .72; s += .07) {
      const t = a + .52 + s * s * .35, tip = s > .65;
      for (const d of tip ? [-4, 0, 4] : [0])
        voxel(cx + Math.cos(t) * s * R + d, cy + Math.sin(t) * s * R, z + 3 + s * R / U * .75,
          tip ? '#e8792b' : white ? '#cfe08a' : '#f3dc9a', 1.9 + rnd() * .4, {g: id + 's' + i + d, c0: pick(YG), open: openAt + .5});
    }
  }
}
lily(368,135,52,1, -2.9, 3.9, false, 'a');
lily(510,103,62,0, -1.57, 4.1, false, 'b');
lily(648,116,52,0, -.5, 4.3, false, 'c');
lily(570,193,74,5, -1.25, 4.55, false, 'd');
lily(432,195,84,8, -1.75, 4.8, false, 'e');
lily(362,262,46,4, 3.0, 5.6, true, 'f');
lily(668,258,46,4, .15, 5.9, true, 'g');
lily(510,266,42,3, 1.4, 6.2, true, 'h');

// gift box wraps the stems
function gift(px, py, z, color, t0) {
  const p = W(px, py, z);
  add(`g${px},${py},${z}`, {start: [p[0] + (rnd() - .5) * 60, -75 - rnd() * 20, z + (rnd() - .5) * 30], bud: p, end: p,
    c0: color, c1: color, t0: t0 + rnd() * .5, dur: 1 + rnd() * .4, open: 20, size: .96});
}
const RED = ['#b3132b', '#c4182f', '#9d0f25'], GOLD = ['#f2c65a', '#ffd97a', '#d9a93c'];
for (let j = 0; j <= 20; j++) for (let i = -17; i <= 17; i++) for (let k = -7; k <= 7; k++) {
  const lid = j < 5;
  if (!(Math.abs(k) === 7 || Math.abs(i) >= (lid ? 17 : 16) || j === 0 || j === 20)) continue;
  if (!lid && Math.abs(i) > 16) continue;
  const ribbon = Math.abs(i) < 3 || Math.abs(k) < 2 || j === 5;
  gift(506 + i * U, 352 + j * U, k, pick(ribbon ? GOLD : RED), 6 + (20 - j) * .05);
}
for (const side of [-1, 1]) for (let a = 0; a < 6.28; a += .16) for (const d of [0, 1])   // bow
  gift(Math.round(506 + side * (20 + Math.cos(a) * (20 - d * 4))), Math.round(348 - side * Math.cos(a) * 6 + Math.sin(a) * (11 - d * 3)), 9, pick(GOLD), 7.4);

// message gathers below the stem
const tc = Object.assign(document.createElement('canvas'), {width: 300, height: 110});
const t = tc.getContext('2d', {willReadFrequently: true});
t.textAlign = 'center'; t.fillStyle = '#fff';
t.font = 'italic 32px Georgia,serif'; t.fillText(MESSAGE[0], 150, 36);
t.font = '40px Georgia,"Times New Roman",serif'; t.fillText(MESSAGE[1], 150, 80, 290);
const data = t.getImageData(0, 0, 300, 110).data;
for (let y = 0; y < 110; y++) for (let x = 0; x < 300; x++) if (data[(y * 300 + x) * 4 + 3] > 110) {
  const p = W(356 + x, 456 + y);
  add(`t${x},${y}`, {start: [(rnd() - .5) * 14, -30 - rnd() * 22, rnd() * 10 - 5], bud: p, end: p, c0: '#eee8e2', c1: '#eee8e2',
    t0: 6.9 + x / 300 * .8 + rnd() * .5, dur: 1 + rnd() * .5, open: 20, size: .25});
}

// scene
const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0f0e11');
const camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
const group = new THREE.Group(); scene.add(group);

const atlas = Object.assign(document.createElement('canvas'), {width: 128, height: 32});
const g = atlas.getContext('2d');
g.fillStyle = '#999'; g.fillRect(0, 0, 128, 32);
g.fillStyle = '#fff'; g.font = 'bold 28px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
['X', 'O', 'C', ':'].forEach((c, i) => g.fillText(c, i * 32 + 16, 17));

const uniforms = {uT: {value: 0}, uMap: {value: new THREE.CanvasTexture(atlas)}};
const material = new THREE.ShaderMaterial({uniforms,
  vertexShader: `uniform float uT; attribute vec3 aStart,aBud,aEnd,c0,c1; attribute vec4 aTime; attribute vec2 aLook;
  varying vec3 vC; varying vec2 vUv;
  void main(){
    float p=clamp((uT-aTime.x)/aTime.y,0.,1.), e=p*p*(3.-2.*p);
    float o=smoothstep(aTime.z,aTime.z+.9,uT);
    vec3 c=mix(aStart,aBud,e);
    c.x+=sin(p*3.14159)*sin(aTime.w*40.)*3.;
    c=mix(c,aEnd,o); c.z+=sin(o*3.14159)*sin(aTime.w*17.)*4.;
    float idle=step(1.,p);
    c.x+=idle*sin(uT*.9+c.y*.06)*max(c.y+28.,0.)*.006;
    c.z+=idle*sin(uT*1.3+aTime.w*6.28)*.25;
    vec3 v=position*aLook.x*step(aTime.x,uT);
    v.y*=1.+p*(1.-p)*step(.5,aLook.x)*7.;
    float light=.68+.32*max(dot(normalize(mat3(modelMatrix)*normal),normalize(vec3(-.3,.5,1.))),0.);
    float glint=pow(max(sin(uT*1.7+aTime.w*90.),0.),30.)*.5;
    vC=mix(c0,c1,smoothstep(aTime.z-.5,aTime.z+.4,uT))*light*(1.+glint);
    vUv=vec2((uv.x+aLook.y)/4.,uv.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(c+v,1.);
  }`,
  fragmentShader: `uniform sampler2D uMap; varying vec3 vC; varying vec2 vUv;
  void main(){ gl_FragColor=vec4(vC*texture2D(uMap,vUv).r*1.18,1.); }`});

const list = [...cubes.values()];
const geo = new THREE.BoxGeometry(1, 1, 1);
const attr = (name, n, fn) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(fn)), n));
const rgb = h => new THREE.Color(h).toArray();
attr('aStart', 3, o => o.start); attr('aBud', 3, o => o.bud); attr('aEnd', 3, o => o.end);
attr('c0', 3, o => rgb(o.c0)); attr('c1', 3, o => rgb(o.c1));
attr('aTime', 4, o => [o.t0, o.dur, o.open, rnd()]);
attr('aLook', 2, o => [o.size, o.size < .5 ? 3 : rnd() * 4 | 0]);
const mesh = new THREE.InstancedMesh(geo, material, list.length);
mesh.frustumCulled = false; group.add(mesh);

function points(n, make, size, color, opacity) {
  const a = []; for (let i = 0; i < n; i++) a.push(...make());
  const geom = new THREE.BufferGeometry(); geom.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const d = dot.getContext('2d'), gr = d.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#fff0'); d.fillStyle = gr; d.fillRect(0, 0, 32, 32);
  const p = new THREE.Points(geom, new THREE.PointsMaterial({size, color, opacity, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false}));
  scene.add(p); return p;
}
const dust = points(260, () => [(rnd() - .5) * 240, (rnd() - .5) * 150, (rnd() - .5) * 70], .9, '#bdb6b0', .5);
points(14, () => [50 + rnd() * 55, -55 + rnd() * 80, -20], 7, '#a83c5c', .2);
const snow = points(220, () => [(rnd() - .5) * 220, (rnd() - .5) * 160, (rnd() - .5) * 60], 1.6, '#ffffff', .65);
// falling code-like streaks during the first 2.5 seconds
const rain = points(420, () => {
  const col = Math.floor(rnd() * 28), x = (col - 14) * 2.3, top = (col * 37 % 29);
  return [x, top + Math.floor(rnd() * 16) * 1.3, -4];
}, 1.2, '#8ccc4a', .8);

// post-processing and sizing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .38, .45, .42);
composer.addPass(bloom);
const mobile = matchMedia('(pointer:coarse)').matches;
let ratio = Math.min(devicePixelRatio, mobile ? 1.5 : 2);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(ratio); renderer.setSize(w, h);
  composer.setPixelRatio(ratio); composer.setSize(w, h);
  camera.aspect = w / h;
  const wide = camera.aspect > 1.15, room = wide ? (w - 370) / h : camera.aspect;
  camera.position.z = Math.max(128, 108 / room) / 2 / Math.tan(Math.PI / 12);
  camera.setViewOffset(w, h, wide ? 180 : 0, wide ? 0 : h * .17, w, h);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// drag to rotate once assembled
let time = 0, last, drag = null, yaw = 0, pitch = 0, slow = 0, frames = 0;
const el = renderer.domElement, card = document.getElementById('card');
el.onpointerdown = e => { if (time < 9.9) return; drag = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); };
el.onpointermove = e => {
  if (!drag) return;
  yaw = THREE.MathUtils.clamp(yaw + (e.clientX - drag[0]) * .006, -.8, .8);
  pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag[1]) * .004, -.35, .35);
  drag = [e.clientX, e.clientY];
};
el.onpointerup = el.onpointercancel = () => drag = null;
document.getElementById('replay').onclick = () => {
  time = yaw = pitch = 0; group.rotation.set(0, 0, 0);
  const i = document.getElementById('intro'); i.style.animation = 'none'; i.offsetWidth; i.style.animation = '';
};

renderer.setAnimationLoop(now => {
  const dt = Math.min((now - (last ?? now)) / 1000, .1); last = now;
  uniforms.uT.value = time += dt;
  const idle = time > 9.9 && !drag ? Math.sin(time * .35) * .08 : 0;
  group.rotation.y += (yaw + idle - group.rotation.y) * .08;
  group.rotation.x += (pitch - group.rotation.x) * .08;
  dust.position.y = Math.sin(time * .2) * 3; dust.rotation.y = Math.sin(time * .07) * .1;
  rain.position.y = 45 - time * 38; rain.material.opacity = .8 * Math.max(0, 1 - time / 2.4);
  // lower resolution, then drop bloom, if the device cannot keep up
  slow += dt; if (++frames === 90) {
    if (slow / 90 > .022) { if (ratio > 1) { ratio -= .25; resize(); } else bloom.enabled = false; }
    slow = frames = 0;
  }
  card.classList.toggle('on', time > 9.9);
  const s = snow.geometry.attributes.position;
  for (let i = 0; i < s.count; i++) s.setY(i, s.getY(i) < -80 ? 80 : s.getY(i) - dt * (4 + i % 5));
  s.needsUpdate = true;
  composer.render();
});
