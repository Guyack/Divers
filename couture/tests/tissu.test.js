import test from 'node:test';
import assert from 'node:assert/strict';
import { mesuresStandard, nettoyer } from '../src/jupe.js';
import { tracer } from '../src/modele.js';
import { creerCorps } from '../src/corps.js';
import { mailler } from '../src/maillage.js';
import { verifierTombe } from './tombe.js';

test('le buste a les mesures demandées', () => {
  const c = creerCorps(nettoyer({ poitrine: 100, taille: 80, hanches: 110, hautHanches: 21 }));
  assert.ok(Math.abs(c.tour(c.yPoitrine) - 100) < 0.1);
  assert.ok(Math.abs(c.tour(0) - 80) < 0.1 && Math.abs(c.tour(-21) - 110) < 0.1);
});

test('les manches sont cousues tout autour de l’emmanchure', () => {
  const j = tracer({ vetement: 'robe', manche: 'ballon', col: 'claudine', poches: 'plaquees', ouverture: 'devant' }), m = mailler(j, creerCorps(j.params));
  const id = (p, g) => m.particule[p.base + g], manches = m.pieces.filter((p) => p.nom === 'manche');
  assert.equal(manches.length, 2);
  for (const q of manches) {
    const tete = new Set([...q.bord.teteDevant, ...q.bord.teteDos].map((g) => id(q, g)));
    for (const c of m.pieces.filter((p) => p.nom === 'corsage' && p.signe === q.signe)) assert.ok(c.bord.emmanchure.every((g) => tete.has(id(c, g))));
  }
  // Col et poches restent sur leur support : poids positifs, à l'arrondi près.
  for (const a of m.ajouts) for (const l of [...a.lies, ...a.contour]) assert.ok(Math.min(...l.slice(3)) > -0.35, `${a.pc.nom} : ${l.slice(3)}`);
  assert.equal(m.boutons.length, j.boutons.length);
});

test('la fente reste ouverte et le reste du dos est cousu', () => {
  const j = tracer({ evasement: 0, fente: 20 }), m = mailler(j, creerCorps(j.params));
  const [a, b] = m.pieces.filter((p) => p.nom === 'jupe' && p.dos);
  const cousu = (nom) => a.bord[nom].map((g, i) => m.particule[a.base + g] === m.particule[b.base + b.bord[nom][i]]);
  assert.ok(cousu('milieu').every(Boolean));
  assert.ok(cousu('fente').slice(0, -1).every((v) => !v) && cousu('fente').at(-1));
});

for (const [nom, o, tissu] of [
  ['droite', { evasement: 0, fente: 20 }, 'popeline'],
  ['très évasée', { evasement: 60 }, 'viscose'],
  ['sans creux de taille', { evasement: 0, taille: 104, hanches: 100 }, 'lainage'],
  ['grande taille longue', { evasement: 20, taille: 120, hanches: 140, longueur: 95 }, 'jersey'],
  ['robe', { vetement: 'robe', evasement: 20 }, 'popeline'],
  ['robe grande taille, col V', { ...mesuresStandard(50), vetement: 'robe', formeEncolure: 'v', decolleteDevant: 8 }, 'lainage'],
  ['petit haut', { ...mesuresStandard(34), vetement: 'haut', longueur: 21, formeEncolure: 'carre' }, 'denim'],
  ['jupe froncée', { bas: 'fronce' }, 'viscose'],
  ['robe trapèze à volant, manches ballon', { vetement: 'trapeze', volant: 12, longueur: 55, manche: 'ballon', aisancePoitrine: 8 }, 'popeline'],
  ['robe grande taille à manches longues', { ...mesuresStandard(52), vetement: 'robe', manche: 'droite', longueurManche: 60, ouverture: 'devant' }, 'lainage'],
  ['petit top à manches cloche', { ...mesuresStandard(34), vetement: 'top', longueur: 24, manche: 'cloche', longueurManche: 45, aisancePoitrine: 8, col: 'claudine' }, 'viscose'],
]) test(`tombé stable : ${nom}`, () => verifierTombe(o, tissu));
