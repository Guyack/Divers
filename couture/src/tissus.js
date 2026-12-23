// Matières et imprimés : comportement en 3D et aspect. Les textures sont dessinées, sans image externe.
import { lireGrain, photo, tailleTuile } from './photo.js';

/** pli : raideur ; biais, etire : souplesse ; frein : amortissement ; armure : grain visible ; froisse : cassures ; epais : épaisseur en cm ; relief : hauteur du grain. */
export const TISSUS = {
  popeline: { nom: 'Popeline de coton', famille: 'Légers', pli: 0.035, biais: 0.55, etire: 0, frein: 0.9985, brillant: 0.05, rugueux: 0.85, armure: 'fin', froisse: 0.5, epais: 0.13, relief: 0.5 },
  oxford: { nom: 'Oxford', famille: 'Légers', pli: 0.05, biais: 0.6, etire: 0, frein: 0.998, brillant: 0, rugueux: 0.9, armure: 'natte', froisse: 0.45, epais: 0.16, relief: 1 },
  lin: { nom: 'Lin', famille: 'Légers', pli: 0.06, biais: 0.55, etire: 0, frein: 0.998, brillant: 0, rugueux: 0.95, armure: 'flamme', froisse: 1, epais: 0.17, relief: 1 },
  viscose: { nom: 'Viscose fluide', famille: 'Légers', pli: 0.012, biais: 0.3, etire: 0, frein: 0.998, brillant: 0.25, rugueux: 0.6, armure: 'fin', froisse: 0.3, epais: 0.1, relief: 0.4 },
  crepe: { nom: 'Crêpe', famille: 'Légers', pli: 0.018, biais: 0.35, etire: 0.05, frein: 0.9975, brillant: 0.05, rugueux: 0.95, armure: 'grain', froisse: 0.2, epais: 0.12, relief: 0.9 },
  satin: { nom: 'Satin', famille: 'Légers', pli: 0.015, biais: 0.3, etire: 0, frein: 0.998, brillant: 0.7, rugueux: 0.46, armure: 'lisse', froisse: 0.12, epais: 0.1, relief: 0.12 },
  mousseline: { nom: 'Mousseline', famille: 'Légers', pli: 0.006, biais: 0.25, etire: 0, frein: 0.997, brillant: 0.1, rugueux: 0.8, armure: 'fin', froisse: 0.2, epais: 0.07, relief: 0.5, opacite: 0.72 },
  gabardine: { nom: 'Gabardine', famille: 'Épais', pli: 0.1, biais: 0.65, etire: 0, frein: 0.9975, brillant: 0.05, rugueux: 0.85, armure: 'serge', froisse: 0.25, epais: 0.22, relief: 0.7 },
  denim: { nom: 'Denim', famille: 'Épais', pli: 0.2, biais: 0.8, etire: 0, frein: 0.9975, brillant: 0, rugueux: 0.95, armure: 'denim', froisse: 0.5, epais: 0.27, relief: 1, fil: '#d9913a' },
  velours: { nom: 'Velours', famille: 'Épais', pli: 0.11, biais: 0.6, etire: 0, frein: 0.997, brillant: 1, rugueux: 1, armure: 'lisse', froisse: 0.15, epais: 0.3, relief: 0.2, sens: true },
  simili: { nom: 'Simili cuir', famille: 'Épais', pli: 0.22, biais: 0.85, etire: 0, frein: 0.997, brillant: 0, rugueux: 0.42, armure: 'cuir', froisse: 0.3, epais: 0.25, relief: 0.9 },
  lainage: { nom: 'Lainage', famille: 'Chauds', pli: 0.09, biais: 0.5, etire: 0, frein: 0.997, brillant: 0.5, rugueux: 1, armure: 'chine', froisse: 0.15, epais: 0.36, relief: 1 },
  flanelle: { nom: 'Flanelle', famille: 'Chauds', pli: 0.06, biais: 0.45, etire: 0, frein: 0.997, brillant: 0.6, rugueux: 1, armure: 'duvet', froisse: 0.2, epais: 0.28, relief: 0.6 },
  minky: { nom: 'Minky (peluche)', famille: 'Chauds', pli: 0.045, biais: 0.4, etire: 0.15, frein: 0.997, brillant: 1, rugueux: 1, armure: 'duvet', froisse: 0.05, epais: 0.3, relief: 0.5, sens: true, poil: 0.32 },
  tweed: { nom: 'Tweed', famille: 'Chauds', pli: 0.14, biais: 0.6, etire: 0, frein: 0.997, brillant: 0.2, rugueux: 1, armure: 'tweed', froisse: 0.15, epais: 0.38, relief: 1.3 },
  jersey: { nom: 'Jersey', famille: 'Extensibles', pli: 0.012, biais: 0.4, etire: 0.45, frein: 0.997, brillant: 0.1, rugueux: 0.8, armure: 'maille', froisse: 0.15, epais: 0.15, relief: 0.8 },
  molleton: { nom: 'Molleton', famille: 'Extensibles', pli: 0.07, biais: 0.5, etire: 0.3, frein: 0.997, brillant: 0.3, rugueux: 1, armure: 'maille', froisse: 0.15, epais: 0.34, relief: 0.8 },
};

