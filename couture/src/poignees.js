// Poignées à tirer sur l'essayage : chacune tient un réglage du patron ou une mesure du mannequin.
import { BORNES, POSSIBLE, UTILE, enBas, jambes, sansTaille } from './jupe.js';

const BAS = [0, -1, 0], HAUT = [0, 1, 0], DEVANT = [0, 0, 1], DOS = [0, 0, -1];

/**
 * Poignées utiles pour ce vêtement.
 * Chacune : { id, cle, nom, unite, point: indice de particule ou [x, y, z], axe: sens où la valeur augmente,
 * face: côté d'où on la voit, gain: cm parcourus pour une unité, min: valeur en dessous de laquelle rien ne bouge }.
 */
export function poigneesVetement(patron, m, corps) {
  const p = patron.params, l = [], { lBas } = patron;
  const piece = (nom, dos, s) => m.pieces.find((q) => q.nom === nom && !!q.dos === dos && q.signe === s);
  /** Point du tissu le plus proche d'un endroit du patron. */
  const pres = (pc, x, y, liste = pc.pts.map((_, i) => i)) => {
    let b = liste[0], d = Infinity;
    for (const i of liste) { const e = Math.hypot(pc.pts[i][0] - x, pc.pts[i][1] - y); if (e < d) { d = e; b = i; } }
    return m.particule[pc.base + b];
  };
  const nomCorps = piece('jupe', false, 1) ? 'jupe' : piece('jambe', false, 1) ? 'jambe' : 'corsage', nomBas = piece('volant', false, 1) ? 'volant' : nomCorps;
  /** Point de l'ourlet à la fraction t entre le milieu et le côté. */
  const ourlet = (dos, s, t) => {
    const pc = piece(nomBas, dos, s), o = pc.bord.ourlet, xs = o.map((i) => pc.pts[i][0]), a = Math.min(...xs), x = a + (Math.max(...xs) - a) * t;
    return m.particule[pc.base + o.reduce((b, i) => (Math.abs(pc.pts[i][0] - x) < Math.abs(pc.pts[b][0] - x) ? i : b))];
  };
  const cote = (nom, dos, s, y) => { const pc = piece(nom, dos, s), b = pc.bord.cote; return m.particule[pc.base + b.reduce((u, i) => (Math.abs(pc.pts[i][1] - y) < Math.abs(pc.pts[u][1] - y) ? i : u))]; };
  const dire = (cle, nom, unite, point, axe, face, gain = 1, id = cle) => l.push({ id, cle, nom, unite, point, axe, face, gain });

  for (const dos of [false, true]) dire('longueur', 'Longueur', 'cm', ourlet(dos, -1, 0.5), BAS, dos ? DOS : DEVANT, 1, dos ? 'longueur-dos' : 'longueur');
  // Une coupe droite ne s'évase que sous les hanches : trop courte, il n'y a rien à tirer.
  if (UTILE.evasement(p) && !(sansTaille(p.vetement) && lBas < p.hautHanches + 3)) dire('evasement', 'Évasement', '°', ourlet(false, 1, 1), [1, 0, 0], null, Math.max(0.3, lBas * 0.011));
  if (UTILE.fronces(p)) dire('fronces', 'Fronces', '×', ourlet(false, 1, 1), [1, 0, 0], null, 14);
  if (UTILE.largeurBas(p)) dire('largeurBas', 'Bas de jambe', 'cm', ourlet(false, 1, 1), [1, 0, 0], null, 0.35);
  // Une coupe droite n'est jamais plus étroite aux hanches qu'à la poitrine : la poignée part de là.
  const min = Math.max(0, Math.ceil(2 * (2 * patron.demis.reduce((t, d) => t + (d.hancheMini ?? 0), 0) - p.hanches)) / 2);
  if (p.bas !== 'fronce' && min < BORNES.aisanceHanches[1] - 1) {
    dire('aisanceHanches', 'Aisance hanches', 'cm', cote(nomCorps, false, -1, Math.min(p.hautHanches, lBas * 0.7)), [-1, 0, 0], null, 0.5);
    l.at(-1).min = min;
  }
  if (p.volant > 0) dire('volant', 'Volant', 'cm', pres(piece('volant', false, 1), piece('volant', false, 1).pts.reduce((a, q) => Math.max(a, q[0]), 0) / 2, 0), HAUT, DEVANT);
  if (POSSIBLE.fente(p)) dire('fente', 'Fente', 'cm', pres(piece(nomCorps, true, 1), 0, lBas - p.fente), HAUT, DOS);
  if (enBas(p.vetement)) return l;

  const devant = piece('corsage', false, -1), dos = piece('corsage', true, 1), buste = -corps.yPoitrine;
  const large = Math.max(...devant.pts.filter((q) => Math.abs(q[1] - buste) < 5).map((q) => q[0]));
  dire('aisancePoitrine', 'Aisance poitrine', 'cm', pres(devant, large * 0.78, buste), [-1, 0, 0], DEVANT, 0.5);
  if (UTILE.cassure(p)) dire('cassure', 'Revers', 'cm', pres(piece('corsage', false, 1), 0, -p.cassure), HAUT, DEVANT);
  if (UTILE.decolleteDevant(p)) {
    const bout = (pc, f) => m.particule[pc.base + pc.bord.encolure.reduce((b, i) => (f(pc.pts[i]) < f(pc.pts[b]) ? i : b))];
    dire('decolleteDevant', 'Décolleté', 'cm', bout(devant, (q) => q[0]), BAS, DEVANT);
    dire('decolleteDos', 'Décolleté dos', 'cm', bout(dos, (q) => q[0]), BAS, DOS);
    dire('echancrure', 'Ouverture d’encolure', 'cm', bout(piece('corsage', false, 1), (q) => -q[0]), [0.93, -0.37, 0], null);
  }
  if (UTILE.longueurManche(p)) {
    const pc = piece('manche', false, 1), o = pc.bord.ourlet;
    dire('longueurManche', 'Longueur de manche', 'cm', m.particule[pc.base + o[Math.floor(o.length / 2)]], p.longueurManche > corps.bras.coude ? corps.bras.d2 : corps.bras.d, null);
  }
  return l;
}

