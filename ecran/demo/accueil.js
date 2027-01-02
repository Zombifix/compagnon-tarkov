// L'accueil : ce que tu dois faire, où, et ce que ça débloque. En bas, chaque vendeur et l'histoire ; celui que tu touches change toute la page. Pas de carte ici : elle vient une fois ton choix fait.
import { e, ic, pl } from "../outils.js"; import * as C from "../cerveau.js";
import { S, obj, objet, tete, vendeur, maj, versCarte, rendre, aller, ilya, goonsVus } from "./demo.js"; import { faits, lieu } from "./ligne.js"; import { arrondi, lu, parPrix, place, reponses, somme } from "./tri.js"; import { aLancer, finies, nomX } from "./fabriquer.js";
import { court, image, interet, lots, situer } from "./quetes.js"; import { frais, relecture } from "./coffre.js"; import { completer, dit } from "./liste.js"; import { partDe, resume, routes } from "./route.js"; import { chances } from "./guide.js"; import { choisir, montrer, partir, refuser, tourner } from "./choisir.js"; import { nouveautes } from "./pourquoi.js"; import { boss, danger, decrire, idees, nomme, petit, rayon, siMeurs } from "./idees.js"; import { carteDe, vises } from "./viser.js";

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

// ---------- Une autre envie : de l'argent, un boss, un objet, une quête à part ----------
// Le même tour rend les mêmes raids. Un nouveau tour commence tout seul : rien à noter après une partie.
export function raids(t = Date.now()) {
  const avant = S.etat.accueil, mem = tourner(avant, t), l = choisir(idees(), mem, t, !!S.etat.groupe).map(decrire); if (mem.idees && l.every(x => mem.idees[x.id]?.n === mem.n)) { S.etat.accueil = mem; return l; }
  S.etat.accueil = montrer(mem, l.map(x => x.id), t); if (S.pret2) setTimeout(maj); return l;
}
const envie = () => { const l = raids(); return l.find(x => x.genre !== "quete") || l[0]; }; // tes quêtes sont déjà chez tes vendeurs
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

// ---------- Ce qui s'écrit ----------
const CLE_USB = "590c621186f774138d11ea29", nom = c => court(c).replace(/ /g, "\u00a0"), niv = n => `niveau\u00a0${n}`, rang = i => i ? `${i + 1}e` : "1re";
const gagner = q => { const s = interet(q); return / niveau \d$/.test(s) ? `aide à monter ${vendeur(q.vendeur)}` : /^(Ouvre|Débloque|Donne|Mène|Série)/.test(s) ? petit(s) : s; }; // plusieurs quêtes peuvent rester avant ce niveau : rien n'est promis
const pas = (im, quoi, gain, c = "") => `<li class="${c}">${im}<div><b>${e(quoi)}</b><span>${e(gain)}</span></div></li>`;
const photo = o => image(o).replace("-icon.", "-512."); // sans le fond de case du jeu
const deQuete = (y, gain) => pas(photo(y.x.etapes[0].o), dit(y.x), gain), enPlus = y => deQuete(y, [nomme(y.q), gagner(y.q)].filter(Boolean).join(" : "));
const deHistoire = (h, c) => pas(h[0] === "falling-usb" ? obj(CLE_USB) : ic(/^Sors/.test(h[4]) ? "sortie" : "reperer"), (h[4] || h[5].fais[0][0]).replace(new RegExp(` (sur|de) ${court(c)}$`), ""), `L'histoire avance : ${h[1]}`, /^Sors/.test(h[4]) ? "v-sortie" : "");
const ouvertes = g => S.jeu.quetes.filter(q => q.vendeur === g.id && q.ll === g.pal.n && S.an.statut[q.id] !== "faite" && (q.camp === "Any" || q.camp === S.etat.camp)).length;
// Trois choses que tu pourras lui acheter : rangements ou armes, sinon de quoi te protéger.
const etal = ids => `<div class="v-objets${ids.every(id => objet(id).l < 3 * objet(id).h) ? " carres" : ""}">${ids.map(id => `<button data-a="voir-objet" data-v="${id}" title="${e(objet(id).n)}">${obj(id)}<span translate="no">${e(objet(id).n.length < 22 ? objet(id).n : objet(id).c)}</span></button>`).join("")}</div>`;
const vend = (v, n) => { const l = rayon(v, n); return (l.length ? l : nouveautes(v, n, 12).filter(id => objet(id).f !== "munitions").filter((id, i, t) => t.findIndex(x => objet(x).c === objet(id).c) === i)).slice(0, 3); };
const monter = (ids, titre) => ids.length ? `<h2>${e(titre)}</h2>${etal(ids)}` : "";
const ATTENTION = { rouge: " La carte est dangereuse.", ambre: "", vert: " La carte est plutôt calme." };
const bouton = (r, id) => `<button class="l-btn" data-a="ce-raid" data-v="${id}">Préparer ${e(nom(r.c))}</button>`;

