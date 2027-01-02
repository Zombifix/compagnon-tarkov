// Le trajet et ses compteurs partagent les mêmes points, y compris les groupes de documents.
import { e, ic, li } from "../outils.js"; import * as C from "../cerveau.js"; import { altitude } from "../plan.js"; import { tracer } from "../trace.js";
import { S, $, carte, garder, obj, objet, pic, tete, ouvrir, rendre } from "./demo.js";
import { toutes, actions as caches } from "./cachettes.js"; import { photos } from "./points.js"; import { secteursDe } from "./table.js"; import { manque } from "./trouver.js";
import { nomDe, recadrer, ajuster, actions as raid } from "./raid.js"; import { geste } from "./briefing.js"; import { trajet } from "./route.js"; import * as Volet from "./volet.js";

const noms = { quetes: "Tes quêtes", documents: "Documents de saison", cachettes: "Cachettes", butin: "Butin", portes: "Portes dont tu as la clé" };
const defaut = { quetes: true, documents: true, cachettes: true, butin: false, portes: false, danger: "normal", longueur: "moyen" };
const reglages = () => S.pourRoute ? { ...S.etat.filtres, butin: S.butinRaid ?? true } : S.etat.filtres;
export function calculer() {
  const c = carte(); S.etat.filtres = { ...defaut, ...S.etat.filtres };
  if (!c.apparitions.includes(S.departRaid)) S.departRaid = null;
  if (!S.pourRoute) S.butinRaid = null;
  // Un raid préparé pour un objet vise les endroits annoncés à l'accueil.
  const documents = (S.documents[c.id] || []).map(([x, y, z, ids, saison, photo]) => ({ x, y: y ?? altitude(c.id, x, z), z, ids, saison, photo, etage: y == null ? "" : (C.etageDe(c, { x, y, z }) || (c.plan.etages.length ? "Au sol" : "")).replace(/^./, m => m.toLowerCase()) }));
  const butin = S.pourRoute ? trajet().arrets : secteursDe(c).filter(p => p.score && (p.caisses || p.objets.length)), portes = c.serrures.filter(p => p.type === "door" && S.etat.cles[p.cle]);
  const points = { documents, cachettes: toutes(), butin, portes };
  S.passages = Object.entries(points).flatMap(([type, l]) => l.map(p => ({ ...p, type, valeur: type === "documents" ? 2 : type === "butin" ? 1 + (p.score || 0) / (l[0].score || 1) : 1, manque: type !== "portes" && manque(c.id, p) })));
  S.passages.forEach((p, i) => p.iCarte = i);
  S.entrees = C.entrees(c);
  refaire();
}

