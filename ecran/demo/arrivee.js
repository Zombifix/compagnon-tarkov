// Le premier lancement : ton niveau, ton camp, puis tes quêtes en cours, cochées chez chaque vendeur. L'app en déduit ce que tu as fini. Ensuite, c'est l'app de tous les jours.
import { e, pl, li } from "../outils.js"; import * as C from "../cerveau.js"; import { comparer, pageDe } from "../releve.js";
import { S, $, norme, pic, vendeur, quete, garder, maj, rendre, ouvrir, fermer, aller } from "./demo.js"; import { donneurs, suivre, vuesEnPhoto } from "./valider.js";
export const EDITIONS = ["Standard", "Left Behind", "Prepare for Escape", "Edge of Darkness", "Unheard"];
let filtre = "", finies = false;
const A = () => S.etat.arrivee, pret = () => A().niveau && A().camp;
const sienne = q => (q.camp === "Any" || q.camp === S.etat.camp) && q.niveau <= S.etat.niveau && !q.arena;
const cochees = () => A().coches.map(quete).filter(q => q && sienne(q));
// Tout repart de tes coches : décocher défait aussi ce qui en était déduit.
function calcul() {
  const l = cochees(), base = { ...S.etat, faites: {}, absentes: {}, forcees: {} };
  return comparer(S.jeu, base, donneurs().map(v => l.filter(q => q.vendeur === v)).filter(x => x.length).map(pageDe), A().pas);
}
const case_ = (q, a, on) => `<li><button data-a="${a}" data-v="${q.id}" role="checkbox" aria-checked="${on}"><i>${li("ok")}</i><span>${e(q.nom)}</span></button></li>`;
// Une quête d'avant celle que tu coches est forcément finie : elle quitte la liste. Le reste attend que tu aies tout coché.
function colonne(v, r, avant) {
  const on = new Set(A().coches), k = cochees().filter(q => q.vendeur === v).length, m = norme(filtre).trim(), faite = q => r.etat.faites[q.id] || A().pas[q.id];
  const l = S.jeu.quetes.filter(q => q.vendeur === v && sienne(q) && (finies ? faite(q) : on.has(q.id) || !avant.has(q.id)) && (!m || norme(q.nom).includes(m))).sort((a, b) => a.nom.localeCompare(b.nom, "en", { numeric: true }));
  return `<li class="${k ? "la" : ""}">${pic(S.jeu.vendeurs[v].portrait)}<header><h2>${e(vendeur(v))}</h2><p>${k ? `Niveau ${C.niveauVendeur(S.jeu, r.etat, v)}, ${pl(k, "quête")}` : ""}</p></header>${pret() ? `<ul data-defile="${v}">${l.map(q => finies ? case_(q, "arrivee-finie", !A().pas[q.id]) : case_(q, "arrivee-quete", on.has(q.id))).join("") || `<li class="rien">${finies ? "Aucune finie" : m ? "Rien à ce nom" : "Aucune quête"}</li>`}</ul>` : ""}</li>`;
}
const identite = () => `Tu es niveau <input id="a-niveau" type="number" min="1" max="79" inputmode="numeric" value="${A().niveau || ""}" placeholder="?" aria-label="Ton niveau">, <span role="group" aria-label="Ton camp">${["USEC", "BEAR"].map(c => `<button data-a="arrivee-camp" data-v="${c}" aria-pressed="${A().camp === c}">${c}</button>`).join(" ")}</span>, en édition <select id="a-edition" aria-label="Ton édition du jeu">${EDITIONS.map(x => `<option ${x === S.etat.edition ? "selected" : ""}>${x}</option>`).join("")}</select>`;
export function afficher() {
  let n = $("#arrivee"); for (const x of ["haut", "pages", "page"]) $("#" + x).inert = !!A(); if (!A()) return n?.remove();
  for (const id of vuesEnPhoto()) if (!A().coches.includes(id)) A().coches.push(id);
  if (!n) { document.body.insertAdjacentHTML("beforeend", `<section id="arrivee" aria-label="Premier lancement"><h1></h1><div class="a-aide"></div><ul class="mur"></ul><footer></footer></section>`); n = $("#arrivee"); $("h1", n).innerHTML = identite(); }
  for (const b of n.querySelectorAll("h1 [data-v]")) b.setAttribute("aria-pressed", b.dataset.v === A().camp);
  const r = calcul(), avant = new Set(cochees().flatMap(q => C.avantElle(S.jeu, { faites: {} }, q).map(x => x.id))), f = Object.keys(r.etat.faites).length, k = cochees().length, aide = finies ? "fin" : pret() ? "cocher" : "qui", boite = $(".a-aide", n);
  if (boite.dataset.vue !== aide) { boite.dataset.vue = aide; boite.innerHTML = { qui: `<p>Commence par ton niveau et ton camp. Tes vendeurs s'ouvrent ensuite.</p>`, cocher: `<p>Coche tes quêtes <b>en cours</b>. Tu les trouves en jeu, dans <b>Tasks</b>.</p><label>${li("cherche")}<input id="a-filtre" type="search" placeholder="Nom d'une quête" autocomplete="off" aria-label="Filtrer les quêtes" value="${e(filtre)}"></label>`, fin: `<p>Voilà ce que je crois <b>fini</b>. Décoche ce qui ne l'est pas.</p>` }[aide]; }
  const defile = Object.fromEntries([...n.querySelectorAll("[data-defile]")].map(x => [x.dataset.defile, x.scrollTop])), ou = document.activeElement?.closest?.(".mur [data-v]")?.dataset.v;
  $(".mur", n).innerHTML = donneurs().map(v => colonne(v, r, avant)).join(""); for (const x of n.querySelectorAll("[data-defile]")) x.scrollTop = defile[x.dataset.defile] || 0; if (ou) $(`.mur [data-v="${ou}"]`, n)?.focus({ preventScroll: true });
  $("footer", n).innerHTML = finies ? `<p><b>${pl(f, "quête finie", "quêtes finies")}</b></p><button class="lien" data-a="arrivee-retour">Revenir à mes quêtes en cours</button><button class="grand" data-a="arrivee-entrer">Voir mes raids</button>`
    : `<p>${k ? `<b>${pl(k, "quête")} en cours</b><span>Coche-les toutes, j'en déduis celles que tu as finies</span>` : ""}</p>${window.captures && pret() ? `<button class="lien" data-a="arrivee-photo">Plutôt en photo</button>` : ""}<button class="grand" data-a="${k && f ? "arrivee-suite" : "arrivee-entrer"}" ${pret() ? "" : "disabled"}>${k ? "J'ai tout coché" : "Je n'ai rien à cocher"}</button>`;
}
const change = f => v => { f(v); garder(); afficher(); }, bascule = (l, v) => { const i = l.indexOf(v); i < 0 ? l.push(v) : l.splice(i, 1); };
document.addEventListener("input", ev => {
  if (ev.target.id === "a-niveau") { const n = Math.min(79, Math.max(0, Math.floor(+ev.target.value) || 0)); A().niveau = n; S.etat.niveau = n || 1; garder(); afficher(); }
  if (ev.target.id === "a-edition") { S.etat.edition = ev.target.value; garder(); }
  if (ev.target.id === "a-filtre") { filtre = ev.target.value; afficher(); }
});
export const actions = {
  "arrivee-camp": change(v => { A().camp = S.etat.camp = v; }), "arrivee-quete": change(v => bascule(A().coches, v)),
  "arrivee-finie": change(v => { if (A().pas[v]) delete A().pas[v]; else A().pas[v] = 1; }),
  "arrivee-suite": () => { finies = true; afficher(); }, "arrivee-retour": () => { finies = false; afficher(); },
  "arrivee-entrer": () => { const { etat } = calcul(); delete etat.arrivee; S.etat = etat; filtre = ""; finies = false; S.carte = null; maj(); aller("accueil", { sous: { ...S.sous, accueil: "briefing" } }); rendre(true); },
  "arrivee-photo": () => ouvrir(`<div class="lit-capture"><h2>Tes quêtes en photo</h2><ol class="mode-capture"><li><b>1</b><p>En jeu, <b>hors raid</b>, ouvre <b>Tasks</b></p></li><li><b>2</b><p>Appuie sur <kbd>Alt</kbd> <kbd>Impr. écran</kbd></p></li><li><b>3</b><p>Fais défiler et recommence jusqu'en bas. Garde une quête en commun d'une photo à l'autre</p></li></ol><p class="lis">Le règlement du jeu interdit les logiciels qui récupèrent ses infos. L'app lit seulement l'image copiée par Windows, mais personne ne peut te garantir zéro risque.</p><div class="gestes"><button class="doux" data-a="arrivee-photo-oui">Lire mes photos</button><button class="grand" data-a="fermer">Je préfère cocher</button></div></div>`),
  "arrivee-photo-oui": () => { S.etat.capturesSeules = true; garder(); suivre(); fermer(); },
};
