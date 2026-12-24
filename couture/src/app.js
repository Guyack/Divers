import { BORNES, CHOIX, DEFAUT, GENRES, POSSIBLE, TISSU_CONSEILLE, UTILE, VETEMENTS, colLibre, court, depart, enBas, fmt, jambes, manteau, mesuresStandard, nettoyer, permis, sansTaille } from './jupe.js';
import { PARTIES, partiesPossibles, tracer } from './modele.js';
import { creerCorps } from './corps.js';
import { mailler, raffiner, reprendre } from './maillage.js';
import { creerSimulation } from './simulation.js';
import { COULEURS, ECHELLES, MOTIFS, TISSUS, echantillon } from './tissus.js';
import { FORMATS, pdfPatron, svgPatron } from './impression.js';
import { planDeCoupe, plansDeCoupe } from './coupe.js';
import { etapes, fournitures } from './gamme.js';
import { brancherClaude, creerDepot } from './depot.js';
import { monterOutils } from './page-outils.js';
import { monterCarnet } from './page-carnet.js';
import { STYLES } from './manteau.js';
import { $, confirmer, enregistrer, esc } from './ecran.js';
import { changerSorte, mesurerPhoto, oublierPhoto, photo, prendrePhoto, retrouverPhoto } from './photo.js';
import { RETOUCHES, ZONES, actives, croquis, nettoyerRetouches } from './retouches.js';
import { poigneesCorps, poigneesVetement, tirer } from './poignees.js';
import { creerVue } from './vue3d.js';

const CLE = 'atelier-jupe'; // nom d'origine, gardé pour retrouver les réglages déjà enregistrés
const lisse = (evasement, fente = 0) => ({ bas: 'lisse', evasement, fente });
const FORMES = { Droite: lisse(0, 20), Trapèze: lisse(12), Évasée: lisse(34), 'Demi-cercle': lisse(45), Froncée: { bas: 'fronce', fente: 0 } };
/** Conditions d'affichage des réglages, en plus de celles du tracé. */
const SI = {
  ...POSSIBLE, ...UTILE, haut: (p) => !enBas(p.vetement), ceinture: (p) => enBas(p.vetement), jambes: (p) => jambes(p.vetement), manteau, encolure: (p) => p.col !== 'tailleur', jupes: (p) => !jambes(p.vetement),
  colFerme: (p) => p.ouverture !== 'devant',
  imprime: (p) => !['uni', 'photo'].includes(p.motif), parties: () => partiesPossibles(patron).length > 0,
  longDevant: (p) => p.ouverture === 'devant' && !court(p.vetement),
};
const JAMBES = { pantalon: { Étroites: 34, Droites: 40, Larges: 56 }, short: { Étroites: 56, Droites: 64, Larges: 74 } };
const ETOFFE = { couleur: '#0f5c66', couleur2: '#fbf9f4', couleurContraste: '#e6b3b0', couleurBouton: '#fbf9f4' };
const CIBLES = { couleur: ['Tissu', () => true], couleur2: ['Motif', () => SI.imprime(etat)], couleurContraste: ['Contraste', () => contrastes().length > 0], couleurBouton: ['Boutons', () => patron.boutons.length > 0] };
/** auto : la matière suit le vêtement tant que la personne n'en a pas choisi une. */
const DEPART = { ...DEFAUT, genre: 'femme', vetement: 'jupe', tissu: 'popeline', auto: true, retouches: {}, motif: 'uni', echelle: '1', contraste: [], ...ETOFFE, laize: '140', sens: false };
/** Vêtements d'une même famille : on garde les manches, le col et la longueur en passant de l'un à l'autre. */
const FAMILLE = ['jupe', 'robe', 'trapeze', 'haut', 'top'];
const CURSEURS = [['largeurBas', 'Tour du bas de jambe', 'cm', 1], ['evasement', 'Évasement', '°', 1], ['longueur', 'Longueur sous la taille', 'cm', 1], ['aisanceHanches', 'Aisance aux hanches', 'cm', 0.5], ['fronces', 'Ampleur des fronces', '×', 0.1], ['fente', 'Fente au dos', 'cm', 1], ['volant', 'Volant en bas', 'cm', 1], ['ampleurVolant', 'Ampleur du volant', '×', 0.1]];
const MANCHE = [['longueurManche', 'Longueur depuis l’épaule', 'cm', 1]];
const HAUT = [['cassure', 'Croisement des revers, au-dessus de la taille', 'cm', 1], ['decolleteDevant', 'Décolleté devant', 'cm', 0.5], ['decolleteDos', 'Décolleté dos', 'cm', 0.5], ['echancrure', 'Ouverture vers l’épaule', 'cm', 0.5], ['aisancePoitrine', 'Aisance à la poitrine', 'cm', 0.5]];
const MESURES = [['poitrine', 'Tour de poitrine', 1], ['taille', 'Tour de taille'], ['hanches', 'Tour de hanches'], ['hautHanches', 'Hauteur taille-hanches'], ['aisanceTaille', 'Aisance à la taille'], ['ceinture', 'Hauteur de ceinture', 0], ['montant', 'Hauteur de montant', 2], ['cuisse', 'Tour de cuisse', 2]];
const BUSTE = [['longueurDos', 'Longueur taille dos'], ['longueurDevant', 'Longueur taille devant'], ['hauteurPoitrine', 'Hauteur de poitrine'], ['ecartPoitrine', 'Écart de poitrine'], ['epaule', 'Longueur d’épaule'], ['carrure', 'Carrure dos'], ['encolure', 'Tour d’encolure'], ['bras', 'Tour de bras'], ['poignet', 'Tour de poignet']];
const MARGES = [['marge', 'Coutures'], ['margeDos', 'Milieu dos'], ['ourlet', 'Ourlet']];
const VUES = ['3d', 'patron', 'coupe', 'montage'];
const CLE_MESURES = 'atelier-mesures';
const CLES_MESURES = ['genre', ...Object.keys(mesuresStandard(40)), 'hautHanches', 'retouches'];

