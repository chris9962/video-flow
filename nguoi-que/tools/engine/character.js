// Vẽ nhân vật người que lên canvas 2D. Canvas này làm texture cho tấm phẳng trong cảnh 3D.
// Toạ độ nội bộ: khung 512 x 1024, chân chạm đất ở y = GROUND. Canvas thật lớn gấp SS lần.

export const CW = 640, CH = 1024, GROUND = 1000;
export const INK = '#1c1a21';

const BUILDS = {
  normal: { D: 290, bw: 170, bh: 250, leg: 290, n: 2.6 },
  thin:   { D: 280, bw: 118, bh: 262, leg: 312, n: 2.8 },
  fat:    { D: 300, bw: 268, bh: 262, leg: 245, n: 2.2 },
  tall:   { D: 280, bw: 150, bh: 292, leg: 345, n: 2.7 },
  short:  { D: 275, bw: 165, bh: 205, leg: 215, n: 2.4 },
  kid:    { D: 265, bw: 135, bh: 175, leg: 185, n: 2.5 },
};

// ---------- màu ----------
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgb2hex([r, g, b]) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
export function shade(h, k) { // k<0 tối hơn (ngả tím), k>0 sáng hơn
  const [r, g, b] = hex2rgb(h);
  if (k < 0) { const t = -k; return rgb2hex([r * (1 - t) + 40 * t, g * (1 - t) + 20 * t, b * (1 - t) + 60 * t]); }
  return rgb2hex([r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k]);
}
function rgba(h, a) { const [r, g, b] = hex2rgb(h); return `rgba(${r},${g},${b},${a})`; }

// ---------- hình học ----------
function superEgg(cx, top, bot, w, n, flare = 0, shoulder = 0.78) {
  // thân hạt đậu: vai hẹp hơn, phình ở 60% chiều cao, đáy tròn
  const pts = [], hh = (bot - top) / 2, cy = (top + bot) / 2, N = 64;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    let x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * (w / 2);
    const y = Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * hh;
    const v = (y + hh) / (2 * hh); // 0 trên, 1 dưới
    x *= shoulder + (1 - shoulder) * Math.min(1, v * 1.6) + flare * Math.max(0, v - 0.5);
    pts.push([cx + x, cy + y]);
  }
  return pts;
}
function polyPath(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }
function circlePath(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }

// Tô một hình có viền mực dày hơn ở phía dưới-phải, bóng mềm ở phía khuất, viền sáng mảnh phía đèn.
function inkShape(ctx, pathFn, fill, lw, opt = {}) {
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // lớp viền dày lệch xuống dưới-phải
  ctx.translate(lw * 0.28, lw * 0.42); pathFn(); ctx.lineWidth = lw * 1.25; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = INK; ctx.fill();
  ctx.translate(-lw * 0.28, -lw * 0.42);
  pathFn(); ctx.lineWidth = lw; ctx.stroke();
  ctx.fillStyle = fill; ctx.fill();
  // bóng và viền sáng (cắt trong hình)
  ctx.save(); pathFn(); ctx.clip();
  if (opt.pattern) opt.pattern();
  if (opt.shadeBox) {
    const [x0, y0, x1, y1] = opt.shadeBox;
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, 'rgba(0,0,0,0)');
    g.addColorStop(1, rgba(shade(fill, -0.55), opt.shadeA ?? 0.55));
    ctx.fillStyle = g; ctx.fillRect(x0 - 400, y0 - 400, 1400, 1400);
  }
  if (opt.rim !== false) {
    ctx.translate(lw * 0.55, lw * 0.55); pathFn();
    ctx.lineWidth = lw * 0.55; ctx.strokeStyle = rgba(shade(fill, 0.55), 0.75); ctx.stroke();
  }
  ctx.restore();
  // lặp lại nét viền chính để mép sạch
  pathFn(); ctx.lineWidth = lw * 0.9; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

// nét bút thuôn hai đầu (lông mày, mí mắt)
function taper(ctx, pts, w) {
  // pts: polyline; vẽ dải có độ dày w ở giữa, 0 ở hai đầu
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    let dx = q[0] - o[0], dy = q[1] - o[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const t = i / (n - 1), k = Math.sin(Math.PI * t) * 0.85 + 0.15;
    L.push([p[0] - dy * w * k / 2, p[1] + dx * w * k / 2]); R.push([p[0] + dy * w * k / 2, p[1] - dx * w * k / 2]);
  }
  ctx.beginPath(); L.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); R.reverse().forEach(p => ctx.lineTo(...p)); ctx.closePath();
  ctx.fillStyle = INK; ctx.fill();
}
function arcPts(cx, cy, rx, ry, a0, a1, n = 12) { const r = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; r.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return r; }

// ---------- biểu cảm ----------
export const EXPR = {
  neutral:  { eyes: 'lid', lid: 0.45, brow: [0, 0], mouth: 'flat' },
  bored:    { eyes: 'lid', lid: 0.6, brow: [-0.05, -0.02], mouth: 'flat' },
  happy:    { eyes: 'happy', brow: [0.1, 0.06], mouth: 'smile', blush: true },
  laugh:    { eyes: 'squeeze', brow: [0.15, 0.08], mouth: 'grin', blush: true },
  surprised:{ eyes: 'wide', brow: [0.3, 0], mouth: 'o' },
  shocked:  { eyes: 'wide', pupil: 0.6, brow: [0.38, 0.1], mouth: 'scream' },
  angry:    { eyes: 'angry', brow: [-0.12, -0.45], mouth: 'teeth' },
  sad:      { eyes: 'sad', brow: [0.08, 0.4], mouth: 'frown' },
  smug:     { eyes: 'lid', lid: 0.5, brow: [0, 0], browAsym: 0.22, mouth: 'smirk' },
  nervous:  { eyes: 'open', brow: [0.12, 0.35], mouth: 'wavy', sweat: true },
  wince:    { eyes: 'squeeze', brow: [-0.05, -0.3], mouth: 'teeth' },
  thinking: { eyes: 'lid', lid: 0.35, lookY: -0.6, brow: [0.05, 0], browAsym: 0.18, mouth: 'flat' },
  sleepy:   { eyes: 'closed', brow: [-0.05, 0], mouth: 'flat' },
  confused: { eyes: 'open', brow: [0.05, 0], browAsym: 0.25, mouth: 'wavy' },
  proud:    { eyes: 'closed', brow: [0.12, 0], mouth: 'smile' },
  disgust:  { eyes: 'lid', lid: 0.65, brow: [-0.08, -0.25], mouth: 'frown' },
};

