// Les cachettes : toutes sur la carte, et une route qui en enchaîne quelques-unes, d'une entrée à une sortie, loin des coins chauds.
import { e, ic } from "../outils.js"; import * as C from "../cerveau.js"; import * as Plan from "../plan.js";
import { S, carte } from "./demo.js"; import { trait, fleches, rond } from "./carte.js"; import * as Raid from "./raid.js";
const TAILLES = [6, 10, 16], points = new Map(), cle = p => `${p.x}_${p.z}`;
export const toutes = (id = S.carte) => { if (!points.has(id)) points.set(id, (S.caches[id] || []).map(([x, y, z, b]) => ({ x, y, z, baril: !!b, id: `${x}_${z}` }))); return points.get(id); };
const E = () => S.caches1?.carte === S.carte ? S.caches1 : (S.caches1 = { carte: S.carte, max: S.caches1?.max || 10, depart: null, choisir: false, etape: 0, faites: {}, vue: null }); // ce raid-ci : l'entrée, la longueur, ce qui est fouillé
export const remettre = () => { S.caches1 = S.caches1 && { max: S.caches1.max }; };
export function route() { // refaite seulement quand quelque chose qui la change a bougé
  const x = E(), sig = [S.carte, S.tour.sortie?.id, x.max, x.depart && cle(x.depart), S.etat.envies.boss, S.etat.hostile, S.etat.groupe, JSON.stringify(S.etat.fermees), S.etat.raids.length].join(); if (x.sig !== sig) { x.sig = sig; x.r = toutes().length ? C.routeCachettes({ ...carte(), sorties: S.tour.sortie ? [{ ...S.tour.sortie, coop: false }] : [] }, S.etat, toutes(), { max: x.max, depart: x.depart, lieux: S.D.loot[S.carte] }) : null; x.lignes = null; x.etape = 0; while (x.r?.arrets[x.etape] && x.faites[x.r.arrets[x.etape].id]) x.etape++; } return x.r;
}
const nom = p => { const l = carte().lieux.map(l => ({ n: l.nom, d: C.dist(l, p) })).sort((a, b) => a.d - b.d)[0]; return !l ? carte().nom : l.d < 45 ? l.n : `Vers ${l.n}`; }, suivante = () => route()?.arrets[E().etape], vue = () => toutes().find(p => p.id === E().vue);
export const centre = () => E().choisir ? null : vue() || suivante() || route()?.sortie;
export const cadre = () => { const r = route(); return E().choisir ? C.entrees(carte()) : r ? [r.depart, ...r.arrets, r.sortie] : toutes(); };
export const finie = () => existe() && !!route() && !E().choisir && !vue() && !suivante();
export const existe = () => toutes().length > 0;

