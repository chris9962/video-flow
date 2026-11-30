// Đạo cụ và bối cảnh dựng bằng khối 3D + texture vẽ bằng canvas.
import * as THREE from 'three';

export const FONT = '"NQSub", "Segoe UI", sans-serif';

// ---------- tiện ích ----------
export function rng(seed) { let a = seed >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const col = c => new THREE.Color(c);
function shadeHex(h, k) { const c = new THREE.Color(h); if (k < 0) c.lerp(new THREE.Color('#2a1838'), -k); else c.lerp(new THREE.Color('#ffffff'), k); return '#' + c.getHexString(); }

function canvasTex(w, h, draw, opt = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (opt.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opt.repeat); }
  return t;
}
export function mat(color, o = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color: col(color ?? '#cccccc'), roughness: 0.85, metalness: 0 }, o));
}
function mesh(geo, m, cast = true, recv = true) { const x = new THREE.Mesh(geo, m); x.castShadow = cast; x.receiveShadow = recv; return x; }
function boxAt(w, h, d, m, x = 0, y = 0, z = 0) { const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y + h / 2, z); return b; }

// ---------- texture ----------
const TEX = {
  wood: (base = '#b07a4a') => canvasTex(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(7); for (let y = 0; y < h; y += 64) { for (let x = (y / 64 % 2) * 128; x < w + 256; x += 256) { g.fillStyle = shadeHex(base, (r() - 0.5) * 0.25); g.fillRect(x - 256, y, 254, 62); } g.fillStyle = shadeHex(base, -0.35); g.fillRect(0, y + 62, w, 2); } g.globalAlpha = 0.12; for (let i = 0; i < 300; i++) { g.fillStyle = r() > 0.5 ? '#000' : '#fff'; g.fillRect(r() * w, r() * h, 40 + r() * 80, 1); } }, { repeat: [1, 1] }),
  tile: (base = '#d9d4cc', grout = '#a9a39a', n = 4) => canvasTex(512, 512, (g, w, h) => { g.fillStyle = grout; g.fillRect(0, 0, w, h); const s = w / n, r = rng(3); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = shadeHex(base, (r() - 0.5) * 0.08); g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6); } }),
  checker: (a = '#e8e1d5', b = '#3b3b44') => canvasTex(256, 256, (g, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * 64, j * 64, 64, 64); } }),
  brick: (base = '#4f8f7c', mortar = '#3c6e60') => canvasTex(512, 512, (g, w, h) => { g.fillStyle = mortar; g.fillRect(0, 0, w, h); const r = rng(11), bh = 32, bw = 96; for (let y = 0, row = 0; y < h; y += bh, row++) for (let x = -(row % 2) * bw / 2; x < w; x += bw) { g.fillStyle = shadeHex(base, (r() - 0.5) * 0.16); g.fillRect(x + 3, y + 3, bw - 6, bh - 6); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 3, y + 3, bw - 6, 4); } }),
  stripesV: (a, b, n = 8) => canvasTex(256, 256, (g, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * w / n, 0, w / n + 1, h); } }),
  panel: (base = '#cfc6b8') => canvasTex(256, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = shadeHex(base, -0.15); g.fillRect(0, h * 0.62, w, 6); g.fillStyle = shadeHex(base, -0.08); g.fillRect(0, h * 0.62 + 6, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = shadeHex(base, -0.18); g.fillRect(x, h * 0.62, 3, h); } }),
  concrete: (base = '#8d8f96') => canvasTex(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},0.04)`; g.fillRect(r() * w, r() * h, 3, 3); } g.strokeStyle = shadeHex(base, -0.2); g.lineWidth = 3; for (let x = 0; x <= w; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(w, x); g.stroke(); } }),
  asphalt: () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#3a3a42'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.06})`; g.fillRect(r() * w, r() * h, 2, 2); } }),
  carpet: (base = '#a0484f') => canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(13); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(r() * w, r() * h, 2, 2); } }),
  shutter: (base = '#8c8a86') => canvasTex(256, 512, (g, w, h) => { for (let y = 0; y < h; y += 16) { const gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, shadeHex(base, 0.15)); gr.addColorStop(1, shadeHex(base, -0.25)); g.fillStyle = gr; g.fillRect(0, y, w, 16); } }),
  grass: () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5c9a45'; g.fillRect(0, 0, w, h); const r = rng(17); for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? 30 : 140},${r() > 0.5 ? 90 : 170},40,0.25)`; g.fillRect(r() * w, r() * h, 2, 5); } }),
};
export function texFor(name, color, color2) {
  switch (name) {
    case 'wood': return TEX.wood(color);
    case 'tile': return TEX.tile(color, color2);
    case 'bigtile': return TEX.tile(color, color2, 2);
    case 'checker': return TEX.checker(color, color2);
    case 'brick': return TEX.brick(color, color2 || shadeHex(color || '#4f8f7c', -0.25));
    case 'panel': return TEX.panel(color);
    case 'concrete': return TEX.concrete(color);
    case 'asphalt': return TEX.asphalt();
    case 'carpet': return TEX.carpet(color);
    case 'shutter': return TEX.shutter(color);
    case 'grass': return TEX.grass();
    case 'stripes': return TEX.stripesV(color || '#d9534f', color2 || '#f5f0e6');
    default: return null;
  }
}
function texMat(p, w, h, def = '#cccccc', tile = 1.0) {
  const t = p.tex ? texFor(p.tex, p.color, p.color2) : null;
  if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.max(1, w / (p.tileSize || tile)), Math.max(1, h / (p.tileSize || tile))); return mat('#ffffff', { map: t }); }
  return mat(p.color || def);
}

