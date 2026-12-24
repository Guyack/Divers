// Les six mini-jeux. Chacun reçoit (plateau, p) : p.fiches, p.toutes, p.memoire, p.auj,
// p.repondre(fiche, juste), p.avancer(part, score), p.fin(score, total), p.fini().
import { el, animer, calme, estNuit } from './dom.js';
import * as M from './moteur.js';
import { FICHES, BEAUFORT } from './contenu.js';
import { sceneMer } from './scenes.js';

const fiche = (id) => FICHES.find((f) => f.id === id);
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, ...enfants) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...enfants); return e; };
const retour = (ok, titre, texte) => el('div.retour', { role: 'status' }, el(ok ? 'b.ok' : 'b.non', null, titre), el('span', null, texte));
const suite = (f, dernier) => el('button.principal', { onclick: f }, dernier ? 'Voir le bilan' : 'Suivant');

function rafale(hote, p) {
  const DUREE = 60; let reste = DUREE, bons = 0, faits = 0, gele = false, avant = performance.now();
  let file = M.choisir(p.fiches, p.memoire, p.auj, 60);
  const poser = () => {
    if (!file.length) file = M.melanger(p.fiches);
    let q; do q = M.question(file.shift(), p.toutes); while (!q && file.length);
    if (!q) return p.fin(bons, faits);
    gele = false;
    const f = q.f, titre = f.an != null ? 'En quelle année ?' : f.force != null ? 'À quelle force Beaufort ?' : f.ex ? 'En anglais ?' : f.faux ? '' : 'Quel est le terme ?';
    const boutons = q.choix.map((c) => el('button', { onclick: (e) => {
      if (gele) return; gele = true; faits++;
      const ok = c === q.bonne; if (ok) bons++;
      boutons.forEach((b, i) => { if (q.choix[i] === q.bonne) b.classList.add('bon'); });
      if (!ok) e.currentTarget.classList.add('mauvais');
      p.repondre(f, ok);
      setTimeout(() => { if (!p.fini()) poser(); }, ok ? 380 : 1900);
    } }, c));
    hote.replaceChildren(el('div.enonce', null, titre && el('p.doux', null, titre), el('p.lettre', null, q.enonce)), el('div.choix', null, boutons));
  };
  poser();
  const tic = (ms) => {
    if (p.fini()) return;
    if (!gele) reste -= Math.min(0.25, Math.max(0, (ms - avant) / 1000)); // le temps s'arrête pendant la correction et en arrière-plan
    avant = ms; p.avancer(reste / DUREE, Math.ceil(Math.max(0, reste)) + ' s');
    if (reste <= 0) return p.fin(bons, faits);
    requestAnimationFrame(tic);
  };
  requestAnimationFrame(tic);
}

function paires(hote, p) {
  const MANCHES = 2; let manche = 0, bons = 0, total = 0;
  const jouer = () => {
    const tirage = M.paires(p.fiches, p.memoire, p.auj, 7), l = tirage.slice(0, 5), intrus = tirage.slice(5);
    if (!l.length) return p.fin(bons, total);
    let gauche = null, droite = null, reste = l.length; const rates = new Set(); total += l.length;
    const info = el('p.doux', { role: 'status' }, intrus.length > 1 ? 'Associe les deux colonnes. Deux propositions à droite sont de trop.' : 'Associe les deux colonnes.');
    const bouton = (f, cote, texte) => {
      const b = el('button', { 'aria-pressed': 'false', onclick: () => {
        if (b.classList.contains('trouve')) return;
        const autre = cote ? droite : gauche; autre?.b.setAttribute('aria-pressed', 'false');
        const choisi = autre?.b === b ? null : { f, b };
        if (cote) droite = choisi; else gauche = choisi;
        if (choisi) b.setAttribute('aria-pressed', 'true');
        if (gauche && droite) comparer();
      } }, texte);
      return b;
    };
    const comparer = () => {
      const g = gauche, d = droite; gauche = droite = null;
      for (const { b } of [g, d]) b.setAttribute('aria-pressed', 'false');
      if (g.f !== d.f) { rates.add(g.f); info.textContent = 'Non.'; return; }
      for (const { b } of [g, d]) { b.classList.add('trouve'); b.disabled = true; }
      const ok = !rates.has(g.f); if (ok) bons++;
      p.repondre(g.f, ok);
      info.textContent = `${M.reponse(g.f)} : ${g.f.x || g.f.s}`;
      p.avancer((manche + (l.length - --reste) / l.length) / MANCHES, bons);
      if (!reste) { manche++; for (const b of D) b.disabled = true; hote.append(el('div.bas', null, suite(manche < MANCHES ? jouer : () => p.fin(bons, total), manche >= MANCHES))); }
    };
    const G = M.melanger(l).map((f) => bouton(f, 0, M.reponse(f))), D = M.melanger(tirage).map((f) => bouton(f, 1, f.s));
    hote.replaceChildren(info, el('div.paires', null, el('div', null, G), el('div', null, D)));
  };
  jouer();
}

