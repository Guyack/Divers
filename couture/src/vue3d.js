// Affichage 3D : buste de couture, jupe cousue, imprimés dans le sens du droit-fil.
import * as T from '../vendor/three.js';

export const MOTIFS = { uni: 'Uni', rayures: 'Rayures', carreaux: 'Carreaux', pois: 'Pois' };

const melange = (hex, vers, k) => '#' + new T.Color(hex).lerp(new T.Color(vers), k).getHexString();

/** Tuile d'imprimé. Renvoie le canevas et sa taille réelle en cm. */
function tuile(motif, couleur, tissu) {
  const c = document.createElement('canvas'), t = (c.width = c.height = 256), g = c.getContext('2d');
  const lum = new T.Color(couleur).getHSL({}).l, contre = lum > 0.55 ? melange(couleur, '#14060a', 0.6) : melange(couleur, '#fffaf0', 0.8);
  g.fillStyle = couleur; g.fillRect(0, 0, t, t);
  let cm = 4;
  if (motif === 'rayures') { g.fillStyle = contre; g.fillRect(t * 0.4, 0, t * 0.2, t); }
  if (motif === 'carreaux') {
    cm = 8;
    g.globalAlpha = 0.42; g.fillStyle = contre;
    g.fillRect(0, 0, t * 0.3, t); g.fillRect(0, 0, t, t * 0.3);
    g.globalAlpha = 0.8; g.fillRect(t * 0.64, 0, t * 0.025, t); g.fillRect(0, t * 0.64, t, t * 0.025);
    g.globalAlpha = 1;
  }
  if (motif === 'pois') { g.fillStyle = contre; for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) { g.beginPath(); g.arc(x * t, y * t, t * 0.1, 0, 7); g.fill(); } }
  if (motif === 'uni') {
    // Grain discret : armure du tissu.
    const d = g.getImageData(0, 0, t, t);
    let s = 11;
    const force = tissu === 'denim' ? 26 : tissu === 'lainage' ? 18 : 7;
    for (let i = 0; i < t * t; i++) {
      s = (s * 16807) % 2147483647;
      const x = i % t, y = (i / t) | 0;
      const k = (s / 2147483647 - 0.5) * force + (tissu === 'denim' && (x + y) % 8 < 3 ? force * 0.7 : 0);
      for (let q = 0; q < 3; q++) d.data[4 * i + q] += k;
    }
    g.putImageData(d, 0, 0);
  }
  return [c, cm];
}

