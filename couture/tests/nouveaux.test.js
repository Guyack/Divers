import test from 'node:test';
import assert from 'node:assert/strict';
import { CHOIX, GENRES, bordCote, depart, mesuresStandard, nettoyer, permis } from '../src/jupe.js';
import { partiesPossibles, tracer } from '../src/modele.js';
import { creerCorps } from '../src/corps.js';
import { mailler, raffiner } from '../src/maillage.js';
import { etapes, fournitures } from '../src/gamme.js';
import { plansDeCoupe } from '../src/coupe.js';
import { stylesDe } from '../src/manteau.js';
import { aire, longueur } from '../src/geom.js';
import { dedans, ecartsManche, modelesDecoupe, placerPoint, remede } from '../src/libre.js';
import { verifier } from './cousu.js';
import { creerSimulation, TISSUS } from '../src/simulation.js';
import { verifierTombe } from './tombe.js';

const de = (vetement, genre, t, o = {}) => ({ genre, ...mesuresStandard(t, genre), ...depart(vetement, genre), ...o });
const tous = (f) => { for (const genre in GENRES) for (const t of GENRES[genre].tailles) f(genre, t); };
const texte = (l) => l.flat().join(' | ');

test('veste : tous les styles, toutes les tailles, se cousent', () => {
  tous((genre, t) => { for (const [k, [, o, longueur]] of Object.entries(stylesDe({ vetement: 'veste' }))) verifier(tracer(de('veste', genre, t, { ...o, longueur })), `veste ${genre} ${t} ${k}`); });
  for (const longueur of [0, 26, 60]) for (const cassure of [0, 22]) for (const boutonnage of ['droit', 'croise']) verifier(tracer(de('veste', 'femme', 40, { longueur, cassure, boutonnage })), `veste ${longueur} ${cassure} ${boutonnage}`);
});

test('sweat : toutes les tailles et tous les choix se cousent', () => {
  tous((genre, t) => { for (const col of ['sans', 'capuche']) verifier(tracer(de('sweat', genre, t, { col })), `sweat ${genre} ${t} ${col}`); });
  for (const manche of Object.keys(CHOIX.manche)) for (const formeEncolure of ['rond', 'v']) for (const longueur of [0, 28, 60]) verifier(tracer(de('sweat', 'femme', 42, { manche, formeEncolure, longueur })), `sweat ${manche} ${formeEncolure} ${longueur}`);
});

test('la longueur d’un sweat comprend son bord-côte', () => {
  const j = tracer(de('sweat', 'homme', 50)), p = j.params;
  assert.equal(j.lBas, p.longueur - bordCote(p));
  assert.equal(tracer(de('tshirt', 'homme', 50)).lBas, tracer(de('tshirt', 'homme', 50)).params.longueur);
});

test('capuche : pour le sweat et le manteau seulement, assez grande pour la tête', () => {
  tous((genre, t) => {
    const j = tracer(de('sweat', genre, t)), { profondeur, hauteur } = j.col.capuche;
    assert.ok(hauteur >= 32 && hauteur <= 42 && profondeur >= 24 && profondeur <= 34, `${genre} ${t} : ${profondeur} × ${hauteur}`);
  });
  verifier(tracer(de('manteau', 'femme', 40, { col: 'capuche' })), 'manteau à capuche');
  for (const v of ['tshirt', 'chemise', 'robe', 'veste']) assert.equal(permis(nettoyer({ vetement: v }), 'col', 'capuche'), false, v);
  const r = nettoyer({ ...depart('sweat', 'femme'), vetement: 'robe' });
  assert.deepEqual([r.col, r.poches], ['sans', 'sans']); assert.notEqual(r.manche, 'cotes');
});

test('en 3D : la capuche part de toute l’encolure et le bord-côte ferme le bas', () => {
  for (const genre in GENRES) {
    const j = tracer(de('sweat', genre, genre === 'homme' ? 50 : 40)), m = mailler(j, creerCorps(j.params), 2.6), f = raffiner(m, m.positions);
    const enc = j.demis.reduce((s, d) => s + d.bords.find((b) => b.nom === 'encolure').segs.reduce((t, q) => t + longueur(q), 0), 0);
    for (const q of [m, f]) {
      assert.ok(q.tombant.bord.every((i) => Number.isInteger(i) && i % 3 === 0));
      assert.equal(q.pieces.filter((o) => o.nom === 'bordcote').length, 4);
      assert.ok(q.ajouts.every((a) => a.tris.length > 5));
    }
    assert.ok(m.tombant.bord.length > (2 * enc) / 3.5, `${genre} : ${m.tombant.bord.length} points`);
    assert.equal(m.tombant.bord[0], m.tombant.bord.at(-1), `${genre} : les deux bords se rejoignent devant`);
  }
});

