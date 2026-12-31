// L'accueil : une carte, tes quêtes à cocher, le trajet à côté. Ce que tu coches devient ton raid.
import { e, pl, ic, li } from "../outils.js"; import * as C from "../cerveau.js";
import { S, $, carte, quete, tete, vendeur, obj, objet, maj, versCarte, focus, rendre, fermer, dire, aller } from "./demo.js";
import { dimensions, fichier, ou } from "./carte.js"; import { geste } from "./briefing.js"; import { CHOIX, HORS, court, effortDe, interet, poids, situer } from "./quetes.js"; import { obtenir } from "./table.js"; import { besoin, enBref, feuille } from "./avoir.js"; import { avances, trier } from "./tri.js"; import { donneurs } from "./valider.js";

// ---------- Les quêtes d'une carte : leurs étapes, ce qui manque pour partir ----------
// Tout ce qu'une quête demande d'avoir sur soi, le manquant d'abord : clé, objet à poser, arme, tenue.
const RANG = { manque: 0, achat: 1, ok: 2 }; export const sacDe = (taches, c) => C.emporter(S.jeu, S.etat, c, { arrets: [{ cles: taches.flatMap(t => [...t.cles || t.o.cles, ...t.bloque || []]), taches }] }).map(o => ({ ...o, ...obtenir(o) })).sort((a, b) => RANG[a.etat] - RANG[b.etat]);
let memo = {};
export function quetesDe(c) {
  if (memo.an !== S.an) memo = { an: S.an, l: {} }; if (memo.l[c.id]) return memo.l[c.id];
  const { arrets, enRoute } = C.arretsDe(S.jeu, S.etat, c, S.an, null, true), l = new Map(), dans = (t, a) => { if (t.o.opt) return; const x = l.get(t.q) || { q: t.q, taches: [], arrets: [] }; l.set(t.q, x); x.taches.push(t); if (a && !x.arrets.includes(a)) x.arrets.push(a); };
  for (const a of arrets) for (const t of a.taches) dans(t, a); for (const t of enRoute) if (t.o.cartes.length <= 2) dans(t);
  return memo.l[c.id] = [...l.values()].map(x => {
    const etapes = [...new Map(x.taches.map(t => [t.o.id, t])).values()], cle = etapes.find(t => t.bloque?.length)?.bloque[0][0], sac = sacDe(etapes, c), manque = sac.filter(o => o.quoi !== "cle" && o.etat === "manque"), etat = sac[0]?.etat || "ok";
    return { ...x, etapes, cle, manque, sac, etat, prete: !cle && etat !== "manque" };
  });
}
// Cochées d'avance : les plus utiles parmi celles qui sont prêtes, simples et qui ont un endroit précis.
const PRISES = 3, note = x => poids(x.q);
const davance = c => quetesDe(c).filter(x => x.prete && x.arrets.length && effortDe(x.q).rang < 2).sort((a, b) => note(b) - note(a)).slice(0, PRISES).map(x => x.q.id);
export const choix = c => { const l = S.etat.choix?.[c.id]?.filter(id => S.an.statut[id] === "ouverte"); return new Set(l?.length || S.etat.choix?.[c.id]?.length === 0 ? l : davance(c)); };
export const completer = (c, ids) => { const l = (S.etat.choix?.[c.id] || []).filter(id => S.an.statut[id] === "ouverte"); (S.etat.choix ||= {})[c.id] = [...new Set([...ids, ...l, ...davance(c)])].slice(0, Math.max(PRISES, ids.length)); }; // ton raid part de ces quêtes-là, complété par les tiennes, puis par les plus utiles
const pretes = c => quetesDe(c).filter(x => x.prete).length;
export const classer = rang => rang.map(r => ({ ...r, pretes: pretes(r.carte) })).sort((a, b) => b.pretes - a.pretes || b.priorite - a.priorite);
export const prise = id => focus() ? focus().id === id : choix(carte()).has(id);

