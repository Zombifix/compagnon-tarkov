// Le trajet du raid : la tête du vendeur, ce que tu y fais et où. Un trait donne l'ordre, un cercle dit « quelque part ici », le rouge dit qui t'attend.
import { e, ic, pl } from "../outils.js"; import * as C from "../cerveau.js"; import { S, obj, objet, tete, carte } from "./demo.js";
import { fleches, trait, rond, parMetre, aire } from "./carte.js"; import { conseil, geste, materiel } from "./briefing.js"; import { court as nomCourt } from "./quetes.js"; import * as Filtres from "./filtres.js"; import { etapes } from "./missions.js";
import { court, sur, taches, vraisBoss } from "./raid.js"; import { mot, planches, montrerPhoto } from "./fiche.js"; import * as Volet from "./volet.js"; import { arret, ligne } from "./ligne.js"; import { nomImage, photosIci } from "./panorama.js";

// Le trajet indique un ordre de visite. Il n'est pas calculé sur un réseau de chemins.
export const parcours = () => S.trace.arrets;
export const chances = n => { const d = Math.round(n * 10); return n >= .95 ? "toujours là" : d >= 1 ? `${pl(d, "chance")} sur 10` : "rare"; };
const payer = s => s.untar ? s.courte?.split(", ")[1] || "tenue par l'UNTAR" : sur(s) ? "toujours ouverte" : (s.courte || "à vérifier en jeu").replace(/^\p{Lu}(?=\p{Ll})|^À/u, l => l.toLowerCase());
const ici = t => t.lieux || [], flou = a => a.taches.filter(t => t.o.type !== "shoot" && t.o.n === 1 && ici(t).length > 1); // un seul de ces points est le bon
const rang = (l, a, q) => { const x = l.filter(b => b.quetes.includes(q)); return x.length > 1 ? `${x.indexOf(a) + 1} sur ${x.length}` : ""; };
function etiquette(l, a) { // la phrase dit quoi faire : ici, seulement où
  const f = flou(a)[0], r = a.quetes.length === 1 && rang(l, a, a.quetes[0]);
  return `<b><strong>${lieuDe(a)}</strong>${f ? `<small>${ici(f).length} coins possibles</small>` : r ? `<small>${r}</small>` : ""}</b><i>${l.indexOf(a) + 1}</i>`;
}
// Le boss qui traîne près de ta route, deux au plus.
export const perils = l => vraisBoss(carte()).filter(b => b.chance >= .15).flatMap(b => b.zones.filter(z => l.some((a, i) => C.distSegment(z, l[i - 1] || a, a) < C.taille(carte()) * .11)).slice(0, 1).map(z => ({ b, z }))).sort((a, b) => b.b.chance - a.b.chance).slice(0, 2);
export const poseSortie = s => ({ p: s, prio: 96, nom: e(s.nom), fixe: true, a: "sortie-guide", v: s.id, c: "jalon fin", h: `<b><strong>${e(court(s.nom).replace(/ V-Ex$/, ""))}</strong><small>${e(payer(s).replace(/^./, m => m.toUpperCase()))}</small></b><i>${ic("sortie")}</i>` });
// Le nom du boss se pose au bord de son cercle, du côté où tu ne passes pas.
const rayon = () => Math.min(45, C.taille(carte()) * .055), bord = (z, l) => Array.from({ length: 12 }, (_, i) => ({ ...z, x: z.x + rayon() * Math.cos(i * Math.PI / 6), z: z.z + rayon() * Math.sin(i * Math.PI / 6) })).map(p => ({ p, d: Math.min(...l.map(a => C.dist(a, p))) })).sort((a, b) => b.d - a.d)[0].p;
export const posesPerils = (l, arrets) => l.map(({ b, z }) => ({ p: bord(z, arrets), prio: 50, nom: e(b.nom), a: "danger", v: b.id + (b.variante || "") + b.zones.indexOf(z), c: "jalon peril", h: `<b><strong>${e(b.nom)}</strong><small>${Math.round(b.chance * (z.chance ?? 1) * 100)} %</small></b><i>${ic("boss")}</i>` })), traitsPerils = l => l.map(({ z }) => rond(S.carte, z, rayon() * parMetre(S.carte), "peril")).join("");
export const couche = {
  nom: "Trajet",
  poses() {
    if (S.choisirDepart) return Filtres.reperes();
    const l = parcours(), s = S.trace.sortie, chemin = couche.chemin();
    return [...Filtres.reperes(), ...l.flatMap((a, i) => a.taches.length ? [{ p: a, prio: S.arret === i && S.pres ? 110 : 90 - i, nom: e(Filtres.lieu(a)), fixe: true, a: "jalon", v: i, c: "jalon" + (S.arret === i ? " actif" : ""), h: etiquette(l, a) }] : []),
      ...(s ? [poseSortie(s)] : []), ...posesPerils(perils(chemin), chemin)];
  },
  chemin: () => S.choisirDepart ? [] : [S.trace.depart, ...parcours(), S.trace.sortie].filter(Boolean),
  traits() {
    if (S.choisirDepart) return "";
    const chemin = couche.chemin(), s = S.trace.sortie, l = s ? chemin.slice(0, -1) : chemin, m = parMetre(S.carte), t = (p, c) => trait(S.carte, p, "liaison sous") + trait(S.carte, p, "liaison " + c);
    const mines = carte().mines.filter(m => m.zone.some(([x, z]) => chemin.some((p, i) => i && C.distSegment({ x, z }, chemin[i - 1], p) < rayon())));
    return mines.map(m => aire(S.carte, m.zone, "mine")).join("") + traitsPerils(perils(chemin)) + (l.length > 1 ? t(l, "") + fleches(S.carte, l) : "") + (s && l.length ? t([l.at(-1), s], "exfil") : "")
      + parcours().flatMap(a => flou(a).map(t => { const p = C.milieu(ici(t)); return rond(S.carte, p, (Math.max(...ici(t).map(q => C.dist(p, q))) + 10) * m, "flou") + ici(t).map(q => rond(S.carte, q, 2.2 * m, "grain")).join(""); })).join("");
  },
  fiche: () => "",
};
// De près, dans le coin de la carte : la photo de ce que tu cherches, la consigne du jeu, et le wiki pour aller plus loin.
const vue = () => { const a = parcours()[S.arret] || parcours()[0], l = taches(a); return { a, l, t: l[S.tache] || l[0], lieu: { ...a, carte: S.carte } }; };
const anglais = /^(Locate|Find|Place|Stash|Eliminate|Mark|Obtain|Install|Plant|Hand|Survive|Kill)\b/;
function carton() {
  const { l, t, lieu } = vue(), { q, o } = t;
  return `${l.length > 1 ? `<ul class="g-taches">${l.map((x, i) => `<li><button data-a="tache-vue" data-v="${i}" aria-pressed="${x === t}">${tete(x.q.vendeur)}${e(geste(x.o))}</button></li>`).join("")}</ul>` : ""}${planches(q, o, lieu)}
    <p>${e([anglais.test(o.texte) ? geste(o) : o.texte, mot(q, o)].filter(Boolean).map(x => x.replace(/\.?$/, ".")).join(" "))}</p>${q.wiki ? `<a href="${e(q.wiki)}#Guide" data-titre="${e(q.nom)}" target="_blank" rel="noopener">Plus de détails sur le wiki</a>` : ""}`;
}
export function photo() { // la photo suit l'arrêt ; de loin, celle du premier se prépare
  if (S.lentille !== "guide" || !parcours().length) return; const { t, lieu } = vue(); if (!t) return;
  if (S.pres) montrerPhoto(t.q, t.o, lieu); else if (t.q.wiki) Volet.preparer(t.q.wiki + "#Guide", photosIci(t.q, carte(), t.o).map(nomImage));
}
export function titre() {
  const n = parcours().length;
  return `<h1>${e(nomCourt(carte()))}, ${pl(n, "arrêt")}</h1>${Filtres.ecarts()}${S.etat.filtres.quetes ? etapes().filter(x => x[3] === carte().id).map(x => `<p class="or">Pour le chapitre ${e(x[1])}, ${e(x[4].replace(/^./, m => m.toLowerCase()))}.</p>`).join("") : ""}`;
}
export const outils = () => S.pres ? `<button class="l-lien" data-a="recentrer">Tout le trajet</button>` : `<button class="or" data-a="lentille" data-v="butin">Fouiller en route</button><button data-a="lentille" data-v="sorties">Autres sorties</button><button data-a="lentille" data-v="quetes">Tout voir</button><button data-a="lentille" data-v="boss">Dangers</button><button data-a="lentille" data-v="cles">Clés</button>${S.etat.filtres.quetes ? S.plan.options.slice(0, 2).map(o => `<button data-a="points-possibles" data-v="${o.t.o.id}">${e(o.t.q.nom)}, autre lieu</button>`).join("") : ""}`;
const prises = () => { const l = S.materielRaid; return l.length ? `<ul class="g-prends">${l.map(m => `<li>${obj(m.id)}${m.n > 1 && m.n < 30 ? `${m.n} ` : ""}${m.quoi === "cle" ? "Clé " : ""}${e(objet(m.id).c)}</li>`).join("")}</ul>` : ""; };
// Toucher le nom d'une quête mène à ce que tu fais pour elle ; de loin, il dit aussi quoi emporter.
const prends = q => { const x = S.plan.materiel.filter(m => m.quoi === "cle" ? S.plan.arrets.some(a => a.taches.some(t => t.q === q && (t.cles || []).some(g => g.includes(m.id)))) : m.pour.includes(q)); return x.length > 1 ? `, prends ${x.length} objets` : x[0] ? `, prends ${x[0].quoi === "cle" ? "la clé " : x[0].n > 1 && x[0].n < 30 ? `${x[0].n} ` : ""}${objet(x[0].id).c}` : ""; };
const pourQui = (l, a) => a.quetes.map(q => { const r = rang(l, a, q); return `<button class="g-qui" data-a="guide-quete" data-v="${q.id}">${tete(q.vendeur)}<span>${e(q.nom.replace(/ \[.*\]$/, ""))}${r ? `, ${r}` : ""}${S.pres ? "" : e(prends(q))}</span></button>`; }).join("");
const lieuDe = a => e(Filtres.lieu(a));
const suite = (l, i, s) => `<div class="l-actes">${i + 1 < l.length ? `<button class="l-btn" data-a="jalon" data-v="${i + 1}">Arrêt suivant</button>` : s ? `<button class="l-btn" data-a="sortie-guide" data-v="${s.id}">Voir la sortie</button>` : ""}</div>`;
function ouvert(l, i, s) {
  const a = l[i], t = taches(a)[S.tache] || a.taches[0], id = materiel(t.o), aide = conseil(t), g = [...new Set(taches(a).map(t => geste(t.o)))];
  return `<div class="l-plaque l-j g-ici"><div class="l-duo"><div><h3>${e(g[0])}${g.length > 1 ? ` et ${pl(g.length - 1, "autre chose", "autres choses")}` : ""}</h3><small>${[lieuDe(a), e(a.etage || "")].filter(Boolean).join(", ")}</small></div>${id ? obj(id) : ""}</div>${pourQui(l, a)}${/^Ouvre la fiche/.test(aide) ? "" : `<p><b>${e(aide)}</b></p>`}${carton()}
    ${suite(l, i, s)}</div>`;
}
export function barre() {
  const l = parcours(), s = S.trace.sortie, p = prises();
  return ligne([...(p ? [arret("option", "0", "Prends avant de partir", "", { plus: p })] : []), ...l.map((a, i) => {
    const g = [...new Set(taches(a).map(t => geste(t.o)))], bonus = Filtres.liens(a);
    const att = S.pres && i === S.arret ? 'aria-current="step"' : "";
    if (att && g.length) return arret("faire", i + 1, "", "", { att, plus: ouvert(l, i, s) + bonus });
    return arret("faire", i + 1, lieuDe(a), e(g.join(" · ")), { att, geste: `data-a="jalon" data-v="${i}"`, plus: pourQui(l, a) + bonus + (att ? suite(l, i, s) : "") });
  }), ...(s ? [arret("sortie", ic("sortie"), `Sors par ${e(court(s.nom).replace(/ V-Ex$/, ""))}`, e(payer(s)).replace(/^./, m => m.toUpperCase()), { geste: `data-a="sortie-guide" data-v="${s.id}"` })] : [arret("sortie", ic("sortie"), "Vérifie ta sortie en jeu")])], "g-ligne");
}
