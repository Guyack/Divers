import { BORNES, CHOIX, DEFAUT, POSSIBLE, TAILLES, VETEMENTS, court, sansTaille, fmt, mesuresStandard, nettoyer } from './jupe.js';
import { tracer } from './modele.js';
import { creerCorps } from './corps.js';
import { mailler } from './maillage.js';
import { TISSUS, creerSimulation } from './simulation.js';
import { FORMATS, pdfPatron, svgPatron } from './impression.js';
import { planDeCoupe } from './coupe.js';
import { etapes, fournitures } from './gamme.js';
import { brancherClaude, creerDepot } from './depot.js';
import { monterOutils } from './page-outils.js';
import { monterCarnet } from './page-carnet.js';
import { $, enregistrer, esc, options } from './ecran.js';
import { MOTIFS, creerVue } from './vue3d.js';

const CLE = 'atelier-jupe'; // nom d'origine, gardé pour retrouver les réglages déjà enregistrés
const lisse = (evasement, fente = 0) => ({ bas: 'lisse', evasement, fente });
const FORMES = { Droite: lisse(0, 20), Trapèze: lisse(12), Évasée: lisse(34), 'Demi-cercle': lisse(45), Froncée: { bas: 'fronce', fente: 0 } };
/** Conditions d'affichage des réglages, en plus de celles du tracé. */
const SI = {
  ...POSSIBLE, haut: (p) => p.vetement !== 'jupe', ceinture: (p) => p.vetement === 'jupe', evasement: (p) => p.bas !== 'fronce', fronces: (p) => p.bas === 'fronce',
  ampleurVolant: (p) => p.volant > 0, longueurManche: (p) => p.manche !== 'sans', longDevant: (p) => p.ouverture === 'devant' && !court(p.vetement),
};
const DEPART = { ...DEFAUT, vetement: 'jupe', tissu: 'popeline', motif: 'uni', couleur: '#1f5f8b', laize: '140', sens: false };
const CURSEURS = [['evasement', 'Évasement', '°', 1], ['longueur', 'Longueur sous la taille', 'cm', 1], ['aisanceHanches', 'Aisance aux hanches', 'cm', 0.5], ['fronces', 'Ampleur des fronces', '×', 0.1], ['fente', 'Fente au dos', 'cm', 1], ['volant', 'Volant en bas', 'cm', 1], ['ampleurVolant', 'Ampleur du volant', '×', 0.1]];
const MANCHE = [['longueurManche', 'Longueur depuis l’épaule', 'cm', 1]];
const HAUT = [['decolleteDevant', 'Décolleté devant', 'cm', 0.5], ['decolleteDos', 'Décolleté dos', 'cm', 0.5], ['echancrure', 'Ouverture vers l’épaule', 'cm', 0.5], ['aisancePoitrine', 'Aisance à la poitrine', 'cm', 0.5]];
const MESURES = [['poitrine', 'Tour de poitrine', 1], ['taille', 'Tour de taille'], ['hanches', 'Tour de hanches'], ['hautHanches', 'Hauteur taille-hanches'], ['aisanceTaille', 'Aisance à la taille'], ['ceinture', 'Hauteur de ceinture', 0]];
const BUSTE = [['longueurDos', 'Longueur taille dos'], ['longueurDevant', 'Longueur taille devant'], ['hauteurPoitrine', 'Hauteur de poitrine'], ['ecartPoitrine', 'Écart de poitrine'], ['epaule', 'Longueur d’épaule'], ['carrure', 'Carrure dos'], ['encolure', 'Tour d’encolure'], ['bras', 'Tour de bras'], ['poignet', 'Tour de poignet']];
const MARGES = [['marge', 'Coutures'], ['margeDos', 'Milieu dos'], ['ourlet', 'Ourlet']];
const VUES = ['3d', 'patron', 'coupe', 'montage'];
const CLES_MESURES = [...Object.keys(mesuresStandard(40)), 'hautHanches'];