function souffle(hote, p) {
  const l = M.choisir(FICHES.filter((f) => f.force != null), p.memoire, p.auj, 6); let i = 0, points = 0;
  const jouer = () => {
    const f = l[i], [nom, vitesse, noeuds, vagues, terre, mer] = BEAUFORT[f.force], sortie = el('output', { for: 'force' }, 'Force 6');
    const curseur = el('input', { type: 'range', id: 'force', min: '0', max: '12', value: '6', 'aria-label': 'Force Beaufort', oninput: () => { sortie.textContent = `Force ${curseur.value}`; } });
    const indice = el('button.discret', { onclick: () => indice.replaceWith(el('p.doux', null, mer)) }, 'Lire la description officielle');
    const bas = el('div.bas', null, indice, el('div.force', null, sortie, curseur, el('div.graduation', { 'aria-hidden': 'true' }, [0, 2, 4, 6, 8, 10, 12].map((n) => el('span', null, String(n))))), el('button.principal', { onclick: () => {
      const e = Math.abs(+curseur.value - f.force); points += e === 0 ? 2 : e === 1 ? 1 : 0;
      if (e !== 1) p.repondre(f, e === 0);
      i++; p.avancer(i / l.length, points);
      bas.replaceChildren(retour(e < 2, e === 0 ? 'Exact.' : e === 1 ? `À un degré près : tu as répondu ${curseur.value}.` : `Non, tu as répondu ${curseur.value}.`,
        el('span', null, el('b', null, `Force ${f.force}, ${nom.toLowerCase()}`), el('br'), `${noeuds}, ${vitesse}. Vagues au large : ${vagues ? `environ ${String(vagues).replace('.', ',')} m` : 'aucune'}.`, el('br'), `En mer : ${mer}`, el('br'), `À terre : ${terre}`)),
        suite(i < l.length ? jouer : () => p.fin(points, l.length * 2, 'points'), i >= l.length));
    } }, 'Valider'));
    hote.replaceChildren(el('h2', null, 'Estime la force du vent'), el('div.toile.mer', null, sceneMer(() => f.force)), el('p.doux', null, 'Le chalutier mesure 20 m.'), bas);
  };
  jouer();
}

