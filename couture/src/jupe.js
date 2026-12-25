// Tracé d'une jupe sur mesure : devant au pli, dos avec couture milieu, ceinture droite.
//
// On trace d'abord une jupe droite avec ses pinces. L'évasement se fait comme à la main :
// on ferme les pinces en pivotant sur leur pointe, ce qui ouvre le bas, puis, si on veut
// plus d'ampleur, on écarte le patron en pivotant sur la ligne de taille.
import { modifier } from './libre.js';
import {
  IDENTITE, appliquer, bezier, boite, composer, couper, courbeTangente, croiser, decaler, dist,
  lerp, longueur, pivot, pointA, reechantillonner, refleter, sansBoucles, tourner, unitaire,
} from './geom.js';

export const TAILLES = [34, 36, 38, 40, 42, 44, 46, 48, 50, 52];

export const TAILLES_HOMME = [44, 46, 48, 50, 52, 54, 56, 58, 60];

/** Mesures indicatives d'une taille française, en cm. */
export function mesuresStandard(t, genre = 'femme') {
  if (genre === 'homme') {
    const i = (t - 50) / 2, g = Math.max(0, i - 2); // au-delà du 54, le ventre prend plus vite
    return {
      poitrine: 100 + 4 * i, taille: 86 + 4 * i + g, hanches: 101 + 3.4 * i,
      longueurDos: 46 + 0.4 * i, longueurDevant: 46.5 + 0.5 * i, epaule: 15 + 0.3 * i, carrure: 41 + 1.2 * i,
      hauteurPoitrine: 25 + 0.5 * i, ecartPoitrine: 21 + 0.6 * i, encolure: 40 + i, bras: 32 + 1.2 * i, poignet: 17.5 + 0.4 * i,
      montant: 26.5 + 0.4 * i, cuisse: 57 + 2 * i,
    };
  }
  const i = (t - 40) / 2, g = Math.max(0, i - 2); // au-delà du 44, les tours augmentent plus vite
  return {
    poitrine: 92 + 4 * i + 2 * g, taille: 72 + 4 * i + 2 * g, hanches: 98 + 4 * i + 2 * g,
    longueurDos: 41.5 + 0.3 * i, longueurDevant: 45 + 0.6 * i, epaule: 12 + 0.2 * i, carrure: 35.5 + i,
    hauteurPoitrine: 27 + 0.7 * i, ecartPoitrine: 18.5 + 0.6 * i, encolure: 36 + i, bras: 28 + 1.3 * i, poignet: 16 + 0.4 * i,
    montant: 27 + 0.4 * i, cuisse: 57 + 2.2 * i,
  };
}

export const DEFAUT = {
  ...mesuresStandard(40), hautHanches: 20, longueur: 60,
  aisancePoitrine: 4, aisanceTaille: 1, aisanceHanches: 4, evasement: 12, fente: 0,
  decolleteDevant: 2, decolleteDos: 0, echancrure: 1,
  fronces: 2, volant: 0, ampleurVolant: 1.6, longueurManche: 24, largeurBas: 40,
  cassure: 14, serrage: 11,
  ceinture: 4, marge: 1, margeDos: 2, ourlet: 3,
};

export const BORNES = {
  poitrine: [70, 160], taille: [50, 150], hanches: [70, 170], hautHanches: [14, 28], longueur: [18, 115],
  longueurDos: [34, 50], longueurDevant: [35, 60], epaule: [9, 16], carrure: [28, 50],
  hauteurPoitrine: [20, 40], ecartPoitrine: [14, 30], encolure: [30, 50], bras: [20, 50], poignet: [12, 26], montant: [20, 40], cuisse: [36, 95],
  aisancePoitrine: [0, 20], aisanceTaille: [0, 6], aisanceHanches: [0, 16], evasement: [0, 60], fente: [0, 40],
  decolleteDevant: [0, 20], decolleteDos: [0, 22], echancrure: [0, 6],
  fronces: [1.3, 2.5], volant: [0, 35], ampleurVolant: [1.2, 2.5], longueurManche: [18, 70], largeurBas: [26, 90],
  cassure: [0, 22], serrage: [2, 20],
  ceinture: [2, 8], marge: [0, 3], margeDos: [0, 4], ourlet: [0, 8],
};

