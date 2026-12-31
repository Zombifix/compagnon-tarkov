// Où tombe un point du jeu sur la carte 3D de re3mr, et quel chemin suivre à pied entre deux points.
import { img } from "./outils.js";
let C = {}; const fini = new Map(), grilles = new Map();
export const charger = async () => { C = await (await fetch("/cartes/cartes.json")).json(); };
export const cadre = id => C[id];
export const image = (id, f) => `/cartes/${f || C[id].f || id}.jpg`;
export const etage = (id, p) => { const t = p.y == null ? null : C[id].etages?.find(t => p.y >= t.bas && p.y < t.haut); if (!t?.P) return null; const [a, b] = poser(id, p, t.P); return a > t.l * .06 && a < t.l * .94 && b > t.h * .04 && b < t.h * .96 ? t : null; }; // hors des murs, on garde la vue du dehors

export function altitude(id, x, z) { // le sol sous un point dont on ne connaît pas la hauteur
  const { x: X, z: Z, pas, w, h, d } = C[id].relief, i = Math.max(0, Math.min(w - 1.001, (x - X) / pas)), j = Math.max(0, Math.min(h - 1.001, (z - Z) / pas)), a = i | 0, b = j | 0, s = i - a, t = j - b, v = (m, n) => d[Math.min(n, h - 1) * w + Math.min(m, w - 1)];
  return (v(a, b) * (1 - s) + v(a + 1, b) * s) * (1 - t) + (v(a, b + 1) * (1 - s) + v(a + 1, b + 1) * s) * t;
}
export function poser(id, p, P = C[id].P) {
  const y = p.y ?? altitude(id, p.x, p.z), q = k => P[k] * p.x + P[k + 1] * y + P[k + 2] * p.z + P[k + 3], w = q(8); return [q(0) / w, q(4) / w];
}
export function retrouver(id, u, v) { // l'inverse : un clic sur l'image redevient un point du jeu
  const P = C[id].P; let x = 0, z = 0, y = 0;
  for (let i = 0; i < 8; i++) {
    const a = P[0] - u * P[8], b = P[2] - u * P[10], c = u * (P[9] * y + P[11]) - P[1] * y - P[3], d = P[4] - v * P[8], f = P[6] - v * P[10], g = v * (P[9] * y + P[11]) - P[5] * y - P[7], n = a * f - b * d;
    x = (c * f - b * g) / n; z = (a * g - c * d) / n; y = altitude(id, x, z);
  }
  return { x, z };
}
export function parMetre(id) { // combien d'unités d'image pour un mètre, au milieu de la carte
  const m = retrouver(id, C[id].l / 2, C[id].h / 2), a = poser(id, { ...m, y: 0 }), b = poser(id, { x: m.x + 10, z: m.z, y: 0 }), c = poser(id, { x: m.x, z: m.z + 10, y: 0 });
  return Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - a[0], c[1] - a[1])) / 10;
}

// ---------- Directions ----------
const versDroiteBas = (rot, x, z) => rot === 90 ? [-z, -x] : rot === 270 ? [z, x] : [-x, z];
export function cap(carte, a, b) { const [d, s] = versDroiteBas(carte.plan.rotation, b.x - a.x, b.z - a.z), n = (Math.atan2(d, -s) * 180 / Math.PI + 360) % 360; return ["le nord", "le nord-est", "l'est", "le sud-est", "le sud", "le sud-ouest", "l'ouest", "le nord-ouest"][Math.round(n / 45) % 8]; }