// ---------- Un plan et ses repères, le même pour l'accueil et les quêtes ----------
const place = (c, p) => { const { l, h } = dimensions(c.id), [x, y] = ou(c.id, p); return [Math.min(96, Math.max(4, x / l * 100)), Math.min(94, Math.max(6, y / h * 100))]; };
export const plan = c => { const { l, h } = dimensions(c.id); return `<section class="sur-plan"><div class="plan-liste" style="--r:${l / h}"><img src="${fichier(c.id)}" alt="Plan de ${e(c.nom)}"><div class="trace-liste"></div><div class="haltes"></div></div></section>`; };
// Les repères restent en place d'un geste à l'autre : seuls ceux qui changent apparaissent ou s'en vont.
export function poserHaltes(c, l, route = true) {
  const { l: L, h: H } = dimensions(c.id), boite = $(".haltes"), vus = new Set(), pts = l.map(a => place(c, a)), k = L / H;
  for (let t = 0; t < 8; t++) pts.forEach((p, i) => pts.slice(i + 1).forEach(q => { const dx = q[0] - p[0] || .1, dy = (q[1] - p[1]) / k, d = Math.hypot(dx, dy), m = (4.6 - d) / 2 / d; if (m > 0) { p[0] -= dx * m; q[0] += dx * m; p[1] -= dy * m * k; q[1] += dy * m * k; } })); // deux numéros ne se couvrent jamais
  $(".trace-liste").innerHTML = !route || l.length < 2 ? "" : `<svg viewBox="0 0 ${L} ${H}" aria-hidden="true">${["sous", ""].map(k => `<polyline class="${k}" points="${pts.map(([x, y]) => x / 100 * L + "," + y / 100 * H).join(" ")}"/>`).join("")}</svg>`;
  l.forEach((a, i) => {
    vus.add(a.id); let n = boite.querySelector(`[data-k="${a.id}"]`); if (!n) { n = document.createElement("button"); n.dataset.k = a.id; boite.append(n); }
    n.className = `halte ${a.ton || ""} ${pts[i][0] > 72 ? "gauche" : ""}`; n.style.cssText = `left:${pts[i][0]}%;top:${pts[i][1]}%`; n.dataset.a = a.geste; n.dataset.v = a.v ?? i; n.dataset.qs = a.quetes.map(q => q.id).join(" "); n.innerHTML = `<i>${a.signe || i + 1}</i><span>${e(a.nom || a.quetes[0]?.nom || "")}</span>`;
  });
  for (const n of boite.querySelectorAll(".halte")) if (!vus.has(n.dataset.k)) n.remove(); demeler(boite);
}
// Un nom qui en couvre un autre passe de l'autre côté, sinon il s'efface devant son numéro.
function demeler(boite) {
  const l = [...boite.querySelectorAll(".halte")], pris = l.map(n => n.firstChild.getBoundingClientRect()), cadre = $(".sur-plan").getBoundingClientRect(), touche = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  for (const n of l) { const s = n.lastChild; n.classList.remove("muet"); const bon = () => { const r = s.getBoundingClientRect(); return r.right < cadre.right - 4 && r.left > cadre.left + 4 && !pris.some(p => touche(r, p)); }; if (!bon()) { n.classList.toggle("gauche"); if (!bon()) { n.classList.add("muet"); continue; } } pris.push(s.getBoundingClientRect()); }
}
export const bande = (l, action, ici) => `<nav class="bande-liste" aria-label="Carte">${l.map(({ c, n, dit, vide }) => `<button data-a="${action}" data-v="${c?.id || "partout"}" ${(c?.id || "partout") === ici ? 'aria-current="true"' : ""} class="${c ? "" : "monde"} ${vide ? "vide" : ""}" ${c ? `style="background-image:url('${fichier(c.id, 1)}')"` : ""}><b>${c ? e(court(c)) : "Partout"}</b><i>${dit || n || ""}</i></button>`).join("")}</nav>`;
// Celles qui ne se jouent sur aucune de tes cartes en particulier.
export const partout = () => { const la = new Set(S.rang.flatMap(r => quetesDe(r.carte).map(x => x.q))); return S.jeu.quetes.filter(q => S.an.statut[q.id] === "ouverte" && !S.etat.plusTard[q.id] && !la.has(q)); };

