// Changer de tenue : une tenue complète en grand, ce qu'il faut acheter ou échanger, et l'arme à monter pièce par pièce.
import { e, pl, ic } from "../outils.js"; import * as C from "../cerveau.js";
import { S, $, obj, objet, vendeur, maj, rendre, ouvrir, dire, sous } from "./demo.js";
import { moyens, contre } from "./avoir.js"; import { classeDe, reste } from "./pages.js"; import { mil } from "./ramasser.js";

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
  const l = Object.values(par); return { k, l, par, total: l.reduce((s, x) => s + (x.p || 0) + (x.mag?.p || 0), 0), achats: l.filter(x => x.p || x.mag?.p).length, trocs: l.filter(x => x.m?.t === "troc" && x.etat !== "ferme"), manque: l.filter(x => x.etat === "manque"), ...monter(par.arme.id) };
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
const chaine = (id, { pas, avant, montees } = monter(id)) => !pas.length ? `<div class="t-chaine"><p class="t-etat"><b>Garde-la d'origine</b><span>${avant ? "Tes vendeurs n'ont rien de mieux." : "Pas de montage calculé pour cette arme."}</span></p></div>`
  : `<div class="t-chaine"><p class="t-etat"><b>${montees === pas.length ? "Entièrement montée" : montees ? `${montees} sur ${pas.length} montées` : "D'origine"}</b>${montees ? `<button class="lien" data-a="t-origine" data-v="${id}">Je l'ai perdue</button>` : `<span>Ergo ${nb(avant[0])}, recul ${nb(avant[1])}</span>`}</p><ol>${pas.map((p, i) => `<li><button data-a="t-monte" data-v="${id}|${p.cle}" role="checkbox" aria-checked="${p.fait}"><span class="t-poses">${p.pieces.map(x => obj(x.id || x.ote)).join("")}</span><b>${i + 1}. ${e(p.pieces.map(x => x.id ? nom(x.id) : `Retire ${nom(x.ote)}`).join(" + "))}</b><small>${p.fait ? "Montée" : p.prix ? e(`${[...new Set(p.pieces.map(x => vendeur(x.v)))].join(", ")}, ${mil(p.prix)}`) : p.pieces[0].id ? "Tu l'as" : "Rien à acheter"}</small><em>Ergo ${nb(p.ergo)}, recul ${nb(p.recul)}</em></button></li>`).join("")}</ol></div>`;
const atelier = id => ouvrir(`<div class="t-atelier"><header><h2>${e(nom(id))}, pièce par pièce</h2><button data-a="fermer" aria-label="Fermer">${ic("croix")}</button></header><p>Coche une étape quand elle est montée.</p>${chaine(id)}</div>`, "large");

// ---------- L'écran ----------
let vue = null; // la tenue que tu regardes, tant que tu ne l'as pas prise
const TON = { ok: "a-toi", manque: "manque", ferme: "manque" }, detail = x => x.role === "arme" ? etatArme(x.id) : x.role === "balle" ? `Perce la classe ${perce(x.id)}` : classeDe(x.id) ? `Classe ${classeDe(x.id)}` : "";
const comment = x => x.mag?.p ? x.p ? `${vendeur(x.m.v)}, ${mil(x.p + x.mag.p)} avec 3 chargeurs` : `${comment({ ...x, mag: null })}, 3 chargeurs à ${mil(x.mag.p)}` : x.etat === "ok" ? "Tu l'as" : x.etat === "achat" ? `${vendeur(x.m.v)}, ${mil(x.p)}` : !x.m ? "En raid seulement" : x.etat === "ferme" ? `${vendeur(x.m.v)} niveau ${x.m.n}` : `${vendeur(x.m.v)}, contre ${contre(x.m)}`;
const piece = x => `<li class="t-${x.role} ${x.mag?.p ? "" : TON[x.etat] || ""}"><span>${obj(x.id)}</span><p><b>${e(nom(x.id))}</b><small>${e(detail(x))}</small><em>${e(comment(x))}</em></p></li>`;
const aFaire = t => [t.achats && `achète ${pl(t.achats, "pièce")}`, t.trocs.length && `fais ${pl(t.trocs.length, "échange")}`].filter(Boolean).join(", ").replace(/^./, m => m.toUpperCase()) || "Tout est dans ton coffre";
function ecran(p) {
  const l = kits().map(k => tenueDe(k)), t = [vue, S.etat.maTenue, "quetes-bt"].map(id => l.find(x => x.k.id === id)).find(Boolean) || l[0], prise = S.etat.maTenue === t.k.id, prix = t.total ? mil(t.total) : "";
  const manque = [...new Set(t.manque.flatMap(x => x.m.contre.filter(([id, n]) => reste(id) < n).map(([id]) => nom(id))))];
  p.innerHTML = `<section class="t-choix"><h1>${t.manque.length ? `Prépare ${pl(t.manque.length, "échange")}${prix ? `, puis ${prix}` : ""}` : prix ? `Achète-la, ${prix}` : "Tu as tout"}</h1><p class="sous">${e(t.k.dit)}</p>
    <ul>${l.map(x => `<li><button data-a="t-voir" data-v="${x.k.id}" aria-pressed="${x === t}"><b>${e(x.k.nom)}</b><strong>${x.total ? mil(x.total) : "À toi"}</strong><small>${e(`${nom(x.par.arme.id)}${x.par.gilet ? `, gilet classe ${classeDe(x.par.gilet.id)}` : ""}${x.trocs.length ? `, ${pl(x.trocs.length, "échange")}` : ""}`)}</small></button></li>`).join("")}</ul>
    ${S.etat.maTenue ? `<button class="lien" data-a="mon-kit">Reprendre dans mon coffre</button>` : ""}<button class="lien" data-a="sous" data-v="autre/calibres">Voir les tier lists</button></section>
  <section class="t-plateau" aria-label="${e(t.k.nom)}"><ul>${["arme", "casque", "balle", "gilet", "audio", "porte", "sac"].map(r => t.par[r]).filter(Boolean).map(piece).join("")}</ul>${chaine(t.par.arme.id, t)}</section>
  <footer class="t-bas"><p><b>${e(t.k.nom)}${prix ? `, ${prix}` : ""}</b><small>${e(aFaire(t))}${manque.length ? `. Il te manque ${e(manque.join(", "))}` : ""}</small></p>${t.mods ? `<p class="t-plus"><b>+ ${mil(t.mods)}</b><small>pour modifier l'arme</small></p>` : ""}${prise ? `<button class="grand" data-a="sous" data-v="accueil/depart">C'est ma tenue</button>` : `<button class="grand" data-a="t-prendre" data-v="${t.k.id}">Je prends celle-là</button>`}</footer>`;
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
