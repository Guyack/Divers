import { el, estNuit } from './dom.js';
import * as M from './moteur.js';
import { FICHES, THEMES } from './contenu.js';
import { creerDepot, brancherClaude } from './depot.js';
import { JEUX, vignette } from './jeux.js';
import { sceneManche } from './scenes.js';

const $ = (id) => document.getElementById(id), page = $('page'), fenetre = $('fenetre');
let stock; try { stock = localStorage; } catch { /* stockage refusé */ }
const depot = creerDepot(stock);
const toutes = () => [...FICHES, ...depot.fiches()];
const faitesLe = (d) => Object.values(depot.progres.jours[d] ?? {});
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
let sujet = 'tout', partie = 0, voix = null;
const filtre = { th: 'tout', texte: '' };

// --- Accueil ---
function prochain() {
  const faits = faitesLe(M.jour()), prog = M.programme(M.jour());
  return prog.find((j) => !faits.includes(j)) ?? prog[Math.floor(Math.random() * prog.length)];
}
function hero(titre, texte) {
  return el(estNuit() ? 'div.scene.nuit' : 'div.scene', null, sceneManche(() => Math.min(M.OBJECTIF, faitesLe(M.jour()).length)), el('div.large', null, titre, texte));
}
function resume() {
  const n = faitesLe(M.jour()).length, s = M.serie(depot.progres.jours, M.jour());
  const jours = s > 1 ? `${s} jours d’affilée. ` : '';
  if (n >= M.OBJECTIF) return jours + 'La manche à air est gonflée, objectif du jour atteint !';
  if (!n) return jours + 'Cinq petites parties pour gonfler la manche à air.';
  return `${jours}Encore ${pluriel(M.OBJECTIF - n, 'partie')} pour gonfler la manche à air.`;
}
function accueil() {
  const j = prochain();
  page.replaceChildren(
    hero(el('h1', null, 'Girouette'), el('p', { id: 'resume' }, resume())),
    el('div.large.lancer', null, el('button.principal', { onclick: () => lancer(j, 'tout') }, `Jouer : ${JEUX[j].nom}`)),
    el('section.large', null, el('h2', null, 'Tous les jeux'), el('div.jeux', null, Object.entries(JEUX).map(([id, g]) => {
      const r = depot.progres.records[id];
      return el(`button.g-${id}.fonce`, { onclick: () => (g.sujet ? choisirSujet(id) : lancer(id, 'tout')) }, vignette(id), el('b', null, g.nom), el('span', null, g.but), r > 0 && el('small', null, `Record : ${r}`));
    }))),
    el('section.large', null, el('h2', null, 'Ce que tu sais déjà'), el('ul.sujets', { id: 'sujets' }, sujets())),
    el('p.large.doux.fin-page', null, 'Une fiche est acquise après trois bonnes réponses, à des jours différents.'),
  );
}
function sujets() {
  return Object.entries(THEMES).map(([th, t]) => {
    const l = toutes().filter((f) => f.th === th); if (!l.length) return null;
    const n = l.filter((f) => depot.progres.mem[f.id]?.n >= M.ACQUIS).length, vues = l.filter((f) => depot.progres.mem[f.id]).length;
    return el('li', null, el('div', null, el('h3', null, t.nom), el('span', null, vues ? `${pluriel(n, 'acquise')} sur ${l.length}, ${pluriel(vues, 'vue')}` : pluriel(l.length, 'fiche') + ' à découvrir')),
      el('div.barre', null, el('i', { style: `width:${(100 * n) / l.length}%` })));
  }).filter(Boolean);
}
function choisirSujet(id) {
  const possibles = Object.entries(THEMES).filter(([th]) => toutes().filter((f) => f.th === th).length >= 4);
  const b = (th, nom) => el('button', { onclick: () => { fenetre.close(); lancer(id, th); } }, nom);
  fenetre.replaceChildren(el('div', null, el('h2', null, `${JEUX[id].nom} : quel sujet ?`), b('tout', 'Un peu de tout'), possibles.map(([th, t]) => b(th, t.nom)), el('button.discret', { onclick: () => fenetre.close() }, 'Annuler')));
  fenetre.showModal();
}

