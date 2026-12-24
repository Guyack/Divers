// Applications numériques du cours sur le vent. Chaque énoncé tire ses valeurs au hasard.
// Renvoie { q, unite, rep, d: décimales, tol: écart relatif accepté, solution, pieges: [[valeur, message]] }.
import * as P from './modeles.js';

const n = (x, d = 0) => x.toFixed(d).replace('.', ',').replace('-', '−');
const G = 9.81;
export const CALCULS = {
  'forces-vg': { cours: 'forces', nom: 'Vent géostrophique', faire: (t) => {
    const km = t([180, 220, 250, 300, 350, 400]), lat = t([40, 44, 48, 52, 60]), f = P.coriolis(lat), g = 400 / (km * 1000), rep = g / (1.2 * f);
    return { q: `Deux isobares espacées de 4 hPa sont distantes de ${km} km, à ${lat}° de latitude. Avec ρ = 1,2 kg/m^{3}, quel est le vent géostrophique ?`, unite: 'm/s', rep, d: 1, pieges: [[g / (1.2 * 2 * 7.292e-5), 'Tu as pris f = 2Ω : il manque sin φ.'], [rep / 100, 'Convertis les hPa en Pa.'], [rep * 1.2, 'Il manque la masse volumique.']],
      solution: `f = 2 × 7,29·10^{-5} × sin ${lat}° = ${n(f * 1e4, 2)}·10^{-4} s^{-1}. Gradient : 400 / ${km * 1000} = ${n(g * 1e3, 2)}·10^{-3} Pa/m. En divisant par ρ f : ${n(rep, 1)} m/s.` };
  } },
  'forces-ro': { cours: 'forces', nom: 'Nombre de Rossby', faire: (t) => {
    const U = t([6, 8, 10, 12, 15]), L = t([40, 80, 200, 500, 1000]), f = P.coriolis(48), rep = U / (f * L * 1000);
    return { q: `Vent de ${U} m/s, échelle horizontale de ${L} km, latitude 48° (f = 1,08·10^{-4} s^{-1}). Que vaut le nombre de Rossby ?`, unite: '', rep, d: 2, tol: 0.06, pieges: [[1 / rep, 'C’est l’inverse : Ro = U / (f L).'], [rep * 1000, 'Convertis les kilomètres en mètres.']],
      solution: `Ro = ${U} / (1,08·10^{-4} × ${L}·10^{3}) = ${n(rep, 2)}. ${rep > 0.5 ? 'L’équilibre géostrophique est une mauvaise approximation.' : 'L’équilibre géostrophique est une bonne approximation.'}` };
  } },
  'couche-w': { cours: 'couche', nom: 'Vitesse convective', faire: (t) => {
    const F = t([0.06, 0.1, 0.15, 0.2, 0.25]), z = t([800, 1000, 1200, 1500]), b = (G / 295) * F * z, rep = Math.cbrt(b);
    return { q: `Après-midi convective : flux de chaleur cinématique w′θ′ = ${n(F, 2)} K·m/s, couche mélangée de ${z} m, θ = 295 K. Calcule w_{*} = (g/θ × w′θ′ × z_{i})^{1/3}.`, unite: 'm/s', rep, d: 2, pieges: [[Math.sqrt(b), 'Tu as pris une racine carrée : l’exposant est 1/3.'], [b, 'Il reste à prendre la racine cubique.']],
      solution: `9,81 / 295 × ${n(F, 2)} × ${z} = ${n(b, 2)} m^{3}/s^{3}, dont la racine cubique vaut ${n(rep, 2)} m/s. L’écart type de w atteint environ 0,6 w_{*} au tiers inférieur de la couche, soit ${n(0.6 * rep, 1)} m/s.` };
  } },
  'profil-log': { cours: 'profil', nom: 'Extrapolation logarithmique', faire: (t) => {
    const u = t([4, 5, 6, 7]), z0 = t([0.01, 0.03, 0.1, 0.3]), z = t([80, 100, 140]), rep = (u * Math.log(z / z0)) / Math.log(10 / z0);
    return { q: `Régime neutre, z_{0} = ${String(z0).replace('.', ',')} m, vent de ${u} m/s à 10 m. Quel vent à ${z} m ?`, unite: 'm/s', rep, d: 1, tol: 0.03, pieges: [[u * (z / 10) ** (1 / 7), 'C’est la loi de puissance avec α = 1/7. On demande la loi logarithmique.'], [u * Math.log(z / 10), 'La rugosité intervient au numérateur et au dénominateur.']],
      solution: `U = ${u} × ln(${z} / ${String(z0).replace('.', ',')}) / ln(10 / ${String(z0).replace('.', ',')}) = ${u} × ${n(Math.log(z / z0), 2)} / ${n(Math.log(10 / z0), 2)} = ${n(rep, 1)} m/s. Par nuit stable, le vrai vent serait bien plus fort.` };
  } },
  'profil-alpha': { cours: 'profil', nom: 'Exposant de cisaillement', faire: (t) => {
    const a = t([5, 6, 7, 8]), k = t([0.08, 0.14, 0.22, 0.35, 0.45]), b = Math.round(a * 3 ** k * 10) / 10, rep = Math.log(b / a) / Math.log(3);
    return { q: `Le lidar donne ${a} m/s à 40 m et ${n(b, 1)} m/s à 120 m. Que vaut l’exposant α ?`, unite: '', rep, d: 2, tol: 0.06, pieges: [[(b / a - 1) / 2, 'La loi est une puissance, pas une droite : passe par les logarithmes.'], [1 / rep, 'Le rapport est inversé.']],
      solution: `α = ln(${n(b, 1)} / ${a}) / ln(120 / 40) = ${n(Math.log(b / a), 3)} / 1,099 = ${n(rep, 2)}.` };
  } },
  'profil-L': { cours: 'profil', nom: 'Longueur d’Obukhov', faire: (t) => {
    const u = t([0.15, 0.2, 0.25, 0.3, 0.4]), F = t([-0.03, -0.02, -0.01, 0.05, 0.1]), rep = (-(u ** 3) * 290) / (0.4 * G * F);
    return { q: `u_{*} = ${n(u, 2)} m/s, flux w′θ′_{v} = ${n(F, 2)} K·m/s, θ_{v} = 290 K, κ = 0,4. Calcule L, avec son signe.`, unite: 'm', rep, d: Math.abs(rep) < 20 ? 1 : 0, pieges: [[-rep, 'Le signe est inversé : L est positif quand le flux est négatif.'], [rep * 0.4, 'Il manque κ au dénominateur.']],
      solution: `L = − ${n(u, 2)}^{3} × 290 / (0,4 × 9,81 × ${n(F, 2)}) = ${n(rep, Math.abs(rep) < 20 ? 1 : 0)} m : régime ${rep > 0 ? 'stable' : 'instable'}.` };
  } },
  'turb-eps': { cours: 'turbulence', nom: 'Erreur d’échantillonnage', faire: (t) => {
    const s = t([0.8, 1.2, 1.6, 2]), ti = t([10, 15, 20, 30]), T = t([10, 20, 30]), rep = s * Math.sqrt((2 * ti) / (T * 60));
    return { q: `σ_{u} = ${n(s, 1)} m/s, échelle intégrale de ${ti} s, moyenne sur ${T} min. Quelle erreur d’échantillonnage sur la moyenne ?`, unite: 'm/s', rep, d: 2, tol: 0.06, pieges: [[s / Math.sqrt(T * 60), 'Tu as supposé une valeur indépendante par seconde. Il faut l’échelle intégrale.'], [s * Math.sqrt((2 * ti) / T), 'Convertis la durée en secondes.'], [rep / Math.SQRT2, 'Il manque le facteur 2 sous la racine.']],
      solution: `ε = ${n(s, 1)} × √(2 × ${ti} / ${T * 60}) = ${n(rep, 2)} m/s.` };
  } },
  'doppler-v': { cours: 'doppler', nom: 'Du décalage à la vitesse', faire: (t) => {
    const df = t([4.5, 7.2, 10.5, 14, 18.6, 23]), l = t([1.55, 1.55, 2.02]), rep = (df * l) / 2;
    return { q: `Un lidar à ${n(l, 2)} µm mesure un décalage Doppler de ${n(df, 1)} MHz. Quelle vitesse radiale, en valeur absolue ?`, unite: 'm/s', rep, d: 1, tol: 0.03, pieges: [[df * l, 'Il manque le facteur 2 : l’écho est décalé à l’aller et au retour.']],
      solution: `V = λ Δf / 2 = ${n(l, 2)}·10^{-6} × ${n(df, 1)}·10^{6} / 2 = ${n(rep, 1)} m/s.` };
  } },
  'volume-h': { cours: 'volume', nom: 'Hauteur d’une porte', faire: (t) => {
    const r = t([200, 300, 450, 600, 800]), e = t([60, 62, 75]), rep = r * Math.sin(P.rad(e));
    return { q: `Une porte est centrée à ${r} m du lidar, à ${e}° d’élévation. À quelle hauteur ?`, unite: 'm', rep, d: 0, tol: 0.02, pieges: [[r * Math.cos(P.rad(e)), 'C’est la distance horizontale. La hauteur se projette avec le sinus.'], [r, 'C’est la distance le long du faisceau.']],
      solution: `z = ${r} × sin ${e}° = ${n(rep, 0)} m.` };
  } },
  'volume-prf': { cours: 'volume', nom: 'Portée sans ambiguïté', faire: (t) => {
    const k = t([8, 10, 15, 20, 25, 40]), rep = 150 / k;
    return { q: `Le laser tire à ${k} kHz. Quelle est la distance maximale sans ambiguïté ?`, unite: 'km', rep, d: 1, tol: 0.03, pieges: [[2 * rep, 'La lumière fait l’aller et le retour : divise par 2.']],
      solution: `R = c / (2 PRF) = 3·10^{8} / (2 × ${k}·10^{3}) = ${n(rep, 1)} km.` };
  } },
  'vad-u': { cours: 'vad', nom: 'Composante en DBS', faire: (t) => {
    const u = t([-9, -6, 5, 8, 11]), w = t([-0.6, 0.4, 0.8]), e = t([60, 62, 75]), c = Math.cos(P.rad(e)), s = Math.sin(P.rad(e)), E = Math.round((u * c + w * s) * 100) / 100, O = Math.round((-u * c + w * s) * 100) / 100, rep = (E - O) / (2 * c);
    return { q: `En DBS à ${e}° d’élévation, le faisceau est donne ${n(E, 2)} m/s et le faisceau ouest ${n(O, 2)} m/s (positif en éloignement). Que vaut u ?`, unite: 'm/s', rep, d: 1, tol: 0.03, pieges: [[(E - O) / 2, 'C’est la projection sur le faisceau : divise par cos φ.'], [(E - O) / c, 'Il manque le facteur 2.'], [-rep, 'Le signe est inversé : u est positif vers l’est.'], [(E + O) / (2 * s), 'C’est w. Pour u, prends la différence des faisceaux.']],
      solution: `u = (V_{E} − V_{O}) / (2 cos ${e}°) = ${n(E - O, 2)} / ${n(2 * c, 3)} = ${n(rep, 1)} m/s. La somme donnerait w.` };
  } },
  'limites-b': { cours: 'limites', nom: 'Biais de relief', faire: (t) => {
    const h = t([80, 100, 140]), g = t([-9, -6, -4, 5]), U = t([7, 8, 10, 12]), rep = (h * g * 1e-3 * 100) / U;
    return { q: `À ${h} m au-dessus d’un relief, ∂w/∂x = ${n(g)}·10^{-3} s^{-1} le long du vent, qui souffle à ${U} m/s. Quelle erreur relative sur le vent restitué, avec son signe ?`, unite: '%', rep, d: 1, pieges: [[-rep, 'Le signe est inversé.'], [rep / 100, 'Exprime le résultat en pourcentage.'], [h * g * 1e-3, 'C’est l’erreur en m/s. Rapporte-la au vent.']],
      solution: `h ∂w/∂x = ${n(h * g * 1e-3, 2)} m/s, soit ${n(rep, 1)} % de ${U} m/s. L’élévation du faisceau n’intervient pas.` };
  } },
  'precision-v': { cours: 'precision', nom: 'Bande de vitesse', faire: (t) => {
    const b = t([40, 50, 60, 80, 100]), rep = P.bande(b);
    return { q: `Un lidar à 1,55 µm a une bande passante d’échantillonnage de ${b} MHz, centrée sur le vent nul. Quelle est la vitesse radiale maximale sans repliement ?`, unite: 'm/s', rep, d: 1, tol: 0.03, pieges: [[2 * rep, 'La bande se partage entre éloignement et rapprochement : divise encore par 2.'], [4 * rep, 'V_{max} = λ B / 4.']],
      solution: `Décalage maximal : ${b} / 2 = ${n(b / 2)} MHz. V = λ Δf / 2 = 1,55 × ${n(b / 2)} / 2 = ${n(rep, 1)} m/s.` };
  } },
  'precision-u': { cours: 'precision', nom: 'Du bruit radial au vent', faire: (t) => {
    const s = t([0.1, 0.2, 0.3, 0.5]), N = t([8, 12, 24, 36]), e = t([60, 70, 75]), rep = (Math.sqrt(2 / N) * s) / Math.cos(P.rad(e));
    return { q: `VAD à ${N} azimuts, ${e}° d’élévation, bruit de ${n(s, 1)} m/s par radiale. Quel écart type sur u ?`, unite: 'm/s', rep, d: 2, tol: 0.06, pieges: [[Math.sqrt(2 / N) * s, 'Il reste à diviser par cos φ.'], [s / Math.sqrt(N) / Math.cos(P.rad(e)), 'Il manque √2 : chaque azimut n’informe qu’en partie sur u.']],
      solution: `σ(u) = √(2 / ${N}) × ${n(s, 1)} / cos ${e}° = ${n(rep, 2)} m/s.` };
  } },
  'install-w': { cours: 'installation', nom: 'Défaut d’aplomb', faire: (t) => {
    const U = t([8, 10, 12, 15]), a = t([0.5, 1, 1.5, 2]), rep = U * Math.sin(P.rad(a));
    return { q: `Lidar incliné de ${n(a, 1)}° dans l’axe d’un vent de ${U} m/s, sans vitesse verticale. Quelle vitesse verticale apparente, en valeur absolue ?`, unite: 'm/s', rep, d: 2, pieges: [[U * Math.cos(P.rad(a)), 'C’est la part qui reste horizontale. Prends le sinus.'], [U * a, 'Prends le sinus de l’angle.']],
      solution: `w = ${U} × sin ${n(a, 1)}° = ${n(rep, 2)} m/s. L’erreur sur la vitesse horizontale, elle, est inférieure à 0,1 %.` };
  } },
  'chaine-k': { cours: 'chaine', nom: 'Analyse à une variable', faire: (t) => {
    const xb = t([6, 8, 10]), dy = t([-3, 2, 4, 5]), sb = t([1.5, 2, 2.5]), so = t([1, 1.5, 2]), [rep, , k] = P.analyser(xb, sb, xb + dy, so);
    return { q: `Ébauche : ${xb} m/s (σ_{b} = ${n(sb, 1)}). Observation : ${xb + dy} m/s (σ_{o} = ${n(so, 1)}). Quelle est l’analyse ?`, unite: 'm/s', rep, d: 1, tol: 0.015, pieges: [[xb + (sb / (sb + so)) * dy, 'Le poids se calcule avec les variances, pas les écarts types.'], [xb + (1 - k) * dy, 'Les poids sont intervertis.'], [xb + dy / 2, 'La moyenne simple suppose des erreurs égales.']],
      solution: `K = ${n(sb * sb, 2)} / (${n(sb * sb, 2)} + ${n(so * so, 2)}) = ${n(k, 2)}. Analyse : ${xb} + ${n(k, 2)} × (${n(dy)}) = ${n(rep, 1)} m/s.` };
  } },
  'jet-t': { cours: 'jet', nom: 'Heure du maximum', faire: (t) => {
    const lat = t([40, 45, 48, 52, 55]), a = t([110, 125, 135, 150]), f = P.coriolis(lat), rep = P.rad(a) / f / 3600;
    return { q: `À ${lat}° de latitude, l’écart initial au vent d’équilibre doit tourner de ${a}° pour s’aligner avec lui. Combien d’heures après le découplage ?`, unite: 'h', rep, d: 1, pieges: [[(a / 360) * 24, 'La période d’inertie n’est de 24 h qu’à 30° de latitude.'], [a / f / 3600, 'Convertis l’angle en radians.']],
      solution: `Période : 2π / f = ${n((2 * Math.PI) / f / 3600, 1)} h. Il en faut ${a} / 360, soit ${n(rep, 1)} h.` };
  } },
  'hodo-adv': { cours: 'hodo', nom: 'Advection thermique', faire: (t) => {
    const a = t([8, 10, 12]), b = t([11, 14, 16]), r = t([-35, -25, -15, 15, 25, 35]), k = (P.coriolis(48) * 280) / (G * 1000), rep = k * a * b * Math.sin(P.rad(r)) * 3600;
    return { q: `À 48° N, ${a} m/s à 500 m et ${b} m/s à 1 500 m, avec une rotation de ${Math.abs(r)}° vers la ${r > 0 ? 'droite' : 'gauche'} en montant. Quelle advection ? Prends f T / (g Δz) = 3,1·10^{-6} (SI).`, unite: 'K/h', rep, d: 2, tol: 0.06, pieges: [[-rep, 'Le signe est inversé : à droite en montant, l’advection est chaude, donc positive.'], [rep / 3600, 'C’est en K/s. Multiplie par 3 600.']],
      solution: `3,1·10^{-6} × ${a} × ${b} × sin(${n(r)}°) × 3 600 = ${n(rep, 2)} K/h : advection ${rep > 0 ? 'chaude' : 'froide'}.` };
  } },
  'locaux-c': { cours: 'locaux', nom: 'Vitesse d’un front de brise', faire: (t) => {
    const d = t([2, 3, 4, 5]), h = t([300, 400, 600, 800]), g = (G * d) / 295, rep = 0.8 * Math.sqrt(g * h);
    return { q: `De l’air marin plus froid de ${d} K avance sur ${h} m d’épaisseur, avec θ = 295 K. Estime sa vitesse avec c = 0,8 √(g′ h).`, unite: 'm/s', rep, d: 1, pieges: [[rep / 0.8, 'Il manque le coefficient 0,8.'], [0.8 * Math.sqrt(G * h), 'Utilise la gravité réduite g′ = g Δθ / θ.']],
      solution: `g′ = 9,81 × ${d} / 295 = ${n(g, 3)} m/s^{2}. c = 0,8 × √(${n(g, 3)} × ${h}) = ${n(rep, 1)} m/s, par vent nul. Un vent contraire ralentit le front.` };
  } },
  'locaux-nh': { cours: 'locaux', nom: 'Survol ou blocage', faire: (t) => {
    const N = t([0.008, 0.01, 0.012, 0.015]), H = t([400, 800, 1200, 2000]), U = t([8, 10, 15, 20]), rep = (N * H) / U;
    return { q: `N = ${String(N).replace('.', ',')} s^{-1}, relief de ${H} m, vent de ${U} m/s. Que vaut N H / U ?`, unite: '', rep, d: 2, pieges: [[1 / rep, 'Tu as calculé U / (N H), le nombre de Froude.']],
      solution: `${String(N).replace('.', ',')} × ${H} / ${U} = ${n(rep, 2)} : ${rep > 1.1 ? 'blocage ou déferlement probables' : rep < 0.6 ? 'l’air passe plutôt par-dessus' : 'régime intermédiaire, à surveiller'}.` };
  } },
  'modele-t': { cours: 'modele', nom: 'Durée de moyenne', faire: (t) => {
    const U = t([4, 5, 8, 10, 12]), m = t([1.3, 2.5]), k = t([5, 7]), rep = (m * k * 1000) / U / 60;
    return { q: `Maille de ${n(m, 1)} km, résolution effective de ${k} mailles, vent de ${U} m/s. Quelle durée de moyenne rend le lidar comparable au modèle ?`, unite: 'min', rep, d: 0, tol: 0.08, pieges: [[(m * 1000) / U / 60, 'C’est la durée pour une seule maille. Prends la résolution effective.'], [rep * 60, 'C’est en secondes.']],
      solution: `L = ${k} × ${n(m, 1)} = ${n(m * k, 1)} km. T = L / U = ${n((m * k * 1000) / U, 0)} s, soit ${n(rep, 0)} min.` };
  } },
  'modele-s': { cours: 'modele', nom: 'Biais et dispersion', faire: (t) => {
    const b = t([0.6, 0.9, 1.2]), r = t([1.5, 1.8, 2.2]), rep = Math.sqrt(r * r - b * b);
    return { q: `La prévision a une erreur quadratique moyenne de ${n(r, 1)} m/s et un biais de ${n(b, 1)} m/s. Quel écart type d’erreur resterait après correction du biais ?`, unite: 'm/s', rep, d: 2, tol: 0.03, pieges: [[r - b, 'Ce sont les carrés qui s’additionnent, pas les valeurs.']],
      solution: `σ² = ${n(r, 1)}² − ${n(b, 1)}², donc σ = ${n(rep, 2)} m/s. Corriger le biais ne fait gagner que ${n(100 * (1 - rep / r), 0)} %.` };
  } },
};
export const tirer = (id, h = Math.random) => ({ id, nom: CALCULS[id].nom, cours: CALCULS[id].cours, tol: 0.05, ...CALCULS[id].faire((l) => l[Math.floor(h() * l.length)]) });
/** « 12,5 », « −3 », « 1.2e-4 » → nombre, sinon NaN. */
export const lireNombre = (t) => { const v = t.trim().replace(/[\s\u00a0\u202f]/g, '').replace(/[−–]/g, '-').replace(',', '.'); return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(v) ? Number(v) : NaN; };
export function corriger(c, v) {
  const pres = (a, b, tol) => Math.abs(a - b) <= Math.max(Math.abs(b) * tol, 0.51 * 10 ** -c.d);
  if (pres(v, c.rep, c.tol)) return { ok: true };
  return { ok: false, message: c.pieges.find(([p]) => pres(v, p, 0.03) && !pres(p, c.rep, c.tol))?.[1] };
}