const lire = (cle = CLE) => { try { return JSON.parse(localStorage.getItem(cle)) ?? {}; } catch { return {}; } };
const enregistre = () => { const e = lire(); return e.tissu && !('auto' in e) ? { ...e, auto: false } : e; };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* stockage indisponible */ } };
function valider(e) {
  const r = { ...DEPART, ...nettoyer({ ...DEPART, ...e }) };
  if (Object.hasOwn(TISSUS, e.tissu)) r.tissu = e.tissu;
  if (Object.hasOwn(MOTIFS, e.motif) && (e.motif !== 'photo' || photo)) r.motif = e.motif;
  for (const k in ETOFFE) if (/^#[0-9a-f]{6}$/i.test(e[k])) r[k] = e[k];
  if (Object.hasOwn(ECHELLES, e.echelle)) r.echelle = String(e.echelle);
  r.contraste = Array.isArray(e.contraste) ? Object.keys(PARTIES).filter((k) => e.contraste.includes(k)) : [];
  r.auto = e.auto !== false;
  r.retouches = nettoyerRetouches(e.retouches);
  if (+e.laize >= 50 && +e.laize <= 320) r.laize = String(Math.round(e.laize));
  r.sens = e.sens === true;
  return r;
}
await retrouverPhoto();
// Le patron existe avant tout affichage : le carnet s'en sert dès l'ouverture.
let etat = valider(enregistre()), patron = tracer(etat), plan, plan2;
const contrastes = () => { const p = partiesPossibles(patron); return etat.contraste.filter((k) => p.includes(k)); };
function planifier() { const r = plansDeCoupe(patron, +etat.laize, etat.sens, contrastes()); plan = r.contraste || !r.coupes ? r.principal : null; plan2 = r.contraste; }
planifier();
let corps, maille, sim, effort = 0, avant = 0, vue, attente, carnet;
let ajuste = false, mode = 'vetement', poignees = [], tenue = null, attendue = null;
const pile = []; // réglages d'avant chaque geste
let cible = 'couleur', tension = false, onglet = '3d', page = 'modele', reveil = true;

// Construction des champs.
const boutons = (o, nom) => Object.entries(o).map(([k, t]) => `<button type="button" data-${nom}="${k}">${t}</button>`).join('');
const curseur = ([k, t, u, pas]) => `<div class="curseur"${SI[k] ? ` data-si="${k}"` : ''}><label for="${k}">${t}</label><output id="o-${k}" for="${k}"></output><input type="range" id="${k}" min="${BORNES[k][0]}" max="${BORNES[k][1]}" step="${pas}"></div>`;
const nombre = ([k, t, pour]) => `<label for="${k}"${pour === 1 ? ' data-si="haut"' : pour === 0 ? ' data-si="ceinture"' : pour === 2 ? ' data-si="jambes"' : ''}>${t}<input type="number" inputmode="decimal" id="${k}" min="${BORNES[k][0]}" max="${BORNES[k][1]}" step="any"></label>`;
$('genres').innerHTML = boutons(Object.fromEntries(Object.entries(GENRES).map(([k, g]) => [k, g.nom])), 'genre');
$('jambes').innerHTML = boutons(Object.fromEntries(Object.keys(JAMBES.pantalon).map((k) => [k, k])), 'jambe');
for (const e of document.querySelectorAll('[data-choix]')) e.innerHTML = Object.entries(CHOIX[e.dataset.choix]).map(([v, t]) => `<button type="button" data-cle="${e.dataset.choix}" data-valeur="${v}">${t}</button>`).join('');
$('g-manche').innerHTML = MANCHE.map(curseur).join('');
$('formes').innerHTML = boutons(Object.fromEntries(Object.keys(FORMES).map((f) => [f, f])), 'forme');
$('styles').innerHTML = boutons(Object.fromEntries(Object.entries(STYLES).map(([k, s]) => [k, s[0]])), 'style');
$('g-forme').innerHTML = CURSEURS.map(curseur).join('');
$('g-encolure').innerHTML = HAUT.map(curseur).join('');
$('g-mesures').innerHTML = MESURES.map(nombre).join('');
$('g-buste').innerHTML = BUSTE.map(nombre).join('');
$('g-marges').innerHTML = MARGES.map(nombre).join('');
const etoffes = (o, nom) => Object.entries(o).map(([k, t]) => `<button type="button" data-${nom}="${k}"><i></i>${t}</button>`).join('');
$('matieres').innerHTML = etoffes(Object.fromEntries(Object.entries(TISSUS).map(([k, v]) => [k, v.nom])), 'tissu');
$('motifs').innerHTML = etoffes(MOTIFS, 'motif');
$('echelles').innerHTML = Object.keys(ECHELLES).sort((a, b) => a - b).map((k) => boutons({ [k]: ECHELLES[k] }, 'echelle')).join('');
$('palette').innerHTML = Object.entries(COULEURS).map(([n, c]) => `<button type="button" data-teinte="${c}" style="background:${c}" title="${n}" aria-label="${n}"></button>`).join('');
$('pdf').innerHTML = Object.entries(FORMATS).map(([k, f]) => `<button type="button" data-pdf="${k}">${f.nom}</button>`).join('');

/** Échantillons dessinés dans les couleurs en cours, avec un léger retard pour rester fluide. */
let echAttente, echVu = '';
function echantillons() {
  clearTimeout(echAttente);
  echAttente = setTimeout(() => {
    const o = { tissu: etat.tissu, motif: etat.motif, couleur: etat.couleur, couleur2: etat.couleur2, echelle: +etat.echelle }, cle = JSON.stringify(o) + photo?.moyenne + photo?.cm + photo?.imprime +  $('r-tissu').hidden;
    if (cle === echVu) return;
    echVu = cle;
    $('pastille').style.backgroundImage = `url(${echantillon(o, 40, 6)})`;
    if ($('r-tissu').hidden) return;
    for (const b of $('matieres').children) b.firstChild.style.backgroundImage = `url(${echantillon({ ...o, motif: 'uni', tissu: b.dataset.tissu }, 160, 4)})`;
    for (const b of $('motifs').children) b.firstChild.style.backgroundImage = `url(${echantillon({ ...o, motif: b.dataset.motif, echelle: 1 }, 160, b.dataset.motif === 'uni' ? 4 : b.dataset.motif === 'photo' ? Math.min(12, photo?.cm ?? 4) : 9)})`;
    for (const b of $('motifs').children) b.classList.toggle('vide', b.dataset.motif === 'photo' && !photo);
  }, 60);
}

let genreVu;
function selonGenre() {
  if (genreVu === etat.genre) return;
  genreVu = etat.genre;
  const g = GENRES[etat.genre];
  $('vetements').innerHTML = boutons(Object.fromEntries(g.vetements.map((k) => [k, VETEMENTS[k]])), 'vetement');
  $('standard').innerHTML = '<option value="">Mes mesures</option>' + g.tailles.map((t) => `<option value="${t}">${t}</option>`).join('');
}

const presser = (sel, test) => { for (const b of document.querySelectorAll(sel)) b.setAttribute('aria-pressed', test(b)); };

function afficher() {
  selonGenre();
  for (const k of Object.keys(DEFAUT)) if (document.activeElement !== $(k) || $(k).type === 'range') $(k).value = +etat[k].toFixed(2);
  if (![...$('laize').options].some((o) => o.value === etat.laize)) $('laize').add(new Option(`${etat.laize} cm`, etat.laize));
  $('laize').value = etat.laize;
  const possibles = partiesPossibles(patron), choisies = contrastes();
  if (!CIBLES[cible][1]()) cible = 'couleur';
  $('cibles').innerHTML = Object.entries(CIBLES).filter(([, c]) => c[1]()).map(([k, c]) => `<button type="button" data-cible="${k}" aria-pressed="${k === cible}"><i style="background:${etat[k]}"></i>${c[0]}</button>`).join('');
  $('cibles').hidden = $('cibles').children.length < 2;
  const htmlParties = possibles.map((k) => `<button type="button" data-partie="${k}">${PARTIES[k][0]}</button>`).join('');
  if ($('parties').dataset.vu !== htmlParties) { $('parties').innerHTML = htmlParties; $('parties').dataset.vu = htmlParties; }
  presser('[data-partie]', (b) => choisies.includes(b.dataset.partie));
  presser('[data-teinte]', (b) => b.dataset.teinte === etat[cible].toLowerCase());
  presser('[data-tissu]', (b) => b.dataset.tissu === etat.tissu);
  presser('[data-motif]', (b) => b.dataset.motif === etat.motif);
  presser('[data-echelle]', (b) => b.dataset.echelle === etat.echelle);
  presser('[data-genre]', (b) => b.dataset.genre === etat.genre);
  presser('[data-jambe]', (b) => JAMBES[etat.vetement]?.[b.dataset.jambe] === etat.largeurBas);
  $('photo-tissu').hidden = etat.motif !== 'photo';
  presser('[data-sorte]', (b) => !!photo && photo.imprime === (b.dataset.sorte === 'imprime'));
  $('a-sorte').textContent = photo?.imprime ? 'Le motif est gardé et son raccord retrouvé. Il faut un tissu bien à plat.' : 'Les plis, les ombres et le fond de la photo sont effacés.';
  if (photo && document.activeElement !== $('photo-cm')) $('photo-cm').value = photo.cm;
  $('libre').value = etat[cible];
  $('n-couleur').textContent = Object.keys(COULEURS).find((n) => COULEURS[n] === etat[cible].toLowerCase())?.replace(/^/, '(').replace(/$/, ')') ?? '';
  $('a-maille').hidden = etat.vetement !== 'tshirt' || TISSUS[etat.tissu].etire > 0;
  echantillons();
  $('sens').checked = etat.sens; $('doublure').checked = etat.doublure;
  $('evasement').max = sansTaille(etat.vetement) ? 24 : BORNES.evasement[1]; $('evasement').value = etat.evasement;
  for (const [k, , u] of [...CURSEURS, ...HAUT, ...MANCHE]) $('o-' + k).textContent = ['fente', 'volant'].includes(k) && !etat[k] ? 'sans' : u === '×' ? `× ${fmt(etat[k])}` : `${fmt(etat[k])}${u === '°' ? '°' : ' ' + u}`;
  const droit = sansTaille(etat.vetement);
  presser('[data-forme]', (b) => Object.entries(FORMES[b.dataset.forme]).every(([k, v]) => (k === 'fente' && (!POSSIBLE.fente(etat) || b.dataset.forme !== 'Droite')) || etat[k] === (k === 'evasement' && droit ? Math.min(v, 24) : v)));
  for (const b of document.querySelectorAll('[data-forme]')) b.hidden = droit && ['Demi-cercle', 'Froncée'].includes(b.dataset.forme);
  if (manteau(etat)) presser('[data-style]', (b) => Object.entries(STYLES[b.dataset.style][1]).every(([k, v]) => etat[k] === v) && etat.longueur === STYLES[b.dataset.style][2]);
  presser('[data-vetement]', (b) => b.dataset.vetement === etat.vetement);
  presser('[data-cle]', (b) => b.dataset.valeur === etat[b.dataset.cle]);
  for (const b of document.querySelectorAll('[data-cle]')) b.hidden = !permis(etat, b.dataset.cle, b.dataset.valeur);
  for (const e of document.querySelectorAll('[data-si]')) e.hidden = !SI[e.dataset.si](etat);
  $('standard').value = GENRES[etat.genre].tailles.find((t) => Object.entries(mesuresStandard(t, etat.genre)).every(([k, v]) => Math.abs(etat[k] - v) < 0.01)) ?? '';
  montrerRetouches();
  $('c-bas').textContent = `${fmt(patron.chiffres.tourBas, 0)} cm`;
  $('t-bas').textContent = jambes(etat.vetement) ? 'Bas de jambe' : 'Tour du bas';
  $('c-metrage').textContent = plan ? `${fmt(plan.metrage / 100, 2)}${plan2 ? ` + ${fmt(plan2.metrage / 100, 2)}` : ''} m` : 'Trop étroit';
  const p = patron.chiffres.tourPoitrine;
  $('t-taille').textContent = p ? 'Poitrine cousue' : 'Ceinture';
  $('c-taille').textContent = `${fmt(p ?? patron.chiffres.ceinture)} cm`;
}

/** Défauts possibles sur ce vêtement ; un défaut coché montre son réglage. */
function montrerRetouches() {
  const agit = actives(etat), n = Object.keys(agit).length, ailleurs = Object.keys(etat.retouches).length - n;
  const html = Object.entries(ZONES).map(([z, titre]) => {
    const l = Object.entries(RETOUCHES).filter(([, r]) => r.zone === z && r.si(etat));
    return l.length ? `<h3>${titre}</h3>` + l.map(([k, r]) => `<div class="defaut"><button type="button" data-defaut="${k}" aria-pressed="${k in agit}">${croquis(k)}<span>${r.nom}<small>${r.cause}</small></span></button>${k in agit ? `<div class="reglage">
      <div class="curseur"><label for="x-${k}">Retouche</label><output id="o-x-${k}" for="x-${k}"></output><input type="range" id="x-${k}" data-retouche="${k}" min="0.5" max="${r.cm[1]}" step="0.5"></div>
      <p class="aide"><strong>À mesurer.</strong> ${r.mesure}</p><p class="aide"><strong>Sur le patron.</strong> ${r.fait}</p></div>` : ''}</div>`).join('') : '';
  }).join('');
  if ($('defauts').dataset.vu !== html) { $('defauts').innerHTML = html; $('defauts').dataset.vu = html; }
  for (const k in agit) { $('x-' + k).value = agit[k]; $('o-x-' + k).textContent = `${fmt(agit[k])} cm`; }
  $('n-retouches').hidden = !n; $('n-retouches').textContent = n;
  $('volet-retouches').setAttribute('aria-label', n ? `Retouches, ${n} en cours` : 'Retouches');
  $('a-ailleurs').hidden = !ailleurs;
  $('a-ailleurs').textContent = ailleurs > 1 ? `${ailleurs} autres retouches sont gardées pour les vêtements qu'elles concernent.` : 'Une autre retouche est gardée pour les vêtements qu\'elle concerne.';
  $('sans-retouches').hidden = !n && !ailleurs;
  $('a-avant').hidden = !n;
}

/** Nom d'une pièce, tourné ou réduit pour rester dedans. */
function etiquette(titre, x, y, l, h) {
  const c = titre.length * 0.55, debout = h > l && c * 3.2 > l - 1, s = Math.min(3.2, ((debout ? h : l) - 1) / c, (debout ? l : h) * 0.42);
  return `<text ${debout ? `transform="translate(${(x + s * 0.35).toFixed(1)} ${y.toFixed(1)}) rotate(-90)"` : `x="${x.toFixed(1)}" y="${(y + s * 0.35).toFixed(1)}"`} font-size="${s.toFixed(2)}" text-anchor="middle">${esc(titre)}</text>`;
}

const dessins = {
  '3d': () => { vue?.taille(); reveil = true; },
  patron: () => { $('planche').innerHTML = svgPatron(patron, 95); },
  coupe() {
    if (!plan) { $('plan').innerHTML = `<p>Une pièce est plus large que ce tissu de ${etat.laize} cm. Choisissez un tissu plus large ou réduisez l'ampleur.</p>`; return; }
    const dl = patron.doublures.length ? planDeCoupe({ pieces: patron.doublures }, 140) : null, fin = dl ? `<h2>Doublure, en 140 cm</h2>${this.unPlan(dl, Math.min(1, dl.metrage / plan.metrage))}` : '';
    $('plan').innerHTML = (plan2 ? `<h2>Tissu principal</h2>${this.unPlan(plan)}<h2>Tissu contrasté</h2>${this.unPlan(plan2, Math.min(1, Math.max(0.45, plan2.metrage / plan.metrage)))}` : this.unPlan(plan)) + fin;
  },
  unPlan(plan, part = 1) {
    const L = plan.metrage, l = plan.largeur, d = 1.5, n = (v) => v.toFixed(1);
    // Tissu couché : la longueur va de gauche à droite.
    const formes = plan.poses.map((q) => {
      const pts = q.pts.map(([x, y]) => [y + d, x + (plan.plie ? 0.4 : 1)]), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      return `<path d="M${pts.map((p) => `${n(p[0])} ${n(p[1])}`).join('L')}Z"/>${etiquette(q.titre, cx, cy, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))}`;
    }).join('');
    return `<p><strong>${fmt(L / 100, 2)} m en ${plan.laize} cm.</strong> ${plan.plie ? 'Tissu plié en deux dans la longueur, endroit contre endroit : le bord en tirets est la pliure.' : 'Tissu à plat sur une seule épaisseur.'} ${etat.sens ? 'Toutes les pièces sont dans le même sens.' : 'Certaines pièces peuvent être tête-bêche : cochez « un seul sens » pour un imprimé orienté ou du velours.'}</p>
      <svg viewBox="-1 -5 ${n(L + 2)} ${n(l + 11)}" style="width:${n(part * 100)}%" role="img" aria-label="Plan de coupe"><rect width="${n(L)}" height="${n(l)}"/>${formes}${plan.plie ? `<line class="pliure" x1="0" x2="${n(L)}" y1="0" y2="0"/><text x="0" y="-1.6" font-size="3">pliure</text>` : ''}
      ${Array.from({ length: Math.floor(L / 10) + 1 }, (_, i) => `<line x1="${i * 10}" x2="${i * 10}" y1="${n(l)}" y2="${n(l + (i % 5 ? 1 : 2))}"/>${i % 5 ? '' : `<text x="${i * 10 + 0.6}" y="${n(l + 4.6)}" font-size="2.8">${i * 10} cm</text>`}`).join('')}</svg>`;
  },
  montage() {
    $('montage').innerHTML = `<h2>Fournitures</h2><ul>${fournitures(patron, plan, etat.tissu, plan2).map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <h2>Ordre de montage</h2><ol>${etapes(patron, etat.tissu).map(([t, d]) => `<li><strong>${esc(t)}</strong>${esc(d)}</li>`).join('')}</ol>`;
  },
};

function habiller() { vue?.habiller({ ...Object.fromEntries(Object.keys(ETOFFE).map((k) => [k, etat[k]])), tissu: etat.tissu, matiere: TISSUS[etat.tissu], motif: etat.motif, echelle: +etat.echelle, contraste: contrastes(), reflet: photo?.reflet }); reveil = true; }

/** Ce qui change la façon d'assembler : là, le vêtement se recoud depuis le début. */
const montageDe = (p) => [p.vetement, p.genre, ...Object.keys(CHOIX).filter((k) => k !== 'formeEncolure' && k !== 'poches').map((k) => p[k])].join();
let socle = null; // maille simple du vêtement en place, et son montage

function coudre3d() {
  sim = creerSimulation(maille, corps, TISSUS[etat.tissu]);
  effort = 0;
  vue.poser(corps, maille, patron, ajuste);
  vue.tension(tension);
}

function recoudre() {
  attente = null;
  if (!vue) return;
  corps = creerCorps(patron.params);
  const montage = montageDe(patron.params), neuve = mailler(patron, corps, patron.chiffres.tourBas > 260 ? 3 : 2.6);
  const place = neuve.positions.slice();
  if (socle?.montage === montage) reprendre(neuve, socle.maille, sim.x);
  socle = { montage, maille: { ...neuve, positions: place } };
  maille = neuve;
  coudre3d();
  if (ajuste) placer();
  reveil = true;
  $('etat').textContent = 'Le tissu se met en place…';
}

function changer(maj, coudre = true) {
  etat = valider({ ...etat, ...maj });
  patron = tracer(etat);
  planifier();
  afficher(); garder();
  if (onglet !== '3d') dessins[onglet]();
  if (coudre) { clearTimeout(attente); attente = setTimeout(recoudre, 180); }
  if (ajuste) chiffrer();
}

const recolorer = (maj) => { changer(maj, false); habiller(); };
/** Réglages de départ d'un vêtement, avec sa matière conseillée. */
const demarrer = (vetement, genre) => ({ ...depart(vetement, genre, etat.hautHanches), ...(etat.auto ? { tissu: TISSU_CONSEILLE[vetement] ?? 'popeline' } : {}) });
const CLES_TENUE = [...Object.keys(depart('robe', 'femme')), 'largeurBas', 'fronces', 'ampleurVolant'];
/** Passe d'une personne à l'autre : chaque genre garde ses dernières mesures et son dernier vêtement. */
function mesurer(m) {
  const genre = m.genre === 'homme' ? 'homme' : 'femme', garde = lire(CLE_MESURES);
  if (genre === etat.genre) { changer({ ...m, genre }); return; }
  cliente = null;
  garde[etat.genre] = Object.fromEntries([...CLES_MESURES, ...CLES_TENUE].map((k) => [k, etat[k]]));
  try { localStorage.setItem(CLE_MESURES, JSON.stringify(garde)); } catch { /* stockage indisponible */ }
  const avant = garde[genre], v = avant?.vetement ?? (GENRES[genre].vetements.includes(etat.vetement) ? etat.vetement : GENRES[genre].vetements[0]);
  changer({ ...mesuresStandard(GENRES[genre].milieu, genre), ...demarrer(v, genre), retouches: {}, ...avant, ...m, genre }); habiller();
}
/** Personne du carnet en cours d'essayage : on peut la mettre à jour sans confirmer. */
let cliente = null;
function prendre(i) {
  mesurer({ retouches: {}, ...i.mesures });
  cliente = i.id; $('nom-personne').value = i.nom;
  $('msg-personne').textContent = 'Elles reviendront dans tous ses vêtements, là où elles s\'appliquent.';
}
function montrerVolet(v) {
  for (const b of document.querySelectorAll('[data-volet]')) { const s = b.dataset.volet === v; b.setAttribute('aria-selected', s); b.tabIndex = s ? 0 : -1; $('r-' + b.dataset.volet).hidden = !s; }
  echantillons();
  // Le nouveau volet s'ouvre par le haut, juste sous les onglets.
  const f = $('reglages'), barre = f.querySelector('.volets');
  if (f.scrollHeight > f.clientHeight + 1) f.scrollTop = Math.min(f.scrollTop, $('chiffres').offsetHeight);
  else if (scrollY) { const y = $('chiffres').getBoundingClientRect().bottom + scrollY - parseFloat(getComputedStyle(barre).top); if (scrollY > y) scrollTo(0, y); }
}
document.querySelector('.volets').addEventListener('keydown', (e) => {
  const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key], t = [...document.querySelectorAll('[data-volet]')], i = t.indexOf(e.target.closest('[data-volet]'));
  if (s && i >= 0) { const b = t[(i + s + t.length) % t.length]; montrerVolet(b.dataset.volet); b.focus(); }
});

