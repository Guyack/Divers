import test from 'node:test';
import assert from 'node:assert/strict';
import { egaliser, estImprime, lireGrain, raccorder, recomposer, trouverRaccord } from '../src/photo.js';

const peindre = (l, h, f) => { const p = new Uint8ClampedArray(4 * l * h); for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const c = f(x, y); for (let k = 0; k < 3; k++) p[4 * (y * l + x) + k] = c[k]; p[4 * (y * l + x) + 3] = 255; } return p; };
const modulo = (a, n) => ((a % n) + n) % n;

test('l’ombre de la prise de vue disparaît, le tissu garde sa teinte', () => {
  const n = 200, p = peindre(n, n, (x, y) => [150, 90, 60].map((v) => v * (0.75 + (0.5 * x) / n - (0.15 * y) / n)));
  egaliser(p, n, n);
  const c = (x, y) => p[4 * (y * n + x)];
  assert.ok(Math.abs(c(5, 100) - c(195, 100)) < 3 && Math.abs(c(100, 5) - c(100, 195)) < 3);
  assert.ok(p[0] > p[1] && p[1] > p[2]);
});

test('le raccord d’un imprimé est retrouvé', () => {
  const carreau = (x, y) => (modulo(x, 60) < 20 ? [200, 40, 40] : modulo(y, 45) < 15 ? [40, 60, 160] : [240, 235, 220]);
  const p = peindre(300, 300, carreau);
  assert.equal(modulo(trouverRaccord(p, 300, 300, false), 60), 0);
  assert.equal(modulo(trouverRaccord(p, 300, 300, true), 45), 0);
  // La tuile se répète sans couture : les bords se suivent comme le reste du tissu.
  const [t, l, h] = raccorder(p, 300, 300);
  assert.equal(modulo(l, 60), 0); assert.equal(modulo(h, 45), 0);
  let pire = 0;
  for (let y = 0; y < h; y++) pire = Math.max(pire, Math.abs(t[4 * (y * l + l - 1)] - t[4 * y * l]) * (carreau(l - 1, y)[0] === carreau(l, y)[0] ? 1 : 0));
  assert.ok(pire < 12, `${pire}`);
});

test('un tissu sans motif donne une grande tuile aux bords continus', () => {
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, n = 240, fil = Array.from({ length: n }, r), trame = Array.from({ length: n }, r);
  const [t, l, h] = raccorder(peindre(n, n, (x, y) => [150 + 40 * fil[x] + 40 * trame[y], 140 + 40 * fil[x] + 40 * trame[y], 120]), n, n);
  assert.ok(l >= n * 0.4 && h >= n * 0.4);
  // Le saut d'une colonne à l'autre n'est pas plus fort au raccord qu'ailleurs.
  const saut = (a, b) => { let e = 0; for (let y = 0; y < h; y++) e += Math.abs(t[4 * (y * l + a)] - t[4 * (y * l + b)]); return e / h; };
  const tous = Array.from({ length: l - 1 }, (_, x) => saut(x, x + 1));
  assert.ok(saut(l - 1, 0) <= Math.max(...tous) + 1);
});

test('les fils clairs sont en saillie', () => {
  const n = 64, g = lireGrain(peindre(n, n, (x) => (x % 8 < 2 ? [200, 200, 200] : [120, 120, 120])), n);
  assert.ok(g[8 * 3] > 5 && g[8 * 3 + 5] < 0);
});

/** Photo fabriquée d'un tissu uni à poil : plis, reflets, coin de fond sombre, objet clair. */
function froisse(l, h, teinte) {
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, bruit = Float32Array.from({ length: l * h }, () => r() - 0.5);
  return peindre(l, h, (x, y) => {
    if (x < l * 0.12 && y > h * 0.85) return [12, 14, 10];
    if (x > l * 0.9 && y < h * 0.2) return [230, 235, 240];
    const pli = 0.72 + 0.34 * Math.sin((x + 2.2 * y) / (l / 9)), k = pli + 0.16 * (bruit[y * l + x] + bruit[y * l + Math.max(0, x - 1)]);
    return teinte.map((v) => v * k + 60 * Math.max(0, pli - 0.98) * 4);
  });
}
const blocs = (p, l, h, c) => { const o = []; for (let y = 0; y + c <= h; y += c) for (let x = 0; x + c <= l; x += c) { const m = [0, 0, 0]; for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) for (let k = 0; k < 3; k++) m[k] += p[4 * ((y + j) * l + x + i) + k] / c / c; o.push(m); } return o; };

test('tissu uni photographié froissé : les plis et le fond s’effacent, la teinte et le grain restent', () => {
  const l = 420, h = 640, teinte = [190, 30, 55], [t, L, H] = recomposer(froisse(l, h, teinte), l, h);
  assert.equal(L, H);
  const m = blocs(t, L, H, 24), moy = [0, 1, 2].map((k) => m.reduce((s, c) => s + c[k], 0) / m.length);
  for (const c of m) for (let k = 0; k < 3; k++) assert.ok(Math.abs(c[k] - moy[k]) < 9, `tache de ${c[k] - moy[k]}`);
  assert.ok(moy[0] > 120 && moy[0] > 3 * moy[1] && moy[2] > moy[1], `${moy}`);
  let e = 0; for (let i = 0; i < L * H; i++) e += (t[4 * i] - moy[0]) ** 2; // le poil est toujours là
  assert.ok(Math.sqrt(e / L / H) > 5);
  // Bords : pas de saut plus fort qu'à l'intérieur.
  const saut = (a, b) => { let v = 0; for (let y = 0; y < H; y++) v += Math.abs(t[4 * (y * L + a)] - t[4 * (y * L + b)]); return v / H; };
  assert.ok(saut(L - 1, 0) < 1.25 * Math.max(...Array.from({ length: 40 }, (_, i) => saut(7 * i, 7 * i + 1))));
});

test('uni froissé ou imprimé : la photo décide seule', () => {
  const n = 420, plat = (p) => { egaliser(p, n, n); return estImprime(p, n, n); };
  assert.equal(plat(froisse(n, n, [190, 30, 55])), false);
  assert.equal(plat(froisse(n, n, [120, 120, 118])), false);
  assert.equal(plat(peindre(n, n, (x) => (modulo(x, 60) < 30 ? [240, 240, 235] : [30, 40, 80]))), true);
  assert.equal(plat(peindre(n, n, (x, y) => (Math.hypot(modulo(x, 90) - 45, modulo(y, 80) - 40) < 20 ? [230, 185, 40] : modulo(x + y, 170) < 25 ? [60, 120, 70] : [235, 230, 215]))), true);
});
