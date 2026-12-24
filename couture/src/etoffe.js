// Étoffe affichée : grain, froissage, coutures creusées et piqûres, dessinés dans le tissu lui-même.
import * as T from '../vendor/three.js';
import { decaler } from './geom.js';

/** Texture de pentes à partir d'un relief périodique, en cm : `h` a t × t valeurs pour `cm` cm de côté. */
function pentes(h, t, cm, max) {
  const d = new Uint8Array(4 * t * t), k = t / cm / 2;
  for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) {
    const i = y * t + x, dx = (h[y * t + ((x + 1) % t)] - h[y * t + ((x + t - 1) % t)]) * k, dy = (h[((y + 1) % t) * t + x] - h[((y + t - 1) % t) * t + x]) * k;
    d[4 * i] = 127.5 + 127.5 * Math.max(-1, Math.min(1, dx / max)); d[4 * i + 1] = 127.5 + 127.5 * Math.max(-1, Math.min(1, dy / max)); d[4 * i + 3] = 255;
  }
  const u = new T.DataTexture(d, t, t);
  u.wrapS = u.wrapT = T.RepeatWrapping; u.magFilter = T.LinearFilter; u.minFilter = T.LinearMipmapLinearFilter; u.generateMipmaps = true; u.anisotropy = 8; u.needsUpdate = true;
  return u;
}

/** Relief du fil : `grain` vient du dessin de la matière, `fort` est sa hauteur en cm. */
export const reliefFil = (grain, cm, fort) => pentes(grain.map((v) => (v / 30) * fort), Math.sqrt(grain.length), cm, 1.2);

/** Froissage : des cassures douces, dans toutes les directions, sur une tuile de 48 cm. */
const T_FROISSE = 256, CM_FROISSE = 48;
function froissage() {
  let s = 23;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647, h = new Float32Array(T_FROISSE ** 2);
  const bruit = (f) => {
    const g = Array.from({ length: f * f }, () => { const a = r() * 2 * Math.PI; return [Math.cos(a), Math.sin(a)]; }), l = (t) => t * t * t * (t * (6 * t - 15) + 10);
    return (u, v) => {
      const x = (((u * f) % f) + f) % f, y = (((v * f) % f) + f) % f, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, q = (di, dj) => { const [p, o] = g[((j + dj) % f) * f + ((i + di) % f)]; return p * (a - di) + o * (b - dj); };
      const h0 = q(0, 0) + (q(1, 0) - q(0, 0)) * l(a), h1 = q(0, 1) + (q(1, 1) - q(0, 1)) * l(a);
      return h0 + (h1 - h0) * l(b);
    };
  };
  const ax = bruit(3), ay = bruit(3), b1 = bruit(4), b2 = bruit(9), b3 = bruit(17), zone = bruit(3);
  const casse = (v) => Math.sqrt(v * v + 0.002); // arête à peine arrondie
  for (let j = 0; j < T_FROISSE; j++) for (let i = 0; i < T_FROISSE; i++) {
    const u = i / T_FROISSE, v = j / T_FROISSE, x = u + 0.09 * ax(u, v), y = v + 0.09 * ay(u, v), z = Math.max(0.15, 0.55 + 1.3 * zone(u, v));
    h[j * T_FROISSE + i] = -(1.1 * casse(b1(x, y)) + z * 0.62 * casse(b2(x, y)) + z * z * 0.24 * casse(b3(x, y)));
  }
  return pentes(h, T_FROISSE, CM_FROISSE, 0.6);
}
let froisse, brins;