// --- Partie ---
function lancer(id, th) {
  sujet = th;
  if (location.hash === `#jeu-${id}`) afficher(); else location.hash = `jeu-${id}`;
}
function jouer(id) {
  const g = JEUX[id], numero = ++partie, rates = new Map();
  const jauge = el('i', { style: 'width:0' }), compte = el('strong', null, '0'), plateau = el('div.plateau');
  const cadre = el('div.jeu', null, el('header', null, el('button', { 'aria-label': 'Quitter la partie', onclick: () => { location.hash = 'jouer'; } }, '×'), el('div.barre', null, jauge), compte), plateau);
  page.replaceChildren(cadre);
  let clos = false;
  const fiches = toutes().filter((f) => sujet === 'tout' || f.th === sujet);
  g.jouer(plateau, {
    fiches, toutes: toutes(), memoire: depot.progres.mem, auj: M.jour(), voix,
    fini: () => clos || numero !== partie,
    repondre: (f, ok) => { depot.noter(f.id, ok); if (!ok) rates.set(f.id, f); },
    avancer: (part, score) => { jauge.style.width = `${100 * part}%`; compte.textContent = score; },
    fin: (score, total, unite = 'bonnes réponses') => {
      if (clos || numero !== partie) return; clos = true;
      if (!total) { avis('Pas de réponse, la partie ne compte pas.'); location.hash = 'jouer'; return; }
      const record = depot.partie(id, score), suivant = prochain(), n = faitesLe(M.jour()).length;
      cadre.replaceChildren(el('div.bilan', null,
        hero(el('p.total', { style: 'font-size:52px;font-weight:800;margin:0;max-width:none' }, `${score} sur ${total}`), el('p', null, record && score > 0 ? `${unite}, ton nouveau record !` : unite)),
        el('p', null, resume()),
        el('div.rangee', null, el('button.principal', { onclick: () => lancer(suivant, 'tout') }, n < M.OBJECTIF ? `Suite : ${JEUX[suivant].nom}` : 'Encore une'), el('button', { onclick: () => jouer(id) }, 'Rejouer'), el('button', { onclick: () => { location.hash = 'jouer'; } }, 'Accueil')),
        rates.size > 0 && el('h2', null, 'À revoir'),
        rates.size > 0 && el('ul.revoir', null, [...rates.values()].map((f) => el('li', null, el('b', null, M.reponse(f)), el('span', null, f.s), f.x)))));
      scrollTo({ top: 0 });
    },
  });
}

