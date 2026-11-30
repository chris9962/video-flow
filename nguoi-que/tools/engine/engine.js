// Engine dựng video người que: đọc video.json + timing.json, dựng cảnh three.js, render từng frame theo số thứ tự.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Character, CW, CH, GROUND } from './character.js';
import { buildProp, anim, rng, FONT } from './props.js';

const Q = new URLSearchParams(location.search);
const PROJ = Q.get('proj') || '/proj/';
const SCALE = parseFloat(Q.get('scale') || '1');
const SS = 2;            // độ phân giải canvas nhân vật
const PX = 0.00205;      // mét trên mỗi pixel nhân vật (người cao ~1,75 m)

const J = async u => { const r = await fetch(u); if (!r.ok) throw new Error('Không tải được ' + u); return r.json(); };
const deg = THREE.MathUtils.degToRad;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const EASE = {
  linear: t => t,
  inout: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  // vào nhanh, dừng chậm (đo từ mẫu: tăng tốc 10-12 frame, giữ đỉnh 3-4 frame, hãm 12-15 frame)
  settle: t => { const a = 0.22; if (t < a) { const u = t / a; return 0.5 * a * u * u * 1.35; } const u = (t - a) / (1 - a); return 0.5 * a * 1.35 + (1 - 0.5 * a * 1.35) * (1 - Math.pow(1 - u, 3)); },
  out: t => 1 - Math.pow(1 - t, 3),
  in: t => t * t * t,
};

// ---------------- thời gian ----------------
// "L3" đầu câu 3 · "L3.end" cuối câu 3 · "L3:khiếu" lúc bắt đầu chữ "khiếu" trong câu 3 · "L3:khiếu.end" · "+0.4"/"-0.2" cộng trừ · số giây
function makeTime(timing) {
  const norm = s => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return function T(x) {
    if (x === undefined || x === null) return 0;
    if (typeof x === 'number') return x;
    const m = String(x).trim().match(/^(L(\d+)(?::([^.+\-]+?)(\d*))?(\.end)?)?\s*([+\-]\s*[\d.]+)?$/u);
    if (!m) throw new Error('Mốc thời gian sai: ' + x);
    let t = 0;
    if (m[1]) {
      const L = timing.lines[+m[2]]; if (!L) throw new Error('Không có câu L' + m[2]);
      if (m[3]) {
        const key = norm(m[3]), nth = m[4] ? +m[4] : 1; let cnt = 0, w = null;
        for (const ww of L.words) if (norm(ww.w).startsWith(key) && ++cnt === nth) { w = ww; break; }
        if (!w) { console.warn('Không thấy chữ "' + m[3] + '" trong L' + m[2]); t = m[5] ? L.end : L.start; }
        else t = m[5] ? w.end : w.start;
      } else t = m[5] ? L.end : L.start;
    }
    if (m[6]) t += parseFloat(m[6].replace(/\s/g, ''));
    return t;
  };
}

// ---------------- nhân vật trong cảnh ----------------
class Actor {
  constructor(id, def, scene, seed) {
    this.id = id; this.def = def;
    this.ch = new Character(def, seed);
    this.cv = document.createElement('canvas'); this.cv.width = CW * SS; this.cv.height = CH * SS;
    this.ctx = this.cv.getContext('2d'); this.ctx.scale(SS, SS);
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const s = def.scale || 1, w = CW * PX * s, h = CH * PX * s;
    const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2 - (CH - GROUND) * PX * s, 0);
    // nhân vật không bị tone-map để giữ nét mực đậm; màu được nhuộm theo ánh sáng cảnh (world.charTint, sự kiện tint)
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false, fog: false, color: new THREE.Color('#ffffff') });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.5 });
    // bóng tròn dưới chân để nhân vật dính sàn
    const bc = document.createElement('canvas'); bc.width = bc.height = 128; const g = bc.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(0.9 * s * (this.ch.B.bw / 170 * 0.6 + 0.5), 0.45 * s), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2;
    this.root = new THREE.Group(); this.root.add(this.mesh); this.root.add(this.blob); scene.add(this.root);
    this.hash = ''; this.r = rng(seed * 7919);
    // lịch chớp mắt ngẫu nhiên có seed: mỗi 2-5 giây chớp 3-4 frame
    this.blinks = []; let t = 0.5 + this.r() * 2; while (t < 600) { this.blinks.push(t); t += 2 + this.r() * 3; }
    this.headY = (GROUND - (GROUND - this.ch.B.leg - this.ch.B.bh - this.ch.B.D * 0.36)) * PX * s; // chiều cao tâm đầu (m)
  }
}

