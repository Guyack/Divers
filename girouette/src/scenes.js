// Deux images calculées : la carte des vents de l'accueil et la mer au trait de l'échelle de Beaufort.
import { el, animer, calme } from './dom.js';
import { BEAUFORT } from './contenu.js';
import * as M from './moteur.js';

const FOND = '#102f31';
const graine = (g) => () => (g = (g * 16807) % 2147483647) / 2147483647;

/** Champ de vent inventé, un par jour : isobares discrètes et filets d'air qui suivent le vrai calcul. */
export function sceneVents(numero) {
  const canvas = el('canvas', { 'aria-hidden': 'true' }), h0 = graine(numero * 7919 + 11);
  h0(); h0();
  const carte = M.creerCarte(h0), lignes = [];
  for (let v = 984; v <= 1040; v += 4) lignes.push(...M.isobare(carte, v, 72));
  let taille = '', L = 1, ox = 0, oy = 0, grains = [];
  const naitre = () => ({ x: Math.random(), y: Math.random(), age: Math.random() * 3 });
  const voile = (c, l, h, a) => {
    c.globalAlpha = a; c.fillStyle = FOND; c.fillRect(0, 0, l, h);
    c.globalAlpha = a < 1 ? 0.03 : 0.3; c.strokeStyle = '#8fb3a8'; c.lineWidth = 0.8; c.beginPath();
    for (const [p, q] of lignes) { c.moveTo(ox + p[0] * L, oy + p[1] * L); c.lineTo(ox + q[0] * L, oy + q[1] * L); }
    c.stroke(); c.globalAlpha = 1;
  };
  const pas = (c, dt) => {
    const traits = [[], [], []];
    for (const g of grains) {
      const f = M.forceEn(carte, g.x, g.y), a = M.ventEn(carte, g.x, g.y), v = Math.min(0.2, 0.012 + f * 0.0013) * dt;
      const x = g.x + Math.cos(a) * v, y = g.y + Math.sin(a) * v;
      traits[f > 75 ? 2 : f > 35 ? 1 : 0].push([g.x, g.y, x, y]);
      g.x = x; g.y = y; g.age += dt;
      if (g.age > 4 || x < 0 || x > 1 || y < 0 || y > 1) Object.assign(g, naitre(), { age: 0 });
    }
    traits.forEach((l, i) => {
      c.strokeStyle = ['#5f8f86', '#a9ccc0', '#f3f8f4'][i]; c.lineWidth = [0.9, 1.1, 1.4][i]; c.beginPath();
      for (const [a, b, x, y] of l) { c.moveTo(ox + a * L, oy + b * L); c.lineTo(ox + x * L, oy + y * L); }
      c.stroke();
    });
  };
  animer(canvas, (c, l, h, t, dt) => {
    if (taille !== `${l}×${h}×${canvas.width}`) {
      taille = `${l}×${h}×${canvas.width}`; L = Math.max(l, h) * 1.02; ox = (l - L) / 2; oy = (h - L) / 2;
      grains = Array.from({ length: Math.round(Math.min(700, L * L / 420)) }, naitre);
      voile(c, l, h, 1);
      for (let i = 0; i < 45; i++) pas(c, 0.04); // l'image est déjà tracée au premier regard
    }
    if (calme() || !dt) return;
    voile(c, l, h, 0.035); pas(c, dt);
  });
  return canvas;
}

