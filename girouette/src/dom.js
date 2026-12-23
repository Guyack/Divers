/** Espace insécable entre un nombre et son unité, et dans les milliers. */
export const unites = (t) => t.replace(/(\d) (?=(?:\d{3}|m\/s|m|km|h|s|ns|K|K\/h|dB|hPa|MHz|kHz|THz|Hz|min|nœuds|minutes|mètres|%)(?![\p{L}\d]))/gu, '$1\u00a0').replace(/([=−]) (?=[−\d\p{L}])/gu, '$1\u00a0');
/** Crée un élément. Le texte passe toujours par des nœuds texte, jamais par du HTML. */
export function el(nom, attrs, ...enfants) {
  const [tag, ...classes] = nom.split('.'), e = document.createElement(tag || 'div');
  if (classes.length) e.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  // Espaces insécables du français, sauf dans les boutons, dont le texte sert à comparer les réponses.
  const texte = (c) => (typeof c === 'string' && tag !== 'button' ? unites(c).replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0') : c);
  e.append(...enfants.flat().filter((c) => c != null && c !== false).map(texte));
  return e;
}
export const calme = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const estNuit = () => {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
};

/** Anime un canevas tant qu'il est dans la page. `peindre(ctx, largeur, hauteur, secondes, dt)` */
export function animer(canvas, peindre) {
  const ctx = canvas.getContext('2d');
  let avant = 0, t = 3, fige = '';
  const image = (ms) => {
    if (!canvas.isConnected && avant) return;
    const l = canvas.clientWidth, h = canvas.clientHeight, r = Math.min(2, devicePixelRatio || 1);
    const dt = Math.min(0.05, (ms - (avant || ms)) / 1000); avant = ms;
    const cle = `${l}×${h} ${estNuit()} ${canvas.dataset.etat ?? ''}`;
    if (l && h && !document.hidden && !(calme() && cle === fige)) {
      if (canvas.width !== Math.round(l * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(l * r); canvas.height = Math.round(h * r); }
      ctx.setTransform(r, 0, 0, r, 0, 0);
      if (!calme()) t += dt;
      peindre(ctx, l, h, t, dt);
      fige = cle;
    }
    requestAnimationFrame(image);
  };
  requestAnimationFrame(image);
}