test('manche tailleur : deux pièces cousues en 3D, pour la veste et le manteau seulement', () => {
  for (const [v, genre] of [['veste', 'femme'], ['manteau', 'homme']]) {
    const j = tracer(de(v, genre, genre === 'homme' ? 50 : 40)), m = mailler(j, creerCorps(j.params), 2.6), l = m.pieces.filter((q) => q.nom === 'manche');
    assert.deepEqual(j.pieces.filter((q) => q.id.startsWith('manche')).map((q) => q.titre), ['Dessus de manche', 'Dessous de manche']);
    assert.equal(j.doublures.filter((q) => q.id.startsWith('dl-manche')).length, 2);
    assert.equal(l.length, 4);
    for (const s of [1, -1]) {
      const [haut, bas] = [false, true].map((dos) => l.find((q) => q.dos === dos && q.signe === s)), part = (q, nom) => q.bord[nom].map((i) => m.particule[q.base + i]);
      for (const nom of ['saignee', 'coude']) assert.deepEqual(part(haut, nom), part(bas, nom).reverse(), `${v} : ${nom} cousue`);
      const emm = [false, true].flatMap((dos) => part(m.pieces.find((q) => q.nom === 'corsage' && q.dos === dos && q.signe === s), 'emmanchure')), tete = [haut, bas].flatMap((q) => [...part(q, 'teteDevant'), ...part(q, 'teteDos')]);
      assert.deepEqual([...new Set(tete)].sort((a, b) => a - b), [...new Set(emm)].sort((a, b) => a - b), `${v} : la tête remplit l’emmanchure`);
    }
    assert.equal(m.boutons.length, m.niveaux.length);
    assert.equal(m.boutons.length - m.petits, v === 'veste' ? 6 : 0);
  }
  for (const v of ['chemise', 'robe', 'sweat']) assert.notEqual(nettoyer({ vetement: v, manche: 'deux' }).manche, 'deux', v);
  tous((genre, t) => { for (const longueurManche of [18, 40, 70]) verifier(tracer(de('veste', genre, t, { longueurManche })), `manche ${genre} ${t} ${longueurManche}`); });
});

test('manche tailleur dessinée : « égaliser » rattrape ses coutures', () => {
  const o = de('veste', 'femme', 40), points = [{ zone: 'manche', dos: false, bord: 'ourlet', n: 0, dx: 0, dy: 2 }, { zone: 'manche', dos: false, bord: 'coude', n: 0, dx: 0, dy: 2 }], r = tracer({ ...o, libre: { points } });
  const e = ecartsManche(r.manche, r.params);
  assert.deepEqual(e.map((v) => v.bord), ['saignee', 'coude']);
  for (const v of e) {
    const { o: pt, u } = remede(v, r.dessin), s = tracer({ ...o, libre: { points: placerPoint(points, pt, u[0] * v.ecart, u[1] * v.ecart) } });
    assert.ok(!ecartsManche(s.manche, s.params).some((w) => w.bord === v.bord), `${v.bord} égalisée`);
  }
});

test('montage et fournitures parlent du bon vêtement', () => {
  const dire = (v, genre, o, tissu) => { const j = tracer(de(v, genre, genre === 'homme' ? 50 : 40, o)), plan = plansDeCoupe(j, 150, true).principal; assert.ok(plan.metrage > 90 && plan.metrage < 330, `${v} ${plan.metrage}`); return `${texte(fournitures(j, plan, tissu))} ${texte(etapes(j, tissu))}`; };
  assert.match(dire('veste', 'femme', {}, 'flanelle'), /20 mm.*la veste/s); assert.doesNotMatch(dire('veste', 'homme', {}, 'flanelle'), /manteau|undefined|NaN/);
  assert.match(dire('sweat', 'femme', {}, 'molleton'), /cordon.*kangourou.*capuche.*bord-côte/s);
  assert.doesNotMatch(dire('sweat', 'homme', { col: 'sans', poches: 'sans' }, 'jersey'), /capuche|cordon|kangourou|t-shirt|glissière|undefined|NaN/);
  assert.match(dire('veste', 'femme', {}, 'flanelle'), /6 boutons de 15 mm.*dessus et dessous/s); assert.match(dire('veste', 'femme', { manche: 'droite' }, 'flanelle'), /Fermer le dessous de bras/);
  assert.match(dire('manteau', 'femme', { col: 'capuche', poches: 'sans' }, 'lainage'), /capuche prise entre/);
});