export const VETEMENTS = { jupe: 'Jupe', robe: 'Robe', trapeze: 'Robe trapèze', haut: 'Haut à basque', top: 'Top droit', chemise: 'Chemise', tshirt: 'T-shirt', gilet: 'Gilet', sweat: 'Sweat', veste: 'Veste', manteau: 'Manteau', pantalon: 'Pantalon', short: 'Short' };
export const GENRES = {
  femme: { nom: 'Femme', tailles: TAILLES, milieu: 40, vetements: ['jupe', 'robe', 'trapeze', 'haut', 'top', 'chemise', 'tshirt', 'sweat', 'gilet', 'veste', 'manteau', 'pantalon', 'short'] },
  homme: { nom: 'Homme', tailles: TAILLES_HOMME, milieu: 50, vetements: ['chemise', 'tshirt', 'sweat', 'gilet', 'veste', 'manteau', 'pantalon', 'short'] },
};
export const ENCOLURES = { rond: 'Ronde', v: 'En V', carre: 'Carrée', bateau: 'Bateau', coeur: 'Cœur' };
/** Options à choix : la première valeur est celle par défaut. */
export const CHOIX = {
  formeEncolure: ENCOLURES,
  bas: { lisse: 'Lisse', fronce: 'Froncé' },
  manche: { sans: 'Sans', droite: 'Droites', deux: 'Tailleur', cloche: 'Cloche', ballon: 'Ballon', poignet: 'À poignet', cotes: 'À bord-côte' },
  col: { sans: 'Sans col', claudine: 'Claudine', chemise: 'Chemise', officier: 'Officier', tailleur: 'À revers', capuche: 'Capuche' },
  ouverture: { dos: 'Fermé au dos', devant: 'Boutonné devant' },
  poches: { sans: 'Sans', plaquees: 'Plaquées', couture: 'Dans la couture', rabat: 'À rabat', kangourou: 'Kangourou' },
  boutonnage: { droit: 'Droit, un rang', croise: 'Croisé, deux rangs' },
  empiecement: { sans: 'Uni', epaules: 'À empiècement', pli: 'Empiècement et pli' },
  lien: { sans: 'Sans', nouer: 'À nouer' },
  pan: { droit: 'Droit', arrondi: 'Arrondi', pointes: 'En pointes' },
};
export const veste = (p) => p.vetement === 'veste';
/** Construction de manteau : croisure, parementures, doublure. Une veste en est la version courte et ajustée. */
export const manteau = (p) => p.vetement === 'manteau' || veste(p);
export const sansTaille = (v) => ['trapeze', 'top', 'chemise', 'tshirt', 'sweat', 'gilet', 'veste', 'manteau'].includes(v);
export const court = (v) => ['haut', 'top', 'chemise', 'tshirt', 'sweat', 'gilet'].includes(v);
/** Vêtement en maille, enfilé par la tête. */
export const maille = (p) => p.vetement === 'tshirt' || p.vetement === 'sweat';
/** Hauteur finie du bord-côte cousu en bas, comprise dans la longueur. */
export const bordCote = (p) => (p.vetement === 'sweat' ? 6 : 0);
export const jambes = (v) => v === 'pantalon' || v === 'short';
/** Vêtement du bas, monté sur une ceinture. */
export const enBas = (v) => v === 'jupe' || jambes(v);
/** Coupes sans pince de poitrine : homme, et maille qui s'étire. */
export const sansPince = (p) => p.genre === 'homme' || maille(p);
const COL_DEBOUT = ['chemise', 'officier'];
export const colDebout = (p) => COL_DEBOUT.includes(p.col);
/** Une option a-t-elle un sens pour ces réglages ? Sert au tracé comme à l'interface. */
export const POSSIBLE = {
  ouverture: (p) => !['chemise', 'gilet'].includes(p.vetement) && !maille(p) && !manteau(p) && !jambes(p.vetement),
  bas: (p) => !sansTaille(p.vetement) && !jambes(p.vetement),
  manche: (p) => !enBas(p.vetement) && p.vetement !== 'gilet',
  col: (p) => !enBas(p.vetement) && p.formeEncolure === 'rond' && !['tshirt', 'gilet'].includes(p.vetement),
  poches: (p) => !['haut', 'top', 'gilet'].includes(p.vetement),
  volant: (p) => !court(p.vetement) && !jambes(p.vetement) && p.ouverture !== 'devant',
  fente: (p) => !court(p.vetement) && !jambes(p.vetement) && (p.ouverture !== 'devant' || manteau(p)) && !p.volant,
  boutonnage: manteau,
  empiecement: (p) => p.vetement === 'chemise',
  lien: (p) => ['manteau', 'trapeze'].includes(p.vetement),
  pan: (p) => ['chemise', 'gilet'].includes(p.vetement),
  doublure: (p) => ['jupe', 'robe', 'trapeze', 'gilet'].includes(p.vetement) || manteau(p),
};
/** Un col debout ou à revers fixe lui-même la forme de l'encolure. */
export const colLibre = (p) => !colDebout(p) && p.col !== 'tailleur';
/** Ce réglage chiffré agit-il sur ce vêtement ? */
export const UTILE = {
  largeurBas: (p) => jambes(p.vetement), evasement: (p) => p.bas !== 'fronce' && !jambes(p.vetement), fronces: (p) => p.bas === 'fronce',
  ampleurVolant: (p) => p.volant > 0, longueurManche: (p) => p.manche !== 'sans', cassure: (p) => p.col === 'tailleur', serrage: (p) => p.lien === 'nouer',
  decolleteDevant: colLibre, decolleteDos: colLibre, echancrure: colLibre,
};
/** Une valeur précise d'une option est-elle disponible ? */
export function permis(p, cle, v) {
  if (v === 'tailleur' || v === 'rabat') return manteau(p);
  if (v === 'deux') return manteau(p);
  if (cle === 'pan') return v === 'droit' || v === (p.vetement === 'gilet' ? 'pointes' : 'arrondi');
  if (v === 'capuche') return p.vetement === 'sweat' || p.vetement === 'manteau';
  if (v === 'cotes' || v === 'kangourou') return p.vetement === 'sweat';
  if (p.vetement === 'sweat') { const l = { manche: ['sans', 'droite'], col: ['sans'], poches: ['sans'], formeEncolure: ['rond', 'v'] }[cle]; if (l) return l.includes(v); }
  if (manteau(p) && cle === 'manche') return ['droite', 'cloche'].includes(v);
  if (manteau(p) && cle === 'formeEncolure') return ['rond', 'v'].includes(v);
  if (cle === 'col' && COL_DEBOUT.includes(v)) return p.ouverture === 'devant';
  if (cle === 'poches' && v === 'couture') return !court(p.vetement);
  return true;
}
/** Réglages de départ d'un vêtement, selon la personne. */
export function depart(vetement, genre, hh = 20) {
  const h = genre === 'homme', base = { vetement, manche: 'sans', col: 'sans', ouverture: 'dos', poches: 'sans', volant: 0, fente: 0, bas: 'lisse', evasement: 12, formeEncolure: 'rond', decolleteDevant: 2, decolleteDos: 0, echancrure: 1, aisancePoitrine: 4, aisanceHanches: 4, longueur: 60, longueurManche: 24, empiecement: 'sans', lien: 'sans', serrage: 11, pan: 'droit', doublure: false, boutonnage: 'droit', cassure: 14 };
  return { ...base, ...{
    haut: { longueur: hh + 1 }, top: { longueur: hh + 4, aisancePoitrine: 8 }, trapeze: { aisancePoitrine: 8, serrage: 3 },
    chemise: { empiecement: 'epaules', pan: 'arrondi', longueur: hh + (h ? 12 : 9), aisancePoitrine: h ? 14 : 10, evasement: h ? 0 : 6, manche: 'poignet', longueurManche: h ? 63 : 58, col: 'chemise', ouverture: 'devant', poches: h ? 'plaquees' : 'sans' },
    tshirt: { longueur: hh + 5, aisancePoitrine: h ? 10 : 8, evasement: h ? 0 : 4, manche: 'droite', longueurManche: h ? 24 : 20, decolleteDevant: 1 },
    sweat: { longueur: hh + (h ? 10 : 8), aisancePoitrine: h ? 18 : 14, aisanceHanches: h ? 14 : 10, evasement: 0, manche: 'cotes', longueurManche: h ? 65 : 60, col: 'capuche', poches: 'kangourou', decolleteDevant: 1 },
    veste: { longueur: h ? 30 : 28, aisancePoitrine: h ? 14 : 10, aisanceHanches: h ? 9 : 7, evasement: h ? 0 : 4, manche: 'deux', longueurManche: h ? 64 : 59, col: 'tailleur', ouverture: 'devant', poches: 'rabat', doublure: true, cassure: h ? 2 : 4 },
    gilet: { pan: 'pointes', longueur: hh + 1, aisancePoitrine: 8, evasement: 0, formeEncolure: 'v', decolleteDevant: 15, ouverture: 'devant' },
    manteau: { longueur: h ? 58 : 62, aisancePoitrine: h ? 20 : 16, aisanceHanches: h ? 14 : 12, evasement: h ? 2 : 6, manche: 'deux', longueurManche: h ? 66 : 61, col: 'tailleur', ouverture: 'devant', poches: 'rabat', doublure: true, fente: h ? 24 : 0 },
    pantalon: { longueur: h ? 104 : 101, aisanceHanches: h ? 6 : 4, largeurBas: 40, poches: 'couture' },
    short: { longueur: 45, aisanceHanches: h ? 6 : 4, largeurBas: 64, poches: 'couture' },
  }[vetement] };
}
/** Tissu conseillé quand on n'en a pas encore choisi un. */
export const TISSU_CONSEILLE = { chemise: 'oxford', tshirt: 'jersey', sweat: 'molleton', gilet: 'tweed', veste: 'flanelle', manteau: 'lainage', pantalon: 'gabardine', short: 'gabardine' };