/** Poils : une hauteur au hasard par brin, sur une tuile de 9 cm. */
const T_BRINS = 256, CM_BRINS = 9;
function semer() {
  let s = 41;
  const d = new Uint8Array(4 * T_BRINS ** 2);
  for (let i = 0; i < d.length; i++) d[i] = ((s = (s * 16807) % 2147483647) / 2147483647) * 255;
  const t = new T.DataTexture(d, T_BRINS, T_BRINS);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
const COUCHES = 6;
/** Duvet : la même surface, redessinée en couches de plus en plus écartées et clairsemées. */
export function duvet(mesh) {
  const o = new T.InstancedMesh(mesh.geometry, mesh.material, COUCHES), un = new T.Matrix4();
  for (let i = 0; i < COUCHES; i++) o.setMatrixAt(i, un);
  o.receiveShadow = true; o.frustumCulled = false;
  return o;
}

/** Ajoute à une matière de three.js le relief et les piqûres. Renvoie ses réglages. */
export function etoffer(mat) {
  froisse ??= froissage(); brins ??= semer();
  const vide = new T.DataTexture(new Uint8Array([128, 255, 0, 255]), 1, 1); vide.needsUpdate = true;
  const u = { tDetail: { value: vide }, tFroisse: { value: froisse }, tFil: { value: vide }, cmFil: { value: new T.Vector2(4, 4) }, uFil: { value: 0 }, uFroisse: { value: 0 }, uPique: { value: new T.Color('#fff') }, tBrins: { value: brins }, uPoil: { value: 0 }, uReflet: { value: new T.Color('#fff') } };
  mat.onBeforeCompile = (o) => {
    Object.assign(o.uniforms, u);
    o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 plat; attribute vec2 detail; attribute float creux; varying vec2 vPlat; varying vec2 vDetail; varying float vCreux; varying float vCouche; uniform float uPoil;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPlat = plat; vDetail = detail; vCreux = creux; vCouche = 0.0;
      #ifdef USE_INSTANCING
        vCouche = float( gl_InstanceID + 1 ) / ${COUCHES}.0;
        // Le poil se couche un peu vers le bas, d'autant plus qu'on va vers la pointe.
        transformed += ( normalize( objectNormal ) + vec3( 0.0, - 0.7 * vCouche, 0.0 ) ) * uPoil * vCouche;
      #endif`);
    o.fragmentShader = o.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tDetail, tFroisse, tFil; uniform vec2 cmFil; uniform float uFil, uFroisse; uniform vec3 uPique;
      varying vec2 vPlat; varying vec2 vDetail; varying float vCreux; varying float vCouche; uniform sampler2D tBrins; uniform float uPoil; uniform vec3 uReflet;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec4 piqure = texture2D( tDetail, vDetail );
      if ( uPoil > 0.0 ) {
        float brin = texture2D( tBrins, vPlat / ${CM_BRINS.toFixed(1)}, - 0.7 ).r;
        if ( vCouche > 0.0 && ( brin < 0.12 + 0.78 * vCouche || piqure.g < 0.7 ) ) discard;
        diffuseColor.rgb *= 0.72 + 0.46 * vCouche; // plus sombre au pied du poil
        piqure.b = 0.0;
      }
      diffuseColor.rgb = mix( diffuseColor.rgb, uPique, piqure.b * 0.85 ) * piqure.g * ( 1.0 - 0.5 * vCreux );
      // L'envers est à l'ombre. Vue par la tranche, une face n'est pas un envers : on se fie à la normale.
      float cotePile = dot( normalize( vNormal ), normalize( vViewPosition ) );
      diffuseColor.rgb *= 1.0 - 0.5 * smoothstep( 0.05, 0.35, - cotePile );`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      float sens = cotePile < - 0.12 ? - 1.0 : 1.0;
      normal = normalize( vNormal ) * sens;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec2 px = dFdx( vPlat ), py = dFdy( vPlat ), ex = dFdx( vDetail ), ey = dFdy( vDetail );
        vec2 pente = ( texture2D( tFroisse, vPlat / ${CM_FROISSE.toFixed(1)} ).rg - 0.5 ) * 1.2 * uFroisse + ( texture2D( tFil, vPlat / cmFil ).rg - 0.5 ) * 2.4 * uFil;
        vec2 dH = vec2( dot( pente, px ), dot( pente, py ) ) + 0.5 * vec2( texture2D( tDetail, vDetail + ex ).r - piqure.r, texture2D( tDetail, vDetail + ey ).r - piqure.r );
        vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx );
        float d = dot( sx, r1 ) * sens;
        normal = normalize( abs( d ) * normal - sign( d ) * ( dH.x * r1 + dH.y * r2 ) );
      }
      #if NUM_DIR_LIGHTS > 0
      if ( uPoil > 0.0 ) { // poil ras : il renvoie la lumière sur le dos des plis et l'avale dans les creux
        float jour = dot( normal, directionalLights[ 0 ].direction );
        diffuseColor.rgb *= mix( 0.5, 1.12, smoothstep( - 0.15, 0.8, jour ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, uReflet, 0.55 * smoothstep( 0.72, 0.97, jour ) );
      }
      #endif`);
  };
  return u;
}

const COTE = 2048, BORD = 1.4; // feuille de détails, et place laissée autour de chaque pièce
/** Range des boîtes sur une feuille carrée ; renvoie l'échelle en pixels par cm. */
export function ranger(boites, cote = COTE, max = 20) {
  const ordre = [...boites].sort((a, b) => b.h - a.h);
  const essai = (k) => {
    let x = 0, y = 0, rang = 0;
    for (const b of ordre) {
      const l = Math.ceil((b.l + 2 * BORD) * k), h = Math.ceil((b.h + 2 * BORD) * k);
      if (x + l > cote) { x = 0; y += rang; rang = 0; }
      if (x + l > cote || y + h > cote) return false;
      b.x = x; b.y = y; x += l; rang = Math.max(rang, h);
    }
    return true;
  };
  let k = max;
  while (!essai(k)) k *= 0.96;
  return k;
}

