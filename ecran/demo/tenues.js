// Changer de tenue : une tenue complète en grand, ce qu'il faut acheter ou échanger, et l'arme à monter pièce par pièce.
import { e, pl, ic } from "../outils.js"; import * as C from "../cerveau.js";
import { S, $, obj, objet, vendeur, maj, rendre, ouvrir, dire, sous } from "./demo.js";
import { arret, serpent } from "./ligne.js"; import { moyens, contre } from "./avoir.js"; import { classeDe, reste } from "./pages.js"; import { mil } from "./ramasser.js"; import { promisA } from "./tri.js"; import { combien } from "./coffre.js";

const ROLES = ["arme", "balle", "casque", "gilet", "audio", "porte", "sac"], nom = id => objet(id).c, nb = n => String(Math.round(n * 10) / 10).replace(".", ",");
const balleN = id => S.D.balles.find(b => b.id === id), perce = id => Math.max(1, Math.floor((balleN(id)?.pen || 0) / 10)), fiche = id => S.D.armes.find(a => a.id === id || a.base === id), base = id => fiche(id)?.base || id;
const aToi = id => { const b = base(id); return [...new Set([id, b, ...S.D.armes.filter(a => a.base === b).map(a => a.id)])].reduce((n, x) => n + Math.max(0, reste(x)), 0); };
// ---------- Ce que demande une tenue ----------
// Compter avec reste(), jamais avec libre() : le tri du coffre passe lui-même par ta tenue.
const peut = m => m.contre.every(([id, n]) => reste(id) >= n);
function prendre(role, id, n = 1, troc = false) {
  const x = { role, id, n }, l = moyens(id).filter(m => m.ok), ach = l.filter(m => m.t === "achat").sort((a, b) => a.p - b.p)[0], tr = l.filter(m => m.t === "troc").sort((a, b) => peut(b) - peut(a))[0];
  if ((role === "arme" ? aToi(id) : reste(id)) >= (role === "balle" ? Math.ceil(n / 60) : n)) return { ...x, etat: "ok" };
  if (tr && role !== "balle" && (troc && peut(tr) || !ach)) return { ...x, etat: peut(tr) ? "troc" : "manque", m: tr };
  return ach ? { ...x, etat: "achat", m: ach, p: ach.p * n } : { ...x, etat: "ferme", m: moyens(id).find(m => !m.ok) };
}
// La meilleure balle à toi ou en vente pour cette arme.
const balleDe = arme => S.D.balles.filter(b => b.cal === fiche(arme)?.cal).map(b => prendre("balle", b.id, 200)).filter(x => x.etat === "ok" || x.p).sort((a, b) => balleN(b.id).pen - balleN(a.id).pen)[0];
function tenueDe(k, choix = {}) {
  const arme = choix.arme || k.p.arme[0], cal = fiche(arme)?.cal, p = { ...k.p, ...Object.fromEntries(Object.entries(choix).filter(([, id]) => id).map(([r, id]) => [r, [id, 1]])) };
  if (cal && balleN(p.balle[0])?.cal !== cal) { const b = balleDe(arme); if (b) p.balle = [b.id, 200]; }
  if (S.M.porter[p.gilet?.[0]]?.[2]) delete p.porte; if (S.M.refus.some(([a, b]) => a === p.casque?.[0] && b === p.audio?.[0])) delete p.audio;
  const par = Object.fromEntries(ROLES.filter(r => p[r]).map(r => { const [id, n] = p[r], x = prendre(r, id, n, k.troc); return [r, r === "balle" && x.etat === "ferme" && !choix.arme ? prendre(r, k.secours, n) : x]; })); // la balle au troc seulement laisse la place à celle qu'un vendeur vend au détail
  const mag = S.G.chargeurs[arme]?.[0] || !choix.arme && k.p.chargeurs?.[0]; if (mag) par.balle.mag = prendre("chargeurs", mag, 3); // trois, en plus de celui de l'arme
  const l = Object.values(par); return { k, l, par, total: l.reduce((s, x) => s + (x.p || 0) + (x.mag?.p || 0), 0), achats: l.filter(x => x.p || x.mag?.p).length, trocs: l.filter(x => x.m?.t === "troc" && x.etat !== "ferme"), manque: l.filter(x => x.etat === "manque"), fermes: l.filter(x => x.etat === "ferme"), ...monter(par.arme.id) };
}
const kits = () => S.T.kits.filter(k => k.niv < 3 || tenueDe(k).l.every(x => x.etat !== "ferme"));
// La tenue que tu as prise, dans la forme que lit la page de départ. Une pièce que tu as choisie dans ton coffre passe avant.
export function tenueChoisie(choix) {
  const k = S.T.kits.find(k => k.id === S.etat.maTenue); if (!k) return null;
  const { par } = tenueDe(k, choix), en = x => !x || x.etat === "ferme" ? null : { id: x.id, n: x.etat === "ok" && x.role === "balle" ? reste(x.id) : x.n, m: x.etat === "ok" ? { t: "coffre" } : x.m };
  return { ...Object.fromEntries(ROLES.map(r => [r, en(par[r])])), chargeur: en(par.balle?.mag), trouve: false, dit: `${k.dit}${par.gilet?.etat === "ok" ? " Vérifie les plaques de ton gilet avant de partir" : ""}` };
}

