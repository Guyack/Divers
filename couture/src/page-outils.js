import { AUTRES_MATIERES, EQUIVALENCES, EQUIVALENCES_HOMME, MATIERES, OUTILS } from './outils.js';
import { $, esc, options } from './ecran.js';

const CLE = 'atelier-outils';
let garde = {}, actif = OUTILS[0].id;
try { garde = JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { /* rien d'enregistré */ }

const n = (v) => v.toFixed(2);
function dessin(d) {
  if (!d) return '';
  if (d.type === 'cercle') {
    const a = Math.PI * 2 * d.f, k = 100 / d.R, r = d.r * k, p = (q, t) => `${n(q * Math.cos(t))} ${n(q * Math.sin(t))}`;
    const plein = d.f === 1, fin = plein ? a - 0.0001 : a;
    const chemin = `M${p(r, 0)}L${p(100, 0)}A100 100 0 ${a > Math.PI ? 1 : 0} 1 ${p(100, fin)}L${p(r, fin)}A${n(r)} ${n(r)} 0 ${a > Math.PI ? 1 : 0} 0 ${p(r, 0)}Z`;
    const y0 = d.f > 0.5 ? -104 : -4, x0 = d.f >= 0.5 ? -104 : -4;
    return `<svg viewBox="${x0} ${y0} ${108 - x0} ${108 - y0}" style="max-width:360px" role="img" aria-label="Forme à tracer"><path class="forme" d="${chemin}"/><text x="0" y="${n(Math.max(12, r * 0.45))}" font-size="8" text-anchor="${d.f >= 0.5 ? 'middle' : 'start'}" fill="currentColor">taille</text></svg>`;
  }
  if (d.type === 'boutons') return `<svg viewBox="0 0 ${n(d.longueur + 2)} 8" role="img" aria-label="Boutons sur la patte"><rect class="forme" x="1" y="1" width="${n(d.longueur)}" height="6"/>${d.pos.map((x) => `<circle class="clair" cx="${n(1 + x)}" cy="4" r="${n(Math.min(d.diametre / 2, 2.6))}"/>`).join('')}</svg>`;
  if (d.type === 'plis') {
    let s = 'M0 4', x = 0, y = 4;
    for (let i = 0; i < 4; i++) {
      x += d.pas; s += `L${n(x)} ${y}`;
      if (d.creux) s += `L${n(x - d.profondeur)} ${y + 2}L${n(x)} ${y + 3}M${n(x)} ${y}L${n(x + d.profondeur)} ${y + 2}L${n(x)} ${y + 3}M${n(x)} ${y}`;
      else s += `L${n(x - d.profondeur)} ${y + 1.5}L${n(x)} ${y + 3}M${n(x)} ${y}`;
    }
    return `<svg viewBox="-1 2 ${n(d.pas * 5 + 2)} 7" role="img" aria-label="Plis vus par la tranche"><path class="fil" d="${s}L${n(d.pas * 5)} ${y}"/></svg>`;
  }
  return '';
}

function calculer() {
  const o = OUTILS.find((q) => q.id === actif), v = {};
  let ok = true;
  for (const [k, , def, a, b] of o.champs) {
    const e = $('o-' + k);
    if (typeof a === 'object') v[k] = e.value;
    else { v[k] = parseFloat(e.value); if (!(v[k] >= a && v[k] <= b)) ok = false; }
  }
  if (!ok) { $('resultat').innerHTML = '<p>Vérifiez les valeurs : l’une d’elles est vide ou hors limites.</p>'; $('dessin').innerHTML = ''; return; }
  garde[actif] = v;
  try { localStorage.setItem(CLE, JSON.stringify(garde)); } catch { /* tant pis */ }
  const r = o.calcul(v);
  $('resultat').innerHTML = `<dl>${r.resultats.map(([t, x]) => `<div><dt>${esc(t)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl><p>${r.alerte ? '<strong>Attention.</strong> ' : ''}${esc(r.note)}</p>`;
  $('dessin').innerHTML = r.alerte ? '' : dessin(r.dessin);
}

function ouvrir(id) {
  actif = id;
  const o = OUTILS.find((q) => q.id === id), v = garde[id] ?? {};
  for (const b of $('liste-outils').children) { const s = b.dataset.outil === id; b.setAttribute('aria-selected', s); b.tabIndex = s ? 0 : -1; }
  $('outil').innerHTML = `<h3>${esc(o.nom)}</h3><p>${esc(o.but)}</p><div class="grille">${o.champs.map(([k, t, def, a, b]) => typeof a === 'object'
    ? `<label for="o-${k}">${esc(t)}<select id="o-${k}">${options(a, v[k] ?? def)}</select></label>`
    : `<label for="o-${k}">${esc(t)}<input type="number" inputmode="decimal" id="o-${k}" min="${a}" max="${b}" step="any" value="${esc(v[k] ?? def)}"></label>`).join('')}</div>
    <div class="resultat" id="resultat" aria-live="polite"></div><div id="dessin"></div>`;
  calculer();
}

export function monterOutils() {
  $('liste-outils').innerHTML = OUTILS.map((o) => `<button role="tab" data-outil="${o.id}" id="outil-${o.id}">${esc(o.nom)}</button>`).join('');
  $('liste-outils').addEventListener('click', (e) => { const b = e.target.closest('[data-outil]'); if (b) ouvrir(b.dataset.outil); });
  $('liste-outils').addEventListener('keydown', (e) => {
    const s = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!s) return;
    e.preventDefault();
    const i = OUTILS.findIndex((o) => o.id === actif), o = OUTILS[(i + s + OUTILS.length) % OUTILS.length];
    ouvrir(o.id); $('outil-' + o.id).focus();
  });
  $('outil').addEventListener('input', calculer);
  $('reperes').innerHTML = `<table class="stack"><thead><tr><th>Tissu</th><th>Aiguille</th><th>Point</th><th>À savoir</th></tr></thead><tbody>${[...Object.values(MATIERES), ...AUTRES_MATIERES].map((m) => `<tr><td>${esc(m.nom)}</td><td data-l="Aiguille">${esc(m.aiguille)}</td><td data-l="Point">${esc(m.point)}</td><td>${esc(m.conseil)}</td></tr>`).join('')}</tbody></table>`;
  $('equivalences').innerHTML = `<table><thead><tr><th>France</th><th>Allemagne</th><th>Italie</th><th>Royaume-Uni</th><th>États-Unis</th></tr></thead><tbody>${EQUIVALENCES.map((q) => `<tr><td>${q.fr}</td><td>${q.de}</td><td>${q.it}</td><td>${q.uk}</td><td>${q.us}</td></tr>`).join('')}</tbody></table>`;
  $('equivalences-homme').innerHTML = `<table><thead><tr><th>France, veste</th><th>Royaume-Uni, États-Unis</th><th>Col de chemise</th><th>Lettre</th></tr></thead><tbody>${EQUIVALENCES_HOMME.map((q) => `<tr><td>${q.fr}</td><td>${q.uk}</td><td>${q.col}</td><td>${q.lettre}</td></tr>`).join('')}</tbody></table>`;
  ouvrir(actif);
}
