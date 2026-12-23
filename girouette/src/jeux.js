// Les six mini-jeux. Chacun reçoit (plateau, p) : p.fiches, p.toutes, p.memoire, p.auj,
// p.repondre(fiche, juste), p.avancer(part, score), p.fin(score, total), p.fini().
import { el, animer, calme } from './dom.js';
import * as M from './moteur.js';
import { FICHES, BEAUFORT } from './contenu.js';
import { sceneBeaufort } from './scenes.js';

const fiche = (id) => FICHES.find((f) => f.id === id);
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, ...enfants) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...enfants); return e; };
const retour = (ok, titre, texte) => el('div.retour', { role: 'status' }, el(ok ? 'b.ok' : 'b.non', null, titre), el('span', null, texte));
const suite = (f, dernier) => el('button.principal', { onclick: f }, dernier ? 'Voir le bilan' : 'Suivant');
const secouer = (e) => { e.classList.remove('secoue'); void e.offsetWidth; e.classList.add('secoue'); };

function rafale(hote, p) {
  const DUREE = 60; let reste = DUREE, bons = 0, faits = 0, gele = false, avant = performance.now();
  let file = M.choisir(p.fiches, p.memoire, p.auj, 60);
  const poser = () => {
    if (!file.length) file = M.melanger(p.fiches);
    let q; do q = M.question(file.shift(), p.toutes); while (!q && file.length);
    if (!q) return p.fin(bons, faits);
    gele = false;
    const f = q.f, titre = f.an != null ? 'En quelle année ?' : f.force != null ? 'Quelle force sur l’échelle de Beaufort ?' : f.ex ? 'Comment le dire en anglais ?' : f.faux ? '' : 'De quoi s’agit-il ?';
    const boutons = q.choix.map((c) => el('button', { onclick: (e) => {
      if (gele) return; gele = true; faits++;
      const ok = c === q.bonne; if (ok) bons++;
      boutons.forEach((b) => { if (b.textContent === q.bonne) b.classList.add('bon'); });
      if (!ok) e.currentTarget.classList.add('mauvais');
      p.repondre(f, ok);
      setTimeout(() => { if (!p.fini()) poser(); }, ok ? 380 : 1900);
    } }, c));
    hote.replaceChildren(el('div.enonce', null, titre && el('small', null, titre), el('p', null, q.enonce)), el('div.choix', null, boutons));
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
    const l = M.paires(p.fiches, p.memoire, p.auj);
    if (!l.length) return p.fin(bons, total);
    let gauche = null, droite = null, reste = l.length; const rates = new Set(); total += l.length;
    const info = el('p.doux', { role: 'status' }, 'Touche un mot, puis ce qui lui correspond.');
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
      if (g.f !== d.f) { rates.add(g.f); secouer(g.b); secouer(d.b); info.textContent = 'Pas ensemble. Essaie encore.'; return; }
      for (const { b } of [g, d]) { b.classList.add('trouve'); b.disabled = true; }
      const ok = !rates.has(g.f); if (ok) bons++;
      p.repondre(g.f, ok);
      info.textContent = `${M.reponse(g.f)} : ${g.f.x || g.f.s}`;
      p.avancer((manche + (l.length - --reste) / l.length) / MANCHES, bons);
      if (!reste) { manche++; hote.append(el('div.bas', null, suite(manche < MANCHES ? jouer : () => p.fin(bons, total), manche >= MANCHES))); }
    };
    const G = M.melanger(l).map((f) => bouton(f, 0, M.reponse(f))), D = M.melanger(l).map((f) => bouton(f, 1, f.s));
    hote.replaceChildren(el('div.paires', null, G.flatMap((g, i) => [g, D[i]])), info);
  };
  jouer();
}