test('chemise : l’empiècement réunit le haut du dos et une bande du devant', () => {
  const somme = (l, nom) => l.flatMap((q) => q.bords).filter((b) => b.nom === nom).reduce((s, b) => s + longueur(b.pts), 0), surface = (l) => l.reduce((s, q) => s + Math.abs(aire(q.couture)), 0);
  for (const genre of ['femme', 'homme']) for (const plus of [{}, { aisancePoitrine: 4 }, { col: 'sans', formeEncolure: 'v', decolleteDevant: 12 }, { retouches: { dosRond: 1.5 } }]) for (const t of GENRES[genre].tailles) {
    const o = de('chemise', genre, t, plus), r = tracer(o), uni = tracer({ ...o, empiecement: 'sans' }), nom = `${genre} ${t} ${JSON.stringify(plus)}`;
    verifier(r, nom);
    assert.ok(r.empiecement?.avance, nom);
    const corps = (j) => j.pieces.filter((q) => /^(corsage-|empiecement)/.test(q.id)), y = r.pieces.find((q) => q.id === 'empiecement');
    assert.equal(y.fois, 2);
    assert.ok(!corps(r).filter((q) => q !== y).some((q) => q.bords.some((b) => b.nom === 'epaule')), `${nom} : plus de couture d’épaule`);
    for (const b of ['encolure', 'emmanchure']) assert.ok(Math.abs(somme(corps(r), b) - somme(corps(uni), b)) < 0.05, `${nom} : ${b} de même longueur`);
    assert.ok(Math.abs(surface(corps(r)) - surface(corps(uni))) < 0.5, `${nom} : rien ne se perd`);
    const [f, d] = ['corsage-devant', 'corsage-dos'].map((id) => somme([r.pieces.find((q) => q.id === id)], 'decoupe')), l = y.bords.filter((b) => b.nom === 'decoupe').map((b) => longueur(b.pts));
    assert.ok(Math.abs(l[0] - f) < 0.02 && Math.abs(l[1] - d) < 0.02, `${nom} : coutures de même longueur`);
    for (const p of [...y.droitFil, y.texte]) assert.ok(dedans(p, y.couture), `${nom} : repères dans la pièce`);
  }
});

test('chemise à empiècement : une découpe depuis l’épaule part de l’empiècement, une pince à l’épaule le laisse à sa place', () => {
  const o = de('chemise', 'femme', 40), libre = (l) => tracer({ ...o, libre: { points: [], pinces: [], decoupes: [], ...l } }), q = tracer(o).dessin.find((d) => d.zone === 'long' && !d.dos);
  const m = modelesDecoupe(q, tracer(o).params).find((v) => v.cle === 'princesse');
  const r = libre({ decoupes: [m.decoupe] });
  assert.ok(r.decoupes[0]); verifier(r, 'découpe sous empiècement');
  assert.equal(r.pieces.filter((d) => d.id.startsWith('corsage-devant')).length, 2);
  const s = libre({ pinces: [m.pince] });
  assert.equal(s.empiecement.avance, false); verifier(s, 'pince à l’épaule');
  assert.ok(s.pieces.some((d) => d.id === 'empiecement'));
});

