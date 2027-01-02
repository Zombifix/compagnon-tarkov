// Mon coffre : l'app trie, toi tu suis. Ce que tu vends, la place à libérer, et le reste qui dit pour quoi tu le gardes. Pas de marché entre joueurs : ce qui ne s'achète pas ne se vend que si plus rien ne le demande.
import { e, pl, ic } from "../outils.js";
import * as C from "../cerveau.js";
import { S, nb, pic, obj, objet, tete, vendeur, carte, quete, maj, rendre, besoins, dire } from "./demo.js";
import { aTroquer, dispo, ferme, reste, roubles, tenue } from "./pages.js"; import { enTrop } from "./conseil.js"; import { mil } from "./ramasser.js";
import { contre, moyens } from "./avoir.js";
import { calcul, ratio, temps } from "./fabriquer.js";
import { arret, lieu, ligne } from "./ligne.js"; import { absentes, coffre, combien, nomAbsente, frais, morceau, relecture, retirer, vueDoute } from "./coffre.js"; import { couper } from "./captures.js"; import { combo } from "./touche.js"; import { JUNK, estCoffre, libreJunk, placesGagnees, verdict } from "./caisses.js"; import { offrande } from "./cercle.js";

// Ce qui est vraiment libre dans ton coffre : ni promis à une quête, ni à la planque, ni gardé pour plus tard. Sans capture lue, on s'en tient au compte.
let dispos = null; export const lu = () => !coffre().ex && !!coffre().cases?.length, PROMIS = new Set(["quete", "planque", "tard", "doute", "cercle"]);
export const libre = id => lu() ? (dispos || (trier(), tri.libres)).get(id) || 0 : combien(id);
// Tous tes exemplaires sont-ils pris par une quête, la planque ou plus tard ?
export const tousPromis = id => trier().filter(c => c.id === id).every(c => PROMIS.has(c.k) && c.k !== "cercle");
// Ce qu'il te faut vraiment garder, dans la forme de besoins() : un objectif qui accepte deux modèles ne compte plus ce que l'autre couvre déjà dans ton coffre.
export function aReserver(id) {
  const b = besoins(id), tous = b.tous.map(x => ({ ...x, n: x.n - (x.o ? trier().filter(c => c.id !== id && c.b?.o === x.o).length : 0) })).filter(x => x.n > 0), a = k => tous.reduce((s, x) => s + (x.quand === k ? x.n : 0), 0);
  return { ...b, tous, n: a(0), plusTard: a(1), tard: a(2) };
}
// Un échange se fait-il sans toucher à ce que tu gardes ? Ce qui est mis de côté pour cet échange-là compte. Sans capture lue, on s'en tient au compte.
const pourTroc = (id, pour) => lu() ? trier().filter(c => c.id === id && (!PROMIS.has(c.k) || c.t?.pour === pour)).length : reste(id);
export const trocLibre = (m, pour) => m.contre.every(([id, n]) => pourTroc(id, pour) >= n);
// La phrase à dire quand un échange te prendrait un objet promis ailleurs.
export const trocPromis = (m, pour) => { const x = m.contre.find(([id, n]) => pourTroc(id, pour) < n && combien(id) >= n && promisA(id)); return x ? `ton ${objet(x[0]).c} est gardé pour ${promisA(x[0])}` : ""; };
export const promisA = id => trier().find(c => c.id === id && PROMIS.has(c.k) && c.dit)?.dit || "";
// Ce que tu as pour un besoin précis : la part que le tri lui réserve, ou ce que tu as noté à la main si c'est plus.
export const enMain = (id, n, pour) => Math.min(n, Math.max(S.etat.sac[id] || 0, lu() ? trier().filter(c => c.id === id && pour(c)).length : 0));

const ARGENT = { "5449016a4bdc2d6f028b456f": "rub", "5696686a4bdc2da3298b456a": "usd", "569668774bdc2da2298b4568": "eur" };
const cases = id => objet(id).l * objet(id).h, parCase = id => objet(id).p / cases(id);

// ---------- Les échanges : ce que tu donnes, revendu, contre ce que l'objet reçu te coûterait ----------
const vaut = id => dispo(objet(id).achats)?.p ?? Math.min(...objet(id).achats.map(a => a.p), Infinity);
const prix = id => { const v = vaut(id); return Number.isFinite(v) ? v : Math.max(objet(id).p, objet(id).b); };
let parIngredient = null;
function echanges(id) {
  if (parIngredient?.an !== S.an) {
    const l = {};
    for (const pour of Object.keys(S.A.trocs)) for (const m of moyens(pour)) if (m.t === "troc") for (const [x, n] of m.contre) (l[x] ||= []).push({ ...m, pour, donne: n });
    parIngredient = { an: S.an, l };
  }
  const utiles = new Set(aTroquer(id).map(t => t.pour));
  return (parIngredient.l[id] || []).map(m => {
    const cout = m.contre.reduce((s, [x, n]) => s + objet(x).p * n, 0), rend = m.rend || 1;
    return { ...m, cout, r: cout ? prix(m.pour) * rend / cout : 9, gain: objet(m.pour).p * rend - cout, utile: utiles.has(m.pour), tout: m.contre.every(([x, n]) => libre(x) >= n), portee: C.niveauVendeur(S.jeu, S.etat, m.v) + 1 >= m.n };
  }).filter(m => m.portee).sort((a, b) => b.ok - a.ok || b.utile - a.utile || (b.gain > 0) - (a.gain > 0) || b.r - a.r);
}
export const avisTroc = t => t.gain > 0 || t.r >= 1.3 ? ["bon", "Bon troc"] : t.r >= .95 ? ["bof", "Sans gain"] : ["non", "Mauvais troc"];
const fabrications = id => S.C.crafts.filter(c => !c.x && c.o.some(([x, , outil]) => x === id && !outil)).map(c => calcul(c, 0)).filter(x => x.s).sort((a, b) => b.possible - a.possible || b.tout - a.tout || b.gain - a.gain);