// --- Fiches ---
function fiches() {
  const liste = el('div.fiches', { id: 'liste' });
  const champ = el('input', { type: 'search', id: 'recherche', placeholder: 'Chercher un mot, une date…', 'aria-label': 'Chercher dans les fiches', value: filtre.texte, oninput: () => { filtre.texte = champ.value; lister(liste); } });
  const puces = el('div.puces', null, [['tout', 'Tout'], ...Object.entries(THEMES).map(([k, t]) => [k, t.court])].map(([k, nom]) => el('button', { 'aria-pressed': String(filtre.th === k), onclick: (e) => {
    filtre.th = k; for (const b of puces.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); lister(liste);
  } }, nom)));
  page.replaceChildren(el('div.large.outils', null, el('div', null, el('h1', null, 'Fiches'), el('button.principal', { onclick: () => editer() }, 'Ajouter')), champ, puces), el('div.large', null, liste));
  lister(liste);
}
const simple = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').replace(/’/g, "'");
function lister(hote) {
  const mots = simple(filtre.texte).split(/\s+/).filter(Boolean);
  const l = [...depot.fiches().sort((a, b) => b.maj - a.maj), ...FICHES].filter((f) => (filtre.th === 'tout' || f.th === filtre.th) && mots.every((m) => simple([M.reponse(f), f.s, f.x, f.ex ?? ''].join(' ')).includes(m)));
  const ouvertes = new Set([...hote.querySelectorAll('details[open]')].map((d) => d.dataset.id));
  hote.replaceChildren(...l.map((f) => {
    const n = depot.progres.mem[f.id]?.n ?? 0, ex = f.ex && M.mot(f);
    return el('details', { 'data-id': f.id, open: ouvertes.has(f.id) }, el('summary', null, el('b', null, M.reponse(f)), el('div.niveau', { role: 'img', 'aria-label': `Niveau ${n} sur 5` }, [1, 2, 3, 4, 5].map((k) => el(k <= n ? 'i.plein' : 'i'))), el('span', null, f.s)),
      el('div.corps', null, ex && el('em', { lang: 'en' }, ex.avant, el('mark', null, ex.mot), ex.apres), f.x && el('p', null, f.x), !f.x && !ex && el('p.doux', null, 'Pas d’explication pour cette fiche.'),
        f.perso && el('div', null, el('button', { onclick: () => editer(f) }, 'Modifier'), el('button', { onclick: () => { depot.retirer(f.id); avis('Fiche supprimée.', 'Annuler', () => depot.mettre(f)); } }, 'Supprimer'))));
  }));
  if (!l.length) hote.append(el('p', null, filtre.texte ? 'Rien ne correspond. Essaie un autre mot, ou ajoute la fiche.' : 'Aucune fiche ici pour l’instant. Touche « Ajouter » pour créer la première. À partir de quatre, tu peux y jouer dans Rafale et Paires.'));
}

let brouillon = null;
function editer(f, repris) {
  const v = repris ?? { id: f?.id, th: f?.th ?? (filtre.th === 'tout' ? 'libre' : filtre.th), t: f?.t ?? '', s: f?.s ?? '', x: f?.x ?? '', an: f?.an ?? '', lot: '' };
  brouillon = v;
  const champ = (tag, id, attrs = {}) => { const c = el(tag, { id: 'f-' + id, value: String(v[id]), ...attrs, oninput: () => { v[id] = c.value; } }); c.value = v[id]; return c; };
  const th = el('select', { id: 'f-th', onchange: () => { v.th = th.value; accorder(); } }, Object.entries(THEMES).map(([k, t]) => el('option', { value: k, selected: k === v.th }, t.nom)));
  const reponse = champ('input', 't', { maxlength: '80', autocomplete: 'off' }), an = champ('input', 'an', { inputmode: 'text', placeholder: '1492 ou -52' });
  const sens = champ('textarea', 's', { maxlength: '160', rows: '2' }), plus = champ('textarea', 'x', { maxlength: '400', rows: '2' }), lot = champ('textarea', 'lot', { rows: '5', placeholder: 'to linger = s’attarder\nto soar = monter en flèche' });
  const erreur = el('p.erreur', { role: 'alert' }), lT = el('span'), lS = el('span');
  const cAn = el('label', null, el('span', null, 'Année ', el('small', null, 'pour un événement daté ; il entre alors dans la Frise')), an), cT = el('label', null, lT, reponse);
  const lots = el('details', { open: !!v.lot }, el('summary', { style: 'min-height:44px;padding:8px 0;font-weight:700;cursor:pointer' }, 'Ajouter plusieurs fiches d’un coup'), el('label', null, el('small', null, 'Une par ligne : réponse = définition'), lot));
  const accorder = () => { cAn.hidden = v.th !== 'epoques'; const a = v.th === 'anglais'; lT.textContent = a ? 'En anglais' : 'Réponse'; lS.textContent = a ? 'En français' : 'Question ou définition'; };
  accorder();
  const fermer = () => { brouillon = null; fenetre.close(); };
  fenetre.replaceChildren(el('form', { onsubmit: (e) => {
    e.preventDefault(); erreur.textContent = '';
    const date = v.th === 'epoques' && String(v.an).trim() !== '', annee = Number(String(v.an).trim().replace('−', '-'));
    if (v.lot.trim()) {
      const lignes = v.lot.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.match(/^(.+?)\s*[=\t]\s*(.+)$/));
      if (lignes.some((l) => !l)) return void (erreur.textContent = 'Chaque ligne doit contenir un signe = entre la réponse et la définition.');
      for (const [, t, s] of lignes) depot.mettre({ th: v.th, t, s });
      fermer(); return avis(lignes.length > 1 ? `${lignes.length} fiches ajoutées.` : 'Fiche ajoutée.');
    }
    if (!v.s.trim() || (!date && !v.t.trim())) return void (erreur.textContent = 'Il faut une question et une réponse.');
    if (date && (!Number.isInteger(annee) || annee === 0)) return void (erreur.textContent = 'Écris l’année en chiffres, par exemple 1492, ou -52 pour 52 av. J.-C.');
    depot.mettre({ id: v.id, th: v.th, t: v.t, s: v.s, x: v.x, an: date ? annee : undefined });
    fermer(); avis(v.id ? 'Fiche modifiée.' : 'Fiche ajoutée.');
  } }, el('h2', null, v.id ? 'Modifier la fiche' : 'Nouvelle fiche'), el('label', null, 'Sujet', th), el('label', null, lS, sens), cT, cAn, el('label', null, el('span', null, 'Explication ', el('small', null, 'facultatif')), plus), !v.id && lots, erreur,
    el('div.rangee', null, el('button.principal', { type: 'submit' }, 'Enregistrer'), el('button', { type: 'button', onclick: fermer }, 'Annuler'))));
  if (!fenetre.open) fenetre.showModal();
}
fenetre.addEventListener('cancel', () => { brouillon = null; });

