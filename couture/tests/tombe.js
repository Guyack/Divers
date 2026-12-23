// Contrôle commun : le vêtement se pose, ne s'allonge pas et ne traverse pas le buste.
import assert from 'node:assert/strict';
import { tracer } from '../src/modele.js';
import { creerCorps } from '../src/corps.js';
import { mailler } from '../src/maillage.js';
import { TISSUS, creerSimulation } from '../src/simulation.js';

export function verifierTombe(o, tissu) {
  const j = tracer(o), c = creerCorps(j.params), m = mailler(j, c, 2.6), s = creerSimulation(m, c, TISSUS[tissu]);
  for (let i = 0; i < 240; i++) s.avancer();
  assert.ok(s.x.every(Number.isFinite), 'positions valides');
  assert.ok(s.vitesse < 3, `au repos (${s.vitesse.toFixed(2)} cm/s)`);
  const t = [...s.tension()].sort((a, b) => a - b);
  assert.ok(t[t.length >> 1] < 0.01, 'le tissu ne s’allonge pas');
  // Au creux de l'aisselle, un point pris entre bras et buste ne peut pas sortir des deux : on lui laisse 0,5 cm.
  const n = [0, 0, 0], q = [0, 0, 0];
  let pire = 0;
  for (let i = 0; i < s.x.length; i += 3) for (const appui of c.appuis) {
    for (let k = 0; k < 3; k++) q[k] = s.x[i + k];
    const d = appui(q, 0, 0, n), coince = c.appuis.some((a) => a !== appui && a([...q], 0, 0.3, n) > 0);
    pire = Math.max(pire, coince ? d - 0.3 : d);
  }
  assert.ok(pire < 0.2, `le tissu ne traverse pas le buste (${pire.toFixed(2)} cm)`);
  if (!m.taille.length) { // robe ou haut : le vêtement tient par les épaules
    const haut = Math.max(...m.pieces.filter((q) => q.nom === 'long' || q.nom === 'corsage').flatMap((q) => q.pts.map((_, i) => s.x[3 * m.particule[q.base + i] + 1])));
    assert.ok(Math.abs(haut - c.yEpaule) < 4, `épaules en place (${haut.toFixed(1)} pour ${c.yEpaule})`);
    return;
  }
  const taille = m.taille.map((i) => s.x[i + 1]);
  assert.ok(Math.min(...taille) > -13 && Math.max(...taille) < 6, 'la ceinture tient');
}
