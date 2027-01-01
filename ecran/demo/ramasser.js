// À ramasser : ce qui vaut le détour sur ta carte. D'abord ce qu'il te manque, puis le petit, cher et fréquent. La même liste dans Butin et en raid, les mêmes lieux et les mêmes chances que « Trouver un objet ».
import { e, pl } from "../outils.js"; import * as C from "../cerveau.js"; import { S, $, obj, objet, carte, besoins, rendre } from "./demo.js"; import { Carte, ou as surImage } from "./carte.js"; import { releve, typeContenant } from "./points.js"; import { surCarte } from "./butin.js"; import { enMain } from "./tri.js"; import { duRaid } from "./conseil.js"; import * as Raid from "./raid.js"; import { connue, court } from "./quetes.js"; import { perils } from "./guide.js";
import { lieu, relieu } from "./ligne.js"; import { caissesDe, coins, enCaisse, lieuxPour, manque as ferme, pct, trouvables } from "./trouver.js";

const LIGNES = 6, SOUS = 2, CHER = 15e3, parCase = id => objet(id).p / (objet(id).l * objet(id).h), somme = l => l.reduce((s, y) => s + y.n, 0);
export const mil = n => Math.round(n / 1e3).toLocaleString("fr-FR").replace(/\s/g, "\u00a0") + "\u00a0000\u00a0₽";
// Ce que tu as sert d'abord à maintenant : ce qui manque se partage entre maintenant et plus tard.
export function manques(id) {
  const b = besoins(id).tous.filter(y => y.quand < 2), vite = b.filter(y => !y.quand), sans = (l, pour) => somme(l) - enMain(id, somme(l), y => y.b && pour(y.b)), v = sans(vite, y => !y.quand), t = sans(b, y => y.quand < 2) - v;
  return [[vite, v, true], [b.filter(y => y.quand), t, false]].filter(x => x[1] > 0).map(([l, manque, vite]) => {
    const pour = new Map(); let n = manque; for (const y of [...l].reverse()) { const k = Math.min(n, y.n), nom = y.q?.nom || `${y.s.n} niveau ${y.niv}`; if (k) pour.set(nom, (pour.get(nom) || 0) + k); n -= k; } // les premiers besoins sont servis d'abord
    return { manque, vite, pour: [...pour].reverse() };
  });
}
let memo = {};
export function selection(c = carte()) {
  const n = releve(c.id).length; if (memo.an === S.an && memo.c === c && memo.n === n) return memo.r;
  const l = [];
  for (const id of surCarte(c.id).keys()) { // les objets de valeur : un câble à 3 000 ₽ ne mérite pas le détour
    if (!S.C.objets[id]) continue; const o = objet(id); if (o.f === "cles" || o.f === "armes") continue;
    const [m, puis] = manques(id), prix = parCase(id), carteAcces = /keycard|access card/i.test(o.n); if (!m && prix < CHER && !carteAcces) continue;
    const t = trouvables(c.id, id); if (!t.l.length && m) continue;
    l.push({ id, n: t.n, chance: m && !enCaisse(id) ? t.fois * 1e-4 : t.fois, l: t.l, prix, carteAcces, manque: 0, ...m, puis }); // ce qui te manque : une chance mesurée passe devant un objet seulement posé
  }
  const r = duRaid(l, LIGNES, SOUS); r.ou = lieuxPour(r.objectifs.length ? r.objectifs : r.sous)[0]; memo = { an: S.an, c, n, r }; return r;
}
const tous = r => [...r.objectifs, ...r.sous], vu = r => tous(r).find(x => x.id === S.ramasse);
// Deux objets du jeu portent parfois le même nom court : on écrit alors le nom entier.
const nomme = (x, l) => l.some(y => y.id !== x.id && objet(y.id).c === objet(x.id).c) ? objet(x.id).n : objet(x.id).c;
const raison = (l, seul = "Pour ") => l.length === 1 ? seul + l[0][0] : `${l.slice(0, 2).map(([nom, n]) => `${n} pour ${nom}`).join(", ")}${l.length > 2 ? `, ${somme(l.slice(2).map(x => ({ n: x[1] })))} pour le reste` : ""}`;
const passe = nom => S.plan.arrets.find(a => a.nom === nom)?.quetes.length || 0;
export function liste() {
  const c = carte(), r = selection(c), l = tous(r), { ou } = r, la = vu(r), but = r.objectifs.length ? "un objet de ta liste" : "un objet facile à vendre";
  const ligne = x => { const m = x.l[0]; return `<li><button class="l-rangee ligne-r" data-a="ramasse" data-v="${x.id}" aria-pressed="${x.id === la?.id}">${obj(x.id)}<span><b>${x.manque ? `${x.manque} ` : ""}${e(nomme(x, l))}</b><small>${x.manque ? e(raison(x.pour)) + (x.puis ? `<i>Plus tard ${x.puis.manque}${x.puis.pour.length > 1 ? " :" : ""} ${e(raison(x.puis.pour, "pour "))}</i>` : "") : `${mil(x.prix)} la case`}</small></span><span class="combien">${enCaisse(x.id) ? `<b>${pct(m.s)}</b><small>${e(m.nom)}</small>` : `<b class="non">Pas mesuré</b><small>${m.poses ? "Posé, " : ""}${e(m.nom)}</small>`}</span></button></li>`; };
  const bloc = (t, l) => l.length ? `<h2 class="l-titre">${t}</h2><ul>${[...l].sort((a, b) => (b.l[0].nom === ou?.nom) - (a.l[0].nom === ou?.nom)).map(ligne).join("")}</ul>` : ""; // ce qui tombe surtout dans le lieu du titre passe devant
  const noms = ou ? ou.objets.filter(x => !ou.s || enCaisse(x.id)).slice(0, 2).map(x => e(nomme(x, l))).join(" ou ") : "", quetes = ou && passe(ou.nom);
  return `<h1>${ou ? S.page === "raid" ? `Fouille ${e(ou.nom)}` : `Sur ${e(court(c))}, fouille ${e(ou.nom)}` : l.length ? `Sur ${e(c.nom)}, prends ça` : `Rien à chercher sur ${e(c.nom)}`}</h1><p class="r-sous">${!l.length ? "Ramasse seulement ce qui vaut plus de 8 000 ₽ la case." : !ou ? "" : `${ou.s ? `<b>${pct(ou.s)} de chances</b> d'y trouver ${but} en ouvrant toutes les caisses, surtout ${noms}.` : `${noms} peut y être posé. Personne n'a mesuré cette chance.`}${quetes ? ` Tu y passes déjà pour ${pl(quetes, "quête")}.` : ""}`}</p>
    ${bloc("Il te manque maintenant", r.objectifs.filter(x => x.vite))}${bloc("Il te manque pour plus tard", r.objectifs.filter(x => !x.vite))}${bloc("Sous-cotés, petits et faciles à vendre", r.sous)}
    <div class="toujours">${r.toujours.length ? `<p><b>Rares, à prendre toujours</b> ${r.toujours.slice(0, 4).map(x => e(objet(x.id).c)).join(", ")}</p>` : ""}${l.length ? `<p><b>Laisse</b> ce qui vaut moins de 8 000 ₽ la case.</p>` : ""}</div>`;
}
// La même chose en une phrase : où fouiller, avec quelle chance, et qui t'y attend.
export function phrase() {
  const c = carte(), r = selection(c), l = tous(r), { ou } = r, x = vu(r), la = S.page === "raid", autres = x && Raid.lien("ramasse", x.id, "Tout ce qu'il te manque");
  if (x) { const m = x.l[0]; return { titre: `Cherche ${nomme(x, l)}`, dit: `<p>${enCaisse(x.id) ? `${pct(m.s)} de chances` : "Il peut être posé"} à ${e(m.nom)}.</p>${Raid.puis(Raid.lien("tr-voir", `${c.id}|${x.id}`, "Voir tous ses lieux"), autres)}` }; }
  if (!ou) return { titre: l.length ? `Prends ça sur ${court(c)}` : `Rien à chercher sur ${court(c)}`, dit: l.length ? "" : "<p>Ramasse seulement ce qui vaut plus de 8 000 ₽ la case.</p>" };
  const [b] = perils([ou.p]), n = passe(ou.nom);
  return { titre: la ? `Fouille ${ou.nom}` : `Sur ${court(c)}, fouille ${ou.nom}`, dit: `<p>${ou.s ? `${pct(ou.s)} de chances d'y trouver un objet utile` : "Un objet utile peut y être posé"}${n ? `.<br>Tu y passes déjà pour ${pl(n, "quête")}` : ""}.</p>${b ? `<p class="rouge">${e(b.b.nom)} peut y être, ${pct(b.b.chance * (b.z.chance ?? 1))}.</p>` : ""}${la ? Raid.puis(Raid.lien("route", "", "Voir une route prête")) : ""}` };
}
// Les caisses à ouvrir et les endroits où l'objet est posé, sans ce qui est derrière une porte dont tu n'as pas la clé.
function endroits(l) {
  const c = carte().id, r = selection(), x = vu(r); l ||= x ? coins(c, x.id).map(y => [x.id, y]) : (r.ou?.objets || []).map(y => [y.id, y.r]);
  return [...new Map(l.flatMap(([id, y]) => [...caissesDe(c, id, [y]), ...y.vus]).filter(p => !ferme(c, p)).map(p => [[p.x, p.y, p.z].join(), p])).values()];
}
// Le gros des caisses : l'étiquette s'y accroche, jamais à un point isolé.
const groupe = l => l.map(p => l.filter(q => C.dist(p, q) < 40)).sort((a, b) => b.length - a.length)[0] || [];
// Rien de choisi : ce qu'il faut ouvrir dans le lieu conseillé. Un objet choisi : ses lieux, et une étiquette sur le meilleur, qui ouvre « Trouver un objet ».
export function poses() {
  const c = carte(), r = selection(c), x = vu(r), ou = x ? x.l[0] : r.ou, pts = endroits(); if (!ou) return []; const haut = groupe(x ? endroits([[x.id, ou]]) : pts).sort((a, b) => surImage(c.id, a)[1] - surImage(c.id, b)[1])[0] || ou.p;
  return [{ p: haut, prio: 99, fixe: true, ...(x && { a: "tr-voir", v: `${c.id}|${x.id}` }), nom: `${x ? e(objet(x.id).c) + ", " : ""}${e(ou.nom)}`, c: "gros-lieu", h: `${x ? obj(x.id) : ""}<span><b>${e(ou.nom)}</b></span>` }, ...pts.map(p => ({ p, prio: 50, fixe: true, c: "pt pm", nom: p.t ? typeContenant(p.t, 1) : "Il peut être posé ici", h: "<i></i>" }))];
}
export const vises = () => endroits();

let M = null;
// Les quatre premiers objets de la liste, posés en bas : ce que tu cherches se reconnaît à l'image.
function pied(r, l) { const la = vu(r); return [...l].sort((a, b) => (b.l[0].nom === r.ou?.nom) - (a.l[0].nom === r.ou?.nom)).slice(0, 4).map(x => `<button class="objet-pose" data-a="ramasse" data-v="${x.id}" aria-pressed="${x === la}">${obj(x.id)}<span><b>${e(nomme(x, l))}</b><small>${x.manque ? `Il t'en manque ${x.manque}` : `${mil(x.prix)} la case`}</small></span></button>`).join(""); }
function ecran(p, neuf) {
  const c = carte(), r = selection(c), l = tous(r), scene = lieu({ c: "r-ramasser", vue: `<div class="r-carte"></div>`, ...phrase(), actes: `<button class="l-btn l-second" data-a="choix-carte">Changer de carte</button>`, pied: pied(r, l), detail: `<div class="r-liste">${liste()}</div>` });
  if (neuf || !M || !$(".r-carte", p)) { p.innerHTML = scene; M = new Carte($(".r-carte", p)); } else relieu(p, scene);
  const u = parseFloat(getComputedStyle(document.documentElement).fontSize); M.libre = [0, 0, innerWidth < 1400 ? 5 * u : 0, 0]; M.air = [9 * u, 8 * u, 5 * u, 8 * u];
  M.montrer(c.id); M.lieux = c.lieux; M.poser(poses()); M.viser(vises(), { max: S.ramasse ? 1.1 : .8, doux: !neuf });
}
export const vues = { "butin/ramasser": ecran };
export const actions = { ramasse: v => { S.ramasse = S.ramasse === v ? null : v; rendre(); if (S.page === "raid") Raid.recadrer(); } };
