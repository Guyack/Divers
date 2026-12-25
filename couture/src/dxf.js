// Export DXF (R12, texte, en millimètres). Un bloc par pièce et par taille, calques selon l'usage de la confection (AAMA / ASTM D6673).
import { boite, dist } from './geom.js';
import { GENRES, VETEMENTS } from './jupe.js';

const CALQUES = { coupe: 1, angle: 2, courbe: 3, cran: 4, pliure: 6, droitFil: 7, interieur: 8, percage: 13, couture: 14, texte: 15 };
const COULEURS = { 1: 7, 2: 1, 3: 3, 4: 1, 6: 5, 7: 4, 8: 6, 13: 1, 14: 3, 15: 7 };
const ascii = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/’/g, "'").replace(/×/g, 'x').replace(/[^\x20-\x7e]/g, ' ').trim();
const nomBloc = (s) => ascii(s).toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
const n = (v) => String(+(v * 10).toFixed(3) + 0); // cm -> mm

/** Nombre de fois où la pièce est coupée dans le tissu. */
export const exemplaires = (q) => (q.pli || q.unique || q.id === 'ceinture' ? 1 : 2) * (q.fois ?? 1);

/** Bord posé sur la pliure du tissu : la verticale du milieu, sur toute la hauteur de la pièce. */
function bordPlie(q) {
  const x = q.pli[0][0], ys = q.coupe.filter((v) => Math.abs(v[0] - x) < 0.01).map((v) => v[1]);
  return ys.length > 1 ? [[x, Math.min(...ys)], [x, Math.max(...ys)]] : q.pli;
}

function ecrire() {
  const l = [], g = (c, v) => l.push(c, v);
  return {
    l, g,
    ligne(a, b, calque) { g(0, 'LINE'); g(8, calque); g(10, n(a[0])); g(20, n(-a[1])); g(30, 0); g(11, n(b[0])); g(21, n(-b[1])); g(31, 0); },
    point(p, calque, angle) { g(0, 'POINT'); g(8, calque); g(10, n(p[0])); g(20, n(-p[1])); g(30, 0); if (angle !== undefined) g(50, +angle.toFixed(2)); },
    trace(pts, calque, ferme = false) {
      g(0, 'POLYLINE'); g(8, calque); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, ferme ? 1 : 0);
      const net = pts.filter((p, i) => !i || dist(p, pts[i - 1]) > 1e-3);
      if (ferme && dist(net[0], net.at(-1)) < 1e-3) net.pop();
      for (const p of net) { g(0, 'VERTEX'); g(8, calque); g(10, n(p[0])); g(20, n(-p[1])); g(30, 0); }
      g(0, 'SEQEND'); g(8, calque);
      return net;
    },
    texte(p, s, calque, h = 0.4) { g(0, 'TEXT'); g(8, calque); g(10, n(p[0])); g(20, n(-p[1])); g(30, 0); g(40, n(h)); g(1, ascii(s)); },
  };
}

function bloc(d, nom, q, taille, matiere) {
  const { g } = d;
  g(0, 'BLOCK'); g(8, CALQUES.coupe); g(2, nom); g(70, 0); g(10, 0); g(20, 0); g(30, 0); g(3, nom);
  const c = d.trace(q.coupe, CALQUES.coupe, true);
  // Angles et points de courbe : certains logiciels en ont besoin pour retrouver les coins.
  c.forEach((p, i) => {
    const a = c.at(i - 1), b = c[(i + 1) % c.length], u = Math.atan2(p[1] - a[1], p[0] - a[0]), v = Math.atan2(b[1] - p[1], b[0] - p[0]);
    d.point(p, Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))) > 0.35 ? CALQUES.angle : CALQUES.courbe);
  });
  d.trace(q.couture, CALQUES.couture, true);
  if (q.pli) d.ligne(...bordPlie(q), CALQUES.pliure);
  d.ligne(q.droitFil[1], q.droitFil[0], CALQUES.droitFil);
  for (const o of q.pinces) { d.trace([o.A, o.T, o.B], CALQUES.interieur); d.point(o.T, CALQUES.percage); }
  for (const o of q.losanges ?? []) { d.trace([o.haut, o.droite, o.bas, o.gauche], CALQUES.interieur, true); d.point(o.haut, CALQUES.percage); d.point(o.bas, CALQUES.percage); }
  for (const o of q.lignes ?? []) d.trace(o.pts, CALQUES.interieur);
  if (q.pliure) d.trace(q.pliure, CALQUES.interieur);
  for (const o of q.crans) for (const k of o.double ? [-0.2, 0.2] : [0]) {
    const a = [o.p[0] - o.d[1] * k, o.p[1] + o.d[0] * k], b = [a[0] + o.d[0] * o.l, a[1] + o.d[1] * o.l];
    d.point(b, CALQUES.cran, (Math.atan2(o.d[1], -o.d[0]) * 180) / Math.PI); // vers l'intérieur de la pièce
    d.ligne(a, b, CALQUES.cran);
  }
  const [x, y] = q.texte;
  [`PIECE NAME: ${q.titre}`, `SIZE: ${taille}`, `QUANTITY: ${exemplaires(q)}`, `MATERIAL: ${matiere}`].forEach((s, i) => d.texte([x, y + i * 0.6], s, CALQUES.coupe));
  [q.consigne, ...q.notes].forEach((s, i) => d.texte([x, y + (4.5 + i) * 0.6], s, CALQUES.texte));
  g(0, 'ENDBLK'); g(8, CALQUES.coupe);
}

