// Le trajet du raid : la tête du vendeur, ce que tu y fais et où. Un trait donne l'ordre, un cercle dit « quelque part ici », le rouge dit qui t'attend.
import { e, ic, pl } from "../outils.js"; import * as C from "../cerveau.js"; import { S, obj, objet, tete, carte } from "./demo.js";
import { fleches, trait, rond, parMetre } from "./carte.js"; import { conseil, geste, materiel } from "./briefing.js"; import { court as nomCourt } from "./quetes.js"; import { quetesDe } from "./liste.js"; import { etapes } from "./missions.js";
import { court, fermee, nomDe, sur, taches, vraisBoss } from "./raid.js"; import { mot, planches, montrerPhoto } from "./fiche.js"; import * as Volet from "./volet.js"; import { nomImage, photosIci } from "./panorama.js";

// Le trajet indique un ordre de visite. Il n'est pas calculé sur un réseau de chemins.
export const parcours = () => S.inverse ? [...S.plan.arrets].reverse() : S.plan.arrets;
export const extraction = l => !S.inverse && !S.plan.options.length && S.tour.sortie && !fermee(S.tour.sortie) ? S.tour.sortie : C.sortieDepuis(carte(), S.etat, l.at(-1), { sortie: S.sortie })?.s;
export const chances = n => { const d = Math.round(n * 10); return n >= .95 ? "toujours là" : d >= 1 ? `${pl(d, "chance")} sur 10` : "rare"; };
const payer = s => s.untar ? s.courte?.split(", ")[1] || "tenue par l'UNTAR" : sur(s) ? "toujours ouverte" : (s.courte || "à vérifier en jeu").replace(/^\p{Lu}(?=\p{Ll})|^À/u, l => l.toLowerCase());
const NOMBRES = ["aucune", "une", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf"];
const ici = t => t.lieux || [], flou = a => a.taches.filter(t => t.o.type !== "shoot" && t.o.n === 1 && ici(t).length > 1); // un seul de ces points est le bon
const rang = (l, a, q) => { const x = l.filter(b => b.quetes.includes(q)); return x.length > 1 ? `${x.indexOf(a) + 1} sur ${x.length}` : ""; };
function etiquette(l, a) {
  const f = flou(a)[0], r = a.quetes.length === 1 && rang(l, a, a.quetes[0]), g = [...new Set(taches(a).map(t => r ? C.sansRang(geste(t.o)) : geste(t.o)))], debut = !S.pres && l.length > 1 && a === l[0];
  return `<b>${g.slice(0, g.length > 2 ? 1 : 2).map(x => `<strong>${e(x)}</strong>`).join("")}${g.length > 2 ? `<strong>et ${g.length - 1} autres choses</strong>` : ""}<small>${debut ? `<u>Commence par</u> ${e((a.nom || nomDe(a)).replace(/^Vers /, ""))}` : e(a.nom || nomDe(a))}${f ? `, <u>${ici(f).length} coins possibles</u>` : r ? `, <u>${r}</u>` : ""}</small></b><i>${tete(a.quetes[0].vendeur)}</i>`;
}
// Le boss qui traîne près de ta route, deux au plus.
export const perils = l => vraisBoss(carte()).filter(b => b.chance >= .15).flatMap(b => b.zones.filter(z => l.some(a => C.dist(z, a) < C.taille(carte()) * .11)).slice(0, 1).map(z => ({ b, z }))).sort((a, b) => b.b.chance - a.b.chance).slice(0, 2);
// Une clé qui bloque une quête et qui peut traîner à deux pas de ta route : un détour, jamais un arrêt.
function detour(l) {
  const c = carte(), D = C.taille(c), x = quetesDe(c).filter(x => x.cle).flatMap(x => C.grappes((S.A.cles[x.cle]?.pts || []).filter(p => p[0] === c.id).map(([, x, y, z]) => ({ x, y, z })), 12).map(g => { const p = C.milieu(g), a = [...l].sort((a, b) => C.dist(a, p) - C.dist(b, p))[0]; return { x, p, a, d: C.dist(a, p) }; })).filter(y => y.d < D * .09).sort((a, b) => a.d - b.d)[0]; return x;
}
export const poseSortie = s => ({ p: s, prio: 96, nom: e(s.nom), fixe: true, a: "sortie-guide", v: s.id, c: "jalon fin", h: `<b><strong>Sors ici</strong><small>${e(court(s.nom).replace(/ V-Ex$/, ""))}, ${e(payer(s))}</small></b><i>↓</i>` });
// Le nom du boss se pose au bord de son cercle, du côté où tu ne passes pas.
const RAYON = 45, bord = (z, l) => Array.from({ length: 12 }, (_, i) => ({ ...z, x: z.x + RAYON * Math.cos(i * Math.PI / 6), z: z.z + RAYON * Math.sin(i * Math.PI / 6) })).map(p => ({ p, d: Math.min(...l.map(a => C.dist(a, p))) })).sort((a, b) => b.d - a.d)[0].p;
export const posesPerils = (l, arrets) => l.map(({ b, z }) => ({ p: bord(z, arrets), prio: 50, nom: e(b.nom), a: "danger", v: b.id + (b.variante || "") + b.zones.indexOf(z), c: "jalon peril", h: `<b><strong>${e(b.nom)}</strong><small>${chances(b.chance)}</small></b><i>${ic("boss")}</i>` })), traitsPerils = l => l.map(({ z }) => rond(S.carte, z, RAYON * parMetre(S.carte), "peril")).join("");
export const couche = {
  nom: "Trajet",
  poses() {
    const l = parcours(), s = extraction(l), d = !S.pres && detour(l);
    return [...l.map((a, i) => ({ p: a, prio: S.arret === i && S.pres ? 110 : 90 - i, nom: e(a.nom || nomDe(a)), fixe: true, a: "jalon", v: i, c: "jalon" + (S.arret === i && S.pres ? " actif" : ""), h: etiquette(l, a) })),
      ...(s ? [poseSortie(s)] : []),
      ...(d ? [{ p: d.p, prio: 40, nom: e(objet(d.x.cle).n), fixe: true, a: "voir-objet", v: d.x.cle, c: "jalon peut-etre", h: `<b><strong>La clé ${e(objet(d.x.cle).c)}, peut-être</strong><small>Détour si tu veux, pour ${e(d.x.q.nom)}</small></b><i>${obj(d.x.cle)}</i>` }] : []),
      ...posesPerils(perils(l), s ? [...l, s] : l)];
  },
  chemin: () => [...parcours(), extraction(parcours())].filter(Boolean),
  traits() {
    const l = parcours(), s = extraction(l), d = !S.pres && detour(l), m = parMetre(S.carte), t = (p, c) => trait(S.carte, p, "liaison sous") + trait(S.carte, p, "liaison " + c);
    return traitsPerils(perils(l)) + (d ? trait(S.carte, [d.a, d.p], "liaison peut-etre") : "") + (l.length > 1 ? t(l, "") + l.slice(1).map((p, i) => fleches(S.carte, [l[i], p], C.dist(l[i], p) * m)).join("") : "") + (s ? t([l.at(-1), s], "exfil") : "")
      + l.flatMap(a => flou(a).map(t => { const p = C.milieu(ici(t)); return rond(S.carte, p, (Math.max(...ici(t).map(q => C.dist(p, q))) + 10) * m, "flou") + ici(t).map(q => rond(S.carte, q, 2.2 * m, "grain")).join(""); })).join("");
  },
  fiche: () => S.pres ? carton() : "",
};
// De près, dans le coin de la carte : la photo de ce que tu cherches, la consigne du jeu, et le wiki pour aller plus loin.
const vue = () => { const a = parcours()[S.arret] || parcours()[0], l = taches(a); return { a, l, t: l[S.tache] || l[0], lieu: { ...a, carte: S.carte } }; };
const anglais = /^(Locate|Find|Place|Stash|Eliminate|Mark|Obtain|Install|Plant|Hand|Survive|Kill)\b/;
function carton() {
  const { l, t, lieu } = vue(), { q, o } = t;
  return `${l.length > 1 ? `<ul class="g-taches">${l.map((x, i) => `<li><button data-a="tache-vue" data-v="${i}" aria-pressed="${x === t}">${tete(x.q.vendeur)}${e(geste(x.o))}</button></li>`).join("")}</ul>` : ""}${planches(q, o, lieu)}
    <h2>${e(q.nom)}</h2><p>${e([anglais.test(o.texte) ? geste(o) : o.texte, mot(q, o)].filter(Boolean).map(x => x.replace(/\.?$/, ".")).join(" "))}</p>${q.wiki ? `<a href="${e(q.wiki)}#Guide" data-titre="${e(q.nom)}" target="_blank" rel="noopener">Plus de détails sur le wiki</a>` : ""}`;
}
export function photo() { // la photo suit l'arrêt ; de loin, celle du premier se prépare
  if (S.lentille !== "guide" || !parcours().length) return; const { t, lieu } = vue();
  if (S.pres) montrerPhoto(t.q, t.o, lieu); else if (t.q.wiki) Volet.preparer(t.q.wiki + "#Guide", photosIci(t.q, carte(), t.o).map(nomImage));
}
export function titre() {
  const l = parcours(), n = S.plan.quetes.length, lieu = a => e((a.nom || nomDe(a).replace(/^Vers /, "")).replace(/\.$/, "")); if (S.pres) return "";
  return `<h1>${e(nomCourt(carte()))},<br>${NOMBRES[n] || n} quête${n > 1 ? "s" : ""}</h1><p>${l.length === 1 ? `Un seul arrêt, ${lieu(l[0])}.` : `Commence par ${lieu(l[0])}, finis par ${lieu(l.at(-1))}.`}</p>${etapes().filter(x => x[3] === carte().id).map(x => `<p class="or">Pour le chapitre ${e(x[1])}, ${e(x[4].replace(/^./, m => m.toLowerCase()))}.</p>`).join("")}`;
}
export const outils = () => S.pres ? "" : `<button class="or" data-a="lentille" data-v="butin">Fouiller en route</button><button data-a="lentille" data-v="sorties">Autres sorties</button><button data-a="lentille" data-v="quetes">Tout voir</button>${S.plan.arrets.length > 1 ? `<button data-a="inverser" aria-pressed="${!!S.inverse}">Dans l'autre sens</button>` : ""}${S.plan.options.slice(0, 2).map(o => `<button data-a="points-possibles" data-v="${o.t.o.id}">${e(o.t.q.nom)}, autre lieu</button>`).join("")}`;
// En bas : tes quêtes et où elles en sont ; de près, l'arrêt que tu regardes.
const prends = q => { const x = S.plan.materiel.filter(m => m.quoi === "cle" ? S.plan.arrets.some(a => a.taches.some(t => t.q === q && (t.cles || []).some(g => g.includes(m.id)))) : m.pour.includes(q)); return x.length > 1 ? `, prends ${x.length} objets` : x[0] ? `, prends ${x[0].quoi === "cle" ? "la clé " : x[0].n > 1 && x[0].n < 30 ? `${x[0].n} ` : ""}${objet(x[0].id).c}` : ""; };
export function barre() {
  const l = parcours(), s = extraction(l); if (!l[S.arret]) S.arret = 0;
  if (!S.pres) return `<div class="g-barre ${S.plan.quetes.length > 5 ? "serree" : ""}"><ul>${S.plan.quetes.map(q => `<li><button data-a="guide-quete" data-v="${q.id}">${tete(q.vendeur)}<p><b>${e(q.nom.replace(/ \[.*\]$/, ""))}</b><span>${pl(l.filter(a => a.quetes.includes(q)).length, "endroit")}${e(prends(q))}</span></p></button></li>`).join("")}</ul><button class="grand" data-a="raid-fini">Raid fini</button></div>`;
  const i = S.arret, a = l[i], t = a.taches[0], id = materiel(t.o), aide = conseil(t), g = [...new Set(taches(a).map(t => geste(t.o)))];
  return `<div class="g-barre pres"><i class="g-objet">${id ? obj(id) : tete(t.q.vendeur)}</i><p class="g-quoi"><b>${e(g[0])}${g.length > 1 ? ` et ${pl(g.length - 1, "autre chose", "autres choses")}` : ""}</b><span>${e([a.nom || nomDe(a), a.etage, a.quetes.map(q => q.nom).join(", ")].filter(Boolean).join(", "))}</span></p><p class="g-aide">${/^Ouvre la fiche/.test(aide) ? "" : e(aide)}</p>
    <button class="lien" data-a="recentrer">Tout le trajet</button>${i + 1 < l.length ? `<button class="grand" data-a="jalon" data-v="${i + 1}">Arrêt suivant</button>` : `<button class="grand" data-a="sortie-guide" data-v="${s?.id || ""}">Voir la sortie</button>`}</div>`;
}
