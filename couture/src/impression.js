// Mise en page du patron à l'échelle 1 : une « planche » en cm, rendue en SVG (écran) ou en PDF.
import { boite, dist, unitaire } from './geom.js';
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
  const t = (type, pts, ferme = false, plus) => traits.push({ type, pts, ferme, ...plus }), commun = { commun: true }; // commun : le même pour toutes les tailles
  t('coupe', piece.coupe, true);
  if (avant && piece.avant) t('avant', piece.avant, true);
  t('couture', piece.couture, true, { contour: true });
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
  t('repere', [f0, f1], false, commun);
  for (const [p, s] of [[f0, 1], [f1, -1]]) t('repere', [-0.45, 0, 0.45].map((k) => (k ? [p[0] + u[0] * s * 1 - u[1] * k, p[1] + u[1] * s * 1 + u[0] * k] : p)), false, commun);
  if (piece.pli) {
    const [a, b] = piece.pli;
    t('repere', [a, [a[0] + 1.2, a[1]], [b[0] + 1.2, b[1]], b], false, commun);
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

/** Un trait par taille : on le reconnaît sans la couleur. La taille de la personne garde le trait plein. */
const TRAITS = [[[1.2, 0.35], [0.76, 0.09, 0.36]], [[0.5, 0.25], [0.08, 0.36, 0.72]], [[1, 0.25, 0.05, 0.25], [0.1, 0.45, 0.2]], [[0.05, 0.22], [0.8, 0.35, 0]], [[0.7, 0.2, 0.05, 0.2, 0.05, 0.2], [0.42, 0.1, 0.6]]];
const traitsDe = (jeu) => { let i = 0; return jeu.map((t) => (t.mienne ? {} : { tirets: TRAITS[i % 5][0], couleur: TRAITS[i++ % 5][1] })); };
const memes = (a, b) => a.length === b.length && a.every((p, i) => dist(p, b[i]) < 0.03);
const memePiece = (a, b) => memes(a.coupe, b.coupe) && memes(a.crans.map((c) => c.p), b.crans.map((c) => c.p)) && memes(a.pinces.map((o) => o.T), b.pinces.map((o) => o.T));
/** Consignes d'une pièce dans toutes ses tailles : une fois si elles sont communes, sinon précédées de la taille. */
function consignes(l) {
  const t = l.flatMap((o) => o.toutes), communes = t[0].notes.filter((s) => t.every((o) => o.notes.includes(s))), propres = new Map();
  for (const { nom, notes } of t) for (const s of notes) if (!communes.includes(s)) propres.set(s, [...(propres.get(s) ?? []), nom]);
  return [...communes, ...[...propres].map(([s, noms]) => `${noms.join('-')} : ${s}`)];
}
/** Une bande graduée (ceinture) ne s'emboîte pas : ses repères se mélangeraient. */
const seule = (q) => !!q.reperes;

/** Pièce emboîtée : une ligne de coupe par taille, avec ses crans et ses pinces ; textes et droit-fil une seule fois. */
function emboiter(l, infos, gros) {
  const petite = l.reduce((m, o) => (boite(o.q.coupe).l * boite(o.q.coupe).h < boite(m.q.coupe).l * boite(m.q.coupe).h ? o : m));
  const fond = dessiner({ ...petite.q, notes: consignes(l) }, infos, gros), traits = [], textes = [...fond.textes];
  // Droit-fil, pliure et textes viennent de la plus petite, pour rester dans toutes.
  traits.push(...fond.traits.filter((t) => t.commun));
  for (const o of l) for (const t of dessiner(o.q, [], gros).traits) {
    if (t.commun || t.contour) continue; // les marges sont comprises : une seule ligne par taille
    traits.push({ ...t, ...(t.type === 'coupe' ? o.trait : { couleur: o.trait.couleur }) });
  }
  // Numéros : là où les lignes s'écartent le plus, chacun sur la sienne.
  const b = boite(petite.q.coupe), c = [b.x0 + b.l / 2, b.y0 + b.h / 2], loin = (q, a) => {
    const u = [Math.cos(a), Math.sin(a)];
    let m = 0;
    q.coupe.forEach((p, i) => { const s = q.coupe.at(i - 1), d = [p[0] - s[0], p[1] - s[1]], k = u[0] * d[1] - u[1] * d[0]; if (Math.abs(k) < 1e-9) return; const v = [s[0] - c[0], s[1] - c[1]], r = (v[0] * d[1] - v[1] * d[0]) / k, w = (v[0] * u[1] - v[1] * u[0]) / k; if (w >= 0 && w <= 1 && r > m) m = r; });
    return m;
  };
  const corps = 0.42 * gros, angles = (a) => l.map((_, i) => a + ((i - (l.length - 1) / 2) * corps * 2.2) / Math.max(3, loin(petite.q, a)));
  let best = [-1, 0];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * 2 * Math.PI, d = angles(a);
    // Écart le plus faible entre deux lignes, sur toute la place que prennent les numéros : on évite ainsi les coins.
    const e = Math.min(...[d[0], a, d.at(-1)].flatMap((g) => { const r = l.map((o) => loin(o.q, g)); return r.slice(1).map((v, k) => Math.abs(v - r[k])); }));
    if (e > best[0] + 1e-6) best = [e, a];
  }
  l.forEach((o, i) => {
    const a = angles(best[1])[i], r = loin(o.q, a) - corps * 0.6, s = o.noms.join('-');
    textes.push({ x: c[0] + r * Math.cos(a) - (Math.cos(a) > 0 ? corps * 0.8 * s.length : 0), y: c[1] + r * Math.sin(a) + corps / 2, s, c: corps, couleur: o.trait.couleur });
  });
  return { traits, textes, b: boite(l.flatMap((o) => o.q.coupe)) };
}

