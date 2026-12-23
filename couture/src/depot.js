// Carnet : personnes, projets, tissus et courses.
// Toujours enregistré dans le navigateur ; sur claude.ai, aussi dans l'espace privé du visiteur
// pour le retrouver sur ses autres appareils.
const CLE = 'atelier-carnet';
export const TYPES = ['personne', 'projet', 'tissu', 'course'];

export function creerDepot(stock = globalThis.localStorage) {
  let items = new Map(), attente = new Set(), effaces = new Set(), distant = null, occupe = false;
  const abonnes = new Set();
  const depot = {
    etat: 'local',
    liste: (type) => [...items.values()].filter((i) => i.type === type).sort((a, b) => b.cree - a.cree),
    lire: (id) => items.get(id),
    abonner(f) { abonnes.add(f); },
    mettre(item) {
      const id = item.id ?? 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const v = { cree: Date.now(), ...items.get(id), ...item, id, maj: Date.now() };
      items.set(id, v); attente.add(id); effaces.delete(id);
      sauver(); envoyer();
      return v;
    },
    retirer(id) { if (!items.delete(id)) return; attente.delete(id); effaces.add(id); sauver(); envoyer(); },
    exporter: () => JSON.stringify({ format: 'atelier-couture', version: 1, items: [...items.values()] }, null, 2),
    /** Ajoute une sauvegarde ; en cas de doublon, garde la version la plus récente. */
    importer(texte) {
      const d = JSON.parse(texte);
      if (d?.format !== 'atelier-couture' || !Array.isArray(d.items)) throw new Error('format');
      let n = 0;
      for (const i of d.items) {
        if (!TYPES.includes(i?.type) || typeof i.id !== 'string' || !/^[\w-]{1,60}$/.test(i.id)) continue;
        if ((items.get(i.id)?.maj ?? -1) >= (i.maj ?? 0)) continue;
        items.set(i.id, { cree: Date.now(), maj: Date.now(), ...i }); attente.add(i.id); effaces.delete(i.id); n++;
      }
      sauver(); envoyer();
      return n;
    },
    /** Branche la base privée de claude.ai : `col` est une collection du visiteur. */
    brancher(col) {
      distant = col;
      col.onSnapshot((s) => {
        if (s.metadata?.fromCache) return;
        const vus = new Set();
        for (const d of s.docs) {
          const v = JSON.parse(JSON.stringify(d.data()));
          vus.add(d.id);
          if (attente.has(d.id) || effaces.has(d.id) || !TYPES.includes(v.type)) continue;
          items.set(d.id, { ...v, id: d.id });
        }
        for (const id of [...items.keys()]) if (!vus.has(id) && !attente.has(id)) items.delete(id);
        depot.etat = 'synchro';
        sauver(); envoyer();
      }, () => { depot.etat = 'local'; prevenir(); });
    },
  };
  const prevenir = () => abonnes.forEach((f) => f());
  let memoire = true;
  function sauver() {
    try { stock.setItem(CLE, JSON.stringify({ items: [...items.values()], attente: [...attente], effaces: [...effaces] })); memoire = true; } catch { memoire = false; }
    depot.memoire = memoire;
    prevenir();
  }
  async function envoyer() {
    if (!distant || occupe || depot.etat !== 'synchro') return;
    occupe = true;
    try {
      while (attente.size || effaces.size) {
        const id = attente.values().next().value ?? effaces.values().next().value;
        if (attente.has(id)) {
          const v = items.get(id);
          await distant.doc(id).set(JSON.parse(JSON.stringify(v)));
          if (items.get(id) === v) attente.delete(id); // sinon modifié entre-temps : on renvoie
        } else { await distant.doc(id).delete(); effaces.delete(id); }
      }
      sauver();
    } catch { depot.etat = 'local'; prevenir(); } finally { occupe = false; }
  }
  try {
    const d = JSON.parse(stock.getItem(CLE)) ?? {};
    for (const i of d.items ?? []) if (TYPES.includes(i?.type) && i.id) items.set(i.id, i);
    attente = new Set((d.attente ?? []).filter((i) => items.has(i))); effaces = new Set(d.effaces ?? []);
    if (!d.attente) for (const id of items.keys()) attente.add(id);
  } catch { /* carnet vide ou stockage indisponible */ }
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