// ---------- Une réponse par exemplaire ----------
// Dans l'ordre : quête en cours, planque prête, plus tard, bon troc, fabrication qui rapporte, équipement, vente.
const titre = b => b.q ? b.q.nom : `${b.s.n} niveau ${b.niv}`;
const rachetable = id => objet(id).achats.some(a => !ferme(a) && a.n <= C.niveauVendeur(S.jeu, S.etat, a.v) + 1);
// Ce qu'on dit d'un rachat : « tu peux » seulement si le vendeur le vend à ton niveau d'aujourd'hui.
export const ditRachat = (ecart, qui, n) => ecart <= 0 ? "Tu peux le racheter" : `${qui} le vendra au niveau ${n}`;
const rachat = id => { const a = objet(id).achats.filter(a => !ferme(a)).sort((a, b) => a.n - C.niveauVendeur(S.jeu, S.etat, a.v) - (b.n - C.niveauVendeur(S.jeu, S.etat, b.v)))[0]; return a ? ditRachat(a.n - C.niveauVendeur(S.jeu, S.etat, a.v), vendeur(a.v), a.n) : ""; };
// Un besoin compte s'il est proche, ou si l'objet ne se rachète pas. Un vendeur ne donne jamais un « trouvé en raid ».
export const compte = (id, b) => b.quand < 2 || b.fir || !rachetable(id);
// Ce qui n'est pas de la marchandise : combien tu en gardes pour jouer. Soins et nourriture manquent en boutique cette saison.
function pourJouer(id) {
  const o = objet(id);
  if (["armes", "munitions", "sacs", "autre"].includes(o.f)) return Infinity;
  if (o.f === "soins" || o.f === "nourriture") return o.t.includes("barter-item") || parCase(id) > 2e4 ? 0 : Infinity;
  if (o.f === "pieces") return /magazine/i.test(o.n) ? 3 : S.E.viseurs.includes(id) && !moyens(id).some(m => m.ok) ? Infinity : 1; // un viseur que tes vendeurs n'ont pas : « surplus » en garde trois
  if (o.f === "protection") return S.E.rangs[id] || S.E.plaques[id] ? Infinity : 2;
  if (o.f === "cles") { const k = C.bilanCles(S.jeu, S.etat, S.an).find(k => k.id === id); return k && !/vendre|Rien sans/.test(C.verdictCle({ ...k, aMoi: true }).mot) ? 1 : 0; }
  return 0;
}
// Ce que la planque prend pour tourner : essence, filtres à air, filtres à eau, cartes graphiques de la ferme à Bitcoin. Aucune liste de travaux ne le dit.
const BRULE = { "57347ca924597744596b4e71": "5d494a445b56502f18c98a10", "5d1b371186f774253763a656": "5d3b396e33c48f02b81cd9f3", "5d1b36a186f7742523398433": "5d3b396e33c48f02b81cd9f3", "5d1b2f3f86f774252167a52c": "5d494a315b56502f18c98a0a", "5d1b385e86f774252167b98a": "5d484fc8654e760065037abf" };
// L'histoire principale n'est dans aucune liste de quêtes. La carte vierge sert à fabriquer ton entrée au Terminal, et ne s'achète plus (wiki, 30/12/2026).
const HISTOIRE = { "67c031b79320f644db06f456": "The Ticket, la fin de l'histoire" };
const prendre = (libres, n, fir) => { const p = libres.filter(c => !fir || c.fir !== false).sort((a, b) => fir ? 0 : (a.fir === true) - (b.fir === true)).slice(0, n); for (const c of p) libres.splice(libres.indexOf(c), 1); return p; };
let servis = {}; // un objectif qui accepte deux modèles n'en veut qu'un en tout
function reserver(id, libres, l) {
  for (const b of l) {
    const cle = b.o || b.s.id + b.niv + id, p = prendre(libres, b.n - (servis[cle] || 0), b.fir); servis[cle] = (servis[cle] || 0) + p.length;
    for (const c of p) Object.assign(c, { k: b.quand ? "tard" : b.q ? "quete" : "planque", dit: titre(b), b });
    if (b.fir) for (const c of libres) if (c.fir === false) c.rate ||= titre(b); // il en faudrait un trouvé en raid
  }
}
// Les pièces que Gunsmith te demandera. Les armes n'y sont pas : elles servent en attendant.
const armurier = id => S.X.mecano.filter(m => m.pieces.some(p => p.id === id)).map(m => ({ q: quete(m.q), n: 1, fir: 0, o: m.q + id })).filter(b => b.q && S.an.statut[b.q.id] !== "faite" && (b.q.camp === "Any" || b.q.camp === S.etat.camp)).map(b => ({ ...b, quand: S.an.statut[b.q.id] === "ouverte" ? 0 : b.q.niveau <= S.etat.niveau + 10 ? 1 : 2 }));
// Les améliorations de planque possibles maintenant, de la plus proche à la plus loin. Un objet promis à l'une ne compte plus pour la suivante.
export function chantiers(libres) {
  const argent = { ...S.etat.argent }, connu = Object.values(argent).some(n => n > 0), a = (id, fir) => ARGENT[id] ? connu ? argent[ARGENT[id]] || 0 : Infinity /* argent jamais saisi : il ne bloque pas */ : (libres.get(id) || []).filter(c => !fir || c.fir !== false).length;
  let reste = S.D.planque.map(s => ({ s, l: s.niveaux[S.etat.planque[s.id] || 0] })).filter(({ l }) => l?.s.every(([x, n]) => (S.etat.planque[x] || 0) >= n)); const out = [];
  while (reste.length) {
    for (const x of reste) { x.o = x.l.o.map(([id, n, fir]) => ({ id, n, fir, a: Math.min(n, a(id, fir)) })); x.manque = x.o.reduce((t, o) => t + (ARGENT[o.id] ? +(o.a < o.n) : o.n - o.a), 0); }
    const x = reste.sort((p, q) => p.manque - q.manque)[0]; reste = reste.slice(1); out.push(x);
    for (const o of x.o) if (ARGENT[o.id]) argent[ARGENT[o.id]] -= x.manque ? 0 : o.n; else for (const c of prendre(libres.get(o.id) || [], o.n, o.fir)) Object.assign(c, { k: "planque", dit: `${x.s.n} niveau ${x.l.n}`, b: { s: x.s, niv: x.l.n, n: o.n, fir: o.fir, quand: 0 } });
  }
  return out;
}
// Garder pour un échange ou une fabrication, seulement si ça vaut la case : assez de gain, une pièce de ta tenue, ou une caisse de rangement.
const VAUT = 1e4, vautLeTroc = t => t.utile || (t.tout ? t.gain >= VAUT : t.gain > 0 && objet(t.pour).t.includes("common-container"));
function finirDeRanger(id, libres) {
  for (const c of prendre(libres, S.etat.cercle.mets?.filter(x => x === id).length || 0)) Object.assign(c, { k: "cercle", dit: "le cercle des cultistes" });
  if (S.etat.gardes?.[id]) for (const c of prendre(libres, Infinity)) Object.assign(c, { k: "joue", dit: "", fixe: true, mot: "Tu as choisi de le garder" });
  const bons = libres.length ? echanges(id).filter(t => t.ok && vautLeTroc(t) && (t.utile || avisTroc(t)[0] === "bon")) : [], t = bons.find(t => t.tout) || bons[0];
  if (t) for (const c of prendre(libres, t.donne * (t.utile || !t.tout ? 1 : t.max || 1))) Object.assign(c, t.tout ? { k: "troc", dit: objet(t.pour).c, t } : { k: "tard", dit: `Troc contre ${objet(t.pour).c}`, t });
  const f = libres.length && fabrications(id).find(x => x.possible && x.tout && x.gain >= VAUT);
  if (f) { const n = f.c.o.find(o => o[0] === id)[1]; for (const c of prendre(libres, Math.floor(libres.length / n) * n)) Object.assign(c, { k: "craft", dit: objet(f.c.f[0]).c, f }); }
  if (BRULE[id]) for (const c of prendre(libres, Infinity)) Object.assign(c, { k: "planque", dit: S.D.planque.find(s => s.id === BRULE[id]).n });
  for (const c of prendre(libres, pourJouer(id))) Object.assign(c, { k: "joue", dit: "" });
}
// « Dix outils au choix » : les moins chers d'abord, parmi ce qui partait à la vente.
function finirEnVente(par) {
  for (const [id, libres] of [...par].sort((a, b) => objet(a[0]).p - objet(b[0]).p)) {
    reserver(id, libres, besoins(id, true).tous.filter(b => b.q && S.D.large[id]?.some(x => x[3] === b.o) && compte(id, b)).sort((a, b) => a.quand - b.quand));
    for (const c of libres) Object.assign(c, { k: "vendre", dit: vendeur(objet(id).v) });
  }
}
let tri = null;
export function trier() {
  const c = coffre(); if (tri?.an === S.an && tri.c === c && tri.cases === c.cases) return tri.l;
  const l = (c.cases || []).map(x => ({ ...x })), par = new Map(); servis = {};
  for (const x of l) if (x.doute) Object.assign(x, { k: "doute", dit: "" }); else if (ARGENT[x.id]) Object.assign(x, { k: "joue", dit: "" }); else if (HISTOIRE[x.id]) Object.assign(x, { k: "tard", dit: HISTOIRE[x.id] }); else if (x.quete) Object.assign(x, { k: "quete", dit: "Coche jaune : le jeu la réserve à une quête" }); else par.set(x.id, [...par.get(x.id) || [], x]);
  for (const [id, libres] of par) reserver(id, libres, [...besoins(id).tous, ...armurier(id)].filter(b => b.q && !b.quand).sort((a, b) => !!b.fir - !!a.fir));
  const planque = chantiers(par); for (const [id, libres] of par) reserver(id, libres, [...besoins(id).tous, ...armurier(id)].filter(b => b.quand && compte(id, b)).sort((a, b) => a.quand - b.quand || !!b.fir - !!a.fir));
  dispos = new Map([...par].map(([id, libres]) => [id, libres.length])); // figé avant les échanges et les fabrications : ils ne se servent que là-dedans
  for (const [id, libres] of par) finirDeRanger(id, libres); finirEnVente(par); for (const { c, dit } of surplus(l)) Object.assign(c, { k: "vendre", dit: vendeur(objet(c.id).v), trop: dit }); dispos = null;
  const libres = new Map(); for (const c of l) if (!PROMIS.has(c.k)) libres.set(c.id, (libres.get(c.id) || 0) + 1);
  tri = { an: S.an, c, cases: c.cases, l, planque, libres }; return l;
}
// Tes quêtes en cours où ton coffre sert déjà : ce que tu as, ce qui manque.
export function avances(l, tout) {
  const de = new Map(); for (const [id, bs] of Object.entries(S.D.besoin)) for (const [q, n, fir, o] of bs) if (S.an.statut[q] === "ouverte" && !S.etat.objectifs[o]) de.set(q, [...de.get(q) || [], { id, n, fir, o }]);
  return [...de].map(([q, bs]) => {
    const par = [...Map.groupBy(bs, b => b.o).values()].map(g => { const c = l.filter(c => c.b?.q?.id === q && c.b.o === g[0].o); return { id: c[0]?.id || g[0].id, n: g[0].n, fir: g[0].fir, a: c.length }; }), somme = [...Map.groupBy(par, x => x.id).values()].map(g => ({ ...g[0], n: g.reduce((s, x) => s + x.n, 0), a: g.reduce((s, x) => s + x.a, 0) })), un = quete(q), pose = un.objectifs.find(o => o.type === "plantItem" && bs.some(b => b.o === o.id));
    return { q: un, o: somme, manque: somme.reduce((s, x) => s + x.n - x.a, 0), a: somme.reduce((s, x) => s + x.a, 0), carte: pose && [...new Set(un.objectifs.filter(o => o.type === "plantItem").flatMap(o => o.cartes))].map(c => carte(c)?.nom).filter(Boolean).join(" et ") };
  }).filter(x => x.a || tout).sort((x, y) => !!x.manque - !!y.manque || x.manque / (x.manque + x.a) - y.manque / (y.manque + y.a));
}

