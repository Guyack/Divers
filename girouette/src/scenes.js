// Paysages dessinés : la manche à air de l'accueil et la scène de l'échelle de Beaufort.
import { el, animer, estNuit } from './dom.js';

const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const pente = (x, l, h, base, amp, phase) => h * base - Math.sin((x / l) * 3.1 + phase) * h * amp;

function colline(c, l, h, base, amp, phase, couleur) {
  c.fillStyle = couleur; c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= l + 8; x += 8) c.lineTo(x, pente(x, l, h, base, amp, phase));
  c.lineTo(l + 8, h); c.fill();
}
function nuage(c, x, y, r, couleur) {
  c.fillStyle = couleur; c.beginPath();
  for (const [dx, dy, k] of [[-1.3, 0.15, 0.6], [-0.5, -0.2, 0.85], [0.45, -0.05, 0.75], [1.2, 0.2, 0.5]]) { c.moveTo(x + dx * r + k * r, y + dy * r); c.arc(x + dx * r, y + dy * r, k * r, 0, 7); }
  c.fill();
  c.fillRect(x - 1.5 * r, y + 0.2 * r, 2.9 * r, 0.5 * r);
}
function ciel(c, l, h, haut, bas) {
  const g = c.createLinearGradient(0, 0, 0, h * 0.8); g.addColorStop(0, haut); g.addColorStop(1, bas);
  c.fillStyle = g; c.fillRect(0, 0, l, h);
}

/** Manche à air : les `pleines` premières bandes sont gonflées, les autres pendent. */
function manche(c, x, y, L, pleines, t) {
  const n = 5, seg = L / n; let px = x, py = y;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    pts.push([px, py]);
    const gonfle = borne(pleines - i), onde = Math.sin(t * 5 - i * 1.1) * (0.03 + 0.05 * gonfle) * (i + 1) * 0.6;
    const a = 1.42 - gonfle * 1.36 + onde + (pleines ? 0 : Math.sin(t * 1.3) * 0.05);
    px += Math.cos(a) * seg; py += Math.sin(a) * seg;
  }
  const bord = pts.map(([a, b], i) => {
    const [p, q] = [pts[Math.max(0, i - 1)], pts[Math.min(n, i + 1)]], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const plein = borne(pleines - i + 1), r = L * (0.135 - 0.014 * i) * (0.55 + 0.45 * plein);
    return [a, b, (-(q[1] - p[1]) / d) * r, ((q[0] - p[0]) / d) * r];
  });
  for (let i = 0; i < n; i++) {
    const [a, b, u, v] = bord[i], [d, e, f, g] = bord[i + 1], rouge = i % 2 === 0;
    const quad = (k0, k1, couleur) => {
      c.fillStyle = couleur; c.beginPath();
      c.moveTo(a + u * k0, b + v * k0); c.lineTo(d + f * k0, e + g * k0); c.lineTo(d + f * k1, e + g * k1); c.lineTo(a + u * k1, b + v * k1); c.closePath(); c.fill();
    };
    quad(-1, 1, rouge ? '#e2452a' : '#fffdf6');
    quad(0.25, 1, rouge ? '#b8321a' : '#dbe7e2');
    quad(-0.75, -0.5, rouge ? '#f47c62' : '#ffffff');
  }
  const [a, b, u, v] = bord[0];
  c.strokeStyle = '#0f2f38'; c.lineWidth = L * 0.022; c.beginPath(); c.ellipse(a, b, L * 0.03, Math.hypot(u, v), Math.atan2(v, u) - Math.PI / 2, 0, 7); c.stroke();
}