// ---------- tư thế tay (đơn vị D=290; x dương = hướng ra ngoài) ----------
// hand: điểm bàn tay so với vai; elbow: điểm điều khiển khuỷu
const POSES = {
  down:    { hand: [38, 205], elbow: [55, 100] },
  hips:    { hand: [-8, 150], elbow: [95, 70] },
  wave:    { hand: [80, -165], elbow: [120, -30] },
  up:      { hand: [100, -205], elbow: [105, -80] },
  point:   { hand: [175, -25], elbow: [95, 0] },
  pointup: { hand: [120, -150], elbow: [120, -40] },
  shrug:   { hand: [125, -55], elbow: [95, 55] },
  hold:    { hand: [70, 95], elbow: [70, 70] },
  holdup:  { hand: [95, 10], elbow: [80, 80] },
  fist:    { hand: [55, -150], elbow: [110, -40] },
  out:     { hand: [170, 60], elbow: [90, 30] },
  back:    { hand: [-30, 175], elbow: [40, 100] },
  // tư thế gắn vào đầu: toạ độ tính theo tâm đầu, đơn vị D
  phone:   { head: [0.42, 0.05], elbow: [70, 90] },
  ear:     { head: [0.47, -0.02], elbow: [110, 20] },
  chin:    { head: [0.1, 0.36], elbow: [60, 120], cross: true },
  scratch: { head: [0.25, -0.42], elbow: [140, -40] },
  face:    { head: [0.12, 0.05], elbow: [80, 80], cross: true },
  mouth:   { head: [0.08, 0.22], elbow: [70, 90], cross: true },
  cross:   { body: [-0.25, 0.42], elbow: [60, 90] },
};
export const POSE_NAMES = Object.keys(POSES);

// ---------- nhân vật ----------
export class Character {
  constructor(def, seed = 1) {
    this.def = Object.assign({
      build: 'normal', skin: '#f3efe9', outfit: 'tshirt', color: '#e8833a', color2: null, pattern: 'plain',
      hair: 'short', hairColor: '#24202a', hat: null, hatColor: '#2b4a8a', glasses: false, mustache: false,
      beard: false, stubble: false, blush: false, legColor: INK, shoes: null, accessory: null, scale: 1,
    }, def);
    const b = BUILDS[this.def.build] || BUILDS.normal;
    this.B = { ...b };
    if (this.def.bodyW) this.B.bw = this.def.bodyW;
    if (this.def.legLen) this.B.leg = this.def.legLen;
    this.seed = seed;
  }

  // st: {expr, mouth, blink, armL, armR, walk, lookX, lookY, hold, emote}
  draw(ctx, st) {
    const d = this.def, B = this.B, D = B.D, lw = D * 0.034;
    const cx = CW / 2;
    const bob = st.walk ? Math.abs(Math.sin(st.walk * Math.PI)) * 6 : 0;
    const hipY = GROUND - B.leg * (st.sit ? 0.5 : 1) - bob - (st.jump || 0);
    const top = hipY - B.bh;
    const headCY = top - D * 0.36 + (st.headDY || 0);
    const headCX = cx + (st.headDX || 0);
    const E = EXPR[st.expr] || EXPR.neutral;
    ctx.clearRect(0, 0, CW, CH);

    // tóc dài phía sau thân
    if (d.hair === 'long' || d.hair === 'ponytail') this.hairBack(ctx, headCX, headCY, D, lw);
    if (d.accessory === 'backpack') this.backpack(ctx, cx, top, hipY, B, lw);

    // chân
    if (st.sit) this.sitLegs(ctx, cx, hipY, B, lw); else this.legs(ctx, cx, hipY, B, lw, st.walk || 0, st.jump || 0);

    // tay phía sau (tay kia khi khoanh)
    const arms = this.armGeom(cx, top, headCX, headCY, B, st);

    // thân
    const shapeFlare = d.outfit === 'dress' ? 0.35 : 0;
    const body = superEgg(cx, top, hipY + B.bh * 0.08, B.bw, B.n, shapeFlare);
    const bodyPath = () => polyPath(ctx, body);
    const main = d.outfit === 'labcoat' ? '#f2f2f0' : d.color;
    inkShape(ctx, bodyPath, main, lw, {
      shadeBox: [cx - B.bw * 0.2, top, cx + B.bw * 0.6, hipY + 20], shadeA: 0.6,
      pattern: () => this.pattern(ctx, cx, top, hipY, B, main),
    });
    ctx.save(); bodyPath(); ctx.clip(); this.outfitDetail(ctx, cx, top, hipY, B, lw, main); ctx.restore();
    bodyPath(); ctx.lineWidth = lw * 0.9; ctx.strokeStyle = INK; ctx.stroke();

    // đầu
    const R = D / 2;
    if (d.hat === 'headphones') this.headphonesBand(ctx, headCX, headCY, R, lw, true);
    inkShape(ctx, () => circlePath(ctx, headCX, headCY, R), d.skin, lw, {
      shadeBox: [headCX - R * 0.1, headCY - R * 0.2, headCX + R * 1.05, headCY + R * 1.1], shadeA: 0.42, rim: false,
    });
    this.hair(ctx, headCX, headCY, D, lw);
    this.face(ctx, headCX, headCY, D, lw, E, st);
    this.hatDraw(ctx, headCX, headCY, D, lw);

    // tay phía trước
    for (const a of arms) this.arm(ctx, a, lw);
    if (st.hold) this.holdProp(ctx, arms[1].hand, st.hold, lw, D);

    if (st.emote) this.emote(ctx, headCX, headCY, D, lw, st.emote, st.t || 0);
  }

