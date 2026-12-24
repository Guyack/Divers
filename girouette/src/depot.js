// Progrès et fiches personnelles. Toujours enregistrés dans le navigateur ; sur claude.ai,
// aussi dans l'espace privé du visiteur, pour les retrouver sur ses autres appareils.
// Chaque fusion garde l'élément le plus récent : l'ordre d'arrivée ne change pas le résultat.
import { jour, noter } from './moteur.js';

const CLE = 'girouette';
const propre = (v) => JSON.parse(JSON.stringify(v));
export const vide = () => ({ mem: {}, jours: {}, records: {} });

const forme = (v) => Array.isArray(v) ? v.map(forme) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, forme(v[k])])) : v;
const cle = (v) => JSON.stringify(forme(v));
const pareil = (a, b) => cle(a) === cle(b);
/** Vrai si `b` remplace `a`. À la même milliseconde, un ordre fixe : sinon deux appareils se renverraient leur version sans fin. */
const plusRecent = (b, a) => !a || (b.maj ?? 0) > (a.maj ?? 0) || ((b.maj ?? 0) === (a.maj ?? 0) && cle(b) > cle(a));

/** jours : { numéro du jour: { identifiant de partie: jeu } }, donc deux appareils s'additionnent. */
export function fusionner(a, b) {
  const r = propre({ ...vide(), ...a });
  for (const [id, m] of Object.entries(b?.mem ?? {})) if (plusRecent(m, r.mem[id])) r.mem[id] = propre(m);
  for (const [d, p] of Object.entries(b?.jours ?? {})) r.jours[d] = { ...r.jours[d], ...p };
  for (const [j, s] of Object.entries(b?.records ?? {})) r.records[j] = Math.max(r.records[j] ?? 0, s);
  return r;
}

export function nettoyerFiche(d) {
  const texte = (v, max) => String(v ?? '').trim().slice(0, max);
  const f = { id: d.id, th: ['vent', 'anglais', 'epoques', 'libre'].includes(d.th) ? d.th : 'libre', t: texte(d.t, 80), s: texte(d.s, 160), x: texte(d.x, 400), perso: true, maj: +d.maj || 0 };
  if (d.efface) f.efface = true;
  if (Number.isInteger(d.an)) f.an = d.an;
  return f;
}

export function creerDepot(stock = globalThis.localStorage) {
  let progres = vide(), fiches = new Map(), distant = null, connu = new Map(), occupe = false, minuteur;
  const abonnes = new Set();
  const depot = {
    synchro: false,
    get progres() { return progres; },
    fiches: () => [...fiches.values()].filter((f) => !f.efface),
    /** Tout ce qu'il faut pour reprendre ailleurs : l'app Android lit ce texte. */
    exporter: () => JSON.stringify({ progres, fiches: [...fiches.values()] }),
    abonner(f) { abonnes.add(f); },
    noter(id, juste) { progres.mem[id] = noter(progres.mem[id], juste, jour()); sauver(); },
    partie(jeu, score) {
      const d = jour(), id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      const record = score > (progres.records[jeu] ?? 0);
      progres.jours[d] = { ...progres.jours[d], [id]: jeu };
      if (record) progres.records[jeu] = score;
      sauver();
      return record;
    },
    /** Note une activité du jour qui n'est pas un exercice : lecture, revision, calculs. */
    marquer(type) {
      const d = jour(); if (Object.values(progres.jours[d] ?? {}).includes(type)) return;
      progres.jours[d] = { ...progres.jours[d], [Date.now().toString(36) + Math.random().toString(36).slice(2, 5)]: type }; sauver();
    },
    mettre(d) {
      const id = d.id ?? 'f-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const f = nettoyerFiche({ ...d, id, maj: Date.now() });
      fiches.set(id, f); sauver();
      return f;
    },
    retirer(id) { const f = fiches.get(id); if (f) depot.mettre({ ...f, efface: true }); },
    brancher(col) {
      distant = col;
      col.onSnapshot((s) => {
        if (s.metadata?.fromCache) return;
        connu = new Map(s.docs.map((d) => [d.id, propre(d.data())]));
        for (const [id, v] of connu) {
          if (id === 'progres') progres = fusionner(progres, v);
          else if (/^f-[\w-]{1,60}$/.test(id)) { const f = nettoyerFiche({ ...v, id }); if (plusRecent(f, fiches.get(id))) fiches.set(id, f); }
        }
        depot.synchro = true;
        sauver();
      }, () => { depot.synchro = false; prevenir(); });
    },
  };
  const prevenir = () => abonnes.forEach((f) => f());
  function sauver() {
    try { stock.setItem(CLE, depot.exporter()); } catch { /* stockage indisponible */ }
    prevenir();
    clearTimeout(minuteur);
    if (distant) minuteur = setTimeout(envoyer, 1200);
  }
  async function envoyer() {
    if (!depot.synchro || occupe) return;
    occupe = true;
    try {
      for (const [id, v] of [['progres', progres], ...fiches]) {
        const c = propre(v);
        if (pareil(c, connu.get(id))) continue;
        await distant.doc(id).set(c);
        connu.set(id, c);
      }
    } catch { minuteur = setTimeout(envoyer, 30000); } finally { occupe = false; }
  }
  depot.envoyer = envoyer;
  try {
    const d = JSON.parse(stock.getItem(CLE)) ?? {};
    progres = fusionner(vide(), d.progres);
    for (const f of d.fiches ?? []) if (f?.id) fiches.set(f.id, nettoyerFiche(f));
  } catch { /* premier lancement ou stockage indisponible */ }
  return depot;
}

export async function brancherClaude(depot) {
  try {
    if (!globalThis.claude?.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const id = db && user && (await user.id());
    if (id) depot.brancher(db.collection('data/users/' + id));
  } catch { /* on reste en local */ }
}