function refaire() {
  const f = reglages(), points = Object.groupBy(S.passages.filter(p => f[p.type]), p => p.type);
  S.trace = tracer(carte(), S.etat, { ...S.plan, enRoute: S.tour.enRoute }, points, { ...f, depart: S.departRaid, sortie: S.sortie });
  S.tour.sortie = S.trace.sortie;
  const arrets = S.trace.arrets.map(a => ({ ...a, cles: [...a.cles || [], ...a.bonus.filter(p => p.cle).map(p => [p.cle])] }));
  S.materielRaid = C.emporter(S.jeu, S.etat, carte(), { arrets });
  if (!S.trace.arrets[S.arret]) S.arret = 0;
}
const identifiant = p => p.ids?.[0] || p.cle || p.objets?.[0]?.id;
const image = p => {
  const cache = p.type === "cachettes", id = identifiant(p);
  const dessin = cache ? pic(photos(p.baril ? "buried-barrel-cache" : "ground-cache")[0], "obj") : p.type === "documents" ? p.ids.map(id => obj(id)).join("") : id ? obj(id) : "";
  return dessin + (cache ? ic("cachette") : p.type === "documents" ? li("quetes") : ic(p.cle ? "cle" : "caisse"));
};
const faire = p => p.type === "documents" ? "Cherche un document de saison" : p.type === "cachettes" ? p.baril ? "Fouille le baril enterré" : "Fouille la cachette" : p.cle ? "Ouvre avec " + objet(p.cle).c : identifiant(p) ? "Cherche " + objet(identifiant(p)).c : "Fouille les caisses";
export const lieu = a => (a.nom || a.bonus?.find(p => p.nom)?.nom || (carte().lieux.length ? nomDe(a) : "les caisses")).replace(/^Vers /, "");
const principal = a => a.bonus.find(p => p.type === "documents") || a.bonus[0];
const pris = () => S.trace.arrets.flatMap(a => a.bonus);
export const ecarts = () => Object.entries(S.trace.laisses).map(([k, raison]) => `<p>${noms[k]} · ${raison}</p>`).join("");
const choix = (k, titre, l) => `<div class="f-choix" role="radiogroup" aria-label="${titre}"><b>${titre}</b>${l.map(([v, n]) => `<label><input type="radio" name="${k}" value="${v}" ${S.etat.filtres[k] === v ? "checked" : ""}><span>${n}</span></label>`).join("")}</div>`;
export function phrase() {
  const [a] = S.trace.arrets, f = reglages(), l = pris();
  const lignes = Object.entries(noms).map(([k, n]) => {
    const q = k === "quetes", pts = q ? S.plan.quetes : S.passages.filter(p => p.type === k);
    if (!pts.length) return "";
    const total = q ? pts.length : l.filter(p => p.type === k).length;
    return `<label class="f-case"><input type="checkbox" name="${k}" ${f[k] ? "checked" : ""}><i aria-hidden="true">${q ? tete(pts[0].vendeur) : image(pts[0])}</i>${n}<small>${f[k] ? total + " sur " : ""}${pts.length}</small></label>`;
  }).join("");
  const titre = S.choisirDepart ? "Où es-tu apparu ?" : a ? "Commence par " + lieu(a) : !lignes || Object.keys(S.trace.laisses).length ? "Va à la sortie" : "Coche ce qui t’intéresse";
  const dit = S.choisirDepart ? "Choisis ton départ sur la carte" : a ? a.taches.length ? geste(a.taches[0].o) : faire(principal(a)) : S.trace.sortie ? "Sors par " + S.trace.sortie.nom : "Vérifie ta sortie en jeu";
  return { titre, dit: `<p class="f-geste" title="${e(dit)}">${e(dit)}</p><div class="filtres">${lignes ? `<h2>Passe par</h2>${lignes}` : ""}
    ${choix("danger", "Danger", [["prudent","Prudent"],["normal","Normal"],["risque","Risqué"]])}
    ${choix("longueur", "Longueur", [["court","Court"],["moyen","Moyen"],["long","Long"]])}
    <div class="f-depart"><button class="l-lien" data-a="apparition" aria-pressed="${!!S.choisirDepart}">${S.choisirDepart ? "Choisis sur la carte" : S.departRaid ? "Départ · " + e(nomDe(S.departRaid)) : "Où es-tu apparu ?"}</button>
    ${S.choisirDepart || S.departRaid ? '<button class="l-lien" data-a="depart-ici" data-v="">Je ne sais pas encore</button>' : ""}</div></div>` };
}