/** Dessins d'un jeu de tailles, pièce par pièce. */
function dessinerJeu(jeu, infos, gros) {
  const styles = traitsDe(jeu), ids = [...new Set(jeu.flatMap((t) => [...t.patron.pieces, ...t.patron.doublures].map((q) => q.id)))];
  return ids.flatMap((id) => {
    const l = [];
    jeu.forEach((t, i) => {
      const q = [...t.patron.pieces, ...t.patron.doublures].find((o) => o.id === id), pareille = q && l.find((o) => memePiece(o.q, q));
      if (pareille) { pareille.noms.push(t.nom); pareille.toutes.push({ nom: t.nom, notes: q.notes }); if (t.mienne) pareille.trait = styles[i]; } else if (q) l.push({ q, noms: [t.nom], toutes: [{ nom: t.nom, notes: q.notes }], trait: styles[i] });
    });
    if (l.length === 1 || seule(l[0].q)) return l.map((o) => dessiner({ ...o.q, notes: consignes([o]), titre: o.noms.length === jeu.length ? o.q.titre : `${o.q.titre} ${o.noms.join('-')}` }, infos, gros));
    return [emboiter(l, infos, gros)];
  });
}

const mesures = (p) => `${enBas(p.vetement) ? 'Taille' : `Poitrine ${fmt(p.poitrine)} · taille`} ${fmt(p.taille)} · hanches ${fmt(p.hanches)}`;

