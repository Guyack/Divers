// Petites aides d'affichage communes.
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const options = (o, choix) => Object.entries(o).map(([v, t]) => `<option value="${esc(v)}"${v === String(choix) ? ' selected' : ''}>${esc(t)}</option>`).join('');

/** Enregistre un fichier : fonction de claude.ai si elle existe, sinon lien classique. */
export async function enregistrer(nom, contenu, type) {
  const blob = new Blob([contenu], { type });
  if (window.claude?.use) {
    const d = await window.claude.use('downloads');
    if (!d) return false;
    await d.save({ filename: nom, data: blob });
  } else {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: nom });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  return true;
}

/** Premier appui : demande confirmation sur le bouton ; second appui : vrai. */
export function confirmer(b) {
  if (b.dataset.sur) return true;
  const t = b.textContent;
  b.dataset.sur = '1'; b.textContent = 'Confirmer ?';
  setTimeout(() => { if (b.isConnected) { delete b.dataset.sur; b.textContent = t; } }, 4000);
  return false;
}
