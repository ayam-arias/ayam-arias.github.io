/* Escena GeoIAN: un transecto ilustrativo de la cordillera al mar.
   Un dron lo recorre; detrás de su barrido, la nube de puntos queda clasificada.
   Compilar: npx esbuild src/escena.js --bundle --minify --format=iife --outfile=assets/js/escena.js  (requiere three@0.170) */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, BufferGeometry, BufferAttribute, Mesh, Points, ShaderMaterial,
  InstancedMesh, MeshLambertMaterial, MeshBasicMaterial, CylinderGeometry, ConeGeometry, BoxGeometry, SphereGeometry,
  TorusGeometry, Object3D, Group, HemisphereLight, DirectionalLight, Vector3, BackSide, DoubleSide, AdditiveBlending,
  PlaneGeometry, LineBasicMaterial, LineSegments, Line, FogExp2, ColorManagement, SRGBColorSpace, ACESFilmicToneMapping, PMREMGenerator
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

ColorManagement.enabled = false;
const L = 1240, W = 340;                    // largo y ancho del transecto
const PIT = { x: 330, z: -10, r: 92 };      // rajo
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
function hash(i, j) { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}
function fbm(x, y, o) { let s = 0, a = .5; for (let k = 0; k < o; k++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; }
function ridge(x, y, o) { let s = 0, a = .55; for (let k = 0; k < o; k++) { const n = 1 - Math.abs(2 * noise(x, y) - 1); s += a * n * n; x = x * 2.1 + 31; y = y * 2.1 + 7; a *= .48; } return s; }

const PAL = [[.56, .49, .40], [.20, .40, .28], [.62, .62, .64], [.13, .50, .62], [.44, .47, .55], [.73, .50, .33]], NIEVE = [.92, .95, .99];
function altura(x, z) {
  const m = 1 - smooth(130, 290, x);                                 // cordillera
  const lados = smooth(40, 170, Math.abs(z + 8));                    // cerros a los costados
  let h = 12 + 34 * (1 - smooth(250, 560, x));
  h += m * (ridge(x * .0115, z * .0115, 5) * 118 * (.38 + .62 * lados) - 26);
  h += (1 - m) * lados * (1 - smooth(820, 960, x)) * ridge(x * .011 + 4, z * .011, 4) * 58;
  h += fbm(x * .03, z * .03, 4) * 9 * (1 - smooth(700, 800, x) * .8);
  const plano = smooth(690, 740, x) * (1 - smooth(850, 900, x)) * (1 - smooth(70, 120, Math.abs(z)));
  h = mix(h, 11, plano * .92);
  const r = Math.hypot(x - PIT.x, (z - PIT.z) * 1.08);               // rajo con bancos
  if (r < PIT.r) { const n = 8, t = (1 - r / PIT.r) * n, f = Math.floor(t), g = smooth(.42, 1, t - f); h = 47 - Math.min(n - 1.2, f + g) * 6; }
  else if (r < PIT.r + 26) h = mix(47, h, smooth(PIT.r, PIT.r + 26, r));
  const costa = smooth(880, 985, x + 22 * Math.sin(z * .021) + 10 * Math.sin(z * .05));
  return mix(h, -30 + fbm(x * .02, z * .02, 3) * 14, costa);
}
// Clases, con los códigos de la norma LAS donde existen: 0 suelo, 1 vegetación, 2 edificación, 3 agua, 4 roca y nieve, 5 faena
function clase(x, z, h, pend) {
  if (h < .6) return 3;
  if (Math.hypot(x - PIT.x, (z - PIT.z) * 1.08) < PIT.r + 8) return 5;
  if (h > 58 || (pend > 1.05 && x < 300)) return 4;
  const v = fbm(x * .022 + 50, z * .022, 3);
  if (x > 440 && x < 700 && v > .37 && pend < 1.1) return 1;
  if (v > .52 && x > 250 && x < 930) return 1;
  return 0;
}

const NIEBLA = `
  float fogF = 1. - exp(-pow(vDist * uFog, 1.6));
  vec3 fogC = mix(uHor, uZen, clamp(vDir * 1.7, 0., 1.));
  col = mix(col, fogC, clamp(fogF, 0., 1.));`;

export function crear(canvas, op = {}) {
  const movil = op.movil, quieto = op.quieto;
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: !movil, powerPreference: 'high-performance' }); } catch (e) { return null; }
  let dpr = Math.min(devicePixelRatio || 1, movil ? 1.4 : 1.6);
  renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.setPixelRatio(dpr);
  const scene = new Scene(), cam = new PerspectiveCamera(52, 1, .5, 1500);
  const U = {
    uT: { value: 0 }, uScan: { value: 60 }, uFog: { value: .0032 }, uDia: { value: 0 }, uSel: { value: -1 },
    uZen: { value: new Color() }, uHor: { value: new Color() }, uSol: { value: new Vector3(.75, .3, -.45).normalize() }, uPx: { value: dpr }
  };
  scene.fog = new FogExp2(0x1b2a4a, .0036);
  { const g = new PMREMGenerator(renderer); scene.environment = g.fromScene(new RoomEnvironment(), .04).texture; g.dispose(); scene.environmentIntensity = .55; }

  /* ---------- terreno ---------- */
  const nx = movil ? 440 : 860, nz = movil ? 124 : 230;
  const XS = new Float32Array(nx + 1); { const den = x => (x > 225 && x < 435 ? 2.4 : x > 960 ? .45 : 1); let t = 0; const ac = [0]; for (let x = 0; x < L; x++) ac.push(t += den(x)); let k = 0; for (let i = 0; i <= nx; i++) { const v = t * i / nx; while (k < L - 1 && ac[k + 1] < v) k++; XS[i] = Math.min(L, k + (v - ac[k]) / (ac[k + 1] - ac[k])); } }
  const ix = x => { let a = 0, b = nx; while (b - a > 1) { const m = (a + b) >> 1; if (XS[m] < x) a = m; else b = m; } return x - XS[a] < XS[b] - x ? a : b; };
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), cls = new Float32Array((nx + 1) * (nz + 1)), colr = new Float32Array(pos.length), nor = new Float32Array(pos.length);
  const H = new Float32Array(cls.length), dz = W / nz, id = (i, j) => i * (nz + 1) + j;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) H[id(i, j)] = altura(XS[i], j * dz - W / 2);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const k = id(i, j), x = XS[i], z = j * dz - W / 2, h = H[k], i1 = Math.min(nx, i + 1), i0 = Math.max(0, i - 1);
    const gx = (H[id(i1, j)] - H[id(i0, j)]) / (XS[i1] - XS[i0]), gz = (H[id(i, Math.min(nz, j + 1))] - H[id(i, Math.max(0, j - 1))]) / (2 * dz);
    const n = 1 / Math.hypot(gx, 1, gz); nor.set([-gx * n, n, -gz * n], k * 3); pos.set([x, h, z], k * 3); const c = cls[k] = clase(x, z, h, Math.hypot(gx, gz));
    let a = PAL[c]; if (c === 4) { const nv = smooth(60, 80, h + n * 12) * smooth(.4, .75, n); a = a.map((v, q) => mix(v, NIEVE[q], nv)); } if (c === 5) { const o = .84 + .3 * fbm(x * .3, h * .35, 2); a = a.map(v => v * o); }
    colr.set(a, k * 3);
  }
  const idx = new Uint32Array(nx * nz * 6); let q = 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); idx.set([a, c, b, b, c, d], q); q += 6; }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('cls', new BufferAttribute(cls, 1)); g.setAttribute('col', new BufferAttribute(colr, 3)); g.setIndex(new BufferAttribute(idx, 1));
  const comunV = `varying float vDist; varying float vDir; varying vec3 vW;`;
  const calc = `vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vec3 dd = w.xyz - cameraPosition; vDist = length(dd); vDir = dd.y / max(vDist, .001);`;
  const terreno = new ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute float cls; attribute vec3 col; varying vec3 vN, vA; flat varying float vC; ${comunV}
      void main(){ ${calc} vN = normal; vC = cls; vA = col; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uT,uScan,uFog,uDia,uSel; uniform vec3 uZen,uHor,uSol; varying vec3 vN, vA; flat varying float vC; ${comunV}
      float linea(float v, float w){ float f = abs(fract(v - .5) - .5) / max(fwidth(v), 1e-4); return 1. - smoothstep(w - .6, w + .6, f); }
      void main(){
        vec3 n = normalize(vN);
        float c = floor(vC + .5);
        vec3 a = vA;
        float dif = max(dot(n, uSol), 0.), cielo = .5 + .5 * n.y;
        vec3 sol = mix(vec3(1.18,.80,.55), vec3(1.10,1.05,.95), uDia);
        vec3 amb = mix(vec3(.34,.44,.62), vec3(.52,.60,.70), uDia);
        vec3 col = a * (sol * dif * 1.05 + amb * cielo);
        float cn = linea(vW.y / 4., .55) * .30 + linea(vW.y / 20., 1.) * .45;
        col = mix(col, mix(vec3(.75,.88,1.), vec3(.12,.18,.30), uDia), cn * .55 * (1. - smoothstep(120., 330., vDist)));
        // delante del barrido todavía no hay terreno: solo la nube sin clasificar
        float cr = step(uScan, vW.x);
        vec3 crudo = mix(vec3(.055,.085,.15), vec3(.63,.69,.76), uDia) * (.75 + .5 * dif);
        crudo += mix(vec3(.10,.22,.34), vec3(-.10), uDia) * linea(vW.y / 8., .5) * .45;
        col = mix(col, crudo, cr);
        if (uSel > -.5) col = mix(col, col * .28, step(.5, abs(c - uSel)) * (1. - cr));
        float b = vW.x - uScan;
        col += vec3(.95,.52,.20) * exp(-b * b * .55) * 1.3 + vec3(.12,.55,.75) * exp(-abs(b) * .16) * .22;
        ${NIEBLA}
        gl_FragColor = vec4(col, 1.); }`
  });
  scene.add(new Mesh(g, terreno));

  /* ---------- nube de puntos ---------- */
  let semC = 77; const rc = () => (semC = (semC * 16807) % 2147483647) / 2147483647;
  const cas = []; for (let i = 0; i < 15; i++) for (let j = -7; j <= 7; j++) { if (j === 0 || i % 5 === 4 || rc() < .16) continue; const x = 716 + i * 10 + rc() * 2, z = j * 11 + rc() * 2, al = 3 + rc() * 5 + (Math.abs(j) < 4 && i > 4 && i < 11 ? rc() * 24 : 0); cas.push([x, altura(x, z), z, al, 4.4 + rc() * 2.6]); }
  const nP = movil ? 90000 : 260000, pp = new Float32Array(nP * 3), pc = new Float32Array(nP), pr = new Float32Array(nP);
  const conteo = [0, 0, 0, 0, 0, 0], ordenX = [];
  const cerca = (x, z) => { const i = ix(x), j = Math.min(nz, Math.round((z + W / 2) / dz)); return cls[id(i, j)]; };
  for (let k = 0; k < nP; k++) {
    let x = Math.random() * 1010, z = (Math.random() - .5) * W, c, y;
    if (k % 12 === 0) { const a = cas[(Math.random() * cas.length) | 0], l = Math.random(), s = a[4] / 2; x = a[0] + (Math.random() - .5) * a[4]; z = a[2] + (Math.random() - .5) * a[4]; y = a[1] + a[3] + .2; if (l > .45) { if (l > .72) x = a[0] - s - .1; else z = a[2] + s + .1; y = a[1] + Math.random() * a[3]; } c = 2; }
    else { c = cerca(x, z); y = Math.max(0, altura(x, z)) + .35; if (c === 1) y += Math.random() * 7.5; }
    pp.set([x, y, z], k * 3); pc[k] = c; pr[k] = Math.random(); ordenX.push([x, c]);
  }
  ordenX.sort((a, b) => a[0] - b[0]);
  const paso = 10, tabla = [conteo.slice()]; { let i = 0; for (let x = paso; x <= 1020; x += paso) { while (i < nP && ordenX[i][0] < x) conteo[ordenX[i++][1]]++; tabla.push(conteo.slice()); } }
  const gp = new BufferGeometry(); gp.setAttribute('position', new BufferAttribute(pp, 3)); gp.setAttribute('cls', new BufferAttribute(pc, 1)); gp.setAttribute('rnd', new BufferAttribute(pr, 1));
  const nube = new Points(gp, new ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute float cls, rnd; uniform float uScan,uPx,uT,uSel; varying float vC,vR,vA; ${comunV}
      void main(){ ${calc} vC = cls; vR = rnd; float cr = step(uScan, position.x); float b = position.x - uScan;
        w.y += exp(-b*b*.02) * 2.2 * rnd;
        float sel = (uSel > -.5 && abs(cls-uSel) < .5) ? 1. : 0.;
        gl_Position = projectionMatrix * viewMatrix * w; vA = mix(.34 + sel * .66 + .6 * exp(-b*b*.004), 1., cr);
        gl_PointSize = clamp((mix(120., 270., cr) + sel * 160.) / vDist, 1.25, 5.5) * uPx; }`,
    fragmentShader: `uniform float uScan,uFog,uDia,uSel; uniform vec3 uZen,uHor; varying float vC,vR,vA; ${comunV}
      void main(){ vec2 p = gl_PointCoord - .5; if (dot(p,p) > .25) discard; float c = vC;
        vec3 k = c<.5?vec3(.90,.72,.50):c<1.5?vec3(.42,.82,.47):c<2.5?vec3(.93,.93,.95):c<3.5?vec3(.25,.78,.95):c<4.5?vec3(.82,.88,.97):vec3(.98,.62,.30);
        vec3 crudo = mix(mix(vec3(.28,.52,.78), vec3(.86,.95,1.), vR), mix(vec3(.16,.24,.38), vec3(.36,.46,.60), vR), uDia);
        float cr = step(uScan, vW.x); vec3 col = mix(k, crudo, cr);
        ${NIEBLA}
        gl_FragColor = vec4(col, vA * (1. - fogF * .9)); }`
  }));
  scene.add(nube);

  /* ---------- luces para las figuras ---------- */
  const hemi = new HemisphereLight(0xb8cdf0, 0x55483c, 1.9), dir = new DirectionalLight(0xffc08c, 2.4); dir.position.copy(U.uSol.value).multiplyScalar(100); scene.add(hemi, dir);

  /* ---------- árboles: araucarias y coníferas ---------- */
  const d = new Object3D(), arb = []; let sem = 1; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < 26000 && arb.length < (movil ? 420 : 1050); t++) {
    const x = 290 + rnd() * 620, z = (rnd() - .5) * 300, foco = x > 440 && x < 700; if (cerca(x, z) !== 1 || (!foco && rnd() > .3)) continue;
    if (x > 690 && Math.abs(z) < 95) continue; arb.push([x, altura(x, z), z, .75 + rnd() * .8, rnd() < .45, rnd() * 6]);
  }
  const lam = c => new MeshLambertMaterial({ color: new Color(c).convertSRGBToLinear() });
  const brota = c => { const m = lam(c); m.onBeforeCompile = s => { s.uniforms.uScan = U.uScan; s.vertexShader = 'uniform float uScan;\n' + s.vertexShader.replace('#include <project_vertex>', `float cre = smoothstep(0., 14., uScan - instanceMatrix[3].x); transformed *= vec3(cre);
    #include <project_vertex>
    if (cre < .001) gl_Position = vec4(2., 2., 2., 1.);`); }; return m; };
  const fachada = () => { const m = brota(0xffffff), a = m.onBeforeCompile; m.onBeforeCompile = s => { a(s); s.uniforms.uDia = U.uDia;
    s.vertexShader = 'varying vec3 vPm, vNm;\n' + s.vertexShader.replace('#include <project_vertex>', 'vPm = (instanceMatrix * vec4(transformed, 1.)).xyz; vNm = normal;\n#include <project_vertex>');
    s.fragmentShader = 'varying vec3 vPm, vNm; uniform float uDia; float hv(vec2 p){ return fract(sin(dot(p, vec2(12.99,78.23))) * 43758.5); }\n' + s.fragmentShader.replace('#include <colorspace_fragment>', `
      if (abs(vNm.y) < .5) { float u = abs(vNm.x) > .5 ? vPm.z : vPm.x; vec2 g = vec2(u / 1.15, vPm.y / 1.35), f = fract(g), c = floor(g); vec2 w = fwidth(g);
        float v = smoothstep(.16 - w.x, .16 + w.x, f.x) * smoothstep(.84 + w.x, .84 - w.x, f.x) * smoothstep(.22 - w.y, .22 + w.y, f.y) * smoothstep(.80 + w.y, .80 - w.y, f.y) * (1. - smoothstep(.35, .9, max(w.x, w.y)));
        float on = step(.62, hv(c + floor(vNm.xz * 9.))); vec3 vid = mix(mix(vec3(.035,.055,.10), vec3(.16,.25,.34), uDia), vec3(1.,.62,.26), on * (1. - uDia) * .95); gl_FragColor.rgb = mix(gl_FragColor.rgb, vid, v * .92); }
      else gl_FragColor.rgb *= .62;
      #include <colorspace_fragment>`); }; m.customProgramCacheKey = () => 'fachada'; return m; };
  const inst = (geo, mat, lista, f) => { const m = new InstancedMesh(geo, mat, lista.length); lista.forEach((a, i) => { f(a); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.frustumCulled = false; scene.add(m); return m; };
  const poner = (a, y, sx, sy) => { d.position.set(a[0], a[1] + y * a[3], a[2]); d.rotation.set(0, a[5], 0); d.scale.set(sx * a[3], sy * a[3], sx * a[3]); };
  const ara = arb.filter(a => a[4]), con = arb.filter(a => !a[4]);
  inst(new CylinderGeometry(.22, .42, 9, 6), brota(0x6e5a4a), ara, a => poner(a, 4.5, 1, 1));
  [[8.2, 4.2], [9.3, 3.4], [10.2, 2.2]].forEach(([y, r], i) => inst(new ConeGeometry(1, .9, 9), brota([0x46604a, 0x537055, 0x628263][i]), ara, a => poner(a, y, r, 1.3)));
  inst(new ConeGeometry(2, 6.4, 7), brota(0x41594a), con, a => poner(a, 3.9, 1, 1)); inst(new ConeGeometry(1.35, 4.2, 7), brota(0x4e6b56), con, a => poner(a, 6.6, 1, 1));

  /* ---------- ciudad ---------- */
  const ciudad = inst(new BoxGeometry(1, 1, 1), fachada(), cas, a => { d.position.set(a[0], a[1] + a[3] / 2 - .5, a[2]); d.rotation.set(0, 0, 0); d.scale.set(a[4], a[3] + 1, a[4]); });
  const cc = new Color(); cas.forEach((a, i) => ciudad.setColorAt(i, cc.set([0xdfe3ea, 0xc9d2de, 0xe8d8c8, 0xb9c6d6][i % 4]).convertSRGBToLinear()));

  /* ---------- mar ---------- */
  const mar = new Mesh(new PlaneGeometry(900, 900, movil ? 90 : 170, movil ? 90 : 170), new ShaderMaterial({
    uniforms: U, transparent: true,
    vertexShader: `uniform float uT; varying vec3 vN; ${comunV}
      void main(){ vec3 p = position; float a = p.x*.11 + uT*.9, b = p.y*.09 - uT*.7, c2 = (p.x+p.y)*.21 + uT*1.4;
        p.z += .55*sin(a) + .5*sin(b) + .22*sin(c2);
        vN = normalize(vec3(-(.55*.11*cos(a)+.22*.21*cos(c2))*2.4, 1., (.5*.09*cos(b)+.22*.21*cos(c2))*2.4));
        vec4 w = modelMatrix * vec4(p,1.); vW = w.xyz; vec3 dd = w.xyz - cameraPosition; vDist = length(dd); vDir = dd.y/vDist; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uFog,uDia,uT; uniform vec3 uZen,uHor,uSol; varying vec3 vN; ${comunV}
      void main(){ vec3 v = normalize(cameraPosition - vW), n = normalize(vN); float fr = pow(1. - max(dot(n,v),0.), 3.);
        vec3 col = mix(mix(vec3(.03,.17,.27), vec3(.13,.46,.58), uDia), mix(uHor,uZen,.35), fr * .85);
        col += mix(vec3(1.,.55,.25), vec3(1.), uDia) * pow(max(dot(reflect(-uSol,n),v),0.), 70.) * .9;
        ${NIEBLA} gl_FragColor = vec4(col, .90); }`
  })); mar.rotation.x = -Math.PI / 2; mar.position.set(1340, .4, 0); scene.add(mar);

  /* ---------- superficie matemática z = f(x, y) sobre el mar ---------- */
  const N = movil ? 44 : 72, mp = new Float32Array(N * N * 3); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) mp.set([(i / (N - 1) - .5) * 120, 0, (j / (N - 1) - .5) * 120], (i * N + j) * 3);
  const li = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = i * N + j; if (i < N - 1) li.push(k, k + N); if (j < N - 1) li.push(k, k + 1); }
  const gm = new BufferGeometry(); gm.setAttribute('position', new BufferAttribute(mp, 3)); gm.setIndex(li);
  const mate = new LineSegments(gm, new ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT,uScan; varying float vH,vE; void main(){ vec3 p = position; float r = length(p.xz) * .46; float f = cos(r - uT*.8) * exp(-r * .085);
      p.y = f * 15.; vH = f; vE = (1. - smoothstep(34., 60., length(position.xz))) * smoothstep(900., 975., uScan); gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.); }`,
    fragmentShader: `uniform float uDia; varying float vH,vE; void main(){ vec3 c = mix(vec3(.13,.66,.85), vec3(1.,.55,.22), smoothstep(-.25,.75,vH)); gl_FragColor = vec4(mix(c, c*.72, uDia), vE * .75); }`
  })); mate.position.set(1120, 27, -22); mate.frustumCulled = false; scene.add(mate);

  /* ---------- equipos: modelos propios en assets/modelos ---------- */
  const gris = lam(0xe9edf3), dron = new Group(), helices = [], discos = []; scene.add(dron);
  let api = {}; const cargador = new GLTFLoader(), ruta = op.modelos || 'assets/modelos/'; let pendientes = 4;
  const traer = (n, f) => cargador.load(ruta + n + '.glb', o => { o.scene.traverse(m => { if (m.isMesh) m.material.envMapIntensity = 1; }); f(o.scene); if (!--pendientes) { api.listo = true; if (quieto) cuadro(t0); } }, undefined, () => { if (!--pendientes) api.listo = true; });
  const busca = (o, n) => { let x = null; o.traverse(m => { if (!x && m.name === n) x = m; }); return x; };
  traer('dron', o => { dron.add(o); for (let i = 0; i < 4; i++) { const h = busca(o, 'helice' + i); if (!h) continue; helices.push(h);
    const d = new Mesh(new CylinderGeometry(.186, .186, .001, 40), new MeshBasicMaterial({ color: 0xc4d2e4, transparent: true, opacity: .16, depthWrite: false, toneMapped: false })); d.renderOrder = 3; h.parent.add(d); d.position.copy(h.position); } });
  const ab = new BufferGeometry(), nA = 48, ap = new Float32Array((nA + 2) * 3); ab.setAttribute('position', new BufferAttribute(ap, 3)); const ai = []; for (let i = 0; i < nA; i++) ai.push(0, i + 1, i + 2); ab.setIndex(ai);
  const aa = new Float32Array(nA + 2).fill(0); aa[0] = 1; ab.setAttribute('a', new BufferAttribute(aa, 1));
  const abanico = new Mesh(ab, new ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: `attribute float a; varying float vA; void main(){ vA = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform float uDia; varying float vA; void main(){ gl_FragColor = vec4(vec3(1.,.55,.2), (.07 + .28*vA*vA) * mix(1.,.8,uDia)); }` })); abanico.frustumCulled = false; scene.add(abanico);

  /* ---------- estación total en el rajo, escáner en la ciudad y GNSS en la costa ---------- */
  let anteojo = null, estacion = null, escaner = null, espejo = null; const poneEn = (o, x, z, e, g) => { o.position.set(x, altura(x, z) - .25, z); o.scale.setScalar(e); o.rotation.y = g; scene.add(o); return o; };
  traer('estacion', o => { estacion = poneEn(o, 236, 33, 11.5, -.55); anteojo = busca(o, 'anteojo'); });
  traer('escaner', o => { poneEn(o, 676, 24, 15, -.4); escaner = busca(o, 'escaner'); espejo = busca(o, 'espejo'); });
  traer('gnss', o => { poneEn(o, 874, 29, 11, .5); });

  /* ---------- camión en la rampa ---------- */
  const cam3 = new Group(); { const a = lam(0xe8a22a), n = lam(0x20242c); const b = new Mesh(new BoxGeometry(6, 1.6, 3.4), a); b.position.y = 2; const t = new Mesh(new BoxGeometry(4.6, 1.7, 3.8), a); t.position.set(-.9, 3.5, 0); t.rotation.z = .09; const c = new Mesh(new BoxGeometry(1.4, 1.5, 2), n); c.position.set(2.3, 3.4, 0); cam3.add(b, t, c); for (const [x, z] of [[2, 1.7], [2, -1.7], [-1.8, 1.7], [-1.8, -1.7]]) { const w = new Mesh(new CylinderGeometry(1.1, 1.1, .8, 14), n); w.rotation.x = Math.PI / 2; w.position.set(x, 1.1, z); cam3.add(w); } } cam3.scale.setScalar(.85); scene.add(cam3);

  /* ---------- satélites GNSS ---------- */
  const sats = [], panel = lam(0x2f6fa8); for (let i = 0; i < 4; i++) { const s = new Group(); s.add(new Mesh(new BoxGeometry(1.8, 2.2, 1.8), gris)); for (const k of [-1, 1]) { const p = new Mesh(new BoxGeometry(5, .1, 1.9), panel); p.position.x = k * 3.8; s.add(p); } s.scale.setScalar(1.5); scene.add(s); sats.push(s); }
  const ls = new BufferGeometry(); ls.setAttribute('position', new BufferAttribute(new Float32Array(24), 3)); const senal = new LineSegments(ls, new LineBasicMaterial({ color: 0x6cd0f2, transparent: true, opacity: .4, fog: false })); senal.frustumCulled = false; scene.add(senal);

  /* ---------- cielo ---------- */
  const cielo = new Mesh(new SphereGeometry(1300, 32, 20), new ShaderMaterial({ uniforms: U, side: BackSide, depthWrite: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uZen,uHor,uSol; uniform float uDia; varying vec3 vP; float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
      void main(){ vec3 d = normalize(vP); float y = max(d.y, 0.); vec3 c = mix(uHor, uZen, 1. - exp(-y * 4.2));
        float s = max(dot(d, normalize(vec3(uSol.x, .10, uSol.z))), 0.); float hz = exp(-y * 9.);
        c = mix(c, mix(vec3(.98,.63,.47), vec3(.97,.95,.90), uDia), clamp(hz * (.18 + .66 * pow(s, 3.)), 0., .9));
        c = mix(c, mix(vec3(1.,.80,.60), vec3(1.,.99,.95), uDia), clamp(pow(s, 30.) * .55 + pow(s, 700.) * 1.4, 0., 1.));
        vec3 g = floor(d * 260.); float e = step(.9984, h(g)) * smoothstep(.12, .5, d.y) * (1. - uDia); c += e * .75; gl_FragColor = vec4(c, 1.); }` })); cielo.renderOrder = -1; scene.add(cielo);

  /* ---------- cámara por niveles: [x, y, z, miraX, miraY, miraZ, distancia del dron] ---------- */
  const K = [
    [-14, 92, 58, 130, 44, -26, 100], [206, 88, 66, 336, 22, -14, 96], [432, 46, 52, 560, 24, -14, 86], [640, 62, 64, 775, 14, -8, 92],
    [838, 44, 58, 965, 8, -20, 78], [985, 60, 58, 1122, 22, -22, 52], [1034, 92, 62, 1124, 20, -26, 70]];
  const curva = k => { const i = Math.min(K.length - 2, Math.floor(k)), t = k - i, s = t * t * (3 - 2 * t); return K[i].map((v, n) => mix(v, K[i + 1][n], s)); };
  const vista = new Vector3(); let meta = 0, act = 0, mx = 0, my = 0, sx = 0, sy = 0, dia = op.dia ? 1 : 0, diaM = dia, vivo = true, ult = 0, t0 = performance.now(), lento = 0, scanV = 0;
  const ZN = new Color(0x0d1830), ZD = new Color(0x7fa9cb), HN = new Color(0x46597c), HD = new Color(0xdde5ea);
  function tamano() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 68 : 50; cam.updateProjectionMatrix(); }
  function cuadro(now) {
    const T = quieto ? 4 : (now - t0) / 1000; U.uT.value = T;
    act += (meta - act) * (quieto ? 1 : .075); dia += (diaM - dia) * (quieto ? 1 : .06); sx += (mx - sx) * .05; sy += (my - sy) * .05;
    U.uDia.value = dia; U.uZen.value.lerpColors(ZN, ZD, dia); U.uHor.value.lerpColors(HN, HD, dia); scene.fog.color.lerpColors(HN, HD, dia); hemi.intensity = mix(2.2, 3.2, dia); scene.environmentIntensity = mix(.5, .85, dia); dir.color.set(0xffb27a).lerp(cc.set(0xfff4e2), dia);
    const c = curva(act); cam.position.set(c[0] + sy * 3, c[1] - sy * 5, c[2] + sx * 12); cam.lookAt(c[3], c[4], c[5] - sx * 8); cielo.position.copy(cam.position); cielo.updateMatrixWorld();
    const fr = act - Math.floor(act), cerca01 = act >= K.length - 1 ? 0 : Math.pow(Math.sin(Math.PI * fr), 1.4);
    let sc = c[0] + mix(c[6] + 26, movil ? 74 : 60, cerca01) + Math.sin(T * .34) * mix(24, 5, cerca01); if (scanV === 0) scanV = sc; scanV += (sc - scanV) * .2; U.uScan.value = scanV;
    const dzv = Math.sin(T * .62) * 15 - 6, base = Math.max(2, altura(scanV, dzv));
    // en las transiciones el dron se acerca y cruza el centro del cuadro
    vista.set(c[3] - c[0], c[4] - c[1], c[5] - c[2]); const av = (scanV - cam.position.x) / Math.max(20, vista.x), yv = cam.position.y + vista.y * av - 1, zv = cam.position.z + vista.z * av;
    const zd = mix(dzv, zv + Math.sin(T * .5) * 5, cerca01), yd = mix(Math.max(base + 21, c[1] - 24), Math.max(base + 12, yv), cerca01) + Math.sin(T * 1.7) * .5;
    dron.position.set(scanV, yd, zd); dron.rotation.set(Math.cos(T * .62) * -.13, mix(0, Math.PI + .75 + Math.sin(T * .4) * .25, smooth(.1, .5, cerca01)), -.05 - Math.cos(T * .34) * .05); dron.scale.setScalar(mix(19, 21, cerca01)); helices.forEach((h, i) => h.rotation.y = T * 41 * (i % 2 ? 1 : -1));
    if (anteojo) { estacion.rotation.y = -.55 + Math.sin(T * .22) * .5; anteojo.rotation.z = Math.sin(T * .31) * .22; } if (escaner) { escaner.rotation.y = T * .28; espejo.rotation.z = T * 14; espejo.rotation.y = T * .28; espejo.rotation.order = 'YXZ'; }
    const an = 88; ap.set([scanV, dron.position.y - 3.4, zd]); for (let i = 0; i <= nA; i++) { const z = zd + (i / nA - .5) * an; ap.set([scanV, Math.max(.4, altura(scanV, z)), z], (i + 1) * 3); } ab.attributes.position.needsUpdate = true;
    { const a = -T * .16, r = 63; const x = PIT.x + Math.cos(a) * r, z = PIT.z + Math.sin(a) * r / 1.08; cam3.position.set(x, altura(x, z) - .1, z); cam3.rotation.y = -a + Math.PI / 2 + Math.PI; }
    const lp = ls.attributes.position.array; sats.forEach((s, i) => { const a = T * .05 + i * 1.57; s.position.set(c[3] + 60 + Math.cos(a) * 95, 128 + Math.sin(a * 2) * 9, c[5] + Math.sin(a) * 95); s.rotation.set(.4, a, .2); lp.set([s.position.x, s.position.y, s.position.z, dron.position.x, dron.position.y + 1, dron.position.z], i * 6); }); ls.attributes.position.needsUpdate = true;
    renderer.render(scene, cam);
    if (op.alClasificar) { const i = Math.min(tabla.length - 1, Math.max(0, Math.floor(scanV / paso))); op.alClasificar(tabla[i], nP); }
  }
  function bucle(now) { if (!vivo) return; requestAnimationFrame(bucle); const mov = Math.abs(meta - act) > .002, dt = now - ult; if (dt < (mov ? 15 : 32)) return; ult = now; const a = performance.now(); cuadro(now);
    // baja la resolución si el equipo no alcanza
    if (dt > 60 && dt < 400) { if (++lento > 30 && dpr > .85) { dpr = Math.max(.85, dpr * .85); lento = 0; U.uPx.value = dpr; renderer.setPixelRatio(dpr); tamano(); } } else lento = Math.max(0, lento - 1); }
  tamano(); cuadro(t0);
  addEventListener('resize', () => { tamano(); if (quieto) cuadro(t0); });
  if (!quieto) { addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true }); requestAnimationFrame(bucle); }
  api = { listo: pendientes === 0, nivel(k) { meta = Math.max(0, Math.min(K.length - 1, k)); if (quieto) cuadro(t0); }, dia(v) { diaM = v ? 1 : 0; if (quieto) cuadro(t0); }, clase(c) { U.uSel.value = c; if (quieto) cuadro(t0); },
    pausa(p) { if (quieto) return; if (p) vivo = false; else if (!vivo) { vivo = true; requestAnimationFrame(bucle); } },
    prueba(k, t, d) { vivo = false; meta = act = k; dia = diaM = d ? 1 : 0; scanV = 0; cuadro(t0 + t * 1000); return renderer.info.render.triangles; } };
  document.addEventListener('visibilitychange', () => api.pausa(document.hidden));
  return api;
}
window.EscenaGeoIAN = { crear };