/** cm : taille réelle du raccord à l'échelle 1. */
export const MOTIFS = { uni: 'Uni', tennis: 'Rayures fines', rayures: 'Rayures', mariniere: 'Marinière', vichy: 'Vichy', carreaux: 'Écossais', chevrons: 'Chevrons', pois: 'Pois', fleurs: 'Fleurs', photo: 'Ma photo' };
export const ECHELLES = { 0.6: 'Petit', 1: 'Moyen', 1.7: 'Grand' };
const RACCORD = { tennis: 4, rayures: 4, mariniere: 4, vichy: 2, carreaux: 8, chevrons: 4, pois: 4, fleurs: 9 };

export const COULEURS = {
  Blanc: '#fbf9f4', Écru: '#e8dcc3', Sable: '#c9ab82', Camel: '#b57a43', Chocolat: '#543324', Noir: '#1c1b1f', 'Gris chiné': '#8b8d92', Ardoise: '#454d5a',
  Marine: '#1d2c4f', 'Bleu jean': '#3f618c', 'Bleu ciel': '#a9c6e3', Canard: '#0f5c66', Sauge: '#93a58a', Sapin: '#1f4a37', Olive: '#6b6a35', Moutarde: '#d79b22',
  Corail: '#e8664f', Rouge: '#b8202e', Bordeaux: '#641a2c', 'Rose poudré': '#e6b3b0', Fuchsia: '#c42b74', Lilas: '#b3a0d0', Prune: '#4e2752', Brique: '#a54a30',
};

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export const melange = (a, b, k) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * k)); };
export const clarte = (h) => { const [r, g, b] = rgb(h); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };

function imprimer(g, t, motif, c2) {
  g.fillStyle = c2;
  const rect = (x, y, l, h, a = 1) => { g.globalAlpha = a; g.fillRect(x * t, y * t, l * t, h * t); g.globalAlpha = 1; };
  if (motif === 'tennis') for (const x of [0.1, 0.6]) rect(x, 0, 0.035, 1);
  if (motif === 'rayures') rect(0.25, 0, 0.5, 1);
  if (motif === 'mariniere') for (const y of [0.1, 0.6]) rect(0, y, 1, 0.17);
  if (motif === 'vichy') { rect(0, 0, 0.5, 1, 0.5); rect(0, 0, 1, 0.5, 0.5); }
  if (motif === 'carreaux') {
    rect(0, 0, 0.34, 1, 0.42); rect(0, 0, 1, 0.34, 0.42);
    for (const x of [0.6, 0.7]) { rect(x, 0, 0.025, 1, 0.85); rect(0, x, 1, 0.025, 0.85); }
  }
  if (motif === 'chevrons') {
    g.strokeStyle = c2; g.lineWidth = t * 0.05;
    for (let y = -4; y < 12; y++) { g.beginPath(); const v = (y * t) / 6; g.moveTo(-t * 0.02, v); g.lineTo(t / 2, v + t / 2); g.lineTo(t * 1.02, v); g.stroke(); }
  }
  if (motif === 'pois') for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) { g.beginPath(); g.arc(x * t, y * t, t * 0.1, 0, 7); g.fill(); }
  if (motif === 'fleurs') for (const [x, y, r, a] of [[0.24, 0.26, 0.085, 0.2], [0.72, 0.18, 0.055, 1], [0.6, 0.62, 0.095, 0.6], [0.16, 0.76, 0.06, 1.4], [0.88, 0.86, 0.045, 0.3]]) {
    g.fillStyle = c2;
    for (let i = 0; i < 5; i++) { const u = a + (i * 2 * Math.PI) / 5; g.beginPath(); g.ellipse((x + Math.cos(u) * r) * t, (y + Math.sin(u) * r) * t, r * t * 0.72, r * t * 0.5, u, 0, 7); g.fill(); }
    g.globalAlpha = 0.45; g.fillStyle = '#3a2a10'; g.beginPath(); g.arc(x * t, y * t, r * t * 0.36, 0, 7); g.fill(); g.globalAlpha = 1;
  }
}

