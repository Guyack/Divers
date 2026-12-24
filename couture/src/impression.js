// Mise en page du patron à l'échelle 1 : une « planche » en cm, rendue en SVG (écran) ou en PDF.
import { boite, unitaire } from './geom.js';
import { GENRES, VETEMENTS, enBas, fmt } from './jupe.js';
import { RETOUCHES } from './retouches.js';
import { creerPdf } from './pdf.js';

export const FORMATS = {
  a4: { nom: 'A4 à assembler', l: 21, h: 29.7 },
  a0: { nom: 'A0 pour traceur', l: 84.1, h: 118.9 },
  projecteur: { nom: 'Projecteur', l: 0, h: 0 },
};
const MARGE_PAGE = 1;

/** Dessin d'une pièce : liste de traits et de textes en cm. */
function dessiner(piece, infos, gros = 1, avant = false) {
  const traits = [], textes = [];
  const t = (type, pts, ferme = false) => traits.push({ type, pts, ferme });
  t('coupe', piece.coupe, true);
  if (avant && piece.avant) t('avant', piece.avant, true);
  t('couture', piece.couture, true);
  for (const q of piece.pinces) { t('pince', [q.A, q.T, q.B]); t('repere', [[q.T[0] - 0.3, q.T[1]], [q.T[0] + 0.3, q.T[1]]]); }
  for (const q of piece.losanges ?? []) {
    t('pince', [q.haut, q.droite, q.bas, q.gauche], true); t('pince', [q.haut, q.bas]);
    for (const [x, y] of [q.haut, q.bas]) t('repere', [[x - 0.3, y], [x + 0.3, y]]);
    textes.push({ x: q.droite[0] + 0.4, y: q.droite[1], s: `Pince ${fmt(q.droite[0] - q.gauche[0])} cm`, c: 0.4 });
  }
  for (const c of piece.crans) for (const k of c.double ? [-0.2, 0.2] : [0]) {
    const o = [c.p[0] - c.d[1] * k, c.p[1] + c.d[0] * k];
    t('repere', [o, [o[0] + c.d[0] * c.l, o[1] + c.d[1] * c.l]]);
  }
  const [f0, f1] = piece.droitFil, u = unitaire(f0, f1);
  t('repere', [f0, f1]);
  for (const [p, s] of [[f0, 1], [f1, -1]]) t('repere', [-0.45, 0, 0.45].map((k) => (k ? [p[0] + u[0] * s * 1 - u[1] * k, p[1] + u[1] * s * 1 + u[0] * k] : p)));
  if (piece.pli) {
    const [a, b] = piece.pli;
    t('repere', [a, [a[0] + 1.2, a[1]], [b[0] + 1.2, b[1]], b]);
    const long = b[1] - a[1] > 14;
    textes.push({ x: a[0] + (long ? 1.4 + 0.4 * gros : 0.9), y: long ? (a[1] + b[1]) / 2 + 4 : b[1] - 0.4, s: long ? 'À placer sur la pliure du tissu' : 'Pliure', c: 0.45 * (long ? gros : 1), vertical: true });
  }
  if (piece.pliure) t('couture', piece.pliure);
  for (const l of piece.lignes ?? []) t(l.tirets ? 'couture' : 'repere', l.pts);
  const [x, y] = piece.texte;
  if (piece.sobre) gros = Math.min(gros, 1.15) * (piece.petit ? 0.62 : 0.85);
  if (piece.etroit) gros = Math.min(gros, 1.15) * 0.85;
  if (piece.vertical) textes.push({ x, y, s: [`${piece.titre} : ${piece.consigne.toLowerCase()}`, ...(piece.id.includes('~') ? piece.notes : [])].join(' · '), c: 0.6 * gros, vertical: true });
  else if (piece.reperes) {
    textes.push({ x, y, s: `${piece.titre} : ${piece.consigne.toLowerCase()}`, c: 0.6 * gros });
    for (const [rx, s] of piece.reperes) textes.push({ x: rx + 0.2, y: piece.h - 0.3, s, c: 0.4 * gros });
  } else {
    textes.push({ x, y, s: piece.titre, c: 1.1 * gros });
    [piece.consigne, ...(piece.sobre ? [] : infos), ...piece.notes].forEach((s, i) => textes.push({ x, y: y + (1 + i * 0.75) * gros, s, c: 0.45 * gros }));
  }
  return { traits, textes, b: boite(piece.coupe) };
}

const mesures = (p) => `${enBas(p.vetement) ? 'Taille' : `Poitrine ${fmt(p.poitrine)} · taille`} ${fmt(p.taille)} · hanches ${fmt(p.hanches)}`;