/** jeu : [{ nom, mienne, patron }]. Les tailles d'une même pièce sont posées l'une sur l'autre, comme sur le papier. */
export function dxfPatron(jeu) {
  const base = jeu.find((t) => t.mienne) ?? jeu[0], p = base.patron.mesures, blocs = new Map(), d = ecrire(), { g } = d;
  for (const { nom, patron } of jeu) for (const [l, matiere] of [[patron.pieces, 'TISSU'], [patron.doublures, 'DOUBLURE']]) for (const q of l) {
    if (!blocs.has(q.id)) blocs.set(q.id, []);
    blocs.get(q.id).push({ q, taille: nom, matiere, nom: nomBloc(`${q.titre} ${nom}`) });
  }
  const vus = new Set();
  for (const l of blocs.values()) for (const b of l) { let k = b.nom, i = 2; while (vus.has(k)) k = `${b.nom}_${i++}`; vus.add(b.nom = k); }
  const poses = [];
  let x = 0, y = 0, rang = 0;
  for (const l of blocs.values()) {
    const b = boite(l.flatMap((o) => o.q.coupe));
    if (x && x + b.l > 300) { x = 0; y += rang + 4; rang = 0; }
    for (const o of l) poses.push({ nom: o.nom, p: [x - b.x0, y - b.y0] });
    x += b.l + 4; rang = Math.max(rang, b.h);
  }
  const bas = y + rang;
  g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$INSUNITS'); g(70, 4);
  g(9, '$EXTMIN'); g(10, 0); g(20, n(-bas)); g(30, 0); g(9, '$EXTMAX'); g(10, n(Math.max(...[...blocs.values()].map((l) => boite(l.flatMap((o) => o.q.coupe)).l), 300))); g(20, 0); g(30, 0); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES');
  g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 1); g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, 0); g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, 11);
  for (const c of [0, ...Object.values(CALQUES)]) { g(0, 'LAYER'); g(2, c); g(70, 0); g(62, COULEURS[c] ?? 7); g(6, 'CONTINUOUS'); }
  g(0, 'ENDTAB'); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'BLOCKS');
  for (const l of blocs.values()) for (const o of l) bloc(d, o.nom, o.q, o.taille, o.matiere);
  g(0, 'ENDSEC'); g(0, 'SECTION'); g(2, 'ENTITIES');
  for (const { nom, p: q } of poses) { g(0, 'INSERT'); g(8, CALQUES.coupe); g(2, nom); g(10, n(q[0])); g(20, n(-q[1])); g(30, 0); }
  [`STYLE NAME: ${VETEMENTS[p.vetement]} ${GENRES[p.genre].nom}`, `SAMPLE SIZE: ${base.nom}`, 'UNITS: METRIC'].forEach((s, i) => d.texte([0, bas + 3 + i * 1.2], s, CALQUES.coupe, 0.8));
  g(0, 'ENDSEC'); g(0, 'EOF');
  return { texte: d.l.join('\r\n') + '\r\n', pieces: blocs.size, blocs: vus.size };
}
