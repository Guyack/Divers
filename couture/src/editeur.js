// Table à dessin : on tire les points d'une pièce, on tourne ses pinces, on y trace des découpes.
import { dist, lerp, longueur, unitaire } from './geom.js';
import { fmt } from './jupe.js';
import { $, confirmer, esc } from './ecran.js';
import { tracer } from './modele.js';
import { MAX_DECOUPES, MAX_POINTS, bordsPince, cleDe, contourDe, direEcart, ecarts, ecartsManche, estForme, ligneDecoupe, lies, lireSur, lieuSur, modelesDecoupe, nomBord, nomDecoupe, pincesDe, placerPoint, pointsDe, remede, vide } from './libre.js';

const OUTILS = { points: 'Points', pinces: 'Pinces', decoupes: 'Découpes' };
const AIDE = {
  points: 'Tirez un point. Touchez une ligne pour en ajouter un.',
  pinces: 'Tirez l’ouverture d’une pince le long du bord, ou sa pointe.',
  decoupes: 'Choisissez une découpe, ou tracez-la d’un bord à l’autre.',
  verrou: 'Tirez un point. Les bords en pointillé sont cousus à l’encolure : ils ne bougent pas.',
};
const AXES = { manche: ['Vers le devant', 'devant', 'dos'], col: ['Vers la droite', 'la droite', 'la gauche'], pied: ['Vers la droite', 'la droite', 'la gauche'], revers: ['Vers la droite', 'la droite', 'la gauche'] };
/** Un dessous de manche est vu de l'extérieur : son dos est à droite. */
const axes = (o) => (o.zone === 'manche' && o.dos ? ['Vers le dos', 'dos', 'devant'] : AXES[o.zone]);
const SANS_POINT = 'Pas ici : la ligne sortirait de la pièce ou croiserait une pince.';
const RIEN = { points: [], pinces: [], decoupes: [] };