// Réglages.
const form = $('reglages');
form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('input', (e) => {
  const c = e.target, k = c.id;
  if (k === 'nom-projet' || k === 'nom-personne' || k === 'photo-fichier') return;
  if (k === 'photo-cm') { const v = parseFloat(c.value); if (v >= 2 && v <= 200) { direPhoto(mesurerPhoto(v)); recolorer({}); } return; }
  if (c.dataset.retouche) { changer({ retouches: { ...etat.retouches, [c.dataset.retouche]: +c.value } }); return; }
  if (k === 'standard') { if (c.value) changer(mesuresStandard(+c.value, etat.genre)); return; }
  if (k === 'libre') { recolorer(teindre(c.value)); return; }
  if (k === 'personne') { const p = depot.lire(c.value); if (p) prendre(p); return; }
  if (c.type === 'number') { // on attend une valeur complète et plausible
    const v = parseFloat(c.value);
    if (!(v >= BORNES[k][0] && v <= BORNES[k][1])) return;
    changer({ [k]: v }, !MARGES.some((m) => m[0] === k));
  } else if (k in DEFAUT) changer({ [k]: +c.value });
  else { changer({ [k]: c.type === 'checkbox' ? c.checked : c.value }, false); habiller(); }
});
form.addEventListener('change', (e) => { if (e.target.id === 'photo-cm') e.target.value = photo?.cm ?? ''; else if (e.target.type === 'number') { changer({ [e.target.id]: e.target.value }); e.target.value = +etat[e.target.id].toFixed(2); } });
form.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const { forme, vetement, cle, valeur, genre, jambe, style, volet, tissu, motif, echelle, teinte, partie } = b.dataset;
  if (volet) montrerVolet(volet);
  if (b.dataset.defaut) {
    const k = b.dataset.defaut, r = { ...etat.retouches };
    if (k in r) delete r[k]; else { for (const c of RETOUCHES[k].contre ?? []) delete r[c]; r[k] = RETOUCHES[k].cm[0]; }
    changer({ retouches: r });
    document.querySelector(`[data-defaut="${k}"]`).focus({ preventScroll: true });
  }
  if (b.id === 'sans-retouches' && confirmer(b)) { changer({ retouches: {} }); $('volet-retouches').focus({ preventScroll: true }); }
  if (genre) mesurer({ genre });
  if (jambe) changer({ largeurBas: JAMBES[etat.vetement][jambe] });
  if (tissu) { changer({ tissu, auto: false, ...(TISSUS[tissu].sens ? { sens: true } : {}) }); habiller(); }
  if (motif === 'photo' && !photo || b.id === 'photo-changer') $('photo-fichier').click();
  else if (motif === 'photo') recolorer({ motif, couleur: photo.moyenne });
  else if (motif) { if (motif !== 'uni' && etat.motif === 'uni') cible = 'couleur2'; recolorer({ motif }); }
  if (echelle) recolorer({ echelle });
  if (b.dataset.sorte && photo) { const oui = b.dataset.sorte === 'imprime'; if (oui !== photo.imprime) { direPhoto(changerSorte(oui)); recolorer({ couleur: photo.moyenne }); } }
  if (b.id === 'photo-retirer' && confirmer(b)) { oublierPhoto(); direPhoto(true); recolorer({ motif: 'uni' }); document.querySelector('[data-motif="photo"]').focus({ preventScroll: true }); }
  if (teinte) recolorer(teindre(teinte));
  if (b.dataset.cible) { cible = b.dataset.cible; afficher(); document.querySelector(`[data-cible="${cible}"]`)?.focus(); }
  if (partie) { const oui = !contrastes().includes(partie); if (oui) cible = 'couleurContraste'; recolorer({ contraste: oui ? [...etat.contraste, partie] : etat.contraste.filter((k) => k !== partie) }); }
  if (forme) changer(FORMES[forme]);
  if (style) changer(enStyle(style));
  if (cle === 'formeEncolure') changer({ formeEncolure: valeur, decolleteDevant: { rond: 2, v: 7, carre: 4, bateau: 0, coeur: 6 }[valeur] });
  else if (cle === 'col' && !colLibre(etat) && ['sans', 'claudine'].includes(valeur)) changer({ col: valeur, decolleteDevant: 2, echancrure: 1 });
  else if (cle) { changer({ [cle]: valeur }); if (cle === 'ouverture') habiller(); }
  if (vetement && vetement !== etat.vetement && !(FAMILLE.includes(vetement) && FAMILLE.includes(etat.vetement))) { changer(demarrer(vetement, etat.genre)); habiller(); }
  else if (vetement && vetement !== etat.vetement) changer({
    vetement, longueur: court(vetement) ? etat.hautHanches + (vetement === 'top' ? 4 : 1) : court(etat.vetement) ? 60 : etat.longueur,
    // Un vêtement sans couture de taille se porte plus souple.
    ...(sansTaille(vetement) !== sansTaille(etat.vetement) ? { aisancePoitrine: sansTaille(vetement) ? 8 : 4, evasement: 12 } : {}),
  });
});
/** Un style de manteau règle d'un coup la coupe, le col et les poches ; la fente ne change que si le style le demande. */
const enStyle = (k) => { const [, o, longueur] = STYLES[k]; return { formeEncolure: 'rond', decolleteDevant: 2, decolleteDos: 0, echancrure: 1, ...o, longueur }; };
/** Choisir une couleur pour le tissu lui-même quitte la photo. */
const teindre = (c) => ({ [cible]: c, ...(cible === 'couleur' && etat.motif === 'photo' ? { motif: 'uni' } : {}) });
const direPhoto = (gardee, texte = 'La photo est trop lourde pour être gardée : il faudra la reprendre à la prochaine visite.') => { $('msg-photo').hidden = gardee; $('msg-photo').textContent = gardee ? '' : texte; };
$('photo-fichier').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  direPhoto(false, 'Préparation du tissu…');
  await new Promise((r) => setTimeout(r, 30)); // laisse le message s'afficher
  try { direPhoto(await prendrePhoto(f, photo?.cm)); recolorer({ motif: 'photo', couleur: photo.moyenne }); }
  catch { direPhoto(false, 'Cette image ne peut pas être lue. Essayez une photo JPEG ou PNG.'); }
});
$('reinit').addEventListener('click', () => {
  const g = etat.genre, v = GENRES[g].vetements[0];
  changer({ ...DEPART, genre: g, ...mesuresStandard(GENRES[g].milieu, g), ...(g === 'homme' ? { ...depart(v, g), tissu: TISSU_CONSEILLE[v] } : {}) }); habiller();
});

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
// Ajuster sur le mannequin : des poignées à tirer, sur le vêtement ou sur le corps.
const repos = () => (ajuste ? 'Tirez une poignée' : 'Glissez pour tourner');
const PAS = Object.fromEntries([...CURSEURS, ...MANCHE, ...HAUT].map(([k, , , pas]) => [k, pas]));
const limites = ({ cle, min = -Infinity }) => ({ min: Math.max(min, +$(cle).min), max: +$(cle).max, pas: PAS[cle] ?? 0.5 });
const vaut = (h) => Math.max(etat[h.cle], h.min ?? -Infinity);
const dire = (h, v) => `${fmt(v)}${h.unite === '°' ? '' : ' '}${h.unite}`;
const plus = (a, b, k) => a.map((v, i) => v + b[i] * k);
const lieuDe = (h) => (Array.isArray(h.point) ? h.point : [0, 1, 2].map((c) => sim.x[3 * h.point + c]));