/** Mer gravée au trait. Vagues et chalutier de 20 m sont à la même échelle, rangée par rangée. */
export function sceneMer(lireForce) {
  const canvas = el('canvas', { role: 'img', 'aria-label': 'La mer au large, avec un chalutier de vingt mètres qui donne l’échelle des vagues.' });
  const N = 52, ECUME = [0, 0, 0, 0.03, 0.09, 0.16, 0.27, 0.36, 0.46, 0.56, 0.72, 0.84, 1];
  const bruit = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  animer(canvas, (c, l, h, t) => {
    const b = lireForce(), H = BEAUFORT[b][3], lambda = 5 + H * 5.5, horizon = h * 0.3, vitesse = 1.25 * Math.sqrt(lambda);
    canvas.dataset.etat = b;
    c.fillStyle = FOND; c.fillRect(0, 0, l, h);
    // Ciel : de fines hachures, plus denses et plus inclinées avec le vent
    c.strokeStyle = '#8fb3a8'; c.lineWidth = 0.7; c.globalAlpha = 0.16 + b * 0.025; c.beginPath();
    for (let i = 0; i < 10 + b * 9; i++) { const y = bruit(i, 1) * horizon * 0.94, w = (30 + bruit(i, 2) * 120) * (0.6 + b * 0.08), x = ((bruit(i, 3) * (l + 300) + t * (3 + b * 13)) % (l + 300)) - 150; c.moveTo(x, y); c.lineTo(x + w, y + (b > 7 ? w * 0.07 : 0)); }
    c.stroke(); c.globalAlpha = 1;
    const ondes = [[1, 0.12, 0.55, 0], [0.63, -0.34, 0.24, 1.7], [0.37, 0.5, 0.14, 4.1], [0.19, -0.7, 0.07, 2.2]];
    const houle = (X, z) => {
      let s = 0;
      for (const [k, biais, poids, phase] of ondes) { const p = (2 * Math.PI * (X * Math.cos(biais) + z * Math.sin(biais) - t * vitesse * Math.sqrt(k))) / (lambda * k) + phase; s += poids * (2 * ((Math.sin(p) + 1) / 2) ** 1.7 - 0.85); }
      return s; // environ -0,85 à 1,15, soit la hauteur H de creux à crête une fois multipliée par H / 2
    };
    const rangBateau = Math.round(N * 0.5);
    for (let r = 1; r <= N; r++) {
      const u = r / N, y0 = horizon + (h * 1.04 - horizon) * u ** 1.5, m = h * 0.034 * u ** 1.5, z = 46 / u, pas = Math.max(4, 3 + 4 * u);
      const pts = [];
      for (let x = -pas; x <= l + pas; x += pas) { const X = (x - l / 2) / Math.max(0.35, m), v = houle(X, z); pts.push([x, y0 - (v * H / 2) * m, v, X]); }
      c.fillStyle = FOND; c.beginPath(); c.moveTo(-pas, h); for (const [x, y] of pts) c.lineTo(x, y); c.lineTo(l + pas, h); c.fill();
      c.strokeStyle = '#a9ccc0'; c.lineWidth = 0.6 + u * 0.7; c.globalAlpha = 0.25 + u * 0.5; c.beginPath();
      if (b === 0) { for (let i = 0; i < 5; i++) { const x = bruit(r, i) * l, w = (12 + bruit(i, r) * 70) * (0.4 + u); c.moveTo(x, y0); c.lineTo(x + w, y0); } } else pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
      if (ECUME[b]) { // écume : sur les crêtes d'abord, puis en traînées partout
        c.strokeStyle = '#fff'; c.globalAlpha = 0.55 + u * 0.45; c.lineWidth = (0.8 + b * 0.16) * (0.6 + u); c.beginPath();
        for (let i = 1; i < pts.length; i++) {
          const [x, y, v, X] = pts[i], cellule = Math.floor((X - t * vitesse) / (1.5 + H * 0.9)), alea = bruit(cellule, r);
          if ((v > 0.75 - ECUME[b] * 0.6 && alea < ECUME[b] * 1.5) || (b >= 7 && alea < (b - 6) * 0.075)) { c.moveTo(pts[i - 1][0], pts[i - 1][1]); c.lineTo(x, y); }
        }
        c.stroke();
      }
      c.globalAlpha = 1;
      if (r === rangBateau) chalutier(c, l * 0.62, y0, m, houle, H, z, l);
    }
    if (b >= 8) { // embruns arrachés
      c.strokeStyle = '#f3f8f4'; c.lineWidth = 0.8; c.globalAlpha = 0.2 + (b - 8) * 0.1; c.beginPath();
      for (let i = 0; i < (b - 7) * 45; i++) { const x = ((bruit(i, 7) * (l + 200) + t * (260 + bruit(i, 8) * 200)) % (l + 200)) - 100, y = horizon * 0.8 + bruit(i, 9) * (h - horizon * 0.8), w = 14 + bruit(i, 5) * 40; c.moveTo(x, y); c.lineTo(x + w, y + w * 0.06); }
      c.stroke(); c.globalAlpha = 1;
    }
    if (b >= 10) { const g = c.createLinearGradient(0, 0, 0, h * 0.75); g.addColorStop(0, '#8fb3a800'); g.addColorStop(0.45, `rgba(169,204,192,${(b - 9) * 0.13})`); g.addColorStop(1, '#8fb3a800'); c.fillStyle = g; c.fillRect(0, 0, l, h); }
  });
  return canvas;
}
function chalutier(c, x, y0, m, houle, H, z, l) {
  const X = (x - l / 2) / Math.max(0.35, m), a = houle(X - 8, z) * H / 2, b = houle(X + 8, z) * H / 2;
  c.save(); c.translate(x, y0 - ((a + b) / 2) * m); c.rotate(Math.max(-0.42, Math.min(0.42, -Math.atan2(b - a, 16)))); c.scale(m, -m);
  c.fillStyle = FOND; c.strokeStyle = '#fff'; c.lineWidth = 1.2 / m; c.lineJoin = 'round';
  const forme = (...p) => { c.beginPath(); p.forEach(([u, v], i) => (i ? c.lineTo(u, v) : c.moveTo(u, v))); c.closePath(); c.fill(); c.stroke(); };
  // Coque à l'étrave relevée, passerelle à l'avant, portique de pêche à l'arrière
  c.beginPath(); c.moveTo(-10, 2.4); c.lineTo(-9.6, -2); c.lineTo(7, -2); c.quadraticCurveTo(9.4, 0.6, 10.6, 4.4); c.quadraticCurveTo(6.5, 2.7, 1, 2.4); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-9.8, 1.2); c.quadraticCurveTo(3, 1, 9.6, 2.7); c.stroke();
  forme([0.5, 2.4], [0.5, 5], [6, 5], [6.6, 3]);
  forme([1.6, 5], [1.6, 7.6], [5, 7.6], [5.6, 5]);
  c.fillStyle = '#fff'; for (const u of [2.2, 3.3, 4.4]) c.fillRect(u, 6, 0.65, 0.9);
  c.beginPath(); c.moveTo(2.6, 7.6); c.lineTo(2.6, 12); c.moveTo(1.7, 10.4); c.lineTo(3.5, 10.4); c.moveTo(-8.6, 2.3); c.lineTo(-7.8, 7.4); c.lineTo(-6.2, 7.4); c.lineTo(-5.4, 2.3); c.moveTo(-7, 7.4); c.lineTo(-2.6, 4.4); c.stroke();
  c.restore();
}