/** Épingles posées sur le tissu ; celle qu'on a choisie montre ses réglages. */
export function poigneesPince(patron, m, choisi) {
  return patron.pincements.flatMap((d, i) => {
    if (!d) return [];
    const pc = m.pieces.find((q) => q.nom === (d.zone === 'long' ? 'corsage' : d.zone) && !!q.dos === d.dos && q.signe === d.s);
    if (!pc) return [];
    const pres = ([x, y]) => m.particule[pc.base + pc.pts.reduce((b, q, k) => (Math.hypot(q[0] - x, q[1] - y) < Math.hypot(pc.pts[b][0] - x, pc.pts[b][1] - y) ? k : b), 0)];
    const point = pres(d.lieu), [x, , z] = m.positions.slice(3 * point, 3 * point + 3), l = Math.hypot(x, z) || 1, commun = { i, point, face: [x / l, 0, z / l], unite: 'cm', ...(d.cote ? { seuil: -0.4 } : {}) };
    const nom = `Pincement ${i + 1}, ${d.dos ? 'dos' : 'devant'}`;
    return [{ ...commun, id: `pin-${i}`, type: 'epingle', nom, choisi: i === choisi }, ...(i === choisi ? [
      { ...commun, id: `retirer-${i}`, type: 'retirer', nom: 'Retirer ce pincement', ecran: true, ecart: -1 },
      { ...commun, id: `prise-${i}`, cle: 'prise', nom: 'Prise', ecran: true, ecart: 1, gain: 3 },
      { ...commun, id: `long-${i}`, cle: 'long', nom: 'Longueur', point: pres(d.bas), axe: BAS, gain: 0.5, ecart: 'bas', demi: Math.abs(d.bas[1] - d.lieu[1]) },
    ] : [])];
  });
}

/** Mesures du mannequin : les tours s'élargissent plus lentement que la main, pour rester précis. */
export function poigneesCorps(p, corps) {
  const l = [], yE = corps.yEpaule, { retouche } = p, chute = retouche?.epaule ?? 0;
  const sur = (y, a) => { const [x, z] = corps.surface(y, a, 1.02); return [x, y, z]; };
  const dire = (cle, nom, point, axe, face, gain = 1) => l.push({ id: cle, cle, nom, unite: 'cm', point, axe, face, gain });
  dire('taille', 'Tour de taille', sur(0, 1.35), [1, 0, 0], null, 0.5);
  dire('hanches', 'Tour de hanches', sur(-p.hautHanches, -1.35), [-1, 0, 0], null, 0.5);
  dire('hautHanches', 'Hauteur taille-hanches', sur(-p.hautHanches, 0.5), BAS, DEVANT);
  if (jambes(p.vetement)) {
    const j = corps.jambe, y = j.haut - 5;
    dire('cuisse', 'Tour de cuisse', [j.cx(y) + j.rayon(y) * j.forme(y)[0], y, 0], [1, 0, 0], null, 0.5);
    dire('montant', 'Hauteur de montant', [0, j.haut, corps.section(j.haut)[1]], BAS, DEVANT);
  }
  if (enBas(p.vetement)) return l;
  dire('poitrine', 'Tour de poitrine', sur(corps.yPoitrine, -1), [-1, 0, 0], DEVANT, 0.5);
  dire('epaule', 'Longueur d’épaule', sur(yE - 4.4 - chute, 1.5), [1, 0, 0], null);
  dire('encolure', 'Tour d’encolure', sur(yE + 2, -1.5), [-1, 0, 0], null, 0.5);
  dire('longueurDos', 'Longueur taille dos', sur(yE, Math.PI), HAUT, DOS);
  dire('carrure', 'Carrure dos', sur(yE - 11, Math.PI - 1), [1, 0, 0], DOS, 0.6);
  if (corps.bras) dire('bras', 'Tour de bras', corps.bras.lieu(13, 0, corps.bras.rayon(13)), corps.bras.repere(13)[1], null, 0.5);
  return l;
}

/** Valeur atteinte après avoir tiré de d cm le long de l'axe. */
export function tirer({ gain }, depart, d, { min, max, pas }) {
  const v = Math.round((depart + d / gain) / pas) * pas;
  return +Math.min(max, Math.max(min, v)).toFixed(2);
}
