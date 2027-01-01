// Ateliers : pour chacun, ce qui rapporte et ce qu'il ne faut pas fabriquer. Prix de revente chez un vendeur (le marché entre joueurs est fermé), moins ce que valent les ingrédients et le carburant.
import { e, ic, pl } from "../outils.js"; import { SANITAIRES, carburant, gainEnsemble } from "../cerveau.js"; import { S, $, nb, pic, obj, objet, tete, vendeur, maj, rendre, besoins, quete, dire, aller } from "./demo.js"; import { brin, lieu } from "./ligne.js"; import { dispo } from "./pages.js"; import { coffre, combien, replacer } from "./coffre.js"; import { aReserver, chantier, consommer, estArgent, libre, lu, promisA, trier } from "./tri.js"; import { mil } from "./ramasser.js";
const RAID = .75, JERRICAN = "5d1b371186f774253763a656"; // heures entre deux passages
const rb = n => (n < 0 ? "− " : "") + Math.abs(Math.round(n)).toLocaleString("fr-FR").replace(/\s/g, "\u00a0") + "\u00a0₽", signe = n => (n < 0 ? "− " : "+ ") + nb(Math.abs(n));
export const temps = s => s >= 3600 ? `${Math.floor(s / 3600)} h${s % 3600 >= 60 ? " " + String(Math.round(s % 3600 / 60)).padStart(2, "0") : ""}` : `${Math.max(1, Math.round(s / 60))} min`;
const station = id => S.D.planque.find(s => s.id === id) || S.C.saison.find(s => s.id === id), niveauDe = id => S.C.saison.some(s => s.id === id) ? 1 : S.etat.planque[id] || 0; // le sapin n'a qu'un niveau
export const ratio = x => x.cout + x.fuel ? x.vente / (x.cout + x.fuel) : 9;
// Ce que tu as compte pour sa revente. Ce qui manque compte pour son prix chez le vendeur, ou pour sa revente s'il faut le trouver en raid.
export function calcul(c, heures = RAID) {
  const lignes = c.o.map(([id, n, outil]) => { const la = Math.max(0, (outil ? combien : libre)(id)), ai = la >= n, u = objet(id).p || Math.round(objet(id).b * .44), qte = ai ? 0 : outil ? 1 : n - la, a = qte && dispo(objet(id).achats), achat = a && qte <= (a.max || 1) ? { ...a, qte, prix: a.p * qte } : null; return { id, n, outil, ai, achat, trouver: !ai && !achat, total: outil ? 0 : achat ? achat.prix + u * la : u * n, revente: outil ? 0 : u * n }; });
  const vente = objet(c.f[0]).p * c.f[1], cout = lignes.reduce((s, l) => s + l.total, 0), fuel = carburant(c, S.etat), gain = vente - cout - fuel, cycle = Math.max(c.t / 3600, heures), niveau = niveauDe(c.s), apres = c.apres && !S.jeu.quetes.some(q => q.nom === c.apres && S.etat.faites[q.id]) && !S.etat.noel?.[c.apres] ? c.apres : "";
  return { c, s: station(c.s), lignes, vente, cout, fuel, gain, heure: gain / cycle, attend: c.t / 3600 < heures, possible: niveau >= c.n && (!c.q || !!S.etat.faites[c.q]) && !apres, pourquoi: apres ? `Après « ${apres} »` : niveau < c.n ? `Niveau ${c.n}` : c.q && !S.etat.faites[c.q] ? `Après « ${quete(c.q)?.nom || "une quête"} »` : "", tout: lignes.every(l => l.ai) };
}
// Rentable : au moins 20 % de plus que les ingrédients et le carburant, et de quoi valoir le détour. En dessous, à peine. Sinon tu perds.
export const avisCraft = x => x.gain <= 0 ? "non" : ratio(x) >= 1.2 && x.gain >= 5e3 ? "bon" : "bof";
const TITRES = { bon: "Rentable", bof: "À peine rentable", non: "Crafte pas, tu perds de l'argent" };
const note = x => x.cout ? `×${(Math.round(ratio(x) * 10) / 10 || .1).toString().replace(".", ",")}` : "Gratuit";
const tousLes = () => S.C.crafts.filter(c => !c.x && station(c.s)).map(c => calcul(c));
const promis = l => !l.ai && !l.outil && combien(l.id) >= l.n ? promisA(l.id) : "";
const absent = l => promis(l) ? `${objet(l.id).c} gardé pour ${promis(l)}` : `Il manque ${Math.ceil(l.n - (l.outil ? combien : libre)(l.id))} ${objet(l.id).c}`;
// Les pièces qui manquent, si un vendeur les a toutes : avec qui et combien.
const aAcheter = x => x.lignes.some(l => !l.ai) && x.lignes.every(l => l.ai || l.achat) ? x.lignes.filter(l => l.achat) : [];
const chez = l => `${l.achat.qte > 1 ? `${+l.achat.qte.toFixed(2)} ` : ""}${objet(l.id).c} chez ${vendeur(l.achat.v)}, ${rb(l.achat.prix)}`;
const manque = x => { const l = x.lignes.filter(l => !l.ai), a = aAcheter(x); return !lu() || !l.length ? "" : a.length === 1 ? `Achète ${chez(a[0])}` : a.length ? `Achète ${a.length} ingrédients, ${rb(a.reduce((s, l) => s + l.achat.prix, 0))}` : l.length > 1 ? `Il manque ${l.length} ingrédients` : absent(l[0]); };
const portee = x => x.tout ? 2 : aAcheter(x).length ? 1 : 0, pret = x => !lu() || portee(x);
const meilleure = l => l.filter(x => x.possible && avisCraft(x) !== "non").sort((a, b) => (avisCraft(b) === "bon") - (avisCraft(a) === "bon") || pret(b) - pret(a) || b.heure - a.heure)[0];
// Ce qui tourne dans une station : { fin, c }. Les anciens relevés n'avaient que l'heure de fin.
const enCours = s => { const l = S.etat.lance[s], reste = (l?.fin ?? l) - Date.now(); return !l ? "" : reste > 0 ? `Encore ${temps(reste / 1000)}` : "C'est prêt"; };
// La recette en brin : ce qu'il faut (quatre au plus), puis ce que tu obtiens.
const recette = x => brin([...x.lignes.slice(0, 4).map(l => [`<i title="${e(objet(l.id).n)}">${obj(l.id)}</i>`, !l.ai, l.outil || l.n === 1 ? "" : String(+l.n.toFixed(2)).replace(".", ",")]), ...(x.lignes.length > 4 ? [[`<small>+${x.lignes.length - 4}</small>`, false]] : [])], obj(x.c.f[0]));
// Ce qu'il faut vraiment garder d'un objet : un objectif qui accepte deux modèles ne compte plus ce que l'autre couvre déjà dans ton coffre.
const aGarder = id => aReserver(id).tous.filter(b => b.quand < 2);
const utile = x => { let titre; const b = aGarder(x.c.f[0]).find(b => !b.fir); return b && !manque(x).endsWith(titre = b.q ? b.q.nom : `${b.s.n} niveau ${b.niv}`) ? `Sert pour ${titre}` : ""; };
const rang = (x, vu, top) => `<li><button class="craft ${avisCraft(x)} ${x === vu ? "vu" : ""} ${x.possible ? "" : "ferme"}" data-a="craft" data-v="${x.c.id}" aria-pressed="${x === vu}"><span class="q-nom"><b>${e(objet(x.c.f[0]).c)}${x.c.f[1] > 1 ? ` ×${x.c.f[1]}` : ""}</b><small>${[S.atelier ? "" : e(x.s.n), temps(x.c.t), e(x.pourquoi || manque(x)), utile(x) && `<em>${e(utile(x))}</em>`, x === top && S.atelier && "<em>Le meilleur ici</em>"].filter(Boolean).join(", ")}</small></span>${recette(x)}<span class="gain-craft"><b class="num">${signe(x.gain)}</b><small>${note(x)}</small></span></button></li>`;
const ordre = (a, b) => ratio(b) - ratio(a), du = x => S.etat.planque[x] || 0;
// Une fabrication posée sur la table : ce que tu obtiens, ce que tu gagnes, ce qu'il faut.
const posee = x => `<li><button class="fab ${avisCraft(x)} ${x.possible ? "" : "ferme"}" data-a="craft" data-v="${x.c.id}">${obj(x.c.f[0])}<b class="num">${x.gain > 0 ? "+ " : ""}${Math.abs(x.gain) < 1e3 ? rb(x.gain) : x.gain < 0 ? "− " + mil(-x.gain) : mil(x.gain)}</b><strong>${e(nomX(x))}</strong><small>${[S.atelier ? "" : e(x.s.n), temps(x.c.t)].filter(Boolean).join(", ")}</small>${x.pourquoi || manque(x) ? `<small>${e(x.pourquoi || manque(x).replace(/ gardé pour .*/, " est gardé"))}</small>` : ""}</button></li>`;
const posees = (t, l) => l.length ? `<section><h2>${t}</h2><ul class="fabs">${l.map(posee).join("")}</ul></section>` : "";
const pause = (v, mot = "C'est récupéré", c = "l-btn") => `<button class="${c}" data-a="recuperee" data-v="${v}">${mot}</button>`;
// En bas : les ateliers où il se passe quelque chose, les autres derrière une ligne, et la prochaine amélioration.
function ateliers(ids, compte) {
  const la = ids.filter(id => id === S.atelier || enCours(id) || compte(id)), dit = id => { const k = compte(id); return enCours(id) || (k ? pl(k, "rentable") : niveauDe(id) ? "Rien à lancer" : "Pas construit"); };
  const un = id => `<button class="vend ${enCours(id) === "C'est prêt" ? "pret" : ""} ${niveauDe(id) ? "" : "vide"}" data-a="atelier" data-v="${id}" aria-pressed="${id === S.atelier}">${pic(station(id).i, "station")}<span><b>${e(station(id).n)}</b><small>${dit(id)}</small></span></button>`;
  return { pied: `<nav class="p-ateliers" aria-label="Atelier">${S.atelier || S.craft ? `<button class="l-lien" data-a="atelier" data-v="">Toute la planque</button>` : ""}${la.map(un).join("")}${ids.length > la.length ? `<button class="l-lien" data-a="detail">${la.length ? pl(ids.length - la.length, "autre atelier", "autres ateliers") : "Tes ateliers"}</button>` : ""}</nav>${lu() && !S.craft ? amelioration() : ""}`, tous: `<section><h2 class="l-titre">Tes ateliers</h2><div class="gens">${ids.map(un).join("")}</div></section>` };
}
function fabriquer(p) {
  const tous = tousLes(), ids = [...new Set([...S.C.saison.map(s => s.id), ...S.C.crafts.map(c => c.s)])].filter(station), par = id => tous.filter(x => x.s.id === id), bon = x => x.possible && avisCraft(x) === "bon", nav = ateliers(ids, id => par(id).filter(x => bon(x) && pret(x)).length);
  const x = S.craft && tous.find(x => x.c.id === S.craft), s = S.atelier && station(S.atelier); p.innerHTML = lieu({ c: "r-planque", ...(x ? uneRecette(x) : s ? unAtelier(s, par(s.id), nav) : toute(tous.filter(bon), nav)), pied: nav.pied });
}
const bloc = (t, l, k = "", top) => l.length ? `<section><h2 class="l-titre ${k}">${t}</h2><ul>${l.map(x => rang(x, null, top)).join("")}</ul></section>` : "";
// Toute la planque : ce qui est prêt d'abord, puis le meilleur à lancer. Un seul conseil par station, du plus gros gain à l'heure au plus petit.
function toute(ici, nav) {
  const un = l => [...new Map([...l].sort((a, b) => a.heure - b.heure).map(x => [x.s.id, x])).values()].sort((a, b) => b.heure - a.heure), finis = finies(), prets = aLancer(), libres = ici.filter(x => !S.etat.lance[x.s.id]), achats = un(libres.filter(x => aAcheter(x).length)), cherche = un(libres.filter(x => portee(x) === 0)).slice(0, 3), [f] = finis, [l] = prets, [a] = achats;
  const voir = x => `<button class="l-btn" data-a="craft" data-v="${x.c.id}">Voir la recette</button>`, relire = `<button class="l-btn" data-a="mettre-a-jour">Mettre à jour</button>`;
  const sansLire = !lu() ? "<p>Je te dirai quoi fabriquer avec ce que tu as déjà.</p>" : "", conseil = !achats.length && lu() ? "N'achète aucun ingrédient chez tes vendeurs en ce moment, tu y perdrais." : "";
  const [titre, dit, actes] = f ? [`Récupère ${finis.length > 1 ? `tes ${finis.length} fabrications` : nomX(f)}`, `<p>${finis.length > 1 ? "Elles sont prêtes" : "C'est prêt"} dans le jeu.</p>${l ? `<p class="l-apres">Ensuite, lance ${e(nomX(l))}.</p>` : ""}`, pause(finis.map(x => x.s.id).join(), finis.length > 1 ? "Tout est récupéré" : undefined)]
    : l ? [`Lance ${prets.length > 1 ? `${prets.length} fabrications` : nomX(l)}, gagne ${mil(gainEnsemble(prets))}`, `<p>${lu() ? "Tu as tous les ingrédients." : ""}</p>${sansLire}`, `<button class="l-btn" data-a="lancer" data-v="${l.s.id}|${l.c.id}">${prets.length > 1 ? `Je lance ${e(nomX(l))}` : "Je la lance"}</button>`]
    : a ? [`Lance ${nomX(a)}, gagne ${mil(a.gain)}`, `<p>${e(manque(a))}.</p>`, voir(a)] : [lu() ? "Rien à lancer pour l'instant" : "Montre-moi ton coffre", sansLire || `<p>${cherche.length ? "Il te manque des pièces à trouver en raid." : "Rien de rentable avec tes ateliers."}</p>`, lu() ? "" : relire];
  const pret2 = finis.length ? `<section><ul class="fabs finies">${finis.map(x => `<li><div class="fab">${obj(x.c.f[0])}<strong>${e(nomX(x))}</strong><small>${e(x.s.n)}</small>${finis.length > 1 ? pause(x.s.id, undefined, "l-lien") : ""}</div></li>`).join("")}</ul></section>` : "";
  const groupes = [["Tu as tout, lance", prets, "bon"], ["Achète ce qui manque, tu y gagnes", achats], [lu() ? "Il manque une pièce à trouver en raid" : "Les plus rentables", cherche]], g = groupes.find(x => x[1].length);
  return { titre, dit, actes, c: `r-planque${finis.length + (g ? Math.min(4, g[1].length) : 0) < 4 && finis.length ? " en-rang" : ""}`, etal: pret2 + (g ? posees(g[0], g[1].slice(0, 4)) : "") || " ", detail: groupes.map(x => bloc(...x)).join("") + (conseil ? `<p class="l-doux">${conseil}</p>` : "") + nav.tous };
}
function unAtelier(s, ici, nav) {
  const top = meilleure(ici), ouverts = ici.filter(x => x.possible).sort((a, b) => (b === top) - (a === top) || portee(b) - portee(a) || ordre(a, b)), fermes = ici.filter(x => !x.possible).sort(ordre), n = du(s.id), la = S.etat.lance[s.id] && ici.find(x => x.c.id === S.etat.lance[s.id].c), va = enCours(s.id), bons = ouverts.filter(x => avisCraft(x) === "bon"), surTable = (bons.length ? bons : ouverts.length ? ouverts : fermes).sort((a, b) => (b === top) - (a === top) || portee(b) - portee(a) || b.gain - a.gain).slice(0, 4);
  const regle = s.niveaux.length ? `<div class="regle-niveau"><button data-a="niveau-station" data-v="${s.id}|-1" aria-label="Baisser ${e(s.n)}" ${n ? "" : "disabled"}>−</button><span>Niveau ${n}</span><button data-a="niveau-station" data-v="${s.id}|1" aria-label="Monter ${e(s.n)}" ${n < s.niveaux.length ? "" : "disabled"}>+</button></div>` : "", bonne = top && avisCraft(top) === "bon" && pret(top);
  return { titre: la ? va === "C'est prêt" ? `Récupère ${nomX(la)}` : `${nomX(la)} se fabrique` : !niveauDe(s.id) ? "Pas encore construit" : bonne ? `Lance ${nomX(top)}, gagne ${mil(top.gain)}` : ici.length ? "Rien à lancer ici" : "Cet atelier ne fabrique rien",
    dit: `<p>${la ? va === "C'est prêt" ? "C'est prêt dans le jeu" : va : bonne ? e(manque(top)) || (lu() ? "Tu as tous les ingrédients" : "Le plus rentable ici") : niveauDe(s.id) && ouverts.length ? bons.length ? "Il manque des pièces à trouver en raid" : "Rien de rentable en ce moment" : ici.length ? "Voilà ce qu'il pourra faire" : ""}.</p>`.replace("<p>.</p>", ""),
    actes: la ? va === "C'est prêt" ? pause(s.id) : `<button class="l-btn l-second" data-a="lancer" data-v="${s.id}|${la.c.id}">Retirer</button>` : bonne ? `<button class="l-btn" data-a="craft" data-v="${top.c.id}">Voir la recette</button>` : "",
    etal: `<header class="p-atelier">${pic(s.i, "station")}<h2>${e(s.n)}</h2>${regle}</header>${posees(bons.length ? "Rentable" : ouverts.length ? "Tu y perds ou presque" : "Pas encore débloqué", surTable)}`,
    detail: ["bon", "bof", "non"].map(k => bloc(TITRES[k], ouverts.filter(x => avisCraft(x) === k), k, top)).join("") + bloc("Pas encore débloqué", fermes, "sans") + nav.tous };
}
// Une recette : ce qu'il faut à gauche, ce que tu obtiens à droite. Le calcul complet est derrière « Voir le calcul ».
function uneRecette(x) {
  const o = objet(x.c.f[0]), garde = aGarder(x.c.f[0]).reduce((s, b) => s + b.n, 0), k = avisCraft(x), occupe = enCours(x.s.id), ici = S.etat.lance[x.s.id]?.c === x.c.id, cercle = S.X.recettes.find(r => r.vers.some(([id]) => id === x.c.f[0])), nombre = n => String(+n.toFixed(2)).replace(".", ",");
  const achats = aAcheter(x), cher = achats.length && x.gain <= 0, sans = x.vente - x.fuel - x.lignes.reduce((s, l) => s + l.revente, 0), noms = achats.map(l => objet(l.id).c).join(", ");
  const conseil = !achats.length ? "" : cher ? `Acheter ${noms} coûte plus que ça ne rapporte.${sans > 0 ? ` Trouvé en raid, tu gagnes ${rb(sans)}.` : ""}` : `Même en achetant ${noms}.`;
  const mot = { bon: `${x.tout || !lu() ? "Tu gagnes" : "Tu gagnerais"} ${rb(x.gain)}`, bof: x.gain > 0 && `À peine ${rb(x.gain)}`, non: `Tu perds ${rb(-x.gain)}` }[k];
  const bloque = lu() && !x.tout && !achats.length ? x.lignes.filter(l => !l.ai) : [], reserve = bloque.length && bloque.every(promis), attend = !x.possible || bloque.length;
  const etat = l => !lu() ? "" : l.ai ? "Tu l'as" : l.achat ? `${vendeur(l.achat.v)}, ${rb(l.achat.prix)}` : promis(l) ? `Gardé pour ${promis(l)}` : absent(l).replace(/^Il manque ([\d\s]+) .*/, "Il en manque\u00a0$1");
  const actes = ici && occupe === "C'est prêt" ? pause(x.s.id) : x.possible ? k === "non" && !ici ? "" : `<button class="${ici || !x.tout && lu() ? ici ? "l-btn l-second" : "l-lien" : "l-btn"}" data-a="lancer" data-v="${x.s.id}|${x.c.id}">${ici ? occupe + ", retirer" : occupe.startsWith("Encore") ? "Remplacer ce qui tourne" : !x.tout && lu() ? reserve ? "Je la lance quand même" : "J'ai tout, je la lance" : "Je la lance"}</button>` : x.c.apres ? `<button class="l-btn l-second" data-a="noel-fini" data-v="${e(x.c.apres)}">J'ai fini « ${e(x.c.apres)} »</button>` : "";
  return { titre: ici ? occupe === "C'est prêt" ? `Récupère ${nomX(x)}` : `${nomX(x)} se fabrique` : k === "non" ? `Ne fabrique pas ${nomX(x)}${garde ? " pour le vendre" : ""}` : !x.possible ? "Débloque d'abord cette recette" : !bloque.length ? `Fabrique ${nomX(x)}` : reserve ? `Garde ${objet(bloque[0].id).c} pour l'instant` : `Trouve d'abord ${bloque.length > 1 ? `${bloque.length}\u00a0ingrédients` : nombre(bloque[0].n - (bloque[0].outil ? combien : libre)(bloque[0].id)).replace(/^1$/, "") + " " + objet(bloque[0].id).c}`.replace("  ", " "), plus: "Voir le calcul", actes,
    dit: `<p class="${{ bon: "vert", non: "rouge" }[k] || ""}">${attend && k !== "non" ? `${e(nomX(x))} : ${mot.replace(/^Tu/, "tu").replace(/^À/, "à")}` : mot}${garde && k === "bon" ? " si tu vends tout" : ""}.</p>${conseil ? `<p>${e(conseil)}</p>` : ""}<p class="l-apres">${e(x.s.n)}, ${temps(x.c.t)}${x.pourquoi ? `. ${e(x.pourquoi)}` : ""}.</p>${garde ? `<p class="l-apres">${k === "non" ? "Il t'en faut" : "Garde-en"} ${garde} pour tes quêtes ou ta planque.</p>` : ""}`,
    etal: `<div class="p-recette"><section><h2>Il te faut</h2><ul class="fabs faut">${x.lignes.map(l => `<li><button class="fab ${l.ai || !lu() ? "" : "manque"}" data-a="voir-objet" data-v="${l.id}">${obj(l.id)}<strong>${l.outil || l.n === 1 ? "" : `${nombre(l.n)} `}${e(objet(l.id).c)}</strong><small>${e(etat(l))}${l.outil ? `${etat(l) ? ", il" : "Il"} te revient` : ""}</small></button></li>`).join("")}</ul></section><section><h2>Tu obtiens</h2><ul class="fabs finies"><li><button class="fab" data-a="voir-objet" data-v="${x.c.f[0]}">${obj(x.c.f[0])}<b class="num">${rb(x.vente)}</b><strong>${e(nomX(x))}</strong><small>Revendu à ${e(vendeur(o.v) || "un vendeur")}</small></button></li></ul></section></div>`,
    detail: `<div class="calcul"><h2>${e(o.n)}</h2><dl class="addition"><div class="plus"><dt>${o.v ? tete(o.v) : ""}Revendu à ${e(vendeur(o.v) || "un vendeur")}${x.c.f[1] > 1 ? `, ×${x.c.f[1]}` : ""}</dt><dd>${rb(x.vente)}</dd></div>${x.lignes.map(l => `<div class="${l.ai ? "ai" : ""}"><dt>${obj(l.id)}${e(objet(l.id).n)}${l.n !== 1 ? ` ×${nombre(l.n)}` : ""}${l.achat ? `<small>Chez ${e(vendeur(l.achat.v))}</small>` : lu() && !l.ai ? `<small>${e(absent(l))}</small>` : ""}</dt><dd>${l.outil ? l.achat ? rb(l.achat.prix) + ", te reste" : "Te revient" : "− " + rb(l.total)}</dd></div>`).join("")}${x.c.s === SANITAIRES ? "" : `<div><dt>${obj(JERRICAN)}Carburant, ${temps(x.c.t)}${x.fuel < 1 ? "<small>Le générateur tourne déjà</small>" : ""}</dt><dd>${x.fuel < 1 ? rb(0) : "− " + rb(x.fuel)}</dd></div>`}</dl>
  ${cercle ? `<p class="garde-un">${ic("condition")}Le cercle des cultistes en donne aussi : ${cercle.de.map(([id, n]) => `${n} ${e(objet(id).c)}`).join(", ")}</p>` : ""}
  <p class="l-doux">Ce que tu as compte pour sa revente, ce qui manque pour son prix chez tes vendeurs. ${x.c.s === SANITAIRES ? "Cet atelier marche sans électricité." : "Lancées ensemble, tes fabrications se partagent le carburant."}</p></div>` };
}
// Une fabrication par station, sans promettre deux fois le même ingrédient.
export function pretes(l) {
  const pris = {}, vues = new Set(), out = [];
  for (const x of l.filter(x => x.tout).sort((a, b) => b.heure - a.heure)) {
    if (vues.has(x.s.id) || x.lignes.some(l => !l.outil && libre(l.id) - (pris[l.id] || 0) < l.n)) continue;
    vues.add(x.s.id); out.push(x); for (const l of x.lignes) if (!l.outil) pris[l.id] = (pris[l.id] || 0) + l.n;
  }
  return out;
}
function amelioration() {
  const x = chantier(); if (!x) return ""; const m = x.o.filter(o => o.a < o.n);
  return `<section class="amelio">${pic(x.s.i, "station")}<span><b>${e(x.s.n)} niveau ${x.l.n}</b><small>${m.length ? `Il manque ${m.slice(0, 2).map(o => estArgent(o.id) ? "de l'argent" : `${o.n - o.a} ${e(objet(o.id).c)}`).join(", ")}${m.length > 2 ? ` et ${pl(m.length - 2, "autre")}` : ""}` : "Tu as tout pour la construire"}</small></span>${m.length ? "" : `<button class="l-btn l-second" data-a="construit" data-v="${x.s.id}">Construite</button>`}</section>`;
}
const rentables = l => l.filter(x => x.possible && avisCraft(x) === "bon" && !S.etat.lance[x.s.id]);
export const nomX = x => `${objet(x.c.f[0]).c}${x.c.f[1] > 1 ? ` ×${x.c.f[1]}` : ""}`, aLancer = () => pretes(rentables(tousLes())), finies = () => Object.entries(S.etat.lance || {}).filter(([s]) => enCours(s) === "C'est prêt").map(([s, l]) => ({ s: station(s), c: S.C.crafts.find(c => c.id === l.c) })).filter(x => x.s && x.c);
setInterval(() => { if (S.page === "planque" && S.sous.planque === "fabriquer" && Object.keys(S.etat.lance).length && !$("#dessus").innerHTML) rendre(); }, 6e4); // le temps qui reste avance tout seul
export const vues = { "planque/fabriquer": fabriquer };
const garde = f => v => { f(v); maj(); rendre(); };
export const actions = {
  atelier: v => { S.atelier = v; S.craft = null; S.plus = false; rendre(); }, craft: v => { S.craft = v; S.plus = false; rendre(); }, "noel-fini": garde(v => { (S.etat.noel ||= {})[v] = true; }),
  "niveau-station": garde(v => { const [id, d] = v.split("|"), max = station(id).niveaux.length; S.etat.planque[id] = Math.min(max, Math.max(0, (S.etat.planque[id] || 0) + +d)); S.etat.planqueVue = true; S.craft = null; }),
  "voir-craft": v => { const [s, c] = v.split("|"); S.atelier = s; S.craft = c; aller("planque", { sous: { ...S.sous, planque: "fabriquer" } }); },
  recuperee: garde(l => { for (const s of l.split(",")) delete S.etat.lance[s]; S.craft = null; }),
  lancer: v => { // les ingrédients partent du coffre, le compte à rebours démarre
    const [s, c] = v.split("|"), avant = structuredClone({ coffre: S.etat.coffre, lance: S.etat.lance }), x = S.C.crafts.find(x => x.id === c);
    const la = S.etat.lance[s], k = coffre(), cases = k.cases || [];
    if (la?.c === c) { if (la.pris?.length && la.t === k.t && Date.now() < la.fin) replacer(la.pris); delete S.etat.lance[s]; maj(); return rendre(); } // arrêtée avant la fin, elle rend ses ingrédients
    const l = calcul(x); consommer(l.lignes.filter(y => !y.outil)); S.etat.lance[s] = { c, fin: Date.now() + x.t * 1000, pris: cases.filter(y => !k.cases.includes(y)), t: k.t }; maj(); rendre();
    dire(`<p><b>${e(objet(x.f[0]).c)} lancé</b><span>Prêt dans ${temps(x.t)}</span></p>`, () => { Object.assign(S.etat, avant); maj(); rendre(); });
  },
};