// ---------------- engine ----------------
class Engine {
  async init() {
    this.proj = await J(PROJ + 'video.json');
    this.timing = await J(PROJ + 'timing.json').catch(() => ({ lines: [], duration: this.proj.duration || 10, env: [] }));
    await document.fonts.load(`900 60px ${FONT}`);
    const P = this.proj, fps = this.fps = P.fps || 30;
    this.W = Math.round((P.width || 1080) * SCALE / 2) * 2; this.H = Math.round((P.height || 1920) * SCALE / 2) * 2;
    this.T = makeTime(this.timing);
    this.duration = P.duration ? this.T(P.duration) : (this.timing.duration || 10) + (P.tail ?? 0.6);
    this.frames = Math.ceil(this.duration * fps);

    // renderer
    this.gl = document.createElement('canvas'); this.gl.width = this.W; this.gl.height = this.H;
    const R = this.renderer = new THREE.WebGLRenderer({ canvas: this.gl, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    R.setPixelRatio(1); R.setSize(this.W, this.H, false);
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = P.world?.exposure ?? 1.0;
    R.outputColorSpace = THREE.SRGBColorSpace;

    const S = this.scene = new THREE.Scene();
    const w = P.world || {};
    S.background = new THREE.Color(w.sky || '#9fc6e6');
    if (w.fog !== false) S.fog = new THREE.Fog(new THREE.Color(w.fogColor || w.sky || '#9fc6e6'), w.fogNear ?? 18, w.fogFar ?? 60);
    this.hemi = new THREE.HemisphereLight(new THREE.Color(w.hemiSky || '#bcd4ff'), new THREE.Color(w.hemiGround || '#8a6a4a'), w.hemi ?? 1.1); S.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(new THREE.Color(w.sunColor || '#ffe3c0'), w.sun ?? 2.2);
    const sd = w.sunDir || [-4, 9, 6]; sun.position.set(...sd); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; sun.shadow.radius = 6;
    const sc = sun.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 0.5; sc.far = 60;
    S.add(sun); S.add(sun.target);
    this.sunOffset = new THREE.Vector3(...sd);

    // đạo cụ
    this.props = {};
    const ctx = { build: p => this.addProp(p, null) };
    this.buildCtx = ctx;
    for (const p of P.props || []) this.addProp(p, S);

    // nhân vật
    this.actors = {};
    let seed = 1;
    for (const [id, def] of Object.entries(P.characters || {})) {
      const a = new Actor(id, def, S, seed++);
      const [x, z] = def.pos || [0, 0]; a.base = { x, z, y: def.y || 0 };
      this.actors[id] = a;
    }

    // camera
    this.cam = new THREE.PerspectiveCamera(P.camera?.[0]?.fov || 38, this.W / this.H, 0.05, 400);
    this.prepEvents(); this.prepCamera(); this.prepSubs();

    // hậu kỳ
    const C = this.composer = new EffectComposer(R);
    C.setPixelRatio(1); C.setSize(this.W, this.H);
    C.addPass(new RenderPass(S, this.cam));
    if ((w.bloom ?? 0.3) > 0) C.addPass(new UnrealBloomPass(new THREE.Vector2(this.W / 4, this.H / 4), w.bloom ?? 0.3, 0.5, w.bloomThreshold ?? 0.93));
    C.addPass(new OutputPass());
    this.vig = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, amount: { value: w.vignette ?? 0.38 }, grain: { value: w.grain ?? 0.025 }, seed: { value: 0 }, flash: { value: 0 }, fade: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float amount, grain, seed, flash, fade; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))+seed)*43758.5453); }
        void main(){ vec4 c=texture2D(tDiffuse,vUv); vec2 d=vUv-0.5; d.x*=0.75; float v=smoothstep(0.85,0.2,length(d)*1.25);
          c.rgb*=mix(1.0-amount,1.0,v); c.rgb+= (h(vUv*1000.0)-0.5)*grain; c.rgb=mix(c.rgb,vec3(1.0),flash); c.rgb=mix(c.rgb,vec3(0.0),fade); gl_FragColor=c; }`,
    });
    C.addPass(this.vig);

    // canvas ghép cuối (3D + phụ đề)
    this.out = document.createElement('canvas'); this.out.width = this.W; this.out.height = this.H;
    this.octx = this.out.getContext('2d');
    if (Q.get('show') !== '0') { this.out.style.cssText = 'height:100vh'; document.body.appendChild(this.out); }
    return { fps, frames: this.frames, W: this.W, H: this.H, duration: this.duration };
  }

  addProp(p, parent) {
    const o = buildProp(p, this.buildCtx);
    if (p.id) this.props[p.id] = o;
    if (parent) parent.add(o);
    o.userData.basePos = o.position.clone(); o.userData.baseScale = o.scale.clone();
    return o;
  }

  // ---------- sự kiện ----------
  prepEvents() {
    const T = this.T;
    this.events = (this.proj.events || []).map((e, i) => ({ ...e, t: T(e.at), t2: e.until !== undefined ? T(e.until) : undefined, i })).sort((a, b) => a.t - b.t || a.i - b.i);
    for (const a of Object.values(this.actors)) {
      a.ev = this.events.filter(e => e.who === a.id);
      // tính trước quỹ đạo đi bộ
      let x = a.base.x, z = a.base.z, y = a.base.y; a.moves = [];
      for (const e of a.ev) {
        if (e.do === 'walk' || e.do === 'move' || e.do === 'place' || e.do === 'run') {
          const to = e.to || [x, z]; const dur = e.do === 'place' ? 0 : (e.dur ?? Math.max(0.4, Math.hypot(to[0] - x, to[1] - z) / (e.do === 'run' ? 3.2 : 1.3)));
          a.moves.push({ t0: e.t, t1: e.t + dur, from: [x, z, y], to: [to[0], to[1], e.y ?? y], walk: e.do === 'walk' || e.do === 'run', run: e.do === 'run' });
          x = to[0]; z = to[1]; y = e.y ?? y;
        }
      }
    }
    // tiếng động: từ sự kiện + tự thêm
    this.cueList = [];
    for (const e of this.events) {
      if (e.do === 'sfx') this.cueList.push({ t: e.t, sfx: e.v, vol: e.vol ?? 0 });
      if (e.sfx && e.do !== 'sfx') this.cueList.push({ t: e.t, sfx: e.sfx, vol: e.vol ?? 0 });
    }
  }

  stateAt(a, t) {
    const st = { expr: a.def.expr || 'neutral', armL: 'down', armR: 'down', mouth: 0, blink: 0, t, lookX: a.def.lookX || 0 };
    let facing = a.def.facing || 'cam', visible = !a.def.hidden, jump = 0, shake = 0, poseT = -9, prevL = 'down', prevR = 'down', talk = null, emote = null, hold = a.def.hold || null, sit = !!a.def.sit;
    for (const e of a.ev) {
      if (e.t > t) break;
      switch (e.do) {
        case 'expr': st.expr = e.v; if (e.dur && t > e.t + e.dur) st.expr = e.after || a.def.expr || 'neutral'; break;
        case 'pose': {
          const [l, r] = typeof e.v === 'string' ? (e.side === 'left' ? [e.v, null] : e.side === 'both' ? [e.v, e.v] : [null, e.v]) : [e.v.l, e.v.r];
          prevL = st.armL; prevR = st.armR; if (l) st.armL = l; if (r) st.armR = r; poseT = e.t;
          if (e.dur && t > e.t + e.dur) { prevL = st.armL; prevR = st.armR; st.armL = 'down'; st.armR = 'down'; poseT = e.t + e.dur; }
          break; }
        case 'talk': talk = [e.t, e.t2 ?? e.t + (e.dur || 1)]; break;
        case 'look': st.lookX = e.v === 'cam' ? 0 : e.v; break;
        case 'face': facing = e.v; break;
        case 'show': visible = true; break;
        case 'hide': visible = false; break;
        case 'hold': hold = e.v || null; break;
        case 'sit': sit = e.v !== false; break;
        case 'emote': if (t < e.t + (e.dur ?? 1.4)) emote = e.v; break;
        case 'jump': { const d = e.dur ?? 0.5, u = (t - e.t) / d; if (u < 1) jump = Math.sin(u * Math.PI) * (e.h ?? 0.35); break; }
        case 'shake': if (t < e.t + (e.dur ?? 0.6)) shake = e.amp ?? 0.03; break;
      }
    }
    // chuyển tư thế tay mất 0,18 giây
    st.prevL = prevL; st.prevR = prevR; st.blendT = EASE.out(clamp((t - poseT) / 0.18, 0, 1));
    // nói: miệng theo âm lượng giọng đọc
    if (talk && t >= talk[0] && t <= talk[1]) {
      const env = this.timing.env || [], fi = Math.floor(t * (this.timing.envFps || 30));
      const v = env.length ? (env[fi] || 0) : (0.5 + 0.5 * Math.sin(t * 22)) * 0.8;
      st.mouth = clamp(v * 1.25, 0, 1);
    }
    // chớp mắt
    for (const b of a.blinks) { if (b > t) break; if (t - b < 0.11) st.blink = 1; }
    st.hold = hold; st.emote = emote; st.sit = sit;
    // vị trí
    let x = a.base.x, z = a.base.z, y = a.base.y, walk = 0, dir = 0;
    for (const m of a.moves) {
      if (t < m.t0) break;
      const u = m.t1 > m.t0 ? clamp((t - m.t0) / (m.t1 - m.t0), 0, 1) : 1;
      const k = m.walk ? EASE.inout(u) * 0.15 + u * 0.85 : EASE.inout(u);
      x = lerp(m.from[0], m.to[0], k); z = lerp(m.from[1], m.to[1], k); y = lerp(m.from[2], m.to[2], k);
      if (m.walk && u > 0 && u < 1) { const dist = Math.hypot(m.to[0] - m.from[0], m.to[1] - m.from[1]); walk = (u * dist / (m.run ? 0.55 : 0.38)) % 2 + 0.001; dir = Math.sign(m.to[0] - m.from[0]); }
    }
    st.walk = walk;
    if (shake) { x += Math.sin(t * 90) * shake; }
    return { st, x, y: y + jump, z, facing, visible, dir };
  }

  // ---------- camera ----------
  // key: {at, dur, pos, look, fov, ease, cut, frame:{who, size, yaw, pitch, dist, dy}, drift:[dx,dy,dz] m/giây, shake}
  framePose(f, t) {
    const who = [].concat(f.who || Object.keys(this.actors)[0]);
    let cx = 0, cz = 0, hy = 0, minX = 1e9, maxX = -1e9;
    for (const id of who) { const a = this.actors[id]; if (!a) { console.warn('frame: không có nhân vật ' + id); continue; } const s = this.stateAt(a, t); cx += s.x; cz += s.z; hy += a.headY + s.y; minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x); }
    cx /= who.length; cz /= who.length; hy /= who.length;
    const size = f.size || 'medium';
    const visH = { xclose: 0.8, close: 1.2, medium: 1.85, full: 2.6, wide: 4.2, xwide: 7 }[size] ?? 1.85;
    const spread = maxX - minX;
    const vh = who.length > 1 ? Math.max(visH, (spread + 0.9) * this.H / this.W) : visH;
    // điểm nhìn: đầu nằm ở khoảng 30-40% chiều cao khung tính từ trên
    const lookY = size === 'xclose' ? hy - 0.12 : size === 'close' ? hy - 0.26 : size === 'medium' ? hy - 0.5 : Math.max(hy - 0.75, vh * 0.42);
    const fov = f.fov || 38, dist = f.dist ?? (vh / 2) / Math.tan(deg(fov) / 2);
    const yaw = deg(f.yaw || 0), pitch = deg(f.pitch ?? 4);
    const look = [cx + (f.dx || 0), lookY + (f.dy || 0), cz];
    const pos = [look[0] + Math.sin(yaw) * Math.cos(pitch) * dist, look[1] + Math.sin(pitch) * dist, look[2] + Math.cos(yaw) * Math.cos(pitch) * dist];
    return { pos, look, fov };
  }
  prepCamera() {
    const T = this.T;
    this.keys = (this.proj.camera || [{ at: 0, frame: {} }]).map(k => ({ ...k, t: T(k.at ?? 0) })).sort((a, b) => a.t - b.t);
    this.keyStart = [];
    for (let i = 0; i < this.keys.length; i++) {
      if (i === 0 || this.keys[i].cut) this.keyStart[i] = null; else this.keyStart[i] = this.evalKey(i - 1, this.keys[i].t);
    }
    // tự thêm tiếng whoosh nhẹ cho cú máy nhanh
    if (this.proj.autoSfx !== false) for (const k of this.keys) if (!k.cut && k.t > 0.2 && (k.dur ?? 1.2) <= 0.9) this.cueList.push({ t: k.t, sfx: 'whoosh', vol: -10, auto: true });
  }
  target(k, t) {
    if (k.frame) { const f = this.framePose(k.frame, Math.max(t, k.t)); if (k.pos) f.pos = k.pos; if (k.look) f.look = k.look; if (k.fov) f.fov = k.fov; return f; }
    return { pos: k.pos || [0, 1.6, 6], look: k.look || [0, 1.2, 0], fov: k.fov || 38 };
  }
  evalKey(i, t) {
    const k = this.keys[i], tg = this.target(k, t), st = this.keyStart[i];
    const dur = k.dur ?? 1.2, u = clamp((t - k.t) / dur, 0, 1), e = (EASE[k.ease || 'settle'] || EASE.settle)(u);
    let pos = tg.pos, look = tg.look, fov = tg.fov;
    if (st) {
      if (k.arc) { // đi vòng quanh điểm nhìn
        const a0 = Math.atan2(st.pos[0] - st.look[0], st.pos[2] - st.look[2]), a1 = Math.atan2(pos[0] - look[0], pos[2] - look[2]);
        let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        const r0 = Math.hypot(st.pos[0] - st.look[0], st.pos[2] - st.look[2]), r1 = Math.hypot(pos[0] - look[0], pos[2] - look[2]);
        const L = st.look.map((v, j) => lerp(v, look[j], e)), a = a0 + da * e, r = lerp(r0, r1, e);
        pos = [L[0] + Math.sin(a) * r, lerp(st.pos[1], pos[1], e), L[2] + Math.cos(a) * r]; look = L;
      } else { pos = st.pos.map((v, j) => lerp(v, pos[j], e)); look = st.look.map((v, j) => lerp(v, look[j], e)); }
      fov = lerp(st.fov, fov, e);
    }
    // camera không bao giờ đứng yên: trôi chậm sau khi tới đích
    const drift = k.drift ?? this.proj.drift ?? 'push';
    const since = Math.max(0, t - k.t - dur * 0.6);
    if (drift === 'push') { const d = look.map((v, j) => v - pos[j]); const L = Math.hypot(...d) || 1; pos = pos.map((v, j) => v + d[j] / L * since * 0.045); }
    else if (Array.isArray(drift)) pos = pos.map((v, j) => v + drift[j] * since);
    return { pos, look, fov };
  }
  cameraAt(t) {
    let i = 0; while (i + 1 < this.keys.length && this.keys[i + 1].t <= t) i++;
    const c = this.evalKey(i, t);
    // rung máy
    let sh = 0; for (const e of this.events) { if (e.t > t) break; if (e.do === 'camshake' && t < e.t + (e.dur ?? 0.4)) sh = (e.amp ?? 0.05) * (1 - (t - e.t) / (e.dur ?? 0.4)); }
    // rung tay nhẹ liên tục
    const hand = this.proj.handheld ?? 0.006;
    const n = (f, p) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 2.3 + p * 1.7) * 0.4;
    c.pos = [c.pos[0] + n(1.1, 1) * hand + n(37, 2) * sh, c.pos[1] + n(0.9, 3) * hand + n(41, 5) * sh, c.pos[2] + n(0.7, 4) * hand];
    return c;
  }

  // ---------- phụ đề ----------
  prepSubs() {
    this.subs = [];
    if (this.proj.subs === false) return;
    const maxW = this.proj.subWords || 2, maxC = this.proj.subChars || 13;
    const words = this.timing.lines.flatMap(l => l.words.map(w => ({ ...w })));
    let cur = null;
    for (let i = 0; i < words.length; i++) {
      const w = words[i], text = w.w;
      const punct = /[.,!?…:;]$/.test(text);
      if (!cur) cur = { words: [], t0: w.start };
      cur.words.push(text.replace(/[.,;:]+$/u, ''));
      cur.t1 = w.end;
      const next = words[i + 1];
      const full = cur.words.length >= maxW || (next && (cur.words.join(' ').length + next.w.length + 1 > maxC));
      if (punct || full || !next || (next.start - w.end > 0.35)) { this.subs.push(cur); cur = null; }
    }
    for (let i = 0; i < this.subs.length; i++) { const s = this.subs[i], n = this.subs[i + 1]; s.t2 = n ? Math.min(n.t0, s.t1 + 0.5) : s.t1 + 0.4; }
  }
  drawSubs(t) {
    const s = this.subs.find(x => t >= x.t0 && t < x.t2); if (!s) return;
    const g = this.octx, W = this.W, H = this.H, txt = s.words.join(' ');
    const k = clamp((t - s.t0) / 0.09, 0, 1), sc = 0.82 + 0.18 * EASE.out(k) + (k < 1 ? 0 : 0);
    const fs = W * (this.proj.subSize || 0.068);
    g.save(); g.translate(W / 2, H * (this.proj.subY || 0.6)); g.scale(sc, sc);
    g.font = `800 ${fs}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = fs * 0.22; g.strokeStyle = '#141218'; g.strokeText(txt, 0, 0);
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = fs * 0.15; g.shadowOffsetY = fs * 0.06;
    g.fillStyle = '#ffffff'; g.fillText(txt, 0, 0); g.restore();
  }

  tintAt(t, a) {
    let c = this.proj.world?.charTint || '#ececec', from = null, t0 = 0, dur = 0;
    for (const e of this.events) { if (e.t > t) break; if (e.do === 'tint' && (!e.who || e.who === a.id)) { from = c; c = e.v; t0 = e.t; dur = e.dur ?? 0.4; } }
    if (a.def.tint) c = a.def.tint;
    const out = new THREE.Color(c);
    if (from && t < t0 + dur) out.lerpColors(new THREE.Color(from), new THREE.Color(c), (t - t0) / dur);
    return out;
  }

  // ---------- 1 frame ----------
  frame(i) {
    const t = i / this.fps;
    const c = this.cameraAt(t);
    this.cam.position.set(...c.pos); this.cam.lookAt(...c.look); this.cam.fov = c.fov; this.cam.updateProjectionMatrix();
    // bóng nắng đi theo camera
    const lk = new THREE.Vector3(...c.look); this.sun.target.position.copy(lk); this.sun.position.copy(lk).add(this.sunOffset);

    for (const a of Object.values(this.actors)) {
      const s = this.stateAt(a, t);
      a.root.visible = s.visible; if (!s.visible) continue;
      a.mat.color.copy(this.tintAt(t, a));
      a.root.position.set(s.x, s.y, s.z);
      // tấm phẳng luôn quay về camera (xoay quanh trục đứng)
      a.mesh.rotation.y = Math.atan2(this.cam.position.x - s.x, this.cam.position.z - s.z);
      const flip = s.facing === 'left' ? -1 : s.facing === 'right' ? 1 : (s.dir < 0 ? -1 : 1);
      // thở: co giãn rất nhẹ
      const br = 1 + Math.sin(t * 2.1 + a.r() * 0 + a.id.length) * 0.008;
      a.mesh.scale.set(flip, br, 1);
      a.blob.position.y = 0.012 - s.y;
      const st = s.st; st.lookX = (st.lookX || 0);
      const key = JSON.stringify([st.expr, st.armL, st.armR, st.prevL, st.prevR, Math.round(st.blendT * 20), Math.round(st.mouth * 12), st.blink, Math.round(st.walk * 12), st.lookX, st.hold, st.emote, st.sit, st.emote ? Math.round(t * 15) : 0, st.armR === 'wave' || st.armL === 'wave' ? Math.round(t * 30) : 0]);
      if (key !== a.hash) { a.ch.draw(a.ctx, st); a.tex.needsUpdate = true; a.hash = key; }
    }

    // sự kiện đạo cụ
    const texts = {}, opens = {};
    for (const e of this.events) {
      if (e.who || e.t > t || !this.props[e.id]) continue;
      if (e.do === 'text') texts[e.id] = e.v;
      if (e.do === 'open' || e.do === 'close') { const u = clamp((t - e.t) / (e.dur ?? 0.8), 0, 1); opens[e.id] = e.do === 'open' ? EASE.inout(u) : 1 - EASE.inout(u); }
    }
    for (const [id, o] of Object.entries(this.props)) {
      if (o.userData.setText) { const v = texts[id] ?? o.userData.def.text ?? o.userData.def.floor; if (v !== undefined && o.userData.curText !== v) { if (o.userData.curText !== undefined || texts[id] !== undefined) o.userData.setText(v); o.userData.curText = v; } }
      if (o.userData.setOpen) o.userData.setOpen(opens[id] ?? (o.userData.def.open ? 1 : 0));
    }
    for (const e of this.events) {
      if (e.who) continue; const o = this.props[e.id]; if (!o) continue;
      if (e.t > t) continue;
      const u = clamp((t - e.t) / (e.dur || 0.001), 0, 1);
      if (e.do === 'show') o.visible = true;
      else if (e.do === 'hide') o.visible = false;
      else if (e.do === 'pop') { o.visible = true; const k = u < 1 ? EASE.out(u) * (1 + 0.25 * Math.sin(u * Math.PI)) : 1; o.scale.copy(o.userData.baseScale).multiplyScalar(Math.max(0.001, k)); }
      else if (e.do === 'move') { const to = new THREE.Vector3(...e.to); if (!e._from) e._from = o.userData.basePos.clone(); o.position.lerpVectors(e._from, to, (EASE[e.ease || 'inout'])(u)); }
      else if (e.do === 'rotate') { o.rotation.y = deg(lerp(e.from ?? 0, e.v, EASE.inout(u))); }
      else if (e.do === 'light') { const L = o.userData.light; if (L) { const from = e.from ?? o.userData.base.i; L.intensity = lerp(from, e.v, u); o.userData.dim = e.v / (o.userData.base.i || 1); if (o.userData.glowMat) o.userData.glowMat.emissiveIntensity = (o.userData.base.g || 1) * (L.intensity / (o.userData.base.i || 1)); } o.userData.on = e.v > 0 ? 1 : 0; }
    }
    // hiệu ứng toàn khung
    let flash = 0, fade = 0;
    for (const e of this.events) { if (e.t > t) break; if (e.do === 'flash') { const d = e.dur ?? 0.25; if (t < e.t + d) flash = (1 - (t - e.t) / d) * (e.v ?? 0.8); } if (e.do === 'fade') { const d = e.dur ?? 0.5; fade = e.v === 'in' ? 1 - clamp((t - e.t) / d, 0, 1) : clamp((t - e.t) / d, 0, 1); } }
    for (const a of anim) a.fn(t);
    if (!this.bills) { this.bills = []; this.scene.traverse(o => { if (o.userData?.billboard) this.bills.push(o.userData.billboard); }); }
    for (const b of this.bills) { b.quaternion.copy(this.cam.quaternion); if (b.parent) { const q = new THREE.Quaternion(); b.parent.getWorldQuaternion(q); b.quaternion.premultiply(q.invert()); } }

    this.vig.uniforms.seed.value = i * 0.137; this.vig.uniforms.flash.value = flash; this.vig.uniforms.fade.value = fade;
    this.composer.render();
    this.octx.drawImage(this.gl, 0, 0);
    this.drawSubs(t);
  }
  grab(i, q = 0.9) { this.frame(i); return this.out.toDataURL('image/jpeg', q); }
  cues() { return this.cueList.sort((a, b) => a.t - b.t); }
}

const E = new Engine();
window.NQ = { engine: E, ready: E.init().catch(e => { console.error('INIT ' + e.stack); throw e; }) };
window.NQ.frame = i => E.frame(i);
window.NQ.grab = (i, q) => E.grab(i, q);
window.NQ.grabMany = (i, n, q) => { const r = []; for (let k = 0; k < n && i + k < E.frames; k++) r.push(E.grab(i + k, q)); return r; };
window.NQ.cues = () => E.cues();
