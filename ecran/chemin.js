// Travail en coulisses : le plus court chemin à pied sur une grille où routes, murs et eau n'ont pas le même prix.
const cartes = {};
onmessage = ({ data }) => { if (data.t) cartes[data.id] = loinDesMurs(data); else { const c = contourner(cartes[data.id], data.eviter || []); let l = []; try { l = lisser(c, trouver(c, data.a, data.b)); } catch (e) { console.warn(e); } postMessage({ n: data.n, l }); } };
function loinDesMurs(c) { // longer un mur coûte plus cher : la ligne reste au milieu de la rue
  const { W, H, t, fin } = c, d = new Float32Array(t.length); for (let k = 0; k < d.length; k++) d[k] = t[k] >= 95 ? 0 : 1e6;
  const voir = (k, X, Y, p) => { if (X >= 0 && Y >= 0 && X < W && Y < H) { const v = d[Y * W + X] + p; if (v < d[k]) d[k] = v; } };
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) { voir(k, x - 1, y, 1); voir(k, x, y - 1, 1); voir(k, x - 1, y - 1, 1.414); voir(k, x + 1, y - 1, 1.414); }
  for (let y = H - 1, k = d.length - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--, k--) { voir(k, x + 1, y, 1); voir(k, x, y + 1, 1); voir(k, x + 1, y + 1, 1.414); voir(k, x - 1, y + 1, 1.414); }
  for (let k = 0; k < d.length; k++) { const m = d[k] / fin; if (m && m < 5) t[k] += 25 * (1 - m / 5); } return c;
}
let garde = {}; // la même grille avec des coins chers à traverser, gardée tant que les coins ne changent pas
function contourner(c, ronds) {
  if (!ronds.length) return c; const cle = ronds.join("|"); if (garde.c === c && garde.cle === cle) return garde.g; const t = c.t.slice();
  for (const [x, y, r] of ronds) for (let Y = Math.max(0, y - r | 0); Y <= Math.min(c.H - 1, y + r); Y++) for (let X = Math.max(0, x - r | 0); X <= Math.min(c.W - 1, x + r); X++) if (Math.hypot(X - x, Y - y) < r) t[Y * c.W + X] += 120;
  garde = { c, cle, g: { ...c, t } }; return garde.g;
}
function trouver({ W, H, t }, a, b) {
  const borne = (p, i, m) => Math.max(0, Math.min(m - 1, p[i] | 0)), s = borne(a, 1, H) * W + borne(a, 0, W), fx = borne(b, 0, W), fy = borne(b, 1, H), f = fy * W + fx, g = new Float64Array(t.length).fill(Infinity), de = new Int32Array(t.length).fill(-1), tas = [[0, s]], h = k => Math.hypot(k % W - fx, (k / W | 0) - fy) * 10; g[s] = 0;
  const pousser = n => { let i = tas.push(n) - 1; while (i) { const p = i - 1 >> 1; if (tas[p][0] <= n[0]) break; tas[i] = tas[p]; i = p; } tas[i] = n; };
  const tirer = () => { const r = tas[0], n = tas.pop(); if (tas.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= tas.length) break; if (c + 1 < tas.length && tas[c + 1][0] < tas[c][0]) c++; if (tas[c][0] >= n[0]) break; tas[i] = tas[c]; i = c; } tas[i] = n; } return r; };
  while (tas.length) { const [, k] = tirer(); if (k === f) break; const x = k % W, y = k / W | 0;
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const X = x + dx, Y = y + dy; if (!dx && !dy || X < 0 || Y < 0 || X >= W || Y >= H) continue; const n = Y * W + X, d = g[k] + t[n] * (dx && dy ? 1.414 : 1); if (d < g[n]) { g[n] = d; de[n] = k; pousser([d + h(n), n]); } } }
  const l = []; for (let k = f; k >= 0; k = de[k]) l.push([k % W, k / W | 0]); return l.reverse();
}
function lisser({ W, t }, l) { // enlève l'escalier de la grille, puis arrondit
  if (l.length < 3) return l;
  const prix = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1; let s = 0; for (let i = 0; i <= n; i++) s += t[Math.round(a[1] + (b[1] - a[1]) * i / n) * W + Math.round(a[0] + (b[0] - a[0]) * i / n)]; return s; };
  const r = [l[0]]; let i = 0; while (i < l.length - 1) { let j = Math.min(l.length - 1, i + 60), suite = 0; for (; j > i + 1; j -= 3) { suite = 0; for (let k = i; k <= j; k++) suite += t[l[k][1] * W + l[k][0]] * (k && l[k][0] !== l[k - 1][0] && l[k][1] !== l[k - 1][1] ? 1.414 : 1); if (prix(l[i], l[j]) <= suite * 1.06) break; } i = Math.max(j, i + 1); r.push(l[i]); }
  let q = r; for (let k = 0; k < 3; k++) q = [q[0], ...q.slice(0, -1).flatMap((a, k) => [[a[0] * .75 + q[k + 1][0] * .25, a[1] * .75 + q[k + 1][1] * .25], [a[0] * .25 + q[k + 1][0] * .75, a[1] * .25 + q[k + 1][1] * .75]]), q.at(-1)]; return q;
}