/** Ramène des réglages quelconques dans les limites du tracé. */
export function nettoyer(p) {
  const r = {};
  for (const k in DEFAUT) {
    const v = Number(p?.[k]), [min, max] = BORNES[k];
    r[k] = p?.[k] !== '' && p?.[k] != null && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : DEFAUT[k];
  }
  r.genre = p?.genre === 'homme' ? 'homme' : 'femme';
  const liste = GENRES[r.genre].vetements;
  r.vetement = liste.includes(p?.vetement) ? p.vetement : liste[0];
  for (const k in CHOIX) r[k] = Object.hasOwn(CHOIX[k], p?.[k]) ? p[k] : Object.keys(CHOIX[k])[0];
  r.doublure = p?.doublure === true;
  if (!POSSIBLE.ouverture(r)) r.ouverture = ['chemise', 'gilet'].includes(r.vetement) || manteau(r) ? 'devant' : 'dos';
  if (!permis(r, 'formeEncolure', r.formeEncolure)) r.formeEncolure = 'rond';
  for (const k of ['bas', 'manche', 'col', 'poches', 'boutonnage', 'empiecement', 'lien', 'pan']) if (!POSSIBLE[k](r) || !permis(r, k, r[k])) r[k] = Object.keys(CHOIX[k])[0];
  if (manteau(r) && r.manche === 'sans') r.manche = 'droite';
  if (colDebout(r) || r.col === 'tailleur') r.decolleteDevant = r.decolleteDos = r.echancrure = 0; // le pied de col suit la base du cou
  if (r.pan !== 'droit') r.ourlet = Math.min(r.ourlet, 1); // un bas en courbe ou en pointe ne se replie pas plus
  if (!POSSIBLE.volant(r)) r.volant = 0;
  if (!POSSIBLE.doublure(r)) r.doublure = false;
  r.longueur = Math.max(r.longueur, jambes(r.vetement) ? r.montant + 7 : r.hautHanches + (court(r.vetement) ? 1 + bordCote(r) : veste(r) ? 6 : 12));
  r.montant = Math.max(r.montant, r.hautHanches + 4);
  r.volant = Math.min(r.volant, r.longueur - r.hautHanches - 8);
  if (r.volant < 5) r.volant = 0;
  if (!court(r.vetement) && r.longueur - r.volant < (jambes(r.vetement) ? 32 : veste(r) ? r.hautHanches + 4 : 38)) r.poches = 'sans';
  if (sansTaille(r.vetement)) r.evasement = Math.min(r.evasement, 24); // évasé par le côté seulement
  r.fente = POSSIBLE.fente(r) ? Math.max(0, Math.min(r.fente, r.longueur - r.hautHanches - 3)) : 0;
  return r;
}

