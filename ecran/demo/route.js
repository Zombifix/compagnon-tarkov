// Une route pour ce qu'il te manque : trois arrêts au plus, là où l'objet tombe le plus souvent, puis la sortie. Un cercle dit « peut être ici ».
import { e, pl } from "../outils.js"; import * as C from "../cerveau.js";
import { S, obj, objet, carte, vendeur, besoins, versCarte, rendre, aller } from "./demo.js";
import { trait, rond, parMetre } from "./carte.js"; import { enMain } from "./tri.js"; import { dispo } from "./pages.js"; import { connue, court as nomCourt, manque } from "./quetes.js";
import * as Raid from "./raid.js"; import { lien, puis } from "./raid.js"; import { perils, poseSortie, posesPerils, traitsPerils } from "./guide.js";
import { manques, mil } from "./ramasser.js"; import { caissesDe, cartesPour, enCaisse, manque as ferme, pct, rentables } from "./trouver.js";

const ACCES = new Set(["the-lab", "the-labyrinth"]); // ces deux cartes demandent un droit d'entrée ; l'île du Lightkeeper est minée
const cartes = () => S.jeu.cartes.filter(c => connue(c) && !ACCES.has(c.id));
const ARRETS = 3;
// Les arrêts viennent de « Trouver un objet » : mêmes lieux, même ordre, mêmes chances. Un cercle entoure le gros des caisses à ouvrir et des endroits où l'objet est posé, sans mordre sur le voisin.
export const arrets = (c, l) => l.map(x => {
  const pts = [...new Map(x.objets.flatMap(({ id, r }) => [...caissesDe(c.id, id, [r]), ...r.vus]).filter(p => !ferme(c.id, p)).map(p => [[p.x, p.y, p.z].join(), p])).values()], m = pts.length ? C.milieu(pts) : x.p, loin = pts.map(p => C.dist(p, m)).sort((a, b) => a - b);
  return { ...m, pts, r: Math.max(16, (loin[Math.floor(loin.length * .8)] || 0) + 9), nom: x.nom, s: x.s, gain: x.gain, caisses: x.caisses, objets: x.objets, ids: x.objets.map(o => o.id) };
}).map((a, _, l) => ({ ...a, r: Math.max(12, Math.min(a.r, ...l.flatMap((b, i) => l.slice(i + 1).map(c => C.dist(b, c) * .4)))) })); // des arrêts voisins ont la même taille : leurs noms trouvent leur place
// Une clé a ses endroits à elle : ses coins sur une carte, les plus sûrs d'abord, sans deux cercles l'un sur l'autre.
function coinsCles(c, objets) {
  const l = new Map(); for (const x of objets) for (const [px, y, z, n] of x.pts(c)) { const k = [px, y, z].join(), p = l.get(k) || { x: px, y, z, chance: 0, ids: new Set() }; p.chance += 1 / n; p.ids.add(x.id); l.set(k, p); }
  const g = C.grappes([...l.values()], 45).map(pts => { const m = C.milieu(pts), r = Math.max(...pts.map(p => C.dist(p, m))) + 9; return { ...m, pts, r: Math.max(16, r), nom: C.nomLieu(c, m), ids: [...new Set(pts.flatMap(p => [...p.ids]))], chance: pts.reduce((s, p) => s + p.chance, 0) }; }).filter(x => x.nom !== "Lightkeeper Island").sort((a, b) => b.chance - a.chance), pris = [];
  for (const x of g) if (pris.length < ARRETS && pris.every(y => C.dist(x, y) > x.r + y.r)) pris.push(x); return pris;
}
const simple = c => ({ ...c, sorties: c.sorties.filter(s => !/clé|courant/i.test(s.courte || "")) }); // une sortie qui demande une clé ou le courant ne se conseille pas
const ordres = l => l.length < 2 ? [l] : l.flatMap((x, i) => ordres(l.filter((_, j) => j !== i)).map(r => [x, ...r]));
export function ranger(c, l, tete) { // le chemin le plus court qui finit près d'une sortie, et qui part du meilleur lieu quand il y en a un
  return ordres(l).filter(o => !tete || o[0] === tete).map(o => { const s = o.length && C.sortieDepuis(simple(c), S.etat, o.at(-1))?.s; return { arrets: o, sortie: s, d: o.slice(1).reduce((d, p, i) => d + C.dist(o[i], p), 0) + (s ? C.dist(o.at(-1), s) : 0) }; }).sort((a, b) => a.d - b.d)[0];
}
let memo = {};
export function routes() { // une route par besoin : les objets qui servent à la même chose se cherchent ensemble, chacun avec le nombre qu'il faut pour elle
  if (memo.an === S.an) return memo.l; const g = new Map();
  for (const id of Object.keys(S.points)) {
    const o = objet(id), m = manques(id); if (o.f === "cles" || !m.length || !besoins(id).tous.some(x => x.quand < 2 && x.fir) && dispo(o.achats)) continue; // un vendeur en a : pas besoin d'un raid
    for (const { vite, pour } of m) for (const [nom, n] of pour) { const x = g.get(nom) || { id: nom, pour: nom, objets: [], quand: vite ? 0 : 1 }; g.set(nom, x); x.objets.push({ id, n }); }
  }
  const ok = new Map(cartes().map(c => [c.id, c])), l = [...g.values()].map(x => ({ ...x, la: cartesPour(x.objets.map(o => o.id)).filter(y => ok.has(y.c)).map(y => ({ c: ok.get(y.c), l: y.l.slice(0, ARRETS), chance: y.k })) })).filter(x => x.la.length).sort((a, b) => a.quand - b.quand || b.la[0].chance - a.la[0].chance); // ce qui sert maintenant d'abord
  memo = { an: S.an, l }; return l;
}
// Une recherche ne vaut le raid qu'à partir d'une chance sur quatre d'y trouver l'objet nommé, en ouvrant toutes les caisses du lieu.
export const SEUIL = .25, partDe = m => { const { id, r } = m.l[0].objets[0]; return enCaisse(id) ? 1 - Math.exp(-r.s) : 0; };
export const vautLeRaid = (x, m = x.la[0]) => !x.quand && !!m && partDe(m) >= SEUIL;
// Le raid pour l'argent : les lieux qui rapportent le plus, et ce qu'on y prend.
let memoA = {};
export function argent() {
  if (memoA.an === S.an) return memoA.x; const la = cartes().map(c => ({ c, l: rentables(c.id) })).filter(y => y.l.length).sort((a, b) => b.l[0].gain - a.l[0].gain);
  memoA = { an: S.an, x: { id: "argent", argent: true, pour: "l'argent", quand: 0, la, objets: [] } }; return memoA.x;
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
const ici = x => x.la.find(y => y.c === carte());
export const but = () => S.but === "cles" ? "cles" : routes().find(x => x.id === S.but) || S.but !== "argent" && routes().filter(x => vautLeRaid(x, ici(x))).sort((a, b) => partDe(ici(b)) - partDe(ici(a)))[0] || argent(); // sans choix de ta part : ce qui vaut le raid sur cette carte, sinon l'argent
export function trajet() { // la route affichée : les arrêts dans l'ordre et la sortie
  const c = carte(), b = but(); if (!b) return { arrets: [], objets: [] };
  if (b !== "cles") { const l = arrets(c, b.la.find(y => y.c === c)?.l || []); return { ...ranger(c, l, l[0]) || { arrets: [] }, objets: b.objets, b }; }
  const objets = cles().filter(x => x.pts(c).length); return { ...ranger(c, coinsCles(c, objets)) || { arrets: [] }, objets, b };
}
export const couche = {
  nom: "Route",
  poses() {
    const { arrets: l, sortie: s, b } = trajet(), m = parMetre(S.carte);
    return [...l.map((a, i) => ({ p: a, prio: 90 - i, nom: e(a.nom), fixe: true, a: "cercle", v: i, c: "jalon cercle", h: `<b><strong>${e(a.nom || "Par ici")}</strong><small>${b === "cles" ? e(a.ids.map(id => objet(id).c).join(", ")) + ", " : ""}${a.gain ? `Environ ${rond10(a.gain)}` : `${a.s ? `${pct(a.s)} ${b.objets.length > 1 ? "d'en trouver un" : "de chances"}, ` : ""}${pl(a.pts.length, "endroit")}${a.s ? "" : " à regarder"}`}</small></b><i style="--d:${(2 * a.r * m).toFixed(1)}"><em>${i + 1}</em></i>` })), ...(s ? [poseSortie(s)] : []), ...posesPerils(perils(l), s ? [...l, s] : l)];
  },
  chemin: () => { const { arrets, sortie } = trajet(); return [...arrets, sortie].filter(Boolean); },
  traits() {
    const { arrets: l, sortie: s } = trajet(), t = (p, c) => trait(S.carte, p, "liaison sous") + trait(S.carte, p, "liaison " + c), m = parMetre(S.carte);
    return traitsPerils(perils(l)) + (l.length > 1 ? t(l, "") : "") + (s ? t([l.at(-1), s], "exfil") : "") + l.flatMap(a => a.pts.map(p => rond(S.carte, p, 1.9 * m, "grain"))).join("");
  },
  fiche: () => S.but === "cles" ? colonneCles() : colonne(),
};
export function phrase() {
  const { b, arrets: l, objets } = trajet(), m = nomCourt(carte()), [a] = l, suite = puis(l.length > 1 && `<span>Ensuite, ${l.slice(1).map(x => e(x.nom || "le cercle suivant")).join(", puis ")}</span>`, lien("lentille", "butin", "Ce qu'il te manque ici"));
  if (b === "cles") return { titre: cles().length ? "Va chercher tes clés" : "Aucune clé ne te manque", dit: cles().length ? `<p>${objets.length ? `Ce raid en vise ${objets.length === 1 ? "une" : objets.length}` : `Aucune ne tombe à un endroit précis sur ${e(m)}`}.</p>${suite}` : "" };
  if (!a) return { titre: `Rien à chercher sur ${m}`, dit: suite }; const o = b.argent ? a.objets[0]?.id : b.objets[0].id;
  return { titre: b.argent ? `Fouille ${a.nom}` : titre(b), dit: `<div class="l-gain">${o ? obj(o) : ""}<p>${b.argent ? `Environ ${rond10(a.gain)}<br>dans ses ${a.caisses} meilleures caisses` : `Commence par ${e(a.nom || "le premier cercle")}${a.s ? `<br>${pct(a.s)} de chances` : ""}`}</p></div>${suite}` };
}
const titre = x => x.objets.length === 1 ? `Va chercher ${x.objets[0].n} ${objet(x.objets[0].id).c}` : `Va chercher de quoi faire ${x.pour}`;
export const rond10 = n => `${(Math.round(n / 1e4) * 1e4).toLocaleString("fr-FR")} ₽`;
const nombre = n => ["Aucun arrêt", "Un seul arrêt", "Deux arrêts", "Trois arrêts"][n];
// Une route en une ligne, sur sa meilleure carte ou sur celle qu'on lui donne : l'objet nommé est celui qui tombe le plus dans le lieu nommé, avec sa chance à lui.
export const resume = (x, m = x.la[0]) => { const { nom: lieu, objets: [{ id, r }] } = m.l[0]; return { titre: x.argent ? "Raid pour l'argent" : x.objets.length === 1 ? `${x.objets[0].n} ${objet(x.objets[0].id).c}` : x.pour, carte: m.c, lieu, arrets: m.l.length, objet: x.objets.find(o => o.id === id), chance: enCaisse(id) ? pct(r.s) : "" }; };
const ligne = (a, v, id, t, s, ou, puis) => `<li><button data-a="${a}" data-v="${e(v)}">${obj(id)}<p><b>${e(t)}</b><span>${e(s)}</span></p><em>${e(ou)}${puis ? `<small>${e(puis)}</small>` : ""}</em></button></li>`;
function colonne() {
  const { b, arrets: l } = trajet(), k = cles(), autres = routes().filter(x => x !== b && partDe(x.la[0]) >= SEUIL).slice(0, 3), m = nomCourt(carte());
  const fouille = !b.argent ? "" : !l.length ? `<h1>Rien à aller chercher sur ${e(m)}</h1>` : `<h1>Pour l'argent, fouille ${e(l[0].nom)}</h1><p class="dit">Environ ${rond10(l[0].gain)} en moyenne dans ses ${l[0].caisses} meilleures caisses. Prends surtout ça.</p>
    <div class="but">${l[0].objets.map(({ id }) => `<button data-a="voir-objet" data-v="${id}">${obj(id)}<b>${mil(objet(id).p)}</b><span>${e(objet(id).n)}</span></button>`).join("")}</div>`;
  return `${fouille || `<h1>${e(titre(b))}</h1><p class="dit">${b.objets.length > 1 ? "" : `Pour ${e(b.pour)}. `}${l.length ? `${nombre(l.length)} sur ${e(m)}, ça peut être dans ${l.length > 1 ? "ces cercles" : "ce cercle"}.` : `Il n'y en a pas sur ${e(m)}.`}</p>
    <div class="but">${[...b.objets].sort((a, b) => enCaisse(b.id) - enCaisse(a.id) || b.n - a.n).slice(0, 3).map(o => `<button data-a="voir-objet" data-v="${o.id}">${obj(o.id)}<b>encore ${o.n}</b><span>${e(objet(o.id).n)}</span></button>`).join("")}</div>`}
    ${autres.length || k.length ? `<div class="autres"><h2>${autres.length ? "Autres routes prêtes" : "Ou va chercher"}</h2><ul>${autres.map(x => { const r = resume(x), o = r.objet; return ligne("route", x.id, o.id, `${objet(o.id).c}, encore ${o.n}`, x.pour, r.lieu, `${nomCourt(r.carte)}, ${r.chance}`); }).join("")}${k.length ? ligne("route", "cles", k[0].id, pl(k.length, "clé"), k.length > 1 ? `Elles bloquent ${pl(new Set(k.flatMap(x => x.quetes)).size, "quête")}` : `Elle bloque ${k[0].quetes[0].nom}`, "Voir") : ""}</ul></div>` : ""}`;
}
const ouCle = x => { const m = x.la[0], n = m && x.pts(m.c).length; return m ? `${nomCourt(m.c)}, ${n === 1 ? "un endroit précis" : `${n} endroits possibles`}` : x.chez?.length ? `Sur ${x.chez.map(b => b === "Cultists" ? "les cultistes" : b).join(" ou ")}` : "Au hasard, dans les vestes et les tiroirs"; };
function colonneCles() {
  const l = cles(), { objets } = trajet(), vises = new Set(objets.map(x => x.id)), n = vises.size; if (!l.length) return `<h1>Aucune clé ne te manque</h1><p class="dit">Toutes tes quêtes ouvertes ont leur porte.</p>`;
  return `<h1>Va chercher tes clés</h1><p class="dit">${n ? `Ce raid sur ${e(nomCourt(carte()))} en vise ${["", "une", "deux", "trois", "quatre", "cinq"][n] || n}.` : `Aucune ne tombe à un endroit précis sur ${e(nomCourt(carte()))}.`}</p>
    <ul class="mes-cles">${[...l].sort((a, b) => vises.has(b.id) - vises.has(a.id)).map(x => `<li><button data-a="voir-objet" data-v="${x.id}" class="${vises.has(x.id) ? "visee" : ""}">${obj(x.id)}<p><b>${e(objet(x.id).c)}, pour ${e(x.quetes[0].nom)}</b><span>${e(ouCle(x))}</span></p></button></li>`).join("")}</ul>${routes().length ? `<button class="l-lien" data-a="route" data-v="">Chercher des objets à la place</button>` : ""}`;
}
export const actions = {
  route: v => { S.but = v === "cles" ? v : routes().find(x => x.id === v)?.id || null; const c = S.but === "cles" ? carteDesCles() : routes().find(x => x.id === S.but)?.la[0].c || carte(); if (c.id !== S.carte) versCarte(c.id); S.lentille = "route"; aller("raid", { lentille: "route" }); rendre(); Raid.recadrer(); },
  cercle: v => Raid.approcher(trajet().arrets[+v]),
};