// ---------- Tout ce qu'un objet peut devenir ----------
const note = x => `×${(Math.round(x * 10) / 10).toString().replace(".", ",")}`;
const usage = (i, t, s, ton, d, sous = "") => `<li class="${ton}">${i}<p><b>${e(t)}</b><span>${s}</span></p><strong>${d}${sous ? `<small>${sous}</small>` : ""}</strong></li>`;
const mini = l => `<span class="contre-mini">${l.map(([x, n]) => `<i class="${combien(x) >= n ? "la" : ""}" title="${n} ${e(objet(x).n)}">${obj(x)}<b>${+n.toFixed(2) === 1 ? "" : String(+n.toFixed(2)).replace(".", ",")}</b></i>`).join("")}</span>`;
export function usages(id) {
  const b = besoins(id, true), t = echanges(id), f = fabrications(id), o = objet(id), rec = S.X.recettes.filter(r => r.de.some(x => x[0] === id)), QUAND = ["Maintenant", "Bientôt", "Bien plus tard"];
  const bloc = (n, l, max = 4) => l.length ? `<h3 class="l-titre">${n}</h3><ul class="usages">${l.slice(0, max).join("")}</ul>${l.length > max ? `<p class="l-doux">Et ${l.length - max} autres.</p>` : ""}` : "";
  return bloc("Quêtes", [...b.q.reduce((m, x) => m.set(x.q.id, { ...x, n: x.n + (m.get(x.q.id)?.n || 0) }), new Map()).values()].sort((x, y) => x.quand - y.quand).map(x => usage(tete(x.q.vendeur), x.q.nom, QUAND[x.quand] + (x.fir ? ", trouvé en raid" : ""), x.quand ? "" : "bon", "×" + x.n)))
    + bloc("Planque", [...b.p, ...b.loin].sort((x, y) => x.quand - y.quand).map(x => usage(pic(x.s.i, "station"), `${x.s.n} niveau ${x.niv}`, QUAND[x.quand] + (x.fir ? ", trouvé en raid" : ""), x.quand ? "" : "bon", "×" + x.n)))
    + bloc("Trocs", t.map(t => { const [ton, mot] = avisTroc(t); return usage(obj(t.pour), objet(t.pour).c, `${e(vendeur(t.v))}${t.ok ? "" : t.ferme ? ", après une quête" : ` niveau ${t.n}`}${mini(t.contre)}`, t.ok ? ton : ton + " ferme", note(t.r), mot); }), 5)
    + bloc("Fabrications", f.map(x => usage(obj(x.c.f[0]), objet(x.c.f[0]).c + (x.c.f[1] > 1 ? ` ×${x.c.f[1]}` : ""), `${e(x.s.n)}, ${temps(x.c.t)}${x.pourquoi ? `, ${e(x.pourquoi.toLowerCase())}` : ""}${mini(x.lignes.map(l => [l.id, l.n]))}`, (x.gain > 0 ? "bon" : "non") + (x.possible ? "" : " ferme"), note(ratio(x)), (x.gain < 0 ? "− " : "+ ") + nb(Math.abs(x.gain)))), 5)
    + bloc("Cercle des cultistes", [...rec.map(r => usage(obj(r.vers[0][0]), r.vers.map(([x, n]) => (n > 1 ? n + " " : "") + objet(x).c).join(", "), `Recette fixe${mini(r.de)}`, "bon", "")), ...(o.b >= 7e4 && !(o.x & 6) ? [usage(ic("condition"), `Compte pour ${nb(o.b)}`, "Il en faut 400 k pour viser ta liste", "", "")] : [])], 3);
}

