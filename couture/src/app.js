import { BORNES, DEFAUT, TAILLES, fmt, metrage, nettoyer, tracerJupe } from './jupe.js';
import { creerCorps } from './corps.js';
import { mailler } from './maillage.js';
import { TISSUS, creerSimulation } from './simulation.js';
import { FORMATS, pdfPatron, svgPatron } from './impression.js';
import { MOTIFS, creerVue } from './vue3d.js';

const $ = (id) => document.getElementById(id);
const CLE = 'atelier-jupe';
const FORMES = { Droite: { evasement: 0, fente: 20 }, Trapèze: { evasement: 12, fente: 0 }, Évasée: { evasement: 34, fente: 0 } };
const DEPART = { ...DEFAUT, tissu: 'popeline', motif: 'uni', couleur: '#1f5f8b', laize: '140' };
const CURSEURS = [['evasement', 'Évasement', '°', 1], ['longueur', 'Longueur', 'cm', 1], ['aisanceHanches', 'Aisance aux hanches', 'cm', 0.5], ['fente', 'Fente au dos', 'cm', 1]];
const MESURES = [['taille', 'Tour de taille'], ['hanches', 'Tour de hanches'], ['hautHanches', 'Hauteur taille-hanches'], ['aisanceTaille', 'Aisance à la taille'], ['ceinture', 'Hauteur de ceinture']];
const MARGES = [['marge', 'Coutures'], ['margeDos', 'Milieu dos'], ['ourlet', 'Ourlet']];

