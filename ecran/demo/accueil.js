// L'accueil : un seul raid en grand, sur sa carte. Les autres à un geste, et une ligne pour ce qui se règle avant de partir.
import { e, pl } from "../outils.js"; import * as C from "../cerveau.js";
import { $, S, obj, objet, maj, versCarte, rendre, aller, ilya, goonsVus } from "./demo.js"; import { fichier, ou } from "./carte.js"; import { faits, lieu, plan } from "./ligne.js"; import { arrondi, lu, parPrix, place, reponses, somme } from "./tri.js"; import { aLancer, finies, nomX } from "./fabriquer.js";
import { court } from "./quetes.js"; import { frais, relecture } from "./coffre.js"; import { completer } from "./liste.js"; import { partDe, resume, routes } from "./route.js"; import { chances } from "./guide.js"; import { choisir, montrer, partir, refuser, tourner } from "./choisir.js"; import { boss, danger, decrire, idees, nomme } from "./idees.js";

// ---------- Avant de partir ----------
const PLEIN = 40, CHER = 3e5; // en dessous, ton coffre peut attendre le prochain raid
function coffre() {
  if (!lu()) return null; const vends = reponses().vends.filter(x => !relecture() || frais(x)), s = somme(vends), p = place(vends); if (s < CHER && p < PLEIN) return null;
  return { id: "coffre", signe: Math.round(s / 1e5) + "|" + Math.round(p / 20), image: parPrix(vends).map(x => x[0].id).find(id => id !== finies()[0]?.c.f[0]) || parPrix(vends)[0][0].id, titre: `Vends ${pl(vends.length, "objet")}, ${arrondi(s)}`, va: "butin/coffre" };
}
function fabrication() {
  const f = finies(), l = lu() ? aLancer() : []; if (f.length) return { id: "finies", signe: f.map(nomX).join(), image: f[0].c.f[0], titre: `Récupère ${f.length > 1 ? `tes ${f.length} fabrications` : nomX(f[0])}`, va: "planque/fabriquer" };
  if (!l.length) return null; const g = C.gainEnsemble(l);
  return { id: "lancer", signe: l.map(nomX).join(), image: l[0].c.f[0], titre: `${l.length > 1 ? `Lance ${l.length} fabrications` : `Fabrique ${nomX(l[0])}`}, + ${arrondi(g)}`, va: "planque/fabriquer" };
}
// Seulement ce qui sert maintenant. « Plus tard » tient jusqu'à ce que le contenu change pour de bon.
const presse = () => [fabrication, coffre].map(f => f()).filter(x => x && S.etat.accueil?.plusTard?.[x.id] !== x.signe);