// ---------- L'écran : une réponse à gauche, ton vrai coffre à droite avec les objets dont on parle entourés ----------
export const somme = l => l.reduce((s, c) => s + objet(c.id).p, 0), place = l => l.reduce((s, c) => s + c.w * c.h, 0), arrondi = n => n < 1e3 ? roubles(n) : mil(n);
const groupes = l => [...Map.groupBy(l, c => c.id + c.k + c.dit).values()]; export const parPrix = l => groupes(l).sort((a, b) => somme(b) - somme(a));
const chezQui = l => [...Map.groupBy(l, c => objet(c.id).p ? objet(c.id).v : "")].sort((a, b) => somme(b[1]) - somme(a[1]));
const dans = (l, x) => l.indexOf(x), ligneC = (g, l, dit, droite) => `<li><button class="l-rangee ligne-c" data-a="case-coffre" data-v="${dans(l, g[0])}">${obj(g[0].id)}<span><b>${e(objet(g[0].id).c)}${g.length > 1 ? ` ×${g.length}` : ""}</b><small>${dit}</small></span><strong class="num">${droite}</strong></button></li>`;
const vieux = g => !!relecture() && !g.some(frais); // vu avant que ton coffre change
// Pourquoi un objet part : jamais un conseil sans raison.
const raisonVente = (g, l) => { const c = g[0], plusTard = besoins(c.id, true).tous.some(b => !compte(c.id, b)); return c.trop || (c.rate ? `Pas trouvé en raid, ne compte pas pour ${e(c.rate)}` : l.some(x => x.id === c.id && x.k !== "vendre") ? "En trop, tu en gardes assez" : objet(c.id).f === "cles" ? "Plus aucune quête derrière sa porte" : plusTard ? "Tu le rachèteras le jour où il servira" : "Ni quête, ni planque, ni bon échange"); };
export const GARDE = { quete: x => x.quete ? "Coche jaune du jeu, réservé à une quête" : `Pour ${x.dit}`, planque: x => `Pour ${x.dit}`, tard: x => x.t ? x.dit : `Plus tard, pour ${x.dit}`, troc: x => `À échanger contre ${x.dit}, chez ${vendeur(x.t.v)}`, craft: x => `À transformer en ${x.dit}`, cercle: () => "Dans ton offrande", joue: x => x.mot || (ARGENT[x.id] ? "Ton argent" : objet(x.id).t.includes("common-container") ? "Range le reste" : "Pour tes raids"), doute: () => "Dis-moi lequel c'est" };
// À quoi sert ce que tu gardes, que ce soit pour maintenant ou pour plus tard.
const FAMILLES = { doute: "Pas sûr", quete: "Tes quêtes", planque: "Ta planque", cercle: "Le cercle des cultistes", troc: "Tes échanges", craft: "Tes fabrications", joue: "Tes raids" };
const famille = c => c.k !== "tard" ? c.k : c.t ? "troc" : c.b?.s ? "planque" : "quete";
// Ce que tu gardes pour jouer, noté par sorte : trois casques, trois gilets, trois casques audio, trois viseurs pareils, six plaques. Un gilet se juge à son rang, sans ses plaques : elles passent de l'un à l'autre.
const plaqueN = n => Object.keys(S.E.plaques)[n], accepte = (gilet, plaque) => S.E.gilets[gilet]?.[0].some(n => plaqueN(n) === plaque);
// Les plaques livrées avec un gilet qui part : à sortir avant, si elles sont bonnes. Celles qu'il porte vraiment ne se voient pas sur la capture.
function sortir(id, gardes) {
  const l = (S.E.gilets[id]?.[1] || []).map(plaqueN), classe = Math.max(0, ...l.map(p => S.E.plaques[p][0])); if (classe < 5) return "";
  const vers = gardes.find(g => l.some(p => S.E.plaques[p][0] === classe && accepte(g, p))); return `. Sors d'abord ses plaques, classe ${classe} d'origine${vers ? ` : elles vont dans ton ${objet(vers).c}` : ""}`;
}
function surplus(l) {
  const mienne = tenue(), porte = new Set([mienne.arme, mienne.gilet, mienne.casque, mienne.audio, mienne.sac, mienne.porte].filter(Boolean).map(x => x.id)), joue = l.filter(c => c.k === "joue" && !c.fixe), rang = id => S.E.rangs[id];
  const note = (c, n) => (porte.delete(c.id) ? 1e9 : 0) + n * 1e6 + objet(c.id).p, // un seul exemplaire est sur toi
    fiche = (c, sorte, n, plus) => ({ c, sorte, note: note(c, n), rachat: rachetable(c.id), cases: c.w * c.h, dit: rachetable(c.id) ? rachat(c.id) : "Tu en gardes 3 meilleurs, vérifie leur usure", ...plus });
  const armeDe = id => S.D.armes.find(a => a.id === id || a.base === id), equip = joue.flatMap(c => { const a = armeDe(c.id), p = S.M.porter[c.id]; return a ? [fiche(c, "arme", Math.max(0, ...S.D.balles.filter(b => b.cal === a.cal && dispo(b.a)).map(b => b.pen)))] : rang(c.id) && p ? [fiche(c, p[0], 4 - "SABCD".indexOf(rang(c.id)), { dit: `Rang ${rang(c.id)}, tu en gardes déjà 3` })]
    : S.E.plaques[c.id]?.[0] > 3 ? [fiche(c, S.E.plaques[c.id][1] ? "plaque de côté" : "plaque", S.E.plaques[c.id][0], { max: 6, dit: "Tu gardes déjà 6 plaques au moins aussi bonnes" })] : S.E.viseurs.includes(c.id) ? [fiche(c, "viseur " + objet(c.id).c, 0, { dit: "Tu en gardes 3 pareils" })] : []; });
  const trop = [...enTrop(equip), ...joue.filter(c => S.E.plaques[c.id]?.[0] <= 3).map(c => ({ c, dit: `Classe ${S.E.plaques[c.id][0]}, trop faible pour une plaque` }))], part = new Set(trop.map(x => x.c));
  const gilets = [...new Set([mienne.gilet?.id, ...equip.filter(x => x.sorte === "gilet" && !part.has(x.c)).sort((a, b) => b.note - a.note).map(x => x.c.id)].filter(Boolean))];
  for (const x of trop) if (x.sorte === "gilet") x.dit += sortir(x.c.id, gilets);
  for (const { c, sorte } of equip) if (!part.has(c) && sorte !== "arme") { const pl = S.E.plaques[c.id], g = pl && gilets.find(g => accepte(g, c.id)); c.mot = pl ? `Classe ${pl[0]}${g ? `, va dans ton ${objet(g).c}` : ", pour un prochain gilet"}` : rang(c.id) ? `Rang ${rang(c.id)}` : moyens(c.id).some(m => m.ok) ? "" : "Tes vendeurs ne l'ont pas encore"; }
  if (!trop.some(x => x.sorte === "arme")) return trop;
  // Une balle qu'aucune des armes gardées ne tire occupe une case pour rien, sauf une très perforante : l'arme se rachète, pas elle.
  const sortis = new Set(trop.map(x => x.c)), calibres = new Set(l.filter(c => c.k !== "vendre" && !sortis.has(c)).map(c => armeDe(c.id)?.cal).concat(armeDe(mienne.arme?.id)?.cal).filter(Boolean));
  return [...trop, ...joue.flatMap(c => { const b = S.D.balles.find(b => b.id === c.id); return b && b.pen < 40 && !calibres.has(b.cal) ? [{ c, cases: c.w * c.h, dit: "Aucune arme que tu gardes ne la tire" }] : []; })];
}
// « loin » reste gardé par défaut : à plus de dix niveaux, c'est ce qui part en premier si la place manque encore.
export const reponses = (l = trier()) => ({ vends: l.filter(c => c.k === "vendre"), garde: l.filter(c => c.k !== "vendre"), loin: l.filter(c => c.b?.quand === 2 && c.k === "tard") });
const jour = t => { const d = new Date(t), n = new Date(), j = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), k = Math.round((j(n) - j(d)) / 864e5); return `${k ? k === 1 ? "d'hier" : `du ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : "d'aujourd'hui"}, ${d.getHours()}\u00a0h\u00a0${String(d.getMinutes()).padStart(2, "0")}`; };
// La date de ta capture, et un rappel si tu as joué depuis.
export const depuis = () => { const t = coffre().t; return coffre().ex || !t ? "" : relecture() ? `<span class="perime">Relu à ${relecture()}</span>` : (S.etat.raids.at(-1)?.fin || 0) > t ? `<span class="perime">Mets ton coffre à jour</span>` : `<span>Capture ${jour(t)}</span>`; };
const retour = `<button class="l-lien retour" data-a="coffre-vue" data-v="">Fermer</button>`, COURT = 5;
const ouvert = r => S.gardeOuvert === undefined && (!S.coffreVue || S.coffreVue === "vends") ? cleV(chezQui(r.vends)[0]?.[0]) : S.gardeOuvert, cleV = v => v || "rien";
function volet(k, on, tete, titre, dit, droite, lignes, pied = "") {
  const tout = S.coffreTout === k, caches = lignes.length - COURT;
  return `<details class="garde" data-k="${k}" ${on ? "open" : ""}><summary data-a="garde-ouvert" data-v="${on ? "" : k}">${tete}<span><b>${titre}</b><small>${dit}</small></span><strong class="num">${droite}</strong></summary>${on ? `<ul>${(tout || caches < 2 ? lignes : lignes.slice(0, COURT)).join("")}</ul><footer>${pied}${!tout && caches > 1 ? `<button class="l-lien" data-a="coffre-tout" data-v="${k}">Voir les ${caches} autres</button>` : ""}</footer>` : ""}</details>`;
}
// Un ingrédient ne sert qu'une fois et un atelier ne fait qu'une recette à la fois : le plus gros gain se sert d'abord.
export const partager = (l, stock) => { const pris = new Map(), occupe = new Set(); return [...l].sort((a, b) => b.u * b.fois - a.u * a.fois).map(x => { const fois = x.st && occupe.has(x.st) ? 0 : Math.min(x.fois, ...x.il.map(([id, n]) => Math.floor((stock(id) - (pris.get(id) || 0)) / n))); if (fois > 0) { for (const [id, n] of x.il) pris.set(id, (pris.get(id) || 0) + n * fois); if (x.st) occupe.add(x.st); } return { ...x, fois, gain: x.u * fois }; }).filter(x => x.fois > 0); };
// Ce que ton coffre peut devenir : ce qui est prêt, puis les caisses qui valent ce que tu donnes.
export function coups(l) {
  const uns = k => [...Map.groupBy(l.filter(c => c.k === k), c => c.k === "craft" ? c.f.c.id : c.t.pour + c.t.v).values()];
  const pret = partager([...uns("craft").filter(g => S.etat.lance[g[0].f.s.id]?.c !== g[0].f.c.id).map(g => { const { f } = g[0], fois = Math.min(...f.lignes.filter(x => !x.outil).map(x => Math.floor(libre(x.id) / x.n))); return { id: f.c.f[0], g, f, fois, u: f.gain, st: f.s.id, il: f.lignes.filter(x => !x.outil).map(x => [x.id, x.n]) }; }),
    ...uns("troc").map(g => { const { t } = g[0], fois = Math.min(t.max || 1, ...t.contre.map(([x, n]) => Math.floor(libre(x) / n))); return { id: t.pour, g, t, fois, u: t.gain, il: t.contre.map(([x, n]) => [x, n]) }; })].filter(x => x.fois > 0), libre).sort((a, b) => b.gain - a.gain);
  // Le coffre lui-même a dix colonnes : ce qui dort déjà dans une caisse n'y gagne rien.
  const junk = libreJunk(l), seul = [...Map.groupBy(l, c => c.p || 0).values()].filter(estCoffre).flat().filter(c => !c.doute && c.k !== "vendre" && !objet(c.id).t.includes("common-container"));
  const rentre = n => place(seul.filter(c => S.K.range[c.id]?.includes(n)));
  const caisses = S.K.caisses.flatMap(([id, cap], n) => {
    const o = objet(id), places = placesGagnees(rentre(n), cap, o.l * o.h, id === JUNK ? junk.libre : 0), ok = moyens(id).filter(m => m.ok), prixDe = m => m.t === "achat" ? m.p : m.contre.reduce((s, [x, n]) => s + objet(x).p * n, 0);
    return [ok.filter(m => m.t === "troc").sort((a, b) => prixDe(a) - prixDe(b))[0], ok.find(m => m.t === "achat")].filter(Boolean).map(m => {
      const cout = prixDe(m), gain = o.p - cout, la = (m.contre || []).map(([x, n]) => ({ x, n, a: Math.min(n, l.filter(c => c.id === x && !c.doute && (["vendre", "troc", "joue"].includes(c.k) || c.t?.pour === id)).length) }));
      return { id, m, places, cout, gain, v: verdict({ places, gain }), plaques: !!m.contre?.some(x => x[2]), la, a: la.reduce((s, x) => s + x.a, 0), n: la.reduce((s, x) => s + x.n, 0) };
    });
  }).sort((a, b) => b.a / (b.n || 1) - a.a / (a.n || 1) || b.places - a.places || b.gain - a.gain);
  return { pret, caisses, junk: { ...junk, range: Math.min(junk.libre, rentre(S.K.caisses.findIndex(([id]) => id === JUNK))) }, gain: pret.reduce((s, x) => s + x.gain, 0) };
}
const manqueC = x => x.plaques ? `Compte tes plaques : ${contre(x.m)}` : `${x.a} sur ${x.n}, il manque ${x.la.filter(y => y.a < y.n).map(y => `${y.n - y.a} ${objet(y.x).c}`).join(", ")}`;
const onglets = (r, l) => `<div class="deux-tas l-onglets" role="group" aria-label="Le tri de ton coffre">${[["vends", "vends", "À vendre", r.vends.length], ["change", "change", "À transformer", (k => k.pret.length + k.caisses.filter(x => x.v === "bon").length)(coups(l))], ["garde", "garde", "À garder", r.garde.length]].map(([v, k, t, n]) => `<button data-a="coffre-vue" data-v="${v}" data-tas="${k}" aria-pressed="${S.coffreVue === v}"><b>${n}</b>${t}</button>`).join("")}</div>`;
// Ce que tu allais vendre peut nourrir le cercle : l'app dit ce que tu y laisses, jamais ce que tu gagnes, c'est un tirage.
function auCercle() {
  const o = offrande(); if (!o) return ""; const g = [...Map.groupBy(o.l, id => id)], but = S.etat.cercle.seuil >= 4e5 ? "tes quêtes et ta planque" : "un objet de valeur";
  return `<button class="l-rangee ligne-c" data-a="offrande-de-vente">${obj(g[0][0])}<span><b>Ou mets ${g.map(([id, x]) => `${x.length} ${e(objet(id).c)}`).join(", ")} au cercle</b><small>Assez pour viser ${but}, au lieu de ${arrondi(o.cout)} de vente</small></span>${ic("suivant")}</button>`;
}
const VUES = {
  vends: (r, l) => `${retour}${relecture() ? (s => `<h1>${somme(s) >= 1e4 ? `Vends déjà ${pl(s.length, "objet")}, touche ${arrondi(somme(s))}` : "Ton coffre a changé, relis-le"}</h1><p class="c-sous">${relecture()} relu. Montre ${morceau()} du coffre en jeu et reprends une photo.</p>`)(r.vends.filter(frais)) : `<h1>${r.vends.length ? `Vends ${pl(r.vends.length, "objet")}, touche ${arrondi(somme(r.vends))}` : "Rien à vendre, ton coffre est propre"}</h1>${r.vends.length ? `<p class="c-sous">${pl(place(r.vends), "case libérée", "cases libérées")}. Regarde le plan, c'est allumé.</p>` : ""}`}${onglets(r, l)}
    ${ligne(chezQui(r.vends).map(([v, g]) => { const k = cleV(v), on = ouvert(r) === k; return arret(`vendeur ${on ? "faire" : ""}`, v ? tete(v) : ic("condition"), "", "", { plus: volet(k, on, "", v ? e(vendeur(v)) : "À jeter", `${pl(g.length, "objet")}, ${pl(place(g), "case")}`, v ? arrondi(somme(g)) : "", parPrix(g).sort((a, b) => vieux(a) - vieux(b)).map(y => ligneC(y, l, vieux(y) ? `<i class="pastille"></i>Pas encore relu, peut-être déjà vendu` : raisonVente(y, l), v ? arrondi(somme(y)) : "")), `<button class="l-btn" data-a="coffre-vendu" data-v="${v}|vends">${v ? "C'est vendu" : "C'est fait"}</button>`) }); }), "tournee")}
    ${auCercle()}${r.loin.length ? `<button class="l-rangee l-nue encore" data-a="coffre-vue" data-v="loin"><span><b>Encore trop plein ?</b><small>${pl(r.loin.length, "objet")} pour dans plus de 10 niveaux</small></span><strong class="num">${pl(place(r.loin), "case")}</strong></button>` : ""}`,
  garde: (r, l) => `${retour}<h1>Garde ${pl(r.garde.length, "objet")}</h1><p class="c-sous">Ouvre une ligne : chaque objet dit pour quoi.</p>${onglets(r, l)}
    ${Object.keys(FAMILLES).map(k => [k, r.garde.filter(c => famille(c) === k)]).filter(x => x[1].length).map(([k, x]) => { const tard = x.filter(c => c.k === "tard").length, la = x.length - tard; return volet(k, S.gardeOuvert === k, "", FAMILLES[k], { joue: "Armes, munitions, soins, caisses", craft: "Tu gagnes à les transformer", doute: "Touche pour me dire lequel c'est" }[k] || [la && `${la} pour maintenant`, tard && `${tard} pour plus tard`].filter(Boolean).join(", "), x.length, parPrix(x).sort((a, b) => (a[0].k === "tard") - (b[0].k === "tard")).map(g => ligneC(g, l, e(GARDE[g[0].k](g[0])), objet(g[0].id).p ? arrondi(somme(g)) : ""))); }).join("")}`,
  change: (r, l) => {
    const k = coups(l), une = (x, dit, droite) => `<li><button class="l-rangee ligne-c" data-a="avoir" data-v="${x.id}|1">${obj(x.id)}<span><b>${e(objet(x.id)[x.v ? "n" : "c"])}</b><small>${e(dit)}</small></span><strong class="num">${droite}</strong></button></li>`, tas = (t, dit, li) => li.length ? `<section class="change"><h2 class="l-titre">${t}</h2><p class="l-doux">${dit}</p><ul>${li.join("")}</ul></section>` : "";
    const bon = k.caisses.filter(x => x.v === "bon"), revente = k.caisses.filter(x => x.v === "revente").sort((a, b) => b.gain - a.gain), nomme = (x, l) => { const o = objet(x.id); return l.some(y => y !== x && objet(y.id).c === o.c) ? `${o.c} ${o.n.match(/\((.+)\)/)?.[1] || ""}`.trim() : o.c; }, non = k.caisses.filter(x => x.v === "non" && x.m.t === "achat");
    return `${retour}<h1>${k.gain ? `Transforme, gagne ${arrondi(k.gain)}` : "Rien de prêt à transformer"}</h1><p class="c-sous">${k.gain ? "Avec ce que tu as de libre." : "Les bonnes caisses sont plus bas."} Rien n'est pris à tes quêtes ni à ta planque.</p>${onglets(r, l)}
    ${tas("Prêt maintenant", "Tu as tout. Le gain compte la revente de ce que tu reçois.", [...k.junk.range > 5 ? [`<li><div class="l-rangee ligne-c">${obj(JUNK)}<span><b>Range tes ${k.junk.n > 1 ? k.junk.n + " Junk box" : "affaires dans ta Junk box"}</b><small>Il y reste de la place pour tes objets d'échange</small></span><strong class="num">${pl(k.junk.range, "case")}</strong></div></li>`] : [], ...k.pret.map(x => x.f
      ? `<li><button class="l-rangee ligne-c" data-a="voir-craft" data-v="${x.f.s.id}|${x.f.c.id}">${obj(x.id)}<span><b>Fabrique ${e(objet(x.id).c)}${x.fois > 1 ? `, ${x.fois} fois` : ""}</b><small>${e(`${x.f.s.n}, ${temps(x.f.c.t)}. ${x.f.lignes.map(y => `${+y.n.toFixed(2)} ${nomme(y, x.f.lignes)}`).join(" + ")}`)}</small></span><strong class="num gain">+ ${arrondi(x.gain)}</strong></button></li>`
      : une(x, `Échange chez ${vendeur(x.t.v)} contre ${contre(x.t)}`, x.gain > 0 ? `+ ${arrondi(x.gain)}` : "Pour ta tenue"))])}
    ${tas("Ces caisses valent le coup", "Elles libèrent de la place et valent plus que ce que tu donnes.", bon.map(x => une(x, x.m.t === "achat" ? `${vendeur(x.m.v)}, ${roubles(x.cout)}` : manqueC(x), pl(x.places, "case"))))}
    ${tas("Seulement pour revendre", "Peu de place gagnée, mais un vendeur les reprend bien plus cher.", revente.map(x => une(x, x.m.t === "achat" ? `${vendeur(x.m.v)}, ${roubles(x.cout)}` : manqueC(x), `+ ${arrondi(x.gain)}`)))}
    ${tas("N'achète pas en roubles", "Trop cher pour la place gagnée : vendre ton surplus en libère autant.", non.map(x => une(x, x.places ? `${pl(x.places, "case gagnée", "cases gagnées")} seulement, chez ${vendeur(x.m.v)}` : "Ne libère rien dans ton coffre", arrondi(x.cout))))}`;
  },
  loin: (r, l) => `${retour}<h1>Libère encore ${pl(place(r.loin), "case")}</h1><p class="c-sous">Ils ne serviront que dans plus de 10 niveaux. Ne les vends que si la place manque toujours.</p><section class="vers"><header><h2>${pl(r.loin.length, "objet")}, ${arrondi(somme(r.loin))}</h2><button class="l-btn" data-a="coffre-vendu" data-v="|loin">C'est vendu</button></header><ul>${groupes(r.loin).sort((a, b) => place(b) - place(a)).map(g => ligneC(g, l, `Pour ${e(g[0].dit)}, chez ${e(vendeur(objet(g[0].id).v))}`, pl(place(g), "case"))).join("")}</ul></section>`,
};
const l0 = r => [...r.vends, ...r.garde];
// Ce qui s'allume sur le plan : tout ce qui part, ou tout ce que tu gardes. La ligne ouverte ressort.
function allumes(r) {
  if (S.coffreVue === "loin") return new Map(r.loin.map(c => [c, "dit"]));
  if (S.coffreVue === "change") return new Map(l0(r).filter(c => c.t || c.k === "craft").map(c => [c, "dit"]));
  const garde = S.coffreVue === "garde", k = ouvert(r), l = garde ? r.garde : r.vends, dans = c => (garde ? famille(c) : cleV(objet(c.id).p ? objet(c.id).v : "")) === k;
  return new Map(l.map(c => [c, (k ? dans(c) : !garde) ? "dit" : "dit pale"]));
}