function ajuster(oui) {
  ajuste = oui; tenue = null;
  $('ajuster').setAttribute('aria-pressed', oui);
  $('poignees').hidden = $('modes').hidden = !oui;
  $('vue-3d').classList.toggle('ajuste', oui);
  if (oui && $('pieces').getAttribute('aria-pressed') === 'true') { $('pieces').setAttribute('aria-pressed', false); vue.eclater(false); }
  vue.voiler(oui && mode === 'corps');
  if (oui) placer();
  if (sim && fini()) $('etat').textContent = repos();
  reveil = true;
}

/** Pose les poignées de ce vêtement ; celles qui existent déjà restent en place, pour ne pas lâcher la main ni le clavier. */
function placer() {
  const liste = mode === 'corps' ? poigneesCorps(patron.params, corps) : poigneesVetement(patron, socle.maille, corps), zone = $('poignees');
  const avant = new Map(poignees.map((h) => [h.id, h.el]));
  poignees = liste.map((h) => {
    let el = avant.get(h.id);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button'; el.className = 'poignee'; el.dataset.poignee = h.id;
      el.setAttribute('role', 'slider');
      el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M8.5 8.5 5 12l3.5 3.5M15.5 8.5 19 12l-3.5 3.5"/></svg><span>${h.nom}<b></b></span>`;
      zone.append(el);
    }
    avant.delete(h.id);
    return { ...h, el };
  });
  for (const el of avant.values()) el.remove();
  if (tenue) tenue.h = poignees.find((h) => h.id === tenue.h.id) ?? tenue.h;
  attendue = null;
  chiffrer();
}