// ---------- L'arme, d'origine puis pièce par pièce ----------
const cleDe = p => p.pieces.map(x => x.id || `-${x.ote}`).join("+"), faites = id => S.etat.montees?.[base(id)] || [];
function monter(id) {
  const M = S.T.montages[id] || S.T.montages[fiche(id)?.id], l = M?.pas || [], bon = [...l].reverse().find(p => p.every(e => e.pieces.every(x => !x.v || C.niveauVendeur(S.jeu, S.etat, x.v) >= x.n))) || l[0] || [];
  const pas = bon.map(p => ({ ...p, cle: cleDe(p), fait: faites(id).includes(cleDe(p)), prix: p.pieces.reduce((s, x) => s + (!x.id || reste(x.id) > 0 ? 0 : x.p), 0) }));
  return { avant: M?.avant, pas, montees: pas.filter(p => p.fait).length, mods: pas.reduce((s, p) => s + (p.fait ? 0 : p.prix), 0) };
}
export const etatArme = id => { const { pas, montees } = monter(id); return !montees ? `D'origine${pas.length ? `, ${pl(pas.length, "étape")} à monter` : ""}` : montees === pas.length ? "Entièrement montée" : `${montees} sur ${pas.length} montées`; };
// Chaque étape est un arrêt : tu le coches quand la pièce est montée.
const chaine = (id, { pas, avant, montees } = monter(id)) => !pas.length ? `<p class="t-chaine l-dit"><b>Garde-la d'origine.</b> ${avant ? "Tes vendeurs n'ont rien de mieux." : "Pas de montage calculé pour cette arme."}</p>`
  : `<div class="t-chaine">${montees ? `<p class="t-etat">${montees === pas.length ? "Entièrement montée" : `${montees} sur ${pas.length} montées`} <button class="l-lien" data-a="t-origine" data-v="${id}">Je l'ai perdue</button></p>` : ""}${serpent([arret("fait", obj(id), "D'origine", `Ergo ${nb(avant[0])}, recul ${nb(avant[1])}`), ...pas.map((p, i) => arret(p.fait ? "fait" : i === pas.findIndex(x => !x.fait) ? "faire" : "", p.pieces.map(x => obj(x.id || x.ote)).join(""), e(p.pieces.map(x => x.id ? nom(x.id) : `Retire ${nom(x.ote)}`).join(" + ")), `${p.fait ? "Montée" : p.prix ? e(`${[...new Set(p.pieces.map(x => vendeur(x.v)))].join(", ")}, ${mil(p.prix)}`) : p.pieces[0].id ? "Tu l'as" : "Rien à acheter"}<br>Ergo ${nb(p.ergo)}, recul ${nb(p.recul)}`, { geste: `data-a="t-monte" data-v="${id}|${p.cle}" role="checkbox" aria-checked="${p.fait}"`, att: p.pieces.length > 1 ? 'data-deux' : "" }))], { rang: 5, mini: 19, c: "l-billes" })}</div>`;
const atelier = id => ouvrir(`<header><h2>${e(nom(id))}, pièce par pièce</h2><button class="l-fermer" data-a="fermer" aria-label="Fermer">${ic("croix")}</button></header><div class="t-atelier"><p class="l-dit">Touche une étape quand elle est montée.</p>${chaine(id)}</div>`, "large");

