// Le cercle des cultistes : une calculatrice. Tu poses tes objets, elle compte, et elle complète au moins cher. Règles relevées sur le wiki officiel le 27/12/2026.
import { e, pl, ic, li } from "../outils.js"; import { S, $, nb, norme, obj, objet, tete, vendeur, maj, rendre, besoins } from "./demo.js"; import { dispo, seg, aTroquer } from "./pages.js"; import { planSacrifice } from "../tiers/cercle/optimize.js"; import { arret, bascule, brin, ligne } from "./ligne.js"; import { bandeau, doutes, coffre, combien, retirer, replacer } from "./coffre.js"; import { GARDE, lu, tousPromis, trier } from "./tri.js"; import { aller } from "./demo.js";
const PLACES = 5, dans = () => S.etat.cercle.mets ||= [];
const BUTS = [["400000", "Quêtes et planque"], ["350001", "Objet de valeur"]], reste = t => { const m = Math.max(0, Math.round((t - Date.now()) / 6e4)); return m ? m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min` : "Prêt"; };
export const duree = t => t.includes(":") ? `${+t.split(":")[0]} h ${t.split(":")[1]}` : +parseInt(t) >= 60 ? `${Math.floor(parseInt(t) / 60)} h ${String(parseInt(t) % 60).padStart(2, "0")}` : `${parseInt(t)} min`;
const accepte = id => objet(id).b > 0 && !(objet(id).x & 2), perte = id => objet(id).p || Math.round(objet(id).b * .44); // ce que tu perds : ce qu'un vendeur t'en aurait donné
const incertain = id => objet(id).x & 4 && S.M.porter[id]?.[0] !== "audio"; // l'usure et les pièces changent la valeur ; un casque audio n'a ni l'une ni les autres
const garder = id => { const b = besoins(id); return b.n + b.plusTard > 0 || aTroquer(id).length > 0; }, enCoffre = () => coffre().ex ? {} : coffre().l;
// Ce que tes vendeurs vendent aujourd'hui, du plus rentable au moins rentable pour le cercle.
export const boutique = () => S.boutique?.an === S.an ? S.boutique.l : (S.boutique = { an: S.an, l: Object.keys(S.C.objets).map(id => ({ id, o: objet(id) })).filter(({ id, o }) => o.b >= 25e3 && !(o.x & 6) && o.achats.length && !garder(id)).map(({ id, o }) => { const a = dispo(o.achats); return a && { id, a, n: Math.min(PLACES, a.max || 1), base: o.b, cout: a.p }; }).filter(Boolean).sort((a, b) => b.base / b.cout - a.base / a.cout).slice(0, 18) }).l;
export function compte(k = S.etat.cercle) { const l = dans(), plus = k.amulette ? 1.15 : 1, a = Math.round(l.reduce((s, id) => s + objet(id).b, 0) * plus); return { a, il: Math.max(0, k.seuil - a), libres: PLACES - l.length }; }
// « À garder » : le tri le réserve déjà ailleurs. Un exemplaire en trop peut partir.
const attendu = id => lu() && combien(id) ? tousPromis(id) : garder(id);
// Ce que ton coffre peut offrir : ce que le tri allait vendre. Sans relevé case par case, tout ce que rien n'attend.
const mien = () => (lu() ? [...Map.groupBy(trier().filter(c => c.k === "vendre"), c => c.id)].map(([id, x]) => [id, x.length]) : Object.entries(enCoffre()).filter(([id]) => !garder(id)).map(([id, n]) => [id, n - dans().filter(x => x === id).length]))
  .filter(([id, n]) => n > 0 && accepte(id) && !incertain(id) && objet(id).f !== "cles").map(([id, n]) => ({ key: "+" + id, count: n, baseValue: objet(id).b, cost: perte(id) }));
const noms = l => [...Map.groupBy(l, id => id)].map(([id, x]) => `${x.length > 1 ? x.length + " " : ""}${e(objet(id).c)}`).join(", ");
const suite = plan => plan.picks.flatMap(p => Array(p.count).fill(p.key.slice(1)));
// Une offrande entière avec ce qui partait à la vente, pour la proposer dans « Mon coffre ».
export function offrande() { const k = S.etat.cercle; if (k.fin || dans().length || !lu()) return null; const plan = planSacrifice(mien(), Math.ceil(k.seuil / (k.amulette ? 1.15 : 1)), PLACES); return plan && { l: suite(plan), cout: plan.totalCost }; }
// Les places qui restent, au plus juste : ton coffre d'abord s'il est connu, tes vendeurs ensuite.
export function completer() {
  const k = S.etat.cercle, c = compte(), mis = id => dans().filter(x => x === id).length, il = Math.ceil(c.il / (k.amulette ? 1.15 : 1)); if (!il || !c.libres) return null;
  const m = mien(), plan = planSacrifice(m, il, c.libres) || planSacrifice([...m, ...boutique().filter(x => x.n > mis(x.id)).map(x => ({ key: "$" + x.id, count: x.n - mis(x.id), baseValue: x.base, cost: x.cout }))], il, c.libres);
  const de = s => plan.picks.filter(p => p.key[0] === s);
  return plan && { l: suite(plan), mien: suite({ picks: de("+") }), achat: suite({ picks: de("$") }), prix: de("$").reduce((s, p) => s + p.count * boutique().find(x => x.id === p.key.slice(1)).cout, 0) };
}
const vaut = id => `${incertain(id) ? "≈ " : ""}${nb(objet(id).b)}`;
const tuile = (id, dit = "", n = 0, garde = false) => `<li ${garde ? 'class="reserve"' : ""}><button data-a="mettre" data-v="${id}" title="Mettre ${e(objet(id).n)}" ${dans().length >= PLACES ? "disabled" : ""}>${obj(id)}<b>${e(objet(id).c)}</b><strong>${vaut(id)}</strong><span>${dit}</span>${n > 1 ? `<u>×${n}</u>` : ""}${!garde && attendu(id) ? `<em title="Tes quêtes ou ta planque en ont besoin">À garder</em>` : ""}</button></li>`;
const revente = id => objet(id).p ? `vendu ${nb(objet(id).p)}` : "";
function trouves(t) { // tout ce que le cercle accepte, par nom anglais ou français
  const m = norme(t).trim(); if (m.length < 2) return null; const note = s => { const n = norme(s); return n.startsWith(m) ? 3 : n.includes(" " + m) ? 2 : n.includes(m) ? 1 : 0; };
  return Object.entries(S.C.objets).filter(([, o]) => !(o[11] & 1)).map(([id, o]) => [id, Math.max(note(o[2]), note(o[3]), note(o[0]), note(o[1]))]).filter(([id, k]) => k && accepte(id)).sort((a, b) => b[1] - a[1] || objet(b[0]).b - objet(a[0]).b).slice(0, 18).map(x => x[0]);
}
const RARES = r => { const v = l => l.reduce((s, [id, n]) => s + objet(id).p * n, 0), de = v(r.de), vers = v(r.vers), i = r.de.map(([id, n]) => Math.min(1, combien(id) / n)); return { r, de, vers, tout: i.every(x => x >= 1), part: i.reduce((s, x) => s + x, 0) / i.length }; };
function recettes() {
  const l = S.X.recettes.map(RARES).sort((a, b) => b.tout - a.tout || b.part - a.part || (b.vers - b.de) - (a.vers - a.de)), t = l.filter(x => x.tout).length, mini = l => l.slice(0, 5).map(([id, n]) => [`<button data-a="voir-objet" data-v="${id}" title="${e(objet(id).n)}">${obj(id)}</button>`, combien(id) < n, n > 1 ? n : ""]);
  return `<p class="l-doux">${t ? `Tu as de quoi en faire ${t}. ` : ""}Celles-ci donnent toujours la même chose, la plupart une seule fois par compte.</p><ul class="speciales">${l.map(({ r, de, vers, tout }) => `<li class="${tout ? "prete" : ""}">${brin(mini(r.de), mini(r.vers).map(([i, , n]) => i + (n ? `<b>${n}</b>` : "")).join(""))}<p><b class="${vers && vers < de ? "rouge" : ""}">${tout ? "Tu as tout" : ""}${tout && vers && de ? ", " : ""}${vers && de ? (vers >= de ? "+ " : "− ") + nb(Math.abs(vers - de)) : tout ? "" : "Objet unique"}</b><span>${duree(r.t)}${r.rejoue ? ", autant que tu veux" : ""}</span></p></li>`).join("")}</ul>`;
}
// Ton coffre, comme le tri le voit : ce qui part à la vente d'abord, et ce que tu gardes seulement si tu le demandes, en gris.
function monCoffre() {
  const l = trier().filter(c => !c.doute && c.k !== "cercle" && accepte(c.id)), vends = l.filter(c => c.k === "vendre"), garde = l.filter(c => c.k !== "vendre"), tas = (l, dit, gris) => [...Map.groupBy(l, c => c.id)].sort((a, b) => objet(b[0]).b - objet(a[0]).b).map(([id, g]) => tuile(id, dit(g[0]), g.length, gris)).join("");
  return `<p class="l-doux">${vends.length ? `Seulement ce que tu allais vendre.${vends.some(c => incertain(c.id)) ? " ≈ : la valeur dépend de l'usure et des pièces." : ""}` : "Rien à sacrifier : tout ce que tu as te sert."}</p>${garde.length ? `<p>${bascule(S.gardesCercle, "Montrer aussi ce que je garde", `data-a="gardes-cercle"`)}</p>` : ""}<ul class="a-mettre">${tas(vends, c => revente(c.id))}${S.gardesCercle ? tas(garde, c => e(GARDE[c.k](c)), true) : ""}</ul>`;
}
const vueC = () => S.vueCercle || (lu() ? "coffre" : "achat");
function choix() { // la réserve à droite : ce que tu cherches, sinon tes vendeurs, ton coffre ou les recettes
  const l = trouves(S.chercheCercle || ""), vue = vueC(); if (l) return l.length ? `<ul class="a-mettre">${l.map(id => tuile(id, revente(id))).join("")}</ul>` : `<p class="l-dit">Aucun objet accepté ne porte ce nom.</p>`;
  if (vue === "recettes") return recettes(); if (vue === "achat") return `<p class="l-doux">Chez tes vendeurs, du plus rentable au moins rentable. En grand, ce que l'objet compte. Dessous, son prix.</p><ul class="a-mettre">${boutique().map(x => tuile(x.id, `${tete(x.a.v)}${nb(x.a.p)} ₽`)).join("")}</ul>`;
  if (lu()) return `${bandeau(true)}${doutes()}${monCoffre()}`;
  const c = Object.entries(enCoffre()).filter(([id]) => accepte(id)).sort((a, b) => objet(b[0]).b - objet(a[0]).b); return `${bandeau(true)}${doutes()}${c.length ? `<ul class="a-mettre">${c.map(([id, n]) => tuile(id, revente(id), n - dans().filter(x => x === id).length)).join("")}</ul>` : ""}`;
}
export function cercle(p, neuf) {
  const k = S.etat.cercle; if (neuf) S.chercheCercle = ""; const c = compte(k), l = dans(), plan = completer(), pret = !c.il, x = S.chercheCercle || "", max = 48e4;
  if (k.fin) return void (p.innerHTML = `<section class="calc-cercle l-pleine"><div class="brule"><h1>${Date.now() < k.fin ? `Ton offrande brûle encore ${reste(k.fin)}` : "Ton cadeau est prêt"}</h1>${ligne(k.dedans.map(x => arret("fait", obj(x.id), e(objet(x.id).c))), "l-billes mises")}<p class="l-doux">Ça peut finir bien plus tôt : jette un œil dans le jeu après 6 h.</p><div class="l-actes"><button class="l-btn" data-a="offrande-finie">J'ai récupéré le cadeau</button><button class="l-lien" data-a="offrande-annuler">Annuler</button></div></div></section>`);
  const places = Array.from({ length: PLACES }, (_, i) => l[i]).map((id, i) => id ? arret("fait", obj(id), e(objet(id).c), `Compte ${vaut(id)}${attendu(id) ? `, <em>À garder</em>` : ""}`, { geste: `data-a="enlever" data-v="${i}" title="Enlever ${e(objet(id).n)}"`, plus: ic("croix") })
    : arret("manque suite-coupee", "+", "Place libre", "", { geste: `data-a="chercher-cercle" aria-label="Chercher un objet à mettre"` })).concat(arret(`${pret ? "faire" : ""} bout`, ic("objet"), `<span class="num">${nb(c.a)}</span> sur ${nb(k.seuil)}`));
  p.innerHTML = `<div class="l-deux"><section class="calc-cercle l-fil"><h1 class="vers-but ${pret ? "ok" : ""}">${pret ? "C'est bon, lance-la" : l.length ? `Ajoute encore ${nb(c.il)}` : "Mets jusqu'à 5 objets"}</h1>
  <div class="regl-cercle">${seg("seuil", BUTS, String(k.seuil))}<p class="l-doux">${k.seuil >= 4e5 ? "Une chance sur quatre d'avoir un objet qui te manque, en 6\u00a0h. Sinon, 14\u00a0h et au hasard." : "Toujours 14\u00a0h, et rien de choisi pour tes quêtes."}</p></div>
  ${ligne(places, "l-billes mises")}
  ${c.a > k.seuil * 1.08 ? `<p class="l-doux">Tu dépasses : le surplus ne sert à rien.</p>` : ""}
  ${l.some(incertain) ? `<p class="l-doux">≈ Un objet usé ou incomplet compte moins : garde de la marge.</p>` : ""}
  <p class="amulette">${bascule(k.amulette, "J'ai l'amulette sacrée, + 15 %", `data-a="amulette"`)}</p>
  <div class="l-bas"><div class="l-actes">${pret ? `<button class="l-btn" data-a="offrir">Je l'ai lancée</button>` : plan ? `<button class="l-btn" data-a="completer">${l.length ? "Compléter" : "Remplir"} au moins cher</button>` : `<p class="alerte">${ic("condition")}${c.libres ? `Impossible d'arriver à ${nb(k.seuil)} avec ${pl(c.libres, "place")}. Enlève le plus petit objet.` : "C'est plein. Enlève le plus petit objet."}</p>`}${l.length ? `<button class="l-lien" data-a="vider-cercle">Vider</button>` : ""}</div>${!pret && plan ? `<p class="propose">${plan.mien.length ? `Dans ton coffre : ${noms(plan.mien)}. ` : ""}${plan.achat.length ? `À acheter : ${noms(plan.achat)}, <b class="num">${nb(plan.prix)} ₽</b>` : ""}</p>` : ""}</div></section>
  <aside class="reserve-cercle l-fond" data-defile="choix-cercle"><label class="cherche-cercle">${li("cherche")}<input class="l-champ" id="cherche-cercle" type="search" placeholder="Cherche un de tes objets" value="${e(x)}" autocomplete="off" aria-label="Chercher un objet à mettre dans le cercle"></label>${seg("vue-cercle", [["coffre", "Mon coffre"], ["achat", "À acheter"], ["recettes", "Recettes"]], x.length > 1 ? "" : vueC())}<div class="choix-cercle">${choix()}</div></aside></div>`;
}
document.addEventListener("input", ev => { if (ev.target.id !== "cherche-cercle") return; S.chercheCercle = ev.target.value; $(".choix-cercle").innerHTML = choix(); });
// Un objet posé : la recherche se vide, prête pour le suivant.
const garde = (f, vide) => v => { f(S.etat.cercle, v); const la = vide && S.chercheCercle; if (la) S.chercheCercle = ""; maj(); rendre(); if (la) $("#cherche-cercle").focus(); };
export const actions = {
  "offrande-de-vente": () => { const o = offrande(); if (o) S.etat.cercle.mets = o.l; maj(); aller("butin", { tri: "cercle" }); },
  "gardes-cercle": () => { S.gardesCercle = !S.gardesCercle; rendre(); },
  "vue-cercle": v => { S.vueCercle = v; S.chercheCercle = ""; rendre(); }, seuil: garde((k, v) => { k.seuil = +v; }), amulette: garde(k => { k.amulette = !k.amulette; }),
  mettre: garde((k, v) => { if (dans().length < PLACES) dans().push(v); }, true), enlever: garde((k, v) => { dans().splice(+v, 1); }), "vider-cercle": garde(k => { k.mets = []; }), completer: garde(() => { dans().push(...completer()?.l || []); }), "chercher-cercle": () => $("#cherche-cercle").focus(),
  offrir: garde(k => { // les objets quittent ton coffre, ceux qui étaient promis au cercle ou à la vente d'abord
    const l = lu() ? trier() : [], pris = new Set(), rang = c => ["cercle", "vendre"].indexOf(c.k) + 1 || 9;
    k.dedans = dans().map(id => { const c = l.filter(c => c.id === id && !c.doute && !pris.has(c)).sort((a, b) => rang(a) - rang(b))[0]; if (c) pris.add(c); return { id, c: c && coffre().cases[l.indexOf(c)] }; }); if (pris.size) retirer(k.dedans.flatMap(x => x.c || [])); k.base = compte().a; k.fin = Date.now() + 14 * 36e5; k.mets = []; }),
  "offrande-finie": garde(k => { k.passe.push({ l: k.dedans.map(x => x.id), base: k.base, t: Date.now() }); delete k.fin; delete k.dedans; }), "offrande-annuler": garde(k => { const l = k.dedans.flatMap(x => x.c || []); if (l.length) replacer(l); k.mets = k.dedans.map(x => x.id); delete k.fin; delete k.dedans; }),
};