function duVendeur(g) {
  const v = vendeur(g.id), { n } = g.pal, r = g.r, objets = vend(g.id, n), base = { etal: monter(objets, `${v} ${niv(n)} te vend`) }, attend = g.jeune ? `${v} attend que tu sois ${niv(g.pal.niveau)}. Tu es ${niv(S.etat.niveau)}.` : "";
  if (g.pret) { const q = ouvertes(g); return { ...base, pret: g.id, titre: `Passe ${v} au ${niv(n)}, sans sortir en raid`, dit: `Ta réputation suffit.${q ? ` Tu gagnes aussi ${pl(q, "quête")}.` : ""}`, pas: pas(tete(g.id), `Va voir ${v} dans le jeu`, `${v} passe ${niv(n)}`), actes: `<button class="l-btn" data-a="monter" data-v="${g.id}">C'est fait</button>` }; }
  if (!r) return { ...base, titre: g.pal.manque ? `Rapproche ${v} du ${niv(n)}` : `${v} attend ton ${niv(g.pal.niveau)}`, dit: attend || (g.qs.length ? "Aucun raid ne l'avance directement ce soir." : `${v} n'a aucune quête ouverte pour toi.`), pas: g.qs.slice(0, 3).map(q => { const s = situer(q); return pas(tete(g.id), nomme(q), s.dit || s.o?.fais || s.o?.texte || gagner(q)); }).join(""), actes: `<button class="l-btn" data-a="voir-vendeur" data-v="${g.id}">Voir ${e(v)}</button>` };
  const seule = g.n < 2, reste = g.encore ? `Il ${g.encore > 1 ? `te restera ${g.encore} quêtes` : "te restera une quête"} avant le ${niv(n)}.` : seule ? `Une quête suffit${r.h.length ? ", et l'histoire avance dans le même raid" : ""}.` : `${g.n} quêtes au même endroit${r.h.length ? ", et l'histoire avance aussi" : ""}.`;
  return { ...base, r, titre: `Va sur ${nom(r.c)} et ${g.monte ? `fais monter ${v}` : `rapproche ${v} du ${niv(n)}`}`, dit: attend || reste + ATTENTION[r.ton],
    pas: r.la.map((y, i) => deQuete(y, g.monte && i === r.la.length - 1 ? `${v} passe ${niv(n)}` : `${g.assez && g.n > 1 ? `${rang(i)} quête sur ${g.n}` : "Sa réputation monte"} : ${nomme(y.q)}`)).join("") + r.h.map(h => deHistoire(h, r.c)).join("") + r.plus.map(enPlus).join("") + (g.puis && r.la.length + r.h.length < 3 ? pas(photo(g.puis.y.x.etapes[0].o), `Ensuite, sur ${nom(g.puis.c)} : ${petit(dit(g.puis.y.x))}`, nomme(g.puis.y.q), "v-apres") : ""), actes: bouton(r, g.id) };
}
function deLHistoire(g) {
  const chap = [...Map.groupBy(g.etapes, h => h[1])], base = { etal: `<h2>La suite de l'histoire</h2><div class="v-suites">${chap.map(([c, l]) => `<p><b>${e(c)}</b>${l.map(h => `<span>${e([...carteDe(h) ? [] : [h[2]], ...h[5].suite].join(". "))}.</span>`).join("")}</p>`).join("")}</div>` }, r = g.r;
  if (!r) { const h = g.etapes[0]; return { ...base, titre: h[2], dit: "L'histoire avance sans sortir en raid.", pas: h[5].fais.map(([a, b]) => pas(ic("parler"), a, b)).join(""), actes: `<button class="l-btn" data-a="sous" data-v="missions/cocher">Voir dans Missions</button>` }; }
  const v = r.avec && vendeur(r.avec.id);
  return { ...base, r, titre: `Va sur ${nom(r.c)} et fais avancer l'histoire`, dit: `${r.h.length > 1 ? `${pl(r.h.length, "étape")} dans le même raid` : "Une étape à faire"}${v ? `, et ${v} peut monter aussi` : ""}.${ATTENTION[r.ton]}`, pas: r.h.map(h => deHistoire(h, r.c)).join("") + r.la.map((y, i) => deQuete(y, v && i === r.la.length - 1 ? `${v} passe ${niv(r.avec.pal.n)}` : nomme(y.q))).join("") + r.plus.map(enPlus).join(""), actes: bouton(r, g.id) };
}
function deLEnvie(x) {
  const ids = x.genre === "argent" ? x.m.l[0].objets.slice(0, 3).map(y => y.id) : x.gros ? [x.gros] : x.l.flatMap(y => lots(y.q)).sort((a, b) => b.v - a.v).map(o => o.id).filter((id, i, t) => t.indexOf(id) === i).slice(0, 3), r = { c: x.c, ton: x.ton, la: x.l, h: [], plus: x.plus.slice(0, x.l.length ? 2 : 1) };
  return { r, meurs: x.meurs, titre: x.titre, dit: `Sur ${nom(x.c)}. ${x.fais}${ATTENTION[x.ton]}`, pas: r.plus.map(enPlus).join(""), etal: monter(ids, x.genre === "quete" ? x.gagne[1] : x.gagne[0]) || `<h2>${e(x.gagne[0])}</h2><div class="v-suites"><p><b>${e(x.gagne[1])}</b></p></div>`, actes: `${bouton(x, "envie")}<button class="l-lien" data-a="autre-idee">Une autre idée</button>` };
}