// ---------- Chemin ----------
const PRIX = `.land,.gravel_land{fill:rgb(20,0,0)}.trees{fill:rgb(26,0,0)}.cement,.gravel,.tarmac{fill:rgb(13,0,0)}.rock{fill:rgb(170,0,0)}.water{fill:rgb(190,0,0)}.wood{fill:rgb(12,0,0)}.building,.floor,.locked,.stairs,.structure{fill:rgb(95,0,0)}.plane,.misc,.chopper{fill:rgb(150,0,0)}.map_border{fill:none;stroke:rgb(250,0,0);stroke-width:4}.fence{fill:none;stroke:rgb(230,0,0);stroke-width:1.7}.wall{fill:none;stroke:rgb(230,0,0);stroke-width:.4}.road_tarmac,.road_gravel,.road_small,.road_medium,.road_large{fill:none;stroke:rgb(10,0,0)}.road_small{stroke-width:5}.road_medium{stroke-width:8}.road_large{stroke-width:12}.railroad{fill:none;stroke:rgb(12,0,0);stroke-width:3}.powerline,.task,.shadow:not(.building):not(.floor){display:none}.danger,.danger_small{fill:rgb(240,0,0);stroke:none}`;
const ouvrier = new Worker("/chemin.js"); let n = 0; const attente = new Map();
ouvrier.onmessage = ({ data }) => { attente.get(data.n)?.(data.l); attente.delete(data.n); };
async function grille(carte) {
  const p = carte.plan, r = await fetch(img(p.svg)); if (!r.ok) throw new Error("plan " + r.status);
  const d = new DOMParser().parseFromString(await r.text(), "image/svg+xml"), s = d.documentElement, sol = d.getElementById(p.calque) || d.querySelector(`[data-layer="${p.calque}"]`);
  d.querySelectorAll("style").forEach((x, i) => { x.textContent = i ? "" : PRIX; }); if (sol) for (const g of [...sol.parentNode.children]) if (g !== sol && g.localName === "g") g.remove();
  const [[x0, z0], [x1, z1]] = p.bornesSvg, tourne = p.rotation === 90 || p.rotation === 270, lm = Math.abs(tourne ? z1 - z0 : x1 - x0), hm = Math.abs(tourne ? x1 - x0 : z1 - z0), fin = lm < 300 ? 3 : 1, W = Math.round(lm * fin), H = Math.round(hm * fin);
  s.setAttribute("width", W); s.setAttribute("height", H); s.setAttribute("preserveAspectRatio", "none"); s.setAttribute("shape-rendering", "crispEdges");
  const i = new Image(), url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)], { type: "image/svg+xml" })); i.src = url; await i.decode();
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0, W, H); URL.revokeObjectURL(url);
  const px = x.getImageData(0, 0, W, H).data, t = new Float32Array(W * H); for (let k = 0; k < t.length; k++) { const v = px[k * 4 + 3] < 200 || !px[k * 4] ? 250 : px[k * 4]; t[k] = v > 215 ? 4000 : v; } // un mur ne se traverse pas
  ouvrier.postMessage({ id: carte.id, W, H, t, fin }, [t.buffer]);
  const gauche = Math.max(x0, x1), haut = Math.min(z0, z1), droite = Math.max(z0, z1);
  return p.rotation === 90 ? { fin, va: q => [(droite - q.z) * fin, (gauche - q.x) * fin], re: ([a, b]) => [gauche - b / fin, droite - a / fin] } : { fin, va: q => [(gauche - q.x) * fin, (q.z - haut) * fin], re: ([a, b]) => [gauche - a / fin, haut + b / fin] };
}
const long = l => { let m = 0; for (let k = 1; k < l.length; k++) m += Math.hypot(l[k][0] - l[k - 1][0], l[k][1] - l[k - 1][1]); return m; };
export function chemin(carte, a, b, eviter = []) { // eviter : des ronds { x, z, r } que la ligne contourne si elle peut
  // { l: [[x, z]…], m: mètres }
  const cle = [carte.id, a.x, a.z, b.x, b.z, ...eviter.flatMap(z => [z.x, z.z, z.r])].join(); if (fini.has(cle)) return fini.get(cle);
  const droit = { l: [a, b], m: long([[a.x, a.z], [b.x, b.z]]), droit: true };
  const p = !carte.plan.svg ? Promise.resolve(droit) : (async () => {
    if (!grilles.has(carte.id)) grilles.set(carte.id, grille(carte));
    const g = await grilles.get(carte.id), l = await new Promise(ok => { attente.set(++n, ok); ouvrier.postMessage({ n, id: carte.id, a: g.va(a), b: g.va(b), eviter: eviter.map(z => [...g.va(z), z.r * g.fin]) }); }), r = l.map(g.re); if (r.length < 2) return droit; r[0] = [a.x, a.z]; r[r.length - 1] = [b.x, b.z];
    const A = a.y == null ? 0 : a.y - altitude(carte.id, a.x, a.z), B = b.y == null ? 0 : b.y - altitude(carte.id, b.x, b.z), pres = (p, q) => Math.max(0, 1 - Math.hypot(p[0] - q.x, p[1] - q.z) / 30); // la ligne monte ou descend en douceur jusqu'au bon étage
    return { l: r.map(p => ({ x: p[0], z: p[1], y: altitude(carte.id, p[0], p[1]) + A * pres(p, a) + B * pres(p, b) })), m: long(r) };
  })().catch(err => { console.warn("Chemin droit :", err); grilles.delete(carte.id); fini.delete(cle); return droit; });
  fini.set(cle, p); return p;
}

// ---------- Gros plan ----------
export function grosPlan(id, p, w, h, metres = 62) { // le lieu vu du ciel, découpé dans la carte, au bon étage
  const k = etage(id, p) || { ...C[id], f: null }, [x, y] = poser(id, p, k.P), z = Math.max(w / k.l, h / k.h, w / (Math.min(metres, k.l / parMetre(id) * .6) * parMetre(id))), X = Math.min(0, Math.max(w - k.l * z, w / 2 - x * z)), Y = Math.min(0, Math.max(h - k.h * z, h / 2 - y * z));
  return `<img src="${image(id, k.f)}" alt="Vue du ciel" style="width:${k.l * z}px;height:${k.h * z}px;left:${X}px;top:${Y}px"><i class="mire" style="left:${x * z + X}px;top:${y * z + Y}px"></i>`;
}