/**
 * Feuille de détails du vêtement : rouge = relief, vert = ombre, bleu = fil.
 * ombres : bords d'une épaisseur posée dessus ; fentes : boutonnières.
 * zones : [{ x0, y0, l, h, contour, coutures: [[points]], piqures: [{ pts, d: [retraits] }] }] en cm, à plat.
 */
export function feuilleDetails(zones) {
  const k = ranger(zones), c = document.createElement('canvas'), g = (c.width = c.height = COTE) && c.getContext('2d');
  g.fillStyle = 'rgb(128,255,0)'; g.fillRect(0, 0, COTE, COTE);
  g.lineCap = 'butt'; g.lineJoin = 'round';
  const chemin = (pts, ferme) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (ferme) g.closePath(); };
  const trait = (pts, large, couleur, tirets = []) => { chemin(pts); g.lineWidth = large; g.strokeStyle = couleur; g.setLineDash(tirets); g.stroke(); };
  for (const z of zones) {
    g.save();
    g.beginPath(); g.rect(z.x, z.y, Math.ceil((z.l + 2 * BORD) * k), Math.ceil((z.h + 2 * BORD) * k)); g.clip();
    g.translate(z.x + BORD * k, z.y + BORD * k); g.scale(k, k); g.translate(-z.x0, -z.y0);
    // Une couture creuse le tissu, et son fil le fait légèrement fronder de part et d'autre.
    for (const q of z.coutures) {
      trait(q, 2.2, 'rgba(134,246,0,.5)');
      trait(q, 1.5, 'rgba(150,250,0,.45)', [0.55, 0.75]);
      for (const [l, a] of [[0.8, 0.3], [0.5, 0.4], [0.26, 0.6]]) trait(q, l, `rgba(84,196,0,${a})`);
      trait(q, 0.13, 'rgb(46,120,0)');
    }
    for (const q of z.ombres ?? []) for (const [l, a] of [[3.4, 0.1], [2.4, 0.13], [1.6, 0.18], [0.9, 0.3], [0.4, 0.45]]) trait(q, l, `rgba(128,96,0,${a})`);
    chemin(z.contour, true); g.clip();
    for (const q of z.fentes ?? []) { trait(q, 0.6, 'rgba(150,215,0,.7)'); trait(q, 0.16, 'rgb(60,70,0)'); }
    for (const { pts, d } of z.piqures) for (const r of d) for (const s of r ? [r, -r] : [0]) {
      const q = s ? decaler(pts, s) : pts;
      trait(q, 0.5, 'rgba(100,236,0,.45)'); trait(q, 0.2, 'rgba(84,205,0,.8)'); trait(q, 0.11, 'rgb(150,255,255)', [0.27, 0.1]);
    }
    g.restore();
  }
  const t = new T.CanvasTexture(c);
  t.flipY = false; t.anisotropy = 8;
  return { texture: t, lieu: (z, x, y) => [(z.x + (x - z.x0 + BORD) * k) / COTE, (z.y + (y - z.y0 + BORD) * k) / COTE] };
}

/** Lumière de studio : une grande pièce claire, trois panneaux diffusants. */
export function studio() {
  const l = 128, h = 64, d = new Float32Array(4 * l * h);
  const panneau = (x, y, z, X, Y, Z, bord) => { const n = Math.hypot(X, Y, Z), c = (x * X + y * Y + z * Z) / n; return Math.min(1, Math.max(0, (c - bord) / (0.35 * (1 - bord)))); };
  for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) {
    const b = ((j + 0.5) / h - 0.5) * Math.PI, a = ((i + 0.5) / l - 0.5) * 2 * Math.PI, y = Math.sin(b), x = Math.cos(b) * Math.cos(a), z = Math.cos(b) * Math.sin(a), haut = Math.max(0, y), bas = Math.max(0, -y);
    const gauche = panneau(x, y, z, -0.75, 0.45, 0.6, 0.82) * 5.5, droite = panneau(x, y, z, 0.95, 0.25, 0.25, 0.88) * 3.6, ciel = panneau(x, y, z, 0.1, 1, 0.2, 0.75) * 2.4, dos = panneau(x, y, z, 0.3, 0.4, -0.9, 0.85) * 3;
    const f = gauche + droite + ciel + dos;
    d.set([0.42 + 0.2 * haut + 0.1 * bas + f, 0.38 + 0.22 * haut - 0.06 * bas + f * 0.97, 0.37 + 0.24 * haut - 0.08 * bas + f * 0.93, 1], 4 * (j * l + i));
  }
  const t = new T.DataTexture(d, l, h, T.RGBAFormat, T.FloatType);
  t.mapping = T.EquirectangularReflectionMapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true;
  return t;
}
