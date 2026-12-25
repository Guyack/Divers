// Affichage 3D : buste de couture, jupe cousue, imprimés dans le sens du droit-fil.
import * as T from '../vendor/three.js';

import { maille as enMaille, manteau } from './jupe.js';
import { clarte, melange, tuile } from './tissus.js';
import { duvet, etoffer, feuilleDetails, reliefFil, studio } from './etoffe.js';
import { RANGS_COL } from './maillage.js';
import { adoucir, affiner, completer, creuser, lisser, normales, porter } from './surface.js';

export function creerVue(conteneur) {
  const rendu = new T.WebGLRenderer({ antialias: true, alpha: true });
  rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = T.PCFShadowMap;
  rendu.toneMapping = T.NeutralToneMapping; // garde les couleurs choisies
  rendu.toneMappingExposure = 1.05;
  conteneur.append(rendu.domElement);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 10, 2000);
  const orbite = new T.OrbitControls(cam, rendu.domElement);
  orbite.enableDamping = true; orbite.enablePan = false; orbite.minDistance = 90; orbite.maxDistance = 520; orbite.maxPolarAngle = 1.75;
  scene.environment = studio(); scene.environmentIntensity = 0.42;
  const soleil = new T.DirectionalLight('#fff4e4', 1.75);
  soleil.position.set(-135, 125, 95); soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -150, right: 150, top: 130, bottom: -190, near: 10, far: 620 });
  soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 1.2; soleil.shadow.radius = 6;
  scene.add(soleil);
  const contre = new T.DirectionalLight('#ffe4da', 0.7); contre.position.set(130, 60, -100); scene.add(contre);

  const buste = new T.Group(); scene.add(buste);
  const mToile = new T.MeshStandardMaterial({ color: '#dccbb2', roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }); // reculé : son arête ne perce pas le tissu
  const mBois = new T.MeshStandardMaterial({ color: '#6b4128', roughness: 0.55 });
  const mFil = new T.LineBasicMaterial({ color: '#8d765a' });
  const sol = new T.Mesh(new T.CircleGeometry(190, 64), new T.ShadowMaterial({ opacity: 0.2 }));
  sol.material.onBeforeCompile = (o) => { // l'ombre se dissout en s'éloignant du pied
    o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSol;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSol = position.xy;');
    o.fragmentShader = o.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSol;').replace(/(gl_FragColor = vec4\( color, )(.*)( \);)/, '$1( $2 ) * ( 1.0 - smoothstep( 25.0, 175.0, length( vSol ) ) ) + 0.3 * exp( - dot( vSol, vSol ) / 700.0 )$3');
  };
  sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; scene.add(sol);

  // Deux étoffes : la principale, et celle des parties contrastées.
  const mTissu = new T.MeshPhysicalMaterial({ side: T.DoubleSide, roughness: 0.85 }), mContraste = mTissu.clone(), etoffes = [mTissu, mContraste];
  let contrastes = new Set(), tendu = false, col = null, cadreL = null;
  const mTension = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.9, vertexColors: true });
  const reglages = [mTissu, mContraste, mTension].map(etoffer);
  let epais = 0.15, filVisible = false, details = null;
  // Bouton à quatre trous et rebord.
  const mBouton = new T.MeshPhysicalMaterial({ color: '#f6efe2', roughness: 0.3, clearcoat: 0.4 }), gBouton = new T.LatheGeometry([[0, 0.12], [0.42, 0.12], [0.5, 0.2], [0.6, 0.24], [0.69, 0.2], [0.72, 0.1], [0.7, 0], [0, 0]].map(([x, y]) => new T.Vector2(x, y)), 32);
  {
    const c = document.createElement('canvas'), g = (c.width = c.height = 128) && c.getContext('2d'), q = gBouton.attributes.position, u = gBouton.attributes.uv;
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#4a4038';
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(64 + x * 12, 64 + y * 12, 6.5, 0, 7); g.fill(); }
    for (let i = 0; i < u.count; i++) u.setXY(i, 0.5 + q.getX(i) / 1.5, 0.5 + q.getZ(i) / 1.5);
    mBouton.map = new T.CanvasTexture(c); mBouton.map.colorSpace = T.SRGBColorSpace;
  }
  let lien = null, rapportes = null, boutons = null, poils = [], poil = 0, voile = false;
  let jupe = null, data = null, eclate = 0, cible = 0, hauteurSol = -110;

  const NV = 9, PIED = 4, NC = 22; // rangs du col rabattu ; rangs du pied d'un col tailleur ; rangs d'une capuche
  const LIEN = { tour: 96, rangs: 6, large: 4, long: 18 }; // mailles de la ceinture nouée
  function vider(g) { for (const o of [...g.children]) { o.geometry?.dispose(); g.remove(o); } }

  function poserCorps(corps) {
    vider(buste);
    const nt = 72, ny = 90, p = [], idx = [];
    const retrait = 0.35; // le tissu repose juste devant la toile du buste, et juste au-dessus des épaules
    const creux = (y) => 0.5 * Math.min(1, Math.max(0, (y - corps.yPoitrine) / 12));
    const { rond } = corps;
    for (let j = 0; j <= ny; j++) {
      const y = corps.bas + ((corps.haut - corps.bas) * j) / ny, [a] = corps.section(y);
      for (let i = 0; i < nt; i++) { const [x, z] = corps.surface(y, (i / nt) * 2 * Math.PI, (1 - retrait / a) * rond(y)); p.push(x, y - creux(y), z); }
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nt; i++) {
      const a = j * nt + i, b = j * nt + ((i + 1) % nt), c = a + nt, d = b + nt;
      idx.push(a, b, c, b, d, c);
    }
    // Fond arrondi et col.
    for (const [j, y, sens] of [[0, corps.bas - 1.5, -1], [ny, corps.haut + 1, 1]]) {
      const c = p.length / 3; p.push(0, y, 0);
      for (let i = 0; i < nt; i++) { const a = j * nt + i, b = j * nt + ((i + 1) % nt); idx.push(...(sens > 0 ? [a, b, c] : [b, a, c])); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, mToile); m.castShadow = m.receiveShadow = true; buste.add(m);
    // Lignes de couture du buste : milieux, côtés, taille.
    const ligne = (pts, boucle) => buste.add(new (boucle ? T.LineLoop : T.Line)(new T.BufferGeometry().setFromPoints(pts), mFil));
    for (const t of [0, 0.5, Math.PI / 2, Math.PI - 0.5, Math.PI, Math.PI + 0.5, -Math.PI / 2, -0.5]) ligne(Array.from({ length: 81 }, (_, i) => { const y = corps.bas + ((corps.haut - corps.bas) * i) / 80, [x, z] = corps.surface(y, t, (1 - 0.28 / corps.section(y)[0]) * rond(y)); return new T.Vector3(x, y - creux(y), z); }));
    ligne(Array.from({ length: 72 }, (_, i) => { const [x, z] = corps.surface(8, (i / 72) * 2 * Math.PI, 1 - 0.28 / corps.section(8)[0]); return new T.Vector3(x, 8, z); }), true);
    // Bras de toile, terminés par une pastille de bois.
    if (corps.bras) for (const s of [1, -1]) {
      const { d2, axe, lieu, long, rayon } = corps.bras, q = [], ix = [], nr = 40, nc = 28;
      for (let j = 0; j <= nr; j++) {
        const t = -5 + ((long + 5) * j) / nr, r = Math.max(0.2, t < 0 ? Math.sqrt(Math.max(0, 1 - (t / 5) ** 2)) * rayon(0) : rayon(t)) - 0.6;
        for (let i = 0; i < nc; i++) { const [x, y, z] = lieu(t, (i / nc) * 2 * Math.PI, r); q.push(s * x, y, z); }
      }
      for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) { const a = j * nc + i, b = j * nc + ((i + 1) % nc); ix.push(...(s > 0 ? [a, a + nc, b, b, a + nc, b + nc] : [a, b, a + nc, b, b + nc, a + nc])); }
      const ga = new T.BufferGeometry(); ga.setAttribute('position', new T.Float32BufferAttribute(q, 3)); ga.setIndex(ix); ga.computeVertexNormals();
      const o = new T.Mesh(ga, mToile); o.castShadow = o.receiveShadow = true; buste.add(o);
      const bout = new T.Mesh(new T.CylinderGeometry(rayon(long) - 0.3, rayon(long) - 0.3, 1.2, 28), mBois);
      const [bx, by, bz] = axe(long + 0.5); bout.position.set(s * bx, by, bz); bout.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(s * d2[0], d2[1], d2[2])); bout.castShadow = true; buste.add(bout);
    }
    // Jambes de toile.
    if (corps.jambe) for (const s of [1, -1]) {
      const { bas, haut, rayon, cx, forme } = corps.jambe, q = [], ix = [], nr = 60, nc = 36;
      for (let j = 0; j <= nr; j++) { const y = bas + ((haut + 3 - bas) * j) / nr, r = rayon(y) - 0.45, [ea, eb] = forme(y); for (let i = 0; i < nc; i++) { const a = (i / nc) * 2 * Math.PI; q.push(s * cx(Math.min(y, haut)) + Math.sin(a) * r * ea, y, Math.cos(a) * r * eb); } }
      for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) { const a = j * nc + i, b = j * nc + ((i + 1) % nc); ix.push(a, b, a + nc, b, b + nc, a + nc); }
      const ga = new T.BufferGeometry(); ga.setAttribute('position', new T.Float32BufferAttribute(q, 3)); ga.setIndex(ix); ga.computeVertexNormals();
      const o = new T.Mesh(ga, mToile); o.castShadow = o.receiveShadow = true; buste.add(o);
      const pied = new T.Mesh(new T.CylinderGeometry(rayon(bas) - 0.2, rayon(bas) - 0.2, 1.4, 32), mBois); pied.position.set(s * cx(bas), bas - 0.6, 0); pied.castShadow = true; buste.add(pied);
    }
    const cyl = (r0, r1, h, y, mat = mBois) => { const o = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 40), mat); o.position.y = y; o.castShadow = true; buste.add(o); return o; };
    const [cx, cz] = [corps.section(corps.haut)[0], corps.section(corps.haut)[1]];
    cyl(cx * 0.9, cx * 1.02, 2, corps.haut + 1.4).scale.z = cz / cx;
    const boule = new T.Mesh(new T.SphereGeometry(2.6, 24, 16), mBois); boule.position.y = corps.haut + 4.6; boule.castShadow = true; buste.add(boule);
    const h = corps.bas - hauteurSol;
    cyl(1.5, 1.5, h, corps.bas - h / 2);
    cyl(3, 17, 5, hauteurSol + 2.5);
  }

  /** Feuille de détails : coutures creusées et piqûres de chaque pièce. */
  function detailler(maille, patron) {
    const zones = [], par = new Map(), porteurs = new Set([...maille.ajouts.filter((a) => a.cote).map((a) => maille.pieces.indexOf(a.pc)), ...maille.surpiqures.flatMap((l) => l.map(([i]) => maille.pieces.findIndex((p) => i >= p.base && i < p.base + p.pts.length)))]), p = patron.params;
    const boite = (pts) => { const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys); return { x0, y0, l: Math.max(...xs) - x0, h: Math.max(...ys) - y0 }; };
    const jean = filVisible; // fil visible : double piqûre sur toutes les coutures
    maille.pieces.forEach((pc, n) => {
      const cle = porteurs.has(n) ? n : pc.pts;
      let z = par.get(cle);
      if (!z) {
        const lire = (l) => l.map((i) => pc.pts[i]), b = boite(pc.pts);
        // Bord de la pièce, tourné autour des arêtes utilisées une seule fois.
        const suite = new Map(), vus = new Set(pc.tris.flatMap(([i, j, k]) => [i + '_' + j, j + '_' + k, k + '_' + i]));
        for (const t of pc.tris) for (let e = 0; e < 3; e++) { const i = t[e], j = t[(e + 1) % 3]; if (!vus.has(j + '_' + i)) suite.set(i, j); }
        const contour = [], dep = suite.keys().next().value;
        for (let i = dep, q = 0; q < suite.size; q++) { contour.push(pc.pts[i]); i = suite.get(i); if (i === dep || i === undefined) break; }
        const piqures = [];
        for (const l of pc.lignes) {
          const pts = lire(l);
          if (manteau(patron.params)) continue; // un manteau se finit à la main, sans piqûre visible
          if (l.nom === 'ourlet' && pc.nom !== 'corsage' && !(p.volant && pc.nom === 'jupe')) piqures.push({ pts, d: [Math.max(0.6, pc.nom === 'manche' || pc.nom === 'volant' ? 1.8 : p.ourlet - 0.4)] });
          else if (l.nom === 'bande') piqures.push({ pts, d: [0.25] });
          else if (l.nom === 'encolure' && !patron.col) piqures.push({ pts, d: [0.6] });
          else if (l.nom === 'emmanchure' && !patron.manche) piqures.push({ pts, d: [0.6] });
          else if (jean && ['fourche', 'milieu'].includes(l.nom)) piqures.push({ pts, d: [0.25, 0.85] });
          else if (jean && l.nom !== 'pince' && pc.dos) piqures.push({ pts, d: [0.25, 0.85] });
        }
        // Ce que le col et les épaisseurs posées dessus laissent dans l'ombre.
        const fils = pc.nom === 'corsage' && patron.col?.tailleur?.[pc.dos ? 'dos' : 'devant'], ombres = manteau(p) ? maille.ajouts.filter((a) => a.pc === pc).map((a) => a.bord) : [];
        if (fils) ombres.push([...fils.map((f) => f.b), ...(pc.dos ? [] : [fils.at(-1).a])]);
        z = { ...b, ombres, contour: contour.length > 2 ? contour : pc.pts, coutures: [...pc.lignes.filter((l) => l.nom !== 'epaule' || !patron.empiecement?.avance).map(lire), ...cotes(pc, b, patron.params), ...[...patron.decoupes, ...(patron.empiecement?.lignes ?? [])].filter((o) => o && (o.zone === 'long' ? 'corsage' : o.zone) === pc.nom && o.dos === !!pc.dos).map((o) => o.pts)], piqures };
        zones.push(z); par.set(cle, z);
      }
      pc.zone = z;
    });
    for (const l of maille.surpiqures) {
      const pc = maille.pieces.find((q) => l[0][0] >= q.base && l[0][0] < q.base + q.pts.length);
      pc.zone.piqures.push({ pts: l.map(([i, j, k, u, v, w]) => [0, 1].map((c) => u * pc.pts[i - pc.base][c] + v * pc.pts[j - pc.base][c] + w * pc.pts[k - pc.base][c])), d: jean ? [0, 0.6] : [0] });
    }
    for (const a of maille.ajouts) {
      const n = a.bordure.length ? a.bordure.map((i) => a.pts[i]) : a.pts;
      a.zone = { ...boite(a.pts), contour: n, fentes: a.fentes, ombres: a.id === 'croisure' ? maille.ajouts.filter((o) => o !== a && o.pc === a.pc).map((o) => o.bord) : [], coutures: [], piqures: a.piqures ?? (a.fil ? [] : [{ pts: [...n, n[0]], d: a.id === 'patte' ? [0.4] : jean ? [0.25, 0.85] : [0.25] }]) };
      zones.push(a.zone);
    }
    const t = maille.tombant, large = !t ? 0 : t.lies ? t.colonnes : (t.bord.length * 0.9) / maille.finesse, zCol = t && { x0: 0, y0: 0, l: large, h: 7, contour: [[0, 0], [large, 0], [large, 7], [0, 7]], coutures: t.capuche ? [[[large / 2, 0], [large / 2, 7]]] : [], piqures: t.lies || t.capuche ? [] : [{ pts: [[0, 0], [0, 7], [large, 7], [large, 0]], d: [0.35] }] };
    if (zCol) zones.push(zCol);
    const zLien = maille.serre && { x0: 0, y0: 0, l: 30, h: 5, contour: [[0, 0], [30, 0], [30, 5], [0, 5]], coutures: [], piqures: [{ pts: [[0, 0], [30, 0]], d: [0.4] }, { pts: [[30, 5], [0, 5]], d: [0.4] }] };
    if (zLien) zones.push(zLien);
    const f = feuilleDetails(zones);
    details?.dispose(); details = f.texture;
    for (const r of reglages) r.tDetail.value = details;
    return { lieu: f.lieu, zCol, zLien };
  }

  /** Couches de duvet, seulement pour une matière à poil. */
  /** Tissu voilé pour voir le mannequin dessous. */
  function voiler() {
    for (const m of etoffes) { m.transparent = voile || m.userData.opacite < 1; m.opacity = voile ? 0.42 : (m.userData.opacite ?? 1); m.needsUpdate = true; }
  }

  function velouter() {
    for (const o of poils) { scene.remove(o); o.dispose(); }
    poils = poil && !tendu && !voile ? [jupe, rapportes, col, lien].filter((o) => o.visible).map((o) => { const d = duvet(o); d.porteur = o; return d; }) : [];
    if (poils.length) scene.add(...poils);
  }

  function poserJupe(maille, patron) {
    if (jupe) { scene.remove(jupe, rapportes, boutons, col, lien); for (const o of [jupe, rapportes, col, lien]) o.geometry.dispose(); boutons.dispose(); }
    const s = affiner(maille), n = s.n, uv = new Float32Array(2 * n), ici = new Float32Array(2 * n), det = new Float32Array(2 * n), plat = new Float32Array(3 * s.nb);
    const L = patron.params.longueur;
    // Pourtour de chaque pièce rapportée : ses arêtes utilisées une seule fois.
    for (const a of maille.ajouts) {
      const vus = new Set(a.tris.flatMap(([i, j, k]) => [i + '_' + j, j + '_' + k, k + '_' + i])), suite = new Map();
      for (const t of a.tris) for (let e = 0; e < 3; e++) { const i = t[e], j = t[(e + 1) % 3]; if (!vus.has(j + '_' + i)) suite.set(i, j); }
      a.bordure = [];
      for (let i = suite.keys().next().value, q = 0; q < suite.size && i !== undefined; q++) { a.bordure.push(i); i = suite.get(i); if (i === a.bordure[0]) break; }
    }
    const { lieu, zCol, zLien } = detailler(maille, patron), piece = new Int32Array(n);
    maille.pieces.forEach((pc, q) => { pc.decalage = maille.pieces.findIndex((o) => o.nom === pc.nom && o.dos === pc.dos) + (pc.nom === 'manche' && pc.signe < 0 ? 0.5 : 0); for (let i = 0; i < pc.pts.length; i++) piece[pc.base + i] = q; });
    for (let i = s.nb; i < s.n1; i++) piece[i] = piece[s.parents[2 * (i - s.nb)]];
    for (let i = s.n1; i < n; i++) piece[i] = piece[s.sources[Math.floor((i - s.n1) / 3)]];
    for (let k = 0; k < n; k++) {
      const pc = maille.pieces[piece[k]], x = s.plat[2 * k], y = s.plat[2 * k + 1];
      uv[2 * k] = pc.signe * x; uv[2 * k + 1] = -y;
      ici[2 * k] = pc.signe * x + pc.decalage * 17.3; ici[2 * k + 1] = y + pc.decalage * 11.9; // les faux plis passent d'une moitié à l'autre
      det.set(lieu(pc.zone, x, y), 2 * k);
    }
    for (const pc of maille.pieces) pc.pts.forEach((p, i) => {
      const k = pc.base + i, m = pc.nom === 'manche';
      // Vue éclatée : les pièces à plat, devant et derrière le buste.
      const xb = pc.signe * ((m ? -p[0] : p[0]) + pc.decal[0] + (pc.dos ? 5 : 0));
      plat[3 * k] = xb; plat[3 * k + 1] = -p[1] + pc.decal[1]; plat[3 * k + 2] = pc.dos ? -42 : 42;
    });
    const attr = (g, o) => { for (const [k, [a, t]] of Object.entries(o)) g.setAttribute(k, new T.BufferAttribute(a, t)); return g; };
    const g = attr(new T.BufferGeometry(), { position: [new Float32Array(3 * n), 3], normal: [new Float32Array(3 * n), 3], color: [new Float32Array(3 * n), 3], uv: [uv, 2], plat: [ici, 2], detail: [det, 2], creux: [new Float32Array(n), 1] });
    g.setIndex(new T.BufferAttribute(s.index, 1));
    jupe = new T.Mesh(g, etoffes); jupe.castShadow = jupe.receiveShadow = true; jupe.frustumCulled = false;
    // Pièces rapportées : le dessus, puis une tranche qui descend jusqu'au tissu.
    const lies = [], haut = [], ruv = [], rplat = [], rdet = [], rix = [];
    for (const a of maille.ajouts) {
      const o = a.pc.signe * (a.pc.dos ? -1 : 1), deb = lies.length, na = a.pts.length, nt = a.bordure.length;
      const point = (i, h) => { const [x, y] = a.pts[i]; lies.push(a.lies[i]); haut.push(h); ruv.push(a.pc.signe * x, -y); rplat.push(x + 5, y + 31); rdet.push(...lieu(a.zone, x, y)); };
      a.pts.forEach((_, i) => point(i, a.niveaux[i])); a.bordure.forEach((i) => point(i, null));
      a.debut = rix.length;
      let sens = 1;
      for (const [i, j, k] of a.tris) { const [A, B, C] = [a.pts[i], a.pts[j], a.pts[k]], s = ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) * o; sens = s; rix.push(deb + i, deb + (s > 0 ? k : j), deb + (s > 0 ? j : k)); }
      a.bordure.forEach((i, q) => { const j = a.bordure[(q + 1) % nt], b0 = deb + na + q, b1 = deb + na + ((q + 1) % nt), t = [deb + i, b0, deb + j, deb + j, b0, b1]; rix.push(...(sens > 0 ? t.reverse() : t)); });
      a.nombre = rix.length - a.debut;
    }
    const nr = lies.length, ra = attr(new T.BufferGeometry(), { position: [new Float32Array(3 * nr), 3], normal: [new Float32Array(3 * nr), 3], color: [new Float32Array(3 * nr).fill(0.9), 3], uv: [new Float32Array(ruv), 2], plat: [new Float32Array(rplat), 2], detail: [new Float32Array(rdet), 2], creux: [Float32Array.from(haut, (h) => (h === null && manteau(patron.params) ? 1 : 0)), 1] });
    ra.setIndex(rix);
    rapportes = new T.Mesh(ra, etoffes); rapportes.castShadow = rapportes.receiveShadow = true; rapportes.frustumCulled = false; rapportes.visible = nr > 0;
    boutons = new T.InstancedMesh(gBouton, mBouton, Math.max(1, maille.boutons.length)); boutons.count = maille.boutons.length; boutons.castShadow = true; boutons.frustumCulled = false;
    // Tombant du col chemise : une surface rabattue qui part du haut du pied de col.
    const kg = new T.BufferGeometry(), t = maille.tombant, nu = t ? (t.colonnes ?? t.bord.length) : 0, rg = t?.lies ? PIED + RANGS_COL : t?.capuche ? NC : NV, nk = nu * (rg + 1), kuv = [], kdet = [], ix = [];
    for (let j = 0; j <= rg; j++) for (let i = 0; i < nu; i++) { kuv.push(t.capuche ? ((i - (nu - 1) / 2) * 1.2 * (1 + 0.7 * Math.max(0, j / rg - 0.4))) / maille.finesse : i * (t.lies ? 1 : 1.2 / maille.finesse), j * (t.lies ? 0.6 : t.capuche ? 1.6 : 0.9)); kdet.push(...lieu(zCol, (i / (nu - 1)) * zCol.l, (j / rg) * zCol.h)); }
    for (let j = 0; j < rg; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i, b = a + 1; ix.push(a, a + nu, b, b, a + nu, b + nu); }
    attr(kg, { position: [new Float32Array(3 * nk), 3], uv: [new Float32Array(kuv), 2], plat: [new Float32Array(kuv), 2], detail: [new Float32Array(kdet), 2], creux: [new Float32Array(nk), 1], color: [new Float32Array(3 * nk).fill(0.9), 3] });
    kg.setIndex(ix);
    col = new T.Mesh(kg, mTissu); col.castShadow = col.receiveShadow = true; col.frustumCulled = false; col.visible = nu > 0;
    lien = creerLien(attr, lieu, zLien);
    scene.add(jupe, rapportes, boutons, col, lien);
    data = { maille, patron, plat, L, large: patron.manche && patron.params.longueurManche > 40 ? 142 : 105, lies, haut, s, creux: new Float32Array(Math.max(...maille.particule) + 1), dernier: null };
    repartir(maille);
  }

  /** Attribue à chaque pièce son étoffe. */
  function repartir(maille) {
    const partie = { ceinture: 'ceinture', pied: 'col', manche: 'manche', poignet: 'poignet', volant: 'volant', bordcote: 'bordcote' }, lequel = (k) => (contrastes.has(k) ? 1 : 0);
    jupe.geometry.clearGroups(); rapportes.geometry.clearGroups();
    maille.pieces.forEach((p, i) => jupe.geometry.addGroup(data.s.groupes[i].debut, data.s.groupes[i].nombre, lequel(partie[p.nom] ?? (p.nom === 'jupe' && maille.pieces.some((q) => q.nom === 'corsage') ? 'bas' : null))));
    for (const a of maille.ajouts) if (a.id !== 'empiecement' || contrastes.has('empiecement')) rapportes.geometry.addGroup(a.debut, a.nombre, lequel(a.id));
    col.material = etoffes[lequel('col')]; lien.material = etoffes[lequel('lien')];
    jupe.material = tendu ? mTension : etoffes;
    velouter();
  }

  /** Côtes en relief des bord-côtes d'un sweat. */
  function cotes(pc, b, p) {
    if (p.vetement !== 'sweat' || !['bordcote', 'poignet'].includes(pc.nom)) return [];
    return Array.from({ length: Math.floor(b.l / 0.7) }, (_, i) => { const x = b.x0 + (i + 0.5) * 0.7; return [[x, b.y0], [x, b.y0 + b.h]]; });
  }

  /** Ceinture nouée : un anneau, deux passants, un nœud et deux pans, posés à chaque image sur le tissu qu'elle serre. */
  function creerLien(attr, lieu, zone) {
    const uvs = [], dets = [], ix = [], grille = (nu, nv, f, montant) => { // montant : les rangs vont du bas vers le haut
      const b = uvs.length / 2;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [u, v] = f(i / nu, j / nv); uvs.push(u, v); dets.push(...lieu(zone, Math.abs((u % 60) - 30) % 30, Math.min(5, Math.max(0, v)))); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; ix.push(...(montant ? [a, a + 1, c, a + 1, c + 1, c] : [a, c, a + 1, a + 1, c, c + 1])); }
    };
    if (zone) {
      grille(LIEN.tour, LIEN.rangs, (u, v) => [u * 90, v * 5], true);
      for (const s of [0, 1]) grille(2, 6, (u, v) => [40 * s + u * 1.2, 1 + v * 3]);
      grille(16, 10, (u, v) => [u * 8, 0.8 + v * 3.4], true);
      for (const s of [0, 1]) grille(LIEN.large, LIEN.long, (u, v) => [20 * s + v * 30, u * 5]);
    }
    const n = uvs.length / 2, g = attr(new T.BufferGeometry(), { position: [new Float32Array(3 * n), 3], normal: [new Float32Array(3 * n), 3], uv: [new Float32Array(uvs), 2], plat: [new Float32Array(uvs), 2], detail: [new Float32Array(dets), 2], creux: [new Float32Array(n), 1], color: [new Float32Array(3 * n).fill(0.9), 3] });
    g.setIndex(ix);
    const o = new T.Mesh(g, mTissu); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.visible = !!zone;
    return o;
  }

  function ceindre(x, e) {
    const { maille, patron } = data, P = lien.geometry.attributes.position.array, NA = LIEN.tour, h = maille.serre.h, surplus = 0.2 + epais + (manteau(patron.params) ? 0.1 : 0);
    // Relief sous la ceinture, par angle, et devant du vêtement sous le nœud, par carreaux de 1 cm.
    const tour = new Float32Array(NA), NX = 25, NY = 48, devant = new Float32Array(NX * NY).fill(-99);
    for (const pc of maille.pieces) {
      if (pc.nom !== 'corsage') continue;
      for (const [i, j, k] of pc.tris) {
        const [A, B, C] = [i, j, k].map((q) => 3 * maille.particule[pc.base + q]), hautes = [x[A + 1], x[B + 1], x[C + 1]];
        if (Math.min(...hautes) > h || Math.max(...hautes) < -NY + 5) continue;
        for (let u = 0; u <= 3; u++) for (let v = 0; v <= 3 - u; v++) {
          const w = 3 - u - v, X = (x[A] * u + x[B] * v + x[C] * w) / 3, Y = (x[A + 1] * u + x[B + 1] * v + x[C + 1] * w) / 3, Z = (x[A + 2] * u + x[B + 2] * v + x[C + 2] * w) / 3;
          if (Math.abs(Y) <= h) { const a = Math.round((Math.atan2(X, Z) / 2 / Math.PI + 1) * NA) % NA; tour[a] = Math.max(tour[a], Math.hypot(X, Z)); }
          const cx = Math.round(X + 12), cy = Math.round(4 - Y);
          if (Z > 0 && cx >= 0 && cx < NX && cy >= 0 && cy < NY) devant[cy * NX + cx] = Math.max(devant[cy * NX + cx], Z);
        }
      }
    }
    // Tendue, elle passe d'un relief à l'autre sans suivre les creux.
    const plus = tour.map((_, a) => { let m = 0; for (let d = -4; d <= 4; d++) m = Math.max(m, tour[(a + d + NA) % NA] - Math.abs(d) * 0.06); return m; }), ligne = (a) => { let s = 0; for (let d = -3; d <= 3; d++) s += plus[(a + d + 2 * NA) % NA]; return s / 7; };
    const croise = (t) => (manteau(patron.params) ? 0.55 * Math.exp(-((t / 0.75) ** 4)) : 0); // la croisure et les boutons font une épaisseur de plus
    let k = 0;
    const mettre = (X, Y, Z) => { P[k++] = X; P[k++] = Y + 60 * e; P[k++] = Z; }, profil = [[-0.7, -h], [0, -h], [0.12, -h / 2], [0.14, 0], [0.12, h / 2], [0, h], [-0.7, h]];
    const rayon = (a) => { const q = ((a / 2 / Math.PI + 2) % 1) * NA, i = Math.floor(q), f = q - i, s = Math.atan2(Math.sin(a), Math.cos(a)); return ligne(i) * (1 - f) + ligne(i + 1) * f + surplus + croise(s); };
    for (const [d, y] of profil) for (let i = 0; i <= NA; i++) { const a = (i / NA) * 2 * Math.PI - Math.PI, r = rayon(a) + d; mettre(Math.sin(a) * r, y, Math.cos(a) * r); }
    for (const s of [-1, 1]) for (let j = 0; j <= 6; j++) for (let i = 0; i <= 2; i++) { const a = s * (Math.PI / 2 + (i - 1) * 0.045), bout = j === 0 || j === 6, r = rayon(a) + (bout ? -0.4 : 0.34); mettre(Math.sin(a) * r, (h + 0.6) * (1 - j / 3), Math.cos(a) * r); }
    // Nœud : un coussin aplati, un peu de travers.
    const z0 = rayon(0) + 0.35;
    for (let j = 0; j <= 10; j++) for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * 2 * Math.PI, b = (j / 10) * Math.PI, pli = 1 + 0.05 * Math.cos(5 * a), X = Math.sin(b) * Math.cos(a) * 1.9 * pli, Y = Math.cos(b) * 2.7, Z = Math.sin(b) * Math.sin(a) * 1.15 * pli;
      mettre(X * 0.95 - Y * 0.3, Y * 0.95 + X * 0.3, z0 + Z);
    }
    for (let q = 1; q < 4; q++) for (let i = 0; i < NX * NY; i++) if (devant[i] < -90) { const l = [i - 1, i + 1, i - NX, i + NX].filter((v) => v >= 0 && v < NX * NY && devant[v] > -90); if (l.length) devant[i] = Math.max(...l.map((v) => devant[v])) - 0.01; }
    const fond = (X, Y) => { let m = -99; const cx = Math.round(X + 12), cy = Math.round(4 - Y); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const u = cx + a, v = cy + b; if (u >= 0 && u < NX && v >= 0 && v < NY) m = Math.max(m, devant[v * NX + u]); } return m; };
    // Pans : ils sortent du nœud, se posent sur le devant et tombent d'aplomb.
    for (const s of [-1, 1]) {
      const l = Math.min(s < 0 ? 33 : 29, patron.params.longueur - 6), pli = []; let z = z0 + 0.5;
      const bas = manteau(patron.params) ? 1.05 : 0.5;
      for (let j = 0; j <= LIEN.long; j++) {
        const v = j / LIEN.long, y = -1.2 - l * v, c = s * (0.9 + 2.6 * Math.min(1, v * 2.2)) + s * 1.2 * v;
        const libre = Math.max(...[-2, 0, 2].map((d) => fond(c + d, y))) + bas;
        z = Math.max(libre, z - 0.35); pli.push([c, y, z, 1.1 + 1.4 * Math.min(1, v * 4)]);
      }
      for (const [j, [c, y, z, m]] of pli.entries()) for (let i = 0; i <= LIEN.large; i++) { const u = (i / LIEN.large) * 2 - 1, v = j / LIEN.long; mettre(c + u * m, y + (v > 0.99 ? -0.8 * u * s : 0), z + 0.22 * Math.cos(u * 2.2 + s) * (1 - 0.5 * v) + 0.12 * Math.sin(v * 9 + 2 * s)); }
    }
    lien.geometry.attributes.position.needsUpdate = true;
    lien.geometry.computeVertexNormals();
    lien.visible = e < 0.5;
  }

  /** Relief du vêtement autour du cou : rayon le plus grand vu à chaque angle, de haut en bas. */
  function relever(x, bord, profond) {
    const c = [0, 0]; for (const b of bord) { c[0] += x[b] / bord.length; c[1] += x[b + 2] / bord.length; }
    const NA = 72, PY = 0.4, NY = Math.ceil(profond / PY), sommet = Math.max(...bord.map((b) => x[b + 1])), relief = new Float32Array(NA * NY);
    const noter = (X, Y, Z) => {
      const r = Math.hypot(X - c[0], Z - c[1]), h = Math.max(0, Math.floor((sommet - Y) / PY)), a = Math.round(((Math.atan2(X - c[0], Z - c[1]) / 2 / Math.PI) * NA + NA) % NA) % NA;
      if (h < NY && r > relief[h * NA + a]) relief[h * NA + a] = r;
    };
    for (const [ia, ib, ic] of data.maille.tris) {
      const A = 3 * ia, B = 3 * ib, C = 3 * ic;
      if (Math.max(x[A + 1], x[B + 1], x[C + 1]) < sommet - profond - 0.4) continue;
      for (let u = 0; u <= 3; u++) for (let v = 0; v <= 3 - u; v++) { const w = 3 - u - v; noter((x[A] * u + x[B] * v + x[C] * w) / 3, (x[A + 1] * u + x[B + 1] * v + x[C + 1] * w) / 3, (x[A + 2] * u + x[B + 2] * v + x[C + 2] * w) / 3); }
    }
    for (let h = 1; h < NY; h++) for (let a = 0; a < NA; a++) relief[h * NA + a] = Math.max(relief[h * NA + a], relief[(h - 1) * NA + a]);
    const dehors = (a, y) => {
      const h = Math.min(NY - 1, Math.max(0, (sommet - y) / PY)), q = ((a / 2 / Math.PI) * NA + 2 * NA) % NA, i = Math.floor(q), f = q - i, h0 = Math.floor(h), h1 = Math.min(NY - 1, h0 + 1), lig = (n) => relief[n * NA + (i % NA)] * (1 - f) + relief[n * NA + ((i + 1) % NA)] * f;
      return lig(h0) * (1 - h + h0) + lig(h1) * (h - h0);
    };
    return { c, dehors };
  }

  /**
   * Capuche rabattue dans le dos. Chaque fil monte contre le cou, roule vers l'extérieur et retombe :
   * à peine devant, sur toute la profondeur de la capuche au milieu dos, où elle garde un peu d'air.
   */
  function encapuchonner(x, e) {
    const { bord, capuche } = data.maille.tombant, n = bord.length, P = col.geometry.attributes.position.array, chute = Math.min(26, capuche.profondeur * 0.72), { c, dehors } = relever(x, bord, chute + 4), doux = (t) => { const q = Math.max(0, Math.min(1, t)); return q * q * (3 - 2 * q); };
    bord.forEach((b, i) => {
      const u = i / (n - 1), s = (1 - Math.cos(2 * Math.PI * u)) / 2, r0 = Math.hypot(x[b] - c[0], x[b + 2] - c[1]), y0 = x[b + 1], a0 = Math.atan2(x[b] - c[0], x[b + 2] - c[1]);
      const f = doux((s - 0.4) / 0.5), tire = 0.24 * doux((Math.abs(a0) - 0.9) / 0.7); // la poche se resserre entre les omoplates
      const h = 1.1 + 1.9 * s ** 0.7, R = 1 + 1.3 * s, d = 0.4 + 1.2 * (1 - s) ** 3 + 1.4 * f + chute * f * (0.78 + 0.22 * s) + h, air = 0.5 * s + 4.2 * f;
      for (let j = 0; j <= NC; j++) {
        const k = 3 * (j * n + i);
        let r, y, a = a0;
        if (j <= 4) { const t = j / 4; r = r0 - 0.35 * Math.sin(Math.PI * t) * s; y = y0 + h * t; } // contre le cou
        else if (j <= 11) { const t = ((j - 4) / 7) * Math.PI; r = r0 + R * (1 - Math.cos(t)); y = y0 + h + R * Math.sin(t) * 0.8; } // le rouleau
        else {
          const t = (j - 11) / (NC - 11), fin = Math.max(0, (t - 0.8) / 0.2);
          y = y0 + h - d * t; a = Math.sign(a0) * (Math.PI - (Math.PI - Math.abs(a0)) * (1 - tire * doux(t / 0.45)));
          r = dehors(a, y) + 0.45 + air * Math.sin(Math.PI * t ** 1.25) ** 0.62 * (1 + 0.09 * Math.sin(9 * t + 5 * Math.abs(u - 0.5))) - 0.1 * fin;
          if (t < 0.25) r = Math.max(r, r0 + 2 * R);
        }
        P[k] = c[0] + Math.sin(a) * r; P[k + 1] = y + 60 * e; P[k + 2] = c[1] + Math.cos(a) * r;
      }
    });
    col.geometry.attributes.position.needsUpdate = true;
    col.geometry.computeVertexNormals();
  }

  /** Rabat le col : chaque fil descend du pied de col et s'écarte juste assez pour rester par-dessus la chemise. */
  function rabattre(x, e) {
    const t = data.maille.tombant, n = t.bord.length, P = col.geometry.attributes.position.array;
    const { c, dehors } = relever(x, t.bord, 13.6);
    // Bord du tombant dessiné à la main : du milieu dos (0) à la pointe (1).
    const ecart = (k) => { if (!t.ecarts) return [0, 0]; const v = Math.max(0, k) * (t.ecarts.length - 1), i = Math.min(t.ecarts.length - 2, Math.floor(v)); return [0, 1].map((c) => t.ecarts[i][c] + (t.ecarts[i + 1][c] - t.ecarts[i][c]) * (v - i)); };
    t.bord.forEach((b, i) => {
      const u = i / (n - 1), f = Math.min(u, 1 - u), devant = Math.exp(-((f / 0.13) ** 2)), [ex, ey] = ecart(1 - 2 * f), l = Math.max(1, t.arriere + (t.pointe - t.arriere) * Math.exp(-f / 0.09) - ey);
      let r = Math.hypot(x[b] - c[0], x[b + 2] - c[1]) + 0.1, y = x[b + 1] + 0.25;
      const a0 = Math.atan2(x[b] - c[0], x[b + 2] - c[1]), ouvre = (u < 0.5 ? 1 : -1) * (0.42 * devant - (ex * devant) / r);
      for (let j = 0; j <= NV; j++) {
        const a = a0 + ouvre * (j / NV) + (u < 0.5 ? 1 : -1) * 0.05 * devant, k = 3 * (j * n + i), s = Math.sin(a), z = Math.cos(a);
        P[k] = c[0] + s * r; P[k + 1] = y + 60 * e; P[k + 2] = c[1] + z * r;
        const pas = l / NV;
        for (let q = 0; q <= 12; q++) { // on descend, et on s'ouvre si le buste gêne
          const inc = (q / 12) * 1.45, y1 = y - pas * Math.cos(inc), r1 = r + pas * Math.sin(inc) + (j < 1 ? 0.35 : 0), libre = dehors(a, y1) + 0.35;
          if (q === 12 || r1 >= libre) { y = y1; r = r1; break; }
        }
      }
    });
    col.geometry.attributes.position.needsUpdate = true;
    col.geometry.computeVertexNormals();
  }

  /** Col tailleur : le pied monte de l'encolure, puis le tombant redescend se poser sur les épaules. */
  function enrouler(P, N, e) {
    const t = data.maille.tombant, n = t.colonnes, K = col.geometry.attributes.position.array, p = [0, 0, 0], q = [0, 0, 0], a = [0, 0, 0], dessus = 0.14 + epais;
    for (let i = 0; i < n; i++) {
      const lies = (j) => t.lies[i * RANGS_COL + j], bout = i === 0 || i === n - 1, h = t.pieds[i], mettre = (j, x, y, z) => { const k = 3 * (j * n + i); K[k] = x; K[k + 1] = y + 60 * e; K[k + 2] = z; };
      porter(P, N, lies(0), 0, a, q);
      const cou = Math.hypot(a[0], a[2]) || 1, vx = -a[0] / cou, vz = -a[2] / cou; // vers le cou
      for (let j = 0; j < PIED; j++) { const s = j / PIED; mettre(j, a[0] + vx * h * 0.16 * s, a[1] + h * s, a[2] + vz * h * 0.16 * s); }
      for (let j = 0; j < RANGS_COL; j++) {
        const f = j / (RANGS_COL - 1), r = (1 - f) * (1 + 0.55 * f), v = (0.16 * (1 - f) - 0.5 * Math.sin(Math.PI * f) * 0.35) * h;
        porter(P, N, lies(j), bout ? 0 : dessus, p, q);
        mettre(PIED + j, p[0] + vx * v, p[1] + h * r, p[2] + vz * v);
      }
      porter(P, N, lies(RANGS_COL - 1), 0, p, q); mettre(PIED + RANGS_COL, p[0], p[1], p[2]); // tranche du bord
    }
    col.geometry.attributes.position.needsUpdate = true;
    col.geometry.computeVertexNormals();
  }

  function actualiser(brut, tension) {
    data.dernier = [brut, tension];
    const x = lisser(data.s, data.maille.tris, brut, adoucir(data.maille.tris, normales(data.maille.tris, brut), 1));
    const { maille, plat, lies, haut: niveau, s, creux } = data, g = jupe.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, Cr = g.attributes.creux.array;
    const nor = adoucir(maille.tris, normales(maille.tris, x)), e = eclate * eclate * (3 - 2 * eclate);
    creuser(maille.tris, x, nor, creux);
    for (const pc of maille.pieces) for (let q = 0; q < pc.pts.length; q++) {
      const k = pc.base + q, p = maille.particule[k], zp = pc.dos ? -1 : 1;
      Cr[k] = creux[p] * (1 - e);
      for (let c = 0; c < 3; c++) {
        P[3 * k + c] = x[3 * p + c] * (1 - e) + plat[3 * k + c] * e;
        N[3 * k + c] = nor[3 * p + c] * (1 - e) + (c === 2 ? zp * e : 0);
      }
    }
    completer(s, P, N, Cr, epais);
    if (tension) {
      const C = g.attributes.color.array, teinte = new T.Color();
      const paliers = [[0, '#f4efe6'], [0.01, '#f6d55c'], [0.03, '#e8622c'], [0.06, '#9c1230']].map(([v, c]) => [v, new T.Color(c)]);
      for (let k = 0; k < s.nb; k++) {
        const v = tension[maille.particule[k]];
        let i = 0; while (i < 2 && v > paliers[i + 1][0]) i++;
        const [v0, c0] = paliers[i], [v1, c1] = paliers[i + 1];
        teinte.copy(c0).lerp(c1, Math.min(1, Math.max(0, (v - v0) / (v1 - v0)))).toArray(C, 3 * k);
      }
      for (let i = s.nb; i < s.n1; i++) for (let c = 0; c < 3; c++) C[3 * i + c] = (C[3 * s.parents[2 * (i - s.nb)] + c] + C[3 * s.parents[2 * (i - s.nb) + 1] + c]) / 2;
      for (let i = s.n1; i < s.n; i++) for (let c = 0; c < 3; c++) C[3 * i + c] = C[3 * s.sources[Math.floor((i - s.n1) / 3)] + c];
      g.attributes.color.needsUpdate = true;
    }
    if (maille.tombant) { if (maille.tombant.lies) enrouler(P, N, e); else if (maille.tombant.capuche) encapuchonner(x, e); else rabattre(x, e); col.visible = e < 0.5; for (const o of poils) o.visible = o.porteur.visible; }
    if (maille.serre) { ceindre(x, e); for (const o of poils) o.visible = o.porteur.visible; }
    const p = [0, 0, 0], q = [0, 0, 0];
    if (lies.length) {
      const RP = rapportes.geometry.attributes.position, RN = rapportes.geometry.attributes.normal, dessus = 0.12 + epais;
      lies.forEach((l, i) => { porter(P, N, l, niveau[i] === null ? (manteau(data.patron.params) ? -0.25 : -0.05) : dessus * niveau[i], p, q); RP.array.set(p, 3 * i); RN.array.set(q, 3 * i); });
      RP.needsUpdate = RN.needsUpdate = true;
    }
    const mat = new T.Matrix4(), rot = new T.Quaternion(), haut = new T.Vector3(0, 1, 0), g0 = manteau(data.patron.params) ? 1.6 : 1, un = new T.Vector3(g0, g0, g0), petit = new T.Vector3(1.1, 1.1, 1.1);
    maille.boutons.forEach((l, i) => { porter(P, N, l, 0.24 + epais + maille.niveaux[i] * (0.12 + epais), p, q); rot.setFromUnitVectors(haut, new T.Vector3(...q).normalize()); boutons.setMatrixAt(i, mat.compose(new T.Vector3(...p), rot, i < maille.petits ? un : petit)); });
    boutons.instanceMatrix.needsUpdate = true;
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.creux.needsUpdate = true;
  }

  const vue = {
    /** fixe : la caméra ne bouge pas, même si la longueur change. */
    poser(corps, maille, patron, fixe) {
      hauteurSol = Math.min(-105, -patron.params.longueur - 14);
      sol.position.y = hauteurSol;
      poserCorps(corps); poserJupe(maille, patron);
      if (!fixe && cadreL !== null && Math.abs(cadreL - data.L - data.large) > 10) vue.cadrer(orbite.getAzimuthalAngle());
    },
    actualiser,
    /** o : { tissu, matiere, motif, couleur, couleur2, echelle, contraste: [parties], couleurContraste, couleurBouton }. */
    habiller(o) {
      const m = o.matiere;
      [[mTissu, o.couleur, o.motif], [mContraste, o.couleurContraste, 'uni']].forEach(([mat, c, motif], i) => {
        const [toile, cm, grain] = tuile({ ...o, couleur: c, motif }), r = reglages[i];
        mat.map?.dispose();
        const t = new T.CanvasTexture(toile);
        t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / cm[0], 1 / cm[1]); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
        mat.map = t; mat.roughness = m.rugueux; mat.sheen = m.brillant; mat.sheenRoughness = 0.45;
        mat.sheenColor.set(o.reflet && motif === 'photo' ? melange(o.reflet, '#ffffff', 0.15) : melange(c, '#ffffff', 0.35));
        r.uPoil.value = m.poil ?? 0; r.uReflet.value.copy(mat.sheenColor);
        mat.userData.opacite = m.opacite ?? 1;
        r.tFil.value.dispose(); r.tFil.value = reliefFil(grain, (cm[0] + cm[1]) / 2, 0.012); r.cmFil.value.set(...cm); r.uFil.value = m.relief; r.uFroisse.value = m.froisse;
        r.uPique.value.set(m.fil ?? melange(c, clarte(c) < 0.25 ? '#ffffff' : '#000000', 0.18));
      });
      voiler();
      mBouton.color.set(o.couleurBouton);
      const avant = [epais, filVisible];
      epais = m.epais; filVisible = !!m.fil; poil = m.poil ?? 0;
      if (jupe && avant[1] !== filVisible) detailler(data.maille, data.patron);
      if (jupe && avant[0] !== epais && data.dernier) actualiser(...data.dernier);
      contrastes = new Set(o.contraste);
      if (jupe) repartir(data.maille);
    },
    tension(actif) { tendu = actif; if (jupe) repartir(data.maille); },
    voiler(actif) { if (voile === actif) return; voile = actif; voiler(); if (jupe) velouter(); },
    /** Place à l'écran d'un point de l'espace, en pixels. */
    projeter(p) {
      cam.updateMatrixWorld();
      const v = new T.Vector3(...p).project(cam), e = rendu.domElement;
      return [((v.x + 1) / 2) * e.clientWidth, ((1 - v.y) / 2) * e.clientHeight];
    },
    /** Pixels par centimètre à la hauteur d'un point, et direction de l'œil. */
    echelle(p) { const d = cam.position.distanceTo(new T.Vector3(...p)); return rendu.domElement.clientHeight / (2 * d * Math.tan((cam.fov * Math.PI) / 360)); },
    /** Vers la droite de l'écran, et rayon qui part de l'œil par un pixel. */
    droite() { return [cam.matrixWorld.elements[0], cam.matrixWorld.elements[1], cam.matrixWorld.elements[2]]; },
    rayon(x, y) { const e = rendu.domElement, v = new T.Vector3((2 * x) / e.clientWidth - 1, 1 - (2 * y) / e.clientHeight, 0.5).unproject(cam).sub(cam.position).normalize(); return [cam.position.toArray(), v.toArray()]; },
    regard() { return cam.position.clone().sub(orbite.target).normalize().toArray(); },
    eclater(v) { cible = v ? 1 : 0; },
    /** Avance l'animation des pièces ; vrai si l'image change. */
    animer(vite) {
      if (eclate === cible) return false;
      eclate = vite ? cible : cible > eclate ? Math.min(cible, eclate + 0.03) : Math.max(cible, eclate - 0.03);
      return true;
    },
    /** pres : [hauteur visée, champ en cm] pour s'approcher d'une partie. */
    cadrer(angle, pres) {
      cadreL = data.L + data.large;
      const milieu = -data.L * 0.42, asp = cam.aspect;
      if (pres) {
        const d = pres[1] / 2 / Math.tan((14 * Math.PI) / 180) / Math.min(1, asp);
        orbite.target.set(0, pres[0], 0); cam.position.set(Math.sin(angle) * d, pres[0] + d * 0.12, Math.cos(angle) * d); orbite.update();
        return;
      }
      const d = Math.max((data.L + 94) / 2 / Math.tan((14 * Math.PI) / 180), data.large / 2 / Math.tan((14 * Math.PI) / 180) / asp);
      orbite.target.set(0, milieu + 12, 0);
      cam.position.set(Math.sin(angle) * d, milieu + 22, Math.cos(angle) * d);
      orbite.update();
    },
    taille() {
      const l = conteneur.clientWidth, h = conteneur.clientHeight;
      if (!l || !h) return;
      rendu.setSize(l, h); cam.aspect = l / h; cam.updateProjectionMatrix();
    },
    rendre() { orbite.update(); rendu.render(scene, cam); },
  };
  return vue;
}