// chữ trên canvas
export function textCanvas(text, o = {}) {
  const lines = String(text).split('\n');
  const fs = o.fontSize || 120, pad = o.pad ?? fs * 0.35;
  const m = document.createElement('canvas').getContext('2d'); m.font = `${o.weight || 900} ${fs}px ${FONT}`;
  const tw = Math.max(...lines.map(l => m.measureText(l).width));
  const w = Math.ceil(o.w || tw + pad * 2), h = Math.ceil(o.h || lines.length * fs * 1.2 + pad * 2);
  return canvasTex(w, h, (g) => {
    if (o.bg) { g.fillStyle = o.bg; g.beginPath(); g.roundRect(0, 0, w, h, o.radius ?? fs * 0.15); g.fill(); }
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = fs * 0.08; g.beginPath(); g.roundRect(fs * 0.04, fs * 0.04, w - fs * 0.08, h - fs * 0.08, o.radius ?? fs * 0.15); g.stroke(); }
    g.font = `${o.weight || 900} ${fs}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const y = h / 2 + (i - (lines.length - 1) / 2) * fs * 1.2;
      if (o.stroke) { g.lineWidth = fs * 0.16; g.strokeStyle = o.stroke; g.lineJoin = 'round'; g.strokeText(l, w / 2, y); }
      if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = fs * 0.4; }
      g.fillStyle = o.fg || '#ffffff'; g.fillText(l, w / 2, y); g.shadowBlur = 0;
    });
  });
}

// ---------- phông 2D xa (vẽ tay, hơi nhoè) ----------
function backdropTex(kind, o) {
  const r = rng(hashStr(kind + (o.seed || 0)));
  return canvasTex(2048, 1024, (g, w, h) => {
    const night = o.night ?? kind.includes('night');
    const sky = g.createLinearGradient(0, 0, 0, h);
    if (night) { sky.addColorStop(0, '#141a3a'); sky.addColorStop(0.7, '#3a3466'); sky.addColorStop(1, '#6a4a6e'); }
    else { sky.addColorStop(0, o.skyTop || '#8ec5ef'); sky.addColorStop(0.75, o.skyBottom || '#dff0f7'); sky.addColorStop(1, '#f4ead6'); }
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    if (night) { for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,240,${0.3 + r() * 0.6})`; g.fillRect(r() * w, r() * h * 0.5, 2, 2); } g.fillStyle = '#f4f0d8'; g.beginPath(); g.arc(w * 0.78, h * 0.18, 46, 0, 7); g.fill(); }
    else { g.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 6; i++) { const x = r() * w, y = 80 + r() * 220, s = 60 + r() * 80; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + k * s * 0.55, y + Math.sin(k) * 14, s * (0.5 + r() * 0.3), 0, 7); g.fill(); } } }
    if (kind.startsWith('city')) {
      for (let layer = 0; layer < 2; layer++) {
        let x = -20; const base = h * (0.62 + layer * 0.1);
        while (x < w) {
          const bw = 90 + r() * 160, bh = (layer ? 140 : 240) + r() * (layer ? 160 : 260);
          const c = night ? (layer ? '#2a2846' : '#34325a') : (layer ? shadeHex('#9aa9c4', -0.1) : '#b9c6dc');
          g.fillStyle = c; g.fillRect(x, base - bh, bw, bh + h);
          for (let wy = base - bh + 18; wy < base - 10; wy += 30) for (let wx = x + 12; wx < x + bw - 16; wx += 26) { if (r() < (night ? 0.45 : 0.6)) { g.fillStyle = night ? `rgba(255,210,120,${0.5 + r() * 0.5})` : 'rgba(255,255,255,0.35)'; g.fillRect(wx, wy, 12, 16); } }
          x += bw + 6;
        }
      }
    } else if (kind.startsWith('hills')) {
      for (let layer = 0; layer < 3; layer++) { g.fillStyle = ['#a8c99a', '#86b277', '#6a9c5e'][layer]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 40) g.lineTo(x, h * (0.55 + layer * 0.1) + Math.sin(x / (200 + layer * 70) + layer) * 40 + Math.sin(x / 90) * 10); g.lineTo(w, h); g.fill(); }
    } else if (kind.startsWith('airport')) {
      g.fillStyle = '#9aa3ad'; g.fillRect(0, h * 0.72, w, h); g.fillStyle = '#c7ccd2'; g.fillRect(0, h * 0.7, w, 10);
      for (let i = 0; i < 4; i++) { const x = 200 + i * 480 + r() * 80, y = h * 0.66; g.fillStyle = '#f4f4f4'; g.beginPath(); g.ellipse(x, y, 150, 26, 0, 0, 7); g.fill(); g.fillStyle = '#d8dde3'; g.beginPath(); g.moveTo(x - 30, y); g.lineTo(x + 20, y + 60); g.lineTo(x + 50, y + 60); g.lineTo(x + 30, y); g.fill(); g.fillStyle = '#e74c3c'; g.beginPath(); g.moveTo(x - 140, y - 10); g.lineTo(x - 175, y - 70); g.lineTo(x - 135, y - 70); g.lineTo(x - 100, y - 10); g.fill(); }
    }
    g.filter = 'blur(2px)'; g.drawImage(g.canvas, 0, 0); g.filter = 'none';
  });
}

// tiền cảnh mờ (layer 1 trong bố cục 3 lớp)
function fgTex(kind, color) {
  return canvasTex(512, 1024, (g, w, h) => {
    g.filter = 'blur(14px)'; g.fillStyle = color || '#2a2230';
    if (kind === 'plant') { for (let i = 0; i < 9; i++) { g.save(); g.translate(w / 2, h); g.rotate(-0.9 + i * 0.22); g.beginPath(); g.ellipse(0, -h * 0.45, 46, h * 0.42, 0, 0, 7); g.fill(); g.restore(); } }
    else if (kind === 'pole') { g.fillRect(w * 0.38, 0, w * 0.24, h); }
    else if (kind === 'railing') { g.fillRect(0, h * 0.45, w, 40); for (let x = 20; x < w; x += 90) g.fillRect(x, h * 0.45, 24, h); }
    else if (kind === 'frame') { g.fillRect(0, 0, w * 0.22, h); g.fillRect(w * 0.78, 0, w * 0.22, h); }
    else { g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.4, h * 0.45, 0, 0, 7); g.fill(); }
    g.filter = 'none';
  });
}

// ---------- đạo cụ ----------
// Mỗi hàm nhận p (json) và trả Object3D. Gốc toạ độ: giữa đáy.
export const anim = []; // các đạo cụ có hoạt hoạ: {obj, fn(t)}

