// Pincements : le tissu repris sur l'essayage devient une pince en losange, ou une couture de côté resserrée.
import { couper, dist, lerp, longueur, unitaire } from './geom.js';
import { PATTE, contourCoupe, enBas, jambes, manteau, rogner, sansTaille } from './jupe.js';

export const PRISE = [0.5, 6], LONG = [6, 40], NOMBRE = 8;
const COTE = 3.5; // plus près que cela de la couture de côté, c'est elle qu'on reprend
const GARDE = 1.2; // tissu laissé entre une pince et un bord

/** Morceaux du vêtement qu'on peut pincer. */
export const zonesDe = (v) => (jambes(v) ? ['jambe'] : enBas(v) ? ['jupe'] : sansTaille(v) ? ['long'] : ['corsage', 'jupe']);

/** f : place entre le milieu (0) et le côté (1) ; y : hauteur sous la taille ; s : côté où l'épingle est posée. */
export function nettoyerPincements(l, vetement) {
  const zones = zonesDe(vetement), entre = (v, [a, b]) => Math.min(b, Math.max(a, v));
  return (Array.isArray(l) ? l : []).filter((q) => q && zones.includes(q.zone) && [q.f, q.y, q.prise, q.long].every(Number.isFinite)).slice(0, NOMBRE)
    .map((q) => ({ zone: q.zone, dos: q.dos === true, f: entre(q.f, [0, 1]), y: entre(q.y, [-60, 115]), prise: entre(q.prise, PRISE), long: entre(q.long, LONG), cote: q.cote === true, s: q.s === -1 ? -1 : 1 }));
}

const contourDe = (q) => q.bords.flatMap((b) => b.segs.flatMap((s, i) => (b.pinces?.[i] ? [...s, b.pinces[i].T] : s)));
const bord = (q, nom) => q.bords.find((b) => b.nom === nom);

function dedans(p, c) {
  let r = false;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) if (c[i][1] > p[1] !== c[j][1] > p[1] && p[0] < ((c[j][0] - c[i][0]) * (p[1] - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]) r = !r;
  return r;
}
function ecart(p, a, b) {
  const l = dist(a, b) ** 2, t = l ? Math.min(1, Math.max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)) : 0;
  return dist(p, lerp(a, b, t));
}
const loin = (p, c, min) => c.every((a, i) => ecart(p, a, c[(i + 1) % c.length]) >= min);

/** Largeur de la pièce à une hauteur : du milieu au côté. */
function largeur(c, y) {
  const ys = c.map((q) => q[1]), v = Math.min(Math.max(...ys) - 0.05, Math.max(Math.min(...ys) + 0.05, y)), xs = [];
  c.forEach((a, i) => { const b = c[(i + 1) % c.length]; if (a[1] > v !== b[1] > v) xs.push(a[0] + ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1])); });
  return [Math.min(...xs), Math.max(...xs)];
}

/** Traduit un point touché sur une demi-pièce en place de pincement. */
export function situer(q, [x, y]) {
  const c = contourDe(q), [a, b] = largeur(c, y), seg = bord(q, 'cote').segs;
  const cote = seg.some((s) => s.some((p, i) => i && ecart([x, y], s[i - 1], p) < COTE));
  return { zone: q.zone, dos: q.dos, f: Math.min(1, Math.max(0, (x - a) / (b - a || 1))), y, cote };
}

/** Losange le plus proche de la demande qui tient dans la pièce, sans toucher un bord ni une autre pince. */
function losange(q, d, p, autres) {
  const c = contourDe(q), [a, b] = largeur(c, d.y), x0 = a + (b - a) * d.f, long = Math.max(d.long, 3 * d.prise);
  const milieu = !q.dos && p.ouverture === 'devant' ? PATTE + 2 : 0;
  const faire = (x, y, l) => ({ haut: [x, y - l / 2], droite: [x + d.prise / 2, y], bas: [x, y + l / 2], gauche: [x - d.prise / 2, y] });
  const tient = (o) => {
    const t = [o.haut, o.droite, o.bas, o.gauche];
    if (milieu && o.gauche[0] < milieu) return false;
    for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) {
      const v = lerp(t[i], t[(i + 1) % 4], k / 6);
      if (!dedans(v, c) || !loin(v, c, GARDE) || autres.some((u) => dedans(v, u) || !loin(v, u, GARDE))) return false;
    }
    return true;
  };
  const direct = faire(x0, d.y, long);
  if (tient(direct)) return direct;
  const essais = [];
  for (const l of [1, 0.85, 0.7, 0.55, 0.4]) if (long * l >= Math.max(LONG[0], 3 * d.prise) - 1e-9) for (let i = -12; i <= 12; i++) for (let j = -10; j <= 10; j++) essais.push([Math.abs(i) * 0.5 + Math.abs(j) * 0.8 + long * (1 - l) * 0.45, x0 + i * 0.5, d.y + j, long * l]);
  essais.sort((u, v) => u[0] - v[0]);
  for (const [, x, y, l] of essais) { const o = faire(x, y, l); if (tient(o)) return o; }
  return null;
}