function souffle(hote, p) {
  const l = M.choisir(FICHES.filter((f) => f.force != null), p.memoire, p.auj, 6); let i = 0, points = 0;
  const jouer = () => {
    const f = l[i], sortie = el('output', { for: 'force' }, 'Force 6');
    const curseur = el('input', { type: 'range', id: 'force', min: '0', max: '12', value: '6', 'aria-label': 'Force sur l’échelle de Beaufort', oninput: () => { sortie.textContent = `Force ${curseur.value}`; } });
    const indice = el('button', { onclick: () => indice.replaceWith(el('p.phrase', null, f.s)) }, 'Voir l’indice');
    const bas = el('div.bas', null, indice, el('div.force', null, sortie, curseur), el('button.principal', { onclick: () => {
      const e = Math.abs(+curseur.value - f.force); points += e === 0 ? 2 : e === 1 ? 1 : 0;
      if (e !== 1) p.repondre(f, e === 0);
      i++; p.avancer(i / l.length, points);
      const [nom, vitesse, texte] = BEAUFORT[f.force];
      bas.replaceChildren(retour(e < 2, e === 0 ? 'En plein dans le vent !' : e === 1 ? 'À un cran près.' : `Tu as dit ${curseur.value}.`, el('span', null, el('b', null, `Force ${f.force}, ${nom.toLowerCase()}`), el('br'), `${vitesse}. ${texte}`)), suite(i < l.length ? jouer : () => p.fin(points, l.length * 2, 'points'), i >= l.length));
    } }, 'Valider'));
    hote.replaceChildren(el('h2', null, 'Quelle est la force du vent ?'), el('div.toile.paysage', null, sceneBeaufort(() => f.force)), bas);
  };
  jouer();
}