const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* stockage indisponible */ } };
function valider(e) {
  const r = { ...DEPART, ...nettoyer({ ...DEPART, ...e }) };
  if (Object.hasOwn(TISSUS, e.tissu)) r.tissu = e.tissu;
  if (Object.hasOwn(MOTIFS, e.motif)) r.motif = e.motif;
  if (/^#[0-9a-f]{6}$/i.test(e.couleur)) r.couleur = e.couleur;
  if (+e.laize >= 50 && +e.laize <= 320) r.laize = String(Math.round(e.laize));
  r.sens = e.sens === true;
  return r;
}
// Le patron existe avant tout affichage : le carnet s'en sert dès l'ouverture.
let etat = valider(lire()), patron = tracer(etat), plan = planDeCoupe(patron, +etat.laize, etat.sens);
let corps, maille, sim, vue, attente, carnet;
let tension = false, onglet = '3d', page = 'modele', reveil = true;

// Construction des champs.
const boutons = (o, nom) => Object.entries(o).map(([k, t]) => `<button type="button" data-${nom}="${k}">${t}</button>`).join('');
const curseur = ([k, t, u, pas]) => `<div class="curseur"${SI[k] ? ` data-si="${k}"` : ''}><label for="${k}">${t}</label><output id="o-${k}" for="${k}"></output><input type="range" id="${k}" min="${BORNES[k][0]}" max="${BORNES[k][1]}" step="${pas}"></div>`;
const nombre = ([k, t, pour]) => `<label for="${k}"${pour === 1 ? ' data-si="haut"' : pour === 0 ? ' data-si="ceinture"' : ''}>${t}<input type="number" inputmode="decimal" id="${k}" min="${BORNES[k][0]}" max="${BORNES[k][1]}" step="any"></label>`;
$('vetements').innerHTML = boutons(VETEMENTS, 'vetement');
for (const e of document.querySelectorAll('[data-choix]')) e.innerHTML = Object.entries(CHOIX[e.dataset.choix]).map(([v, t]) => `<button type="button" data-cle="${e.dataset.choix}" data-valeur="${v}">${t}</button>`).join('');
$('g-manche').innerHTML = MANCHE.map(curseur).join('');
$('formes').innerHTML = boutons(Object.fromEntries(Object.keys(FORMES).map((f) => [f, f])), 'forme');
$('g-forme').innerHTML = CURSEURS.map(curseur).join('');
$('g-encolure').innerHTML = HAUT.map(curseur).join('');
$('g-mesures').innerHTML = MESURES.map(nombre).join('');
$('g-buste').innerHTML = BUSTE.map(nombre).join('');
$('g-marges').innerHTML = MARGES.map(nombre).join('');
$('standard').innerHTML = '<option value="">Mes mesures</option>' + TAILLES.map((t) => `<option value="${t}">${t}</option>`).join('');
$('tissu').innerHTML = options(Object.fromEntries(Object.entries(TISSUS).map(([k, v]) => [k, v.nom])));
$('motif').innerHTML = options(MOTIFS);
$('pdf').innerHTML = Object.entries(FORMATS).map(([k, f]) => `<button type="button" data-pdf="${k}">${f.nom}</button>`).join('');

const presser = (sel, test) => { for (const b of document.querySelectorAll(sel)) b.setAttribute('aria-pressed', test(b)); };

function afficher() {
  for (const k of Object.keys(DEFAUT)) if (document.activeElement !== $(k) || $(k).type === 'range') $(k).value = +etat[k].toFixed(2);
  if (![...$('laize').options].some((o) => o.value === etat.laize)) $('laize').add(new Option(`${etat.laize} cm`, etat.laize));
  for (const k of ['tissu', 'motif', 'couleur', 'laize']) $(k).value = etat[k];
  $('sens').checked = etat.sens; $('doublure').checked = etat.doublure;
  $('evasement').max = sansTaille(etat.vetement) ? 24 : BORNES.evasement[1]; $('evasement').value = etat.evasement;
  for (const [k, , u] of [...CURSEURS, ...HAUT, ...MANCHE]) $('o-' + k).textContent = ['fente', 'volant'].includes(k) && !etat[k] ? 'sans' : u === '×' ? `× ${fmt(etat[k])}` : `${fmt(etat[k])}${u === '°' ? '°' : ' ' + u}`;
  const droit = sansTaille(etat.vetement);
  presser('[data-forme]', (b) => Object.entries(FORMES[b.dataset.forme]).every(([k, v]) => (k === 'fente' && (!POSSIBLE.fente(etat) || b.dataset.forme !== 'Droite')) || etat[k] === (k === 'evasement' && droit ? Math.min(v, 24) : v)));
  for (const b of document.querySelectorAll('[data-forme]')) b.hidden = droit && ['Demi-cercle', 'Froncée'].includes(b.dataset.forme);
  presser('[data-vetement]', (b) => b.dataset.vetement === etat.vetement);
  presser('[data-cle]', (b) => b.dataset.valeur === etat[b.dataset.cle]);
  for (const e of document.querySelectorAll('[data-si]')) e.hidden = !SI[e.dataset.si](etat);
  $('standard').value = TAILLES.find((t) => Object.entries(mesuresStandard(t)).every(([k, v]) => Math.abs(etat[k] - v) < 0.01)) ?? '';
  $('c-bas').textContent = `${fmt(patron.chiffres.tourBas, 0)} cm`;
  $('c-metrage').textContent = plan ? `${fmt(plan.metrage / 100, 2)} m` : 'Trop étroit';
  const p = patron.chiffres.tourPoitrine;
  $('t-taille').textContent = p ? 'Poitrine cousue' : 'Ceinture';
  $('c-taille').textContent = `${fmt(p ?? patron.chiffres.ceinture)} cm`;
}

const dessins = {
  '3d': () => { vue?.taille(); reveil = true; },
  patron: () => { $('planche').innerHTML = svgPatron(patron, 95); },
  coupe() {
    if (!plan) { $('plan').innerHTML = `<p>Une pièce est plus large que ce tissu de ${etat.laize} cm. Choisissez un tissu plus large ou réduisez l'évasement.</p>`; return; }
    const L = plan.metrage, l = plan.largeur, d = 1.5, n = (v) => v.toFixed(1);
    // Tissu couché : la longueur va de gauche à droite.
    const formes = plan.poses.map((q) => {
      const pts = q.pts.map(([x, y]) => [y + d, x + (plan.plie ? 0.4 : 1)]), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      return `<path d="M${pts.map((p) => `${n(p[0])} ${n(p[1])}`).join('L')}Z"/><text x="${n(cx)}" y="${n(cy + 1)}" font-size="${Math.max(...ys) - Math.min(...ys) < 7 ? 2.4 : 3.2}" text-anchor="middle">${esc(q.titre)}</text>`;
    }).join('');
    $('plan').innerHTML = `<p><strong>${fmt(L / 100, 2)} m en ${etat.laize} cm.</strong> ${plan.plie ? 'Tissu plié en deux dans la longueur, endroit contre endroit : le bord en tirets est la pliure.' : 'Tissu à plat sur une seule épaisseur.'} ${etat.sens ? 'Toutes les pièces sont dans le même sens.' : 'Certaines pièces peuvent être tête-bêche : cochez « un seul sens » pour un imprimé orienté ou du velours.'}</p>
      <svg viewBox="-1 -5 ${n(L + 2)} ${n(l + 11)}" role="img" aria-label="Plan de coupe"><rect width="${n(L)}" height="${n(l)}"/>${formes}${plan.plie ? `<line class="pliure" x1="0" x2="${n(L)}" y1="0" y2="0"/><text x="0" y="-1.6" font-size="3">pliure</text>` : ''}
      ${Array.from({ length: Math.floor(L / 10) + 1 }, (_, i) => `<line x1="${i * 10}" x2="${i * 10}" y1="${n(l)}" y2="${n(l + (i % 5 ? 1 : 2))}"/>${i % 5 ? '' : `<text x="${i * 10 + 0.6}" y="${n(l + 4.6)}" font-size="2.8">${i * 10} cm</text>`}`).join('')}</svg>`;
  },
  montage() {
    $('montage').innerHTML = `<h2>Fournitures</h2><ul>${fournitures(patron, plan, etat.tissu).map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <h2>Ordre de montage</h2><ol>${etapes(patron, etat.tissu).map(([t, d]) => `<li><strong>${esc(t)}</strong>${esc(d)}</li>`).join('')}</ol>`;
  },
};

function habiller() { vue?.habiller({ tissu: TISSUS[etat.tissu], motif: etat.motif, couleur: etat.couleur, cle: etat.tissu }); reveil = true; }

function recoudre() {
  if (!vue) return;
  corps = creerCorps(patron.params);
  maille = mailler(patron, corps, patron.chiffres.tourBas > 260 ? 2.4 : 2);
  sim = creerSimulation(maille, corps, TISSUS[etat.tissu]);
  vue.poser(corps, maille, patron);
  vue.tension(tension);
  reveil = true;
  $('etat').textContent = 'Le tissu se met en place…';
}

function changer(maj, coudre = true) {
  etat = valider({ ...etat, ...maj });
  patron = tracer(etat);
  plan = planDeCoupe(patron, +etat.laize, etat.sens);
  afficher(); garder();
  if (onglet !== '3d') dessins[onglet]();
  if (coudre) { clearTimeout(attente); attente = setTimeout(recoudre, 180); }
}

// Réglages.
const form = $('reglages');
form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('input', (e) => {
  const c = e.target, k = c.id;
  if (k === 'nom-projet') return;
  if (k === 'standard') { if (c.value) changer(mesuresStandard(+c.value)); return; }
  if (k === 'personne') { const p = depot.lire(c.value); if (p) changer(p.mesures); return; }
  if (c.type === 'number') { // on attend une valeur complète et plausible
    const v = parseFloat(c.value);
    if (!(v >= BORNES[k][0] && v <= BORNES[k][1])) return;
    changer({ [k]: v }, !MARGES.some((m) => m[0] === k));
  } else if (k in DEFAUT) changer({ [k]: +c.value });
  else { changer({ [k]: c.type === 'checkbox' ? c.checked : c.value }, k === 'tissu'); habiller(); }
});
form.addEventListener('change', (e) => { if (e.target.type === 'number') { changer({ [e.target.id]: e.target.value }); e.target.value = +etat[e.target.id].toFixed(2); } });
form.addEventListener('click', (e) => {
  const { forme, vetement, cle, valeur } = e.target.dataset;
  if (forme) changer(FORMES[forme]);
  if (cle === 'formeEncolure') changer({ formeEncolure: valeur, decolleteDevant: { rond: 2, v: 7, carre: 4, bateau: 0, coeur: 6 }[valeur] });
  else if (cle) changer({ [cle]: valeur });
  if (vetement && vetement !== etat.vetement) changer({
    vetement, longueur: court(vetement) ? etat.hautHanches + (vetement === 'top' ? 4 : 1) : court(etat.vetement) ? 60 : etat.longueur,
    // Un vêtement sans couture de taille se porte plus souple.
    ...(sansTaille(vetement) !== sansTaille(etat.vetement) ? { aisancePoitrine: sansTaille(vetement) ? 8 : 4, evasement: 12 } : {}),
  });
});
$('reinit').addEventListener('click', () => { changer(DEPART); habiller(); });

// Vues du modèle.
function montrer(o) {
  onglet = o;
  for (const k of VUES) { $('vue-' + k).hidden = k !== o; $('onglet-' + k).setAttribute('aria-selected', k === o); $('onglet-' + k).tabIndex = k === o ? 0 : -1; }
  dessins[o]();
}
VUES.forEach((k, i) => {
  $('onglet-' + k).addEventListener('click', () => montrer(k));
  $('onglet-' + k).addEventListener('keydown', (e) => {
    const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (s) { const v = VUES[(i + s + VUES.length) % VUES.length]; montrer(v); $('onglet-' + v).focus(); }
  });
});
const calme = matchMedia('(prefers-reduced-motion: reduce)');
document.querySelector('.outils').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !vue) return;
  if (b.dataset.angle) vue.cadrer(+b.dataset.angle);
  else {
    const v = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', v);
    if (b.id === 'pieces') vue.eclater(v);
    else { tension = v; vue.tension(v); $('legende').hidden = !v; }
  }
  reveil = true;
});

