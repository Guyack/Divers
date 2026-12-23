import test from 'node:test';
import assert from 'node:assert/strict';
import { egaliser, lireGrain, raccorder, trouverRaccord } from '../src/photo.js';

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