// ---------- Le plan : tes captures, posées comme en jeu ----------
// La plus grande case qui fait tenir toutes les pages, rangées en étages.
export function etaler(pages, L, H, ecart = 2.4, titre = 3) {
  for (let z = 3.4; z >= 1.5; z -= .05) {
    const rangs = []; let r = null;
    for (const p of pages) { const w = Math.max(p.w * z, 7); if (!r || r.l + w > L) rangs.push(r = { l: 0, h: 0, pages: [] }); r.l += w + ecart; r.h = Math.max(r.h, p.h * z); r.pages.push(p); }
    if (rangs.reduce((s, r) => s + r.h + titre + 1.2, 0) <= H || z < 1.55) return { z, rangs };
  }
}
// Les boîtes vues fermées dans ton coffre, mais jamais ouvertes devant l'app : ce qu'il y a dedans n'est pas compté.
const aOuvrir = () => { const l = absentes(), n = l.reduce((s, x) => s + x.n, 0); return n ? `<div class="a-ouvrir"><p><b>Il me manque ${pl(n, "caisse")}</b><span>Ouvre-${n > 1 ? "les" : "la"} en jeu et prends une photo</span></p><ul>${l.flatMap(x => nomAbsente(x).map(nom => `<li>${obj(x.id)}<b>${e(nom)}</b></li>`)).join("")}</ul></div>` : ""; };
function plan(l, dits) {
  const pages = [...Map.groupBy(l, c => c.p || 0)].map(([p, x]) => { const w = Math.max(...x.map(c => c.col + c.w)), part = f => x.filter(c => f.includes(objet(c.id).f)).length / x.length; return couper(x).map(m => ({ p, ...m, w, sorte: !coffre().titres?.[p] && estCoffre(x) ? "Coffre" : part(["cles"]) > .6 ? "Clés" : part(["armes", "pieces"]) > .6 ? "Armes" : "Caisse" })); }).flat();
  // Ton nom d'abord. Sinon un numéro, dans l'ordre où tu les as montrées : il ne bouge pas quand tu relis.
  const n = {}, noms = coffre().noms || {}; for (const p of [...pages].sort((a, b) => a.p - b.p || a.haut - b.haut)) { const k = n[p.sorte] = (n[p.sorte] || 0) + 1; p.cle = p.sorte === "Coffre" ? `c${k}` : String(p.p); const T = coffre().titres || {}, base = q => q.sorte === "Coffre" ? "Coffre" : T[q.p] || q.sorte, f = pages.filter(q => base(q) === base(p)).sort((a, b) => a.p - b.p || a.haut - b.haut), i = f.indexOf(p); p.nom = noms[p.cle] || (f.length < 2 ? base(p) : p.sorte === "Coffre" && f.length < 4 ? `Coffre, ${["haut", ...f.length > 2 ? ["milieu"] : [], "bas"][i]}` : `${base(p)} ${i + 1}`); p.relu = p.l.every(frais); }
  const manque = aOuvrir(), r = parseFloat(getComputedStyle(document.documentElement).fontSize), large = innerWidth / r > 100, { z, rangs } = etaler(pages.sort((a, b) => (b.sorte === "Coffre") - (a.sorte === "Coffre") || (a.sorte === "Coffre" ? a.p - b.p || a.haut - b.haut : b.w * b.h - a.w * a.h || a.nom.localeCompare(b.nom, "fr", { numeric: true }))), large ? innerWidth / r - Math.min(57, innerWidth / r * .46) - 9 : innerWidth / r - 6, innerHeight / r - 26 - (manque ? 8 : 0)), vu = l[S.caseCoffre];
  const case1 = (c, haut) => { const o = objet(c.id), t = c.w === o.h && c.h === o.l && o.l !== o.h, i = dans(l, c); return `<button tabindex="-1" data-a="case-coffre" data-v="${i}" class="${c === vu ? "la" : dits.get(c) || ""}" style="left:${c.col * z}rem;top:${(c.rang - haut) * z}rem;width:${c.w * z}rem;height:${c.h * z}rem" title="${c.doute ? "À confirmer" : e(o.n)}">${t ? `<span style="width:${c.h * z}rem;height:${c.w * z}rem">${obj(c.id)}</span>` : obj(c.id)}</button>`; };
  return `<header><h2>Ton coffre</h2>${depuis()}<span class="relu-legende"><i class="pastille ok"></i>Relu<i class="pastille"></i>À relire</span><button class="l-btn l-second" data-a="mettre-a-jour" ${S.lecture?.cours ? "disabled" : ""}>${S.lecture?.cours ? "Je lis ta photo" : "Mettre à jour"}</button><button class="l-lien" data-a="choisir-image">Choisir une image</button><button class="l-lien" data-a="coffre-vide">Tout effacer</button></header>${manque}
    ${rangs.map(r => `<div class="etage-c">${r.pages.map(p => `<figure><figcaption>${S.renomme === p.cle ? `<input data-nom="${p.cle}" value="${e(p.nom)}" maxlength="24" aria-label="Le nom de cette caisse">${p.sorte === "Coffre" ? "" : `<button data-a="retirer-caisse" data-v="${p.p}">Retirer</button>`}` : `<button data-a="nommer" data-v="${p.cle}" title="${p.relu ? "Relu" : "À relire"}. Touche pour changer le nom"><i class="pastille ${p.relu ? "ok" : ""}"></i>${e(p.nom)}</button>`}</figcaption><div class="grille-c" style="width:${p.w * z}rem;height:${p.h * z}rem;--z:${z}rem">${p.l.map(c => case1(c, p.haut)).join("")}</div></figure>`).join("")}</div>`).join("")}`;
}
function fiche(c, l) {
  if (c.doute) return `<button class="l-lien retour" data-a="case-coffre" data-v="">Fermer</button><h1>C'est lequel ?</h1>${vueDoute(c.doute) ? `<img class="ta-capture" src="${vueDoute(c.doute)}" alt="Ta capture">` : ""}<ul class="lequel">${c.doute.split(",").map(id => `<li><button class="l-rangee l-nue" data-a="doute-case" data-v="${c.doute}|${id}">${obj(id)}<b>${e(objet(id).n)}</b></button></li>`).join("")}</ul><button class="l-lien" data-a="doute-case" data-v="${c.doute}|">Aucun des trois</button>`;
  const memes = l.filter(x => x.id === c.id && !x.doute), o = objet(c.id), g = groupes(memes), fir = memes.filter(x => x.fir).length;
  const phrase = x => x.quete ? "la coche jaune du jeu le réserve à une quête en cours" : { quete: `pour ${x.dit}`, planque: `pour ${x.dit}`, tard: `pour ${x.dit}${x.b?.quand === 2 ? ", bien plus tard" : ""}`, troc: `contre ${x.dit}, chez ${vendeur(x.t?.v)}`, craft: `en ${x.dit}`, joue: "pour tes raids", cercle: "pour le cercle des cultistes", vendre: x.dit ? `à ${x.dit}` : "" }[x.k];
  const verbe = x => ({ troc: "Troque", craft: "Transforme", vendre: x.dit ? "Vends" : "Jette" })[x.k] || "Garde", loin = g.some(x => x[0].k === "vendre") && besoins(c.id, true).tous.find(b => !compte(c.id, b));
  return `<button class="l-lien retour" data-a="case-coffre" data-v="">Fermer</button><div class="tete-objet">${obj(c.id)}<div><h1>${e(o.n)}</h1><p class="l-doux">${memes.length > 1 ? `Tu en as ${memes.length}, dont ${fir} trouvé${fir > 1 ? "s" : ""} en raid` : `Tu en as un, ${fir ? "" : "pas "}trouvé en raid`}</p></div></div>
    <ul class="reponses">${g.map(x => `<li class="k-${x[0].k}"><b>${verbe(x[0])}${memes.length > 1 ? " " + x.length : "-le"}</b> ${e(phrase(x[0]))}${x[0].k === "vendre" ? `${somme(x) ? `<strong>${roubles(somme(x))}</strong>` : ""}<small>${raisonVente(x, l)}</small>` : ""}</li>`).join("")}</ul>
    ${S.etat.gardes?.[c.id] ? `<button class="l-btn l-second" data-a="garder-objet" data-v="${c.id}">Ne plus le garder</button>` : g.some(x => x[0].k === "vendre") ? `<button class="l-btn l-second" data-a="garder-objet" data-v="${c.id}">Je le garde quand même</button>` : ""}
    ${loin ? `<p class="l-doux">${e(titre(loin))} en demandera, mais tu pourras le racheter chez ${e(vendeur(o.achats.find(a => !ferme(a)).v))}.</p>` : ""}
    ${c.rate ? `<p class="alerte">${ic("condition")}Celui-ci n'est pas trouvé en raid : il ne compte pas pour ${e(c.rate)}.</p>` : ""}${usages(c.id) || HISTOIRE[c.id] && " " || `<p class="l-doux">Aucune quête, aucune station, aucun troc et aucune fabrication ne le demande.</p>`}`;
}
const EXEMPLE = [["5751a25924597722c463c472", 0, 0], ["5c12620d86f7743f8b198b72", 1, 0], ["59faf7ca86f7740dbe19f6c2", 3, 0], ["5734758f24597738025ee253", 0, 1], ["59faff1d86f7746c51718c9c", 2, 1], ["5c94bbff86f7747ee735c08f", 4, 1], ["5d1b376e86f774252519444e", 5, 0]];
// Pas encore de coffre : un seul geste, et à quoi ressemble la bonne capture.
export const vide = quoi => { const L = S.lecture || {}; return `<section class="coffre-vide"><div><h1>Montre-moi ton coffre</h1><p>${quoi}</p>${ligne(["En jeu, ouvre ton coffre ou une caisse", `Appuie sur ${combo()}`, "Reviens ici et touche « Mettre à jour »"].map((t, i) => arret(i ? "attente" : "faire", i + 1, t)))}<div class="l-actes"><button class="l-btn" data-a="mettre-a-jour" ${L.cours ? "disabled" : ""}>${L.cours ? "Je lis ta photo" : "Mettre à jour"}</button><button class="l-lien" data-a="choisir-image">Choisir une image</button></div></div><figure class="modele-c" aria-label="Exemple : la grille du coffre, entourée"><div>${EXEMPLE.map(([id, x, y]) => `<i style="left:${x * 9}rem;top:${y * 9}rem">${S.C.objets[id] ? obj(id) : ""}</i>`).join("")}</div><figcaption>Toute la grille doit se voir, comme ça</figcaption></figure></section>`; };
// L'ouverture : quoi vendre, chez qui, combien. Le tri complet et le plan des caisses sont derrière « Voir le détail ».
function affiche(r, l) {
  const chez = chezQui(r.vends), la = chez.find(([v]) => cleV(v) === ouvert(r)) || chez[0], relu = relecture(), plus = `<button class="l-lien" data-a="coffre-vue" data-v="vends">Voir le détail</button>`, vendu = la && `<button class="${relu ? "l-lien" : "l-btn"}" data-a="coffre-vendu" data-v="${la[0]}|vends">${la[0] ? "C'est vendu" : "C'est fait"}</button>`, relire = `<button class="${la && !relu ? "l-lien" : "l-btn"}" data-a="mettre-a-jour" ${S.lecture?.cours ? "disabled" : ""}>${S.lecture?.cours ? "Je lis ta photo" : "Mettre à jour"}</button>`;
  if (!la) return lieu({ c: "r-coffre", etal: " ", titre: "Rien à vendre, ton coffre est propre", dit: (depuis() ? `<p>${depuis()}</p>` : "") + aOuvrir(), actes: relire + plus, detail: "" });
  const [v, g] = la, tas = parPrix(g).sort((a, b) => vieux(a) - vieux(b)), haut = somme(tas[0]) || 1;
  return lieu({ c: "r-coffre", titre: relu ? "Ton coffre a changé, relis-le" : `Vends ${pl(r.vends.length, "objet")}, touche ${arrondi(somme(r.vends))}`, detail: "",
    dit: relu ? `<p>${relu} relu. Montre ${morceau()} du coffre en jeu et reprends une photo.</p>${v ? `<p class="l-apres">En attendant, chez ${e(vendeur(v))} : ${arrondi(somme(g))}.</p>` : ""}` : `<p>${v ? `${la === chez[0] ? "Commence par" : "Chez"} ${e(vendeur(v))}, ${arrondi(somme(g))}` : `${pl(g.length, "objet")} à jeter`}.</p>${aOuvrir()}`,
    actes: relu ? `${relire}${vendu}${plus}` : `${vendu}${plus}${relire}`,
    etal: `<ul class="a-vendre">${tas.map(x => `<li><button data-a="case-coffre" data-v="${dans(l, x[0])}" style="--v:${Math.max(.45, Math.sqrt(somme(x) / haut)).toFixed(2)}">${obj(x[0].id)}<b>${v ? arrondi(somme(x)) : "À jeter"}</b><small>${e(objet(x[0].id).c)}${x.length > 1 ? ` ×${x.length}` : ""}</small></button></li>`).join("")}</ul>`,
    pied: chez.map(([w, x]) => `<button class="vend" data-a="garde-ouvert" data-v="${cleV(w)}" aria-pressed="${w === v}">${w ? tete(w) : ic("condition")}<span><b>${w ? e(vendeur(w)) : "À jeter"}</b><small>${w ? arrondi(somme(x)) : pl(x.length, "objet")}</small></span></button>`).join("") });
}
export function ecran(p, neuf) {
  const c = coffre(), l = c.ex ? [] : trier(); p.classList.toggle("sans-coffre", !l.length); if (neuf) { S.caseCoffre = null; S.coffreVue = ""; S.gardeOuvert = S.coffreTout = undefined; }
  if (!l.length) return void (p.innerHTML = vide("Je te dis quoi vendre, quoi garder, et pourquoi."));
  const r = reponses(l), vu = l[S.caseCoffre], v = VUES[S.coffreVue] ? S.coffreVue : ""; if (!vu && !v) return void (p.innerHTML = affiche(r, l));
  const dits = vu ? new Map(l.filter(x => x.id === vu.id && !x.doute).map(c => [c, "dit"])) : allumes(r);
  p.innerHTML = `<div class="l-deux"><section class="l-fil c-dit" data-defile="coffre-${vu ? "un" : v || "haut"}">${vu ? fiche(vu, l) : VUES[v](r, l)}</section><section class="l-fond c-plan ${!vu && v === "garde" ? "vert" : ""}" data-defile="plan" aria-label="Le plan de ton coffre">${plan(l, dits)}</section></div>`;
}
export const vues = { "butin/coffre": ecran };
// Le nom d'une caisse se change sur place : Entrée ou un clic ailleurs le garde, Échap l'oublie, vide rend le numéro.
document.addEventListener("keydown", ev => { const n = ev.target; if (!n.matches?.("[data-nom]")) return; if (ev.key === "Escape") n.value = n.defaultValue; if (ev.key === "Enter" || ev.key === "Escape") renommer(n); }, true);
document.addEventListener("focusout", ev => { if (ev.target.matches?.("[data-nom]") && ev.relatedTarget?.dataset.a !== "retirer-caisse") renommer(ev.target); });
function renommer(n) { if (S.renomme !== n.dataset.nom) return; S.renomme = null; const v = n.value.trim(), l = coffre().noms ||= {}; if (v !== n.defaultValue) { if (v) l[n.dataset.nom] = v; else delete l[n.dataset.nom]; maj(); } setTimeout(rendre); }
export const actions = {
  "retirer-caisse": v => { const avant = structuredClone(S.etat.coffre); S.renomme = null; retirer(coffre().cases.filter(c => String(c.p || 0) === v)); delete coffre().noms?.[v]; S.caseCoffre = null; maj(); rendre(); dire("Caisse retirée", () => { S.etat.coffre = avant; maj(); rendre(); }); },
  nommer: v => { S.renomme = v; rendre(); document.querySelector("[data-nom]")?.select(); },
  "case-coffre": v => { S.caseCoffre = v === "" || S.caseCoffre === +v ? null : +v; rendre(); },
  "coffre-vue": v => { S.coffreVue = v; S.caseCoffre = null; S.gardeOuvert = S.coffreTout = undefined; rendre(); },
  "garder-objet": id => { const g = S.etat.gardes ||= {}; if (g[id]) delete g[id]; else g[id] = true; maj(); rendre(); },
  "coffre-tout": v => { S.coffreTout = v; rendre(); },
  "garde-ouvert": (v, b, ev) => { ev?.preventDefault(); S.gardeOuvert = v || null; S.coffreTout = undefined; rendre(); },
  construit: v => { // les objets partent du coffre, l'argent aussi, la station monte
    const avant = structuredClone(S.etat), l = trier(), x = tri.planque.find(x => x.s.id === v); if (!x || x.manque) return;
    retirer(l.filter(c => c.k === "planque" && c.b?.s?.id === v)); for (const o of x.o) if (ARGENT[o.id] && S.etat.argent?.[ARGENT[o.id]] >= o.n) S.etat.argent[ARGENT[o.id]] -= o.n; S.etat.planque[v] = x.l.n; S.caseCoffre = null; maj(); rendre();
    dire(`${x.s.n} passe au niveau ${x.l.n}`, () => { S.etat.coffre = avant.coffre; S.etat.argent = avant.argent; S.etat.planque = avant.planque; maj(); rendre(); });
  },
  "coffre-vendu": k => {
    const [v, quoi] = k.split("|"), avant = structuredClone(S.etat.coffre), r = reponses(), partis = quoi === "loin" ? r.loin : r.vends.filter(x => (objet(x.id).p ? objet(x.id).v : "") === v);
    retirer(partis); S.caseCoffre = null; S.coffreVue = ""; S.gardeOuvert = S.coffreTout = undefined; maj(); rendre(); dire(`${pl(partis.length, "objet retiré", "objets retirés")} du coffre`, () => { S.etat.coffre = avant; maj(); rendre(); });
  },
};
// La prochaine amélioration de la planque : celle à qui il manque le moins.
export const chantier = () => { trier(); return [...tri.planque].sort((a, b) => a.manque - b.manque)[0]; };
// Ce qu'une fabrication emporte part du coffre, sans toucher à ce qui est promis.
export const consommer = l => { if (lu()) for (const { id, n } of l) retirer(trier().filter(c => c.id === id && !PROMIS.has(c.k)).slice(0, Math.floor(n))); };
export const estArgent = id => !!ARGENT[id];