// Impression.
$('pdf').addEventListener('click', async (e) => {
  const cle = e.target.dataset.pdf;
  if (!cle) return;
  const msg = $('msg-pdf');
  msg.textContent = 'Préparation du PDF…';
  try {
    const r = pdfPatron(patron, cle), nom = `${etat.vetement}-${cle}.pdf`;
    if (!(await enregistrer(nom, r.octets, 'application/pdf'))) { msg.textContent = "Le téléchargement n'est pas disponible dans cette fenêtre."; return; }
    msg.textContent = `${nom} : ${r.pages} page${r.pages > 1 ? 's' : ''}${cle === 'projecteur' ? ` de ${fmt(r.l, 0)} × ${fmt(r.h, 0)} cm` : ''}. Imprimer à 100 % et vérifier le carré témoin.`;
  } catch { msg.textContent = "Le PDF n'a pas été enregistré."; }
});

// Pages.
function aller() {
  const v = location.hash.slice(1);
  page = ['outils', 'carnet'].includes(v) ? v : 'modele';
  for (const k of ['modele', 'outils', 'carnet']) $('page-' + k).hidden = k !== page;
  for (const a of $('menu').children) if (a.hash === '#' + page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  if (page === 'carnet') carnet?.peindre();
  if (page === 'modele') dessins[onglet]();
  scrollTo(0, 0);
}
addEventListener('hashchange', aller);

// Carnet.
const depot = creerDepot();
carnet = monterCarnet(depot, {
  mesures: () => Object.fromEntries(CLES_MESURES.map((k) => [k, etat[k]])),
  fournitures: () => fournitures(patron, plan, etat.tissu),
  besoin: (laize) => planDeCoupe(patron, laize, etat.sens)?.metrage ?? null,
  ouvrir(r, nom) {
    changer(nom ? { ...DEPART, ...r } : r); habiller();
    if (nom) $('nom-projet').value = nom;
    location.hash = 'modele';
  },
});
$('garder').addEventListener('click', () => {
  const nom = $('nom-projet').value.trim(), msg = $('msg-projet');
  if (!nom) { msg.textContent = 'Donnez un nom au projet.'; $('nom-projet').focus(); return; }
  const deja = depot.liste('projet').find((i) => i.nom === nom);
  depot.mettre(deja ? { id: deja.id, reglages: { ...etat } } : { type: 'projet', nom, statut: 'idee', notes: '', reglages: { ...etat } });
  msg.textContent = deja ? `« ${nom} » est mis à jour dans le carnet.` : `« ${nom} » est dans le carnet.`;
});
const listerPersonnes = () => {
  const p = depot.liste('personne');
  $('l-personne').hidden = !p.length;
  $('personne').innerHTML = '<option value="">Choisir</option>' + p.map((i) => `<option value="${esc(i.id)}">${esc(i.nom)}</option>`).join('');
};
depot.abonner(listerPersonnes);
listerPersonnes();

// Boucle d'affichage : on simule jusqu'au repos.
const FIN = 420, repos = () => sim.images >= FIN || (sim.images > 90 && sim.vitesse < 0.12);
function image() {
  requestAnimationFrame(image);
  if (page !== 'modele' || onglet !== '3d' || !sim) return;
  let bouge = false;
  if (!repos()) {
    const t = performance.now();
    do sim.avancer(); while (performance.now() - t < 9 && !repos());
    bouge = true;
    if (repos()) $('etat').textContent = 'Glissez pour tourner';
  }
  if (vue.animer(calme.matches)) bouge = true;
  if (bouge || reveil) { vue.actualiser(sim.x, tension ? sim.tension() : null); reveil = false; }
  vue.rendre();
}

afficher();
monterOutils();
try {
  vue = creerVue($('toile'));
  vue.taille(); habiller(); recoudre(); vue.cadrer(0.45);
  const obs = new ResizeObserver(() => vue.taille());
  obs.observe($('toile'));
  image();
} catch (err) {
  console.error(err);
  $('etat').textContent = 'La 3D ne démarre pas sur cet appareil. Le patron et les PDF restent disponibles.';
}
aller();
brancherClaude(depot);