function chiffrer() {
  for (const h of poignees) {
    const { min, max } = limites(h), v = vaut(h), el = h.el;
    el.querySelector('b').textContent = dire(h, v); h.mot = 0;
    for (const [k, t] of [['label', h.nom], ['valuemin', min], ['valuemax', max], ['valuenow', v], ['valuetext', dire(h, v)]]) el.setAttribute('aria-' + k, t);
  }
  $('annuler').disabled = !pile.some((o) => o.pour === etat.genre + etat.vetement);
}

/** À chaque image, les poignées suivent le tissu et se cachent quand on ne peut pas les tirer d'ici. */
function suivre() {
  const oeil = vue.regard(), large = $('toile').clientWidth;
  for (const h of poignees) {
    const prise = tenue?.h.id === h.id ? tenue : attendue?.id === h.id ? attendue : null, origine = prise?.origine ?? lieuDe(h);
    const p = prise ? plus(origine, h.axe, h.gain * (vaut(h) - prise.valeur)) : origine, [x, y] = vue.projeter(p), [u, v] = vue.projeter(plus(p, h.axe, 5));
    const net = Math.hypot(u - x, v - y) / 5 / vue.echelle(p), face = !h.face || h.face[2] * oeil[2] > (h.face[2] > 0 ? -0.1 : 0.1);
    h.el.hidden = !prise && (net < 0.4 || !face);
    h.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    h.el.firstChild.style.transform = `rotate(${Math.atan2(v - y, u - x).toFixed(2)}rad)`;
    // L'étiquette s'écrit vers l'extérieur du vêtement, sauf si elle sort de l'écran.
    const mot = (h.mot ||= h.el.querySelector('span').offsetWidth) + 42, gauche = x <= large / 2 + 6;
    h.el.classList.toggle('gauche', gauche ? x > mot || x > large - x : x + mot > large && x > large - x);
    if (tenue?.h.id === h.id) {
      const [a, b] = vue.projeter(origine);
      $('fil').style.cssText = `width:${Math.hypot(x - a, y - b).toFixed(1)}px;transform:translate(${a.toFixed(1)}px,${b.toFixed(1)}px) rotate(${Math.atan2(y - b, x - a).toFixed(3)}rad)`;
    }
  }
  $('fil').hidden = !tenue;
}