export function sceneManche(lirePleines) {
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  let pleines = lirePleines();
  animer(canvas, (c, l, h, t, dt) => {
    const vise = lirePleines(); canvas.dataset.etat = vise;
    pleines = dt ? pleines + borne(vise - pleines, -dt * 1.5, dt * 1.5) : vise;
    const nuit = estNuit();
    ciel(c, l, h, nuit ? '#0d3a4a' : '#43b8cd', nuit ? '#1f6a72' : '#fbe7a8');
    c.fillStyle = nuit ? '#f3f0d2' : '#fff3c4'; c.beginPath(); c.arc(l * 0.16, h * 0.6, h * 0.085, 0, 7); c.fill();
    const file = (x, v) => ((x * l + t * v * (1 + pleines)) % (l + 260)) - 130;
    nuage(c, file(0.8, 3), h * 0.42, h * 0.04, nuit ? '#2a7480' : '#e4f6f4');
    nuage(c, file(0.25, 5), h * 0.52, h * 0.05, nuit ? '#2f7f89' : '#fffdf6');
    c.fillStyle = nuit ? '#0c4a5a' : '#1390a5'; c.fillRect(0, h * 0.7, l, h);
    c.fillStyle = nuit ? '#2a7480' : '#8fdbe0';
    for (let i = 0; i < 16; i++) c.fillRect(((i * 97 + t * (6 + (i % 3) * 3)) % (l + 60)) - 40, h * (0.715 + (i % 5) * 0.02), 16 + (i % 4) * 8, 2);
    colline(c, l, h, 0.83, 0.07, 3.6, nuit ? '#1d6b52' : '#8cc152');
    const mx = l * 0.5 + Math.min(20, l * 0.04), L = Math.min(l * 0.4, h * 0.5, 230), my = h * 0.42, pied = h * 0.9;
    colline(c, l, h, 0.9, 0.06, 0.5, nuit ? '#12493d' : '#4f9a3d');
    // Herbes couchées par le vent
    c.strokeStyle = nuit ? '#2a7a5c' : '#a9d468'; c.lineWidth = 2; c.beginPath();
    for (let x = 6; x < l; x += 17) { const y = pente(x, l, h, 0.9, 0.06, 0.5) + 7 + ((x * 7) % 23), p = 2 + pleines * 1.6 + Math.sin(t * 3 + x) * 1.5; c.moveTo(x, y); c.quadraticCurveTo(x, y - 6, x + p, y - 9); }
    c.stroke();
    c.fillStyle = nuit ? '#dfeae6' : '#fffdf6'; c.fillRect(mx - 4, my - L * 0.17, 8, pied - my + L * 0.17);
    c.fillStyle = nuit ? '#8aa8a6' : '#b9cfca'; c.fillRect(mx + 1, my - L * 0.17, 3, pied - my + L * 0.17);
    manche(c, mx + L * 0.05, my, L, pleines, t);
  });
  return canvas;
}

