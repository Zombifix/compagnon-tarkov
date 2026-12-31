// Une route pour ce qu'il te manque : trois arrêts au plus, là où l'objet tombe le plus souvent, puis la sortie. Un cercle dit « peut être ici ».
import { e, pl } from "../outils.js"; import * as C from "../cerveau.js";
import { S, obj, objet, carte, vendeur, besoins, versCarte, rendre, aller } from "./demo.js";
import { trait, rond, parMetre } from "./carte.js"; import { enMain } from "./tri.js"; import { dispo } from "./pages.js"; import { connue, court as nomCourt, manque } from "./quetes.js";
import * as Raid from "./raid.js"; import { perils, poseSortie, posesPerils, traitsPerils } from "./guide.js";

const PROCHE = b => b.quand < 2, ACCES = new Set(["the-lab", "the-labyrinth"]), ESSENCE = /fuel tank/i; // ces deux cartes demandent un droit d'entrée ; l'île du Lightkeeper est minée
const pour = b => b.q?.nom || `${b.s.n} niveau ${b.niv}`, cartes = () => S.jeu.cartes.filter(c => connue(c) && !ACCES.has(c.id));
// Les coins d'une carte où des objets peuvent apparaître, les plus sûrs d'abord, sans deux cercles l'un sur l'autre.
function coins(c, objets) {
  const l = new Map(); for (const x of objets) for (const [px, y, z, n] of x.pts(c)) { const k = [px, y, z].join(), p = l.get(k) || { x: px, y, z, chance: 0, ids: new Set() }; p.chance += 1 / n; p.ids.add(x.id); l.set(k, p); }
  const g = C.grappes([...l.values()], 45).map(pts => { const m = C.milieu(pts), r = Math.max(...pts.map(p => C.dist(p, m))) + 9; return { ...m, pts, r: Math.max(16, r), nom: C.nomLieu(c, m), ids: [...new Set(pts.flatMap(p => [...p.ids]))], chance: pts.reduce((s, p) => s + p.chance, 0) }; }).filter(x => x.nom !== "Lightkeeper Island").sort((a, b) => b.chance - a.chance), pris = [];
  for (const x of g) if (pris.length < 3 && pris.every(y => C.dist(x, y) > x.r + y.r)) pris.push(x); return pris;
}
const simple = c => ({ ...c, sorties: c.sorties.filter(s => !/clé|courant/i.test(s.courte || "")) }); // une sortie qui demande une clé ou le courant ne se conseille pas
const ordres = l => l.length < 2 ? [l] : l.flatMap((x, i) => ordres(l.filter((_, j) => j !== i)).map(r => [x, ...r]));
export function ranger(c, l) { // le chemin le plus court qui finit près d'une sortie
  return ordres(l).map(o => { const s = o.length && C.sortieDepuis(simple(c), S.etat, o.at(-1))?.s; return { arrets: o, sortie: s, d: o.slice(1).reduce((d, p, i) => d + C.dist(o[i], p), 0) + (s ? C.dist(o.at(-1), s) : 0) }; }).sort((a, b) => a.d - b.d)[0];
}
let memo = {};
export function routes() { // une route par besoin : les objets qui servent à la même chose se cherchent ensemble
  if (memo.an === S.an) return memo.l; const g = new Map();
  for (const id of Object.keys(S.points)) {
    if (objet(id).f === "cles") continue; const b = besoins(id).tous.filter(PROCHE), veut = b.reduce((s, x) => s + x.n, 0), n = veut - enMain(id, veut, y => y.b && PROCHE(y.b)); if (n <= 0 || !b.some(x => x.fir) && dispo(objet(id).achats)) continue; // un vendeur en a : pas besoin d'un raid
    const k = pour(b[0]), x = g.get(k) || { id: k, objets: [], quand: b[0].quand, pour: [] }; g.set(k, x); x.objets.push({ id, n, pts: c => S.points[id].find(p => p[0] === c.id)?.[1] || [] }); for (const y of b) if (!x.pour.includes(pour(y))) x.pour.push(pour(y));
  }
  const l = [...g.values()].map(x => { const la = cartes().map(c => { const l = coins(c, x.objets); return { c, l, chance: l.reduce((s, y) => s + y.chance, 0) * (/^(factory|ground-zero)/.test(c.id) ? .4 : 1) }; }).filter(y => y.l.length).sort((a, b) => b.chance - a.chance); return { ...x, la, note: (la[0]?.chance || 0) * (x.quand ? 1 : 2) * (x.objets.some(o => ESSENCE.test(objet(o.id).n)) ? 2 : 1) }; }).filter(x => x.la.length).sort((a, b) => b.note - a.note); // l'essence fait tourner toute la planque
  memo = { an: S.an, l }; return l;
}
// Les clés qui bloquent une quête ouverte, et l'endroit où chacune tombe. À plus de huit objets possibles par endroit, ce n'est plus une piste.
let memoC = {};
export function cles() {
  if (memoC.an === S.an) return memoC.l; const l = new Map();
  for (const q of S.jeu.quetes) if (S.an.statut[q.id] === "ouverte") { const k = q.objectifs.filter(o => !o.opt && !S.etat.objectifs[o.id]).map(manque).find(Boolean); if (k) l.set(k, { id: k, n: 1, quetes: [...l.get(k)?.quetes || [], q] }); }
  const r = [...l.values()].map(x => { const a = S.A.cles[x.id] || {}, pts = a.pts || []; return { ...x, chez: a.chez, commun: a.commun, pts: c => pts.filter(p => p[0] === c.id).map(([, x, y, z, k]) => [x, y, z, k || 1]).filter(p => p[3] <= 8) }; }).map(x => ({ ...x, la: cartes().map(c => ({ c, chance: x.pts(c).reduce((s, p) => s + 1 / p[3], 0) })).filter(y => y.chance).sort((a, b) => b.chance - a.chance) })).sort((a, b) => (b.la[0]?.chance || 0) - (a.la[0]?.chance || 0));
  memoC = { an: S.an, l: r }; return r;
}
export const carteDesCles = () => cartes().map(c => ({ c, n: cles().reduce((s, x) => s + Math.min(1, (x.la.find(y => y.c === c)?.chance || 0)), 0) })).sort((a, b) => b.n - a.n)[0].c;
export const but = () => S.but === "cles" ? "cles" : (routes().find(x => x.id === S.but) || [...routes()].sort((a, b) => ici(b) - ici(a))[0]);
const ici = x => x.note * (x.la.find(y => y.c === carte())?.chance || 0) / x.la[0].chance;
export function trajet() { // la route affichée : les arrêts dans l'ordre et la sortie
  const c = carte(), b = but(); if (!b) return { arrets: [], objets: [] };
  const objets = b === "cles" ? cles().filter(x => x.pts(c).length) : b.objets; return { ...ranger(c, coins(c, objets)) || { arrets: [] }, objets, b };
}
const ORDRE = (i, n) => n === 1 ? "Fouille" : !i ? "Commence par" : i === n - 1 ? "Finis par" : "Puis";
export const couche = {
  nom: "Route",
  poses() {
    const { arrets: l, sortie: s, b } = trajet(), m = parMetre(S.carte);
    return [...l.map((a, i) => ({ p: a, prio: 90 - i, nom: e(a.nom), fixe: true, a: "cercle", v: i, c: "jalon cercle", h: `<b><strong>${ORDRE(i, l.length)} ${e(a.nom || "ce coin")}</strong><small>${b === "cles" ? e(a.ids.map(id => objet(id).c).join(", ")) + ", " : ""}${pl(a.pts.length, "endroit")} à regarder</small></b><i style="--d:${(2 * a.r * m).toFixed(1)}"></i>` })), ...(s ? [poseSortie(s)] : []), ...posesPerils(perils(l), s ? [...l, s] : l)];
  },
  chemin: () => { const { arrets, sortie } = trajet(); return [...arrets, sortie].filter(Boolean); },
  traits() {
    const { arrets: l, sortie: s } = trajet(), t = (p, c) => trait(S.carte, p, "liaison sous") + trait(S.carte, p, "liaison " + c), m = parMetre(S.carte);
    return traitsPerils(perils(l)) + (l.length > 1 ? t(l, "") : "") + (s ? t([l.at(-1), s], "exfil") : "") + l.flatMap(a => a.pts.map(p => rond(S.carte, p, 1.9 * m, "grain"))).join("");
  },
  fiche: () => S.but === "cles" ? colonneCles() : colonne(),
};
const nomBref = (o, l) => ESSENCE.test(o.n) ? o.n.replace(/ fuel tank.*/i, "") : l.some(y => y.id !== o.id && objet(y.id).c === o.c) ? o.n : o.c, titre = x => x.objets.every(o => ESSENCE.test(objet(o.id).n)) ? "Va chercher ton essence" : x.objets.length === 1 ? `Va chercher ${x.objets[0].n} ${objet(x.objets[0].id).c}` : `Va chercher de quoi faire ${x.pour[0]}`;
const nombre = n => ["Aucun arrêt", "Un seul arrêt", "Deux arrêts", "Trois arrêts"][n];
export const resume = x => ({ titre: x.objets.every(o => ESSENCE.test(objet(o.id).n)) ? "Ton essence" : x.objets.length === 1 ? `${x.objets[0].n} ${objet(x.objets[0].id).c}` : x.pour[0], carte: x.la[0].c, lieu: ranger(x.la[0].c, x.la[0].l).arrets[0].nom, arrets: x.la[0].l.length, objet: [...x.objets].sort((a, b) => b.n - a.n)[0] });
const ligne = (a, v, id, t, s, ou) => `<li><button data-a="${a}" data-v="${e(v)}">${obj(id)}<p><b>${e(t)}</b><span>${e(s)}</span></p><em>${e(ou)}</em></button></li>`;
function colonne() {
  const { b, arrets: l } = trajet(); if (!b) return `<h1>Tu as tout ce qu'il te faut</h1><p class="dit">Rien à aller chercher en raid pour tes quêtes ni pour ta planque.</p>`;
  const k = cles(), autres = routes().filter(x => x !== b).slice(0, 3);
  return `<h1>${e(titre(b))}</h1><p class="dit">Pour ${e(b.pour.slice(0, 2).join(" et "))}. ${l.length ? `${nombre(l.length)} sur ${e(nomCourt(carte()))}, ça peut être dans ${l.length > 1 ? "ces cercles" : "ce cercle"}.` : `Il n'y en a pas sur ${e(nomCourt(carte()))}.`}</p>
    <div class="but">${[...b.objets].sort((a, b) => b.n - a.n).slice(0, 3).map(o => `<button data-a="voir-objet" data-v="${o.id}">${obj(o.id)}<b>encore ${o.n}</b><span>${e(nomBref(objet(o.id), b.objets))}</span></button>`).join("")}</div>
    <div class="autres"><h2>Autres routes prêtes</h2><ul>${autres.map(x => { const r = resume(x), o = r.objet; return ligne("route", x.id, o.id, `${objet(o.id).c}, encore ${o.n}`, x.pour[0], [r.lieu, nomCourt(r.carte)].filter(Boolean).join(", ")); }).join("")}${k.length ? ligne("route", "cles", k[0].id, pl(k.length, "clé"), k.length > 1 ? `Elles bloquent ${pl(new Set(k.flatMap(x => x.quetes)).size, "quête")}` : `Elle bloque ${k[0].quetes[0].nom}`, "Voir") : ""}</ul></div>`;
}
const ouCle = x => { const m = x.la[0], n = m && x.pts(m.c).length; return m ? `${nomCourt(m.c)}, ${n === 1 ? "un endroit précis" : `${n} endroits possibles`}` : x.chez?.length ? `Sur ${x.chez.map(b => b === "Cultists" ? "les cultistes" : b).join(" ou ")}` : "Au hasard, dans les vestes et les tiroirs"; };
function colonneCles() {
  const l = cles(), { objets } = trajet(), vises = new Set(objets.map(x => x.id)), n = vises.size; if (!l.length) return `<h1>Aucune clé ne te manque</h1><p class="dit">Toutes tes quêtes ouvertes ont leur porte.</p>`;
  return `<h1>Va chercher tes clés</h1><p class="dit">${n ? `Ce raid sur ${e(nomCourt(carte()))} en vise ${["", "une", "deux", "trois", "quatre", "cinq"][n] || n}.` : `Aucune ne tombe à un endroit précis sur ${e(nomCourt(carte()))}.`}</p>
    <ul class="mes-cles">${[...l].sort((a, b) => vises.has(b.id) - vises.has(a.id)).map(x => `<li><button data-a="voir-objet" data-v="${x.id}" class="${vises.has(x.id) ? "visee" : ""}">${obj(x.id)}<p><b>${e(objet(x.id).c)}, pour ${e(x.quetes[0].nom)}</b><span>${e(ouCle(x))}</span></p></button></li>`).join("")}</ul>${routes().length ? `<button class="lien" data-a="route" data-v="">Chercher des objets à la place</button>` : ""}`;
}
export const actions = {
  route: v => { S.but = v === "cles" ? v : routes().find(x => x.id === v)?.id || routes()[0]?.id; const c = S.but === "cles" ? carteDesCles() : routes().find(x => x.id === S.but)?.la[0].c; if (!c) return; if (c.id !== S.carte) versCarte(c.id); S.lentille = "route"; aller("raid", { lentille: "route" }); rendre(); Raid.recadrer(); },
  cercle: v => Raid.approcher(trajet().arrets[+v]),
};