const CROISURE = 3;
const REMONTEE = 1.2; // la taille remonte vers le côté
const PIVOTS = 6;

/** Part de la taille reprise au dos seulement : p.taille est déjà réduite, on rend au devant ce qu'il ne perd pas. */
const repriseDos = (p, dos) => ((dos ? -1 : 1) * (p.retouche?.baille ?? 0)) / 4;

/** Quart de jupe froncée : un rectangle dont le haut se resserre sur la taille. */
function quartFronce(p, dos) {
  const Wq = (p.taille + p.aisanceTaille) / 4 + (dos ? -1 : 1) + repriseDos(p, dos), L = p.longueur;
  const l = Math.max(Wq * p.fronces, (p.hanches + Math.max(6, p.aisanceHanches)) / 4), pied = [0, L - (dos ? p.fente : 0)];
  const ligne = (a, b) => reechantillonner([a, b], 20);
  const taille = [ligne([0, 0], [l, 0])], cote = ligne([l, 0], [l, L]), ourlet = ligne([0, L], [l, L]);
  return {
    zone: 'jupe', dos, taille, pinces: [], cote, ourlet, milieu: [[0, 0], [0, L]], hancheCote: [l, Math.min(p.hautHanches, L)],
    longTaille: Wq, largeTaille: l, fronce: l / Wq,
    bords: [
      { nom: 'taille', segs: taille, pinces: [] }, { nom: 'cote', segs: [cote] }, { nom: 'ourlet', segs: [[...ourlet].reverse()] },
      ...(dos && p.fente ? [{ nom: 'fente', segs: [[[0, L], pied]] }] : []), { nom: 'milieu', segs: [[pied, [0, 0]]] },
    ],
  };
}