const lisse = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
/** Subdivise une ligne tous les centimètres, sans perdre ses points. */
const dense = (s) => s.flatMap((q, i) => { if (!i) return [q]; const n = Math.max(1, Math.ceil(dist(s[i - 1], q))); return Array.from({ length: n }, (_, k) => lerp(s[i - 1], q, (k + 1) / n)); });

/** Resserre la couture de côté, devant et dos pareillement ; rend l'emplacement de chaque reprise. */
function reprendreCotes(b, p, liste) {
  const chaine = (dos) => b.demis.filter((q) => q.dos === dos && q.zone !== 'volant'), somme = (q) => bord(q, 'cote').segs.reduce((t, s) => t + longueur(s), 0);
  const devant = chaine(false), l0 = somme(devant[0]), total = devant.reduce((t, q) => t + somme(q), 0), deux = devant.length > 1, fronce = devant.some((q) => q.fronce);
  const pince = bord(devant[0], 'cote').pinces?.[0], debut = pince ? longueur(bord(devant[0], 'cote').segs[0]) + 0.4 : enBas(p.vetement) ? 0 : 1;
  /** Rien ne bouge aux extrémités ni à la pince de poitrine ; une taille montée sur ceinture ou froncée reste en place. */
  const garde = (s) => lisse((s - debut) / 4) * lisse((total - 1 - s) / 4) * (deux && fronce ? lisse(Math.abs(s - l0) / 4) : 1);
  const lieux = liste.map((d) => {
    let s = 0, m = null;
    for (const q of chaine(d.dos)) {
      for (const seg of bord(q, 'cote').segs) for (const [i, v] of dense(seg).entries()) {
        if (i) s += dist(dense(seg)[i - 1], v);
        if (q.zone === d.zone && (!m || Math.abs(v[1] - d.y) < m.e)) m = { e: Math.abs(v[1] - d.y), s };
      }
    }
    return { ...d, a: Math.min(total - 5, Math.max(debut + 4, m.s)) };
  });
  const retrait = (s) => Math.min(6, garde(s) * lieux.reduce((t, d) => { const u = Math.abs(s - d.a) / (d.long / 2); return t + (u < 1 ? (d.prise / 4) * (1 + Math.cos(Math.PI * u)) : 0); }, 0));
  const deplacer1 = (t, i, r) => { const [x, y] = unitaire(t[Math.max(0, i - 1)], t[Math.min(t.length - 1, i + 1)]); return [t[i][0] - y * r, t[i][1] + x * r]; };
  // Une couture courbe change de longueur quand on la déplace : on donne un peu plus à l'un, un peu moins à l'autre, pour qu'elles restent égales.
  const long = (dos, k) => { let s = 0, l = 0; for (const seg of bord(chaine(dos)[0], 'cote').segs) { const t = dense(seg); l += longueur(t.map((v, i) => { if (i) s += dist(t[i - 1], v); return deplacer1(t, i, k * retrait(s)); })); } return l; };
  let part = 0;
  if (!deux) { let mieux = Infinity; for (let i = -12; i <= 12; i++) { const e = Math.abs(long(false, 1 + i * 0.05) - long(true, 1 - i * 0.05)) + Math.abs(i) * 0.003; if (e < mieux) { mieux = e; part = i * 0.05; } } }
  const poses = new Map();
  for (const dos of [false, true]) {
    let s = 0;
    const k = dos ? 1 - part : 1 + part;
    for (const q of chaine(dos)) {
      const bc = bord(q, 'cote'), avant = [];
      bc.segs = bc.segs.map((seg) => { const t = dense(seg); return t.map((v, i) => { if (i) s += dist(t[i - 1], v); const n = deplacer1(t, i, k * retrait(s)); avant.push([v, n, s]); return n; }); });
      // À la taille, haut et bas se raccourcissent d'autant.
      const taille = bord(q, 'taille'), r = deux && taille ? retrait(l0) : 0;
      if (r > 1e-6) {
        const haut = q.zone === 'corsage', t = taille.segs, k = haut ? 0 : t.length - 1, lt = longueur(t[k]);
        t[k] = haut ? couper(t[k], r)[1] : couper(t[k], lt - r)[0];
        if (haut) { bc.segs.at(-1).splice(-1, 1, t[k][0]); q.S = t[k][0]; } else bc.segs[0].splice(0, 1, t[k].at(-1));
        q.longTaille -= r;
      }
      if (q.cote) q.cote = bc.segs[0];
      const deplacer = (v) => { const o = avant.find(([a]) => dist(a, v) < 0.6 && dist(a, v) <= Math.min(...avant.map(([w]) => dist(w, v))) + 1e-9); return o ? [v[0] + o[1][0] - o[0][0], v[1] + o[1][1] - o[0][1]] : v; };
      if (q.hancheCote) q.hancheCote = deplacer(q.hancheCote);
      const piece = b.pieces.find((o) => o.id === (q.zone === 'corsage' || q.zone === 'long' ? 'corsage-' : '') + (dos ? 'dos' : 'devant'));
      piece.bords = piece.bords.map((o) => (o.nom === 'cote' || (r > 1e-6 && o.nom === 'taille') ? { ...o, pts: bord(q, o.nom).segs.flatMap((t, i, l) => (bord(q, o.nom).pinces?.[i] ? [...t, bord(q, o.nom).pinces[i].cap] : t)).filter((v, i, t) => !i || dist(v, t[i - 1]) > 1e-6) } : o));
      if (!dos && p.ouverture === 'devant' && !manteau(p)) piece.bords = rogner(piece.bords);
      piece.couture = piece.bords.flatMap((o) => o.pts); piece.coupe = contourCoupe(piece.bords);
      piece.crans = piece.crans.map((k) => (k.p[0] > 1 ? { ...k, p: deplacer(k.p) } : k));
      for (const d of lieux) if (d.zone === q.zone && d.dos === dos) { const o = avant.reduce((u, v) => (Math.abs(v[2] - d.a) < Math.abs(u[2] - d.a) ? v : u)); poses.set(d, { lieu: o[1], haut: o[1], bas: avant.reduce((u, v) => (Math.abs(v[2] - d.a - d.long / 2) < Math.abs(u[2] - d.a - d.long / 2) ? v : u))[1] }); }
    }
  }
  return lieux.map((d) => poses.get(d));
}