function isobares(hote, p) {
  const types = [...M.melanger(['bas', 'haut']), 'fort', 'barbule', 'barbule', 'sud']; let i = 0, bons = 0;
  const jouer = () => {
    if (types[i] === 'barbule') return lireBarbule();
    const type = types[i], sud = type === 'sud', centre = sud ? (Math.random() < 0.5 ? 'bas' : 'haut') : type, carte = M.creerCarte(Math.random, sud);
    const svg = s('svg', { viewBox: '0 0 100 100', role: 'group', 'aria-label': 'Carte des pressions' });
    for (let v = 988; v <= 1036; v += 4) {
      const d = M.isobare(carte, v).map(([a, b]) => `M${(a[0] * 100).toFixed(1)} ${(a[1] * 100).toFixed(1)}L${(b[0] * 100).toFixed(1)} ${(b[1] * 100).toFixed(1)}`).join('');
      if (d) svg.append(s('path', { d, class: v % 20 === 0 ? 'iso forte' : 'iso' }));
    }
    for (const [c, nom] of [[carte.bas, 'D'], [carte.haut, 'A']])
      svg.append(s('text', { x: c.x * 100, y: c.y * 100 - 1.5, style: 'font:500 10px Newsreader,serif' }, nom), s('text', { x: c.x * 100, y: c.y * 100 + 5, style: 'font-size:3.8px;font-weight:500' }, String(Math.round(M.pressionEn(carte, c.x, c.y)))));
    const cadre = el('div.toile.carte-meteo', null, svg);
    const bas = el('div.bas'); let repondu = false;
    const repondre = (ok, f, texte) => {
      repondu = true; aide.remove(); if (ok) bons++; i++;
      p.repondre(f, ok); p.avancer(i / types.length, bons);
      const flux = el('canvas', { 'aria-hidden': 'true' }); cadre.append(flux); flux.style.pointerEvents = 'none'; souffler(flux, carte);
      bas.replaceChildren(retour(ok, ok ? 'Exact.' : 'Non.', texte), suite(i < types.length ? jouer : () => p.fin(bons, types.length), i >= types.length));
    };
    const cible = (nom, clic, ...dessin) => {
      const g = s('g', { role: 'button', tabindex: 0, 'aria-label': nom }, ...dessin), f = () => { if (!repondu) clic(g); };
      g.addEventListener('click', f); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } });
      svg.append(g); return g;
    };
    let titre;
    if (type === 'fort') {
      titre = 'Où le vent est-il le plus fort ?';
      const { pts, bon } = M.troisPoints(carte), g = pts.map((q, k) => {
        const rond = s('circle', { cx: q.x * 100, cy: q.y * 100, r: 5, class: 'pt' });
        return [rond, cible('Point ' + '123'[k], () => { g[bon][0].classList.add('vrai'); if (k !== bon) g[k][0].classList.add('faux'); repondre(k === bon, fiche('vq-serrees'), 'Le vent est le plus fort là où les isobares sont les plus serrées : la force du gradient de pression y est maximale.'); },
          s('circle', { class: 'cible', cx: q.x * 100, cy: q.y * 100, r: 9, fill: 'transparent' }), rond, s('text', { x: q.x * 100, y: q.y * 100 + 0.3 }, '123'[k]))];
      });
    } else {
      titre = sud ? 'Hémisphère sud : direction du vent en ce point ?' : 'Hémisphère nord : direction du vent en ce point ?';
      const q = M.pointAutour(carte, centre), vrai = M.ventEn(carte, q.x, q.y), X = q.x * 100, Y = q.y * 100, fleches = [];
      for (const k of M.melanger([0, 1, 2, 3])) {
        const a = vrai + (k * Math.PI) / 2, u = Math.cos(a), v = Math.sin(a), en = (r, t) => `${X + u * r - v * t} ${Y + v * r + u * t}`;
        const trait = s('path', { d: `M${en(4, -0.6)}L${en(12, -0.6)}L${en(12, -2.8)}L${en(18, 0)}L${en(12, 2.8)}L${en(12, 0.6)}L${en(4, 0.6)}Z`, class: 'pt', 'stroke-linejoin': 'round' });
        fleches[k] = trait;
        const cap = ['droite', 'bas', 'gauche', 'haut'][((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4];
        cible(`Flèche vers ${cap === 'droite' || cap === 'gauche' ? 'la ' : 'le '}${cap}`, () => {
          fleches[0].classList.add('vrai'); if (k) trait.classList.add('faux');
          const sens = (centre === 'bas') !== sud ? 'le sens inverse des aiguilles d’une montre' : 'le sens des aiguilles d’une montre';
          repondre(k === 0, sud ? fiche('v-coriolis') : fiche(centre === 'bas' ? 'vq-dep-nord' : 'vq-anti-nord'),
            `${sud ? 'Dans l’hémisphère sud, tout s’inverse : le' : 'Le'} vent tourne autour ${centre === 'bas' ? 'de la dépression' : 'de l’anticyclone'} dans ${sens}, en ${centre === 'bas' ? 'rentrant un peu vers le centre' : 's’en écartant un peu'}.`);
        }, s('circle', { class: 'cible', cx: X + u * 12, cy: Y + v * 12, r: 8.6, fill: 'transparent' }), trait);
      }
      svg.append(s('circle', { cx: X, cy: Y, r: 1.6, fill: 'currentColor' }));
    }
    const aide = el('p.doux', null, type === 'fort' ? 'Isobares tous les 4 hPa. Choisis un des trois points.' : 'Vent près du sol, frottement compris. Choisis une flèche.');
    hote.replaceChildren(el('h2', null, titre), cadre, aide, bas);
  };
  // Barbules : la hampe va vers l'origine du vent, les traits sont du côté des basses pressions.
  const lireBarbule = () => {
    const cap = Math.floor(Math.random() * 8), v = 5 * (2 + Math.floor(Math.random() * 14)), rad = (cap * Math.PI) / 4;
    const o = [Math.sin(rad), -Math.cos(rad)], cote = [-o[1], o[0]], en = (d, e) => `${(50 + o[0] * d + cote[0] * e).toFixed(2)} ${(50 + o[1] * d + cote[1] * e).toFixed(2)}`;
    const { fanions, grandes, petites } = M.barbules(v); let d = 36, trace = `M${en(3, 0)}L${en(36, 0)}`, pleins = '';
    for (let k = 0; k < fanions; k++) { pleins += `M${en(d, 0)}L${en(d, 14)}L${en(d - 6, 0)}Z`; d -= 8; }
    for (let k = 0; k < grandes; k++) { trace += `M${en(d, 0)}L${en(d + 4, 14)}`; d -= 5; }
    if (petites) { if (!fanions && !grandes) d -= 5; trace += `M${en(d, 0)}L${en(d + 2, 7)}`; }
    const svg = s('svg', { viewBox: '0 0 100 100', role: 'img', 'aria-label': 'Symbole de vent à une station' }, s('path', { class: 'iso', d: 'M50 6V94M6 50H94' }), s('text', { x: 54, y: 7 }, 'N'),
      s('path', { d: trace, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.3 }), s('path', { d: pleins, fill: 'currentColor' }), s('circle', { class: 'pt', cx: 50, cy: 50, r: 3 }));
    const nom = (k, w) => `${M.CAPS[(k + 8) % 8]}, ${w} nœuds`.replace(/^./, (c) => c.toUpperCase()), w = v + (v % 10 ? 5 : -5), bonne = nom(cap, v), bas = el('div.bas');
    const propositions = M.melanger([bonne, nom(cap + 4, v), nom(cap, w), nom(cap + 4, w)]), boutons = propositions.map((t) => el('button', { onclick: (e) => {
      const ok = t === bonne; if (ok) bons++; i++;
      for (const [k, b] of boutons.entries()) { b.disabled = true; if (propositions[k] === bonne) b.classList.add('bon'); } if (!ok) e.currentTarget.classList.add('mauvais');
      p.repondre(fiche('vq-barbule'), ok); p.avancer(i / types.length, bons);
      bas.replaceChildren(retour(ok, ok ? 'Exact.' : 'Non.', 'La hampe pointe vers l’origine du vent. Fanion : 50 nœuds, grande barbule : 10, petite : 5.'), suite(i < types.length ? jouer : () => p.fin(bons, types.length), i >= types.length));
      bas.scrollIntoView({ block: 'nearest' });
    } }, t));
    hote.replaceChildren(el('h2', null, 'Quel vent indique cette station ?'), el('div.toile.carte-meteo', { style: 'width:min(100%,34vh);min-width:210px' }, svg), el('div.choix', null, boutons), bas);
  };
  jouer();
}
/** Après la réponse, des filets d'air suivent le vrai vent sur la carte. */
function souffler(canvas, carte) {
  const grains = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), age: Math.random() * 2, tr: [] }));
  const avancer = (g, dt) => {
    g.age += dt;
    if (g.age > 2.4 || g.x < 0 || g.x > 1 || g.y < 0 || g.y > 1) Object.assign(g, { x: Math.random(), y: Math.random(), age: 0, tr: [] });
    const a = M.ventEn(carte, g.x, g.y), v = Math.min(0.32, M.forceEn(carte, g.x, g.y) * 0.0028);
    g.x += Math.cos(a) * v * dt; g.y += Math.sin(a) * v * dt; g.tr.push([g.x, g.y]); if (g.tr.length > 16) g.tr.shift();
  };
  if (calme()) for (let k = 0; k < 16; k++) grains.forEach((g) => avancer(g, 0.03));
  animer(canvas, (c, l, h, t, dt) => {
    c.clearRect(0, 0, l, h); c.strokeStyle = estNuit() ? '#f3f8f4' : '#12383a'; c.lineWidth = 1.3; c.lineCap = 'round';
    for (const g of grains) {
      if (dt) avancer(g, dt);
      c.globalAlpha = Math.min(1, g.age * 2, (2.4 - g.age) * 2) * 0.9; c.beginPath(); g.tr.forEach(([x, y]) => c.lineTo(x * l, y * h)); c.stroke();
    }
    c.globalAlpha = 1;
  });
}

