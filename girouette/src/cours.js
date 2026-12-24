// Écrans des cours : sommaires, dossiers, questions de contrôle, applications numériques, études de cas, révision.
import { el, unites } from './dom.js';
import { melanger, jour, question, annee, ACQUIS } from './moteur.js';
import { NIVEAUX, DOSSIERS, QUESTIONS, CAS } from './dossiers.js';
import { NIVEAUX_AUTRES, DOSSIERS_AUTRES, QUESTIONS_AUTRES } from './dossiers-autres.js';
import { CALCULS, tirer, corriger, lireNombre } from './calculs.js';
import { figure } from './figures.js';

const niveaux = [...NIVEAUX, ...NIVEAUX_AUTRES], dossiers = [...DOSSIERS, ...DOSSIERS_AUTRES], questions = [...QUESTIONS, ...QUESTIONS_AUTRES];
export const COURS = {
  vent: { court: 'Vent', titre: 'Le vent, du terrain au modèle' },
  epoques: { court: 'Époques', titre: 'Les époques en débat' },
  anglais: { court: 'Anglais', titre: 'L’anglais au travail' },
};
const sujetDe = (d) => niveaux.find((n) => n[0] === d.niveau)[3];
const du = (c) => dossiers.filter((d) => sujetDe(d) === c);