const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* stockage indisponible */ } };
function valider(e) {
  const r = { ...DEPART, ...nettoyer({ ...DEPART, ...e }) };
  if (e.tissu in TISSUS) r.tissu = e.tissu;
  if (e.motif in MOTIFS) r.motif = e.motif;
  if (/^#[0-9a-f]{6}$/i.test(e.couleur)) r.couleur = e.couleur;
  if (['110', '140', '150'].includes(e.laize)) r.laize = e.laize;
  return r;
}
let etat = valider(lire()), patron, corps, maille, sim, vue, attente;
let tension = false, onglet = '3d', reveil = true;

// Construction des champs.
const options = (o) => Object.entries(o).map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
$('formes').innerHTML = Object.keys(FORMES).map((f) => `<button type="button" data-forme="${f}">${f}</button>`).join('');
$('g-forme').innerHTML = CURSEURS.map(([k, t, u, pas]) => `<div class="curseur"><label for="${k}">${t}</label><output id="o-${k}" for="${k}"></output><input type="range" id="${k}" min="${BORNES[k][0]}" max="${BORNES[k][1]}" step="${pas}" data-unite="${u}"></div>`).join('');
const nombre = ([k, t]) => `<label for="${k}">${t}<input type="number" inputmode="decimal" id="${k}" min="${BORNES[k][0]}" max="${BORNES[k][1]}" step="0.5"></label>`;
$('g-mesures').innerHTML = MESURES.map(nombre).join('');
$('g-marges').innerHTML = MARGES.map(nombre).join('');
$('standard').innerHTML = '<option value="">Mes mesures</option>' + Object.keys(TAILLES).map((t) => `<option value="${t}">${t}</option>`).join('');
$('tissu').innerHTML = options(Object.fromEntries(Object.entries(TISSUS).map(([k, v]) => [k, v.nom])));
$('motif').innerHTML = options(MOTIFS);
$('pdf').innerHTML = Object.entries(FORMATS).map(([k, f]) => `<button type="button" data-pdf="${k}">${f.nom}</button>`).join('');

const CHAMPS = Object.keys(DEFAUT);

function afficher() {
  for (const k of CHAMPS) if (document.activeElement !== $(k) || $(k).type === 'range') $(k).value = etat[k];
  for (const k of ['tissu', 'motif', 'couleur', 'laize']) $(k).value = etat[k];
  for (const [k, , u] of CURSEURS) $('o-' + k).textContent = k === 'fente' && !etat.fente ? 'sans' : `${fmt(etat[k])}${u === '°' ? '°' : ' ' + u}`;
  for (const b of document.querySelectorAll('[data-forme]')) b.setAttribute('aria-pressed', Object.entries(FORMES[b.dataset.forme]).every(([k, v]) => etat[k] === v));
  $('standard').value = Object.keys(TAILLES).find((t) => TAILLES[t][0] === etat.taille && TAILLES[t][1] === etat.hanches) ?? '';
  const m = metrage(patron, +etat.laize);
  $('c-bas').textContent = `${fmt(patron.chiffres.tourBas, 0)} cm`;
  $('c-metrage').textContent = m ? `${fmt(m / 100, 2)} m` : 'Trop étroit';
  $('c-ceinture').textContent = `${fmt(patron.chiffres.ceinture)} cm`;
}
const dessinerPatron = () => { $('planche').innerHTML = svgPatron(patron, 95); };

function habiller() { vue?.habiller({ tissu: TISSUS[etat.tissu], motif: etat.motif, couleur: etat.couleur, cle: etat.tissu }); }

function recoudre() {
  if (!vue) return;
  corps = creerCorps(patron.params);
  maille = mailler(patron, corps, patron.chiffres.tourBas > 260 ? 2.4 : 2);
  sim = creerSimulation(maille, corps, TISSUS[etat.tissu]);
  vue.poser(corps, maille, patron);
  vue.tension(tension);
  reveil = true;
  $('etat').textContent = 'La jupe se met en place…';
}

function changer(maj, coudre = true) {
  etat = valider({ ...etat, ...maj });
  patron = tracerJupe(etat);
  afficher(); garder();
  if (onglet === 'patron') dessinerPatron();
  if (coudre) { clearTimeout(attente); attente = setTimeout(recoudre, 180); }
}

// Réglages.
const form = $('reglages');
form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('input', (e) => {
  const c = e.target, k = c.id;
  if (k === 'standard') { if (c.value) changer({ taille: TAILLES[c.value][0], hanches: TAILLES[c.value][1] }); return; }
  if (c.type === 'number') { // on attend une valeur complète et plausible
    const v = parseFloat(c.value);
    if (!(v >= BORNES[k][0] && v <= BORNES[k][1])) return;
    changer({ [k]: v }, !MARGES.some((m) => m[0] === k));
  } else if (k in DEFAUT) changer({ [k]: +c.value });
  else { changer({ [k]: c.value }, k === 'tissu'); habiller(); reveil = true; }
});
form.addEventListener('change', (e) => { if (e.target.type === 'number') { changer({ [e.target.id]: e.target.value }); e.target.value = etat[e.target.id]; } });
$('formes').addEventListener('click', (e) => { const f = e.target.dataset.forme; if (f) changer(FORMES[f]); });
$('reinit').addEventListener('click', () => { changer(DEPART); habiller(); });

// Onglets et vues.
function montrer(o) {
  onglet = o;
  for (const k of ['3d', 'patron']) { $('vue-' + k).hidden = k !== o; $('onglet-' + k).setAttribute('aria-selected', k === o); $('onglet-' + k).tabIndex = k === o ? 0 : -1; }
  if (o === 'patron') dessinerPatron(); else { vue?.taille(); reveil = true; }
}
for (const [k, autre] of [['3d', 'patron'], ['patron', '3d']]) {
  $('onglet-' + k).addEventListener('click', () => montrer(k));
  $('onglet-' + k).addEventListener('keydown', (e) => { if (/^Arrow(Left|Right)$/.test(e.key)) { montrer(autre); $('onglet-' + autre).focus(); } });
}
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

// PDF : fonction de téléchargement de claude.ai si elle existe, sinon lien classique.
$('pdf').addEventListener('click', async (e) => {
  const cle = e.target.dataset.pdf;
  if (!cle) return;
  const msg = $('msg-pdf');
  try {
    const r = pdfPatron(patron, cle), nom = `jupe-${cle}.pdf`;
    const blob = new Blob([r.octets], { type: 'application/pdf' });
    if (window.claude?.use) {
      msg.textContent = 'Préparation du PDF…';
      const d = await window.claude.use('downloads');
      if (!d) { msg.textContent = "Le téléchargement n'est pas disponible dans cette fenêtre."; return; }
      await d.save({ filename: nom, data: blob });
    } else {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: nom });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    msg.textContent = `${nom} : ${r.pages} page${r.pages > 1 ? 's' : ''}${cle === 'projecteur' ? ` de ${fmt(r.l, 0)} × ${fmt(r.h, 0)} cm` : ''}. Imprimer à 100 % et vérifier le carré témoin.`;
  } catch { msg.textContent = "Le PDF n'a pas été enregistré."; }
});

// Boucle d'affichage : on simule jusqu'au repos, puis on ne redessine que si besoin.
function image() {
  requestAnimationFrame(image);
  if (onglet !== '3d' || !sim) return;
  let bouge = false;
  if (sim.images < 420 && !(sim.images > 90 && sim.vitesse < 0.12)) {
    const t = performance.now();
    do sim.avancer(); while (performance.now() - t < 9 && sim.images < 420);
    bouge = true;
    if (sim.images >= 420 || (sim.images > 90 && sim.vitesse < 0.12)) $('etat').textContent = 'Glissez pour tourner';
  }
  if (vue.animer(calme.matches)) bouge = true;
  if (bouge || reveil) { vue.actualiser(sim.x, tension ? sim.tension() : null); reveil = false; }
  vue.rendre();
}

patron = tracerJupe(etat);
afficher();
try {
  vue = creerVue($('toile'));
  vue.taille();
  habiller(); recoudre(); vue.cadrer(0.45);
  const obs = new ResizeObserver(() => vue.taille());
  obs.observe($('toile'));
  image();
} catch (err) {
  console.error(err);
  $('etat').textContent = 'La 3D ne démarre pas sur cet appareil. Le patron et les PDF restent disponibles.';
}