export function poses() {
  const x = E(), r = route(), la = vue() || suivante(); if (x.choisir) return C.entrees(carte()).map(p => ({ p, prio: 50, a: "cache-depart", v: cle(p), nom: "Entrée, " + nom(p), c: "entree", h: `${ic("depart")}<b>${e(nom(p))}</b>` }));
  const dans = new Set(r?.arrets.map(p => p.id)); return [...toutes().map(p => ({ p, prio: p === la ? 99 : dans.has(p.id) ? 60 : 10, fixe: p === la, a: "cache", v: p.id, nom: p.baril ? "Baril enterré" : "Cachette au sol", c: "pt cache-sol " + (p === la ? "la" : x.faites[p.id] ? "vide" : dans.has(p.id) ? "route" : "hors"), h: ic(x.faites[p.id] ? "fait" : "cachette") })),
    ...(r ? [{ p: r.depart, prio: 97, a: "cache-entrees", v: "", nom: "Ton entrée", c: "entree", h: `${ic("depart")}<b>Entrée</b>` }, { p: r.sortie, prio: 98, fixe: !la, a: "cache-sortie", v: "", nom: r.sortie.nom, c: "sortie" + (r.sortie.untar ? " onu" : "") + (la ? "" : " la"), h: `${ic("sortie")}<b>${e(Raid.court(r.sortie.nom))}</b>` }] : [])];
}
export function traits() {
  const x = E(), r = route(); if (!r) return ""; tracer(); const m = r.chauds.map(z => rond(S.carte, { ...z, y: undefined }, z.r * Raid.metre(), "brulant")).join(""); if (x.choisir) return m;
  return m + (x.lignes || []).map((l, i) => trait(S.carte, l, "ombre") + trait(S.carte, l, i < x.etape ? "fait" : i === x.etape ? "va" : "suite") + (i === x.etape ? fleches(S.carte, l) : "")).join("");
}
async function tracer() { // le vrai chemin à pied, qui contourne aussi les coins chauds
  const x = E(), r = x.r; if (x.lignes) return; const l = [r.depart, ...r.arrets, r.sortie]; x.lignes = []; const c = carte(), t = await Promise.all(l.slice(1).map((p, i) => Plan.chemin(c, l[i], p, r.chauds))); if (x.r !== r || S.caches1 !== x) return; x.lignes = t.map(t => t.l); x.metres = t.map(t => t.m); if (S.page === "raid" && S.lentille === "cachettes") Raid.retracer();
}
const loin = m => m >= 950 ? (m / 1000).toFixed(1).replace(".", ",") + " km" : `${Math.max(10, Math.round(m / 10) * 10)} m`;
export const outils = () => !existe() ? "" : E().choisir ? `<button data-a="cache-entrees" aria-pressed="true">${ic("depart")}Touche ton entrée${ic("croix")}</button>` : `<button data-a="cache-entrees">${ic("depart")}J'arrive d'ailleurs</button><div class="sortes" role="group" aria-label="Combien de cachettes">${TAILLES.map(n => `<button data-a="cache-max" data-v="${n}" aria-pressed="${E().max === n}">${n}${n === E().max ? " cachettes" : ""}</button>`).join("")}</div>`;
export function fiche() {
  if (!existe()) return `<div class="corps haut"><p class="rien">Pas de cachette connue sur cette carte.</p></div>`; const x = E(), r = route(); if (!r) return `<div class="corps haut"><p class="rien">Aucune sortie ouverte : je ne peux pas tracer de route.</p></div>`;
  if (x.choisir) return `<div class="corps haut"><h2>Par où es-tu arrivé ?</h2><p class="lis">Touche ton entrée sur la carte. Je refais la route depuis là.</p></div>`;
  const s = suivante(), p = vue() || s, i = r.arrets.indexOf(p); if (!p) return Raid.ficheSortie(r.sortie, true);
  const avant = i === x.etape ? (i ? r.arrets[i - 1] : r.depart) : null, m = x.metres?.[i], reste = r.arrets.length - x.etape, total = x.metres?.slice(x.etape).reduce((t, m) => t + m, 0), chaud = r.chauds.find(z => C.dist(z, p) < z.r), libre = i < 0;
  return Raid.tete1({ ...p, nom: `${nom(p)}` }, x.faites[p.id] ? "Déjà fouillée" : libre ? "Hors de ta route" : i === x.etape ? (i ? `Ensuite, encore ${reste}` : "Commence ici") : "Plus loin sur ta route") + `<div class="corps"><div class="point-la"><p class="quoi">${ic("cachette")}<b>${p.baril ? "Baril enterré" : "Cachette au sol"}</b>${avant && m ? `<em>${loin(m)}</em>` : ""}</p><p class="lis">${avant && !i && m < 25 ? "Juste à côté de ton entrée. " : avant ? `Pars vers ${Plan.cap(carte(), avant, p)}${i ? "" : ", depuis ton entrée"}. ` : ""}${chaud ? `${chaud.nom === "mort" ? "Tu es déjà mort par ici" : `Trop près de ${e(chaud.nom)}`} : la route l'évite.` : "D'habitude : un peu de tout."}</p></div>
  ${libre ? "" : `<h3>Le reste de ta route</h3><ul class="bilan-route"><li><b>${reste}</b>${reste > 1 ? "cachettes" : "cachette"}</li><li><b>${total ? loin(total) : "…"}</b>à pied</li></ul><button class="ligne-fin" data-a="cache-sortie">${ic("sortie")}<span>Sortie</span><b>${e(Raid.court(r.sortie.nom))}</b></button>${r.sortie.condition ? `<p class="lis">${e(r.sortie.condition)}.</p>` : ""}`}<p class="lis cle-rouge"><i></i>La route évite les coins en rouge : boss, lieux riches, tes morts.</p></div>
  <div class="pied">${x.faites[p.id] ? `<button class="l-btn l-second" data-a="cache-pas-faite" data-v="${p.id}">Pas fouillée, en fait</button>` : `<button class="l-btn" data-a="cache-faite" data-v="${p.id}">Fouillée</button>${i === x.etape ? `<button class="l-btn l-second" data-a="cache-passer">Passer</button>` : ""}`}${s && p !== s ? `<button class="l-btn l-second" data-a="cache" data-v="${s.id}">Ma route</button>` : ""}</div>`;
}
export function phrase() {
  if (!existe()) return { titre: "Pas de cachette connue ici" }; const x = E(), r = route(); if (!r) return { titre: "Aucune sortie ouverte", dit: "<p>Je ne peux pas tracer de route.</p>" };
  if (x.choisir) return { titre: "Touche ton entrée", dit: `<p>Je refais la route depuis là.</p>${Raid.puis(Raid.lien("cache-entrees", "", "Garder la même"))}` };
  const s = suivante(), p = vue() || s; if (!p) return { titre: `Sors par ${Raid.court(r.sortie.nom)}`, dit: `<p class="bleu">${e(r.sortie.condition || "Toutes tes cachettes sont faites")}.</p>` };
  const i = r.arrets.indexOf(p), ou = nom(p).replace(/^Vers /, ""), rang = i < 0 ? "hors de ta route" : `${i ? `${i + 1}e` : "1re"} sur ${r.arrets.length}`, m = i === x.etape && x.metres?.[i];
  return { titre: `Va vers ${ou}`, dit: `<p>${p.baril ? "Un baril enterré" : "Une cachette au sol"}, ${rang}.${m ? `<br>${i === 0 && m < 25 ? "Juste à côté de ton entrée" : `À ${loin(m)}, vers ${Plan.cap(carte(), i ? r.arrets[i - 1] : r.depart, p)}`}.` : ""}</p>${Raid.puis(i === x.etape && Raid.lien("cache-passer", "", "La suivante"), s && p !== s && Raid.lien("cache", s.id, "Revenir à ma route"))}` };
}
const avancer = () => { const x = E(), r = route(); do x.etape++; while (r.arrets[x.etape] && x.faites[r.arrets[x.etape].id]); x.vue = null; Raid.suivre(); };
export const actions = {
  cache: v => { E().vue = v; E().choisir = false; Raid.suivre(); }, "cache-faite": v => { const x = E(), la = suivante()?.id === v; x.faites[v] = true; if (la) return avancer(); x.vue = null; Raid.suivre(); }, "cache-passer": avancer,
  "cache-pas-faite": v => { const x = E(), i = route().arrets.findIndex(p => p.id === v); delete x.faites[v]; if (i >= 0 && i < x.etape) x.etape = i; Raid.suivre(); },
  "cache-max": v => { const x = E(); x.max = +v; x.vue = null; Raid.suivre(); Raid.recadrer(); }, "cache-entrees": () => { const x = E(); x.choisir = !x.choisir; x.vue = null; Raid.suivre(); Raid.recadrer(); },
  "cache-depart": v => { const x = E(); x.depart = C.entrees(carte()).find(p => cle(p) === v) || null; x.choisir = false; x.vue = null; Raid.suivre(); Raid.recadrer(); }, "cache-sortie": () => { S.lieu.sorties = route().sortie.id; Raid.actions.lentille("sorties"); Raid.recadrer(); },
};