function quart(p, dos, cote, placePince) {
  if (p.bas === 'fronce') return quartFronce(p, dos);
  const Hq = (p.hanches + p.aisanceHanches) / 4;
  const Wq = (p.taille + p.aisanceTaille) / 4 + (dos ? -1 : 1) + repriseDos(p, dos);
  const L = p.longueur, hh = p.hautHanches;
  const y0 = dos ? 0.8 + (p.retouche?.dos ?? 0) : -(p.retouche?.devant ?? 0);
  let total = Hq - Wq - cote;                 // à absorber par les pinces
  const nb = total < 0.4 ? 0 : total > 3.6 ? 2 : 1;
  const places = nb === 2 ? (dos ? [0.36, 0.68] : [0.45, 0.74]) : [placePince ?? (dos ? 0.5 : 0.55)];
  const long = dos ? [0.66, 0.6] : [0.48, 0.44];
  let xw = Hq - cote;

  let pinces, ferme, C, courbe, limites;
  for (let tour = 0; tour < 12; tour++) {
    // Pinces dressées sur la jupe droite.
    let x = 0;
    pinces = [];
    for (let i = 0; i < nb; i++) {
      const d = total / nb;
      x = (xw - total) * places[i] + d * i + d / 2;
      const y = y0 - (y0 + REMONTEE) * (x / xw) ** 2, l = hh * long[i];
      pinces.push({ x, d, T: [x, y + l], angle: 2 * Math.atan(d / 2 / l) });
    }
    // Pinces fermées : la taille se dessine alors en une seule courbe lisse.
    C = [IDENTITE];
    for (const q of pinces) C.push(composer(C.at(-1), pivot(q.T, q.angle)));
    ferme = pinces.map((q, i) => ({ ...q, Tf: appliquer(C[i], q.T), axe: tourner(C[i], unitaire(q.T, [q.x - q.d / 2, q.T[1] - hh * long[i]])) }));
    const haut = [xw, -REMONTEE], c1 = [xw + cote * 0.45, hh * 0.35];
    const M = C.at(-1), tc = tourner(M, unitaire(haut, c1));
    courbe = courbeTangente([{ p: [0, y0], t: [1, 0] }, { p: appliquer(M, haut), t: [tc[1], -tc[0]] }], 80);
    const ecart = longueur(courbe) - Wq;
    if (Math.abs(ecart) < 0.005) break;
    if (nb) total += ecart; else xw -= ecart;
  }
  // Repère où chaque pince coupe la courbe de taille.
  for (const q of ferme) {
    let l = 0;
    for (let i = 1; i < courbe.length; i++) {
      const X = croiser(courbe[i - 1], unitaire(courbe[i - 1], courbe[i]), q.Tf, q.axe);
      const s = dist(courbe[i - 1], courbe[i]);
      if (X && dist(X, courbe[i - 1]) <= s + 1e-6 && dist(X, courbe[i]) <= s + 1e-6) { q.s = l + dist(X, courbe[i - 1]); q.A = X; break; }
      l += s;
    }
  }

  // Répartition de l'évasement.
  const a = (p.evasement * Math.PI) / 180;
  const somme = ferme.reduce((t, q) => t + q.angle, 0);
  const presque = ferme.length && (somme - a) * ferme[0].d / (somme / ferme.length) < 0.5 * ferme.length;
  const fermees = !ferme.length || a >= somme || presque;
  const ouvert = fermees ? 0 : 1 - a / somme;
  const reste = fermees ? Math.max(0, a - somme) : 0;
  const Lw = longueur(courbe);
  const piv = ferme.map((q, i) => ({ s: q.s, P: q.A, pince: q, base: i }));
  if (reste > 0) for (let i = 0; i < PIVOTS; i++) {
    const s = (Lw * (i + 0.5)) / PIVOTS;
    if (piv.every((o) => Math.abs(o.s - s) > 0.8)) piv.push({ s, P: pointA(courbe, s) });
  }
  piv.sort((u, v) => u.s - v.s);

  // Bandes entre pivots : F agit sur le patron pinces fermées, C sur la jupe droite.
  const bandes = [{ F: IDENTITE, k: 0, s0: 0 }];
  for (const v of piv) {
    const b = bandes.at(-1);
    b.s1 = v.s;
    let F = b.F, k = b.k;
    if (reste) F = composer(F, pivot(v.P, reste / piv.length));
    if (v.pince) { k++; if (ouvert) F = composer(F, pivot(v.pince.Tf, -v.pince.angle * ouvert)); }
    bandes.push({ F, k, s0: v.s });
  }
  bandes.at(-1).s1 = Lw;
  for (const b of bandes) {
    b.M = composer(b.F, C[b.k]);
    const inv = (P) => { const m = C[b.k], d = [P[0] - m.x, P[1] - m.y]; return [m.c * d[0] - m.s * d[1], m.s * d[0] + m.c * d[1]]; };
    b.x0 = b.s0 ? inv(pointA(courbe, b.s0))[0] : 0;
    b.x1 = b === bandes.at(-1) ? Hq : inv(pointA(courbe, b.s1))[0];
  }
  const M = bandes.at(-1).M;

  // Ligne de taille finale, en segments séparés par les pinces encore ouvertes.
  const tranche = (s0, s1) => couper(couper(courbe, s1)[0], s0)[1];
  let taille;
  const pincesFinales = [];
  if (ouvert) {
    taille = bandes.map((b) => tranche(b.s0, b.s1).map((q) => appliquer(b.F, q)));
    ferme.forEach((q, i) => {
      const A = taille[i].at(-1), B = taille[i + 1][0], T = appliquer(bandes[i].F, q.Tf);
      // Chapeau de pince : la couture rabattue doit retomber sur la ligne de taille.
      const cap = chapeau(A, B, T, taille[i].at(-3) ?? taille[i][0]);
      pincesFinales.push({ A, B, T, cap, profondeur: dist(A, B), longueur: dist(A, T) });
    });
  } else if (reste) {
    const tg = (s) => unitaire(pointA(courbe, s - 0.05), pointA(courbe, s + 0.05));
    const noeuds = [{ p: courbe[0], t: [1, 0] }];
    for (const b of bandes) { const s = (b.s0 + b.s1) / 2; noeuds.push({ p: appliquer(b.F, pointA(courbe, s)), t: tourner(b.F, tg(s)) }); }
    noeuds.push({ p: appliquer(bandes.at(-1).F, courbe.at(-1)), t: tourner(bandes.at(-1).F, tg(Lw - 0.05)) });
    taille = [courbeTangente(noeuds, 8)];
  } else taille = [courbe];

  // Côté : courbe de hanche puis droit fil jusqu'à l'ourlet.
  const haut = [xw, -REMONTEE];
  const cot = [...bezier(haut, [xw + cote * 0.45, hh * 0.35], [Hq, hh * 0.6], [Hq, hh], 24), [Hq, L]].map((q) => appliquer(M, q));
  const noeudsBas = [{ p: [0, L], t: [1, 0] }];
  if (bandes.length > 1) for (const b of bandes) noeudsBas.push({ p: appliquer(b.M, [(b.x0 + b.x1) / 2, L]), t: tourner(b.M, [1, 0]) });
  noeudsBas.push({ p: appliquer(M, [Hq, L]), t: tourner(M, [1, 0]) });
  const ourlet = courbeTangente(noeudsBas, 10);

  const pied = [0, L - (dos ? p.fente : 0)];
  const bords = [
    { nom: 'taille', segs: taille, pinces: pincesFinales },
    { nom: 'cote', segs: [cot] },
    { nom: 'ourlet', segs: [[...ourlet].reverse()] },
    ...(dos && p.fente ? [{ nom: 'fente', segs: [[[0, L], pied]] }] : []),
    { nom: 'milieu', segs: [[pied, [0, y0]]] },
  ];
  return {
    zone: 'jupe', bords, dos, taille, pinces: pincesFinales, cote: cot, ourlet, milieu: [[0, y0], [0, L]],
    hancheCote: appliquer(M, [Hq, hh]), longTaille: taille.reduce((s, t) => s + longueur(t), 0),
  };
}