function isobares(hote, p) {
  const types = ['bas', 'haut', 'fort', M.melanger(['bas', 'haut'])[0], 'fort', 'sud']; let i = 0, bons = 0;
  const jouer = () => {
    const type = types[i], sud = type === 'sud', centre = sud ? (Math.random() < 0.5 ? 'bas' : 'haut') : type, carte = M.creerCarte(Math.random, sud);
    const svg = s('svg', { viewBox: '0 0 100 100', role: 'group', 'aria-label': 'Carte des pressions' });
    const defs = s('defs', {}); svg.append(defs);
    for (const [c, coul] of [[carte.bas, '#3f9fb4'], [carte.haut, '#ffd77a']]) {
      const id = `halo-${coul.slice(1)}`;
      defs.append(s('radialGradient', { id }, s('stop', { offset: 0, 'stop-color': coul }), s('stop', { offset: 1, 'stop-color': coul, 'stop-opacity': 0 })));
      svg.append(s('circle', { cx: c.x * 100, cy: c.y * 100, r: c.r * 210, fill: `url(#${id})` }));
    }
    for (let v = 988; v <= 1036; v += 4) {
      const d = M.isobare(carte, v).map(([a, b]) => `M${(a[0] * 100).toFixed(1)} ${(a[1] * 100).toFixed(1)}L${(b[0] * 100).toFixed(1)} ${(b[1] * 100).toFixed(1)}`).join('');
      if (d) svg.append(s('path', { d, stroke: '#0f2f38', 'stroke-width': v % 20 === 0 ? 0.9 : 0.45, fill: 'none', 'stroke-linecap': 'round' }));
    }
    for (const [c, nom, coul] of [[carte.bas, 'D', '#0a6070'], [carte.haut, 'A', '#a82c13']])
      svg.append(s('text', { x: c.x * 100, y: c.y * 100 - 1.5, fill: coul, style: 'font-size:10px' }, nom), s('text', { x: c.x * 100, y: c.y * 100 + 5, fill: '#0f2f38', style: 'font-size:4.2px' }, String(Math.round(M.pressionEn(carte, c.x, c.y)))));
    const cadre = el('div.toile.carte-meteo', null, svg);
    const bas = el('div.bas'); let repondu = false;
    const repondre = (ok, f, texte) => {
      repondu = true; aide.remove(); if (ok) bons++; i++;
      p.repondre(f, ok); p.avancer(i / types.length, bons);
      const flux = el('canvas', { 'aria-hidden': 'true' }); cadre.append(flux); flux.style.pointerEvents = 'none'; souffler(flux, carte);
      bas.replaceChildren(retour(ok, ok ? 'Bien vu !' : 'Pas tout à fait.', texte), suite(i < types.length ? jouer : () => p.fin(bons, types.length), i >= types.length));
    };
    const cible = (nom, clic, ...dessin) => {
      const g = s('g', { role: 'button', tabindex: 0, 'aria-label': nom }, ...dessin), f = () => { if (!repondu) clic(g); };
      g.addEventListener('click', f); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } });
      svg.append(g); return g;
    };
    let titre;
    if (type === 'fort') {
      titre = 'Où le vent souffle-t-il le plus fort ?';
      const { pts, bon } = M.troisPoints(carte), g = pts.map((q, k) => {
        const rond = s('circle', { cx: q.x * 100, cy: q.y * 100, r: 5.4, fill: '#fff', stroke: '#0f2f38', 'stroke-width': 1 });
        return [rond, cible('Point ' + 'ABC'[k], () => { g[bon][0].setAttribute('fill', '#9be0ae'); if (k !== bon) g[k][0].setAttribute('fill', '#ffb3a0'); repondre(k === bon, fiche('vq-serrees'), 'Le vent est le plus fort là où les isobares sont les plus serrées.'); },
          s('circle', { class: 'cible', cx: q.x * 100, cy: q.y * 100, r: 9, fill: 'transparent' }), rond, s('text', { x: q.x * 100, y: q.y * 100 + 0.3, fill: '#0f2f38' }, 'ABC'[k]))];
      });
    } else {
      titre = sud ? 'Hémisphère sud ! Vers où va le vent ?' : 'Hémisphère nord. Vers où va le vent ?';
      const q = M.pointAutour(carte, centre), vrai = M.ventEn(carte, q.x, q.y), X = q.x * 100, Y = q.y * 100, fleches = [];
      for (const k of M.melanger([0, 1, 2, 3])) {
        const a = vrai + (k * Math.PI) / 2, u = Math.cos(a), v = Math.sin(a), en = (r, t) => `${X + u * r - v * t} ${Y + v * r + u * t}`;
        const trait = s('path', { d: `M${en(4, -1.3)}L${en(11, -1.3)}L${en(11, -4)}L${en(18, 0)}L${en(11, 4)}L${en(11, 1.3)}L${en(4, 1.3)}Z`, fill: '#fff', stroke: '#0f2f38', 'stroke-width': 0.9, 'stroke-linejoin': 'round' });
        fleches[k] = trait;
        const cap = ['droite', 'bas', 'gauche', 'haut'][((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4];
        cible(`Flèche vers ${cap === 'droite' || cap === 'gauche' ? 'la ' : 'le '}${cap}`, () => {
          fleches[0].setAttribute('fill', '#3fbf68'); if (k) trait.setAttribute('fill', '#ff7a5c');
          const sens = (centre === 'bas') !== sud ? 'le sens inverse des aiguilles d’une montre' : 'le sens des aiguilles d’une montre';
          repondre(k === 0, sud ? fiche('v-coriolis') : fiche(centre === 'bas' ? 'vq-dep-nord' : 'vq-anti-nord'),
            `${sud ? 'Dans l’hémisphère sud, tout s’inverse : le' : 'Le'} vent tourne autour ${centre === 'bas' ? 'de la dépression' : 'de l’anticyclone'} dans ${sens}, en ${centre === 'bas' ? 'rentrant un peu vers le centre' : 's’en écartant un peu'}.`);
        }, s('circle', { class: 'cible', cx: X + u * 12, cy: Y + v * 12, r: 8.6, fill: 'transparent' }), trait);
      }
      svg.append(s('circle', { cx: X, cy: Y, r: 2, fill: '#0f2f38' }));
    }
    const aide = el('p.doux', null, type === 'fort' ? 'Touche A, B ou C.' : 'D : dépression, A : anticyclone. Touche une flèche.');
    hote.replaceChildren(el('h2', null, titre), cadre, aide, bas);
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
    c.clearRect(0, 0, l, h); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.lineCap = 'round';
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
    if (pris.length === 7) break;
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
    } }, n === 0 ? 'Avant' : n === poses.length ? 'Après' : 'Entre les deux'));
    poses.forEach((g, n) => {
      if (f) liste.append(lieu(n));
      liste.append(el(dernier?.f === g ? (dernier.ok ? 'li.bon' : 'li.mauvais') : 'li', null, el('b', null, M.annee(g)), el('span', null, g.s)));
    });
    if (f) liste.append(lieu(poses.length));
    const avis = dernier && retour(dernier.ok, dernier.ok ? 'Bien placé !' : `C’était ${M.annee(dernier.f)}.`, dernier.f.x);
    hote.replaceChildren(...[f && el('div.a-placer', null, el('small', null, 'Où ranger cet événement ?'), f.s), avis, liste, !f && el('div.bas', null, suite(() => p.fin(bons, total), true))].filter(Boolean));
    scrollTo({ top: 0 });
  };
  jouer();
}