let minuteur;
function avis(texte, action, faire) {
  const a = $('avis'); clearTimeout(minuteur);
  a.replaceChildren(el('span', null, texte), ...(action ? [el('button', { onclick: () => { a.hidden = true; faire(); } }, action)] : [])); a.hidden = false;
  minuteur = setTimeout(() => { a.hidden = true; }, action ? 7000 : 3000);
}

// --- Navigation ---
function afficher() {
  const h = location.hash.slice(1), jeu = h.startsWith('jeu-') && JEUX[h.slice(4)] ? h.slice(4) : null;
  partie++; if (fenetre.open && !brouillon) fenetre.close();
  $('menu').hidden = !!jeu;
  for (const a of $('menu').children) if (a.hash === (h === 'fiches' ? '#fiches' : '#jouer')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  if (jeu) jouer(jeu); else if (h === 'fiches') fiches(); else accueil();
  scrollTo({ top: 0 });
}
addEventListener('hashchange', afficher);
depot.abonner(() => { // arrivée d'un autre appareil, fiche modifiée : on retouche sans tout redessiner
  if ($('resume')) { $('resume').textContent = resume(); $('sujets').replaceChildren(...sujets()); }
  if ($('liste')) lister($('liste'));
});
new MutationObserver(() => document.querySelectorAll('.scene').forEach((s) => s.classList.toggle('nuit', estNuit()))).observe(document.documentElement, { attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => document.querySelectorAll('.scene').forEach((s) => s.classList.toggle('nuit', estNuit())));

const chaud = window.claude?.hot;
chaud?.snapshot?.(() => ({ sujet, filtre, brouillon }));
const demarrer = (d) => { if (d?.sujet) { sujet = d.sujet; Object.assign(filtre, d.filtre); } afficher(); if (d?.brouillon) editer(null, d.brouillon); };
if (chaud?.ready) chaud.ready(demarrer); else demarrer(chaud?.data);
brancherClaude(depot);
window.claude?.use?.('tts').then((t) => { if (t) voix = (texte) => t.speak(texte, { language: 'en' }).catch((e) => { if (e?.code !== 'viewer_stopped') avis('La lecture n’est pas disponible pour l’instant.'); }); }).catch(() => {});