/** « V_{r} » et « s^{-1} » deviennent de vrais indices et exposants, « *shear* » une citation. */
export const riche = (t) => unites(t).split(/([_^]\{[^}]*\}|\*[^*]+\*)/).map((m) => (/^[_^]\{/.test(m) ? el(m[0] === '_' ? 'sub' : 'sup', null, m.slice(2, -1).replace('-', '−')) : /^\*.+\*$/.test(m) ? el('em', { lang: 'en' }, m.slice(1, -1)) : m));
// Une formule ne se coupe qu'avant un signe, jamais dans un produit.
const formule = (t) => t.replace(/ (?=sin|cos|ln|√)|(?<=sin|cos|ln) /g, '\u00a0');
const de = (id) => questions.filter((q) => q.cours === id);
const calculsDe = (id) => Object.keys(CALCULS).filter((k) => CALCULS[k].cours === id);
const lien = (hash, b, etat, texte, fait) => el('li', null, el('a', { href: '#' + hash }, el('b', null, b), el(fait ? 'small.fait' : 'small', null, etat), el('span', null, texte)));
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

export function creerCours(depot, page, fiches) {
  const mem = () => depot.progres.mem;
  const vues = (id) => de(id).filter((q) => mem()[q.id]).length;
  const fini = (id) => vues(id) === de(id).length;
  const enRetard = (id) => mem()[id]?.du <= jour();
  const dues = () => [...questions, ...fiches()].filter((q) => enRetard(q.id));
  const etat = (d) => (fini(d.id) ? 'Fait' : vues(d.id) ? `${vues(d.id)} sur ${de(d.id).length}` : '');
  const fait = (l) => l.filter((d) => fini(d.id)).length;
  const casFaits = () => CAS.filter((k) => mem()['cas-' + k.id]).length;
  const avance = (c) => { const l = du(c), n = fait(l); return `${pluriel(n, 'dossier')} sur ${l.length}${c === 'vent' ? `, ${casFaits()} ${casFaits() > 1 ? 'études' : 'étude'} de cas sur ${CAS.length}` : ''}`; };
  /** Dossier conseillé : le vent deux jours sur trois, puis l'histoire et l'anglais. */
  const prochain = (c) => {
    const ordre = c ? [c] : jour() % 3 < 2 ? ['vent', 'epoques', 'anglais'] : jour() % 6 === 2 ? ['epoques', 'anglais', 'vent'] : ['anglais', 'epoques', 'vent'];
    for (const s of ordre) { const d = du(s).find((x) => !fini(x.id)); if (d) return d; }
    return null;
  };

  // options : [texte, juste, commentaire]
  function interroger(enonce, options, rang, suite, ordonne) {
    const retour = el('div', { role: 'status' }), l = ordonne ? options : melanger(options), juste = options.find((x) => x[1]);
    const boutons = l.map((o) => el('button', { type: 'button', onclick: (e) => {
      boutons.forEach((x, i) => { x.disabled = true; if (l[i][1]) x.classList.add('bon'); });
      if (!o[1]) e.currentTarget.classList.add('mauvais');
      retour.replaceChildren(el('div.retour', null, el(o[1] ? 'b.ok' : 'b.non', null, o[1] ? 'Exact' : 'Non'), el('p', null, riche(o[2])), !o[1] && o[2] !== juste[2] && el('p', null, riche(juste[2]))));
      suite(o[1]);
    } }, riche(o[0])));
    return el('div.question', null, el('h3', null, rang ? `${rang}. ` : '', riche(enonce)), el('div.choix', null, boutons), retour);
  }
  const controle = (q, rang, suite = () => {}) => interroger(q.s, [[q.t, true, q.x], ...q.faux.map((f) => [f, false, q.x])], rang, (ok) => { depot.noter(q.id, ok); suite(ok); });
  const retourVers = (c = 'vent') => el('nav.retour-cours', { 'aria-label': 'Retour' }, el('a', { href: `#cours-${c}` }, `Cours : ${COURS[c].court.toLowerCase()}`));
  const pied = (hash, texte) => el('p.suite', null, el('a.principal', { href: '#' + hash }, texte));

  function calcul(id, suite = () => {}) {
    const hote = el('div.question.calcul');
    const poser = () => {
      const c = tirer(id), nom = `calcul-${id}`; let essais = 0, clos = false;
      const champ = el('input', { type: 'text', id: nom, inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done' }), avis = el('div', { role: 'status' });
      const conclure = (ok) => {
        clos = true; champ.disabled = true; depot.noter('calc-' + id, ok && essais === 0); boutons.remove();
        avis.replaceChildren(el('div.retour', null, el(ok ? 'b.ok' : 'b.non', null, ok ? 'Exact' : `Réponse : ${c.rep.toFixed(c.d).replace('.', ',').replace('-', '−')} ${c.unite}`), el('p', null, riche(c.solution))), el('button', { type: 'button', onclick: () => { poser(); hote.querySelector('input').focus({ preventScroll: true }); } }, 'Autres valeurs'));
        suite(ok);
      };
      const boutons = el('div.rangee', null, el('button', { type: 'button', onclick: () => conclure(false) }, 'Voir la solution'), el('button.principal', { type: 'submit' }, 'Vérifier'));
      hote.replaceChildren(el('h3', null, c.nom), el('p', null, riche(c.q)), el('form.saisie', { onsubmit: (e) => {
        e.preventDefault(); if (clos) return;
        const v = lireNombre(champ.value);
        if (Number.isNaN(v)) { avis.replaceChildren(el('p.doux', null, 'Écris un nombre, par exemple 12,5.')); return champ.focus(); }
        const r = corriger(c, v); if (r.ok) return conclure(true);
        if (++essais > 2) return conclure(false);
        avis.replaceChildren(el('p.non-ferme', null, riche(r.message ?? (essais > 1 ? 'Toujours pas. Encore un essai avant la solution.' : 'Non. Vérifie les unités et la formule.')))); champ.select();
      } }, el('label', { for: nom }, c.unite ? `Réponse en ${c.unite}` : 'Réponse, sans unité'), champ, boutons), avis);
    };
    poser(); return hote;
  }

  function sommaire(c = 'vent') {
    const p = prochain(c), l = du(c), n = Object.keys(CALCULS).filter((k) => mem()['calc-' + k]).length;
    page.replaceChildren(el('div.large.lecture', { id: 'sommaire', 'data-cours': c },
      el('nav.puces', { 'aria-label': 'Choisir un cours' }, Object.entries(COURS).map(([k, x]) => el('a', { href: `#cours-${k}`, 'aria-current': k === c ? 'true' : null }, x.court))),
      el('header', null, el('h1', null, COURS[c].titre), el('p.doux', null, avance(c))),
      p && el('div.actions', null, el('a.principal', { href: `#dossier-${p.id}` }, `${vues(p.id) || p !== l[0] ? 'Continuer' : 'Commencer'} : ${p.titre}`)),
      niveaux.filter((x) => x[3] === c).map(([k, nom, but]) => el('section', null, el('h2', null, nom), el('p.doux', null, but), el('ol.jeux', null, l.filter((d) => d.niveau === k).map((d) => lien(`dossier-${d.id}`, d.titre, etat(d), d.but, fini(d.id)))))),
      c === 'vent' && el('section', null, el('h2', null, 'Applications numériques'), el('ul.jeux', null, lien('calculs', 'Série de calculs', n ? `${n} sur ${Object.keys(CALCULS).length}` : '', 'Trois énoncés, avec des valeurs nouvelles à chaque fois'))),
      c === 'vent' && el('section', null, el('h2', null, 'Études de cas'), el('p.doux', null, 'Des données simulées, une situation, des décisions à justifier.'), el('ol.jeux', null, CAS.map((k) => lien(`cas-${k.id}`, k.titre, mem()['cas-' + k.id] ? 'Fait' : '', k.but, true)))),
      el('p.doux.fin-page', null, c === 'vent' ? 'Les articles cités n’ont été consultés que par leurs résumés et extraits, et les ouvrages sont cités de mémoire : vérifie dans le texte d’origine avant un usage professionnel.' : 'Les ouvrages sont cités de mémoire. Chaque dossier résume des débats : il ne remplace pas leur lecture.')));
  }

  const BLOCS = {
    h: (t) => el('h2', null, t), p: (t) => el('p', null, riche(t)), l: (l) => el('ul.points', null, l.map((t) => el('li', null, riche(t)))),
    eq: (t, x) => el('div.formule', null, el('p', null, riche(formule(t))), el('p.doux', null, riche(x))),
    fig: (n, t) => (Array.isArray(n) ? figure(n[0], t, ...n.slice(1)) : figure(n, t)),
    tab: (tetes, lignes) => el('div.tableau', null, el('table', null, el('thead', null, el('tr', null, tetes.map((t) => el('th', { scope: 'col' }, t)))), el('tbody', null, lignes.map((l) => el('tr', null, l.map((t) => el('td', null, riche(t)))))))),
  };
  function dossier(id) {
    const d = dossiers.find((x) => x.id === id), c = sujetDe(d), l = du(c), apres = l[l.indexOf(d) + 1], cas = CAS.filter((k) => k.dossiers.includes(id)), calc = calculsDe(id);
    page.replaceChildren(el('article.large.lecture', null, retourVers(c),
      el('header', null, el('h1', null, d.titre), el('p.doux', null, d.but)),
      d.corps.map(([t, ...a]) => BLOCS[t](...a)),
      el('section.retenir', null, el('h2', null, 'À retenir'), el('ul.points', null, d.retenir.map((t) => el('li', null, riche(t))))),
      calc.length > 0 && el('section', null, el('h2', null, calc.length > 1 ? 'Applications numériques' : 'Application numérique'), calc.map((k) => calcul(k))),
      el('section', null, el('h2', null, 'Questions de contrôle'), de(id).map((q, n) => controle(q, n + 1, () => { if (fini(id)) depot.marquer('lecture'); }))),
      cas.length > 0 && el('section', null, el('h2', null, 'Mettre en pratique'), el('ul.jeux', null, cas.map((k) => lien(`cas-${k.id}`, k.titre, '', k.but)))),
      el('section.sources', null, el('h2', null, 'Sources'), el('ul.points', null, d.sources.map((x) => el('li', null, Array.isArray(x) ? el('a', { href: x[1], target: '_blank', rel: 'noopener' }, x[0]) : x)))),
      pied(apres ? `dossier-${apres.id}` : `cours-${c}`, apres ? `Suite : ${apres.titre}` : 'Retour au cours')));
  }

  function cas(id) {
    const c = CAS.find((k) => k.id === id), etapes = el('div.etapes'); let justes = 0;
    const etape = (i) => {
      const e = c.etapes[i];
      etapes.append(interroger(e.q, e.options, i + 1, (ok) => {
        justes += ok;
        if (i < c.etapes.length - 1) { const b = el('button.principal', { type: 'button', onclick: () => { b.remove(); etape(i + 1); etapes.lastElementChild.scrollIntoView({ block: 'start' }); } }, 'Étape suivante'); return void etapes.append(b); }
        depot.noter('cas-' + id, justes === c.etapes.length); depot.marquer('lecture');
        const autre = CAS.find((k) => !mem()['cas-' + k.id]);
        etapes.append(el('section', null, el('h2', null, 'Bilan'), el('p', null, `${justes} sur ${c.etapes.length}. `, riche(c.bilan)), el('ul.jeux', null, c.dossiers.map((k) => DOSSIERS.find((d) => d.id === k)).map((d) => lien(`dossier-${d.id}`, d.titre, etat(d), d.but, fini(d.id))))), pied(autre ? `cas-${autre.id}` : 'cours-vent', autre ? `Cas suivant : ${autre.titre}` : 'Retour au cours'));
      }));
    };
    page.replaceChildren(el('article.large.lecture', null, retourVers(), el('header', null, el('h1', null, c.titre), el('p.doux', null, c.but)), el('p', null, riche(c.contexte)), figure(c.fig, 'Données simulées pour l’exercice.'), etapes));
    etape(0);
  }

  /** Une suite d'exercices l'un après l'autre. `faire(element, fini)` renvoie le bloc à afficher. */
  function serie(titre, type, l, faire, vide) {
    const corps = el('div.etapes'); let i = 0, bons = 0;
    const suite = () => {
      if (i >= l.length) { if (l.length) depot.marquer(type); return void corps.replaceChildren(el('p', null, l.length ? `${pluriel(bons, 'bonne')} ${bons > 1 ? 'réponses' : 'réponse'} sur ${l.length}.` : vide), pied('jouer', 'Retour à aujourd’hui')); }
      let compte = false; const x = l[i++];
      corps.replaceChildren(el('p.doux', null, `${i} sur ${l.length}`), faire(x, (ok) => { if (compte) return; compte = true; bons += ok; corps.append(el('button.principal', { type: 'button', onclick: suite }, i < l.length ? 'Suivant' : 'Terminer')); }));
      scrollTo({ top: 0 });
    };
    page.replaceChildren(el('div.large.lecture', null, el('nav.retour-cours', { 'aria-label': 'Retour' }, el('a', { href: '#jouer' }, 'Aujourd’hui')), el('header', null, el('h1', null, titre)), corps)); suite();
  }
  function reviser() {
    const toutes = fiches(), posable = (q) => q.cours ? q : question(q, toutes);
    serie('Révision', 'revision', melanger(dues()).map(posable).filter(Boolean).slice(0, 12), (q, fin) => {
      if (q.cours) { const d = dossiers.find((x) => x.id === q.cours); return el('div', null, el('p.doux', null, el('a', { href: `#dossier-${d.id}` }, d.titre)), controle(q, 0, fin)); }
      const f = q.f, x = [f.an != null && annee(f), f.x].filter(Boolean).join('. ') || f.s;
      return el('div', null, el('p.doux', null, f.an != null ? 'En quelle année ?' : f.force != null ? 'À quelle force Beaufort ?' : f.ex ? 'En anglais ?' : f.faux ? '' : 'Quel est le terme ?'),
        interroger(q.enonce, q.choix.map((c) => [c, c === q.bonne, x]), 0, (ok) => { depot.noter(f.id, ok); fin(ok); }, true));
    }, 'Rien à revoir aujourd’hui.');
  }
  function calculs() {
    const rang = (k) => { const m = mem()['calc-' + k]; return !m ? 1 : m.du <= jour() ? 0 : 2 + m.n; };
    serie('Applications numériques', 'calculs', melanger(Object.keys(CALCULS)).sort((a, b) => rang(a) - rang(b)).slice(0, 3), (k, fin) => calcul(k, fin));
  }

  return {
    COURS, avance, prochain, dues, sommaire, etat,
    acquises: (c) => { const l = du(c).flatMap((d) => de(d.id)); return [l.filter((q) => mem()[q.id]?.n >= ACQUIS).length, l.filter((q) => mem()[q.id]).length, l.length]; },
    /** Affiche l'écran correspondant au hash ; renvoie l'onglet actif, ou null si ce n'est pas un écran de cours. */
    ouvrir(h) {
      const i = h.indexOf('-'), type = i < 0 ? h : h.slice(0, i), id = h.slice(i + 1);
      if (h === 'controle') { reviser(); return 'jouer'; }
      if (h === 'calculs') { calculs(); return 'jouer'; }
      if (h === 'cours') sommaire(); else if (type === 'cours' && Object.hasOwn(COURS, id)) sommaire(id);
      else if (type === 'dossier' && dossiers.some((d) => d.id === id)) dossier(id);
      else if (type === 'cas' && CAS.some((c) => c.id === id)) cas(id);
      else return null;
      return 'cours';
    },
  };
}