function motJuste(hote, p) {
  const l = M.choisir(p.toutes.filter(M.composable), p.memoire, p.auj, 6); let i = 0, bons = 0, touche = null;
  const clavier = (e) => { if (p.fini()) return removeEventListener('keydown', clavier); if (!e.ctrlKey && !e.metaKey && !e.altKey) touche?.(e); };
  addEventListener('keydown', clavier);
  const jouer = () => {
    const f = l[i], { avant, mot, apres } = M.mot(f), sol = [...mot], places = sol.map((c, k) => (M.estLettre(c) ? k : -1)).filter((k) => k >= 0);
    let essais = 0, aide = false, fini = false; const mis = []; // indices de tuiles
    let ordre; do ordre = M.melanger(places); while (places.length > 3 && ordre.every((k, n) => sol[k] === sol[places[n]]));
    const cases = el('div.cases', { 'aria-live': 'polite' }), bas = el('div.bas');
    const tuiles = ordre.map((k, n) => el('button', { onclick: () => ajouter(n) }, sol[k].toLowerCase()));
    const lettre = (n) => sol[ordre[n]].toLowerCase();
    const dessiner = () => {
      let rang = 0; const groupes = [[]];
      for (const c of sol) if (c === ' ') groupes.push([]); else groupes.at(-1).push(M.estLettre(c) ? el('b', null, mis[rang] != null ? lettre(mis[rang++]) : (rang++, ' ')) : el('b', { style: 'border:0;width:auto' }, c));
      cases.replaceChildren(...groupes.map((g) => el('span', null, g)));
      tuiles.forEach((b, n) => { b.disabled = fini || mis.includes(n); });
    };
    const ajouter = (n) => { if (fini || mis.includes(n) || mis.length >= places.length) return; mis.push(n); dessiner(); if (mis.length === places.length) verifier(); };
    const verifier = () => {
      const ok = mis.every((n, r) => lettre(n) === sol[places[r]].toLowerCase());
      if (ok) return conclure(!aide && !essais);
      if (++essais > 1) return conclure(false);
      secouer(cases); setTimeout(() => { if (!fini) { mis.length = 0; dessiner(); } }, 420);
    };
    const conclure = (ok) => {
      fini = true; if (ok) bons++; i++;
      p.repondre(f, ok); p.avancer(i / l.length, bons);
      mis.length = 0; const libres = ordre.map((_, n) => n);
      for (const k of places) { const n = libres.findIndex((m) => lettre(m) === sol[k].toLowerCase()); mis.push(libres.splice(n, 1)[0]); }
      dessiner();
      const phrase = f.ex ? avant + mot + apres : mot;
      outils.replaceWith(el('div', { style: 'display:grid;gap:10px' }, retour(ok, f.t, f.x || f.s), p.voix && el('button', { onclick: () => p.voix(phrase) }, 'Écouter la phrase'), suite(i < l.length ? jouer : () => p.fin(bons, l.length), i >= l.length)));
      lettres.remove();
    };
    const lettres = el('div.lettres', null, tuiles);
    const outils = el('div.rangee', null,
      el('button', { onclick: () => { mis.pop(); dessiner(); } }, 'Effacer'),
      el('button', { onclick: () => { // garde le début juste et ajoute la bonne lettre
        aide = true; let r = 0; while (r < mis.length && lettre(mis[r]) === sol[places[r]].toLowerCase()) r++;
        mis.length = r; const n = ordre.findIndex((_, m) => !mis.includes(m) && lettre(m) === sol[places[r]].toLowerCase()); ajouter(n);
      } }, 'Une lettre'));
    touche = (e) => {
      if (fini) return;
      if (e.key === 'Backspace') { mis.pop(); dessiner(); return; }
      const n = ordre.findIndex((_, m) => !mis.includes(m) && lettre(m) === e.key.toLowerCase());
      if (e.key.length === 1 && n >= 0) ajouter(n);
    };
    bas.append(lettres, outils); dessiner();
    hote.replaceChildren(el('div.enonce', null, el('small', null, 'Compose le mot qui manque'), el('p', null, f.s)), f.ex && el('p.phrase', { lang: 'en' }, avant, '……', apres), cases, bas);
  };
  jouer();
}

