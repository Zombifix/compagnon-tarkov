// À part de l'écran pour ne pas le figer : une image que tu donnes → les objets qu'on y voit. Rien ne sort du PC.
import { decoder } from "../tiers/cercle/fichier.js"; import { coverage, detectGrid } from "../tiers/cercle/grid.js"; import { cellFeatures, normalise, resample } from "../tiers/cercle/features.js"; import { matchCell } from "../tiers/cercle/matcher.js"; import { barre, grilles } from "./captures.js";
let index; const SUR = .72, MARGE = .08, FLOU = .5;
// Un objet clair qui dépasse sous son nom brouille les deux dernières lignes : le nom ne va pas jusque-là.
const traits = f => { const t = f.text; t.fill(0, 11 * f.textWidth); const n = Math.sqrt(t.reduce((s, x) => s + x * x, 0)); if (n) for (let i = 0; i < t.length; i++) t[i] /= n; return f; };
// 0 : pas de coche, 1 : trouvé en raid, 2 : coche jaune, le jeu dit que cet exemplaire sert à une quête en cours.
// La coche « trouvé en raid », en bas à droite (ou au-dessus d'une jauge) : apprise sur 85 cases d'un vrai coffre. Avec, la ressemblance dépasse .8 ; sans, elle reste sous .5.
const COCHE = [-8,-9,-10,-11,-12,-11,-11,-11,-11,-8,-9,-10,-3,4,0,-10,-10,-8,-9,-9,7,11,6,10,12,13,8,-10,1,12,-6,-11,-9,18,23,-4,-11,11,5,16,2,10,22,17,-9,-12,10,4,6,26,19,4,15,-9,-11,-2,16,-2,2,1,13,5,-10,-11,-11,3,18,17,18,9,-8,-10,-11,-11,-10,-7,-4,-6,-10,-10,-10].map(v => v / 99);
function trouve(im, c, p) { const k = p / 84, gris = new Float32Array(81); let mieux = .65, r = 0; for (const haut of [0, 13, 15, 17]) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) { const v = resample(im, c.x + c.width - (23 - dx) * k, c.y + c.height - (22 + haut - dy) * k, 18 * k, 18 * k, 9, 9); for (let i = 0; i < 81; i++) gris[i] = v[i * 3] * .3 + v[i * 3 + 1] * .59 + v[i * 3 + 2] * .11; normalise(gris); const note = gris.reduce((s, x, i) => s + x * COCHE[i], 0); if (note <= mieux) continue; mieux = note; const t = [0, 0, 0, 0]; for (let i = 0; i < 81; i++) if (Math.abs(COCHE[i]) > .02) { const j = COCHE[i] > 0 ? 0 : 2; t[j] += v[i * 3] - v[i * 3 + 2]; t[j + 1]++; } r = t[0] / t[1] - t[2] / t[3] > 22 ? 2 : 1; } return r; } // jaune mesuré : 30 à 50, blanche : 16 au plus
const cle = c => `${c.x},${c.y},${c.slotsWide},${c.slotsHigh}`, dedans = (a, b, t) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > t && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > t;
export function lire({ data, width, height }, index) { // data : 3 octets par pixel
  const im = { data, width, height }, plein = height * 63 / 1080; let g = detectGrid(im);
  if (g.pitch && Math.round(g.pitch) !== Math.round(plein)) { const f = detectGrid(im, plein); if (f.cells.length > g.cells.length) g = f; } // coffre presque vide en plein écran : ou fenêtres qui se chevauchent : la taille des cases se déduit de l'écran. Un pixel d'erreur fait rater presque tout
  if (!g.cells.length) return [];
  const p = g.pitch, vus = new Map(), noter = c => { const k = cle(c); if (!vus.has(k)) { const r = matchCell(traits(cellFeatures(im, c.x, c.y, c.width, c.height, c.slotsWide, c.slotsHigh)), index), m = r.matches[0]; vus.set(k, { ...c, r, m, note: r.empty || !m ? 0 : m.score }); } return vus.get(k); };
  const image = c => c.m.artScore >= .95 && c.note >= .55 && c.r.matches.every(m => m.itemId === c.m.itemId || jumeau(m, c.m) || c.m.artScore - m.artScore >= .1); // le nom est caché mais l'image ne trompe pas
  const jumeau = (a, b) => Math.abs(a.artScore - b.artScore) < .02 && Math.abs(a.textScore - b.textScore) < .02, seul = c => { const m = c.r.matches.find(m => m.itemId !== c.m.itemId && !jumeau(m, c.m)); return !m || c.note - m.score >= MARGE; };
  const net = c => c.m && (c.note >= SUR && seul(c) || c.note >= .6 && c.r.margin >= .15 || image(c)), pris = g.cells.map(noter).filter(net);
  // Deux objets collés sans trait net ne font qu'une case : on reprend la grille et on essaie, à chaque place libre, toutes les tailles d'objet.
  const calages = []; for (const c of g.cells) { const k = calages.find(k => ["x", "y"].every(a => { const d = Math.abs(c[a] - k[a]) % p; return Math.min(d, p - d) < 3; })); k ? k.l.push(c) : calages.push({ x: c.x, y: c.y, l: [c] }); }
  const tailles = [...index.bySize.keys()].map(k => k.split("x").map(Number)), places = [];
  // Les cadres clairs du jeu effacent les traits de rangées entières : tant qu'une rangée se lit au bord, on essaie la suivante.
  for (let tour = 0, vifs = calages.filter(k => k.l.length > 2); vifs.length && tour < 14; tour++) { const essais = [];
  for (const k of vifs) { const { x, y, l } = k;
    const B = barre(im, l, p), g0 = B && Math.round((B.x - x) / p) - 10; // la barre donne les bords exacts du coffre, même là où il est vide
    const i0 = B ? g0 : Math.round((Math.min(...l.map(c => c.x)) - x) / p) - 1, i1 = B ? g0 + 10 : Math.round((Math.max(...l.map(c => c.x + c.width)) - x) / p) + 1, j0 = B ? Math.floor((B.y - y) / p + .1) : Math.round((Math.min(...l.map(c => c.y)) - y) / p) - 1, j1 = B ? Math.ceil((B.bas - y) / p - .1) : Math.round((Math.max(...l.map(c => c.y + c.height)) - y) / p) + 1, X = i => Math.round(x + i * p), Y = j => Math.round(y + j * p), marge = Math.round(p * .12), memo = new Map();
    const trait = (v, i, j) => { const k = `${v}${i},${j}`; if (!memo.has(k)) memo.set(k, coverage(v ? g.vertical : g.horizontal, width, height, v, v ? X(i) : Y(j), (v ? Y(j) : X(i)) + marge, (v ? Y(j + 1) : X(i + 1)) - marge)); return memo.get(k); };
    if (B && !tour) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (Y(j) >= 0 && Y(j + 1) < height) places.push({ k, x: X(i), y: Y(j), width: X(i + 1) - X(i) + 1, height: Y(j + 1) - Y(j) + 1, slotsWide: 1, slotsHigh: 1 });
    if (!B && !tour) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (X(i) >= 0 && Y(j) >= 0 && X(i + 1) < width && Y(j + 1) < height && [[true, i, j], [true, i + 1, j], [false, i, j], [false, i, j + 1]].filter(b => trait(...b) > .35).length > 1) places.push({ k, x: X(i), y: Y(j), width: X(i + 1) - X(i) + 1, height: Y(j + 1) - Y(j) + 1, slotsWide: 1, slotsHigh: 1 });
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) for (const [w, h] of tailles) {
      if (i + w > i1 || j + h > j1 || X(i) < 0 || Y(j) < 0 || X(i + w) >= width || Y(j + h) >= height) continue; const c = { x: X(i), y: Y(j), width: X(i + w) - X(i) + 1, height: Y(j + h) - Y(j) + 1, slotsWide: w, slotsHigh: h }; if (pris.some(q => dedans(c, q, p / 2))) continue;
      let coupe = false; for (let a = 0; a < w && !coupe; a++) for (let b = 0; b < h && !coupe; b++) coupe = a && trait(true, i + a, j + b) > .7 || b && trait(false, i + a, j + b) > .7; if (!coupe) essais.push(Object.assign(c, { k })); }
    k.haut = Y(j0); k.bas = Y(j1); k.fini = !!B;
  }
  const candidats = essais.map(noter).filter(c => c.note >= FLOU).sort((a, b) => net(b) - net(a) || b.note - a.note), neufs = []; for (const c of candidats) if (!pris.some(q => dedans(c, q, p / 2))) { pris.push(c); neufs.push(c); }
  vifs = vifs.filter(k => { const n = neufs.filter(c => c.k === k && net(c)); k.l.push(...n); return !k.fini && [c => c.y < k.haut + p / 2, c => c.y + c.height > k.bas - p / 2].some(f => n.filter(f).length > 1); });
  }
  const vides = g.cells.filter(c => noter(c).r.empty && !pris.some(q => dedans(c, q, p / 2))); for (const c of places) if (![...pris, ...vides].some(q => dedans(c, q, p / 2)) && noter(c).r.empty) vides.push({ ...c, isolee: true }); // une place vide aux traits effacés
  // Le fond uni d'une fenêtre posée devant ressemble à une case vide. Une vraie case vide touche une case lue : on avance de proche en proche.
  const lues = [...pris, ...vides.filter(c => !c.isolee)], touche = (a, b) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > -4 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > -4 && Math.abs((a.x - b.x) / p - Math.round((a.x - b.x) / p)) < .06 && Math.abs((a.y - b.y) / p - Math.round((a.y - b.y) / p)) < .06; for (const a of lues) for (const c of vides) if (c.isolee && touche(a, c)) { c.isolee = false; lues.push(c); }
  const flous = g.cells.filter(c => !noter(c).r.empty && ![...pris, ...vides].some(q => dedans(c, q, p / 2)));
  const rangees = grilles(pris.map(c => ({ ...c, faible: !net(c) && c.note < .6 })).sort((a, b) => a.y - b.y || a.x - b.x), p, im, vides, flous);
  const dit = c => ({ id: c.m.itemId, sur: net(c), pareils: [...new Set(c.r.matches.filter(m => m.itemId === c.m.itemId || jumeau(m, c.m)).map(m => m.itemId))], choix: [...new Set(c.r.matches.map(m => m.itemId))].slice(0, 3), ...(t => ({ fir: t > 0, quete: t === 2 }))(trouve(im, c, p)), grille: c.grille, coffre: c.coffre, col: c.col, rang: c.rang, x: c.x, y: c.y, w: c.width, h: c.height, sw: c.slotsWide, sh: c.slotsHigh });
  return Object.assign(rangees.map(dit), { coffre: rangees.coffre, petites: rangees.petites.map(dit), nues: rangees.nues.map(g => ({ ...g, l: g.l.map(dit) })), vus: rangees.vus, pas: p });
}
if (typeof WorkerGlobalScope !== "undefined") onmessage = async ({ data: { f, n } }) => {
  try {
    if (!index) { const r = await fetch("/api/empreintes"); if (!r.ok) throw new Error("le fichier de reconnaissance manque"); index = decoder(await r.arrayBuffer()); }
    const b = await createImageBitmap(f); let l = [], t, z = 1; // au-delà du 1440p, l'image est réduite : les cases y sont trop grandes pour la grille
    for (const k of [Math.min(1, 2560 / b.width, 1440 / b.height), .5]) { const w = Math.round(b.width * k), h = Math.round(b.height * k); t = new OffscreenCanvas(w, h); const c = t.getContext("2d", { willReadFrequently: true }); c.drawImage(b, 0, 0, w, h); const d = c.getImageData(0, 0, w, h).data, rgb = new Uint8Array(w * h * 3); for (let i = 0, j = 0; i < d.length; i += 4) { rgb[j++] = d[i]; rgb[j++] = d[i + 1]; rgb[j++] = d[i + 2]; } l = lire({ data: rgb, width: w, height: h }, index); z = k; if (l.length > 2 || l.coffre || l.nues?.length) break; }
    for (const c of [...l, ...l.petites || []]) if (!c.sur) { const v = new OffscreenCanvas(c.w, c.h); v.getContext("2d").drawImage(t, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h); c.vue = await v.convertToBlob(); }
    postMessage({ n, l, coffre: l.coffre, petites: l.petites || [], nues: l.nues || [], vus: l.vus || [], pas: l.pas, z });
  } catch (err) { postMessage({ n, erreur: err.message }); }
};