function frise(hote, p) {
  const pris = [];
  for (const f of M.choisir(p.toutes.filter((f) => f.an != null), p.memoire, p.auj, 999)) {
    if (pris.every((g) => Math.abs(g.an - f.an) > 12)) pris.push(f);
    if (pris.length === 8) break;
  }
  const poses = [pris.pop()], total = pris.length; let bons = 0;
  const jouer = (dernier) => {
    const f = pris[0];
    const liste = el('ul.frise');
    const lieu = (n) => el('li.place', null, el('button', { onclick: () => {
      const ok = (n === 0 || poses[n - 1].an < f.an) && (n === poses.length || poses[n].an > f.an);
      if (ok) bons++;
      p.repondre(f, ok); pris.shift(); poses.push(f); poses.sort((a, b) => a.an - b.an);
      p.avancer(1 - pris.length / total, bons); jouer({ f, ok });
    } }, n === 0 ? 'Avant' : n === poses.length ? 'Après' : 'Entre'));
    poses.forEach((g, n) => {
      if (f) liste.append(lieu(n));
      liste.append(el(dernier?.f === g ? (dernier.ok ? 'li.bon' : 'li.mauvais') : 'li', null, el('b', null, M.annee(g)), el('span', null, g.s)));
    });
    if (f) liste.append(lieu(poses.length));
    const avis = dernier && retour(dernier.ok, `${dernier.ok ? 'Exact' : 'Non'} : ${M.annee(dernier.f)}`, dernier.f.x);
    hote.replaceChildren(...[f && el('div.a-placer', null, el('p.doux', null, 'À situer'), el('p.lettre', null, f.s)), avis, liste, !f && el('div.bas', null, suite(() => p.fin(bons, total), true))].filter(Boolean));
    scrollTo({ top: 0 });
  };
  jouer();
}