// ---------- L'écran ----------
let vue = null; // la tenue que tu regardes, tant que tu ne l'as pas prise
const TON = { ok: "a-toi", manque: "manque", ferme: "manque" }, detail = x => x.role === "arme" ? etatArme(x.id) : x.role === "balle" ? `Perce la classe ${perce(x.id)}` : classeDe(x.id) ? `Classe ${classeDe(x.id)}` : "";
const comment = x => x.mag?.p ? x.p ? `${vendeur(x.m.v)}, ${mil(x.p + x.mag.p)} avec 3 chargeurs` : `${comment({ ...x, mag: null })}, 3 chargeurs à ${mil(x.mag.p)}` : x.etat === "ok" ? "Tu l'as" : x.etat === "achat" ? `${vendeur(x.m.v)}, ${mil(x.p)}` : !x.m ? "En raid seulement" : x.etat === "ferme" ? `${vendeur(x.m.v)} niveau ${x.m.n}` : `${vendeur(x.m.v)}, contre ${contre(x.m)}`;
const piece = x => `<li class="t-${x.role} ${x.mag?.p ? "" : TON[x.etat] || ""}">${obj(x.id)}<p><b>${e(nom(x.id))}</b><small>${e(detail(x))}</small><em>${e(comment(x))}</em></p></li>`;
// Une pièce pas encore en vente chez toi ne coûte rien dans le total : la phrase ne doit pas dire « Tu as tout ».
export const titre = (t, prix = t.total ? mil(t.total) : "") => t.manque.length ? `Prépare ${pl(t.manque.length, "échange")}${prix ? `, puis ${prix}` : ""}` : t.fermes.length ? `Il manque ${pl(t.fermes.length, "pièce")}${prix ? `, le reste ${prix}` : ""}` : prix ? `Achète-la, ${prix}` : "Tu as tout";
const aFaire = t => [t.achats && `achète ${pl(t.achats, "pièce")}`, t.trocs.length && `fais ${pl(t.trocs.length, "échange")}`].filter(Boolean).join(", ").replace(/^./, m => m.toUpperCase()) || "Tout est dans ton coffre";
function ecran(p) {
  const l = kits().map(k => tenueDe(k)), t = [vue, S.etat.maTenue, "quetes-bt"].map(id => l.find(x => x.k.id === id)).find(Boolean) || l[0], prise = S.etat.maTenue === t.k.id, prix = t.total ? mil(t.total) : "";
  const pris = [...new Map(t.manque.flatMap(x => x.m.contre.filter(([id, n]) => reste(id) < n))).entries()], garde = pris.filter(([id, n]) => combien(id) >= n && promisA(id)), manque = pris.filter(x => !garde.includes(x)).map(([id]) => nom(id));
  p.innerHTML = `<div class="l-deux ta-tenue"><section class="l-fil"><h1>${titre(t, prix)}</h1><p>${e(t.k.dit)}</p>
    <ul class="t-choix">${l.map(x => `<li><button data-a="t-voir" data-v="${x.k.id}" aria-pressed="${x === t}"><span><b>${e(x.k.nom)}</b><small>${e(`${nom(x.par.arme.id)}${x.par.gilet ? `, gilet classe ${classeDe(x.par.gilet.id)}` : ""}${x.trocs.length ? `, ${pl(x.trocs.length, "échange")}` : ""}`)}</small></span><b class="num">${x.fermes.length ? "Incomplète" : x.total ? mil(x.total) : "À toi"}</b></button></li>`).join("")}</ul>
    <p class="t-faire">${e(aFaire(t))}${manque.length ? `. <span class="risque">Il te manque ${e(manque.join(", "))}</span>` : ""}${garde.map(([id]) => `. Ton ${e(nom(id))} est gardé pour ${e(promisA(id))}`).join("")}${t.fermes.length ? `. <span class="risque">Pas encore en vente chez toi : ${e(t.fermes.map(x => nom(x.id)).join(", "))}</span>` : ""}</p>
    <div class="l-bas l-actes">${prise ? `<button class="l-btn" data-a="sous" data-v="accueil/depart">C'est ma tenue</button>` : `<button class="l-btn" data-a="t-prendre" data-v="${t.k.id}">Je prends celle-là</button>`}${S.etat.maTenue ? `<button class="l-lien" data-a="mon-kit">Reprendre dans mon coffre</button>` : ""}<button class="l-lien" data-a="sous" data-v="autre/calibres">Voir les classements</button></div></section>
  <section class="l-fond"><h2>Ce que tu portes</h2><ul class="t-pieces">${["arme", "casque", "balle", "gilet", "audio", "porte", "sac"].map(r => t.par[r]).filter(Boolean).map(piece).join("")}</ul>
    <h2>${t.pas.length ? "Puis monte l'arme, dans cet ordre" : "Ton arme"}${t.mods ? ` <small>+ ${mil(t.mods)} en tout</small>` : ""}</h2>${chaine(t.par.arme.id, t)}</section></div>`;
}
const garder = f => { f(); maj(); rendre(); }, refaire = id => { if ($("#dessus .t-atelier")) atelier(id); };
export const vues = { "accueil/tenue": ecran };
export const actions = {
  "t-voir": v => { vue = v; rendre(); }, "modifier-arme": atelier,
  "t-prendre": v => { const { maTenue, pieces } = S.etat; garder(() => { S.etat.maTenue = v; delete S.etat.pieces; }); vue = null; sous("accueil/depart");
    dire(`<p><b>${e(S.T.kits.find(k => k.id === v).nom)}, c'est ta tenue</b><span>Ce qu'il faut acheter est marqué</span></p>`, () => garder(() => { if (maTenue) S.etat.maTenue = maTenue; else delete S.etat.maTenue; if (pieces) S.etat.pieces = pieces; })); },
  "mon-kit": () => { vue = null; garder(() => { delete S.etat.maTenue; delete S.etat.pieces; }); sous("accueil/depart"); },
  "t-monte": v => { const [id, cle] = v.split("|"), l = faites(id); garder(() => { (S.etat.montees ||= {})[base(id)] = l.includes(cle) ? l.filter(x => x !== cle) : [...l, cle]; }); refaire(id); },
  "t-origine": id => { garder(() => { delete S.etat.montees[base(id)]; }); refaire(id); },
};