function cartouche(patron) {
  const p = patron.mesures, c = 10, retouches = Object.entries(patron.retouches).map(([k, v]) => `${RETOUCHES[k].cause.toLowerCase()} ${fmt(v)}`);
  const lignes = [`${VETEMENTS[p.vetement]} ${GENRES[p.genre].nom.toLowerCase()} sur mesure`, `${mesures(p)} · longueur ${fmt(p.longueur)} cm`,
    `Marges comprises : ${fmt(p.marge)} cm, milieu dos ${fmt(p.margeDos)} cm, ourlet ${fmt(p.ourlet)} cm`,
    ...(retouches.length ? replier(`Retouches (cm) : ${retouches.join(', ')}`, 62) : []),
    'Trait plein : couper. Tirets : coudre.', 'Imprimer à 100 %, sans ajuster à la page.', 'Patron non testé : faire une toile avant de couper.'];
  return {
    traits: [{ type: 'coupe', ferme: true, pts: [[0, 0], [c, 0], [c, c], [0, c]] }],
    textes: [{ x: 1, y: 4.8, s: 'Carré témoin', c: 0.6 }, { x: 1, y: 5.8, s: '10 × 10 cm', c: 0.6 },
      ...lignes.map((s, i) => ({ x: 0, y: c + 1 + i * 0.75, s, c: i ? 0.42 : 0.65 }))],
    b: { x0: 0, y0: 0, x1: 18, y1: c + 0.7 + lignes.length * 0.75, l: 18, h: c + 0.7 + lignes.length * 0.75 },
  };
}

function tournerDessin(d) { // quart de tour : (x, y) -> (-y, x)
  const r = ([x, y]) => [-y, x];
  return {
    traits: d.traits.map((t) => ({ ...t, pts: t.pts.map(r) })),
    textes: d.textes.map((t) => ({ ...t, x: -t.y, y: t.x, bas: true })),
    b: { x0: -d.b.y1, x1: -d.b.y0, y0: d.b.x0, y1: d.b.x1, l: d.b.h, h: d.b.l },
  };
}

/** Range les pièces par étagères dans une planche de largeur donnée. */
/** Coupe un texte entre les mots pour tenir sur la largeur du cartouche. */
const replier = (s, n) => s.split(' ').reduce((l, m) => { if (l.length && (l.at(-1) + ' ' + m).length <= n) l[l.length - 1] += ' ' + m; else l.push(m); return l; }, []);

export function planche(patron, largeur, avecCartouche = true, gros = 1, avant = false) {
  const p = patron.mesures;
  const infos = [mesures(p)];
  let blocs = [...(avecCartouche ? [cartouche(patron)] : []), ...[...patron.pieces, ...patron.doublures].map((q) => dessiner(q, infos, gros, avant))];
  largeur = Math.max(largeur, ...blocs.map((d) => Math.min(d.b.l, d.b.h)));
  blocs = blocs.map((d) => (d.b.l > largeur ? tournerDessin(d) : d)).sort((a, b) => b.b.h - a.b.h);
  const etageres = [];
  for (const d of blocs) {
    let e = etageres.find((o) => o.x + d.b.l <= largeur + 1e-6);
    if (!e) { const f = etageres.at(-1); e = { x: 0, y: f ? f.y + f.h + 1 : 0, h: d.b.h }; etageres.push(e); }
    d.dx = e.x - d.b.x0; d.dy = e.y - d.b.y0;
    e.x += d.b.l + 1;
  }
  const f = etageres.at(-1), traits = [], textes = [];
  for (const d of blocs) {
    for (const t of d.traits) traits.push({ ...t, pts: t.pts.map(([x, y]) => [x + d.dx, y + d.dy]) });
    for (const t of d.textes) textes.push({ ...t, x: t.x + d.dx, y: t.y + d.dy });
  }
  return { l: Math.max(...etageres.map((e) => e.x - 1)), h: f.y + f.h, traits, textes };
}