test('bas arrondi et bas en pointes : côtés égaux, ourlet étroit, tombé en 3D', () => {
  for (const [v, pan] of [['chemise', 'arrondi'], ['gilet', 'pointes']]) {
    for (const genre of ['femme', 'homme']) for (const t of GENRES[genre].tailles) for (const plus of [{}, { longueur: 45 }, { longueur: 21 }, { evasement: 20 }]) {
      const r = tracer(de(v, genre, t, plus)), droit = tracer(de(v, genre, t, { ...plus, pan: 'droit' })), nom = `${v} ${genre} ${t} ${JSON.stringify(plus)}`, bas = (j, dos) => Math.max(...j.demis.find((q) => q.dos === dos).ourlet.map((p) => p[1])), cote = (j) => j.demis[0].ourlet.at(-1)[1];
      assert.equal(r.params.pan, pan); assert.ok(r.params.ourlet <= 1); verifier(r, nom);
      if (pan === 'pointes') assert.ok(Math.abs(bas(r, false) - r.params.longueur - 6) < 0.01 && bas(r, false) > bas(droit, false) + 4, nom);
      else assert.ok(plus.longueur === 21 || cote(r) < cote(droit) - 3, nom);
    }
    for (const [genre, t] of [['homme', 50], ['femme', 40]]) verifierTombe(de(v, genre, t), v === 'gilet' ? 'tweed' : 'oxford');
  }
  assert.equal(nettoyer({ vetement: 'chemise', pan: 'pointes' }).pan, 'droit');
  assert.equal(nettoyer({ vetement: 'robe', pan: 'arrondi', empiecement: 'epaules' }).pan, 'droit');
  assert.equal(nettoyer({ vetement: 'chemise' }).empiecement, 'sans'); // un modèle déjà enregistré ne change pas
});

test('pli d’aisance : le dos s’élargit de 4 cm sous l’empiècement, le reste ne change pas', () => {
  for (const genre of ['femme', 'homme']) for (const t of GENRES[genre].tailles) {
    const [r, sans] = ['pli', 'epaules'].map((empiecement) => tracer(de('chemise', genre, t, { empiecement }))), nom = `${genre} ${t}`, q = (j, id) => j.pieces.find((v) => v.id === id), b = (v, n) => longueur(v.bords.find((o) => o.nom === n).pts);
    verifier(r, nom);
    const [D, D0] = [r, sans].map((j) => q(j, 'corsage-dos'));
    for (const n of ['decoupe', 'ourlet']) assert.ok(Math.abs(b(D, n) - b(D0, n) - 2) < 0.02, `${nom} : ${n}`);
    for (const n of ['cote', 'emmanchure', 'milieu']) assert.ok(Math.abs(b(D, n) - b(D0, n)) < 1e-6, `${nom} : ${n}`);
    assert.ok(D.coupe.every((v) => v[0] > -1e-6) && D.pli, `${nom} : toujours au pli`);
    assert.ok(D.crans.some((c) => c.p[0] === 2) && D.notes.some((n) => /Pli creux de 4 cm/.test(n)), nom);
    for (const id of ['empiecement', 'corsage-devant']) assert.deepEqual(q(r, id).coupe, q(sans, id).coupe);
  }
  // Dos coupé en travers : le pli descend dans les deux morceaux, noté une seule fois.
  const o = de('chemise', 'homme', 50, { empiecement: 'pli' }), dos = tracer(o).dessin.find((d) => d.zone === 'long' && d.dos), m = modelesDecoupe(dos, tracer(o).params).find((v) => v.cle === 'taille');
  const r = tracer({ ...o, libre: { decoupes: [m.decoupe] } }), l = r.pieces.filter((v) => v.id.startsWith('corsage-dos'));
  verifier(r, 'dos coupé'); assert.equal(l.length, 2); assert.equal(l.filter((v) => v.notes.some((n) => /Pli creux/.test(n))).length, 1);
  const coutures = l.map((v) => v.bords.filter((q) => q.nom === 'decoupe').map((q) => longueur(q.pts))).sort((a, b) => a.length - b.length);
  assert.ok(coutures[1].some((v) => Math.abs(v - coutures[0][0]) < 0.02), 'les deux morceaux se cousent');
  assert.match(texte(etapes(tracer(o), 'oxford')), /Former le pli creux/);
});