/** Scène de Beaufort : chaque détail réagit à partir de la force décrite par l'échelle. */
export function sceneBeaufort(lireForce) {
  const canvas = el('canvas', { role: 'img', 'aria-label': 'Un paysage de bord de mer sous le vent : fumée, arbre, drapeau et vagues.' });
  animer(canvas, (c, l, h, t) => {
    const b = lireForce(), gris = borne((b - 5) / 6), sol = h * 0.8, k = h / 260;
    canvas.dataset.etat = b;
    ciel(c, l, h, ['#43b8cd', '#4f98a8', '#3f6470'][Math.round(gris * 2)], ['#fbe7a8', '#d6dccb', '#93a6a4'][Math.round(gris * 2)]);
    for (let i = 0; i < 4 + gris * 4; i++) nuage(c, ((i * l * 0.31 + t * (2 + b * 9)) % (l + 200)) - 100, h * (0.1 + (i % 3) * 0.1), h * (0.05 + gris * 0.04), gris > 0.6 ? '#6f8a8e' : gris > 0.2 ? '#dfe8e2' : '#fffdf6');
    // Mer
    c.fillStyle = gris > 0.5 ? '#2b6470' : '#1390a5'; c.fillRect(0, h * 0.62, l, h);
    for (let r = 0; r < 4; r++) {
      const y = h * (0.64 + r * 0.045), amp = b * 0.42 * k * (1 + r * 0.35), pas = 44 * k;
      c.fillStyle = ['#2ba3b5', '#1b8a9d', '#17798c', '#136a7c'][r]; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= l + 6; x += 6) c.lineTo(x, y - Math.abs(Math.sin((x - t * (4 + b * 7)) / pas + r)) * amp * 2);
      c.lineTo(l + 6, h); c.fill();
      if (b >= 3) { // écume
        c.fillStyle = '#f4fbf8';
        for (let x = r * 31; x < l + 60; x += (b < 5 ? 190 : b < 7 ? 90 : 48) * k) c.fillRect(((x + t * (4 + b * 7)) % (l + 60)) - 30, y - amp * 1.7, (4 + b * 1.6) * k, (1 + b * 0.22) * k);
      }
    }
    colline(c, l, h, 0.83, 0.03, 0.2, gris > 0.6 ? '#4a7a45' : '#6fae45');
    // Maison
    const mx = l * 0.12, mw = 74 * k, mh = 44 * k;
    c.fillStyle = '#fffdf6'; c.fillRect(mx, sol - mh, mw, mh + 6); c.fillStyle = '#d5e0da'; c.fillRect(mx + mw * 0.7, sol - mh, mw * 0.3, mh + 6);
    c.fillStyle = '#0a6070'; c.fillRect(mx + 28 * k, sol - 26 * k, 14 * k, 32 * k);
    c.fillStyle = '#ffc83d'; c.fillRect(mx + 9 * k, sol - 31 * k, 12 * k, 12 * k);
    const cx = mx + mw * 0.72, cy = sol - mh - 32 * k;
    if (b < 10) { c.fillStyle = '#8d3a27'; c.fillRect(cx - 6 * k, cy, 12 * k, 28 * k); }
    c.fillStyle = '#c8371b'; c.beginPath(); c.moveTo(mx - 7 * k, sol - mh); c.lineTo(mx + mw / 2, sol - mh - 32 * k); c.lineTo(mx + mw + 7 * k, sol - mh); c.fill();
    if (b >= 9) { // tuiles arrachées
      c.fillStyle = '#5b3a30'; for (let i = 0; i < 3 + (b - 9) * 2; i++) c.fillRect(mx + (24 + (i * 11) % 34) * k, sol - mh - (5 + (i * 5) % 11) * k, 9 * k, 5 * k);
      c.fillStyle = '#c8371b'; for (let i = 0; i < 4 + b - 9; i++) { const a = (t * 0.7 + i / 6) % 1; c.save(); c.translate(mx + mw * 0.6 + a * l * 0.8, sol - mh - 26 * k - Math.sin(a * 3 + i) * 34 * k); c.rotate(t * 9 + i); c.fillRect(-5 * k, -3 * k, 10 * k, 6 * k); c.restore(); }
    }
    // Fumée : droite à 0, penchée à 1, couchée ensuite, puis dispersée
    if (b < 9) for (let i = 0; i < 16; i++) {
      const a = (t * 0.22 * (1 + b * 0.12) + i / 16) % 1, dx = [0, 26, 60, 105][b] ?? 105 + (b - 3) * 26;
      c.globalAlpha = (1 - a) * 0.75 * (b > 6 ? 0.6 : 1); c.fillStyle = '#f4f7f3';
      c.beginPath(); c.arc(cx + dx * k * a, cy - 3 * k - (b < 9 ? 95 / (1 + b * 0.42) : 6) * k * a + Math.sin(t * 2 + i) * b * 0.4 * k, (4 + a * 11) * k, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    // Drapeau
    const dx = l * 0.47, dy = sol - 112 * k, tendu = borne((b - 0.6) / 3.2);
    c.fillStyle = '#fffdf6'; c.fillRect(dx - 2 * k, dy, 4 * k, 118 * k);
    for (let i = 0; i < 12; i++) {
      const p = (j) => { const u = j / 12, chute = (1 - tendu) * 1.35, on = Math.sin(t * (2 + b * 1.6) - j * 0.8) * (1 + b * 0.45) * u * k * (0.3 + tendu); return [dx + 2 * k + u * 46 * k * Math.cos(chute), dy + 3 * k + u * 46 * k * Math.sin(chute) + on]; };
      const [x0, y0] = p(i), [x1, y1] = p(i + 1);
      c.fillStyle = i % 4 < 2 ? '#ffc83d' : '#f3b51e'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 + 0.6, y1); c.lineTo(x1 + 0.6, y1 + 28 * k); c.lineTo(x0, y0 + 28 * k); c.fill();
    }
    // Arbre : feuilles dès 2, petites branches à 4, arbre entier à 7, déraciné à 10
    const seuils = [6.4, 5.2, 4.3, 3.2], feuilles = [];
    const branche = (x, y, len, a, d, s) => {
      const f = borne((b - seuils[Math.min(3, d)] + 1) / 3), v = a + f * (0.1 + d * 0.05) + Math.sin(t * (1.6 + b * 0.32 + d * 0.4) + s) * f * (0.05 + d * 0.035);
      const x2 = x + Math.sin(v) * len, y2 = y - Math.cos(v) * len;
      c.lineWidth = (13 - d * 3.2) * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
      if (d >= 2) feuilles.push([x2, y2, s]);
      if (d < 3) for (const o of d === 0 ? [-0.62, 0.02, 0.6] : [-0.5, 0.42]) branche(x2, y2, len * (d ? 0.72 : 0.62), a + o, d + 1, s * 2.3 + o * 5);
    };
    const ax = l * 0.74; c.save(); c.translate(ax, sol + 5 * k); if (b >= 10) c.rotate(0.55 + (b - 10) * 0.3);
    c.strokeStyle = '#5b3a30'; c.lineCap = 'round'; branche(0, 0, 50 * k, 0, 0, 1);
    if (b >= 10) { c.lineWidth = 5 * k; for (const r of [-1.9, -2.5, 2.4, 1.9]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(r) * 20 * k, -Math.cos(r) * 20 * k); c.stroke(); } }
    const fr = borne(b / 3), r = (b >= 8 ? 8 : 12.5) * k;
    for (const [col, ox, oy] of [['#2f7a3b', 2, 3], ['#4f9a3d', 0, 0]]) { c.fillStyle = col; c.beginPath(); for (const [x, y, s] of feuilles) { const u = x + ox * k + Math.sin(t * 7 + s * 3) * fr * 1.6 * k, w = y + oy * k + Math.cos(t * 6 + s) * fr * 1.2 * k; c.moveTo(u + r, w); c.arc(u, w, r, 0, 7); } c.fill(); }
    c.restore();
    // Papiers et poussière dès 4, brindilles dès 8, pluie des tempêtes
    const vol = (n, couleur, w, hh, bas) => { c.fillStyle = couleur; for (let i = 0; i < n; i++) { const a = (t * (0.12 + b * 0.03) + i * 0.37) % 1; c.save(); c.translate(a * (l + 40) - 20, sol - (bas + ((i * 37) % 60) + Math.sin(t * 3 + i) * 7) * k); c.rotate(t * 5 + i); c.fillRect(-w * k / 2, -hh * k / 2, w * k, hh * k); c.restore(); } };
    if (b >= 4) vol(b < 8 ? 3 : 6, '#fffdf6', 8, 6, -12);
    if (b >= 8) vol(10 + b, '#3f7d35', 7, 4, 10);
    if (b >= 9) { c.strokeStyle = '#ffffff70'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 40 + b * 5; i++) { const x = (i * 71 + t * 620) % (l + 60) - 30, y = (i * 53 + t * 340) % h; c.moveTo(x, y); c.lineTo(x + 15 + b, y + 7); } c.stroke(); }
  });
  return canvas;
}