/** Retient la valeur d'avant ; une suite de petits coups de clavier compte pour un seul geste. */
function retenir(cle, valeur, clavier) {
  const d = pile.at(-1), t = performance.now(), pour = etat.genre + etat.vetement;
  if (clavier && d?.clavier && d.cle === cle && d.pour === pour && t - d.t < 1500) { d.t = t; return; }
  pile.push({ cle, valeur, pour, clavier, t });
  if (pile.length > 60) pile.shift();
}

$('poignees').addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.poignee'), h = poignees.find((q) => q.el === el);
  if (!h || tenue || e.button) return;
  e.preventDefault();
  el.setPointerCapture(e.pointerId); el.focus({ preventScroll: true });
  for (const q of poignees) q.el.classList.toggle('montree', q === h);
  el.classList.add('tenue');
  const origine = [...lieuDe(h)], [x, y] = vue.projeter(origine), [u, v] = vue.projeter(plus(origine, h.axe, 5));
  tenue = { h, doigt: e.pointerId, origine, valeur: vaut(h), brut: etat[h.cle], x: e.clientX, y: e.clientY, sens: [(u - x) / 5, (v - y) / 5] };
});
$('poignees').addEventListener('pointermove', (e) => {
  if (e.pointerId !== tenue?.doigt) return;
  const { h, sens: [u, v] } = tenue, d = ((e.clientX - tenue.x) * u + (e.clientY - tenue.y) * v) / (u * u + v * v), n = tirer(h, tenue.valeur, d, limites(h));
  if (Math.abs(n - vaut(h)) > 1e-6) changer({ [h.cle]: n });
});
for (const nom of ['pointerup', 'pointercancel', 'lostpointercapture']) $('poignees').addEventListener(nom, (e) => {
  if (e.pointerId !== tenue?.doigt) return;
  const { h, origine, valeur, brut } = tenue;
  h.el.classList.remove('tenue');
  if (nom === 'pointercancel') changer({ [h.cle]: brut });
  else if (etat[h.cle] !== brut) { retenir(h.cle, brut); attendue = attente ? { id: h.id, origine, valeur } : null; }
  tenue = null;
  chiffrer();
});
$('poignees').addEventListener('keydown', (e) => {
  const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key], h = poignees.find((q) => q.el === e.target);
  if (!s || !h || tenue) return;
  e.preventDefault();
  const l = limites(h), v = vaut(h), n = tirer(h, v, s * l.pas * h.gain, l);
  if (n !== v) { retenir(h.cle, etat[h.cle], true); changer({ [h.cle]: n }); }
});
$('modes').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b?.dataset.mode) { mode = b.dataset.mode; presser('[data-mode]', (q) => q === b); ajuster(true); }
  if (b?.id === 'annuler') {
    const i = pile.findLastIndex((o) => o.pour === etat.genre + etat.vetement);
    if (i >= 0) { const [o] = pile.splice(i, 1); changer({ [o.cle]: o.valeur }); }
  }
});

