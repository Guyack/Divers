import { el } from './dom.js';
import * as M from './moteur.js';
import { FICHES, THEMES } from './contenu.js';
import { creerDepot, brancherClaude } from './depot.js';
import { JEUX } from './jeux.js';
import { sceneVents } from './scenes.js';
import { creerCours } from './cours.js';

const $ = (id) => document.getElementById(id), page = $('page'), fenetre = $('fenetre');
let stock; try { stock = localStorage; } catch { /* stockage refusé */ }
const depot = creerDepot(stock), cours = creerCours(depot, page, () => posables());
const toutes = () => [...FICHES, ...depot.fiches()], posables = () => toutes().filter((f) => !f.base);
const faitesLe = (d) => Object.values(depot.progres.jours[d] ?? {});
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
let sujet = 'tout', partie = 0, voix = null;
const filtre = { th: 'tout', texte: '' };

// --- Aujourd'hui ---
const exercicesFaits = () => faitesLe(M.jour()).filter((j) => JEUX[j]);
function prochain() {
  const faits = exercicesFaits(), prog = M.programme(M.jour());
  return prog.find((j) => !faits.includes(j)) ?? prog[Math.floor(Math.random() * prog.length)];
}
function resume() {
  const s = M.serie(depot.progres.jours, M.jour()), n = plan().filter((x) => !x.fait).length;
  if (!Object.keys(depot.progres.jours).length) return 'Le vent, l’anglais, l’histoire.';
  return [s > 1 && `${s} jours de suite`, n ? `${pluriel(n, 'étape')} aujourd’hui` : 'programme du jour terminé'].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase());
}
/** Le programme du jour : revoir ce qui est dû, lire, calculer, s'exercer. */
function plan() {
  const faits = faitesLe(M.jour()), du = cours.dues().length, d = cours.prochain(), j = prochain(), ex = exercicesFaits().length;
  return [
    (du > 0 || faits.includes('revision')) && { nom: 'Révision', hash: 'controle', texte: du ? `${pluriel(du, 'question')} à revoir` : 'Tout est revu', fait: !du },
    d && { nom: d.titre, hash: `dossier-${d.id}`, texte: `Dossier. ${d.but}`, fait: faits.includes('lecture') },
    { nom: 'Applications numériques', hash: 'calculs', texte: 'Trois calculs sur le vent et le lidar', fait: faits.includes('calculs') },
    { nom: JEUX[j].nom, clic: () => lancer(j, 'tout'), texte: `Exercice. ${JEUX[j].but}`, fait: ex > 0 },
  ].filter(Boolean);
}
const rangee = (x, premier) => el('li', null, el(x.clic ? 'button' : 'a', x.clic ? { onclick: x.clic } : { href: '#' + x.hash }, el(premier ? 'b.premier' : 'b', null, x.nom), el(x.fait ? 'small.fait' : 'small', null, x.fait ? 'Fait' : ''), el('span', null, x.texte)));
function etapes() { const p = plan(), i = p.findIndex((x) => !x.fait); return p.map((x, k) => rangee(x, k === i)); }
function accueil() {
  const p = plan(), x = p.find((e) => !e.fait) ?? p.at(-1), faits = exercicesFaits();
  const vers = `${Object.keys(depot.progres.jours).length ? 'Continuer' : 'Commencer'} : ${x.nom}`;
  page.replaceChildren(
    el('div.ouverture', null, sceneVents(M.jour()), el('div.large', null, el('h1', null, 'Girouette'), el('p', { id: 'resume' }, resume()))),
    el('div.large', { style: 'padding-top:20px' }, x.clic ? el('button.principal', { style: 'width:100%', onclick: x.clic }, vers) : el('a.principal', { href: '#' + x.hash }, vers)),
    el('section.large', null, el('h2', null, 'Aujourd’hui'), el('ul.jeux', { id: 'plan' }, etapes())),
    el('section.large', null, el('h2', null, 'Tous les exercices'), el('ul.jeux', null, M.programme(M.jour()).map((id) => {
      const g = JEUX[id], r = depot.progres.records[id];
      return el('li', null, el('button', { onclick: () => (g.sujet ? choisirSujet(id) : lancer(id, 'tout')) }, el('b', null, g.nom), faits.includes(id) ? el('small.fait', null, 'Fait') : el('small', null, r > 0 ? `Record ${r}` : ''), el('span', null, g.but)));
    }))),
    el('section.large', null, el('h2', null, 'Progression'), el('ul.sujets', { id: 'sujets' }, sujets())),
    el('div.large.doux.fin-page', null, el('p', null, 'Une question ou une fiche est acquise après trois bonnes réponses, à des jours différents.'), el('button.lien', { onclick: transferer }, 'Transférer mes progrès')),
  );
}
function sujets() {
  return Object.entries(THEMES).map(([th, t]) => {
    const l = posables().filter((f) => f.th === th); if (!l.length) return null;
    const [a, b, c] = cours.COURS[th] ? cours.acquises(th) : [0, 0, 0], total = l.length + c;
    const n = a + l.filter((f) => depot.progres.mem[f.id]?.n >= M.ACQUIS).length, vues = b + l.filter((f) => depot.progres.mem[f.id]).length;
    return el('li', null, el('div', null, el('h3', null, t.nom), el('span', null, vues ? `${pluriel(n, 'acquise')} sur ${total}, ${pluriel(vues, 'vue')}` : `${total} questions et fiches`)),
      el('div.barre', null, el('i.vues', { style: `width:${(100 * vues) / total}%` }), el('i', { style: `width:${(100 * n) / total}%` })));
  }).filter(Boolean);
}
function choisirSujet(id) {
  const possibles = Object.entries(THEMES).filter(([th]) => posables().filter((f) => f.th === th).length >= 4);
  const b = (th, nom) => el('button', { onclick: () => { fenetre.close(); lancer(id, th); } }, nom);
  fenetre.replaceChildren(el('div', null, el('h2', null, JEUX[id].nom), b('tout', 'Tous les sujets'), possibles.map(([th, t]) => b(th, t.nom)), el('button.discret', { onclick: () => fenetre.close() }, 'Annuler')));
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
  const cadre = el('div.jeu', null, el('header', null, el('button', { onclick: () => { location.hash = 'jouer'; } }, 'Quitter'), el('div.barre', null, jauge), compte), plateau);
  page.replaceChildren(cadre);
  let clos = false;
  const fiches = posables().filter((f) => sujet === 'tout' || f.th === sujet);
  g.jouer(plateau, {
    fiches, toutes: posables(), memoire: depot.progres.mem, auj: M.jour(), voix,
    fini: () => clos || numero !== partie,
    repondre: (f, ok) => { depot.noter(f.id, ok); if (!ok) rates.set(f.id, f); },
    avancer: (part, score) => { jauge.style.width = `${100 * part}%`; compte.textContent = score; },
    fin: (score, total, unite = 'bonnes réponses') => {
      if (clos || numero !== partie) return; clos = true;
      if (!total) { avis('Aucune réponse : l’exercice n’est pas compté.'); location.hash = 'jouer'; return; }
      const record = depot.partie(id, score), suivant = prochain(), reste = M.programme(M.jour()).some((j) => !exercicesFaits().includes(j));
      cadre.replaceChildren(el('div.bilan', null,
        el('div', null, el('p.doux', null, g.nom), el('p.total', null, `${score} / ${total}`), el('p.doux', null, record && score > 0 ? `${unite}, meilleur résultat à ce jour` : unite)),
        el('div.rangee', null, el('button.principal', { onclick: () => lancer(suivant, 'tout') }, `${reste ? 'Suite' : 'Continuer'} : ${JEUX[suivant].nom}`), el('button', { onclick: () => jouer(id) }, 'Refaire'), el('button', { onclick: () => { location.hash = 'jouer'; } }, 'Accueil')),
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
const simple = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').replace(/’/g, "'").replace(/\u00a0/g, ' ');
function lister(hote) {
  const mots = simple(filtre.texte).split(/\s+/).filter(Boolean);
  const l = [...depot.fiches().sort((a, b) => b.maj - a.maj), ...FICHES].filter((f) => (filtre.th === 'tout' || f.th === filtre.th) && mots.every((m) => simple([M.reponse(f), f.s, f.x, f.ex ?? ''].join(' ')).includes(m)));
  const groupe = (f) => (f.perso ? 'Mes fiches' : f.base ? 'Vent : vocabulaire de base' : f.th === 'vent' ? (f.force != null ? 'Vent : échelle de Beaufort' : f.id.startsWith('v-m-') ? 'Vent : lidar et prévision' : 'Vent : phénomènes et mécanismes') : f.th === 'anglais' ? (f.id.startsWith('a-m-') ? 'Anglais : mesure et prévision' : 'Anglais : général') : f.an == null ? 'Époques : notions' : f.an < 476 ? 'Antiquité' : f.an < 1492 ? 'Moyen Âge' : f.an < 1789 ? 'Temps modernes' : 'Époque contemporaine');
  const rang = ['Mes fiches', 'Vent : lidar et prévision', 'Vent : phénomènes et mécanismes', 'Vent : échelle de Beaufort', 'Vent : vocabulaire de base', 'Anglais : mesure et prévision', 'Anglais : général'];
  const place = (f) => { const i = rang.indexOf(groupe(f)); return i < 0 ? 99 : i; };
  l.sort((a, b) => place(a) - place(b)); let titre = '';
  const ouvertes = new Set([...hote.querySelectorAll('details[open]')].map((d) => d.dataset.id));
  hote.replaceChildren(...l.flatMap((f) => {
    const n = depot.progres.mem[f.id]?.n ?? 0, ex = f.ex && M.mot(f);
    const g = groupe(f), tete = g !== titre && el('h2', null, titre = g);
    return [tete, el('details', { 'data-id': f.id, open: ouvertes.has(f.id) }, el('summary', null, el('b', null, M.reponse(f)), el('small', null, n >= M.ACQUIS ? 'Acquise' : depot.progres.mem[f.id] ? 'En cours' : ''), el('span', null, f.s)),
      el('div.corps', null, ex && el('em', { lang: 'en' }, ex.avant, el('mark', null, ex.mot), ex.apres), f.x && el('p', null, f.x), !f.x && !ex && el('p.doux', null, 'Pas d’explication pour cette fiche.'),
        f.perso && el('div', null, el('button', { onclick: () => editer(f) }, 'Modifier'), el('button', { onclick: () => { depot.retirer(f.id); avis('Fiche supprimée.', 'Annuler', () => depot.mettre(f)); } }, 'Supprimer'))))].filter(Boolean);
  }));
  if (!l.length) hote.append(el('p', null, filtre.texte ? 'Rien ne correspond. Essaie un autre mot, ou ajoute la fiche.' : 'Aucune fiche ici pour l’instant. À partir de quatre fiches, elles entrent dans Rafale et Correspondances.'));
}

/** Montre les progrès sous forme de texte, à coller dans l'app Android. */
function transferer() {
  const texte = el('textarea', { rows: '4', readonly: true, 'aria-label': 'Tes progrès' }), etat = el('p.doux', { role: 'status' }); texte.value = depot.exporter();
  const copier = async () => {
    texte.focus(); texte.select(); texte.setSelectionRange(0, texte.value.length);
    let ok = false; try { await navigator.clipboard.writeText(texte.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { /* copie refusée */ } }
    etat.textContent = ok ? 'Progrès copiés.' : 'La copie automatique est refusée ici : garde le doigt sur le texte sélectionné, puis touche « Copier ».';
  };
  fenetre.replaceChildren(el('form', { onsubmit: (e) => { e.preventDefault(); copier(); } }, el('h2', null, 'Transférer mes progrès'), el('p', null, 'Copie ce texte, puis ouvre l’app Android : « Transférer mes progrès », puis « Coller et ajouter ».'), texte, etat,
    el('div.rangee', null, el('button.principal', { type: 'submit' }, 'Copier'), el('button', { type: 'button', onclick: () => fenetre.close() }, 'Fermer'))));
  fenetre.showModal();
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
  const cAn = el('label', null, el('span', null, 'Année ', el('small', null, 'pour un événement daté ; il entre alors dans la Chronologie')), an), cT = el('label', null, lT, reponse);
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
    if (!v.s.trim() || (!date && !v.t.trim())) return void (erreur.textContent = 'Il manque la question ou la réponse.');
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
  const lu = !jeu && cours.ouvrir(h), actif = lu ? '#' + lu : h === 'fiches' ? '#fiches' : '#jouer';
  for (const a of $('menu').children) if (a.hash === actif) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  if (jeu) jouer(jeu); else if (h === 'fiches') fiches(); else if (!lu) accueil();
  scrollTo({ top: 0 });
}
addEventListener('hashchange', afficher);
depot.abonner(() => { // arrivée d'un autre appareil, fiche modifiée : on retouche sans tout redessiner
  if ($('resume')) { $('resume').textContent = resume(); $('sujets').replaceChildren(...sujets()); $('plan').replaceChildren(...etapes()); }
  if ($('liste')) lister($('liste'));
  if ($('sommaire')) cours.sommaire($('sommaire').dataset.cours);
});
const chaud = window.claude?.hot;
chaud?.snapshot?.(() => ({ sujet, filtre, brouillon }));
const demarrer = (d) => { if (d?.sujet) { sujet = d.sujet; Object.assign(filtre, d.filtre); } afficher(); if (d?.brouillon) editer(null, d.brouillon); };
if (chaud?.ready) chaud.ready(demarrer); else demarrer(chaud?.data);
brancherClaude(depot);
window.claude?.use?.('tts').then((t) => { if (t) voix = (texte) => t.speak(texte, { language: 'en' }).catch((e) => { if (e?.code !== 'viewer_stopped') avis('La lecture n’est pas disponible pour l’instant.'); }); }).catch(() => {});