export function reperes() {
  const { depart, arrets } = S.trace, f = reglages(), sur = new Set(pris().map(p => p.iCarte));
  if (S.choisirDepart) return S.entrees.map((p, i) => ({ p, prio: 99, fixe: true, a: "depart-ici", v: i, nom: "Départ près de " + e(nomDe(p)), c: "jalon debut", h: `<b>${e(nomDe(p))}</b><i>${ic("depart")}</i>` }));
  const hors = S.passages.filter(p => f[p.type] && !p.manque && !sur.has(p.iCarte));
  return [...(depart ? [{ p: depart, prio: 95, fixe: true, nom: "Départ", a: "apparition", c: "jalon debut", h: `<b>Départ</b><i>${ic("depart")}</i>` }] : []),
    ...arrets.flatMap((a, i) => {
      if (!a.bonus.length) return [];
      const p = principal(a), seul = !a.taches.length;
      return [{ p: seul ? a : p, prio: 70 - i, fixe: true, nom: e(description(p)), a: "passage", v: p.iCarte, c: "jalon bonus", h: `<b>${seul && !i ? e(lieu(a)) : ""}</b><i>${image(p)}</i>${seul ? `<em>${i + 1}</em>` : ""}` }];
    }),
    ...hors.map(p => ({ p, prio: 1, nom: e(description(p)), a: "passage", v: p.iCarte, c: "pt hors-trajet", h: image(p) }))];
}
const description = p => faire(p) + ", " + lieu(p);
export function liens(a) {
  const groupes = Map.groupBy(a.bonus, p => p.type === "documents" || p.type === "cachettes" ? faire(p) + p.etage : p);
  return [...groupes.values()].map(l => {
    const [p] = l, quoi = p.type === "documents" ? "documents de saison" : p.baril ? "barils enterrés" : "cachettes";
    const dit = [l.length > 1 ? l.length + " " + quoi : faire(p), p.etage].filter(Boolean).join(", ");
    return `<button class="g-qui" data-a="passage" data-v="${p.iCarte}">${image(p)}<span>${e(dit)}</span></button>`;
  }).join("");
}

function passage(i) {
  const p = S.passages[i];
  if (p.type === "butin") { S.plus = false; return S.pourRoute ? raid.lentille("route") : raid.spot(p.i); }
  if (p.cle) { S.lieu.cles = p.cle; return raid.lentille("cles"); }
  if (p.type === "cachettes") { raid.lentille("cachettes"); return caches.cache(p.id); }
  const u = p.photo && "https://escapefromtarkov.fandom.com/wiki/File:" + encodeURIComponent(p.photo.replaceAll(" ", "_")), wiki = u && Volet.present;
  const voisins = S.trace.arrets.find(a => a.bonus.some(x => x.iCarte === +i))?.bonus.filter(x => x.type === "documents");
  ouvrir(`<header><h2>${e([lieu(p), p.etage].filter(Boolean).join(", "))}</h2><button class="l-fermer" data-a="fermer" aria-label="Fermer">${ic("croix")}</button></header>
    <p>25 par jour, et seulement si tu sors vivant</p><h3>Peut être ici</h3>${p.ids.map(id => `<div class="f-type">${obj(id)}${li("quetes")}${e(objet(id).n)}</div>`).join("")}
    ${p.saison === 1 ? "<p>Vu en saison 1, à confirmer</p>" : ""}
    ${voisins?.length > 1 ? `<div class="l-actes">${voisins.map((x, j) => `<button class="l-lien" data-a="passage" data-v="${x.iCarte}" aria-pressed="${x.iCarte === +i}">Point ${j + 1}</button>`).join("")}</div>` : ""}
    ${wiki ? '<section class="cote-wiki"><div class="page-wiki"><p></p></div></section>' : u ? `<a class="l-lien" target="_blank" rel="noopener" href="${e(u)}">Voir la photo du wiki</a>` : ""}`, "f-document");
  if (wiki) Volet.integrer($("#dessus .cote-wiki"), u, p.photo, [p.photo]);
}
document.addEventListener("change", ({ target: b }) => {
  if (!b.matches(".filtres input")) return;
  S.etat.filtres[b.name] = b.type === "checkbox" ? b.checked : b.value;
  if (S.pourRoute && b.name === "butin") S.butinRaid = b.checked;
  S.arret = 0; refaire(); garder(); rendre(); ajuster();
  $(`.filtres input[name="${b.name}"]${b.type === "radio" ? ":checked" : ""}`)?.focus({ preventScroll: true });
});
export const actions = {
  passage,
  apparition: () => { S.choisirDepart = !S.choisirDepart; rendre(); recadrer(); $(S.choisirDepart ? ".rep [data-a=depart-ici]" : ".f-depart button")?.focus({ preventScroll: true }); },
  "depart-ici": v => { S.departRaid = v === "" ? null : S.entrees[v]; S.choisirDepart = false; S.arret = 0; refaire(); rendre(); recadrer(); $(".f-depart button")?.focus({ preventScroll: true }); },
};