const art = {
  souffle: '<path d="M4 76h132" stroke="#79cdd6" stroke-width="5"/><path d="M58 76C60 56 64 46 76 36" fill="none" stroke="#ffc83d" stroke-width="8"/><path d="M58 40c4-24 34-32 50-20 18 0 28 10 24 22-12 8-26 4-34 2-14 8-32 6-40-4Z" fill="#8cc152"/><path d="M58 40c18 6 46 6 74 2-12 8-26 4-34 2-14 8-32 6-40-4Z" fill="#4f9a3d"/><path d="M8 22h32M4 38h38M14 54h30" stroke="#fff" stroke-width="4"/>',
  isobares: '<g fill="none" stroke="#0f2f38" stroke-width="3"><ellipse cx="66" cy="42" rx="62" ry="38"/><ellipse cx="62" cy="42" rx="44" ry="27"/><ellipse cx="58" cy="42" rx="27" ry="17"/></g><text x="57" y="50" font-size="24" font-weight="800" text-anchor="middle" fill="#0f2f38">D</text><path d="M96 72c20-4 32-16 34-34l8 2-10-16-12 12 7 1c-3 14-12 24-28 28Z" fill="#c8371b"/>',
  mot: '<g font-size="26" font-weight="800" text-anchor="middle"><g fill="#fff"><rect x="4" y="30" width="30" height="36" rx="6"/><rect x="38" y="30" width="30" height="36" rx="6"/><rect x="106" y="30" width="30" height="36" rx="6"/></g><rect x="74" y="10" width="30" height="36" rx="6" fill="#ffc83d" transform="rotate(12 89 28)"/><g fill="#0f2f38"><text x="19" y="57">w</text><text x="53" y="57">i</text><text x="121" y="57">d</text><text x="89" y="37" transform="rotate(12 89 28)">n</text></g></g>',
  frise: '<path d="M14 42h116" stroke="#0f2f38" stroke-width="5"/><path d="m126 30 14 12-14 12Z" fill="#0f2f38"/><g fill="#fff"><rect x="18" y="4" width="30" height="24" rx="4"/><rect x="88" y="4" width="30" height="24" rx="4"/></g><rect x="53" y="54" width="30" height="24" rx="4" fill="#c8371b"/><path d="M33 28v14M103 28v14M68 42v12" stroke="#0f2f38" stroke-width="4"/><path d="m24 22 9-12 9 12ZM98 22V11h10v11ZM59 72l9-13 9 13Z" fill="#0a6070"/><path d="m59 72 9-13 9 13Z" fill="#fff"/>',
  paires: '<rect x="20" y="12" width="44" height="58" rx="8" fill="#0a6070" transform="rotate(-9 42 41)"/><rect x="76" y="12" width="44" height="58" rx="8" fill="#ffc83d" transform="rotate(9 98 41)"/><path d="M30 46c6-14 18-14 24-6M86 38c6 8 18 8 24-6" fill="none" stroke="#fff" stroke-width="6"/><circle cx="70" cy="41" r="10" fill="#c8371b"/>',
  rafale: '<circle cx="86" cy="46" r="32" fill="#fff"/><path d="M86 46V22a24 24 0 0 1 22 34Z" fill="#c8371b"/><path d="M80 4h12v10H80Z" fill="#ffc83d"/><circle cx="86" cy="46" r="4" fill="#0f2f38"/><path d="M6 30h38M16 46h30M2 62h46" stroke="#79cdd6" stroke-width="5"/>',
};
export const JEUX = {
  souffle: { nom: 'Souffle', but: 'Devine la force du vent', jouer: souffle },
  isobares: { nom: 'Isobares', but: 'Lis la carte météo', jouer: isobares },
  mot: { nom: 'Mot juste', but: 'Compose l’anglais, lettre par lettre', jouer: motJuste },
  frise: { nom: 'Frise', but: 'Range l’histoire dans l’ordre', jouer: frise },
  paires: { nom: 'Paires', but: 'Relie chaque mot à son sens', jouer: paires, sujet: true },
  rafale: { nom: 'Rafale', but: '60 secondes, un maximum de réponses', jouer: rafale, sujet: true },
};
/** Vignette : dessin fixe écrit ici, sans donnée extérieure. */
export function vignette(id) {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 144 84" preserveAspectRatio="xMinYMid meet" stroke-linecap="round" aria-hidden="true">${art[id]}</svg>`;
  return t.content.firstChild;
}