// ---------- L'écran ----------
const compte = c => S.rang.find(r => r.carte.id === c.id)?.pretes || 0; // le même compte que ta liste de quêtes
function detailDe({ r, meurs }) {
  const n = compte(r.c);
  return faits([["Ce que tu risques", `<p>Si tu meurs : ${e(petit(meurs || (r.la.length ? siMeurs(r.la) : "Ce que tu as trouvé est perdu")))}.</p><p>${risque(r.c)}.</p>`], ["Au passage", auPassage({ c: r.c })]])
    + `<div class="l-bas"><button class="l-lien" data-a="groupe" data-v="${S.etat.groupe ? "" : 1}">${S.etat.groupe ? "Je joue seul" : "On est plusieurs"}</button><button class="l-lien" data-a="sous" data-v="accueil/liste">Choisir mes quêtes${n ? `, ${pl(n, "prête", "prêtes")}` : ""}</button></div>`;
}
const ENVIES = { argent: ["De l'argent", "argent"], boss: ["Un boss", "boss"], objet: ["Un objet", "objet"], quete: ["Une quête", "fait"] };
const manque = g => g.id === "histoire" ? `${pl(g.n, "étape")}<i> à faire</i>` : g.pret ? "Prêt<i> à monter</i>" : g.jeune ? `<i>À ton </i>${niv(g.pal.niveau)}` : g.assez ? `<i>Reste </i>${pl(g.n, "quête")}` : g.r ? "En route" : "Plus tard";
const visage = (id, la, im, n, s, c = "") => `<button class="${c}" data-a="viser" data-v="${id}" aria-pressed="${la}">${im}<b>${e(n)}</b><span>${s}</span></button>`;
const avantDe = l => `<p class="v-avant">Avant de partir : ${l.map(y => `<button class="l-lien" data-a="sous" data-v="${y.va}">${e(petit(y.titre))}</button>`).join("")}<button class="l-lien l-doux" data-a="pas-maintenant">Plus tard</button></p>`;
export function accueil(p) {
  const G = vises(); if (S.vu?.pret && !G.find(g => g.id === S.vu.pret)?.pret) S.vise = null; // il vient de monter : on repart du meilleur raid
  const x = S.envie = envie(), id = G.some(g => g.id === S.vise) || x && S.vise === "envie" ? S.vise : G.find(g => g.r)?.id || (x ? "envie" : G[0]?.id), g = G.find(g => g.id === id), avant = presse();
  const v = S.vu = g ? g.id === "histoire" ? deLHistoire(g) : duVendeur(g) : x ? deLEnvie(x) : { titre: "Choisis tes quêtes", dit: "Aucun raid ne se détache ce soir. Prends-en une dans ta liste.", pas: "", etal: "", actes: `<button class="l-btn" data-a="sous" data-v="accueil/liste">Voir mes quêtes</button>` };
  p.innerHTML = lieu({ c: "accueil", titre: v.titre, dit: `<p>${e(v.dit)}</p>${v.pas ? `<ul class="v-pas">${v.pas}</ul>` : ""}`, actes: v.actes, detail: v.r ? detailDe(v) : "", etal: v.etal || " ",
    pied: `${avant.length ? avantDe(avant) : ""}<nav class="v-gens" aria-label="Ce que tu veux faire avancer">${G.map(g => visage(g.id, g.id === id, g.id === "histoire" ? obj(CLE_USB) : tete(g.id), g.id === "histoire" ? "Histoire" : vendeur(g.id), manque(g), g.pret ? "pret" : "")).join("")}${x ? visage("envie", id === "envie", ic(ENVIES[x.genre][1]), "Autre envie", ENVIES[x.genre][0]) : ""}</nav>` });
}
export const vues = { "accueil/briefing": accueil };
export const actions = {
  "pas-maintenant": () => { S.etat.accueil = { ...S.etat.accueil, plusTard: { ...S.etat.accueil?.plusTard, ...Object.fromEntries(presse().map(x => [x.id, x.signe])) } }; maj(); rendre(); },
  viser: v => { S.vise = v; S.plus = false; rendre(); document.querySelector(`.v-gens [data-v="${v}"]`)?.focus({ preventScroll: true }); },
  "autre-idee": () => { const x = S.envie; if (!x) return; S.etat.accueil = refuser(S.etat.accueil, x.id, Date.now()); S.plus = false; maj(); rendre(); },
  "ce-raid": v => { // la carte, ses quêtes cochées, puis le départ
    const r = S.vu?.r, x = v === "envie" ? S.envie : null; if (!r) return; if (x) S.etat.accueil = partir(S.etat.accueil, x.id, Date.now()); const quetes = [...r.la, ...r.plus].map(y => y.q.id);
    versCarte(r.c.id); S.partout = false; S.etat.focus = null; if (quetes.length) completer(r.c, quetes); S.but = x?.but || null; S.pourRoute = !!x?.but; maj(); aller("accueil", { sous: { ...S.sous, accueil: "depart" } });
  },
};