/** Grain de la matière, ajouté pixel par pixel. `cmPx` : taille d'un pixel en cm. */
function tisser(g, t, armure, cm) {
  const d = g.getImageData(0, 0, t, t), p = d.data, lisse = new Float32Array(t * t);
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  const fil = Array.from({ length: t }, r), trame = Array.from({ length: t }, r), n = Math.max(2, Math.round(cm / 0.28)); // nombre pair de côtes dans la tuile
  for (let i = 0; i < t * t; i++) {
    const x = i % t, y = (i / t) | 0, b = r(), u = x / t, v = y / t, cote = (k) => Math.sin(2 * Math.PI * k);
    let k = b * 7, teinte = 0;
    if (armure === 'natte') k = b * 8 + 9 * cote(u * n * 2) * cote(v * n * 2);
    if (armure === 'flamme') k = b * 12 + 26 * fil[(x + ((fil[(y >> 5) % t] * 4) | 0) + t) % t] * (0.6 + trame[(y >> 4) % t]) + 26 * trame[y] * (0.6 + fil[(x >> 4) % t]);
    if (armure === 'grain') k = b * 26;
    if (armure === 'lisse') k = b * 3;
    if (armure === 'serge') k = b * 7 + 8 * cote((u + v) * n * 2);
    if (armure === 'denim') { k = b * 26 + 14 * cote((u + v) * n * 1) + 16 * fil[x]; teinte = Math.max(0, cote((u + v) * n)) * 0.12; }
    if (armure === 'cuir') k = b * 9 + 12 * cote(u * 7 + 0.35 * cote(v * 5)) * cote(v * 8 + 0.35 * cote(u * 6)) * 0.6;
    if (armure === 'chine') k = b * 26 + 10 * fil[x];
    if (armure === 'duvet') k = b * 16;
    if (armure === 'tweed') { k = b * 40 + 14 * cote((x % (t / 2) < t / 4 ? u + v : u - v) * n * 1); teinte = b > 0.47 ? 0.7 : b < -0.475 ? -0.5 : 0; }
    if (armure === 'maille') k = b * 8 + 9 * cote(u * n * 2) + 5 * cote(v * n * 2 + (cote(u * n * 2) > 0 ? 0.25 : 0));
    lisse[i] = k;
    for (let q = 0; q < 3; q++) { const w = p[4 * i + q]; p[4 * i + q] = w + k + (teinte > 0 ? (245 - w) * teinte : w * teinte); }
  }
  g.putImageData(d, 0, 0);
  return lisse;
}

/** Tuile de tissu. Renvoie le canevas, sa taille réelle en cm ([largeur, hauteur]) et le relief du grain. */
export function tuile({ tissu, motif = 'uni', couleur, couleur2 = '#ffffff', echelle = 1 }, t = 512) {
  const c = document.createElement('canvas'), g = (c.width = c.height = t) && c.getContext('2d', { willReadFrequently: true });
  if (motif === 'photo' && photo) {
    g.drawImage(photo.toile, 0, 0, t, t);
    return [photo.toile, tailleTuile(), lireGrain(g.getImageData(0, 0, t, t).data, t)];
  }
  const cm = motif === 'uni' ? 4 : (RACCORD[motif] ?? 4) * echelle;
  g.fillStyle = couleur; g.fillRect(0, 0, t, t);
  imprimer(g, t, motif, couleur2);
  return [c, [cm, cm], tisser(g, t, TISSUS[tissu].armure, cm)];
}

/** Petit échantillon pour les boutons : `large` cm de tissu dans `px` pixels. */
export function echantillon(o, px = 88, large = 5) {
  const [c, [cx, cy]] = tuile(o, 128), e = document.createElement('canvas'), g = (e.width = e.height = px) && e.getContext('2d'), kx = (px * cx) / large, ky = (px * cy) / large;
  for (let x = 0; x < px; x += kx) for (let y = 0; y < px; y += ky) g.drawImage(c, x, y, kx, ky);
  const m = TISSUS[o.tissu];
  if (m.brillant >= 0.5 || m.rugueux < 0.5) { const l = g.createLinearGradient(0, 0, px, px); l.addColorStop(0.15, '#fff0'); l.addColorStop(0.42, `rgba(255,255,255,${m.rugueux < 0.5 ? 0.5 : 0.22})`); l.addColorStop(0.7, '#fff0'); g.fillStyle = l; g.fillRect(0, 0, px, px); }
  return e.toDataURL();
}