export function creerVue(conteneur) {
  const rendu = new T.WebGLRenderer({ antialias: true, alpha: true });
  rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = T.PCFSoftShadowMap;
  rendu.toneMapping = T.ACESFilmicToneMapping;
  rendu.toneMappingExposure = 1.15;
  conteneur.append(rendu.domElement);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 10, 2000);
  const orbite = new T.OrbitControls(cam, rendu.domElement);
  orbite.enableDamping = true; orbite.enablePan = false; orbite.minDistance = 90; orbite.maxDistance = 520; orbite.maxPolarAngle = 1.75;
  scene.add(new T.HemisphereLight('#fff6f0', '#b98a80', 1.5));
  const soleil = new T.DirectionalLight('#fff4e4', 2.6);
  soleil.position.set(90, 130, 150); soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -110, right: 110, top: 110, bottom: -140, near: 10, far: 500 });
  soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.5; soleil.shadow.radius = 5;
  scene.add(soleil);
  const contre = new T.DirectionalLight('#ffd9d2', 1); contre.position.set(-120, 60, -110); scene.add(contre);

  const buste = new T.Group(); scene.add(buste);
  const mToile = new T.MeshStandardMaterial({ color: '#d9c7ae', roughness: 0.95 });
  const mBois = new T.MeshStandardMaterial({ color: '#6b4128', roughness: 0.55 });
  const mFil = new T.LineBasicMaterial({ color: '#8d765a' });
  const sol = new T.Mesh(new T.CircleGeometry(150, 64), new T.ShadowMaterial({ opacity: 0.22 }));
  sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; scene.add(sol);

  const mTissu = new T.MeshPhysicalMaterial({ side: T.DoubleSide, roughness: 0.85 });
  const mTension = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.9, vertexColors: true });
  const mCouture = new T.LineBasicMaterial({ transparent: true, opacity: 0.55 });
  const mBouton = new T.MeshStandardMaterial({ color: '#f6efe2', roughness: 0.35 }), gBouton = new T.CylinderGeometry(0.75, 0.75, 0.3, 20);
  let rapportes = null, boutons = null;
  let jupe = null, coutures = null, data = null, eclate = 0, cible = 0, hauteurSol = -110;

  function vider(g) { for (const o of [...g.children]) { o.geometry?.dispose(); g.remove(o); } }

  function poserCorps(corps) {
    vider(buste);
    const nt = 72, ny = 90, p = [], idx = [];
    const retrait = 0.35; // le tissu repose juste devant la toile du buste
    for (let j = 0; j <= ny; j++) {
      const y = corps.bas + ((corps.haut - corps.bas) * j) / ny, [a] = corps.section(y);
      for (let i = 0; i < nt; i++) { const [x, z] = corps.surface(y, (i / nt) * 2 * Math.PI, 1 - retrait / a); p.push(x, y, z); }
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
    for (const t of [0, 0.5, Math.PI / 2, Math.PI - 0.5, Math.PI, Math.PI + 0.5, -Math.PI / 2, -0.5]) ligne(Array.from({ length: 81 }, (_, i) => { const y = corps.bas + ((corps.haut - corps.bas) * i) / 80, [x, z] = corps.surface(y, t, 1 - 0.28 / corps.section(y)[0]); return new T.Vector3(x, y, z); }));
    ligne(Array.from({ length: 72 }, (_, i) => { const [x, z] = corps.surface(8, (i / 72) * 2 * Math.PI, 1 - 0.28 / corps.section(8)[0]); return new T.Vector3(x, 8, z); }), true);
    // Bras de toile, terminés par une pastille de bois.
    if (corps.bras) for (const s of [1, -1]) {
      const { A, d, n: e, long, rayon } = corps.bras, q = [], ix = [], nr = 40, nc = 28;
      for (let j = 0; j <= nr; j++) {
        const t = -5 + ((long + 5) * j) / nr, r = Math.max(0.2, t < 0 ? Math.sqrt(Math.max(0, 1 - (t / 5) ** 2)) * rayon(0) : rayon(t)) - 0.6;
        for (let i = 0; i < nc; i++) { const a = (i / nc) * 2 * Math.PI, c = Math.cos(a) * r; q.push(s * (A[0] + d[0] * t + e[0] * c), A[1] + d[1] * t + e[1] * c, A[2] + Math.sin(a) * r); }
      }
      for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) { const a = j * nc + i, b = j * nc + ((i + 1) % nc); ix.push(...(s > 0 ? [a, a + nc, b, b, a + nc, b + nc] : [a, b, a + nc, b, b + nc, a + nc])); }
      const ga = new T.BufferGeometry(); ga.setAttribute('position', new T.Float32BufferAttribute(q, 3)); ga.setIndex(ix); ga.computeVertexNormals();
      const o = new T.Mesh(ga, mToile); o.castShadow = o.receiveShadow = true; buste.add(o);
      const bout = new T.Mesh(new T.CylinderGeometry(rayon(long) - 0.3, rayon(long) - 0.3, 1.2, 28), mBois);
      bout.position.set(s * (A[0] + d[0] * (long + 0.5)), A[1] + d[1] * (long + 0.5), A[2]); bout.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(s * d[0], d[1], 0)); bout.castShadow = true; buste.add(bout);
    }
    const cyl = (r0, r1, h, y, mat = mBois) => { const o = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 40), mat); o.position.y = y; o.castShadow = true; buste.add(o); return o; };
    const [cx, cz] = [corps.section(corps.haut)[0], corps.section(corps.haut)[1]];
    cyl(cx * 0.9, cx * 1.02, 2, corps.haut + 1.4).scale.z = cz / cx;
    const boule = new T.Mesh(new T.SphereGeometry(2.6, 24, 16), mBois); boule.position.y = corps.haut + 4.6; boule.castShadow = true; buste.add(boule);
    const h = corps.bas - hauteurSol;
    cyl(1.5, 1.5, h, corps.bas - h / 2);
    cyl(3, 17, 5, hauteurSol + 2.5);
  }

  function poserJupe(maille, patron) {
    if (jupe) { scene.remove(jupe, coutures, rapportes, boutons); for (const o of [jupe, coutures, rapportes]) o.geometry.dispose(); boutons.dispose(); }
    const n = maille.particule.length, pos = new Float32Array(3 * n), uv = new Float32Array(2 * n), plat = new Float32Array(3 * n);
    const L = patron.params.longueur;
    for (const pc of maille.pieces) pc.pts.forEach((p, i) => {
      const k = pc.base + i, s = pc.signe, m = pc.nom === 'manche';
      uv[2 * k] = s * p[0]; uv[2 * k + 1] = -p[1];
      // Vue éclatée : les pièces à plat, devant et derrière le buste.
      const xb = s * ((m ? -p[0] : p[0]) + pc.decal[0] + (pc.dos ? 5 : 0));
      plat[3 * k] = xb; plat[3 * k + 1] = -p[1] + pc.decal[1]; plat[3 * k + 2] = pc.dos ? -42 : 42;
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(3 * n), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(3 * n), 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(maille.triPlat.flat());
    jupe = new T.Mesh(g, mTissu); jupe.castShadow = jupe.receiveShadow = true; jupe.frustumCulled = false;
    // Traits de couture : côtés, milieu dos, pinces, bord de ceinture et ourlet.
    const segs = [];
    for (const pc of maille.pieces) for (const l of pc.lignes) for (let i = 1; i < l.length; i++) segs.push(pc.base + l[i - 1], pc.base + l[i]);
    // Traits portés par le tissu : tour du col et des poches, bords de la patte de boutonnage.
    const libres = [];
    for (const [l, h] of [...maille.ajouts.map((a) => [a.contour, 0.5]), ...maille.surpiqures.map((s) => [s, 0.25])]) for (let i = 1; i < l.length; i++) libres.push([l[i - 1], h], [l[i], h]);
    const lies = maille.ajouts.flatMap((a) => a.lies), ra = new T.BufferGeometry(), ruv = [], rix = [];
    let deb = 0;
    for (const a of maille.ajouts) {
      const o = a.pc.signe * (a.pc.dos ? -1 : 1);
      a.pts.forEach(([x, y]) => ruv.push(a.pc.signe * x, -y));
      for (const [i, j, k] of a.tris) { const [A, B, C] = [a.pts[i], a.pts[j], a.pts[k]], s = ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) * o; rix.push(deb + i, deb + (s > 0 ? k : j), deb + (s > 0 ? j : k)); }
      deb += a.pts.length;
    }
    ra.setAttribute('position', new T.BufferAttribute(new Float32Array(3 * deb), 3)); ra.setAttribute('normal', new T.BufferAttribute(new Float32Array(3 * deb), 3));
    ra.setAttribute('uv', new T.Float32BufferAttribute(ruv, 2)); ra.setIndex(rix);
    rapportes = new T.Mesh(ra, mTissu); rapportes.castShadow = rapportes.receiveShadow = true; rapportes.frustumCulled = false; rapportes.visible = deb > 0;
    boutons = new T.InstancedMesh(gBouton, mBouton, Math.max(1, maille.boutons.length)); boutons.count = maille.boutons.length; boutons.castShadow = true; boutons.frustumCulled = false;
    const cg = new T.BufferGeometry();
    cg.setAttribute('position', new T.BufferAttribute(new Float32Array(3 * (segs.length + libres.length)), 3));
    coutures = new T.LineSegments(cg, mCouture); coutures.frustumCulled = false;
    scene.add(jupe, coutures, rapportes, boutons);
    data = { maille, plat, segs, L, lies, libres };
  }

  function actualiser(x, tension) {
    const { maille, plat, segs, lies, libres } = data, g = jupe.geometry, P = g.attributes.position.array, N = g.attributes.normal.array;
    const np = x.length / 3, nor = new Float32Array(3 * np), e = eclate * eclate * (3 - 2 * eclate);
    for (const [a, b, c] of maille.tris) {
      const i = 3 * a, j = 3 * b, k = 3 * c;
      const ux = x[j] - x[i], uy = x[j + 1] - x[i + 1], uz = x[j + 2] - x[i + 2], vx = x[k] - x[i], vy = x[k + 1] - x[i + 1], vz = x[k + 2] - x[i + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const q of [i, j, k]) { nor[q] += nx; nor[q + 1] += ny; nor[q + 2] += nz; }
    }
    for (let i = 0; i < np; i++) { const l = Math.hypot(nor[3 * i], nor[3 * i + 1], nor[3 * i + 2]) || 1; for (let c = 0; c < 3; c++) nor[3 * i + c] /= l; }
    for (const pc of maille.pieces) for (let q = 0; q < pc.pts.length; q++) {
      const k = pc.base + q, p = maille.particule[k], zp = pc.dos ? -1 : 1;
      for (let c = 0; c < 3; c++) {
        P[3 * k + c] = x[3 * p + c] * (1 - e) + plat[3 * k + c] * e;
        N[3 * k + c] = nor[3 * p + c] * (1 - e) + (c === 2 ? zp * e : 0);
      }
    }
    if (tension) {
      const C = g.attributes.color.array, col = new T.Color();
      const paliers = [[0, '#f4efe6'], [0.01, '#f6d55c'], [0.03, '#e8622c'], [0.06, '#9c1230']].map(([v, c]) => [v, new T.Color(c)]);
      for (let k = 0; k < maille.particule.length; k++) {
        const v = tension[maille.particule[k]];
        let i = 0; while (i < 2 && v > paliers[i + 1][0]) i++;
        const [v0, c0] = paliers[i], [v1, c1] = paliers[i + 1];
        col.copy(c0).lerp(c1, Math.min(1, Math.max(0, (v - v0) / (v1 - v0)))).toArray(C, 3 * k);
      }
      g.attributes.color.needsUpdate = true;
    }
    const S = coutures.geometry.attributes.position.array;
    segs.forEach((k, i) => { for (let c = 0; c < 3; c++) S[3 * i + c] = P[3 * k + c] + N[3 * k + c] * 0.28; });
    // Point porté par un triangle du tissu, écarté de h.
    const porte = ([i, j, k, u, v, w], h) => {
      const p = [0, 0, 0], q = [0, 0, 0];
      for (let c = 0; c < 3; c++) { q[c] = u * N[3 * i + c] + v * N[3 * j + c] + w * N[3 * k + c]; p[c] = u * P[3 * i + c] + v * P[3 * j + c] + w * P[3 * k + c] + q[c] * h; }
      return [p, q];
    };
    libres.forEach(([l, h], i) => { const [p] = porte(l, h); for (let c = 0; c < 3; c++) S[3 * (segs.length + i) + c] = p[c]; });
    if (lies.length) {
      const RP = rapportes.geometry.attributes.position, RN = rapportes.geometry.attributes.normal;
      lies.forEach((l, i) => { const [p, q] = porte(l, 0.32); RP.array.set(p, 3 * i); RN.array.set(q, 3 * i); });
      RP.needsUpdate = RN.needsUpdate = true;
    }
    const mat = new T.Matrix4(), rot = new T.Quaternion(), haut = new T.Vector3(0, 1, 0), un = new T.Vector3(1, 1, 1);
    maille.boutons.forEach((l, i) => { const [p, q] = porte(l, 0.35); rot.setFromUnitVectors(haut, new T.Vector3(...q).normalize()); boutons.setMatrixAt(i, mat.compose(new T.Vector3(...p), rot, un)); });
    boutons.instanceMatrix.needsUpdate = true;
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = coutures.geometry.attributes.position.needsUpdate = true;
  }

  const vue = {
    poser(corps, maille, patron) {
      hauteurSol = Math.min(-105, -patron.params.longueur - 14);
      sol.position.y = hauteurSol;
      poserCorps(corps); poserJupe(maille, patron);
    },
    actualiser,
    habiller({ tissu, motif, couleur, cle }) {
      const [c, cm] = tuile(motif, couleur, cle);
      mTissu.map?.dispose();
      const m = new T.CanvasTexture(c);
      m.wrapS = m.wrapT = T.RepeatWrapping; m.repeat.set(1 / cm, 1 / cm); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 8;
      mTissu.map = m; mTissu.roughness = tissu.rugueux; mTissu.sheen = tissu.brillant; mTissu.sheenRoughness = 0.5;
      mTissu.sheenColor.set(melange(couleur, '#ffffff', 0.5)); mTissu.needsUpdate = true;
      mCouture.color.set(melange(couleur, new T.Color(couleur).getHSL({}).l < 0.25 ? '#ffffff' : '#000000', 0.45));
    },
    tension(actif) { if (jupe) jupe.material = actif ? mTension : mTissu; },
    eclater(v) { cible = v ? 1 : 0; },
    /** Avance l'animation des pièces ; vrai si l'image change. */
    animer(vite) {
      if (eclate === cible) return false;
      eclate = vite ? cible : cible > eclate ? Math.min(cible, eclate + 0.03) : Math.max(cible, eclate - 0.03);
      return true;
    },
    cadrer(angle) {
      const milieu = -data.L * 0.42, asp = cam.aspect;
      const d = Math.max((data.L + 94) / 2 / Math.tan((14 * Math.PI) / 180), 105 / 2 / Math.tan((14 * Math.PI) / 180) / asp);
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