/** hote : { etat(), patron(), changer(maj), retenir(cle, avant, clavier), defaire(), peutDefaire(), tourner(dos), basculer(oui) } */
export function monterEditeur(hote) {
  let ouvert = false, outil = 'points', piece = null, choix = null, ensemble = true, zoom = 1, cadre = null, prise = null, prises = [], message = '', trait = null;
  const table = $('table'), libre = () => hote.etat().libre, demi = () => hote.patron().dessin.find((q) => cle(q) === piece) ?? hote.patron().demis[0], cle = (q) => q.zone + (q.dos ? '.dos' : '.devant');
  const demis = () => hote.patron().dessin;
  /** Coutures à rattraper ; seuil nul : toutes, avec leur écart exact. */
  const tousEcarts = (seuil) => { const { demis: d, manche, params } = hote.patron(); return [...ecarts(d, seuil), ...ecartsManche(manche, params, seuil)]; };
  const mobile = (b) => !['milieu', 'fente'].includes(b.nom) && !b.verrou, outils = (q) => Object.keys(OUTILS).filter((k) => k === 'points' || !estForme(q.zone) || (q.zone === 'manche' && k === 'decoupes'));

  // Tracé d'origine, gardé tant que les autres réglages ne changent pas.
  let vu = '', origine = null;
  const source = () => { const e = { ...hote.etat(), libre: null, pincements: [] }, k = JSON.stringify(e); if (k !== vu) { vu = k; origine = tracer(e); } return origine.dessin.find((q) => cle(q) === cle(demi())); };

  /** Essaie un dessin ; s'il rend une pièce incousable, on garde le précédent. */
  function essayer(maj, valable = () => true) {
    const avant = libre(), refus = () => hote.patron().dessin.filter((q) => q.refus).length, n = refus();
    hote.changer({ libre: { ...avant, ...maj } });
    if (refus() <= n && valable()) return true;
    hote.changer({ libre: avant });
    return false;
  }
  function agir(nom, maj, valable, clavier) {
    const avant = { libre: libre() }, ok = essayer(maj, valable);
    if (ok) hote.retenir('libre.' + nom, avant, clavier);
    message = ok ? '' : SANS_POINT;
    peindre();
    return ok;
  }

  // ---- Cadrage ----
  function cadrer() {
    const l = table.clientWidth, h = table.clientHeight, pts = [...contourDe(demi()), ...contourDe(source())], xs = pts.map((v) => v[0]), ys = pts.map((v) => v[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min((l - 58) / (x1 - x0), (h - 52) / (y1 - y0)) * zoom;
    const s = choix?.p && zoom > 1 ? choix.p : [(x0 + x1) / 2, (y0 + y1) / 2];
    cadre = { k, x: l / 2 - s[0] * k, y: h / 2 - s[1] * k, pour: vu };
  }
  const ecran = ([x, y]) => [x * cadre.k + cadre.x, y * cadre.k + cadre.y], plan = (e) => { const r = table.getBoundingClientRect(); return [(e.clientX - r.left - cadre.x) / cadre.k, (e.clientY - r.top - cadre.y) / cadre.k]; };
  const chemin = (pts, ferme) => 'M' + pts.map((v) => ecran(v).map((c) => c.toFixed(1)).join(' ')).join('L') + (ferme ? 'Z' : '');

  // ---- Prises ----
  function lister() {
    const q = demi(), p = hote.patron().params, l = [];
    if (outil === 'points') for (const o of pointsDe(q, p, libre().points)) l.push({ ...o, id: cleDe(o), type: o.coin ? 'coin' : 'courbe' });
    if (outil === 'pinces') for (const d of pincesDe(q)) {
      l.push({ id: `${d.cle}.bord`, type: 'coin', nom: 'Ouverture', p: lerp(d.A, d.B, 0.5), pince: d });
      l.push({ id: `${d.cle}.pointe`, type: 'courbe', nom: 'Pointe', p: d.T, pince: d });
    }
    if (outil === 'decoupes') libre().decoupes.forEach((d, i) => {
      if (d.zone !== q.zone || d.dos !== q.dos) return;
      const g = ligneDecoupe(q, d);
      if (g) for (const [bout, type, nom, v] of [['a', 'coin', 'Début', g.a.X], ['b', 'coin', 'Fin', g.b.X], ['m', 'courbe', 'Courbe', g.milieu]]) l.push({ id: `d${i}.${bout}`, type, nom, p: v, decoupe: i, bout });
    });
    if (outil !== 'points') return l;
    // Trop près d'un coin à cette échelle : le point de courbe attend qu'on zoome, sauf s'il sert déjà.
    const sert = (o) => o.ajoute || cleDe(o) === (choix && choix.zone && cleDe(choix)) || libre().points.some((v) => cleDe(v) === cleDe(o));
    return l.filter((o) => o.coin || zoom >= 6 || sert(o) || l.every((c) => !c.coin || dist(ecran(c.p), ecran(o.p)) > 20));
  }
  const deplacement = (o) => libre().points.find((q) => cleDe(q) === cleDe(o)) ?? { dx: 0, dy: 0 };
  /** Le même point sur les pièces voisines, si on les change ensemble. */
  const suite = (o) => [o, ...(ensemble ? lies(o, demis()).filter((t) => t.zone !== 'jupe' || t.bord !== 'cote' || t.n !== 0 || !demis().find((q) => q.zone === 'jupe').fronce || o.zone === 'jupe') : [])];
  /** Déplace un point (et ses voisins) à partir de la position qu'avait la liste `base`. */
  function pousser(base, o, dx, dy) {
    let l = base;
    for (const t of suite(o)) { const v = base.find((q) => cleDe(q) === cleDe(t)) ?? { dx: 0, dy: 0 }; l = placerPoint(l, t, v.dx + (o.axe ? 0 : t.miroir ? -dx : dx), v.dy + dy); }
    return l;
  }
  const memePince = (o, d) => o.zone === demi().zone && o.dos === demi().dos && `${o.de}.${o.i}` === d.cle;
  const notePince = (d) => { const [de, i] = d.cle.split('.'); return libre().pinces.find((o) => memePince(o, d)) ?? { zone: demi().zone, dos: demi().dos, de, i: +i, dl: 0 }; };
  function poserPince(d, maj) {
    const n = { ...notePince(d), ...maj }, o = pincesDe(source()).find((v) => v.cle === d.cle);
    // Revenue à sa place, la pince redevient celle du tracé.
    if (n.bord && n.bord === o?.bord && Math.abs(n.t - o.t) * o.longueurBord < 0.6) { delete n.bord; delete n.t; }
    return { pinces: [...libre().pinces.filter((v) => !memePince(v, d)), ...(n.bord || Math.abs(n.dl) > 0.05 ? [n] : [])] };
  }
  /** Endroit le plus proche sur les bords permis, à distance des coins. */
  function auBord(q, bords, v, marge) {
    let r = null;
    for (const b of q.bords) if (bords.includes(b.nom)) { const o = lireSur(b, v), l = b.segs.reduce((s, g) => s + longueur(g), 0), m = Math.min(0.45, marge / l); if (!r || o.d < r.d) r = { d: o.d, bord: b.nom, t: Math.min(1 - m, Math.max(m, o.t)) }; }
    return r;
  }
  const pourDecoupe = () => (outils(demi()).includes('decoupes') ? demi().bords.map((b) => b.nom).filter((n) => n !== 'fente') : []);
  const tient = (i) => () => !!hote.patron().decoupes[i];

  // ---- Affichage ----
  function peindre() {
    if (!ouvert) return;
    const q = demi(), patron = hote.patron();
    piece = cle(q);
    if (!outils(q).includes(outil)) { outil = 'points'; choix = null; }
    document.documentElement.style.setProperty('--barres', `${table.offsetTop}px`);
    const o = source();
    if (cadre && cadre.pour !== vu && !prise && !feuille) { cadre = null; zoom = 1; }
    if (!cadre) cadrer();
    prises = lister();
    choix = prises.find((o) => o.id === choix?.id) ?? null;
    const zones = new Set(demis().map((d) => d.zone)), deux = zones.has('corsage');
    $('pieces-ed').innerHTML = demis().map((d) => `<button type="button" data-piece="${cle(d)}" aria-pressed="${cle(d) === piece}">${{ manche: d.dos ? 'Dessous de manche' : hote.patron().manche?.sous ? 'Dessus de manche' : 'Manche', col: hote.patron().params.col === 'capuche' ? 'Capuche' : 'Col', pied: 'Col', revers: 'Revers' }[d.zone] ?? (deux ? `${d.zone === 'corsage' ? 'Haut' : 'Bas'} ${d.dos ? 'dos' : 'devant'}` : d.dos ? 'Dos' : 'Devant')}</button>`).join('');
    $('outils-ed').innerHTML = Object.entries(OUTILS).map(([k, n]) => `<button type="button" data-outil-ed="${k}" aria-pressed="${k === outil}"${outils(q).includes(k) ? '' : ' disabled'}>${n}</button>`).join('');
    const pas = 10 * cadre.k, l = table.clientWidth, h = table.clientHeight, S = (c, d, x = '') => `<path class="${c}" d="${d}" ${x}/>`, modifie = libre().points.length || libre().pinces.length;
    const quad = [];
    for (let x = ((cadre.x % pas) + pas) % pas; x < l; x += pas) quad.push(`M${x.toFixed(1)} 0V${h}`);
    for (let y = ((cadre.y % pas) + pas) % pas; y < h; y += pas) quad.push(`M0 ${y.toFixed(1)}H${l}`);
    const lignes = libre().decoupes.flatMap((d, i) => { const g = d.zone === q.zone && d.dos === q.dos && ligneDecoupe(q, d); return g ? [S(`decoupe${choix?.decoupe === i ? ' choisie' : ''}`, chemin([...(g.a.pince ? [g.a.pince.A, g.a.pince.T] : []), ...g.pts, ...(g.b.pince ? [g.b.pince.T, g.b.pince.A] : [])]))] : []; });
    $('trace').innerHTML = S('quad', quad.join('')) + S('piece', chemin(contourDe(q), true)) + (modifie ? S('avant', chemin(contourDe(o), true)) : '')
      + (q.losanges ?? []).map((v) => S('pince', chemin([v.haut, v.droite, v.bas, v.gauche], true))).join('') + lignes.join('') + q.bords.filter((b) => b.verrou).map((b) => S('verrou', chemin(b.segs.flat()))).join('')
      + (trait ? S('decoupe choisie', chemin([trait.X, trait.fin])) : '');
    // Les boutons déjà posés restent en place, pour garder la main et le clavier.
    const la = new Map([...$('prises').children].map((e) => [e.dataset.id, e]));
    for (const p of prises) {
      let e = la.get(p.id);
      if (!e) { e = document.createElement('button'); e.type = 'button'; e.dataset.id = p.id; e.innerHTML = '<i></i><span></span>'; $('prises').append(e); }
      la.delete(p.id);
      const [x, y] = ecran(p.p);
      e.className = `prise ${p.type}${p.id === choix?.id ? ' choisie' : ''}${x + 50 + p.nom.length * 7.6 > l && x > 50 + p.nom.length * 7.6 ? ' gauche' : ''}`;
      e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      e.lastChild.textContent = p.nom; e.setAttribute('aria-label', dire(p)); e.setAttribute('aria-pressed', p.id === choix?.id);
    }
    for (const e of la.values()) e.remove();
    ficher(patron);
  }
  const genre = () => (outil === 'pinces' ? 'Pince, ' : 'Découpe, ');
  const cm = (v) => `${fmt(Math.abs(v), 2)} cm`;
  function dire(o) {
    if (outil !== 'points') return genre() + o.nom.toLowerCase() + (o.pince ? `, ${nomBord(o.pince.bord).toLowerCase()}` : '');
    const { dx, dy } = deplacement(o), [, plus, moins] = axes(o) ?? [0, 'le côté', 'le milieu'], vers = o.zone === 'manche' ? 'vers le ' : 'vers ', l = [dx && `${cm(dx)} ${vers}${dx > 0 ? plus : moins}`, dy && `${cm(dy)} plus ${dy > 0 ? 'bas' : 'haut'}`].filter(Boolean);
    return `${o.nom}${l.length ? `, ${l.join(', ')}` : ''}`;
  }

  function ficher(patron) {
    const q = demi(), champ = (id, nom, v, pas = 0.25) => `<label for="${id}">${nom}<input type="number" inputmode="decimal" id="${id}" step="${pas}" value="${+v.toFixed(2)}"></label>`;
    let html = '';
    if (outil === 'points') {
      if (choix) { const { dx, dy } = deplacement(choix); html = `<strong>${esc(choix.nom)}</strong><div class="cotes">${choix.axe ? '' : champ('ed-dx', axes(q)?.[0] ?? 'Vers le côté', dx)}${champ('ed-dy', 'Vers le bas', dy)}${choix.ajoute ? '<button type="button" data-ed="retirer">Retirer</button>' : dx || dy ? '<button type="button" data-ed="remettre">Remettre</button>' : ''}</div>`; }
      if (q.zone === 'manche' && !choix) { const M = patron.manche, [t, E] = [M.tete, M.emmanchure].map((v) => v[0] + v[1]); html += `<strong>Tête ${fmt(t)} cm, emmanchure ${fmt(E)} cm</strong><p>${t < E ? 'Il manque' : patron.params.manche === 'ballon' || t > E * 1.09 ? 'À froncer :' : 'Embu à répartir :'} ${fmt(Math.abs(t - E))} cm. Largeur au bras : ${fmt(M.W)} cm.</p>`; }
      if (!estForme(q.zone) || q.zone === 'manche') html += `<label class="coche"><input type="checkbox" id="ed-ensemble"${ensemble ? ' checked' : ''}>Bouger ensemble les deux côtés d'une couture</label>`;
    } else if (outil === 'pinces') {
      if (!pincesDe(q).length) html = '<strong>Pas de pince à tourner sur cette pièce.</strong><p>« Pincer », dans Essayage, en ajoute une en plein tissu.</p>';
      else if (choix) { const d = choix.pince, n = notePince(d); html = `<strong>Pince : ${esc(nomBord(d.bord).toLowerCase())}</strong><p>${fmt(d.profondeur)} cm d’ouverture, ${fmt(d.longueur)} cm de long.</p><div class="cotes">${champ('ed-dl', 'Allonger', n.dl)}${n.bord || n.dl ? '<button type="button" data-ed="remettre">Remettre</button>' : ''}</div>`; }
    } else {
      if (choix) html = `<strong>${esc(nomDecoupe(libre().decoupes[choix.decoupe]))}</strong><div class="cotes"><button type="button" data-ed="droite">Redresser</button><button type="button" data-ed="retirer">Retirer</button></div>`;
      else html = `<div class="modeles">${modelesDecoupe(q, patron.params).map((m) => `<button type="button" data-modele="${m.cle}">${m.nom}</button>`).join('')}</div>`;
    }
    const e = tousEcarts(), refus = patron.dessin.some((d) => d.refus), perdues = libre().decoupes.filter((_, i) => !patron.decoupes[i]).length;
    html += e.map((v, i) => `<p class="ecart"><span>${esc(direEcart(v))}.</span>${v.libre ? '' : `<button type="button" data-egaliser="${i}">Égaliser</button>`}</p>`).join('');
    if (refus) html += '<p class="ecart"><span>Avec ces mesures, le dessin ne tient plus sur une pièce : elle garde son tracé d’origine.</span></p>';
    if (perdues) html += `<p class="ecart"><span>${perdues > 1 ? `${perdues} découpes ne tiennent` : 'Une découpe ne tient'} plus avec ces réglages.</span></p>`;
    if (!vide(libre()) && !choix) html += '<button type="button" id="ed-tout" data-ed="tout">Reprendre le tracé d’origine</button>';
    const signe = outil + piece + (choix?.id ?? '') + html.replace(/ value="[^"]*"/g, '');
    if ($('fiche').dataset.vu !== signe) { const f = document.activeElement?.closest('#fiche') && document.activeElement.id; $('fiche').innerHTML = html; $('fiche').dataset.vu = signe; if (f) $(f)?.focus({ preventScroll: true }); }
    if (choix && outil === 'points') { const v = deplacement(choix); for (const [k, x] of [['ed-dx', v.dx], ['ed-dy', v.dy]]) if ($(k) && document.activeElement !== $(k)) $(k).value = +x.toFixed(2); }
    if (choix?.pince && $('ed-dl') && document.activeElement !== $('ed-dl')) $('ed-dl').value = +notePince(choix.pince).dl.toFixed(2);
    $('msg-ed').textContent = message || (outil === 'points' && q.bords.some((b) => b.verrou) ? AIDE.verrou : AIDE[outil]);
    $('ed-annuler').disabled = !hote.peutDefaire();
  }
  const choisir = (o) => { choix = o; message = ''; peindre(); };

  // ---- Gestes ----
  $('prises').addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.prise') || prise || e.button) return;
    // Les zones à toucher se chevauchent sur un petit écran : le point le plus proche du doigt l'emporte.
    const r = table.getBoundingClientRect(), loin = (q) => dist(ecran(q.p), [e.clientX - r.left, e.clientY - r.top]), o = prises.reduce((m, q) => (loin(q) < loin(m) - 0.5 ? q : m)), b = [...$('prises').children].find((q) => q.dataset.id === o.id);
    e.preventDefault(); e.stopPropagation();
    b.setPointerCapture(e.pointerId); b.focus({ preventScroll: true });
    prise = { o, doigt: e.pointerId, de: plan(e), px: [e.clientX, e.clientY], avant: libre(), base: libre().points, dl: o.pince ? notePince(o.pince).dl : 0 };
    if (o.pince) { // le bord à suivre est celui du tracé sans ce pivot : il ne bouge pas sous le doigt
      const sans = tracer({ ...hote.etat(), libre: { ...libre(), pinces: libre().pinces.filter((v) => !memePince(v, o.pince)), decoupes: [] } });
      prise.rail = sans.demis.find((q) => cle(q) === piece);
    }
    choisir(o);
  });
  $('prises').addEventListener('pointermove', (e) => {
    if (e.pointerId !== prise?.doigt) return;
    if (!prise.bouge && Math.hypot(e.clientX - prise.px[0], e.clientY - prise.px[1]) < 4) return;
    const v = plan(e), d = [v[0] - prise.de[0], v[1] - prise.de[1]], { o } = prise;
    let maj, bon;
    if (outil === 'points') maj = { points: pousser(prise.base, o, d[0], d[1]) };
    else if (o.pince && o.id.endsWith('bord')) { const r = auBord(prise.rail, bordsPince(demi(), hote.patron().params), v, 1.5); maj = poserPince(o.pince, { bord: r.bord, t: r.t }); }
    else if (o.pince) { const u = unitaire(lerp(o.pince.A, o.pince.B, 0.5), o.pince.T); maj = poserPince(o.pince, { dl: Math.round((prise.dl + d[0] * u[0] + d[1] * u[1]) * 10) / 10 }); }
    else { maj = changerDecoupe(o, v); bon = tient(o.decoupe); }
    if (essayer(maj, bon)) { prise.bouge = true; message = ''; } else message = outil === 'points' ? 'Pas plus loin : la pièce se croiserait.' : SANS_POINT;
    peindre();
  });
  const changerDecoupe = (o, v) => ({ decoupes: libre().decoupes.map((c, i) => {
    if (i !== o.decoupe) return c;
    if (o.bout === 'm') { const g = ligneDecoupe(demi(), c), P = g.pts[0], R = g.pts.at(-1), r = (k) => Math.round((v[k] - (P[k] + R[k]) / 2) * 10) / 10; return { ...c, dx: r(0), dy: r(1) }; }
    const { bord, t } = auBord(demi(), pourDecoupe(), v, 2);
    return { ...c, [o.bout]: { bord, t } };
  }) });
  for (const nom of ['pointerup', 'pointercancel', 'lostpointercapture']) $('prises').addEventListener(nom, (e) => {
    if (e.pointerId !== prise?.doigt) return;
    const { bouge, avant } = prise;
    prise = null;
    if (bouge && nom === 'pointercancel') hote.changer({ libre: avant });
    else if (bouge) hote.retenir('libre', { libre: avant });
    const pts = contourDe(demi()).map(ecran), l = table.clientWidth, h = table.clientHeight;
    if (zoom === 1 && pts.some(([x, y]) => x < 8 || y < 8 || x > l - 8 || y > h - 8)) cadre = null;
    peindre();
  });

  // Sur la feuille : glisser déplace la vue, toucher une ligne y ajoute un point, partir d'un bord trace une découpe.
  let feuille = null;
  table.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || feuille || e.button) return;
    const v = plan(e), r = auBord(demi(), outil === 'decoupes' ? pourDecoupe() : demi().bords.filter(mobile).map((b) => b.nom), v, outil === 'decoupes' ? 2 : 1);
    table.setPointerCapture(e.pointerId);
    feuille = { doigt: e.pointerId, px: [e.clientX, e.clientY], x: cadre.x, y: cadre.y, bord: r && r.d * cadre.k < 20 ? r : null };
  });
  table.addEventListener('pointermove', (e) => {
    if (e.pointerId !== feuille?.doigt) return;
    const d = [e.clientX - feuille.px[0], e.clientY - feuille.px[1]];
    if (!feuille.glisse && Math.hypot(...d) < 6) return;
    feuille.glisse = true;
    if (outil === 'decoupes' && feuille.bord) { const b = demi().bords.find((o) => o.nom === feuille.bord.bord), r = auBord(demi(), pourDecoupe(), plan(e), 2); trait = { X: lieuSur(b, feuille.bord.t), fin: r.d * cadre.k < 24 ? lieuSur(demi().bords.find((o) => o.nom === r.bord), r.t) : plan(e), r }; } else { cadre.x = feuille.x + d[0]; cadre.y = feuille.y + d[1]; }
    peindre();
  });
  for (const nom of ['pointerup', 'pointercancel', 'lostpointercapture']) table.addEventListener(nom, (e) => {
    if (e.pointerId !== feuille?.doigt) return;
    const f = feuille, t = trait;
    feuille = trait = null;
    if (nom === 'pointercancel') { peindre(); return; }
    if (t) { if (t.r.d * cadre.k < 24 && dist(t.X, t.fin) > 4) tailler({ zone: demi().zone, dos: demi().dos, a: { bord: f.bord.bord, t: f.bord.t }, b: { bord: t.r.bord, t: t.r.t }, dx: 0, dy: 0 }); else { message = 'Terminez la ligne sur un autre bord.'; peindre(); } return; }
    if (f.glisse || !f.bord || outil !== 'points') { if (!f.glisse) choisir(null); return; }
    ajouter(f.bord);
  });
  function ajouter({ bord, t }) {
    const q = demi(), b = q.bords.find((o) => o.nom === bord), l = b.segs.reduce((s, g) => s + longueur(g), 0), pres = prises.filter((o) => o.bord === bord).find((o) => Math.abs(o.t - t) * l < 2);
    if (pres) { choisir(pres); return; }
    if (libre().points.length >= MAX_POINTS) { message = `${MAX_POINTS} points au plus.`; peindre(); return; }
    const fige = !estForme(q.zone) && pointsDe(q, hote.patron().params).every((o) => o.bord !== bord || o.coin);
    if (fige && bord === 'encolure') { message = 'L’encolure d’un col à revers suit sa cassure : réglez-la sur l’essayage.'; peindre(); return; }
    const o = { zone: q.zone, dos: q.dos, bord, n: Math.round(t * 1000) / 1000 };
    if (agir('ajout', { points: placerPoint(libre().points, o, 0, 0, true) })) choisir(prises.find((v) => v.id === cleDe(o)));
  }
  function tailler(d, pince) {
    if (libre().decoupes.length >= MAX_DECOUPES) { message = `${MAX_DECOUPES} découpes au plus.`; peindre(); return; }
    const i = libre().decoupes.length, autres = pince ? libre().pinces.filter((o) => !(o.zone === pince.zone && o.dos === pince.dos && o.de === pince.de && o.i === pince.i)) : libre().pinces;
    if (agir('decoupe', { decoupes: [...libre().decoupes, d], pinces: pince ? [...autres, pince] : autres }, tient(i))) choisir(prises.find((o) => o.id === `d${i}.m`));
  }

  $('prises').addEventListener('keydown', (e) => {
    const o = prises.find((q) => q.id === e.target.dataset.id), s = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    if (o && ['Delete', 'Backspace'].includes(e.key)) { e.preventDefault(); choix = o; retirer(); return; }
    if (!o || !s || prise) return;
    e.preventDefault(); choix = o;
    const k = e.shiftKey ? 1 : 0.25;
    if (outil === 'points') { agir(o.id, { points: pousser(libre().points, o, s[0] * k, s[1] * k) }, undefined, true); return; }
    if (o.pince && o.id.endsWith('pointe')) { agir(o.id, poserPince(o.pince, { dl: notePince(o.pince).dl + (s[1] || s[0]) * k }), undefined, true); return; }
    if (!o.pince && o.bout === 'm') { agir(o.id, changerDecoupe(o, [o.p[0] + s[0] * k * 2, o.p[1] + s[1] * k * 2]), tient(o.decoupe), true); return; }
    // Le long du contour, en passant d'un bord permis à l'autre.
    const q = demi(), permis = o.pince ? bordsPince(q, hote.patron().params) : pourDecoupe(), c = o.pince ? o.pince : libre().decoupes[o.decoupe][o.bout], l = q.bords.filter((b) => permis.includes(b.nom)), i = l.findIndex((b) => b.nom === c.bord), L = (b) => b.segs.reduce((t, g) => t + longueur(g), 0);
    if (i < 0) return;
    let j = i, v = c.t * L(l[i]) + (s[0] || s[1]) * k * 2;
    if (v > L(l[i]) - 1.5) { j = (i + 1) % l.length; v = 1.6; } else if (v < 1.5) { j = (i + l.length - 1) % l.length; v = L(l[j]) - 1.6; }
    const n = { bord: l[j].nom, t: v / L(l[j]) };
    if (o.pince) agir(o.id, poserPince(o.pince, n), undefined, true);
    else agir(o.id, { decoupes: libre().decoupes.map((d, m) => (m === o.decoupe ? { ...d, [o.bout]: n } : d)) }, tient(o.decoupe), true);
  });
  $('prises').addEventListener('click', (e) => { if (e.detail) return; const o = prises.find((q) => q.id === e.target.closest('.prise')?.dataset.id); if (o && choix?.id !== o.id) choisir(o); });
  $('prises').addEventListener('focusin', (e) => { const o = prises.find((q) => q.id === e.target.dataset.id); if (o && !prise && choix?.id !== o.id && e.target.matches(':focus-visible')) choisir(o); });

  function retirer() {
    const o = choix;
    if (!o) return;
    if (outil === 'points') { const c = suite(o).map(cleDe); choix = o.ajoute ? null : o; agir('retrait', { points: libre().points.filter((q) => !c.includes(cleDe(q))) }); }
    else if (o.pince) agir('retrait', { pinces: libre().pinces.filter((v) => !memePince(v, o.pince)) });
    else { choix = null; agir('retrait', { decoupes: libre().decoupes.filter((_, i) => i !== o.decoupe) }); }
  }
  /** Rend une couture égale en faisant glisser le bout de la pièce qui la suit. */
  function egaliser(v) {
    const avant = { libre: libre() }, meme = (l) => l.find((x) => x.zone === v.zone && x.bord === v.bord && x.dos === v.dos), mesure = () => { const x = meme(tousEcarts(0)); return x ? { ...x, s: (v.signe ? x.signe === v.signe : x.long === v.long) ? x.ecart : -x.ecart } : { s: 0 }; };
    const { o, u } = remede(v, demis()), base = libre().points, w = base.find((q) => cleDe(q) === cleDe(o)) ?? { dx: 0, dy: 0 };
    let k = v.ecart, k0 = 0, s0 = v.ecart, ok = true;
    for (let i = 0; i < 6 && ok; i++) {
      ok = essayer({ points: placerPoint(base, o, w.dx + u[0] * k, w.dy + u[1] * k) });
      const { s } = mesure();
      if (Math.abs(s) < 0.06 || Math.abs(s - s0) < 1e-6) break;
      const n = k - (s * (k - k0)) / (s - s0); k0 = k; s0 = s; k = Math.max(-ECART_MAX, Math.min(ECART_MAX, n));
    }
    hote.retenir('libre', avant);
    message = Math.abs(mesure().s) < 0.3 ? (v.bord === 'tete' ? 'La tête de manche va à l’emmanchure.' : 'Les deux côtés de la couture ont la même longueur.') : 'Cette couture ne peut pas être égalisée d’ici : déplacez un de ses points.';
    peindre();
  }
  const ECART_MAX = 25;

  $('editeur').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { piece: k, outilEd, modele, egaliser: eg, ed, zoom: z } = b.dataset;
    if (k) { const dos = k.endsWith('dos'); piece = k; choix = null; cadre = null; zoom = 1; message = ''; hote.tourner(dos, k.split('.')[0]); peindre(); $('pieces-ed').querySelector(`[data-piece="${k}"]`).focus({ preventScroll: true }); }
    if (outilEd) { outil = outilEd; choix = null; message = ''; peindre(); $('outils-ed').querySelector(`[data-outil-ed="${outilEd}"]`).focus({ preventScroll: true }); }
    if (modele) { const m = modelesDecoupe(demi(), hote.patron().params).find((o) => o.cle === modele); tailler(m.decoupe, m.pince); }
    if (eg) { const v = tousEcarts()[+eg]; if (v) egaliser(v); }
    if (z) { zoom = z === '0' ? 1 : Math.min(6, Math.max(1, zoom * (z === '+' ? 1.6 : 1 / 1.6))); cadre = null; peindre(); }
    if (ed === 'retirer' || ed === 'remettre') retirer();
    if (ed === 'droite') agir('courbe', { decoupes: libre().decoupes.map((d, i) => (i === choix.decoupe ? { ...d, dx: 0, dy: 0 } : d)) }, tient(choix.decoupe));
    if (ed === 'tout' && confirmer(b)) agir('tout', RIEN);
    if (b.id === 'ed-annuler') { hote.defaire(); message = ''; cadre = zoom === 1 ? null : cadre; peindre(); }
    if (b.id === 'ed-fin') ouvrir(false);
  });
  $('editeur').addEventListener('change', (e) => {
    const { id, value } = e.target, v = parseFloat(value);
    if (id === 'ed-ensemble') ensemble = e.target.checked;
    if (!choix || !Number.isFinite(v)) return;
    if (id === 'ed-dx' || id === 'ed-dy') { const d = deplacement(choix); agir('cote', { points: pousser(libre().points, choix, id === 'ed-dx' ? v - d.dx : 0, id === 'ed-dy' ? v - d.dy : 0) }); }
    if (id === 'ed-dl') agir('pointe', poserPince(choix.pince, { dl: v }));
  });
  new ResizeObserver(() => { if (ouvert && table.clientWidth) { if (!prise && !feuille) cadre = null; peindre(); } }).observe(table);

  function ouvrir(oui) {
    ouvert = oui; choix = null; cadre = null; zoom = 1; message = '';
    $('editeur').hidden = !oui; $('lecture').hidden = oui;
    hote.basculer(oui);
    if (oui) { hote.tourner(cle(demi()).endsWith('dos'), demi().zone); peindre(); }
  }
  return { ouvrir, peindre, get ouvert() { return ouvert; } };
}