/** Applique les pincements au tracé, avant les détails. Rend un résultat par pincement, ou null s'il ne trouve pas de place. */
export function appliquerPincements(b, p, liste) {
  const cotes = liste.filter((d) => d.cote), res = new Map();
  if (cotes.length) reprendreCotes(b, p, cotes).forEach((v, i) => res.set(cotes[i], v));
  for (const d of liste) {
    if (d.cote) continue;
    const q = b.demis.find((o) => o.zone === d.zone && o.dos === d.dos), deja = (q.losanges ??= []);
    const o = losange(q, d, p, deja.map((v) => [v.haut, v.droite, v.bas, v.gauche]));
    if (!o) continue;
    deja.push(o);
    const id = (d.zone === 'corsage' || d.zone === 'long' ? 'corsage-' : '') + (d.dos ? 'dos' : 'devant');
    (b.pieces.find((v) => v.id === id).losanges ??= []).push(o);
    res.set(d, { lieu: [o.haut[0], o.gauche[1]], haut: o.haut, bas: o.bas });
  }
  // Le tour de poitrine annoncé tient compte de ce qui est repris à cette hauteur.
  if (b.chiffres.tourPoitrine) for (const d of b.demis) if (d.P) {
    const y = d.P[1] + 3;
    for (const o of d.losanges ?? []) { const t = Math.abs(y - o.gauche[1]) / (o.bas[1] - o.gauche[1]); if (t < 1) b.chiffres.tourPoitrine -= 2 * (o.droite[0] - o.gauche[0]) * (1 - t); }
  }
  return liste.map((d) => (res.has(d) ? { ...d, ...res.get(d) } : null));
}