// ---------- Trois raids ----------
const compte = c => S.rang.find(r => r.carte.id === c.id)?.pretes || 0; // le même compte que ta liste de quêtes
// Le même tour rend les mêmes raids. Un nouveau tour commence tout seul : rien à noter après une partie.
export function raids(t = Date.now()) {
  const avant = S.etat.accueil, mem = tourner(avant, t), l = choisir(idees(), mem, t, !!S.etat.groupe).map(decrire); if (mem.idees && l.every(x => mem.idees[x.id]?.n === mem.n)) { S.etat.accueil = mem; return l; }
  S.etat.accueil = montrer(mem, l.map(x => x.id), t); if (S.pret2) setTimeout(maj); return l;
}
// Ce qui se ramasse sur la même carte et sert maintenant, le plus probable d'abord : jamais le but, toujours en plus.
const PASSAGE = .05;
function auPassage(x) {
  const [r] = routes().filter(r => !r.quand && r.id !== x.but).map(r => ({ pour: r.pour, r, m: r.la.find(y => y.c === x.c) })).filter(y => y.m && partDe(y.m) >= PASSAGE).sort((a, b) => partDe(b.m) - partDe(a.m)); if (!r) return "";
  const { objet: o, lieu, chance } = resume(r.r, r.m); return `<button class="l-rangee" data-a="voir-objet" data-v="${o.id}">${obj(o.id)}<span><b>${o.n > 1 ? `${o.n} ` : ""}${e(objet(o.id).c)}</b><small>Pour ${e(r.pour).replace(/ (\d+)$/, "&nbsp;$1")}, à ${e(lieu)}${chance ? `, ${chance} de chances` : ""}</small></span></button>`;
}
const MOTS = { rouge: "Risqué", ambre: "Moyen", vert: "Calme" };
function risque(c) {
  const l = boss(c).slice(0, 2), egal = l.length > 1 && chances(l[0].chance) === chances(l[1].chance), ton = danger(c), g = goonsVus();
  return `<b class="${ton}">${MOTS[ton]}</b>, ${g?.carte === c.id ? `Goons vus ${e(ilya(g.t))}` : !l.length ? "aucun boss probable" : egal ? `${e(l.map(b => b.nom).join(" et "))} : ${chances(l[0].chance)} chacun` : l.map(b => `${e(b.nom)} : ${chances(b.chance)}`).join(", ")}`;
}
// ---------- La carte ----------
// L'ordre le plus court pour passer partout : cinq arrêts au plus, on essaie tout.
function ordre(l) { const suites = l => l.length < 2 ? [l] : l.flatMap((x, i) => suites(l.filter((_, j) => j !== i)).map(s => [x, ...s])), long = s => s.slice(1).reduce((t, p, i) => t + Math.hypot(p.p[0] - s[i].p[0], p.p[1] - s[i].p[1]), 0); return suites(l).map(s => [long(s), s]).sort((a, b) => a[0] - b[0])[0][1]; }
const SANS_ORDRE = new Set(["boss", "objet", "argent"]);
function scene(x) { // pas de numéro : l'ordre exact dépend de ton entrée, il vient avec tes quêtes
  const suite = !SANS_ORDRE.has(x.genre) && x.points.length > 1, l = suite ? ordre(x.points.map(p => ({ ...p, p: ou(x.c.id, p), jeu: p }))).map(p => p.jeu) : x.points;
  return plan(x.c.id, l.map(p => ({ p, n: "", nom: p.nom, sous: p.sous })), { trajet: suite, marge: [7, 16, 5, 10] });
}
// ---------- L'écran : le raid conseillé en plein sur sa carte, les deux autres et ce qui presse en bas ----------
const ROLES = { utile: "Le raid qui te sert le plus", sur: "Le plus sûr", autre: "Pour changer", chasse: "À tuer ensemble", partage: "À vous partager" };
const autre = (x, i) => `<button class="case" data-a="en-grand" data-v="${i}" title="${e(x.titre)}"><span class="im-lieu"><img src="${fichier(x.c.id)}" alt=""></span><h2>${e(court(x.c))}</h2><p>${ROLES[x.role]}</p></button>`;
const avantDe = l => `<div class="avant"><span class="duo">${l.map(y => obj(y.image)).join("")}</span><h2>Avant de partir</h2><p>${l.map(y => `<button class="l-lien" data-a="sous" data-v="${y.va}">${e(y.titre)}</button>`).join("")}<button class="l-lien l-doux" data-a="pas-maintenant">Plus tard</button></p></div>`;
function detailDe(x, i) {
  const n = compte(x.c), avec = x.plus.slice(0, 2).map(y => nomme(y.q)), passage = auPassage(x);
  return faits([["Ce que tu fais", `<ol>${x.fais.replace(/\.$/, "").split(", puis ").map(s => `<li>${e(s[0].toUpperCase() + s.slice(1))}</li>`).join("")}</ol>`],
    ["Ce que tu risques", `<p>Si tu meurs : ${e(x.meurs.replace(/^./, m => m.toLowerCase()))}.</p><p>${risque(x.c)}.</p>`],
    ["Au passage", avec.length || passage ? `${avec.length ? `<p>Avance aussi ${e(avec.join(" et "))}.</p>` : ""}${passage}` : ""]])
    + `<div class="l-bas"><button class="l-lien" data-a="autre-idee" data-v="${i}">Donne-moi une autre idée</button><button class="l-lien" data-a="groupe" data-v="${S.etat.groupe ? "" : 1}">${S.etat.groupe ? "Je joue seul" : "On est plusieurs"}</button><button class="l-lien" data-a="sous" data-v="accueil/liste">Choisir mes quêtes${n ? `, ${pl(n, "prête", "prêtes")}` : ""}</button></div>`;
}
export function accueil(p) {
  const l = S.raids = raids(), i = Math.max(0, l.findIndex(x => x.id + x.c.id === S.grand)), x = l[i], avant = presse();
  p.innerHTML = x ? lieu({ c: "accueil", coin: `<b>${e(court(x.c))}</b>${{ rouge: "Danger élevé", ambre: "Danger moyen", vert: "Plutôt calme" }[danger(x.c)]}`, vue: scene(x), titre: x.titre,
    dit: `<p>${x.genre === "vendeur" ? `${pl(x.quetes.length, "quête")} à faire sur ${e(court(x.c))}.` : e(x.fais)}</p>` + (x.genre === "histoire" ? "" : `<div class="l-gain">${x.gros ? obj(x.gros) : ""}<p>${x.gagne[0]}<br>${e(x.gagne[1])}</p></div>`),
    actes: `<button class="l-btn" data-a="ce-raid" data-v="${i}">Préparer ce raid</button>`, detail: detailDe(x, i),
    pied: `${l.map((y, j) => j === i ? "" : autre(y, j)).join("")}${avant.length ? avantDe(avant) : ""}` })
    : `<div class="l-pleine"><h1>Choisis tes quêtes</h1><p>Aucun raid ne se détache ce soir. Prends-en une dans ta liste.</p><div class="l-actes"><button class="l-btn" data-a="sous" data-v="accueil/liste">Voir mes quêtes</button></div>${avant.length ? avantDe(avant) : ""}</div>`;
  if (globalThis.Image) for (const y of l) if (y !== x) new Image().src = fichier(y.c.id); // la carte suivante est déjà là quand tu cliques
}
export const vues = { "accueil/briefing": accueil };
export const actions = {
  "pas-maintenant": () => { S.etat.accueil = { ...S.etat.accueil, plusTard: { ...S.etat.accueil?.plusTard, ...Object.fromEntries(presse().map(x => [x.id, x.signe])) } }; maj(); rendre(); },
  "en-grand": v => { const x = S.raids?.[+v]; if (!x) return; S.grand = x.id + x.c.id; S.plus = false; rendre(); },
  "autre-idee": v => { const x = S.raids?.[+v]; if (!x) return; S.etat.accueil = refuser(S.etat.accueil, x.id, Date.now()); S.grand = null; S.plus = false; maj(); rendre(); },
  "ce-raid": v => { // la carte, ses quêtes cochées, puis le départ
    const x = S.raids?.[+v]; if (!x) return; S.etat.accueil = partir(S.etat.accueil, x.id, Date.now()); versCarte(x.c.id); S.partout = false; S.etat.focus = null; if (x.quetes.length) completer(x.c, x.quetes); S.but = x.but || null; S.pourRoute = !!x.but; maj(); aller("accueil", { sous: { ...S.sous, accueil: "depart" } });
  },
};