const calme = matchMedia('(prefers-reduced-motion: reduce)');
document.querySelector('.outils').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !vue) return;
  if (b.dataset.angle) vue.cadrer(+b.dataset.angle);
  else {
    const v = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', v);
    if (b.id === 'pieces') { vue.eclater(v); if (v) ajuster(false); }
    else if (b.id === 'ajuster') ajuster(v);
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
const mesures = () => Object.fromEntries(CLES_MESURES.map((k) => [k, etat[k]]));
const depot = creerDepot();
carnet = monterCarnet(depot, {
  mesures,
  fournitures: () => fournitures(patron, plan, etat.tissu, plan2),
  besoin: (laize) => plansDeCoupe(patron, laize, etat.sens, contrastes()).principal?.metrage ?? null,
  prendre(i) { prendre(i); location.hash = 'modele'; },
  ouvrir(r, nom) {
    changer({ ...(nom ? DEPART : {}), ...r, auto: false }); habiller();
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
$('garder-personne').addEventListener('click', (e) => {
  const nom = $('nom-personne').value.trim(), msg = $('msg-personne');
  if (!nom) { msg.textContent = 'Donnez un prénom.'; $('nom-personne').focus(); return; }
  const meme = depot.liste('personne').filter((i) => i.nom === nom), deja = meme.find((i) => i.id === cliente) ?? meme[0];
  // Cette fiche n'est pas celle qu'on essaie : on demande avant de remplacer ses mesures.
  if (deja && deja.id !== cliente && !confirmer(e.currentTarget)) { msg.textContent = `« ${nom} » est déjà dans le carnet : confirmer remplace ses mesures.`; return; }
  cliente = depot.mettre({ ...(deja ? { id: deja.id } : { type: 'personne', nom }), mesures: mesures() }).id;
  msg.textContent = deja ? `La fiche de « ${nom} » est à jour.` : `« ${nom} » est dans le carnet.`;
});
const listerPersonnes = () => {
  const p = depot.liste('personne');
  $('l-personne').hidden = !p.length;
  $('personne').innerHTML = '<option value="">Choisir</option>' + p.map((i) => `<option value="${esc(i.id)}">${esc(i.nom)}</option>`).join('');
};
depot.abonner(listerPersonnes);
listerPersonnes();

// Boucle d'affichage : le tissu tombe d'abord en gros, puis chaque triangle est coupé en quatre pour les petits plis.
const fini = () => (maille.finesse > 1 ? sim.images >= 150 || (sim.images > 40 && sim.vitesse < 0.35) : sim.images >= 300 || (sim.images > 80 && sim.vitesse < 0.5));
const TROP_LENT = 25; // ms par image de calcul : au-delà, l'appareil garde la maille simple
function image(heure = 0) {
  requestAnimationFrame(image);
  const tranche = Math.min(40, Math.max(9, (heure - avant) * 0.5)); // part du calcul dans chaque image
  avant = heure;
  if (page !== 'modele' || onglet !== '3d' || !sim) return;
  let bouge = false;
  if (!fini()) {
    const t = performance.now(), n = sim.images;
    do sim.pas(); while (performance.now() - t < tranche && !(sim.images > n && fini()));
    effort += performance.now() - t;
    bouge = sim.images > n;
    if (fini()) {
      if (maille.finesse === 1 && effort / sim.images < TROP_LENT) { maille = raffiner(maille, sim.x); coudre3d(); $('etat').textContent = 'Les plis se précisent…'; }
      else $('etat').textContent = repos();
    }
  }
  if (vue.animer(calme.matches)) bouge = true;
  if (bouge || reveil) { vue.actualiser(sim.x, tension ? sim.tension() : null); reveil = false; }
  vue.rendre();
  if (ajuste) suivre();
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