/** Sommet du chapeau d'une pince AT-TB, dont la couture arrive en A depuis `avant`. */
export const chapeau = (A, B, T, avant) => croiser(A, refleter(unitaire(A, avant), unitaire(T, A)), T, unitaire(T, lerp(A, B, 0.5))) ?? lerp(A, B, 0.5);

/** Contour de coupe : chaque bord est décalé de sa marge, l'ourlet est tracé en miroir. */
export function contourCoupe(bords) {
  const n = bords.length, out = [];
  const dec = bords.map((b) => decaler(b.pts, b.marge));
  const dirFin = (q) => unitaire(q.at(-2), q.at(-1)), dirDeb = (q) => unitaire(q[0], q[1]);
  const debut = [], fin = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = dec[i], b = dec[j];
    const coin = bords[i].pts.at(-1);
    if (bords[i].ourlet || bords[j].ourlet) {
      const o = bords[i].ourlet ? i : j, c = bords[i].ourlet ? j : i;
      const dO = bords[i].ourlet ? dirFin(bords[i].pts) : dirDeb(bords[j].pts);
      const dC = c === i ? dirFin(dec[c]) : dirDeb(dec[c]);
      const pC = c === i ? dec[c].at(-1) : dec[c][0];
      const surBord = croiser(pC, dC, coin, dO) ?? coin;
      const pO = o === i ? dec[o].at(-1) : dec[o][0];
      const bas = croiser(surBord, refleter(dC, dO), pO, dO) ?? pO;
      fin[i] = o === i ? [bas] : [surBord];
      debut[j] = o === i ? [surBord] : [bas];
    } else {
      const X = croiser(a.at(-1), dirFin(a), b[0], dirDeb(b));
      if (X && dist(X, coin) < 4 * Math.max(bords[i].marge, bords[j].marge, 0.1)) { fin[i] = [X]; debut[j] = [X]; }
      else { fin[i] = [a.at(-1)]; debut[j] = [b[0]]; }
    }
  }
  for (let i = 0; i < n; i++) out.push(...debut[i], ...dec[i].slice(1, -1), ...fin[i]);
  const contour = sansBoucles(out.filter((q, i) => dist(q, out[(i + 1) % out.length]) > 1e-4));
  // Sur la pliure, rien ne dépasse, même quand le bas ou l'encolure y arrive en biais.
  if (!bords.some((b) => b.nom === 'milieu' && !b.marge && b.pts.every((q) => Math.abs(q[0]) < 1e-6)) || contour.every((q) => q[0] > -1e-6)) return contour;
  return contour.flatMap((a, i) => { const b = contour[(i + 1) % contour.length]; return [...(a[0] >= 0 ? [a] : []), ...(a[0] >= 0 !== b[0] >= 0 ? [lerp(a, b, a[0] / (a[0] - b[0]))] : [])]; });
}