test('ceinture à nouer : pièces, serrage à la taille, tombé en 3D', () => {
  for (const [v, genre, t, tissu] of [['manteau', 'femme', 40, 'lainage'], ['manteau', 'homme', 56, 'lainage'], ['trapeze', 'femme', 44, 'popeline']]) {
    const [r, sans] = ['nouer', 'sans'].map((lien) => tracer(de(v, genre, t, { lien }))), nom = `${v} ${genre}`;
    verifier(r, nom);
    assert.deepEqual(r.pieces.filter((q) => !sans.pieces.some((o) => o.id === q.id)).map((q) => q.id), ['lien', 'passant']);
    const c = creerCorps(r.params), m = mailler(r, c, 2.6), fin = raffiner(m, m.positions);
    assert.ok(m.serre.ids.length > 40 && fin.serre.ids.length > m.serre.ids.length && fin.serre.k === m.serre.k, nom);
    assert.ok(m.serre.tour > c.tour(0) + 2 && m.serre.tour < r.demis.reduce((s, q) => s + 2 * q.S[0], 0), `${nom} : elle serre sans écraser`);
    assert.ok(2 * r.lien.pieces[0].h > r.lien.tour + 70, `${nom} : assez longue pour se nouer`);
    const s = creerSimulation(m, c, TISSUS[tissu]);
    for (let i = 0; i < 200; i++) s.avancer();
    assert.ok(s.vitesse < 1, `${nom} : au repos (${s.vitesse.toFixed(2)})`);
    const large = Math.max(...m.serre.ids.filter((i) => Math.abs(s.x[i + 1]) < 1.5).map((i) => Math.abs(s.x[i])));
    assert.ok(large < c.section(0)[0] * m.serre.k + 0.6, `${nom} : le tissu est serré (${large.toFixed(1)})`);
    assert.match(texte(etapes(r, tissu)), /passants/);
  }
  verifierTombe(de('manteau', 'femme', 40, { lien: 'nouer' }), 'lainage');
  assert.equal(nettoyer({ vetement: 'manteau' }).lien, 'sans');
  assert.equal(nettoyer({ vetement: 'chemise', lien: 'nouer' }).lien, 'sans');
});

test('gilet pour femme : pince de poitrine, encolure en V, boutonné, sans manche ni col', () => {
  for (const t of GENRES.femme.tailles) for (const formeEncolure of Object.keys(CHOIX.formeEncolure)) for (const doublure of [true, false]) {
    const r = tracer(de('gilet', 'femme', t, { formeEncolure, doublure }));
    verifier(r, `gilet femme ${t} ${formeEncolure}`);
    assert.equal(r.pieces.find((q) => q.id === 'corsage-devant').pinces.length, 1);
    assert.deepEqual([r.params.manche, r.params.col, r.params.ouverture], ['sans', 'sans', 'devant']);
    assert.ok(r.boutons.length >= 3);
  }
});

test('empiècement contrasté : coupé à part, posé en 3D sur le haut du dos et du devant', () => {
  const o = de('chemise', 'homme', 50), r = tracer(o), m = mailler(r, creerCorps(r.params), 2.6), l = m.ajouts.filter((a) => a.id === 'empiecement');
  assert.ok(partiesPossibles(r).includes('empiecement'));
  assert.ok(!partiesPossibles(tracer({ ...o, empiecement: 'sans' })).includes('empiecement'));
  assert.deepEqual(l.map((a) => a.pc.dos), [true, true, false, false]);
  const piece = r.pieces.find((q) => q.id === 'empiecement'), surface = r.empiecement.ajouts.reduce((s, a) => s + Math.abs(aire(a.contour)), 0);
  assert.ok(Math.abs(surface - Math.abs(aire(piece.couture))) < 0.5, 'la 3D montre toute la pièce');
  const p = plansDeCoupe(r, 140, false, ['empiecement']);
  assert.equal(p.coupes, 1); assert.ok(p.contraste.metrage > 0 && p.principal.metrage > 0);
});

test('aisance sous la ceinture : elle règle le serrage et la longueur à couper', () => {
  const lire = (serrage) => { const r = tracer(de('manteau', 'femme', 40, { lien: 'nouer', serrage })), c = creerCorps(r.params); return [mailler(r, c, 2.6).serre.tour - c.tour(0), r.lien.pieces[0].h]; };
  const [a, b, c] = [4, 11, 18].map(lire);
  assert.ok(Math.abs(a[0] - 4) < 0.01 && Math.abs(b[0] - 11) < 0.01 && Math.abs(c[0] - 18) < 0.01);
  assert.ok(a[1] < b[1] && b[1] < c[1]);
});
