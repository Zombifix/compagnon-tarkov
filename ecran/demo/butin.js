// Je garde ça ? Une réponse franche pour chaque objet, la même dans la recherche, sur la carte et sur sa fiche.
import { e, pl, ic } from "../outils.js"; import { S, nb, pic, obj, objet, tete, vendeur, ouvrir, besoins } from "./demo.js"; import { roubles, dispo, aTroquer, ficheCle, vueCle } from "./pages.js"; import { enRaid } from "./avoir.js"; import { releve } from "./points.js"; import { coffre, combien, trouves, ilManque } from "./coffre.js"; import { aReserver, compte as aGarder, trier } from "./tri.js"; import * as Raid from "./raid.js";
const cases = o => o.l * o.h, parCase = o => o.p / cases(o), VAUT = 15e3, MOYEN = 8e3;
function verdict(id) { // un mot, un nombre, une raison
  const o = objet(id), b = aReserver(id), n = b.n || b.plusTard, d = parCase(o), ai = combien(id), un = b.tous[0], pour = !un ? "" : un.q ? un.q.nom : `${un.s.n} niveau ${un.niv}`, reserve = b.n + b.plusTard + aTroquer(id).reduce((s,t) => s + t.n, 0), trop = !coffre().ex && ai > reserve;
  if (n) return { mot: `Garde-en ${n}`, ton: "garde", n, b, court: b.n ? "Garde" : "Plus tard", dit: b.n ? `Il t'en faut pour ${pour}.` : `Pas pour tout de suite : ce sera pour ${pour}.`, plus: trop ? `Tu en as ${ai}, vends les ${ai - reserve} autres.` : aTroquer(id).length ? "Prévois aussi les échanges indiqués." : b.n && b.plusTard ? `Puis ${b.plusTard} de plus dans quelques niveaux.` : o.p ? `Au-delà, ${d >= VAUT ? "vends les autres" : "laisse-les"}.` : "" };
  const tr = aTroquer(id)[0]; if (tr) return { mot: `Garde-en ${tr.n}`, ton: "garde", n: tr.n, b, court: "Échange", dit: `${tr.quand ? "Bientôt, " : ""}${vendeur(tr.v)} te donne ${objet(tr.pour).c} contre ${tr.n}.`, plus: "" };
  const loin = b.tous.filter(x => aGarder(id, x)), nl = loin.reduce((s, x) => s + x.n, 0); // même règle que le tri du coffre
  if (nl) return { mot: `Garde-en ${nl}`, ton: "garde", n: nl, b, court: "Plus tard", dit: `Bien plus tard, pour ${loin[0].q ? loin[0].q.nom : `${loin[0].s.n} niveau ${loin[0].niv}`}${loin[0].fir ? ", trouvé en raid" : ""}. ${loin[0].fir ? "Aucun vendeur ne le vend trouvé en raid" : o.achats.length ? "Tes vendeurs ne le vendent pas avant longtemps" : "Aucun vendeur ne le vend"}.`, plus: ai > nl ? `Tu en as ${ai}, vends les ${ai - nl} autres.` : "" };
  const mis = combien(id) ? trier().filter(c => c.id === id && (c.t || ["quete", "planque", "tard"].includes(c.k))) : [], mise = mis[0]; // ce que le tri du coffre met de côté pour une autre raison : échange, Gunsmith, objets au choix
  if (mis.length) return { mot: `Garde-en ${mis.length}`, ton: "garde", n: mis.length, b, court: mise.t ? "Échange" : mise.k === "tard" ? "Plus tard" : "Garde", dit: mise.t ? `Pour l'échanger contre ${objet(mise.t.pour).c}, chez ${vendeur(mise.t.v)}.` : mise.quete ? "Le jeu le réserve à une quête." : `Pour ${mise.dit}.`, plus: ai > mis.length ? `Tu en as ${ai}, vends les ${ai - mis.length} autres.` : "" };
  if (!o.p) return { mot: "Laisse-le", ton: "bof", b, court: "Laisse", dit: "Aucun vendeur n'en veut et tu n'en as pas besoin.", plus: "" }; const couvert = !combien(id) ? null : besoins(id).tous.find(x => x.o && x.quand < 2 && !b.tous.some(y => y.o === x.o)), tard = couvert ? `Pour ${couvert.q.nom}, un autre modèle de ton coffre suffit déjà.` : !b.tard ? "" : "Il servira bien plus tard, et un vendeur en a.";
  if (d >= VAUT) return { mot: "Prends et vends", ton: "bon", b, court: "Vends", dit: `${nb(d)} par case : ${d >= 4e4 ? "ça vaut toujours la place." : "ça vaut la place."}`, plus: tard };
  return d >= MOYEN ? { mot: "S'il reste de la place", ton: "bof", b, court: "Si place", dit: `${nb(d)} par case, c'est moyen.`, plus: tard } : { mot: "Laisse-le", ton: "bof", b, court: "Laisse", dit: `Seulement ${nb(d)} par case.`, plus: tard };
}
function fiche(id) {
  const o = objet(id), v = verdict(id), b = v.b, ach = dispo(o.achats), raisons = b.tous.map(x => x.q ? [tete(x.q.vendeur), x.q.nom, ["Quête en cours", "Quête à venir", "Quête, bien plus tard"][x.quand], x] : [pic(x.s.i, "station"), `${x.s.n} niveau ${x.niv}`, ["Prochaine amélioration", "Amélioration à venir", "Bien plus tard"][x.quand], x]).concat(aTroquer(id).map(t => [tete(t.v), `${objet(t.pour).c}, en échange`, t.quand ? "Au prochain niveau du vendeur" : "Échange possible maintenant", t]));
  const sert = S.C.crafts.filter(c => !c.x && c.o.some(x => x[0] === id)).length, rec = S.X.recettes.some(r => r.de.some(x => x[0] === id));
  return `<div class="grand-objet">${obj(id)}</div><div><p class="verdict ${v.ton}">${v.mot}</p><h1>${e(o.n)}</h1></div><p class="dit">${e(v.dit)} ${e(v.plus)}</p>
    ${b.n ? `<p class="l-doux">Maintenant ×${b.n} · Dont planque ×${b.p.filter(x => !x.quand).reduce((s,x) => s+x.n,0)}${coffre().ex ? " · Coffre à confirmer" : " · Manque ×" + ilManque(b.n, b.tous.filter(x => !x.quand && x.fir).reduce((s, x) => s + x.n, 0), combien(id), trouves(id)) + " selon ton relevé"}${b.plusTard ? " · Ensuite ×" + b.plusTard : ""}</p>` : ""}${raisons.length ? `<ul class="raisons">${raisons.slice(0, 5).map(([i, t, s, x]) => `<li>${i}<p><b>${e(t)}</b><span>${s}${x.fir ? ", trouvé en raid" : ""}</span></p><i>×${x.n}</i></li>`).join("")}</ul>${raisons.length > 5 ? `<p class="l-doux">Et ${raisons.length - 5} autres usages.</p>` : ""}` : ""}
  ${o.p ? `<div class="prix">${tete(o.v)}<p><span>${e(vendeur(o.v))} te l'achète</span><b>${roubles(o.p)}</b></p>${cases(o) > 1 ? `<p><span>Par case</span><b>${nb(parCase(o))}</b></p>` : ""}</div>` : ""}${ach ? `<div class="prix achete">${tete(ach.v)}<p><span>${e(vendeur(ach.v))} te le vend</span><b>${roubles(ach.p)}</b></p></div>` : ""}
  ${rec || o.b >= 7e4 && !(o.x & 6) || sert ? `<p class="l-doux">${[rec ? "Entre dans une recette spéciale du cercle" : o.b >= 7e4 && !(o.x & 6) ? `Vaut ${nb(o.b)} pour le cercle` : "", sert ? `sert à ${pl(sert, "fabrication")}` : ""].filter(Boolean).join(", ").replace(/^./, c => c.toUpperCase())}.</p>` : ""}
  ${enRaid(id)}`;
}
// Lecture courte partagée par la recherche et la carte.
export function decision(id) {
  const b = aReserver(id), v = verdict(id), stock = coffre().ex ? 0 : combien(id);
  const a = S.plan.arrets.find(a => a.taches.some(t => t.o.balise === id || t.o.objets.includes(id)));
  const fir = b.tous.some(x => !x.quand && x.fir);
  const manque = Math.max(0, b.n - stock);
  const poser = a ? S.plan.arrets.flatMap(a => a.taches).filter(t => t.o.balise === id || t.o.objets.includes(id)).reduce((s, t) => s + (t.o.n || 1), 0) : 0; // déjà dans ton coffre : le suivant se juge comme les autres
  if (a && stock < poser) return ["garde", "Garde", a.nom + " · " + a.taches.find(t=>t.o.balise===id || t.o.objets.includes(id)).q.nom];
  if (manque || fir) return ["garde", manque ? "Garde ×"+manque : "Vérifie", (fir ? "Trouvé en raid · " : "") + (b.tous[0]?.q?.nom || b.tous[0]?.s?.n || "Planque")];
  const tr = aTroquer(id).find(x => !x.quand);
  if (tr && stock < b.n + tr.n) return ["garde","Troc",objet(tr.pour).c + " · " + vendeur(tr.v)];
  if (b.plusTard && stock < b.n+b.plusTard) return ["reserve","Réserve","Besoin futur ×"+b.plusTard];
  if (v.ton==="garde" && !stock) return ["garde",v.court,v.dit];
  const val = parCase(objet(id));
  return [val>=VAUT ? "bon" : "bof", val>=VAUT ? "Prends" : val>=MOYEN ? "Si place" : "Laisse",
    b.tard ? "Utile plus tard" : vendeur(objet(id).v) || "Prix de revente inconnu"];
}
export function flash(id) {
  const [ton, mot, dit] = decision(id);
  return `<strong class="signal ${ton}">${e(mot)}</strong><span>${e(dit)}</span>`;
}
let coins = {};
// Où un objet peut vraiment tomber sur la carte : le nombre d'endroits, et la chance cumulée (un point à treize objets possibles compte pour un treizième).
export function surCarte(c) {
  if (coins.c === c && coins.n === releve(c).length) return coins.l; const l = new Map();
  for (const p of releve(c)) for (const id of p.ids || []) { const x = l.get(id) || { n: 0, chance: 0 }; x.n++; x.chance += 1 / p.n; l.set(id, x); }
  coins = { c, n: releve(c).length, l }; return l;
}
// Un objet s'ouvre par-dessus l'écran où tu es : tu ne perds jamais ta page.
const montrer = id => { S.objet = id; ouvrir(`<button class="l-fermer" data-a="fermer" aria-label="Fermer">${ic("croix")}</button><div class="fiche-objet en-feuille">${S.jeu.objets[id]?.cle ? ficheCle(id) : fiche(id)}</div>`, "un-objet"); if (S.jeu.objets[id]?.cle) vueCle(id); };
export const actions = { "voir-objet": montrer, "vue-cle": v => vueCle(...v.split("|")), "ma-cle-fiche": id => { Raid.actions["ma-cle"](id); montrer(id); } };