export const PATTE = 1.5; // demi-largeur de la patte de boutonnage

/** Milieu devant boutonné : la pièce s'arrête au bord de la patte. */
export function rogner(bords) {
  return bords.map((b) => {
    if (b.nom === 'milieu') return b;
    const pts = [];
    b.pts.forEach((q, i) => {
      const a = b.pts[i - 1];
      if (a && a[0] < PATTE !== q[0] < PATTE) pts.push(lerp(a, q, (PATTE - a[0]) / (q[0] - a[0])));
      if (q[0] >= PATTE) pts.push(q);
    });
    return { ...b, pts };
  }).map((b, i, t) => (b.nom === 'milieu' ? { ...b, pts: [t[(i + t.length - 1) % t.length].pts.at(-1), t[(i + 1) % t.length].pts[0]] } : b));
}
/** Le milieu est-il sur la pliure du tissu ? */
export const auPli = (p, dos) => maille(p) || (!manteau(p) && dos === (p.ouverture === 'devant'));
export const consigneMilieu = (p, dos) => (auPli(p, dos) ? 'Couper 1 fois au pli' : 'Couper 2 fois, en miroir');
export const margeMilieu = (p, dos) => (auPli(p, dos) ? 0 : dos ? p.margeDos : p.marge);

function pieceQuart(q, p, seule) {
  const taille = [];
  q.taille.forEach((t, i) => { taille.push(...t); if (q.pinces[i]) taille.push(q.pinces[i].cap); });
  const yHaut = q.milieu[0][1], L = q.milieu[1][1];
  let bords = [
    { nom: 'taille', pts: taille, marge: p.marge },
    { nom: 'cote', pts: q.cote, marge: p.marge },
    { nom: 'ourlet', pts: [...q.ourlet].reverse(), marge: p.volant ? p.marge : p.ourlet, ourlet: !p.volant },
  ];
  if (q.dos && p.fente > 0) {
    bords.push({ nom: 'fente', pts: [[0, L], [0, L - p.fente]], marge: 4 });
    bords.push({ nom: 'milieu', pts: [[0, L - p.fente], [0, yHaut]], marge: p.margeDos });
  } else bords.push({ nom: 'milieu', pts: [[0, L], [0, yHaut]], marge: margeMilieu(p, q.dos) });
  if (!q.dos && p.ouverture === 'devant') bords = rogner(bords);

  const crans = [];
  const cran = (pt, dir, marge, double) => crans.push({ p: pt, d: dir, l: Math.max(0.5, marge), double: !!double });
  const u = unitaire(q.cote.at(-2), q.cote.at(-1));
  cran(q.hancheCote, [-u[1] * -1, -u[0]], p.marge, q.dos);
  if (q.dos && !auPli(p, true)) {
    if (p.hautHanches < L - 2) cran([0, p.hautHanches], [-1, 0], p.margeDos);
    if (p.fente > 0) cran([0, L - p.fente], [-1, 0], p.margeDos);
  }
  const coupe = contourCoupe(bords);
  const b = boite(q.cote.concat(q.ourlet));
  const xf = Math.min(b.x1 * 0.3, 9);
  return {
    id: q.dos ? 'dos' : 'devant', titre: (seule ? '' : p.vetement === 'haut' ? 'Basque ' : 'Jupe ') + (q.dos ? 'dos' : 'devant'),
    consigne: consigneMilieu(p, q.dos),
    bords, couture: bords.flatMap((o) => o.pts), coupe, crans, pinces: q.pinces,
    droitFil: L > p.hautHanches + 20 ? [[xf, p.hautHanches + 5], [xf, L - 4]] : [[xf, L * 0.45], [xf, L - 2]], pli: auPli(p, q.dos) ? [[0, yHaut + 4], [0, L - 4]] : null,
    texte: [xf + 1.6, L > p.hautHanches + 20 ? p.hautHanches + 8 : L * 0.6], quart: q,
    notes: [...(q.fronce ? [`Froncer la taille à ${fmt(q.longTaille)} cm`] : []), ...(q.dos && !auPli(p, true) ? [`Zip jusqu’au cran (${fmt(p.hautHanches)} cm)`, ...(p.fente ? [`Fente : ${fmt(p.fente)} cm depuis l'ourlet`] : [])] : [])],
  };
}