// ---------- L'écran ----------
export const dit = x => { const [t] = x.etapes, n = x.etapes.length; return n > 2 && x.etapes.every(y => y.o.type === "plantItem") ? `Dépose ${n} objets` : geste(t.o) + (n > 1 ? `, ${n}\u00a0étapes` : ""); };
const heure = h => `${h}\u00a0h`, heuresDe = x => { const h = x.etapes.find(t => t.o.heures)?.o.heures; return h ? `, de ${heure(h[0])} à ${heure(h[1])}` : ""; };
// Ce que tu as, ce que tu prends en partant, ce qui te manque et où l'avoir : la réponse tient sur deux lignes.
const nomme = o => (o.quoi === "cle" ? "la clé " : o.n > 1 ? o.n + "\u00a0× " : "") + objet(o.id).c, OU = { arme: "en main", tenue: "sur toi", piece: "sur ton arme" };
// Deux objets au même nom court prennent leur nom complet.
const noms = l => l.map(x => l.some(y => y !== x && objet(y.id).c === objet(x.id).c) ? objet(x.id).n : objet(x.id).c).join(", ");
function verdict(l) {
  const [o] = l; if (!o) return ["Rien à prendre", ""]; const m = l.filter(x => x.etat === o.etat), un = m.length === 1;
  if (o.etat === "ok") return [un ? `Tu as ${nomme(o)}` : "Tu as tout", un ? OU[o.quoi] ? `À garder ${OU[o.quoi]}` : "" : noms(m)];
  if (o.etat === "achat") return [un ? `${o.verbe} ${nomme(o)}` : `${m.length} objets à prendre`, un ? o.dit : noms(m)];
  return [un ? `Il manque ${o.a ? `${o.n - o.a} ${objet(o.id).c}` : nomme(o)}` : `Il manque ${m.length} objets`, un ? o.dit || enBref(o.id, o.fir).t : noms(m)];
}
const faut = x => { const [b, s] = verdict(x.sac), t = x.sac[0]?.etat; return t ? `<button class="q-faut ${t}" data-a="ce-qu-il-faut" data-v="${x.q.id}"><span class="vignettes">${x.sac.slice(0, 2).map(o => `<u class="${o.etat}">${obj(o.id)}</u>`).join("")}</span><span><b>${e(b)}</b>${s ? `<small>${e(s)}</small>` : ""}</span></button>` : x.montage ? `<button class="q-faut" data-a="voir-quete" data-v="${x.q.id}"><span class="vignettes"><u>${obj(x.montage)}</u></span><span><b>Voir le montage</b><small>${e(objet(x.montage).c)}</small></span></button>` : `<p class="q-faut rien">${x.muet ? "" : b}</p>`; };
const texte = (x, plus = "") => `${tete(x.q.vendeur)}<span class="q-nom"><b>${e(x.q.nom.replace(/ \[.*\]$/, ""))}</b><small>${e(dit(x) + (/^Sans /.test(x.etapes[0]?.o.ou) ? ", " + x.etapes[0].o.ou.toLowerCase() : "") + heuresDe(x))}</small><small class="or">${e([x.q.saison && !x.q.arena ? "Saison" : "", interet(x.q)].filter(Boolean).join(", ").replace(/^Saison, (Donne|Ouvre|Débloque|Le )/, t => "Saison, " + t.slice(8).toLowerCase()))}</small></span>${plus}`;
const rangee = x => `<li><div class="a-cocher" data-q="${x.q.id}"><button data-a="cocher" data-v="${x.q.id}" role="checkbox" aria-checked="${prise(x.q.id)}"><i class="case-coche">${li("ok")}</i>${texte(x, '<em class="q-num"></em>')}</button>${faut(x)}<button class="q-voir" data-a="voir-quete" data-v="${x.q.id}" aria-label="Voir ${e(x.q.nom)}">${li("bas")}</button></div></li>`;
// Partout : ce qui se rend à un vendeur, ce qui avance sur n'importe quelle carte, et Arena.
const LIVRE = new Set(["giveItem", "findItem"]);
export function ailleurs() {
  const liv = new Map(avances(trier(), true).map(x => [x.q.id, x.o])), sous = { "5449016a4bdc2d6f028b456f": "rub", "5696686a4bdc2da3298b456a": "usd", "569668774bdc2da2298b4568": "eur" };
  const l = partout().map(q => {
    const etapes = q.objectifs.filter(o => !o.opt && !S.etat.objectifs[o.id]).map(o => ({ q, o })), rendre = etapes.length && etapes.every(t => LIVRE.has(t.o.type)), pose = etapes.find(t => t.o.type === "buildWeapon"), port = sacDe(etapes.filter(t => !HORS.has(t.o.type)), carte());
    const a = o => sous[o.id] ? S.etat.argent?.[sous[o.id]] || 0 : o.a, dons = etapes.some(t => t.o.type === "giveItem" || t.o.pieces) ? (liv.get(q.id) || []).map(o => ({ ...o, a: a(o), etat: a(o) >= o.n ? "ok" : "manque" })) : [];
    const sac = [...port, ...dons].sort((a, b) => RANG[a.etat] - RANG[b.etat]), ferme = !q.arena && /débloquée/.test(situer(q).dit);
    return { q, etapes, sac, arrets: [], montage: pose?.o.objets[0], muet: q.arena || etapes.every(t => HORS.has(t.o.type) || t.o.type === "releve"), ou: q.arena ? 5 : ferme ? 4 : rendre ? sac.length && sac[0].etat === "ok" ? 0 : 3 : etapes.every(t => HORS.has(t.o.type) || t.o.type === "releve") ? 2 : 1 };
  });
  return ["Tu as tout, rends-les", "N'importe quelle carte", "Chez un vendeur, sans partir en raid", "Objets à trouver, puis à rendre", "Sur une carte encore fermée", "Dans Arena, des ressources gratuites"].map((t, i) => [t, l.filter(x => x.ou === i).sort((a, b) => note(b) - note(a))]).filter(g => g[1].length);
}
const groupes = (G, f) => G.map(([t, l, k = ""]) => `<h2 class="${k}">${t}</h2><ul>${l.map(f).join("")}</ul>`).join("");
// Une seule alerte à la fois : le choix qui en ferme un autre, sinon le vendeur que tu peux monter tout de suite.
function alerte() {
  const st = q => S.an.statut[q.id], c = CHOIX.map(c => ({ c, l: c.l.map(n => S.jeu.quetes.find(q => q.en === n)).filter(Boolean) })).find(({ l }) => l.length > 1 && l.some(q => st(q) === "ouverte") && !l.some(q => st(q) === "faite"));
  if (c) { const q = c.l.find(q => q.en === c.c.conseil); return `<button class="alerte-liste" data-a="voir-quete" data-v="${q.id}">${tete(q.vendeur)}<span>Une seule de ces ${c.l.length} quêtes est possible : prends <b>${e(q.nom)}</b></span>${ic("suivant")}</button>`; }
  const v = donneurs().map(id => ({ id, p: C.palier(S.jeu, S.etat, id) })).find(x => x.p && !x.p.manque && S.etat.niveau >= x.p.niveau); if (!v) return "";
  const n = S.jeu.quetes.filter(q => q.vendeur === v.id && q.ll === v.p.n && st(q) !== "faite" && (q.camp === "Any" || q.camp === S.etat.camp)).length;
  return `<button class="alerte-liste" data-a="voir-vendeur" data-v="${v.id}">${tete(v.id)}<span><b>${e(vendeur(v.id))} peut passer niveau ${v.p.n}</b>${n ? `, il ouvre ${pl(n, "quête")}` : ""}</span>${ic("suivant")}</button>`;
}
// Un seul classement pour l'accueil et Toutes mes quêtes : d'abord ce qui est prêt.
export function groupesDe(c) {
  const l = quetesDe(c), rg = x => { const i = S.plan.arrets.findIndex(a => a.quetes.includes(x.q)); return i < 0 ? 99 : i; }, ordre = (a, b) => prise(b.q.id) - prise(a.q.id) || note(b) - note(a) || rg(a) - rg(b);
  return [["Tu as tout, vas-y", "ok", "vert"], ["À prendre avant de partir", "achat"], ["Il te manque quelque chose", "manque", "rouge"]].map(([t, k, ton]) => [t, l.filter(x => x.etat === k).sort(ordre), ton]).filter(g => g[1].length);
}
export function accueil(p) {
  const P = partout(), haut = bande([...S.rang.map(r => ({ c: r.carte, dit: r.pretes ? pl(r.pretes, "prête") : "", vide: !r.pretes })), { n: P.length }], "ma-liste", S.partout ? "partout" : S.carte), toutes = `<button class="q-maj" data-a="sous" data-v="quetes/cartes">Toutes mes quêtes</button>`;
  if (S.partout) return void (p.innerHTML = `<div class="ta-liste">${haut}<section class="partout-liste"><header><h1>Partout</h1><p>Sans carte précise, chez un vendeur ou dans Arena</p>${toutes}</header><div data-defile="partout">${groupes(ailleurs(), x => `<li><div class="a-cocher libre" data-q="${x.q.id}"><button data-a="voir-quete" data-v="${x.q.id}">${texte(x)}</button>${faut(x)}</div></li>`)}</div></section></div>`);
  const c = carte(), l = quetesDe(c), G = groupesDe(c);
  p.innerHTML = `<div class="ta-liste">${haut}<div class="liste-et-carte"><section class="mes-quetes"><header><h1>${e(court(c))}</h1><p>Coche ce que tu veux faire</p>${toutes}</header>
    <div data-defile="liste-${c.id}">${alerte()}${l.some(x => x.prete) ? "" : ailleursMieux(c)}${groupes(G, rangee)}</div>
    <footer><p class="q-total" aria-live="polite"></p><button class="action-raid" data-a="avant-de-partir">Préparer ce raid ›</button></footer></section>${plan(c)}</div></div>`;
  suivre();
}
const ailleursMieux = c => { const r = S.rang.find(r => r.pretes && r.carte.id !== c.id); return `<section class="rien-de-pret"><h2>Rien de prêt sur ${e(court(c))}</h2>${r ? `<p>${pl(r.pretes, "quête t'attend", "quêtes t'attendent")} sur ${e(court(r.carte))}.</p><button class="grand" data-a="ma-liste" data-v="${r.carte.id}">Aller sur ${e(court(r.carte))}</button>` : `<p>Mets tes quêtes à jour, ou pars ramasser ce qu'il te manque.</p><button class="grand" data-a="coller-quetes">Mettre à jour mes quêtes</button>`}</section>`; };
// Cocher ne redessine pas l'écran : seuls le trajet, les numéros et le total changent.
function suivre() {
  const c = carte(), A = S.plan.arrets, l = quetesDe(c).filter(x => prise(x.q.id)), fin = C.apresRaid(S.jeu, S.etat, { arrets: [...A, { taches: l.filter(x => !x.cle).flatMap(x => x.taches.filter(t => !t.lieux)) }], quetes: l.map(x => x.q) });
  poserHaltes(c, A.map((a, i) => ({ ...a, geste: "fiche-arret", v: i })));
  for (const n of document.querySelectorAll(".a-cocher")) { const id = n.dataset.q, on = prise(id); n.firstChild.setAttribute("aria-checked", on); n.querySelector(".q-num").innerHTML = on ? A.flatMap((a, i) => a.quetes.some(q => q.id === id) ? [`<i>${i + 1}</i>`] : []).slice(0, 4).join("") : ""; }
  $(".q-total").innerHTML = l.length ? `<b>${pl(l.length, "quête")}</b><span>${fin.finies.length ? `${pl(fin.finies.length, "finie")} si tu réussis, ${fin.xp.toLocaleString("fr-FR")} XP` : "Elles avancent sans se finir ici"}</span>` : `<b>Aucune quête</b><span>Coche-en au moins une</span>`;
}
export function cocher(id) { const l = focus() ? new Set([focus().id]) : choix(carte()); S.etat.focus = null; if (!l.delete(id)) l.add(id); (S.etat.choix ||= {})[S.carte] = [...l]; S.arret = 0; maj(); }
export const actions = {
  "ma-liste": v => { S.partout = v === "partout"; if (!S.partout) versCarte(v); rendre(); },
  cocher: id => { cocher(id); suivre(); },
  "avant-de-partir": () => quetesDe(carte()).some(x => prise(x.q.id)) ? aller("accueil", { sous: { ...S.sous, accueil: "depart" } }) : dire("Coche au moins une quête."),
  "ce-qu-il-faut": id => { const x = (S.partout ? ailleurs().flatMap(g => g[1]) : quetesDe(carte())).find(x => x.q.id === id); feuille(x.q.nom, x.sac.map(besoin).join(""), `<button class="action-raid" data-a="voir-quete" data-v="${id}">Voir la quête ›</button>`); },
  "cle-trouvee": id => { S.etat.cles[id] = true; maj(); fermer(); rendre(true); dire(`Clé ${objet(id).c} ajoutée.`); },
};
// Survoler une quête montre ses arrêts, et l'inverse.
for (const [t, on] of [["mouseover", true], ["mouseout", false]]) document.addEventListener(t, ev => { const r = ev.target.closest?.(".a-cocher,.une-quete"), h = ev.target.closest?.(".ta-liste .halte"); if (r) for (const n of document.querySelectorAll(".halte")) n.classList.toggle("vu", on && n.dataset.qs.split(" ").includes(r.dataset.q)); if (h) for (const n of document.querySelectorAll(".a-cocher")) n.classList.toggle("vu", on && h.dataset.qs.split(" ").includes(n.dataset.q)); });
