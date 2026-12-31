// À ramasser : ce qui vaut le détour sur ta carte. D'abord ce qu'il te manque, puis le petit, cher et fréquent. La même liste dans Butin et en raid.
import { e, pl } from "../outils.js"; import * as C from "../cerveau.js";
import { S, $, obj, objet, carte, besoins, rendre } from "./demo.js"; import { Carte } from "./carte.js"; import { releve } from "./points.js"; import { surCarte } from "./butin.js"; import { enMain } from "./tri.js"; import { duRaid } from "./conseil.js"; import * as Raid from "./raid.js"; import { connue, court } from "./quetes.js";

const LIGNES = 8, SOUS = 3, parCase = id => objet(id).p / (objet(id).l * objet(id).h), PROCHE = b => b.quand < 2;
export const mil = n => Math.round(n / 1e3).toLocaleString("fr-FR").replace(/\s/g, "\u00a0") + "\u00a0000\u00a0₽";
const nomDe = (c, i) => S.D.loot[c.id]?.[i]?.nom || "";
let memo = {};
export function selection(c = carte()) {
  const n = releve(c.id).length; if (memo.an === S.an && memo.c === c && memo.n === n) return memo.r;
  const la = surCarte(c.id), l = [];
  for (const [id, x] of la) {
    const o = objet(id); if (!S.C.objets[id] || o.f === "cles" || o.f === "armes") continue;
    const b = besoins(id).tous.filter(PROCHE), veut = b.reduce((s, y) => s + y.n, 0), manque = veut - enMain(id, veut, y => y.b && PROCHE(y.b)), un = b.find(y => y.fir) || b[0];
    l.push({ id, ...x, manque: Math.max(0, manque), pour: un && (un.q?.nom || `${un.s.n} niveau ${un.niv}`), vite: b.some(y => !y.quand), fir: b.some(y => y.fir), prix: parCase(id), carteAcces: /keycard|access card/i.test(o.n) });
  }
  const r = duRaid(l, LIGNES, SOUS); memo = { an: S.an, c, n, r }; return r;
}
const pointsDe = (c, id) => releve(c.id).filter(p => p.ids?.includes(id));
// Le lieu où tes objets ont le plus de chances de tomber. À chance proche, celui où tes quêtes t'emmènent déjà.
function meilleurLieu(c, l) {
  const s = new Map(), passe = new Map(S.plan.arrets.filter(a => a.nom).map(a => [a.nom, a.quetes.length]));
  for (const x of l) for (const p of pointsDe(c, x.id)) { const n = nomDe(c, p.lieu); if (n) s.set(n, (s.get(n) || 0) + (x.manque ? 2 : 1) / p.n / x.chance); }
  const [nom] = [...s].map(([n, v]) => [n, v * (passe.has(n) ? 1.5 : 1)]).sort((a, b) => b[1] - a[1])[0] || []; return nom && { nom, quetes: passe.get(nom) || 0 };
}
const tous = r => [...r.objectifs, ...r.sous], vu = r => tous(r).find(x => x.id === S.ramasse);
// Deux objets du jeu portent parfois le même nom court : on écrit alors le nom entier.
const nomme = (x, l) => l.some(y => y !== x && objet(y.id).c === objet(x.id).c) ? objet(x.id).n : objet(x.id).c;
export function liste() {
  const c = carte(), r = selection(c), l = tous(r), ou = meilleurLieu(c, l), la = vu(r);
  const la1 = new Map(l.map(x => [x.id, ou ? pointsDe(c, x.id).filter(p => nomDe(c, p.lieu) === ou.nom).length : 0]));
  const ligne = x => { const ici = la1.get(x.id); return `<li><button class="ligne-r" data-a="ramasse" data-v="${x.id}" aria-pressed="${x === la}">${obj(x.id)}<span><b>${e(nomme(x, l))}</b><small>${x.manque ? `Il t'en manque ${x.manque}, ${e(x.pour)}` : `${mil(x.prix)} la case`}</small></span><span class="combien">${ou ? `<b class="${ici ? "" : "non"}">${ici ? `${ici} à ${e(ou.nom)}` : "Ailleurs"}</b><small>${ici === x.n ? "nulle part ailleurs" : ici ? `${x.n} en tout` : pl(x.n, "endroit")}</small>` : `<b>${pl(x.n, "endroit")}</b>`}</span></button></li>`; };
  const bloc = (t, l) => l.length ? `<h2>${t}</h2><ul>${[...l].sort((a, b) => la1.get(b.id) - la1.get(a.id)).map(ligne).join("")}</ul>` : ""; // le titre dit où fouiller : ce qui y tombe le plus passe devant
  return `<h1>${ou ? S.page === "raid" ? `Fouille ${e(ou.nom)}` : `Sur ${e(court(c))}, fouille ${e(ou.nom)}` : l.length ? `Sur ${e(c.nom)}, prends ça` : `Rien à chercher sur ${e(c.nom)}`}</h1><p class="sous">${!l.length ? "Ramasse seulement ce qui vaut plus de 8 000 ₽ la case." : ou?.quetes ? `Tu y passes déjà pour ${pl(ou.quetes, "quête")}.` : ou ? "C'est là que tes objets tombent le plus souvent." : ""}</p>
    ${bloc("Pour tes objectifs", r.objectifs)}${bloc("Sous-cotés, petits et faciles à vendre", r.sous)}
    <div class="toujours">${r.toujours.length ? `<p><b>Rares, à prendre toujours</b> ${r.toujours.slice(0, 6).map(x => e(objet(x.id).c)).join(", ")}</p>` : ""}${l.length ? `<p><b>Laisse</b> ce qui vaut moins de 8 000 ₽ la case.</p>` : ""}</div>`;
}
// Rien de choisi : tout ce qui peut tomber dans le lieu conseillé. Un objet choisi : ses endroits, et une étiquette sur le lieu qui en a le plus.
export function poses() {
  const c = carte(), r = selection(c), l = tous(r), x = vu(r), pts = vises(), par = Map.groupBy(pts, p => nomDe(c, p.lieu)); par.delete("");
  const [nom, gros] = [...par].sort((a, b) => b[1].length - a[1].length)[0] || [], la = x ? [x] : l.map(y => [y, gros?.filter(p => p.ids.includes(y.id)).length || 0]).filter(y => y[1]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(y => y[0]), haut = gros && [...gros].sort((a, b) => (b.y || 0) - (a.y || 0) || b.z - a.z)[0];
  return [...(gros ? [{ p: haut, prio: 99, fixe: true, ...(x && { a: "chercher", v: `${c.id}|${x.id}` }), nom: `${x ? e(objet(x.id).c) + ", " : ""}${e(nom)}`, c: "gros-lieu", h: `${la.map(y => obj(y.id)).join("")}<span><b>${e(nom)}</b>${pl(gros.length, "endroit possible", "endroits possibles")}</span>` }] : []), ...pts.map(p => ({ p, prio: 50, fixe: true, c: "pt pm", nom: "Il peut être ici", h: "<i></i>" }))];
}
export function vises() {
  const c = carte(), r = selection(c), x = vu(r); if (x) return pointsDe(c, x.id);
  const l = tous(r), ou = meilleurLieu(c, l); return ou ? releve(c.id).filter(p => nomDe(c, p.lieu) === ou.nom && l.some(y => p.ids?.includes(y.id))) : [];
}

let M = null;
function ecran(p, neuf) {
  const c = carte();
  if (neuf || !M) { p.innerHTML = `<div class="r-carte"></div><section class="r-liste" data-defile="ramasser"></section><nav class="r-cartes" aria-label="Changer de carte"></nav>`; M = new Carte($(".r-carte", p)); M.gene = () => document.querySelectorAll("#page :is(.r-liste, .r-cartes)"); }
  $(".r-liste", p).innerHTML = liste(); $(".r-cartes", p).innerHTML = S.rang.filter(r => connue(r.carte)).map(r => `<button data-a="carte" data-v="${r.carte.id}" ${r.carte === c ? 'aria-current="true"' : ""}>${e(court(r.carte))}</button>`).join("");
  const r = parseFloat(getComputedStyle(document.documentElement).fontSize), large = innerWidth > 1100; M.libre = large ? [9 * r, 2 * r, 10 * r, 74 * r] : [15 * r, 2 * r, $(".r-liste", p).offsetHeight, 2 * r]; M.air = large ? [32 * r, 8 * r, 6 * r, 6 * r] : [9 * r, 6 * r, 3 * r, 6 * r];
  M.montrer(c.id); M.lieux = c.lieux; M.poser(poses()); M.viser(vises(), { max: S.ramasse ? 1.1 : .8, doux: !neuf });
}
export const vues = { "butin/ramasser": ecran };
export const actions = { ramasse: v => { S.ramasse = S.ramasse === v ? null : v; rendre(); if (S.page === "raid") Raid.recadrer(); } };