export const fmt = (v, d = 1) => Number(v.toFixed(d)).toLocaleString('fr-FR');

export function pieceCeinture(p, av, ar) {
  const devant = p.ouverture === 'devant'; // la ceinture s'ouvre là où s'ouvre la jupe
  if (devant) [av, ar] = [ar, av];
  const h = p.ceinture * 2, l = 2 * (av + ar) + CROISURE;
  const pts = [[0, 0], [l, 0], [l, h], [0, h]];
  const bords = pts.map((a, i) => ({ nom: 'ceinture', pts: [a, pts[(i + 1) % 4]], marge: p.marge }));
  const xs = [ar, ar + av, ar + 2 * av, 2 * (ar + av)];
  return {
    id: 'ceinture', titre: 'Ceinture', consigne: 'Couper 1 fois, entoiler', bords, couture: pts,
    coupe: contourCoupe(bords), pinces: [], pliure: [[0, h / 2], [l, h / 2]], l, h,
    crans: xs.flatMap((x) => [{ p: [x, 0], d: [0, -1], l: Math.max(0.5, p.marge) }, { p: [x, h], d: [0, 1], l: Math.max(0.5, p.marge) }]),
    reperes: [[ar, 'côté'], [ar + av, devant ? 'milieu dos' : 'milieu devant'], [ar + 2 * av, 'côté'], [2 * (ar + av), 'croisure']],
    droitFil: [[l * 0.06, h * 0.3], [l * 0.2, h * 0.3]], texte: [l * 0.23, h * 0.34], notes: [],
  };
}

/** Trace la partie jupe ; `seule` ajoute la ceinture. */
export function tracerBas(p, seule, placePince) {
  const D = (p.hanches + p.aisanceHanches - p.taille - p.aisanceTaille) / 4;
  let cote = D > 0 ? Math.min(4, 0.42 * D) : D;
  // Pas assez d'écart pour une vraie pince devant : tout passe dans le côté.
  if (D - 1 - cote < 0.8) cote = D - 1;
  const devant = quart(p, false, cote, placePince), dos = quart(p, true, cote);
  const traces = [devant.longTaille, dos.longTaille]; // ce que le corsage doit retrouver, avant toute modification
  modifier([devant, dos], p);
  const pieces = [pieceQuart(devant, p, seule), pieceQuart(dos, p, seule)];
  if (seule) pieces.push(pieceCeinture(p, devant.longTaille, dos.longTaille));
  return { devant, dos, pieces, traces, tourBas: 2 * (longueur(devant.ourlet) + longueur(dos.ourlet)), tourTaille: 2 * (devant.longTaille + dos.longTaille) };
}
