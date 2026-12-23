import { GENRES, VETEMENTS, fmt } from './jupe.js';
import { RETOUCHES, nettoyerRetouches } from './retouches.js';
import { MATIERES } from './outils.js';
import { $, confirmer, enregistrer, esc, options } from './ecran.js';

const STATUTS = { idee: 'Idée', patron: 'Patron imprimé', toile: 'Toile faite', coupe: 'Tissu coupé', cousu: 'Cousu' };
const nb = (v) => { const x = parseFloat(String(v).replace(',', '.')); return Number.isFinite(x) ? x : null; };

/** `app` donne le modèle en cours : reglages(), mesures(), fournitures(), besoin(laize), ouvrir(), habiller(). */
export function monterCarnet(depot, app) {
  const racine = $('carnet');
  racine.innerHTML = `
  <section><h3>Projets</h3><p id="vide-projet">Les modèles enregistrés depuis l'onglet Modèle se rangent ici, avec leurs réglages et leurs notes.</p><div class="fiches" id="f-projet"></div></section>
  <section><h3>Personnes</h3><p>Un jeu de mesures et de retouches par personne, à rappeler d'un geste.</p><div class="fiches" id="f-personne"></div>
    <form class="ajout" data-ajout="personne"><label for="n-personne">Prénom<input type="text" id="n-personne" maxlength="60" required autocomplete="off"></label><button class="plein">Enregistrer les mesures en cours</button></form></section>
  <section><h3>Tissus</h3><p>Votre stock. Chaque tissu indique s'il suffit pour le modèle en cours.</p><div class="fiches" id="f-tissu"></div>
    <form class="ajout" data-ajout="tissu">
      <label for="n-tissu">Nom<input type="text" id="n-tissu" maxlength="80" required autocomplete="off"></label>
      <label for="t-matiere">Matière<select id="t-matiere">${options(Object.fromEntries(Object.entries(MATIERES).map(([k, v]) => [k, v.nom])))}</select></label>
      <label for="t-metrage">Longueur (m)<input type="text" inputmode="decimal" id="t-metrage" value="1,5" required></label>
      <label for="t-laize">Largeur (cm)<input type="number" id="t-laize" min="50" max="320" value="140" required></label>
      <label for="t-couleur">Couleur<input type="color" id="t-couleur" value="#b3203f"></label>
      <button class="plein">Ajouter ce tissu</button></form></section>
  <section><h3>Courses</h3><ul class="courses" id="f-course"></ul>
    <form class="ajout" data-ajout="course"><label for="n-course">Article<input type="text" id="n-course" maxlength="120" required autocomplete="off"></label><button class="plein">Ajouter</button></form>
    <p style="margin-top:12px"><button type="button" id="fournitures">Ajouter les fournitures du modèle en cours</button></p></section>
  <section><h3>Sauvegarde</h3><p>Un fichier à garder de côté, ou à ouvrir dans l'atelier sur un autre appareil.</p>
    <div class="rang"><button type="button" id="exporter">Exporter le carnet</button><button type="button" id="importer">Importer un carnet</button><input type="file" id="fichier" accept=".json,application/json" hidden></div><p class="aide" id="msg-carnet" role="status"></p></section>`;
  const dire = (t) => { $('msg-carnet').textContent = t; };
  const actions = (id, ...b) => `<div class="actions">${b.map(([a, t]) => `<button type="button" data-action="${a}" data-id="${esc(id)}">${t}</button>`).join('')}</div>`;

  const fiches = {
    projet: (i) => `<h4><i style="background:${coul(i.reglages?.couleur)}"></i>${esc(i.nom)}</h4><p>${esc(VETEMENTS[i.reglages?.vetement] ?? 'Jupe')} ${i.reglages?.genre === 'homme' ? 'homme' : 'femme'}, taille ${esc(fmt(+i.reglages?.taille || 0))}, ${esc(MATIERES[i.reglages?.tissu]?.nom.toLowerCase() ?? '')}</p>
      <label for="s-${esc(i.id)}">Avancement<select id="s-${esc(i.id)}" data-champ="statut" data-id="${esc(i.id)}">${options(STATUTS, i.statut)}</select></label>
      <label for="o-${esc(i.id)}">Notes<textarea id="o-${esc(i.id)}" rows="2" maxlength="4000" data-champ="notes" data-id="${esc(i.id)}">${esc(i.notes)}</textarea></label>${actions(i.id, ['ouvrir', 'Ouvrir'], ['retirer', 'Supprimer'])}`,
    personne: (i) => `<h4>${esc(i.nom)}</h4><p>${GENRES[i.mesures?.genre === 'homme' ? 'homme' : 'femme'].nom}, poitrine ${esc(fmt(+i.mesures?.poitrine || 0))}, taille ${esc(fmt(+i.mesures?.taille || 0))}, hanches ${esc(fmt(+i.mesures?.hanches || 0))}${retouches(i.mesures?.retouches)}</p>${actions(i.id, ['mesurer', 'Utiliser'], ['remplacer', 'Mettre à jour'], ['retirer', 'Supprimer'])}`,
    tissu: (i) => {
      const besoin = app.besoin(+i.laize), assez = besoin && besoin <= i.metrage * 100 + 0.5;
      return `<h4><i style="background:${coul(i.couleur)}"></i>${esc(i.nom)}</h4><p>${esc(MATIERES[i.matiere]?.nom ?? '')}, ${esc(fmt(+i.metrage || 0, 2))} m en ${esc(+i.laize || 0)} cm</p>
      <p><strong>${!besoin ? 'Trop étroit pour le modèle en cours' : assez ? 'Suffit pour le modèle en cours' : `Il manque ${fmt(besoin / 100 - i.metrage, 2)} m`}</strong></p>${actions(i.id, ['essayer', 'Essayer en 3D'], ...(assez ? [['utiliser', `Retirer ${fmt(besoin / 100, 2)} m`]] : []), ['retirer', 'Supprimer'])}`;
    },
  };
  const retouches = (r) => { const l = Object.entries(nettoyerRetouches(r)); return l.length ? `<br>Retouches : ${l.map(([k, v]) => `${RETOUCHES[k].cause.toLowerCase()} ${fmt(v)} cm`).join(', ')}` : ''; };
  const coul = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#cccccc');

  const dernier = {};
  function peindre() {
    for (const t of ['projet', 'personne', 'tissu']) {
      const boite = $('f-' + t), html = depot.liste(t).map((i) => `<article class="fiche">${fiches[t](i)}</article>`).join('');
      // Ne pas remplacer un champ pendant qu'on y écrit.
      if (html !== dernier[t] && !(boite.contains(document.activeElement) && document.activeElement.matches('textarea,select'))) { boite.innerHTML = html; dernier[t] = html; }
    }
    $('vide-projet').hidden = depot.liste('projet').length > 0;
    $('f-course').innerHTML = depot.liste('course').reverse().map((i) => `<li><label class="coche" for="c-${esc(i.id)}"><input type="checkbox" id="c-${esc(i.id)}" data-champ="fait" data-id="${esc(i.id)}"${i.fait ? ' checked' : ''}><span>${esc(i.nom)}</span></label><button type="button" data-action="oter" data-id="${esc(i.id)}" aria-label="Retirer ${esc(i.nom)}">Retirer</button></li>`).join('');
    $('synchro').textContent = depot.etat === 'synchro' ? 'Enregistré dans votre espace privé : vous le retrouvez sur vos autres appareils.'
      : depot.memoire === false ? 'Ce navigateur n’enregistre rien : exportez le carnet avant de fermer.' : 'Enregistré dans ce navigateur seulement. Pensez à exporter une sauvegarde.';
  }
  depot.abonner(peindre);

  racine.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = e.target.dataset.ajout, champ = $('n-' + t), nom = champ.value.trim();
    if (!nom) return;
    if (t === 'personne') depot.mettre({ type: t, nom, mesures: app.mesures() });
    if (t === 'course') depot.mettre({ type: t, nom, fait: false });
    if (t === 'tissu') {
      const metrage = nb($('t-metrage').value);
      if (!(metrage > 0)) { $('t-metrage').focus(); return; }
      depot.mettre({ type: t, nom, matiere: $('t-matiere').value, metrage, laize: +$('t-laize').value, couleur: $('t-couleur').value });
    }
    champ.value = '';
  });
  racine.addEventListener('change', (e) => {
    const { champ, id } = e.target.dataset;
    if (champ) depot.mettre({ id, [champ]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  });
  racine.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { action, id } = b.dataset, i = depot.lire(id);
    if (b.id === 'fournitures') { const deja = new Set(depot.liste('course').map((c) => c.nom)); app.fournitures().filter((n) => !deja.has(n)).forEach((nom) => depot.mettre({ type: 'course', nom, fait: false })); }
    if (b.id === 'exporter') { try { dire((await enregistrer('atelier-couture.json', depot.exporter(), 'application/json')) ? 'Carnet exporté.' : 'Le téléchargement n’est pas disponible dans cette fenêtre.'); } catch { dire('Le carnet n’a pas été enregistré.'); } }
    if (b.id === 'importer') $('fichier').click();
    if (!action || !i) return;
    if (action === 'ouvrir') app.ouvrir(i.reglages, i.nom);
    if (action === 'mesurer') app.prendre(i);
    if (action === 'remplacer' && confirmer(b)) depot.mettre({ id, mesures: app.mesures() });
    if (action === 'essayer') app.ouvrir({ tissu: i.matiere, couleur: i.couleur, laize: +i.laize });
    if (action === 'utiliser' && confirmer(b)) depot.mettre({ id, metrage: Math.max(0, Math.round(i.metrage * 100 - app.besoin(+i.laize)) / 100) });
    if (action === 'retirer' && confirmer(b)) { b.blur(); depot.retirer(id); }
    if (action === 'oter') depot.retirer(id);
  });
  $('fichier').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try { const n = depot.importer(await f.text()); dire(n ? `${n} élément${n > 1 ? 's' : ''} importé${n > 1 ? 's' : ''}.` : 'Rien de nouveau dans ce fichier.'); } catch { dire('Ce fichier n’est pas un carnet de l’atelier.'); }
  });
  peindre();
  return { peindre };
}