  sitLegs(ctx, cx, hipY, B, lw) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = this.def.legColor; ctx.lineWidth = lw * 1.05;
    for (const s of [-1, 1]) { const x0 = cx + s * B.bw * 0.17, kx = cx + s * B.bw * 0.42, ky = hipY + B.leg * 0.08; ctx.beginPath(); ctx.moveTo(x0, hipY - 10); ctx.lineTo(kx, ky); ctx.lineTo(kx + s * 6, GROUND); ctx.stroke(); }
    ctx.restore();
  }

  legs(ctx, cx, hipY, B, lw, walk, jump = 0) {
    const d = this.def, off = B.bw * 0.17, legW = lw * 1.05;
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = d.legColor; ctx.lineWidth = legW;
    for (const s of [-1, 1]) {
      const swing = walk ? Math.sin(walk * Math.PI + (s > 0 ? 0 : Math.PI)) * B.leg * 0.22 : 0;
      const lift = walk ? Math.max(0, Math.sin(walk * Math.PI + (s > 0 ? 0 : Math.PI))) * 14 : 0;
      const x0 = cx + s * off, y0 = hipY - 10, x1 = cx + s * off * 1.05 + swing, y1 = GROUND - lift - jump;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 + s * 4, (y0 + y1) / 2, x1, y1); ctx.stroke();
      if (d.shoes) { ctx.fillStyle = d.shoes; ctx.beginPath(); ctx.ellipse(x1 + 6, y1 - 4, 15, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = lw * 0.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.strokeStyle = d.legColor; ctx.lineWidth = legW; }
    }
    ctx.restore();
  }

  armGeom(cx, top, hx, hy, B, st) {
    const D = B.D, k = D / 290, res = [];
    const geo = (name, s, sh) => {
      const P = POSES[name] || POSES.down;
      let hand;
      if (P.head) hand = [hx + s * P.head[0] * D, hy + P.head[1] * D];
      else if (P.body) hand = [cx + s * P.body[0] * B.bw, top + P.body[1] * B.bh];
      else hand = [sh[0] + s * P.hand[0] * k, sh[1] + P.hand[1] * k];
      return { hand, el: [sh[0] + s * P.elbow[0] * k, sh[1] + P.elbow[1] * k] };
    };
    for (const s of [-1, 1]) {
      const name = (s < 0 ? st.armL : st.armR) || 'down';
      const sh = [cx + s * B.bw * 0.43, top + B.bh * 0.2];
      let { hand, el } = geo(name, s, sh);
      // trộn với tư thế trước (chuyển động mượt)
      const prev = s < 0 ? st.prevL : st.prevR, t = st.blendT ?? 1;
      if (prev && prev !== name && t < 1) {
        const g0 = geo(prev, s, sh);
        hand = hand.map((v, i) => g0.hand[i] + (v - g0.hand[i]) * t);
        el = el.map((v, i) => g0.el[i] + (v - g0.el[i]) * t);
      }
      // tay vẫy nhẹ khi đang ở tư thế wave
      if (name === 'wave') { const w = Math.sin((st.t || 0) * 9) * 22 * k; hand[0] += w; }
      // tay đung đưa khi đi
      if (st.walk && name === 'down') { const sw = Math.sin(st.walk * Math.PI + (s < 0 ? 0 : Math.PI)) * 26 * k; hand[0] += sw; el[0] += sw * 0.5; }
      res.push({ s, sh, el, hand, name });
    }
    this.lastArms = res.map(a => ({ hand: [...a.hand], el: [...a.el] }));
    return res;
  }

  arm(ctx, a, lw) {
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = lw * 1.0;
    ctx.beginPath(); ctx.moveTo(...a.sh); ctx.quadraticCurveTo(...a.el, ...a.hand); ctx.stroke();
    ctx.fillStyle = INK; circlePath(ctx, a.hand[0], a.hand[1], lw * 1.05); ctx.fill();
    ctx.restore();
  }

  pattern(ctx, cx, top, hipY, B, col) {
    const p = this.def.pattern; if (!p || p === 'plain') return;
    const dark = rgba(shade(col, -0.35), 0.55), light = rgba(shade(col, 0.35), 0.5);
    ctx.save();
    if (p === 'stripes' || p === 'pinstripe') {
      ctx.strokeStyle = p === 'pinstripe' ? light : dark; ctx.lineWidth = p === 'pinstripe' ? 2 : 9;
      for (let x = cx - B.bw; x < cx + B.bw; x += p === 'pinstripe' ? 14 : 26) { ctx.beginPath(); ctx.moveTo(x, top - 20); ctx.lineTo(x, hipY + 60); ctx.stroke(); }
    } else if (p === 'hstripes') {
      ctx.strokeStyle = dark; ctx.lineWidth = 12;
      for (let y = top; y < hipY + 60; y += 30) { ctx.beginPath(); ctx.moveTo(cx - B.bw, y); ctx.lineTo(cx + B.bw, y); ctx.stroke(); }
    } else if (p === 'check') {
      ctx.strokeStyle = dark; ctx.lineWidth = 7;
      for (let x = cx - B.bw; x < cx + B.bw; x += 30) { ctx.beginPath(); ctx.moveTo(x, top - 20); ctx.lineTo(x, hipY + 60); ctx.stroke(); }
      for (let y = top; y < hipY + 60; y += 30) { ctx.beginPath(); ctx.moveTo(cx - B.bw, y); ctx.lineTo(cx + B.bw, y); ctx.stroke(); }
      ctx.strokeStyle = light; ctx.lineWidth = 2;
      for (let x = cx - B.bw + 15; x < cx + B.bw; x += 30) { ctx.beginPath(); ctx.moveTo(x, top - 20); ctx.lineTo(x, hipY + 60); ctx.stroke(); }
    } else if (p === 'dots') {
      ctx.fillStyle = light;
      for (let y = top + 10, r = 0; y < hipY + 40; y += 26, r++) for (let x = cx - B.bw + (r % 2) * 13; x < cx + B.bw; x += 26) { circlePath(ctx, x, y, 4); ctx.fill(); }
    } else if (p === 'speckle') {
      ctx.fillStyle = dark; let s = this.seed * 9301;
      for (let i = 0; i < 160; i++) { s = (s * 9301 + 49297) % 233280; const x = cx - B.bw / 2 + (s / 233280) * B.bw; s = (s * 9301 + 49297) % 233280; const y = top + (s / 233280) * (hipY - top + 30); ctx.fillRect(x, y, 3, 3); }
    }
    ctx.restore();
  }

  outfitDetail(ctx, cx, top, hipY, B, lw, col) {
    const d = this.def, o = d.outfit, c2 = d.color2;
    const h = hipY - top, w = B.bw;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const line = (pts, width = lw * 0.55, color = INK) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke(); };
    if (o === 'hoodie') {
      ctx.fillStyle = shade(col, -0.18);
      ctx.beginPath(); ctx.ellipse(cx, top + 6, w * 0.36, 26, 0, 0, Math.PI); ctx.fill(); ctx.lineWidth = lw * 0.5; ctx.strokeStyle = INK; ctx.stroke();
      line([[cx - 16, top + 22], [cx - 18, top + h * 0.34]], lw * 0.4, c2 || '#f4f1ea'); line([[cx + 16, top + 22], [cx + 18, top + h * 0.34]], lw * 0.4, c2 || '#f4f1ea');
      ctx.beginPath(); ctx.roundRect(cx - w * 0.32, top + h * 0.58, w * 0.64, h * 0.26, 14); ctx.fillStyle = shade(col, -0.1); ctx.fill(); ctx.lineWidth = lw * 0.45; ctx.strokeStyle = INK; ctx.stroke();
      if (c2) { for (const s of [-1, 1]) { ctx.fillStyle = c2; circlePath(ctx, cx + s * w * 0.42, top + 24, 15); ctx.fill(); ctx.lineWidth = lw * 0.45; ctx.strokeStyle = INK; ctx.stroke(); } }
    } else if (o === 'suit' || o === 'vest') {
      const shirt = '#f4f2ee', tie = c2 || '#c0392b';
      ctx.fillStyle = shirt; ctx.beginPath(); ctx.moveTo(cx - w * 0.2, top - 2); ctx.lineTo(cx, top + h * 0.48); ctx.lineTo(cx + w * 0.2, top - 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = tie; ctx.beginPath(); ctx.moveTo(cx - 9, top + 8); ctx.lineTo(cx + 9, top + 8); ctx.lineTo(cx + 13, top + h * 0.38); ctx.lineTo(cx, top + h * 0.46); ctx.lineTo(cx - 13, top + h * 0.38); ctx.closePath(); ctx.fill(); ctx.lineWidth = lw * 0.35; ctx.strokeStyle = INK; ctx.stroke();
      line([[cx - w * 0.22, top], [cx - 4, top + h * 0.5]], lw * 0.5); line([[cx + w * 0.22, top], [cx + 4, top + h * 0.5]], lw * 0.5);
      line([[cx, top + h * 0.5], [cx, hipY + 10]], lw * 0.35);
      for (const y of [0.62, 0.78]) { ctx.fillStyle = INK; circlePath(ctx, cx + 10, top + h * y, 4); ctx.fill(); }
      line([[cx + w * 0.18, top + h * 0.3], [cx + w * 0.36, top + h * 0.3]], lw * 0.35);
    } else if (o === 'uniform') {
      const belt = shade(col, -0.45);
      line([[cx - w * 0.18, top + 4], [cx, top + 30], [cx + w * 0.18, top + 4]], lw * 0.5);
      line([[cx, top + 30], [cx, hipY - 10]], lw * 0.35);
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.roundRect(cx + s * w * 0.27 - 20, top + h * 0.26, 40, 34, 5); ctx.fillStyle = shade(col, -0.08); ctx.fill(); ctx.lineWidth = lw * 0.35; ctx.strokeStyle = INK; ctx.stroke(); }
      ctx.fillStyle = c2 || '#e3b53c'; ctx.beginPath(); ctx.moveTo(cx - w * 0.3, top + h * 0.12); ctx.lineTo(cx - w * 0.3 + 14, top + h * 0.12); ctx.lineTo(cx - w * 0.3 + 7, top + h * 0.12 + 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = belt; ctx.fillRect(cx - w, hipY - h * 0.13, w * 2, 16);
      ctx.fillStyle = c2 || '#e3b53c'; ctx.fillRect(cx - 11, hipY - h * 0.13 - 2, 22, 20);
    } else if (o === 'shirt' || o === 'polo') {
      ctx.fillStyle = shade(col, 0.25);
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx, top + 18); ctx.lineTo(cx + s * w * 0.24, top - 4); ctx.lineTo(cx + s * w * 0.18, top + 30); ctx.closePath(); ctx.fill(); ctx.lineWidth = lw * 0.4; ctx.strokeStyle = INK; ctx.stroke(); }
      line([[cx, top + 20], [cx, hipY - 5]], lw * 0.3);
      for (let y = 0.3; y < 0.95; y += 0.2) { ctx.fillStyle = INK; circlePath(ctx, cx + 8, top + h * y, 3.5); ctx.fill(); }
      if (o === 'shirt') { ctx.beginPath(); ctx.roundRect(cx - w * 0.33, top + h * 0.24, 30, 26, 4); ctx.lineWidth = lw * 0.35; ctx.stroke(); }
    } else if (o === 'apron') {
      ctx.fillStyle = c2 || '#f3efe6';
      ctx.beginPath(); ctx.roundRect(cx - w * 0.3, top + h * 0.18, w * 0.6, h * 0.95, 12); ctx.fill(); ctx.lineWidth = lw * 0.45; ctx.strokeStyle = INK; ctx.stroke();
      line([[cx - w * 0.28, top + h * 0.2], [cx - w * 0.12, top]], lw * 0.4); line([[cx + w * 0.28, top + h * 0.2], [cx + w * 0.12, top]], lw * 0.4);
      ctx.beginPath(); ctx.roundRect(cx - w * 0.17, top + h * 0.55, w * 0.34, h * 0.18, 6); ctx.stroke();
    } else if (o === 'labcoat') {
      const inner = c2 || '#3aa39a';
      ctx.fillStyle = inner; ctx.beginPath(); ctx.moveTo(cx - w * 0.16, top - 4); ctx.lineTo(cx - 6, hipY + 30); ctx.lineTo(cx + 6, hipY + 30); ctx.lineTo(cx + w * 0.16, top - 4); ctx.closePath(); ctx.fill();
      line([[cx - w * 0.2, top], [cx - 8, top + h * 0.45], [cx - 8, hipY + 30]], lw * 0.5); line([[cx + w * 0.2, top], [cx + 8, top + h * 0.45], [cx + 8, hipY + 30]], lw * 0.5);
      ctx.beginPath(); ctx.roundRect(cx - w * 0.38, top + h * 0.3, 30, 34, 4); ctx.lineWidth = lw * 0.35; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#d33'; ctx.fillRect(cx - w * 0.38 + 6, top + h * 0.3 - 10, 6, 20);
    } else if (o === 'dress') {
      line([[cx - w * 0.3, top + h * 0.38], [cx + w * 0.3, top + h * 0.38]], lw * 0.45);
      ctx.fillStyle = c2 || shade(col, 0.3); ctx.beginPath(); ctx.ellipse(cx, top + 4, w * 0.25, 16, 0, 0, Math.PI); ctx.fill();
    } else if (o === 'tank') {
      ctx.fillStyle = this.def.skin; ctx.beginPath(); ctx.ellipse(cx, top, w * 0.28, 34, 0, 0, Math.PI); ctx.fill(); ctx.lineWidth = lw * 0.45; ctx.strokeStyle = INK; ctx.stroke();
    } else { // tshirt
      ctx.beginPath(); ctx.ellipse(cx, top + 2, w * 0.22, 18, 0, 0, Math.PI); ctx.lineWidth = lw * 0.5; ctx.strokeStyle = INK; ctx.stroke();
      if (c2) { ctx.fillStyle = c2; ctx.fillRect(cx - w, hipY - 6, w * 2, 40); }
    }
    if (d.accessory === 'lanyard') {
      line([[cx - w * 0.2, top + 4], [cx - 6, top + h * 0.42]], 3, '#2d6cdf'); line([[cx + w * 0.2, top + 4], [cx + 6, top + h * 0.42]], 3, '#2d6cdf');
      ctx.fillStyle = '#fff'; ctx.fillRect(cx - 17, top + h * 0.42, 34, 42); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeRect(cx - 17, top + h * 0.42, 34, 42);
    }
    if (d.accessory === 'backpack') { for (const s of [-1, 1]) line([[cx + s * w * 0.3, top + 4], [cx + s * w * 0.36, top + h * 0.7]], 9, shade(d.packColor || '#c0392b', -0.1)); }
    ctx.restore();
  }

  backpack(ctx, cx, top, hipY, B, lw) {
    const c = this.def.packColor || '#c0392b';
    inkShape(ctx, () => { ctx.beginPath(); ctx.roundRect(cx - B.bw * 0.62, top + 10, B.bw * 1.24, (hipY - top) * 0.78, 30); }, c, lw * 0.8, { rim: false });
  }

  hairBack(ctx, x, y, D, lw) {
    const c = this.def.hairColor, R = D / 2;
    inkShape(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y + R * 0.45, R * 1.08, R * 1.25, 0, 0, Math.PI * 2); }, c, lw, { rim: false });
  }

  hair(ctx, x, y, D, lw) {
    const d = this.def, c = d.hairColor, R = D / 2, st = d.hair;
    if (!st || st === 'bald') return;
    ctx.save();
    const gloss = () => { ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = lw * 0.7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x + R * 0.1, y - R * 0.05, R * 0.82, -1.25, -0.75); ctx.stroke(); };
    const strands = (clipFn, n = 14) => { ctx.save(); clipFn(); ctx.clip(); ctx.strokeStyle = rgba(shade(c, 0.45), 0.45); ctx.lineWidth = 2.2; for (let i = 0; i < n; i++) { const a = -Math.PI + (i + 0.5) / n * Math.PI; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * R * 0.3, y - R * 0.95); ctx.quadraticCurveTo(x + Math.cos(a) * R * 0.95, y - R * 0.7, x + Math.cos(a) * R * 1.05, y + Math.sin(a) * R * 0.1 - R * 0.15); ctx.stroke(); } ctx.restore(); };
    if (st === 'curly') {
      const path = () => { ctx.beginPath(); const n = 9; for (let i = 0; i <= n; i++) { const a = Math.PI + 0.15 + (i / n) * (Math.PI - 0.3); ctx.arc(x + Math.cos(a) * R * 0.92, y + Math.sin(a) * R * 0.92 - R * 0.05, R * 0.26, a - 1.6, a + 1.6); } for (let i = 4; i >= 0; i--) { const xx = x - R * 0.8 + i * R * 0.4; ctx.lineTo(xx + R * 0.2, y - R * 0.38); ctx.lineTo(xx, y - R * 0.22); } ctx.closePath(); };
      inkShape(ctx, path, c, lw, { rim: false, shadeBox: [x, y - R, x + R, y], shadeA: 0.4 }); strands(path, 18); gloss();
    } else if (st === 'bob' || st === 'long' || st === 'ponytail') {
      const path = () => { ctx.beginPath(); ctx.arc(x, y - R * 0.02, R * 1.06, Math.PI * 0.92, Math.PI * 2.08); ctx.lineTo(x + R * 1.0, y + R * 0.35); ctx.lineTo(x + R * 0.78, y + R * 0.3); ctx.lineTo(x + R * 0.72, y - R * 0.3); ctx.lineTo(x - R * 0.72, y - R * 0.3); ctx.lineTo(x - R * 0.78, y + R * 0.3); ctx.lineTo(x - R * 1.0, y + R * 0.35); ctx.closePath(); };
      inkShape(ctx, path, c, lw, { rim: false, shadeBox: [x, y - R, x + R, y + R * 0.4], shadeA: 0.4 }); strands(path, 16); gloss();
      if (st === 'ponytail') inkShape(ctx, () => { ctx.beginPath(); ctx.ellipse(x + R * 0.95, y - R * 0.5, R * 0.25, R * 0.4, 0.6, 0, Math.PI * 2); }, c, lw * 0.8, { rim: false });
    } else if (st === 'bun') {
      inkShape(ctx, () => circlePath(ctx, x, y - R * 1.05, R * 0.32), c, lw, { rim: false });
      const path = () => { ctx.beginPath(); ctx.arc(x, y, R * 1.02, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(x, y - R * 0.55, x - R * 1.0, y - R * 0.05); ctx.closePath(); };
      inkShape(ctx, path, c, lw, { rim: false }); strands(path, 12); gloss();
    } else if (st === 'spiky') {
      const path = () => { ctx.beginPath(); ctx.moveTo(x - R * 0.98, y - R * 0.1); const n = 7; for (let i = 0; i <= n; i++) { const a = Math.PI * 1.04 + (i / n) * Math.PI * 0.92; const r1 = R * 1.25; ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); const a2 = a + Math.PI * 0.92 / n / 2; if (i < n) ctx.lineTo(x + Math.cos(a2) * R * 0.95, y + Math.sin(a2) * R * 0.95); } ctx.lineTo(x + R * 0.98, y - R * 0.1); ctx.quadraticCurveTo(x, y - R * 0.5, x - R * 0.98, y - R * 0.1); ctx.closePath(); };
      inkShape(ctx, path, c, lw, { rim: false }); gloss();
    } else if (st === 'side' || st === 'old') {
      const path = () => { ctx.beginPath(); ctx.arc(x, y, R * 1.03, Math.PI * 0.95, Math.PI * 1.25); ctx.quadraticCurveTo(x - R * 0.55, y - R * 0.55, x - R * 0.85, y + R * 0.1); ctx.closePath(); ctx.moveTo(x + R * 0.85, y + R * 0.1); ctx.arc(x, y, R * 1.03, Math.PI * 0.05, -Math.PI * 0.25, true); ctx.quadraticCurveTo(x + R * 0.55, y - R * 0.55, x + R * 0.85, y + R * 0.1); ctx.closePath(); };
      inkShape(ctx, path, c, lw * 0.85, { rim: false });
    } else { // short: mái lệch một bên
      const path = () => { ctx.beginPath(); ctx.arc(x, y, R * 1.04, Math.PI * 0.97, Math.PI * 2.03); ctx.quadraticCurveTo(x + R * 0.6, y - R * 0.55, x + R * 0.1, y - R * 0.48); ctx.quadraticCurveTo(x - R * 0.5, y - R * 0.45, x - R * 1.0, y - R * 0.02); ctx.closePath(); };
      inkShape(ctx, path, c, lw, { rim: false, shadeBox: [x, y - R, x + R, y], shadeA: 0.35 }); strands(path, 12); gloss();
    }
    ctx.restore();
  }

  hatDraw(ctx, x, y, D, lw) {
    const d = this.def, R = D / 2, c = d.hatColor;
    if (!d.hat) return;
    if (d.hat === 'cap' || d.hat === 'police') {
      inkShape(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y - R * 0.55, R * 1.05, R * 0.62, 0, Math.PI, 0); ctx.lineTo(x + R * 1.05, y - R * 0.45); ctx.lineTo(x - R * 1.05, y - R * 0.45); ctx.closePath(); }, c, lw, { shadeBox: [x, y - R * 1.2, x + R, y - R * 0.4] });
      inkShape(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y - R * 0.45, R * 1.0, R * 0.12, 0, 0, Math.PI * 2); }, shade(c, -0.35), lw * 0.8, { rim: false });
      if (d.hat === 'police') { ctx.fillStyle = '#f0c040'; star(ctx, x, y - R * 0.82, R * 0.13); }
    } else if (d.hat === 'beanie') {
      inkShape(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y - R * 0.45, R * 1.02, R * 0.7, 0, Math.PI, 0); ctx.closePath(); }, c, lw);
      inkShape(ctx, () => { ctx.beginPath(); ctx.roundRect(x - R * 1.06, y - R * 0.55, R * 2.12, R * 0.24, 10); }, shade(c, -0.2), lw * 0.8, { rim: false });
    } else if (d.hat === 'hardhat') {
      inkShape(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y - R * 0.5, R * 0.98, R * 0.72, 0, Math.PI, 0); ctx.closePath(); }, c || '#f1c40f', lw);
      inkShape(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y - R * 0.48, R * 1.18, R * 0.1, 0, 0, Math.PI * 2); }, c || '#f1c40f', lw * 0.8, { rim: false });
    } else if (d.hat === 'chef') {
      inkShape(ctx, () => { ctx.beginPath(); ctx.arc(x - R * 0.4, y - R * 1.15, R * 0.42, 0, 7); ctx.arc(x + R * 0.35, y - R * 1.2, R * 0.45, 0, 7); ctx.arc(x, y - R * 1.4, R * 0.45, 0, 7); }, '#fafafa', lw * 0.8, { rim: false });
      inkShape(ctx, () => { ctx.beginPath(); ctx.roundRect(x - R * 0.75, y - R * 1.0, R * 1.5, R * 0.45, 8); }, '#fafafa', lw * 0.8, { rim: false });
    } else if (d.hat === 'tophat') {
      inkShape(ctx, () => { ctx.beginPath(); ctx.roundRect(x - R * 0.55, y - R * 1.6, R * 1.1, R * 1.05, 6); }, c, lw);
      inkShape(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y - R * 0.58, R * 0.95, R * 0.12, 0, 0, Math.PI * 2); }, c, lw * 0.8, { rim: false });
    } else if (d.hat === 'headphones') {
      this.headphonesBand(ctx, x, y, R, lw, false);
    }
  }

  headphonesBand(ctx, x, y, R, lw, back) {
    const c = this.def.hatColor;
    if (back) { ctx.save(); ctx.lineWidth = lw * 2; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(x, y, R * 1.1, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); ctx.lineWidth = lw * 1.2; ctx.strokeStyle = c; ctx.stroke(); ctx.restore(); return; }
    for (const s of [-1, 1]) inkShape(ctx, () => { ctx.beginPath(); ctx.roundRect(x + s * R * 0.98 - R * 0.14, y - R * 0.2, R * 0.28, R * 0.45, 12); }, c, lw * 0.8, { rim: false });
  }

  face(ctx, x, y, D, lw, E, st) {
    const d = this.def, R = D / 2;
    const lx = (st.lookX || 0) * D * 0.09, ly = ((st.lookY ?? E.lookY) || 0) * D * 0.05;
    const ex = x + lx, ey = y + D * 0.02 + ly, sp = D * 0.165;
    const eyes = st.blink > 0.5 && E.eyes !== 'closed' && E.eyes !== 'happy' && E.eyes !== 'squeeze' ? 'blink' : E.eyes;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // má hồng
    if (E.blush || d.blush) { ctx.fillStyle = 'rgba(240,120,140,0.28)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(ex + s * sp * 1.25, ey + D * 0.13, D * 0.075, D * 0.04, 0, 0, Math.PI * 2); ctx.fill(); } }

    // mắt
    const pr = D * 0.042 * (E.pupil || 1);
    for (const s of [-1, 1]) {
      const px = ex + s * sp, py = ey;
      ctx.fillStyle = INK; ctx.strokeStyle = INK;
      if (eyes === 'lid' || eyes === 'angry' || eyes === 'sad') {
        const lid = E.lid ?? 0.45;
        ctx.save(); ctx.beginPath();
        // phần dưới của con ngươi
        const tilt = eyes === 'angry' ? -s * 0.35 : eyes === 'sad' ? s * 0.35 : -s * 0.06;
        ctx.translate(px, py); ctx.rotate(tilt);
        const cut = -pr + 2 * pr * lid;
        ctx.rect(-pr * 1.6, cut, pr * 3.2, pr * 3); ctx.clip();
        circlePath(ctx, 0, 0, pr * 1.15); ctx.fill(); ctx.restore();
        ctx.save(); ctx.translate(px, py); ctx.rotate(tilt);
        taper(ctx, [[-pr * 1.7, cut + 1], [0, cut - 1.5], [pr * 1.7, cut + 1]], lw * 0.75); ctx.restore();
      } else if (eyes === 'open') { circlePath(ctx, px, py, pr); ctx.fill(); }
      else if (eyes === 'wide') {
        ctx.fillStyle = '#fff'; circlePath(ctx, px, py, D * 0.07); ctx.fill(); ctx.lineWidth = lw * 0.45; ctx.stroke();
        ctx.fillStyle = INK; circlePath(ctx, px + lx * 0.3, py + ly * 0.3, pr * 0.85); ctx.fill();
      } else if (eyes === 'happy') { taper(ctx, arcPts(px, py + pr * 0.6, pr * 1.6, pr * 1.5, Math.PI * 1.1, Math.PI * 1.9), lw * 0.75); }
      else if (eyes === 'closed') { taper(ctx, arcPts(px, py - pr * 0.4, pr * 1.6, pr * 1.1, Math.PI * 0.1, Math.PI * 0.9), lw * 0.7); }
      else if (eyes === 'squeeze') { ctx.lineWidth = lw * 0.7; ctx.beginPath(); ctx.moveTo(px - s * pr * 1.4, py - pr * 1.2); ctx.lineTo(px + s * pr * 1.2, py); ctx.lineTo(px - s * pr * 1.4, py + pr * 1.2); ctx.stroke(); }
      else if (eyes === 'blink') { taper(ctx, [[px - pr * 1.6, py + 1], [px, py + 2.5], [px + pr * 1.6, py + 1]], lw * 0.65); }
    }

    // lông mày
    const [raise, inner] = E.brow || [0, 0];
    for (const s of [-1, 1]) {
      const asym = E.browAsym && s > 0 ? E.browAsym : 0;
      const by = ey - D * 0.115 - (raise + asym) * D * 0.12, bx = ex + s * sp;
      const iy = by + inner * D * 0.06, oy = by - inner * D * 0.02;
      taper(ctx, [[bx - s * D * 0.075, iy], [bx, by - D * 0.012], [bx + s * D * 0.075, oy]], lw * 0.95);
    }

    // râu, lún phún
    if (d.stubble) { ctx.fillStyle = rgba(INK, 0.3); for (let i = 0; i < 26; i++) { const a = 0.25 + (i % 13) / 12 * (Math.PI - 0.5), rr = R * (0.62 + Math.floor(i / 13) * 0.1); circlePath(ctx, x + Math.cos(a) * rr * 0.75, y + Math.sin(a) * rr * 0.62 + R * 0.08, 2.2); ctx.fill(); } }
    if (d.beard) inkShape(ctx, () => { ctx.beginPath(); ctx.arc(x, y + R * 0.15, R * 0.62, 0.15, Math.PI - 0.15); ctx.quadraticCurveTo(x, y + R * 0.55, x + R * 0.6, y + R * 0.24); ctx.closePath(); }, d.hairColor, lw * 0.6, { rim: false });

    // miệng
    const mx = ex + lx * 0.2, my = y + D * 0.2 + ly * 0.4, mw = D * 0.075;
    let mouth = E.mouth; const open = st.mouth || 0;
    if (open > 0.08 && !['grin', 'scream'].includes(mouth)) mouth = 'talk';
    ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.6;
    if (mouth === 'flat') { taper(ctx, [[mx - mw * 0.7, my], [mx, my + 1], [mx + mw * 0.7, my - 1]], lw * 0.6); }
    else if (mouth === 'smile') { taper(ctx, arcPts(mx, my - mw * 0.55, mw * 1.05, mw * 0.85, 0.25, Math.PI - 0.25), lw * 0.7); }
    else if (mouth === 'frown') { taper(ctx, arcPts(mx, my + mw * 0.75, mw * 0.9, mw * 0.6, Math.PI + 0.35, Math.PI * 2 - 0.35), lw * 0.65); }
    else if (mouth === 'smirk') { taper(ctx, [[mx - mw * 0.7, my + 2], [mx + mw * 0.2, my + 1], [mx + mw * 0.85, my - mw * 0.35]], lw * 0.65); }
    else if (mouth === 'wavy') { ctx.beginPath(); for (let i = 0; i <= 12; i++) { const t = i / 12; ctx.lineTo(mx - mw + t * mw * 2, my + Math.sin(t * Math.PI * 3) * 3.5); } ctx.lineWidth = lw * 0.5; ctx.stroke(); }
    else if (mouth === 'o') { ctx.beginPath(); ctx.ellipse(mx, my + 3, mw * 0.38, mw * 0.5, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (mouth === 'talk') {
      const h = mw * (0.25 + open * 0.9);
      ctx.beginPath(); ctx.ellipse(mx, my + h * 0.3, mw * (0.62 + open * 0.15), h, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = '#c9505a'; ctx.beginPath(); ctx.ellipse(mx, my + h * 1.05, mw * 0.5, h * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    else if (mouth === 'grin' || mouth === 'teeth' || mouth === 'scream') {
      const w2 = mouth === 'scream' ? mw * 1.0 : mw * 1.25, h = mouth === 'scream' ? mw * (1.3 + open * 0.3) : mouth === 'grin' ? mw * (0.85 + open * 0.3) : mw * 0.55;
      ctx.beginPath();
      if (mouth === 'grin') { ctx.moveTo(mx - w2, my - h * 0.25); ctx.quadraticCurveTo(mx, my - h * 0.05, mx + w2, my - h * 0.25); ctx.quadraticCurveTo(mx + w2 * 0.8, my + h, mx, my + h); ctx.quadraticCurveTo(mx - w2 * 0.8, my + h, mx - w2, my - h * 0.25); }
      else if (mouth === 'scream') ctx.ellipse(mx, my + h * 0.35, w2 * 0.6, h * 0.75, 0, 0, Math.PI * 2);
      else ctx.roundRect(mx - w2, my - h / 2, w2 * 2, h, 8);
      ctx.fill();
      ctx.save(); ctx.clip();
      if (mouth !== 'scream') { ctx.fillStyle = '#fbfbfb'; ctx.fillRect(mx - w2 + 4, my - h * (mouth === 'grin' ? 0.3 : 0.4), w2 * 2 - 8, h * (mouth === 'grin' ? 0.42 : 0.8)); ctx.strokeStyle = INK; ctx.lineWidth = 2; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(mx + i * w2 / 4, my - h); ctx.lineTo(mx + i * w2 / 4, my + h * (mouth === 'grin' ? 0.12 : 0.4)); ctx.stroke(); } if (mouth === 'teeth') { ctx.beginPath(); ctx.moveTo(mx - w2, my); ctx.lineTo(mx + w2, my); ctx.stroke(); } }
      else { ctx.fillStyle = '#c9505a'; ctx.beginPath(); ctx.ellipse(mx, my + h, w2 * 0.45, h * 0.4, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    if (d.mustache) inkShape(ctx, () => { ctx.beginPath(); ctx.ellipse(mx - D * 0.06, my - D * 0.045, D * 0.07, D * 0.03, 0.2, 0, Math.PI * 2); ctx.ellipse(mx + D * 0.06, my - D * 0.045, D * 0.07, D * 0.03, -0.2, 0, Math.PI * 2); }, d.hairColor, lw * 0.5, { rim: false });
    if (d.glasses) { ctx.lineWidth = lw * 0.5; ctx.strokeStyle = INK; for (const s of [-1, 1]) { circlePath(ctx, ex + s * sp, ey, D * 0.085); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(ex - sp + D * 0.085, ey); ctx.lineTo(ex + sp - D * 0.085, ey); ctx.stroke(); }
    if (E.sweat || st.sweat) { ctx.fillStyle = '#8fd3ff'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); const sx = x + R * 0.72, sy = y - R * 0.35; ctx.moveTo(sx, sy - 22); ctx.quadraticCurveTo(sx + 14, sy, sx, sy + 8); ctx.quadraticCurveTo(sx - 14, sy, sx, sy - 22); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }

  holdProp(ctx, h, what, lw, D) {
    const [x, y] = h;
    ctx.save(); ctx.lineWidth = lw * 0.6; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
    if (what === 'phone') { ctx.fillStyle = '#2b2b33'; ctx.beginPath(); ctx.roundRect(x - 14, y - 46, 28, 52, 6); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#7fd0ff'; ctx.fillRect(x - 9, y - 40, 18, 36); }
    else if (what === 'cup') { ctx.fillStyle = '#f2ede4'; ctx.beginPath(); ctx.roundRect(x - 18, y - 40, 36, 42, 6); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3; for (const o of [-6, 6]) { ctx.beginPath(); ctx.moveTo(x + o, y - 50); ctx.quadraticCurveTo(x + o + 8, y - 62, x + o, y - 74); ctx.stroke(); } }
    else if (what === 'paper') { ctx.fillStyle = '#fbfbf7'; ctx.beginPath(); ctx.rect(x - 30, y - 70, 60, 78); ctx.fill(); ctx.stroke(); ctx.lineWidth = 2; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x - 20, y - 56 + i * 12); ctx.lineTo(x + 20, y - 56 + i * 12); ctx.stroke(); } }
    else if (what === 'suitcase') { ctx.lineWidth = lw * 0.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 40); ctx.stroke(); ctx.fillStyle = this.def.caseColor || '#8e44ad'; ctx.beginPath(); ctx.roundRect(x - 34, y + 40, 68, 90, 8); ctx.fill(); ctx.stroke(); }
    else if (what === 'money') { ctx.fillStyle = '#5fbf6a'; ctx.beginPath(); ctx.rect(x - 40, y - 26, 80, 40); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#2f7a3a'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('$', x, y + 4); }
    else if (what === 'speaker') { ctx.fillStyle = '#d8d8d8'; ctx.beginPath(); ctx.roundRect(x - 26, y - 46, 52, 52, 8); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#555'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { circlePath(ctx, x - 15 + i * 10, y - 35 + j * 10, 2.5); ctx.fill(); } }
    else if (what === 'flashlight') { ctx.fillStyle = '#333'; ctx.beginPath(); ctx.roundRect(x - 8, y - 50, 16, 56, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,240,160,0.5)'; ctx.beginPath(); ctx.moveTo(x - 8, y - 50); ctx.lineTo(x - 50, y - 160); ctx.lineTo(x + 50, y - 160); ctx.lineTo(x + 8, y - 50); ctx.fill(); }
    ctx.restore();
  }

  emote(ctx, x, y, D, lw, what, t) {
    const R = D / 2, ex = x + R * 0.75, ey = y - R * 1.1;
    ctx.save(); ctx.lineWidth = lw * 0.6; ctx.strokeStyle = INK; ctx.lineCap = 'round';
    const wob = Math.sin(t * 12) * 4;
    if (what === '!' || what === '?') { ctx.font = `900 ${D * 0.42}px "NQSub", sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 10; ctx.strokeText(what, ex, ey + wob); ctx.fillStyle = what === '!' ? '#ff4a3d' : '#ffd33d'; ctx.fillText(what, ex, ey + wob); }
    else if (what === 'anger') { ctx.strokeStyle = '#e0302b'; ctx.lineWidth = 7; for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate(ex, ey + 20); ctx.rotate(i * Math.PI / 2 + 0.4); ctx.beginPath(); ctx.moveTo(8, 8); ctx.quadraticCurveTo(22, 4, 26, 18); ctx.stroke(); ctx.restore(); } }
    else if (what === 'sweat') { ctx.fillStyle = '#8fd3ff'; for (const o of [0, 28]) { ctx.beginPath(); ctx.moveTo(ex + o, ey + o - 20); ctx.quadraticCurveTo(ex + o + 14, ey + o, ex + o, ey + o + 8); ctx.quadraticCurveTo(ex + o - 14, ey + o, ex + o, ey + o - 20); ctx.fill(); ctx.stroke(); } }
    else if (what === 'sparkle') { ctx.fillStyle = '#ffe066'; star(ctx, ex, ey + wob, 26); star(ctx, ex - 50, ey + 40 - wob, 14); }
    else if (what === 'zzz') { ctx.font = `900 ${D * 0.2}px "NQSub", sans-serif`; ctx.fillStyle = '#fff'; ctx.lineWidth = 8; ['z', 'Z'].forEach((z, i) => { ctx.strokeText(z, ex + i * 30, ey - i * 34 + wob); ctx.fillText(z, ex + i * 30, ey - i * 34 + wob); }); }
    else if (what === 'heart') { ctx.fillStyle = '#ff5a7a'; heart(ctx, ex, ey + wob, 30); }
    else if (what === 'music') { ctx.font = `900 ${D * 0.25}px sans-serif`; ctx.fillStyle = '#fff'; ctx.lineWidth = 8; ctx.strokeText('♪', ex, ey + wob); ctx.fillText('♪', ex, ey + wob); }
    ctx.restore();
  }
}

function star(ctx, x, y, r) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); }
function heart(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y + r * 0.8); ctx.bezierCurveTo(x - r * 1.4, y - r * 0.2, x - r * 0.6, y - r * 1.2, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.6, y - r * 1.2, x + r * 1.4, y - r * 0.2, x, y + r * 0.8); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); }
