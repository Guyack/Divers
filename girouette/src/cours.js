// Écrans du cours : sommaire, lecture d'un dossier, questions de contrôle, études de cas.
import { el, unites } from './dom.js';
import { melanger, jour } from './moteur.js';
import { NIVEAUX, DOSSIERS, QUESTIONS, CAS } from './dossiers.js';
import { figure } from './figures.js';

/** « V_{r} » et « s^{-1} » deviennent de vrais indices et exposants. */
export const riche = (t) => unites(t).split(/([_^]\{[^}]*\})/).map((m) => (/^[_^]\{/.test(m) ? el(m[0] === '_' ? 'sub' : 'sup', null, m.slice(2, -1).replace('-', '−')) : m));
const de = (id) => QUESTIONS.filter((q) => q.cours === id);
const lien = (hash, b, etat, texte, fait) => el('li', null, el('a', { href: '#' + hash }, el('b', null, b), el(fait ? 'small.fait' : 'small', null, etat), el('span', null, texte)));

export function creerCours(depot, page) {
  const mem = () => depot.progres.mem;
  const vues = (id) => de(id).filter((q) => mem()[q.id]).length;
  const fini = (id) => vues(id) === de(id).length;
  const dues = () => QUESTIONS.filter((q) => mem()[q.id]?.du <= jour());
  const prochain = () => DOSSIERS.find((d) => !fini(d.id));
  const etat = (d) => (fini(d.id) ? 'Fait' : vues(d.id) ? `${vues(d.id)} sur ${de(d.id).length}` : '');
  const avance = () => { const n = DOSSIERS.filter((d) => fini(d.id)).length, c = CAS.filter((k) => mem()['cas-' + k.id]).length; return `${n} dossier${n > 1 ? 's' : ''} sur ${DOSSIERS.length}, ${c} étude${c > 1 ? 's' : ''} de cas sur ${CAS.length}`; };

  function interroger(q, options, rang, suite) {
    const retour = el('div', { role: 'status' }), b = melanger(options).map((o) => el('button', { type: 'button', onclick: (e) => {
      for (const [i, x] of [...choix.children].entries()) { x.disabled = true; if (ordre[i][1]) x.classList.add('bon'); }
      if (!o[1]) e.currentTarget.classList.add('mauvais');
      const juste = options.find((x) => x[1]);
      retour.replaceChildren(el('div.retour', null, el(o[1] ? 'b.ok' : 'b.non', null, o[1] ? 'Exact' : 'Non'), el('p', null, riche(o[2] ?? juste[2])), !o[1] && o[2] !== juste[2] && el('p', null, riche(juste[2]))));
      suite(o[1]);
    } }, riche(o[0])));
    const ordre = b.map((x) => options.find((o) => riche(o[0]).map((n) => n.textContent ?? n).join('') === x.textContent)), choix = el('div.choix', null, b);
    return el('div.question', null, el('h3', null, rang ? `${rang}. ` : '', riche(q)), choix, retour);
  }
  const controle = (q, rang, suite = () => {}) => interroger(q.s, [[q.t, true, q.x], ...q.faux.map((f) => [f, false, q.x])], rang, (ok) => { depot.noter(q.id, ok); suite(ok); });
  const retourCours = () => el('nav.retour-cours', { 'aria-label': 'Retour' }, el('a', { href: '#cours' }, 'Cours'));
  const pied = (hash, texte) => el('p.suite', null, el('a.principal', { href: '#' + hash }, texte));

  function sommaire() {
    const p = prochain(), n = dues().length;
    page.replaceChildren(el('div.large.lecture', { id: 'sommaire' },
      el('header', null, el('h1', null, 'Le vent, du terrain au modèle'), el('p.doux', null, avance())),
      el('div.actions', null, p && el('a.principal', { href: `#dossier-${p.id}` }, `${vues(p.id) || p !== DOSSIERS[0] ? 'Continuer' : 'Commencer'} : ${p.titre}`), n > 0 && el('a.bouton', { href: '#controle' }, `Réviser ${n} question${n > 1 ? 's' : ''}`)),
      NIVEAUX.map(([k, nom, but]) => el('section', null, el('h2', null, nom), el('p.doux', null, but), el('ol.jeux', null, DOSSIERS.filter((d) => d.niveau === k).map((d) => lien(`dossier-${d.id}`, d.titre, etat(d), d.but, fini(d.id)))))),
      el('section', null, el('h2', null, 'Études de cas'), el('p.doux', null, 'Des données simulées, une situation, des décisions à justifier.'), el('ol.jeux', null, CAS.map((c) => lien(`cas-${c.id}`, c.titre, mem()['cas-' + c.id] ? 'Fait' : '', c.but, true)))),
      el('p.doux.fin-page', null, 'Les questions de contrôle reviennent en révision après 1, 3, 7, 16 puis 35 jours. Les articles cités n’ont été consultés que par leurs résumés et extraits : vérifie dans le texte d’origine avant un usage professionnel.')));
  }

  const BLOCS = {
    h: (t) => el('h2', null, t), p: (t) => el('p', null, riche(t)), l: (l) => el('ul.points', null, l.map((t) => el('li', null, riche(t)))),
    eq: (t, x) => el('div.formule', null, el('p', null, riche(t)), el('p.doux', null, riche(x))), fig: (n, t) => figure(n, t),
  };
  function dossier(id) {
    const i = DOSSIERS.findIndex((d) => d.id === id), d = DOSSIERS[i], apres = DOSSIERS[i + 1], cas = CAS.filter((c) => c.dossiers.includes(id));
    page.replaceChildren(el('article.large.lecture', null, retourCours(),
      el('header', null, el('h1', null, d.titre), el('p.doux', null, d.but)),
      d.corps.map(([t, ...a]) => BLOCS[t](...a)),
      el('section.retenir', null, el('h2', null, 'À retenir'), el('ul.points', null, d.retenir.map((t) => el('li', null, riche(t))))),
      el('section', null, el('h2', null, 'Questions de contrôle'), de(id).map((q, n) => controle(q, n + 1))),
      cas.length > 0 && el('section', null, el('h2', null, 'Mettre en pratique'), el('ul.jeux', null, cas.map((c) => lien(`cas-${c.id}`, c.titre, '', c.but)))),
      el('section.sources', null, el('h2', null, 'Sources'), el('ul.points', null, d.sources.map((x) => el('li', null, Array.isArray(x) ? el('a', { href: x[1], target: '_blank', rel: 'noopener' }, x[0]) : x)))),
      pied(apres ? `dossier-${apres.id}` : 'cours', apres ? `Suite : ${apres.titre}` : 'Retour au cours')));
  }

  function cas(id) {
    const c = CAS.find((k) => k.id === id), etapes = el('div.etapes'); let justes = 0;
    const etape = (i) => {
      const e = c.etapes[i];
      etapes.append(interroger(e.q, e.options, i + 1, (ok) => {
        justes += ok;
        const derniere = i === c.etapes.length - 1, b = el('button.principal', { type: 'button', onclick: () => { b.remove(); etape(i + 1); etapes.lastElementChild.scrollIntoView({ block: 'start' }); } }, 'Étape suivante');
        if (!derniere) return void etapes.append(b);
        depot.noter('cas-' + id, justes === c.etapes.length);
        const autre = CAS.find((k) => !mem()['cas-' + k.id]);
        etapes.append(el('section', null, el('h2', null, 'Bilan'), el('p', null, `${justes} sur ${c.etapes.length}. `, c.bilan), el('ul.jeux', null, c.dossiers.map((k) => DOSSIERS.find((d) => d.id === k)).map((d) => lien(`dossier-${d.id}`, d.titre, etat(d), d.but, fini(d.id))))), pied(autre ? `cas-${autre.id}` : 'cours', autre ? `Cas suivant : ${autre.titre}` : 'Retour au cours'));
      }));
    };
    page.replaceChildren(el('article.large.lecture', null, retourCours(), el('header', null, el('h1', null, c.titre), el('p.doux', null, c.but)), el('p', null, c.contexte), figure(c.fig, 'Données simulées pour l’exercice.'), etapes));
    etape(0);
  }

  function reviser() {
    const l = melanger(dues()).slice(0, 10), corps = el('div.etapes'); let i = 0, bons = 0;
    const suite = () => {
      if (i >= l.length) return void corps.replaceChildren(el('p', null, l.length ? `${bons} bonne${bons > 1 ? 's' : ''} réponse${bons > 1 ? 's' : ''} sur ${l.length}.` : 'Aucune question à revoir aujourd’hui.'), pied('cours', 'Retour au cours'));
      const q = l[i++], d = DOSSIERS.find((x) => x.id === q.cours);
      corps.replaceChildren(el('p.doux', null, `${i} sur ${l.length}, `, el('a', { href: `#dossier-${d.id}` }, d.titre)), controle(q, 0, (ok) => { bons += ok; corps.append(el('button.principal', { type: 'button', onclick: suite }, i < l.length ? 'Question suivante' : 'Terminer')); }));
    };
    page.replaceChildren(el('div.large.lecture', null, retourCours(), el('header', null, el('h1', null, 'Révision')), corps)); suite();
  }

  return {
    avance, prochain, dues, sommaire,
    /** Affiche l'écran correspondant au hash ; renvoie false si ce n'est pas un écran du cours. */
    ouvrir(h) {
      const [type, id] = [h.split('-')[0], h.slice(h.indexOf('-') + 1)];
      if (h === 'cours') sommaire(); else if (h === 'controle') reviser();
      else if (type === 'dossier' && DOSSIERS.some((d) => d.id === id)) dossier(id);
      else if (type === 'cas' && CAS.some((c) => c.id === id)) cas(id);
      else return false;
      return true;
    },
  };
}