function cartouche(patron, jeu) {
  const p = patron.mesures, c = 10, retouches = Object.entries(patron.retouches).map(([k, v]) => `${RETOUCHES[k].cause.toLowerCase()} ${fmt(v)}`);
  const lignes = [`${VETEMENTS[p.vetement]} ${GENRES[p.genre].nom.toLowerCase()} sur mesure`, `${mesures(p)} · longueur ${fmt(p.longueur)} cm`,
    `Marges comprises : ${fmt(p.marge)} cm, milieu dos ${fmt(p.margeDos)} cm, ourlet ${fmt(p.ourlet)} cm`,
    ...(retouches.length ? replier(`Retouches (cm) : ${retouches.join(', ')}`, 62) : []),
    'Trait plein : couper. Tirets : coudre.', 'Imprimer à 100 %, sans ajuster à la page.', 'Patron non testé : faire une toile avant de couper.'];
  const legende = [];
  if (jeu) {
    lignes[0] = `${VETEMENTS[p.vetement]} ${GENRES[p.genre].nom.toLowerCase()}, tailles ${jeu.map((t) => t.nom).join(', ')}`;
    lignes.splice(1, 1, `Longueur ${fmt(p.longueur)} cm. Marges, crans et pinces : suivre la ligne de sa taille.`);
    lignes.splice(lignes.indexOf('Trait plein : couper. Tirets : coudre.'), 1);
    const y = c + 1.2 + lignes.length * 0.75;
    traitsDe(jeu).forEach((t, i) => {
      const { nom, surMesure, metrage, metrage2, patron: q } = jeu[i];
      legende.push({ trait: { type: 'coupe', pts: [[0, y + i * 0.75 - 0.15], [2.6, y + i * 0.75 - 0.15]], ...t }, texte: { x: 3, y: y + i * 0.75, s: `${nom}${surMesure ? ' (mes mesures)' : ''} : ${mesures(q.mesures).toLowerCase()}${metrage ? ` · tissu ${fmt(metrage / 100, 2)}${metrage2 ? ` + ${fmt(metrage2 / 100, 2)}` : ''} m` : ''}`, c: 0.4, couleur: t.couleur } });
    });
  }
  const H = c + 0.7 + (lignes.length + legende.length) * 0.75 + (jeu ? 0.4 : 0);
  return {
    traits: [{ type: 'coupe', ferme: true, pts: [[0, 0], [c, 0], [c, c], [0, c]] }, ...legende.map((l) => l.trait)],
    textes: [{ x: 1, y: 4.8, s: 'Carré témoin', c: 0.6 }, { x: 1, y: 5.8, s: '10 × 10 cm', c: 0.6 },
      ...lignes.map((s, i) => ({ x: 0, y: c + 1 + i * 0.75, s, c: i ? 0.42 : 0.65 })), ...legende.map((l) => l.texte)],
    b: { x0: 0, y0: 0, x1: 18, y1: H, l: 18, h: H },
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

export function planche(patron, largeur, avecCartouche = true, gros = 1, avant = false, jeu = null) {
  const p = patron.mesures;
  const infos = jeu ? [`Tailles ${jeu.map((t) => t.nom).join(', ')}`] : [mesures(p)];
  let blocs = [...(avecCartouche ? [cartouche(patron, jeu)] : []), ...(jeu ? dessinerJeu(jeu, infos, gros) : [...patron.pieces, ...patron.doublures].map((q) => dessiner(q, infos, gros, avant)))];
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
export function meilleurePlanche(patron, cle, jeu = null) {
  if (cle === 'projecteur') return { pl: planche(patron, 130, true, 1, false, jeu), dec: null };
  const f = FORMATS[cle], l = f.l - 2 * MARGE_PAGE;
  let best = null;
  for (const n of cle === 'a4' ? [3, 4, 5, 6, 7] : [1, 2]) {
    const pl = planche(patron, n * l, cle !== 'a4', 1, false, jeu), dec = decouper(pl, f);
    if (!best || dec.pages.length < best.dec.pages.length) best = { pl, dec };
  }
  return best;
}

const STYLES = { coupe: [0.05], couture: [0.03, [0.4, 0.25]], pince: [0.03, [0.4, 0.25]], repere: [0.03], cadre: [0.015] };

function tracer(page, pl, ox, oy, gros = 1) {
  for (const t of pl.traits) { const [e, tirets] = STYLES[t.type]; page.ligne(t.pts.map(([x, y]) => [x + ox, y + oy]), { epaisseur: e * gros, tirets: t.tirets ?? tirets, ferme: t.ferme, couleur: t.couleur }); }
  for (const t of pl.textes) page.texte(t.x + ox, t.y + oy, t.s, t.c, t.vertical ? 90 : t.bas ? -90 : 0, t.couleur);
}

/** jeu : plusieurs tailles emboîtées (voir gradation.js) ; sans lui, le patron seul. */
export function pdfPatron(patron, cle, jeu = null) {
  if (jeu?.length < 2) jeu = null;
  const pdf = creerPdf(), { pl, dec } = meilleurePlanche(patron, cle, jeu);
  if (!dec) {
    tracer(pdf.page(pl.l + 2, pl.h + 2), pl, 1, 1, 2);
    return { octets: pdf.octets(), pages: 1, l: pl.l + 2, h: pl.h + 2 };
  }
  const f = FORMATS[cle];
  if (cle === 'a4') {
    const g = pdf.page(f.l, f.h);
    g.texte(1.5, 2.5, 'Plan d’assemblage', 0.8);
    ['Imprimer à 100 %, puis vérifier le carré témoin de 10 cm.', 'Couper chaque page sur son cadre à droite et en bas,', 'puis coller sur la marge de la page suivante, cadre contre cadre.', 'Le plan des pages est à droite du carré témoin.'].forEach((s, i) => g.texte(1.5, 3.6 + i * 0.65, s, 0.42));
    const c = cartouche(patron, jeu);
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
