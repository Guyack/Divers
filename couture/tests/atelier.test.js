import test from 'node:test';
import assert from 'node:assert/strict';
import { EQUIVALENCES, MATIERES, OUTILS } from '../src/outils.js';
import { TISSUS } from '../src/simulation.js';
import { tracer } from '../src/modele.js';
import { planDeCoupe } from '../src/coupe.js';
import { etapes, fournitures } from '../src/gamme.js';
import { TISSU_CONSEILLE, depart, mesuresStandard } from '../src/jupe.js';
import { creerDepot } from '../src/depot.js';

const calcul = (id, v) => OUTILS.find((o) => o.id === id).calcul(v);
const valeur = (r, nom) => r.resultats.find(([t]) => t === nom)[1];

test('calculateurs : résultats vérifiés à la main', () => {
  assert.equal(valeur(calcul('cercle', { taille: 62.8, longueur: 50, ourlet: 0, part: '1' }), 'Rayon de taille'), '10 cm');
  assert.equal(valeur(calcul('plis', { largeur: 60, nombre: 10, profondeur: 3, type: 'plat' }), 'Tissu à couper'), '120 cm');
  assert.equal(valeur(calcul('plis', { largeur: 60, nombre: 10, profondeur: 3, type: 'creux' }), 'Tissu à couper'), '180 cm');
  assert.ok(calcul('plis', { largeur: 60, nombre: 10, profondeur: 4, type: 'creux' }).alerte);
  assert.equal(valeur(calcul('boutons', { longueur: 62, nombre: 6, haut: 2, bas: 10, diametre: 1.5, epaisseur: 0.3 }), 'Écart entre boutons'), '10 cm');
  assert.equal(valeur(calcul('fronces', { fini: 136, hauteur: 20, ratio: '2', laize: 140 }), 'Lés à couper'), '2');
  assert.equal(valeur(calcul('retrait', { avant: 20, apres: 19, besoin: 190 }), 'À acheter'), '2 m');
  assert.equal(valeur(calcul('conversion', { valeur: 5, unite: 'huitiemes' }), 'Centimètres'), '1,59 cm');
  assert.deepEqual(EQUIVALENCES.find((q) => q.fr === 38), { fr: 38, de: 36, it: 42, uk: 10, us: 6 });
});

test('chaque matière de la 3D a ses repères de couture', () => assert.deepEqual(Object.keys(TISSUS), Object.keys(MATIERES)));

test('un conseil de matière pour chaque vêtement, avec une matière qui existe', () => { for (const t of Object.values(TISSU_CONSEILLE)) assert.ok(TISSUS[t]); });

test('le montage suit le modèle', () => {
  const titres = (o) => etapes(tracer(o), 'popeline').map((e) => e[0]).join(' | ');
  assert.match(titres({ vetement: 'jupe', evasement: 0, fente: 20 }), /ceinture.*fente/);
  assert.doesNotMatch(titres({ vetement: 'jupe', evasement: 50 }), /pinces/);
  assert.match(titres({ vetement: 'robe' }), /corsage.*emmanchures.*Assembler/);
  assert.match(titres({ vetement: 'robe', manche: 'ballon', col: 'claudine', bas: 'fronce', volant: 15, poches: 'plaquees', doublure: true }), /Monter le col.*Monter les manches.*bracelets.*poches.*Froncer la jupe.*volant.*doublure.*fermeture/);
  assert.match(titres({ vetement: 'top', ouverture: 'devant' }), /pattes de boutonnage.*Boutonnières/);
  assert.doesNotMatch(titres({ vetement: 'top' }), /fermeture|ceinture|taille/);
  const homme = (v, o) => ({ genre: 'homme', ...mesuresStandard(50, 'homme'), ...depart(v, 'homme'), ...o });
  assert.match(titres(homme('pantalon')), /pinces.*braguette.*côtés.*entrejambe.*fourche.*ceinture.*ourlets/);
  assert.match(titres(homme('chemise')), /poche de poitrine.*manches.*poignets.*pattes.*col chemise.*Boutonnières/);
  assert.doesNotMatch(titres(homme('chemise')), /pinces|Finir l’encolure/);
  assert.match(titres(homme('tshirt')), /bande d’encolure.*ourlets/);
  assert.doesNotMatch(titres(homme('gilet')), /anches/);
  assert.match(etapes(tracer(homme('tshirt')), 'popeline')[0][1], /extensible/);
  assert.doesNotMatch(etapes(tracer(homme('tshirt')), 'jersey')[0][1], /extensible/);
  const p = tracer(homme('pantalon'));
  assert.match(fournitures(p, planDeCoupe(p, 140), 'denim').join(), /Fermeture à glissière de pantalon de 18 cm/);
  const j = tracer({ vetement: 'robe' });
  assert.match(fournitures(j, planDeCoupe(j, 140), 'viscose').join(), /Biais/);
});

const memoire = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
/** Fausse base distante, au même contrat que celle de claude.ai. */
function base(docs = {}) {
  let ecoute;
  const envoi = (fromCache = false) => ecoute({ metadata: { fromCache }, docs: Object.entries(docs).map(([id, v]) => ({ id, data: () => Object.freeze({ ...v }) })) });
  return { docs, envoi, onSnapshot(f) { ecoute = f; }, doc: (id) => ({ set: async (v) => { docs[id] = v; }, delete: async () => { delete docs[id]; } }) };
}
const tour = () => new Promise((r) => setTimeout(r, 5));

test('carnet : relu après fermeture, exporté et importé', () => {
  const s = memoire(), a = creerDepot(s);
  a.mettre({ type: 'tissu', nom: 'Lin', metrage: 2 });
  const b = creerDepot(s);
  assert.equal(b.liste('tissu')[0].nom, 'Lin');
  const c = creerDepot(memoire());
  assert.equal(c.importer(b.exporter()), 1);
  assert.equal(c.importer(b.exporter()), 0, 'pas de doublon');
  assert.throws(() => c.importer('{"autre":1}'));
});

test('carnet : synchronisation sans perte', async () => {
  const s = memoire(), a = creerDepot(s), loc = a.mettre({ type: 'course', nom: 'Fil' });
  const d = base({ x1: { type: 'personne', nom: 'Ailleurs', cree: 1 } });
  a.brancher(d);
  d.envoi(true); await tour();
  assert.equal(a.liste('course').length, 1, 'une réponse en cache n’efface rien');
  assert.deepEqual(Object.keys(d.docs), ['x1'], 'rien n’est envoyé avant la vraie réponse');
  d.envoi(); await tour();
  assert.equal(d.docs[loc.id].nom, 'Fil', 'l’élément local est envoyé');
  assert.equal(a.liste('personne')[0].nom, 'Ailleurs', 'l’élément distant est reçu');
  a.retirer('x1'); await tour();
  assert.equal(d.docs.x1, undefined, 'suppression transmise');
  delete d.docs[loc.id]; d.envoi(); await tour();
  assert.equal(a.liste('course').length, 0, 'suppression reçue');
});