/** Un segment touche-t-il le rectangle ? */
function touche(a, b, r) {
  let t0 = 0, t1 = 1;
  for (const [p, d, min, max] of [[a[0], b[0] - a[0], r.x0, r.x1], [a[1], b[1] - a[1], r.y0, r.y1]]) {
    if (Math.abs(d) < 1e-9) { if (p < min || p > max) return false; continue; }
    const u = (min - p) / d, v = (max - p) / d;
    t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 <= t1;
}

export function decouper(pl, format) {
  const l = format.l - 2 * MARGE_PAGE, h = format.h - 2 * MARGE_PAGE;
  const cols = Math.ceil(pl.l / l - 1e-6), rangs = Math.ceil(pl.h / h - 1e-6), pages = [];
  for (let r = 0; r < rangs; r++) for (let c = 0; c < cols; c++) {
    const z = { x0: c * l, y0: r * h, x1: (c + 1) * l, y1: (r + 1) * h };
    const plein = pl.traits.some((t) => t.pts.some((q, i) => (i || t.ferme) && touche(t.pts.at(i - 1), q, z)))
      || pl.textes.some((t) => t.x > z.x0 - 6 && t.x < z.x1 && t.y > z.y0 && t.y < z.y1);
    if (plein) pages.push({ ...z, r, c, nom: String.fromCharCode(65 + (r % 26)) + (c + 1) });
  }
  return { pages, cols, rangs, l, h };
}

/** Planche dont la largeur donne le moins de feuilles. */
export function meilleurePlanche(patron, cle) {
  if (cle === 'projecteur') return { pl: planche(patron, 130), dec: null };
  const f = FORMATS[cle], l = f.l - 2 * MARGE_PAGE;
  let best = null;
  for (const n of cle === 'a4' ? [3, 4, 5, 6, 7] : [1, 2]) {
    const pl = planche(patron, n * l, cle !== 'a4'), dec = decouper(pl, f);
    if (!best || dec.pages.length < best.dec.pages.length) best = { pl, dec };
  }
  return best;
}

const STYLES = { coupe: [0.05], couture: [0.03, [0.4, 0.25]], pince: [0.03, [0.4, 0.25]], repere: [0.03], cadre: [0.015] };

function tracer(page, pl, ox, oy, gros = 1) {
  for (const t of pl.traits) { const [e, tirets] = STYLES[t.type]; page.ligne(t.pts.map(([x, y]) => [x + ox, y + oy]), { epaisseur: e * gros, tirets, ferme: t.ferme }); }
  for (const t of pl.textes) page.texte(t.x + ox, t.y + oy, t.s, t.c, t.vertical ? 90 : t.bas ? -90 : 0);
}

export function pdfPatron(patron, cle) {
  const pdf = creerPdf(), { pl, dec } = meilleurePlanche(patron, cle);
  if (!dec) {
    tracer(pdf.page(pl.l + 2, pl.h + 2), pl, 1, 1, 2);
    return { octets: pdf.octets(), pages: 1, l: pl.l + 2, h: pl.h + 2 };
  }
  const f = FORMATS[cle];
  if (cle === 'a4') {
    const g = pdf.page(f.l, f.h);
    g.texte(1.5, 2.5, 'Plan d’assemblage', 0.8);
    ['Imprimer à 100 %, puis vérifier le carré témoin de 10 cm.', 'Couper chaque page sur son cadre à droite et en bas,', 'puis coller sur la marge de la page suivante, cadre contre cadre.', 'Le plan des pages est à droite du carré témoin.'].forEach((s, i) => g.texte(1.5, 3.6 + i * 0.65, s, 0.42));
    const c = cartouche(patron);
    tracer(g, c, 1.5, 6.3, 1);
    const gauche = 12.3, bas = 6.3, k = Math.min(7.2 / (dec.cols * dec.l), 10 / (dec.rangs * dec.h)); // à droite du carré témoin
    for (const t of pl.traits) if (t.type === 'coupe') g.ligne(t.pts.map(([x, y]) => [gauche + x * k, bas + y * k]), { epaisseur: 0.03, ferme: true });
    for (const z of dec.pages) {
      const [x, y, l, h] = [gauche + z.x0 * k, bas + z.y0 * k, dec.l * k, dec.h * k];
      g.ligne([[x, y], [x + l, y], [x + l, y + h], [x, y + h]], { epaisseur: 0.015, ferme: true, gris: 0.6 });
      g.texte(x + 0.1, y + 0.4, z.nom, 0.26);
    }
  }
  for (const z of dec.pages) {
    const g = pdf.page(f.l, f.h), m = MARGE_PAGE, { l, h } = dec;
    const cadre = [[m, m], [m + l, m], [m + l, m + h], [m, m + h]];
    g.decoupe(m, m, l, h, () => tracer(g, pl, m - z.x0, m - z.y0));
    if (dec.pages.length > 1) {
      g.ligne(cadre, { epaisseur: 0.015, ferme: true, gris: 0.6 });
      for (const [x, y] of [[m + l / 2, m], [m + l / 2, m + h], [m, m + h / 2], [m + l, m + h / 2]]) g.ligne([[x - 0.3, y], [x, y - 0.3], [x + 0.3, y], [x, y + 0.3]], { epaisseur: 0.02, ferme: true, gris: 0.4 });
      g.texte(m + 0.2, m - 0.2, `${z.nom} · rang ${z.r + 1}/${dec.rangs}, colonne ${z.c + 1}/${dec.cols}`, 0.32);
    }
  }
  return { octets: pdf.octets(), pages: dec.pages.length + (cle === 'a4' ? 1 : 0), l: f.l, h: f.h };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function svgPatron(patron, largeur) {
  const pl = planche(patron, largeur, false, 1.9, true), n = (v) => v.toFixed(2);
  const d = (t) => 'M' + t.pts.map((p) => `${n(p[0])} ${n(p[1])}`).join('L') + (t.ferme ? 'Z' : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ${n(pl.l + 2)} ${n(pl.h + 2)}" role="img" aria-label="Pièces du patron">`
    + pl.traits.map((t) => `<path class="${t.type}" d="${d(t)}"/>`).join('')
    + pl.textes.map((t) => `<text font-size="${(t.c * 1.4).toFixed(2)}" ${t.vertical || t.bas ? `transform="translate(${n(t.x)} ${n(t.y)}) rotate(${t.bas ? 90 : -90})"` : `x="${n(t.x)}" y="${n(t.y)}"`}>${esc(t.s)}</text>`).join('') + '</svg>';
}
