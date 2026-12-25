// Contrôle commun : les pièces d'un patron se cousent entre elles et le vêtement passe.
import assert from 'node:assert/strict';
import { aire, dist, longueur } from '../src/geom.js';
import { PATTE, enBas, jambes, manteau, sansTaille } from '../src/jupe.js';

export const proche = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg} : ${a} au lieu de ${b}`);

/** Le contour se croise-t-il lui-même ? */
export function croise(p) {
  const o = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let i = 0; i < p.length; i++) for (let j = i + 2; j < p.length; j++) {
    if (i === 0 && j === p.length - 1) continue;
    const [a, b, c, d] = [p[i], p[i + 1], p[j], p[(j + 1) % p.length]];
    if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return [i, j];
  }
  return null;
}

export function verifier(j, nom) {
  const p = j.params;
  for (const q of [...j.pieces, ...j.doublures]) {
    assert.ok(q.coupe.flat().every(Number.isFinite), `${nom} ${q.id} : cotes valides`);
    assert.equal(croise(q.coupe), null, `${nom} ${q.id} : contour de coupe simple`);
    assert.ok(Math.abs(aire(q.coupe)) > Math.abs(aire(q.couture)), `${nom} ${q.id} : la coupe entoure la couture`);
  }
  const l = (zone, dos, nom) => {
    const q = j.demis.find((d) => d.zone === zone && d.dos === dos);
    return q.bords.find((b) => b.nom === nom).segs.reduce((t, g) => t + longueur(g), 0);
  };
  for (const zone of new Set(j.demis.map((q) => q.zone))) proche(l(zone, false, 'cote'), l(zone, true, 'cote'), 0.2, `${nom} ${zone} : côtés assemblables`);
  if (jambes(p.vetement)) {
    proche(l('jambe', false, 'entrejambe'), l('jambe', true, 'entrejambe'), 0.2, `${nom} : entrejambe assemblable`);
    proche(l('jambe', false, 'ourlet') + l('jambe', true, 'ourlet'), p.largeurBas, 0.01, `${nom} : bas de jambe`);
    assert.ok(j.demis.reduce((s, d) => s + d.cuisse, 0) >= p.cuisse + 4, `${nom} : la cuisse passe`);
    const f = l('jambe', false, 'fourche') + l('jambe', true, 'fourche');
    assert.ok(f > 2 * p.montant + 2, `${nom} : fourche assez longue (${f})`);
  }
  const haut = !enBas(p.vetement) && (sansTaille(p.vetement) ? 'long' : 'corsage');
  if (haut) proche(l(haut, false, 'epaule'), l(haut, true, 'epaule'), 0.01, `${nom} : épaules`);
  if (haut === 'corsage') for (const dos of [false, true]) proche(l('corsage', dos, 'taille'), l('jupe', dos, 'taille') / (j.demis.find((d) => d.zone === 'jupe' && d.dos === dos).fronce ?? 1), 0.6, `${nom} : corsage et jupe à la taille`);
  if (haut !== 'long') proche(j.chiffres.tourTaille, p.taille + p.aisanceTaille, 0.4, `${nom} : tour de taille cousu`);
  else for (const [y, tour] of [['taille', p.taille], ['hanches', p.hanches]]) {
    const h = y === 'taille' ? 0 : p.hautHanches - 0.5, x = (dos) => { const s = j.demis.find((d) => d.dos === dos).bords.find((b) => b.nom === 'cote').segs.at(-1); const i = s.findIndex((q) => q[1] >= h); return s[i < 0 ? s.length - 1 : i][0]; };
    assert.ok(2 * (x(false) + x(true)) >= tour + (y === 'taille' ? 3 : -2.5), `${nom} : le vêtement passe aux ${y}`);
  }
  if (j.manche) {
    const m = j.manche, lire = (o) => Object.fromEntries((o?.bords ?? []).map((q) => [q.nom, longueur(q.segs[0])])), b = lire(m), d = lire(m.sous), k = p.manche === 'ballon' ? 1.45 : 1.05;
    if (m.sous) { b.teteDevant += d.teteDevant; b.teteDos += d.teteDos; }
    proche(b.teteDevant, l(haut, false, 'emmanchure') * k, 0.1, `${nom} : tête de manche devant`);
    proche(b.teteDos, l(haut, true, 'emmanchure') * k, 0.1, `${nom} : tête de manche dos`);
    if (m.sous) {
      // Le dessus s'étire un peu au creux du coude et se soutient au dos, jamais plus que ce qu'un fer rattrape.
      assert.ok(b.saignee <= d.saignee + 0.05 && b.saignee > d.saignee - 1.3, `${nom} : couture devant de la manche (${b.saignee} et ${d.saignee})`);
      assert.ok(b.coude >= d.coude - 0.05 && b.coude < d.coude + 1.3, `${nom} : couture dos de la manche (${b.coude} et ${d.coude})`);
      proche(b.ourlet + d.ourlet, m.bas, 0.01, `${nom} : bas de manche`);
      assert.ok(m.bas >= p.poignet + 7, `${nom} : la main passe (${m.bas})`);
    } else proche(b.dessous, b.dessousDos, 0.05, `${nom} : dessous de manche`);
    assert.ok(m.W >= Math.min(p.bras + 4.9, m.W + (m.h < 6 ? 0 : 99)), `${nom} : le bras passe (${m.W} pour ${p.bras})`);
  }
  const capuche = j.pieces.find((q) => q.id === 'capuche');
  if (capuche) proche(longueur(capuche.bords.find((b) => b.nom === 'encolure').pts), l(haut, false, 'encolure') + l(haut, true, 'encolure'), 0.1, `${nom} : capuche et encolure`);
  const cote = j.pieces.find((q) => q.id === 'bordcote');
  if (cote) assert.ok(2 * longueur(cote.bords[0].pts) <= j.chiffres.tourBas + 0.01 && 2 * longueur(cote.bords[0].pts) >= p.hanches * 0.9, `${nom} : bord-côte à étirer`);
  const col = j.pieces.find((q) => q.id === 'col'), pied = j.pieces.find((q) => q.id === 'pied');
  if (p.col === 'tailleur') {
    // Le col se coud du milieu dos au cran : encolure dos, encolure devant, puis le début de l'anglaise.
    const r = j.demis.find((q) => q.zone === 'long' && !q.dos).revers, d = j.pieces.find((q) => q.id === 'corsage-devant');
    proche(longueur(col.bords[0].pts), l(haut, true, 'encolure') + dist(r.H, r.K) + dist(r.K, r.plat.N), 0.05, `${nom} : col et encolure`);
    proche(longueur(d.bords.find((b) => b.nom === 'encolure').pts), dist(r.H, r.K), 0.01, `${nom} : encolure du devant`);
    proche(dist(r.B, r.plat.N), dist(r.B, r.vu.N), 0.01, `${nom} : le revers se rabat sur la cassure`);
    proche(longueur(r.plat.bord), longueur(r.vu.bord), 0.01, `${nom} : bord du revers`);
  } else if (pied) proche(longueur(pied.bords.find((b) => b.nom === 'encolure').pts), l(haut, false, 'encolure') + l(haut, true, 'encolure') + (manteau(p) ? 0 : PATTE), 0.05, `${nom} : pied de col et encolure`);
  else if (col) proche(longueur(col.bords[0].pts), l(haut, false, 'encolure') + l(haut, true, 'encolure'), 0.15, `${nom} : col et encolure`);
  if (j.volant) proche(j.volant.les * j.volant.piece.l, j.volant.tour, 0.01, `${nom} : lés du volant`);
  if (manteau(p)) {
    const de = (id) => j.pieces.find((q) => q.id === id) ?? j.doublures.find((q) => q.id === id), lg = (id, b) => longueur(de(id).bords.find((o) => o.nom === b).pts), par = de('revers') ? 'revers' : 'pardevant';
    for (const b of ['milieu', ...(par === 'revers' ? ['revers', 'anglaise'] : ['croisure'])]) proche(lg(par, b), lg('corsage-devant', b), 0.01, `${nom} : parementure, ${b}`);
    proche(lg('pardos', 'epaule'), lg(par, 'epaule'), 0.01, `${nom} : épaules des parementures`);
    if (p.doublure) {
      proche(lg('dl-devant', 'epaule'), lg('dl-dos', 'epaule'), 0.02, `${nom} : épaules de doublure`);
      proche(lg('dl-devant', 'interieur'), lg(par, 'interieur') - 2, 0.15, `${nom} : doublure et parementure`);
      proche(lg('dl-dos', 'haut'), lg('pardos', 'bas') + 2, 0.05, `${nom} : doublure dos, pli d’aisance compris`);
      proche(lg('dl-dos', 'cote'), l('long', true, 'cote') - 2, 0.05, `${nom} : côté de doublure`);
    }
    for (const b of j.boutons) assert.ok(b.p[1] < p.longueur - 6 && b.p[1] > j.demis.find((q) => !q.dos).yMilieu, `${nom} : boutons sur le devant`);
    const poche = j.ajouts.find((a) => a.id === 'poche'), d = j.demis.find((q) => !q.dos);
    if (poche) assert.ok(Math.max(...poche.contour.map((v) => v[0])) < d.hancheCote[0] - 0.5 && Math.min(...poche.contour.map((v) => v[0])) > (p.boutonnage === 'croise' ? 7 : 3), `${nom} : poches entre boutons et côté`);
  }
  const patte = j.pieces.find((q) => q.id === 'patte');
  if (patte) for (const q of j.pieces.filter((d) => d.bords.some((b) => b.nom === 'milieu') && /devant/i.test(d.titre))) proche(Math.min(...q.couture.map((v) => v[0])), PATTE, 1e-6, `${nom} : place de la patte`);
  for (const q of j.pieces.flatMap((d) => d.pinces)) proche(dist(q.A, q.T), dist(q.B, q.T), 0.01, `${nom} : jambes de pince`);
}