function motJuste(hote, p) {
  const l = M.choisir(p.toutes.filter(M.composable), p.memoire, p.auj, 6); let i = 0, bons = 0;
  const jouer = () => {
    const f = l[i], { avant, mot, apres } = M.mot(f); let montre = 1, essais = 0, fini = false;
    const trou = el('span.trou'), avis = el('p.doux', { role: 'status' });
    const dessiner = () => { let n = 0; trou.textContent = [...mot].map((c) => (!M.estLettre(c) || n++ < montre ? c : '·')).join(''); };
    const champ = el('input', { type: 'text', id: 'reponse', lang: 'en', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Le mot manquant, en anglais' });
    const conclure = (ok) => {
      fini = true; if (ok) bons++; i++;
      p.repondre(f, ok); p.avancer(i / l.length, bons);
      trou.textContent = mot; trou.classList.add(ok ? 'plein' : 'manque');
      const bouton = suite(i < l.length ? jouer : () => p.fin(bons, l.length), i >= l.length);
      form.replaceWith(el('div.bas', { style: 'margin-top:0' }, retour(ok, f.t, f.x || f.s), p.voix && el('button', { onclick: () => p.voix(avant + mot + apres) }, 'Écouter la phrase'), bouton)); bouton.focus({ preventScroll: true });
    };
    const lettres = [...mot].filter(M.estLettre).length;
    const form = el('form.saisie', { onsubmit: (e) => {
      e.preventDefault(); if (fini) return;
      const v = M.saisie(champ.value), base = M.saisie(f.t).replace(/^(to|an?) /, ''); if (!v) return champ.focus();
      if (v === M.saisie(mot) || f.aussi?.some((a) => M.saisie(a) === v)) return conclure(!essais && montre === 1);
      if (v.replace(/^(to|an?) /, '') === base) { avis.textContent = 'C’est le bon mot, mais pas la bonne forme pour cette phrase.'; champ.select(); return; }
      if (++essais > 1) return conclure(false);
      avis.textContent = 'Non. Encore un essai.'; champ.select();
    } }, champ, avis, el('div.rangee', null, el('button', { type: 'button', onclick: () => { montre++; if (montre >= lettres) return conclure(false); dessiner(); champ.focus(); } }, 'Révéler une lettre'), el('button.principal', { type: 'submit' }, 'Vérifier')));
    dessiner();
    hote.replaceChildren(el('p.doux', null, f.s), el('p.phrase', { lang: 'en' }, avant, trou, apres), form);
    champ.focus({ preventScroll: true });
  };
  jouer();
}

export const JEUX = {
  souffle: { nom: 'État de la mer', but: 'Estimer la force du vent à vue', jouer: souffle },
  isobares: { nom: 'Isobares', but: 'Lire une carte et ses symboles', jouer: isobares },
  mot: { nom: 'Mot juste', but: 'Retrouver le mot anglais dans sa phrase', jouer: motJuste },
  frise: { nom: 'Chronologie', but: 'Situer sept événements les uns par rapport aux autres', jouer: frise },
  paires: { nom: 'Correspondances', but: 'Associer termes et définitions, avec des intrus', jouer: paires, sujet: true },
  rafale: { nom: 'Rafale', but: 'Répondre juste, en 60 secondes', jouer: rafale, sujet: true },
};