const B = {
  group(p, ctx) { const g = new THREE.Group(); for (const c of p.children || []) g.add(ctx.build(c)); return g; },

  floor(p) { const w = p.w || 12, d = p.d || 12; const m = mesh(new THREE.PlaneGeometry(w, d), texMat(p, w, d, '#9b8f84', p.tex === 'wood' ? 2.5 : 1.2), false, true); m.rotation.x = -Math.PI / 2; m.position.y = 0.001; const g = new THREE.Group(); g.add(m); return g; },

  wall(p) {
    const w = p.w || 8, h = p.h || 3.2, g = new THREE.Group();
    const m = mesh(new THREE.BoxGeometry(w, h, p.thick || 0.12), texMat(p, w, h, '#d8cbb5', p.tex === 'brick' ? 1.6 : 2)); m.position.y = h / 2; g.add(m);
    if (p.baseboard !== false) g.add(boxAt(w, 0.12, (p.thick || 0.12) + 0.04, mat(p.baseColor || shadeHex(p.color || '#d8cbb5', -0.4)), 0, 0, 0));
    if (p.trim) g.add(boxAt(w, 0.08, (p.thick || 0.12) + 0.04, mat(p.trim), 0, h * 0.58, 0));
    return g;
  },

  room(p, ctx) {
    const w = p.w || 8, d = p.d || 7, h = p.h || 3.2, g = new THREE.Group();
    g.add(B.floor({ w, d, tex: p.floorTex || 'wood', color: p.floorColor, color2: p.floorColor2 }));
    const wp = { h, tex: p.wallTex, color: p.wallColor || '#e3d6c2', color2: p.wallColor2, trim: p.trim };
    const back = B.wall({ ...wp, w }); back.position.z = -d / 2; g.add(back);
    if (p.left !== false) { const l = B.wall({ ...wp, w: d }); l.rotation.y = Math.PI / 2; l.position.x = -w / 2; g.add(l); }
    if (p.right !== false) { const r = B.wall({ ...wp, w: d }); r.rotation.y = -Math.PI / 2; r.position.x = w / 2; g.add(r); }
    if (p.ceiling) { const c = mesh(new THREE.PlaneGeometry(w, d), mat(p.ceilColor || '#efe9df'), false, false); c.rotation.x = Math.PI / 2; c.position.y = h; g.add(c); }
    return g;
  },

  box(p) { const [w, h, d] = p.size || [1, 1, 1]; const g = new THREE.Group(); const m = mesh(new THREE.BoxGeometry(w, h, d), texMat(p, w, h)); m.position.y = h / 2; if (p.emissive) { m.material.emissive = col(p.emissive); m.material.emissiveIntensity = p.glow ?? 1; } g.add(m); return g; },
  cyl(p) { const g = new THREE.Group(); const m = mesh(new THREE.CylinderGeometry(p.r ?? 0.3, p.r2 ?? p.r ?? 0.3, p.h || 1, 32), mat(p.color)); m.position.y = (p.h || 1) / 2; g.add(m); return g; },
  sphere(p) { const g = new THREE.Group(); const m = mesh(new THREE.SphereGeometry(p.r || 0.3, 32, 16), mat(p.color, p.emissive ? { emissive: col(p.emissive), emissiveIntensity: p.glow ?? 1 } : {})); m.position.y = p.r || 0.3; g.add(m); return g; },

  window(p) {
    const w = p.w || 1.6, h = p.h || 1.3, g = new THREE.Group(), fc = mat(p.frame || '#f2ede4');
    const y0 = p.y ?? 1.0;
    const glass = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: col(p.glow || '#fff3d6'), emissive: col(p.glow || '#fff3d6'), emissiveIntensity: p.intensity ?? 0.9, roughness: 1 }), false, false);
    glass.position.set(0, y0 + h / 2, 0.02); g.add(glass);
    if (p.blinds !== false) for (let y = 0; y < h; y += 0.11) { const s = boxAt(w * 0.98, 0.018, 0.01, mat('#ffffff', { emissive: col('#fff8e8'), emissiveIntensity: 0.25 }), 0, y0 + y, 0.035); s.castShadow = false; g.add(s); }
    const t = 0.07;
    g.add(boxAt(w + t * 2, t, 0.1, fc, 0, y0 + h, 0.04)); g.add(boxAt(w + t * 2, t, 0.18, fc, 0, y0 - t, 0.06));
    g.add(boxAt(t, h, 0.1, fc, -w / 2 - t / 2, y0, 0.04)); g.add(boxAt(t, h, 0.1, fc, w / 2 + t / 2, y0, 0.04));
    if (p.cross !== false) { g.add(boxAt(0.04, h, 0.06, fc, 0, y0, 0.05)); }
    if (p.light !== false) { const L = new THREE.PointLight(col(p.glow || '#ffe2b0'), p.lightIntensity ?? 3, p.lightDist ?? 5, 1.8); L.position.set(0, y0 + h / 2, 0.6); g.add(L); }
    return g;
  },

  door(p) {
    const w = p.w || 1.0, h = p.h || 2.1, g = new THREE.Group();
    g.add(boxAt(w, h, 0.06, mat(p.color || '#8a5a3a'), 0, 0, 0.03));
    g.add(boxAt(w + 0.16, 0.08, 0.1, mat(p.frame || '#efe6d8'), 0, h, 0.04));
    for (const s of [-1, 1]) g.add(boxAt(0.08, h, 0.1, mat(p.frame || '#efe6d8'), s * (w / 2 + 0.04), 0, 0.04));
    const k = mesh(new THREE.SphereGeometry(0.04, 12, 8), mat('#e0c060', { metalness: 0.6, roughness: 0.3 })); k.position.set(w * 0.36, h * 0.48, 0.1); g.add(k);
    if (p.window) { const gl = mesh(new THREE.PlaneGeometry(w * 0.5, h * 0.25), mat('#cfe8ff', { emissive: col(p.glow || '#cfe8ff'), emissiveIntensity: 0.6 }), false); gl.position.set(0, h * 0.72, 0.07); g.add(gl); }
    return g;
  },

  counter(p) {
    const w = p.w || 2.2, h = p.h || 1.0, d = p.d || 0.6, g = new THREE.Group();
    g.add(boxAt(w, h - 0.06, d, mat(p.color || '#8a5a3a')));
    g.add(boxAt(w + 0.1, 0.06, d + 0.1, mat(p.top || '#e9e2d6'), 0, h - 0.06, 0));
    g.add(boxAt(w * 0.96, 0.04, 0.01, mat(shadeHex(p.color || '#8a5a3a', -0.3)), 0, h * 0.5, d / 2 + 0.005));
    return g;
  },
  desk(p) { return B.table({ ...p, h: p.h || 0.78, w: p.w || 1.4, d: p.d || 0.7 }); },
  table(p) {
    const w = p.w || 1.2, h = p.h || 0.75, d = p.d || 0.8, g = new THREE.Group(), m = mat(p.color || '#a0703f');
    g.add(boxAt(w, 0.05, d, m, 0, h - 0.05, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(boxAt(0.05, h - 0.05, 0.05, m, sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06)));
    return g;
  },
  chair(p) { const g = new THREE.Group(), m = mat(p.color || '#c0392b'); g.add(boxAt(0.45, 0.05, 0.45, m, 0, 0.45, 0)); g.add(boxAt(0.45, 0.5, 0.05, m, 0, 0.5, -0.2)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(boxAt(0.04, 0.45, 0.04, mat('#333'), sx * 0.19, 0, sz * 0.19)); return g; },
  bench(p) { const w = p.w || 1.8, g = new THREE.Group(), m = mat(p.color || '#9a6a3f'); g.add(boxAt(w, 0.06, 0.45, m, 0, 0.42, 0)); for (const s of [-1, 1]) g.add(boxAt(0.06, 0.42, 0.4, mat('#3a3a44'), s * (w / 2 - 0.1), 0, 0)); return g; },
  steps(p) { const w = p.w || 3, n = p.n || 2, g = new THREE.Group(); for (let i = 0; i < n; i++) g.add(boxAt(w, 0.18, (p.d || 0.35) * (n - i), texMat(p, w, 0.2, '#b9b2a6'), 0, i * 0.18, (p.d || 0.35) * i / 2)); return g; },

  shelf(p) {
    const w = p.w || 1.6, h = p.h || 2.0, d = p.d || 0.4, g = new THREE.Group(), m = mat(p.color || '#7d5a3c'), r = rng(hashStr(p.id || 'shelf') + (p.seed || 0));
    g.add(boxAt(w, h, 0.03, m, 0, 0, -d / 2)); for (const s of [-1, 1]) g.add(boxAt(0.04, h, d, m, s * w / 2, 0, 0));
    const levels = p.levels || 4, cols = p.goods || ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#9b59b6', '#e67e22', '#ecf0f1', '#1abc9c'];
    for (let i = 0; i < levels; i++) {
      const y = 0.1 + i * (h - 0.1) / levels; g.add(boxAt(w, 0.03, d, m, 0, y, 0));
      let x = -w / 2 + 0.06; while (x < w / 2 - 0.12) { const bw = 0.08 + r() * 0.14, bh = 0.12 + r() * ((h - 0.1) / levels - 0.18); const b = boxAt(bw, bh, d * 0.6, mat(cols[Math.floor(r() * cols.length)]), x + bw / 2, y + 0.03, 0); b.castShadow = false; g.add(b); x += bw + 0.02; }
    }
    return g;
  },

  sign(p) {
    const t = textCanvas(p.text || 'SHOP', { fontSize: 140, fg: p.fg || '#ffffff', bg: p.bg ?? '#c0392b', border: p.border, stroke: p.stroke, glow: p.glowText });
    const asp = t.image.width / t.image.height, h = p.h || (p.w ? p.w / asp : 0.5), w = p.w || h * asp, g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ map: t, transparent: !p.bg, alphaTest: p.bg ? 0 : 0.05, roughness: 0.8 });
    if (p.glow) { m.emissive = col('#ffffff'); m.emissiveMap = t; m.emissiveIntensity = p.glow; }
    const pl = mesh(new THREE.PlaneGeometry(w, h), m, false, true); pl.position.set(0, (p.y ?? 2.4) + h / 2, 0.03); g.add(pl);
    if (p.board) g.add(boxAt(w + 0.1, h + 0.1, 0.05, mat(p.board), 0, (p.y ?? 2.4) - 0.05, 0));
    return g;
  },
  board(p) { // bảng phấn/bảng trắng có chữ
    const t = textCanvas(p.text || '', { w: 1600, h: 900, fontSize: p.fontSize || 120, fg: p.fg || '#f5f1e0', bg: p.bg || '#2f5a3f', radius: 10 });
    const w = p.w || 2.4, h = w * 900 / 1600, g = new THREE.Group();
    g.add(boxAt(w + 0.12, h + 0.12, 0.05, mat(p.frame || '#8a5a3a'), 0, (p.y ?? 1.0) - 0.06, 0));
    const pl = mesh(new THREE.PlaneGeometry(w, h), mat('#ffffff', { map: t, emissive: col('#ffffff'), emissiveMap: t, emissiveIntensity: p.glow ?? 0.15 }), false); pl.position.set(0, (p.y ?? 1.0) + h / 2, 0.03); g.add(pl);
    g.userData.setText = v => { const nt = textCanvas(v, { w: 1600, h: 900, fontSize: p.fontSize || 120, fg: p.fg || '#f5f1e0', bg: p.bg || '#2f5a3f', radius: 10 }); pl.material.map = nt; pl.material.emissiveMap = nt; pl.material.needsUpdate = true; };
    return g;
  },
  screen(p) { // bảng điện tử / màn hình phát sáng
    const t = textCanvas(p.text || '00:00', { fontSize: p.fontSize || 160, fg: p.fg || '#ff5a3a', bg: p.bg || '#16161c', radius: 12, glow: p.fg || '#ff5a3a', w: p.pxW, h: p.pxH });
    const asp = t.image.width / t.image.height, h = p.h || 0.5, w = p.w || h * asp, g = new THREE.Group();
    g.add(boxAt(w + 0.08, h + 0.08, 0.08, mat('#24242c'), 0, (p.y ?? 2.0) - 0.04, -0.03));
    const pl = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissive: col('#ffffff'), emissiveMap: t, emissiveIntensity: p.glow ?? 1.2 }), false); pl.position.set(0, (p.y ?? 2.0) + h / 2, 0.02); g.add(pl);
    g.userData.setText = v => { const nt = textCanvas(v, { fontSize: p.fontSize || 160, fg: p.fg || '#ff5a3a', bg: p.bg || '#16161c', radius: 12, glow: p.fg || '#ff5a3a', w: t.image.width, h: t.image.height }); pl.material.map = nt; pl.material.emissiveMap = nt; pl.material.needsUpdate = true; };
    return g;
  },
  poster(p) {
    const r = rng(hashStr(p.id || 'poster') + (p.seed || 0)), c1 = p.color || ['#e74c3c', '#3498db', '#f39c12', '#16a085', '#8e44ad'][Math.floor(r() * 5)];
    const t = canvasTex(300, 420, (g, w, h) => { g.fillStyle = c1; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(w / 2, h * 0.4, 70, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(30, h * 0.72, w - 60, 22); g.fillRect(60, h * 0.82, w - 120, 16); if (p.text) { g.fillStyle = '#fff'; g.font = `900 54px ${FONT}`; g.textAlign = 'center'; g.fillText(p.text, w / 2, h * 0.16); } });
    const w = p.w || 0.6, h = w * 1.4, g = new THREE.Group(); const m = mesh(new THREE.PlaneGeometry(w, h), mat('#fff', { map: t }), false); m.position.set(0, (p.y ?? 1.3) + h / 2, 0.02); g.add(m); return g;
  },
  clock(p) {
    const g = new THREE.Group(), y = p.y ?? 2.3, R = p.r || 0.3;
    const face = mesh(new THREE.CylinderGeometry(R, R, 0.05, 40), mat('#fafafa')); face.rotation.x = Math.PI / 2; face.position.set(0, y, 0.03); g.add(face);
    const rim = mesh(new THREE.TorusGeometry(R, 0.035, 8, 40), mat(p.color || '#333')); rim.position.set(0, y, 0.05); g.add(rim);
    const hh = boxAt(0.03, R * 0.55, 0.01, mat('#222'), 0, 0, 0), mm = boxAt(0.02, R * 0.85, 0.01, mat('#222'), 0, 0, 0);
    const ph = new THREE.Group(), pm = new THREE.Group(); ph.add(hh); pm.add(mm); ph.position.set(0, y, 0.07); pm.position.set(0, y, 0.08); g.add(ph, pm);
    const speed = p.speed ?? 1; anim.push({ fn: t => { pm.rotation.z = -t * speed * 0.6; ph.rotation.z = -t * speed * 0.05 - 1; } });
    return g;
  },

  lamp(p) {
    const g = new THREE.Group(), c = p.color || '#ffd9a0', kind = p.kind || 'ceiling';
    const L = new THREE.PointLight(col(c), p.intensity ?? 12, p.dist ?? 8, 1.6); L.castShadow = !!p.shadow; if (L.castShadow) { L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.002; }
    const glowM = new THREE.MeshStandardMaterial({ color: col(c), emissive: col(c), emissiveIntensity: p.glow ?? 3 });
    if (kind === 'ceiling') { const y = p.y ?? 3.0; g.add(boxAt(0.02, 0.5, 0.02, mat('#222'), 0, y - 0.5, 0)); const sh = mesh(new THREE.ConeGeometry(0.28, 0.25, 24, 1, true), mat(p.shade || '#2f3640', { side: THREE.DoubleSide })); sh.position.y = y - 0.55; g.add(sh); const b = mesh(new THREE.SphereGeometry(0.08, 12, 8), glowM, false); b.position.y = y - 0.66; g.add(b); L.position.y = y - 0.75; }
    else if (kind === 'street') { const y = p.y ?? 4.2; g.add(boxAt(0.1, y, 0.1, mat('#2e3440'))); g.add(boxAt(0.8, 0.07, 0.07, mat('#2e3440'), 0.35, y - 0.07, 0)); const b = boxAt(0.36, 0.1, 0.22, glowM, 0.7, y - 0.17, 0); b.castShadow = false; g.add(b); L.position.set(0.7, y - 0.4, 0); }
    else if (kind === 'tube') { const y = p.y ?? 3.0; const b = boxAt(p.len || 1.4, 0.06, 0.12, glowM, 0, y - 0.1, 0); b.castShadow = false; g.add(b); L.position.y = y - 0.4; }
    else { const y = p.y ?? 1.0; const b = mesh(new THREE.SphereGeometry(0.1, 16, 8), glowM, false); b.position.y = y; g.add(b); L.position.y = y; }
    g.add(L); g.userData.light = L; g.userData.glowMat = glowM; g.userData.base = { i: L.intensity, g: glowM.emissiveIntensity };
    if (p.flicker) anim.push({ fn: t => { const f = (Math.sin(t * 37) * Math.sin(t * 13.3) > 0.6) ? 0.3 : 1; L.intensity = g.userData.base.i * f * (g.userData.dim ?? 1); glowM.emissiveIntensity = g.userData.base.g * f * (g.userData.dim ?? 1); } });
    return g;
  },
  light(p) {
    const g = new THREE.Group(); let L;
    if (p.kind === 'spot') { L = new THREE.SpotLight(col(p.color || '#fff'), p.intensity ?? 30, p.dist ?? 12, THREE.MathUtils.degToRad(p.angle || 30), p.penumbra ?? 0.6, 1.5); L.target.position.set(...(p.target || [0, 0, 0])); g.add(L.target); }
    else L = new THREE.PointLight(col(p.color || '#fff'), p.intensity ?? 10, p.dist ?? 8, 1.6);
    L.position.y = p.y ?? 2.5; L.castShadow = !!p.shadow; g.add(L); g.userData.light = L; g.userData.base = { i: L.intensity }; return g;
  },

  awning(p) {
    const w = p.w || 3, d = p.d || 1.0, y = p.y ?? 2.6, g = new THREE.Group();
    const t = TEX.stripesV(p.color || '#d9534f', p.color2 || '#f5f0e6', Math.round(w * 4));
    const m = mesh(new THREE.PlaneGeometry(w, d), mat('#fff', { map: t, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2 + 0.45; m.position.set(0, y, d / 2 * Math.cos(0.45)); g.add(m);
    const val = canvasTex(512, 64, (c, W, H) => { const n = Math.round(w * 4); for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? (p.color2 || '#f5f0e6') : (p.color || '#d9534f'); c.beginPath(); c.moveTo(i * W / n, 0); c.lineTo((i + 1) * W / n, 0); c.lineTo((i + 1) * W / n, H * 0.55); c.arc((i + 0.5) * W / n, H * 0.55, W / n / 2, 0, Math.PI); c.fill(); } });
    const v = mesh(new THREE.PlaneGeometry(w, 0.22), mat('#fff', { map: val, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide })); v.position.set(0, y - d * Math.sin(0.45) - 0.11, d * Math.cos(0.45)); g.add(v);
    return g;
  },
  shopfront(p, ctx) { // mặt tiền tiệm: tường + mái hiên + cửa cuốn/kính + kệ hàng + biển
    const w = p.w || 5, h = p.h || 3.6, g = new THREE.Group();
    g.add(B.wall({ w, h, tex: p.wallTex || 'brick', color: p.wallColor || '#e9e2d2', color2: p.wallColor2 }));
    const open = mesh(new THREE.PlaneGeometry(w * 0.7, 2.3), mat('#fff3dc', { emissive: col(p.glow || '#ffe8bf'), emissiveIntensity: p.inside ?? 0.35 }), false); open.position.set(0, 1.15, 0.07); g.add(open);
    const sh = B.shelf({ w: w * 0.62, h: 2.0, d: 0.3, id: (p.id || 'shop') + 's' }); sh.position.set(0, 0, 0.22); sh.scale.z = 0.5; g.add(sh);
    if (p.shutter) { const s = boxAt(w * 0.72, 2.3 * p.shutter, 0.04, mat('#fff', { map: TEX.shutter() }), 0, 2.3 * (1 - p.shutter), 0.12); g.add(s); }
    const aw = B.awning({ w: w * 0.85, y: 2.55, color: p.awning || '#d9534f', color2: p.awning2 }); aw.position.z = 0.05; g.add(aw);
    if (p.name) { const s = B.sign({ text: p.name, h: 0.5, y: 2.95, bg: p.signBg || '#2d5aa0', fg: p.signFg || '#fff', glow: 0.4 }); s.position.z = 0.08; g.add(s); }
    const L = new THREE.PointLight(col(p.glow || '#ffd7a0'), p.lightIntensity ?? 4, 6, 1.8); L.position.set(0, 2.0, 1.2); g.add(L); g.userData.light = L; g.userData.base = { i: L.intensity };
    return g;
  },

  building(p) {
    const w = p.w || 4, h = p.h || 8, d = p.d || 4, g = new THREE.Group(), night = p.night, r = rng(hashStr(p.id || 'b') + (p.seed || 3));
    const base = p.color || ['#d98f6a', '#7fb3c8', '#e6c66a', '#9b8ec9', '#86b98a'][Math.floor(r() * 5)];
    const t = canvasTex(256, 512, (c, W, H) => { c.fillStyle = base; c.fillRect(0, 0, W, H); const cols = Math.max(2, Math.round(w / 1.1)), rows = Math.max(2, Math.round(h / 1.4)); for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const x = (i + 0.2) * W / cols, y = (j + 0.25) * H / rows; const lit = night ? r() < (p.lit ?? 0.5) : false; c.fillStyle = lit ? '#ffd88a' : (night ? '#2b2d45' : '#a9cde6'); c.fillRect(x, y, W / cols * 0.6, H / rows * 0.5); c.fillStyle = shadeHex(base, -0.3); c.fillRect(x - 2, y + H / rows * 0.5, W / cols * 0.6 + 4, 4); } });
    const m = mesh(new THREE.BoxGeometry(w, h, d), [mat(base), mat(base), mat(shadeHex(base, -0.2)), mat(base), mat('#fff', { map: t, emissive: col(night ? '#ffffff' : '#000000'), emissiveMap: night ? t : null, emissiveIntensity: night ? 0.6 : 0 }), mat(base)]);
    m.position.y = h / 2; g.add(m);
    g.add(boxAt(w + 0.2, 0.25, d + 0.2, mat(shadeHex(base, -0.25)), 0, h, 0));
    return g;
  },
  street(p) {
    const len = p.len || 30, w = p.w || 7, g = new THREE.Group();
    const road = mesh(new THREE.PlaneGeometry(len, w), mat('#fff', { map: Object.assign(TEX.asphalt(), {}) }), false); road.rotation.x = -Math.PI / 2; g.add(road);
    for (let x = -len / 2 + 1; x < len / 2; x += 3) { const l = mesh(new THREE.PlaneGeometry(1.4, 0.15), mat('#f1e6b0'), false); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.005, 0); g.add(l); }
    for (const s of [-1, 1]) { const sw = boxAt(len, 0.15, p.sidewalk || 3, texMat({ tex: 'bigtile', color: '#c9c2b6', color2: '#a19a8e' }, len, 3), 0, 0, s * (w / 2 + (p.sidewalk || 3) / 2)); g.add(sw); g.add(boxAt(len, 0.17, 0.15, mat('#e8e2d6'), 0, 0, s * (w / 2 + 0.07))); }
    return g;
  },
  tree(p) { const g = new THREE.Group(), s = p.size || 1; g.add(boxAt(0.18 * s, 1.6 * s, 0.18 * s, mat('#6b4a2f'))); const c = p.color || '#4f9a4a'; for (const [x, y, z, r] of [[0, 2.2, 0, 0.9], [0.5, 1.9, 0.2, 0.6], [-0.5, 2.0, -0.1, 0.65], [0.1, 2.7, 0.1, 0.6]]) { const b = mesh(new THREE.SphereGeometry(r * s, 16, 12), mat(shadeHex(c, (x) * 0.1))); b.position.set(x * s, y * s, z * s); g.add(b); } return g; },
  plant(p) { const g = new THREE.Group(), s = p.size || 1; g.add(mesh(new THREE.CylinderGeometry(0.2 * s, 0.15 * s, 0.4 * s, 16), mat(p.pot || '#c0643f'))); g.children[0].position.y = 0.2 * s; for (let i = 0; i < 7; i++) { const l = mesh(new THREE.SphereGeometry(0.2 * s, 10, 8), mat(p.color || '#3f8f4a')); l.scale.set(0.6, 1.6, 0.4); l.position.set(Math.sin(i * 0.9) * 0.18 * s, 0.7 * s, Math.cos(i * 0.9) * 0.12 * s); l.rotation.z = Math.sin(i * 0.9) * 0.6; g.add(l); } return g; },
  car(p) { const g = new THREE.Group(), c = p.color || '#e74c3c'; g.add(boxAt(3.6, 0.7, 1.6, mat(c), 0, 0.3, 0)); g.add(boxAt(2.0, 0.6, 1.4, mat(shadeHex(c, -0.1)), -0.2, 1.0, 0)); const gl = boxAt(2.05, 0.4, 1.42, mat('#9fd0ee', { emissive: col('#335577'), emissiveIntensity: 0.2 }), -0.2, 1.08, 0); g.add(gl); for (const sx of [-1.15, 1.15]) for (const sz of [-0.8, 0.8]) { const wh = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 20), mat('#222')); wh.rotation.x = Math.PI / 2; wh.position.set(sx, 0.33, sz); g.add(wh); } return g; },
  airplane(p) {
    const g = new THREE.Group(), s = p.size || 1, c = p.color || '#f4f4f4', ac = p.accent || '#d63c3c';
    const body = mesh(new THREE.CylinderGeometry(1.3 * s, 1.3 * s, 22 * s, 24), mat(c)); body.rotation.z = Math.PI / 2; body.position.y = 2.6 * s; g.add(body);
    const nose = mesh(new THREE.SphereGeometry(1.3 * s, 24, 16), mat(c)); nose.scale.set(1.8, 1, 1); nose.position.set(11 * s, 2.6 * s, 0); g.add(nose);
    const stripe = mesh(new THREE.CylinderGeometry(1.31 * s, 1.31 * s, 22 * s, 24, 1, true, 1.2, 0.5), mat(ac)); stripe.rotation.z = Math.PI / 2; stripe.position.y = 2.6 * s; g.add(stripe);
    g.add(boxAt(4 * s, 0.25 * s, 18 * s, mat('#d9dde2'), 0, 2.0 * s, 0));
    const tail = boxAt(2.4 * s, 3.2 * s, 0.25 * s, mat(ac), -10 * s, 3.2 * s, 0); g.add(tail);
    for (let i = 0; i < 14; i++) { const w = mesh(new THREE.CircleGeometry(0.18 * s, 12), mat('#2c3e50'), false); w.position.set(-8 * s + i * 1.2 * s, 3.1 * s, 1.31 * s); g.add(w); }
    for (const z of [-4, 4]) { const e = mesh(new THREE.CylinderGeometry(0.6 * s, 0.6 * s, 2.2 * s, 16), mat('#bfc5cc')); e.rotation.z = Math.PI / 2; e.position.set(1 * s, 1.5 * s, z * s); g.add(e); }
    for (const x of [8, -2]) { g.add(boxAt(0.2 * s, 1.3 * s, 0.2 * s, mat('#333'), x * s, 0, 0)); }
    return g;
  },
  conveyor(p) {
    const len = p.len || 6, g = new THREE.Group();
    g.add(boxAt(len, 0.55, 1.0, mat(p.color || '#7f8c8d')));
    const bt = canvasTex(512, 64, (c, W, H) => { c.fillStyle = '#2b2b30'; c.fillRect(0, 0, W, H); c.fillStyle = '#3a3a42'; for (let x = 0; x < W; x += 32) c.fillRect(x, 0, 4, H); }); bt.wrapS = THREE.RepeatWrapping; bt.repeat.set(len, 1);
    const belt = mesh(new THREE.PlaneGeometry(len, 0.8), mat('#fff', { map: bt }), false); belt.rotation.x = -Math.PI / 2; belt.position.y = 0.56; g.add(belt);
    const speed = p.speed ?? 0.6, bags = [], r = rng(hashStr(p.id || 'conv'));
    const n = p.bags ?? 0; for (let i = 0; i < n; i++) { const b = B.suitcase({ color: ['#c0392b', '#8e44ad', '#16a085', '#2c3e50', '#f39c12'][Math.floor(r() * 5)] }); b.rotation.y = Math.PI / 2; b.position.y = 0.56; g.add(b); bags.push(b); }
    const startT = p.startAt ?? 0;
    anim.push({ fn: t => { const tt = Math.max(0, t - startT); bt.offset.x = -tt * speed / len * len; bags.forEach((b, i) => { const x = ((tt * speed + i * len / Math.max(1, n)) % len) - len / 2; b.position.x = x; b.visible = t >= startT; }); } });
    return g;
  },
  suitcase(p) { const g = new THREE.Group(); g.add(boxAt(0.45, 0.6, 0.22, mat(p.color || '#8e44ad'))); g.add(boxAt(0.2, 0.08, 0.04, mat('#222'), 0, 0.6, 0)); return g; },
  speaker(p) { const g = new THREE.Group(); g.add(boxAt(0.4, 0.4, 0.25, mat(p.color || '#d8d8d8'), 0, p.y ?? 2.5, 0)); const gr = mesh(new THREE.CircleGeometry(0.14, 24), mat('#555'), false); gr.position.set(0, (p.y ?? 2.5) + 0.2, 0.13); g.add(gr); return g; },
  waves(p) { // vòng sóng âm lan ra, dùng cho loa, chuông
    const g = new THREE.Group(), n = 4, rings = [];
    for (let i = 0; i < n; i++) { const r = mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 48), new THREE.MeshBasicMaterial({ color: col(p.color || '#ffffff'), transparent: true }), false, false); r.position.y = p.y ?? 2.5; g.add(r); rings.push(r); }
    const sp = p.speed ?? 0.8; anim.push({ fn: t => { rings.forEach((r, i) => { const k = ((t * sp + i / n) % 1); r.scale.setScalar(0.4 + k * (p.size || 2.2)); r.material.opacity = (1 - k) * 0.85 * (g.userData.on ?? 1); }); } });
    return g;
  },
  label(p) { // chữ nổi (billboard), dùng cho chú thích như "BÊN TRONG TAI ↓"
    const t = textCanvas(p.text || '', { fontSize: p.fontSize || 120, fg: p.fg || '#ffffff', stroke: p.stroke ?? '#1c1a21', bg: p.bg });
    const asp = t.image.width / t.image.height, h = p.h || 0.4, g = new THREE.Group();
    const m = mesh(new THREE.PlaneGeometry(h * asp, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), false, false); m.position.y = p.y ?? 2; m.renderOrder = 10; g.add(m); g.userData.billboard = m; return g;
  },
  mirror(p) { // gương kiểu hoạt hình: mặt xanh nhạt + vệt sáng chéo
    const w = p.w || 0.9, h = p.h || 1.6, y = p.y ?? 0.5, g = new THREE.Group();
    const t = canvasTex(256, 456, (c, W, H) => { const gr = c.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#d7eef5'); gr.addColorStop(1, '#9cc7d6'); c.fillStyle = gr; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,0.7)'; for (const [o, k] of [[0.15, 0.12], [0.38, 0.05], [0.62, 0.09]]) { c.beginPath(); c.moveTo(W * o, H); c.lineTo(W * (o + k), H); c.lineTo(W * (o + k + 0.55), 0); c.lineTo(W * (o + 0.55), 0); c.closePath(); c.fill(); } });
    g.add(boxAt(w + 0.12, h + 0.12, 0.05, mat(p.frame || '#c9a227', { metalness: 0.4, roughness: 0.4 }), 0, y - 0.06, 0));
    const m = mesh(new THREE.PlaneGeometry(w, h), mat('#ffffff', { map: t, emissive: col('#ffffff'), emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.2 }), false); m.position.set(0, y + h / 2, 0.03); g.add(m);
    return g;
  },
  elevator(p) {
    const w = p.w || 1.3, h = p.h || 2.3, g = new THREE.Group(), metal = mat(p.color || '#b8bec6', { metalness: 0.5, roughness: 0.35 });
    const cab = canvasTex(256, 448, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#f4e3bd'); gr.addColorStop(1, '#b89a6a'); c.fillStyle = gr; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(80,50,20,0.25)'; for (let x = 0; x < W; x += 64) c.fillRect(x, 0, 3, H * 0.8); c.fillStyle = '#d9c9a5'; c.fillRect(0, H * 0.8, W, H * 0.2); c.fillStyle = '#8a8f96'; c.fillRect(10, H * 0.52, W - 20, 10); c.fillStyle = 'rgba(255,255,230,0.9)'; c.fillRect(W * 0.2, 6, W * 0.6, 10); });
    const inside = mesh(new THREE.PlaneGeometry(w, h), mat('#ffffff', { map: cab, emissive: col('#ffffff'), emissiveMap: cab, emissiveIntensity: 0.35 }), false); inside.position.set(0, h / 2, 0.005); g.add(inside);
    const doors = []; for (const s of [-1, 1]) { const d = boxAt(w / 2, h, 0.05, metal, s * w / 4, 0, 0.04); g.add(d); doors.push(d); const ln = boxAt(0.015, h * 0.96, 0.01, mat('#ffffff', { emissive: col('#ffffff'), emissiveIntensity: 0.2 }), s * w / 4 - s * w / 8, h * 0.02, 0.07); d.add(ln); ln.position.set(-s * w / 8 + s * 0.04, 0, 0.03); }
    const fr = mat(p.frame || '#6d7480', { metalness: 0.4, roughness: 0.4 });
    g.add(boxAt(w + 0.3, 0.15, 0.14, fr, 0, h, 0.05)); for (const s of [-1, 1]) g.add(boxAt(0.15, h, 0.14, fr, s * (w / 2 + 0.075), 0, 0.05));
    let disp = null;
    const mk = (txt) => textCanvas(txt, { w: 400, h: 200, fontSize: 130, fg: '#ff5a3a', bg: '#141418', radius: 16, glow: '#ff5a3a' });
    disp = mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshStandardMaterial({ map: mk(p.floor ?? '20'), emissive: col('#ffffff'), emissiveMap: null, emissiveIntensity: 0 }), false); disp.material.emissiveMap = disp.material.map; disp.material.emissiveIntensity = 1.2; disp.position.set(0, h + 0.38, 0.06); g.add(disp);
    g.add(boxAt(0.68, 0.38, 0.04, mat('#24242c'), 0, h + 0.19, 0.02));
    const btn = boxAt(0.12, 0.3, 0.03, mat('#9aa1aa'), w / 2 + 0.3, 1.0, 0.03); g.add(btn);
    const bl = mesh(new THREE.CircleGeometry(0.035, 16), mat('#ffcf5a', { emissive: col('#ffb020'), emissiveIntensity: 1.5 }), false); bl.position.set(w / 2 + 0.3, 1.2, 0.05); g.add(bl);
    g.userData.setOpen = u => { doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (w / 4 + u * w * 0.46); }); };
    g.userData.setText = v => { disp.material.map.dispose(); disp.material.map = mk(String(v)); disp.material.emissiveMap = disp.material.map; disp.material.needsUpdate = true; };
    return g;
  },
  papers(p) { // chồng đơn
    const g = new THREE.Group(), n = p.n || 14, r = rng(hashStr(p.id || 'pp'));
    for (let i = 0; i < n; i++) { const s = boxAt(0.42, 0.03, 0.3, mat(i % 3 ? '#fbfaf5' : '#efe9d8'), (r() - 0.5) * 0.06, i * 0.032, (r() - 0.5) * 0.05); s.rotation.y = (r() - 0.5) * 0.4; g.add(s); }
    return g;
  },

  backdrop(p) {
    const t = backdropTex(p.kind || 'city', p), w = p.w || 60, h = p.h || w / 2;
    const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, fog: false }), false, false); m.position.y = h / 2 + (p.y ?? -2); const g = new THREE.Group(); g.add(m); return g;
  },
  fg(p) { const t = fgTex(p.kind || 'plant', p.color), h = p.h || 2.5; const m = mesh(new THREE.PlaneGeometry(h / 2, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false }), false, false); m.position.y = h / 2 + (p.y ?? 0); const g = new THREE.Group(); g.add(m); g.userData.billboard = m; return g; },
};

export function buildProp(p, ctx) {
  const f = B[p.type];
  if (!f) { console.warn('Không có loại đạo cụ: ' + p.type); return new THREE.Group(); }
  const o = f(p, ctx);
  const [x = 0, y = 0, z = 0] = p.pos || [];
  o.position.set(x, y, z);
  if (p.rot !== undefined) { if (Array.isArray(p.rot)) o.rotation.set(...p.rot.map(THREE.MathUtils.degToRad)); else o.rotation.y = THREE.MathUtils.degToRad(p.rot); }
  if (p.scale) { if (Array.isArray(p.scale)) o.scale.set(...p.scale); else o.scale.setScalar(p.scale); }
  if (p.hidden) o.visible = false;
  o.userData.def = p;
  return o;
}
export const PROP_TYPES = Object.keys(B);
