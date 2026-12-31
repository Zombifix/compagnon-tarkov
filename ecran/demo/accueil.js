// L'accueil : ce qui presse d'abord, puis trois raids, un par envie. La liste complète des quêtes reste à un geste.
import { e, pl } from "../outils.js"; import * as C from "../cerveau.js";
import { S, obj, objet, tete, vendeur, carte, maj, versCarte, rendre, aller } from "./demo.js";
import { ilya, goonsVus, KNIGHT, pic } from "./demo.js"; import { dimensions, fichier, ou } from "./carte.js"; import { arrondi, lu, parPrix, place, reponses, somme } from "./tri.js"; import { aLancer, finies, nomX } from "./fabriquer.js"; import { coffre as coffreLu, morceau, relecture } from "./coffre.js";
import { connue, court, poids } from "./quetes.js"; import { completer, dit, quetesDe } from "./liste.js"; import { donneurs } from "./valider.js"; import { etapes } from "./missions.js"; import { resume, routes } from "./route.js"; import { vraisBoss } from "./raid.js"; import { chances } from "./guide.js";

// ---------- Ce qui presse ----------
const PLEIN = 40, CHER = 3e5; // en dessous, ton coffre peut attendre le prochain raid
const image = (id, nom, sous, c = "") => `<li class="${c}">${obj(id)}<b>${e(nom)}</b><span>${e(sous)}</span></li>`, HAUT = 12;
// Ton coffre vu d'un coup, douze rangées par colonne : ce qui est relu s'allume.
function planCoffre() { const { sur, vues } = coffreLu().relu, v = new Set(vues); return `<li class="plan-coffre" role="img" aria-label="${relecture()} de ton coffre relu">${Array.from({ length: Math.ceil(sur / HAUT) }, (_, c) => `<i>${Array.from({ length: Math.min(HAUT, sur - c * HAUT) }, (_, r) => `<u${v.has(c * HAUT + r) ? ' class="vu"' : ""}></u>`).join("")}</i>`).join("")}</li>`; }
function coffre() {
  if (!lu()) return null; const { vends } = reponses(), s = somme(vends), p = place(vends), images = parPrix(vends).slice(0, 4).map(g => image(g[0].id, `${objet(g[0].id).c}${g.length > 1 ? ` ×${g.length}` : ""}`, arrondi(somme(g))));
  if (relecture()) return { id: "relire", titre: "Ton coffre a changé, finis de le relire", dit: `${relecture()} relu. En jeu, montre ${morceau()} de ton coffre et rappuie sur SCAN. Ensuite je te dis quoi vendre.`, bouton: "Voir mon coffre", va: "butin/coffre", images: [planCoffre()] };
  if (s < CHER && p < PLEIN) return null;
  return { id: "coffre", titre: `Vide ton coffre, ${arrondi(Math.floor(s / 1e4) * 1e4)} y dorment`, dit: `${pl(vends.length, "objet ne sert", "objets ne servent")} ni à une quête, ni à ta planque. Tu libères ${pl(p, "case")} avant de repartir.`, bouton: "Voir quoi vendre", va: "butin/coffre", images };
}
function fabrication() {
  const f = finies(), l = lu() ? aLancer() : []; if (f.length) return { id: "finies", titre: `Récupère ${f.length > 1 ? `tes ${f.length} fabrications` : nomX(f[0])}`, dit: "C'est prêt dans ta planque. Relance la station avant de partir.", bouton: "Voir ma planque", va: "planque/fabriquer", images: f.slice(0, 4).map(x => image(x.c.f[0], nomX(x), x.s.n)) };
  if (!l.length) return null; const g = C.gainEnsemble(l);
  return { id: "lancer", titre: l.length > 1 ? `Lance ${l.length} fabrications, gagne ${arrondi(g)}` : `Fabrique ${nomX(l[0])}, gagne ${arrondi(g)}`, dit: "Tu as déjà tout ce qu'il faut. Ça tourne pendant ton raid.", bouton: "Voir quoi lancer", va: "planque/fabriquer", images: [...l.length === 1 ? [...l[0].lignes.slice(0, 3).map((y, _, t) => image(y.id, `${objet(y.id)[t.some(z => z !== y && objet(z.id).c === objet(y.id).c) ? "n" : "c"]}${y.n > 1 ? ` ×${Math.ceil(y.n)}` : ""}`, "Tu l'as", "petit ok")), `<li class="fleche" aria-hidden="true">→</li>`] : [], ...l.slice(0, 4).map(x => image(x.c.f[0], nomX(x), `+ ${arrondi(x.gain)}`))] };
}
const presse = () => [coffre, fabrication].map(f => f()).find(x => x && !S.remis?.[x.id]);

// ---------- Trois raids ----------
const DOLLARS = "5696686a4bdc2da3298b456a", lieu = x => x.arrets[0]?.nom || "", cartes = () => S.jeu.cartes.filter(connue), pretes = c => quetesDe(c).filter(x => x.prete && x.arrets.length);
// Le plus gros rangement qu'un vendeur met en vente à ce niveau, sans quête à finir : la récompense qu'on voit.
const caisse = (v, n) => Object.keys(S.C.objets).filter(id => /\bcase$/i.test(S.C.objets[id][2])).flatMap(id => objet(id).achats.filter(a => a.v === v && a.n === n && !a.q).map(a => ({ id, p: a.p }))).sort((a, b) => b.p - a.p)[0]?.id;
// Le vendeur le plus proche de monter, et la carte où ses quêtes avancent le plus.
function unVendeur() {
  const l = donneurs().map(id => ({ id, ch: C.chemin(S.jeu, S.etat, S.an, id) })).filter(x => x.ch?.ok && x.ch.n).sort((a, b) => a.ch.n - b.ch.n);
  for (const { id, ch } of l) {
    const la = cartes().map(c => ({ c, l: pretes(c).filter(x => x.q.vendeur === id && ch.qs.includes(x.q)).sort((a, b) => (b.q.rep || 0) - (a.q.rep || 0) || poids(b.q) - poids(a.q)) })).filter(x => x.l.length).sort((a, b) => b.l.length - a.l.length || pretes(b.c).length - pretes(a.c).length)[0]; if (!la) continue;
    const [un, deux] = la.l, assez = la.l.slice(0, 3).findIndex((_, i, l) => l.slice(0, i + 1).reduce((s, x) => s + (x.q.rep || 0), 0) >= ch.pal.manque - 1e-9) + 1, encore = assez ? 0 : Math.max(1, ch.n - Math.min(3, la.l.length)), gros = caisse(id, ch.pal.n); return { c: la.c, p: un.arrets[0], signe: tete(id), gros, envie: gros ? `À débloquer : ${objet(gros).n}` : "Fais monter un vendeur", titre: `${vendeur(id)} niveau ${ch.pal.n}`, dit: `${dit(un)}${lieu(un) ? ` à ${lieu(un)}` : ""}. ${encore > 0 ? `Après ce raid, plus que ${pl(encore, "quête")}.` : assez > 1 ? `Avec ${assez > 2 ? pl(assez - 1, "autre quête", "autres quêtes") : deux.q.nom}, c'est gagné.` : "Ça suffit."}`, quetes: la.l.slice(0, 3).map(x => x.q.id) };
  }
}
function unButin() { const x = routes()[0]; if (!x) return; const r = resume(x), o = r.objet; return { c: r.carte, p: C.milieu(x.la[0].l), signe: obj(o.id), envie: "Remplis ton sac", titre: r.titre, dit: `Il te manque ${o.n} ${objet(o.id).n}. ${r.arrets > 1 && r.lieu ? "Commence par" : "Fouille"} ${r.lieu || court(r.carte)}.`, but: x.id }; }
// Un boss qu'une de tes quêtes demande : le plus probable, sur la carte où tu as le plus à faire.
function uneChasse(pris) {
  const x = cartes().filter(c => !pris.has(c.id)).flatMap(c => quetesDe(c).filter(x => x.prete).flatMap(x => x.q.objectifs.filter(o => !o.opt && !S.etat.objectifs[o.id] && o.cartes.includes(c.id) && C.cibleDe(o) === "boss").flatMap(o => c.boss.filter(b => o.cibles.includes(b.id) && b.zones.length).map(b => ({ c, q: x.q, b, note: b.chance * pretes(c).length }))))).sort((a, b) => b.note - a.note)[0]; if (!x) return;
  const lieux = [...new Set(x.b.zones.map(z => C.nomLieu(x.c, z)))].slice(0, 2);
  return { c: x.c, p: x.b.zones[0], signe: pic(x.b.portrait, "tete", x.b.nom), gros: x.q.objectifs.find(o => o.fir && o.objets.length === 1)?.objets[0], envie: "Chasse un boss", titre: x.b.nom, dit: `${x.b.chance >= .95 ? "Il est toujours là" : x.b.chance < .05 ? "Il est rarement là" : `Il est là ${chances(x.b.chance)}`}, à ${lieux.join(" ou à ")}.`, quetes: [x.q.id], boss: x.b.id };
}
function uneHistoire() { // l'étape suivante qui se joue en raid, avec ce qu'il faut régler avant
  const usd = S.etat.argent?.usd, l = etapes(), x = l.find(y => y[3]); if (!x) return; const c = carte(x[3]), avant = l.filter(y => y[1] === x[1] && !y[3]).map(y => y[2]), fais = [...avant, avant.length ? x[4].replace(/^./, m => m.toLowerCase()) : x[4]].join(", puis ");
  return { c, p: C.milieu(c.sorties), signe: "", gros: /\$/.test(avant[0]) && DOLLARS, envie: "Débloque la suite de l'histoire", titre: `Chapitre ${x[1]}`, dit: (x[1] === "Tour" && avant.length && usd < 8000 ? `Il te faut 8 000 $, tu en as ${usd.toLocaleString("fr-FR")}. ${x[4]}` : fais) + "." };
}
function desQuetes(pris) { const r = S.rang.find(r => r.pretes && !pris.has(r.carte.id)); if (!r) return; const [un] = pretes(r.carte).sort((a, b) => poids(b.q) - poids(a.q)); return un && { c: r.carte, p: un.arrets[0], signe: tete(un.q.vendeur), envie: "Avance tes quêtes", titre: pl(r.pretes, "quête prête", "quêtes prêtes"), dit: `${dit(un)}${lieu(un) ? ` à ${lieu(un)}` : ""}.` }; }
export function raids() {
  const l = [], pris = new Set(), a = x => { if (x && l.length < 3 && !pris.has(x.c.id)) { pris.add(x.c.id); l.push(x); } };
  a(unVendeur()); const suite = uneHistoire(); a(uneChasse(new Set([...pris, suite?.c.id]))); a(suite); a(unButin()); while (l.length < 3) { const x = desQuetes(pris); if (!x) break; a(x); } return l;
}
// Ce qui se ramasse sur la même carte pour ta planque ou une quête : jamais le but, toujours en plus.
function auPassage(x, dits) { const rang = r => r.la.findIndex(y => y.c === x.c), r = routes().filter(r => r.id !== x.but && !dits.has(r.id) && rang(r) >= 0 && rang(r) < 3).sort((a, b) => a.quand - b.quand || rang(a) - rang(b) || b.note - a.note)[0]; if (!r) return ""; dits.add(r.id); const { objet: o } = resume(r); return `<span class="passage">${obj(o.id)}<span>Au passage, ${o.n > 1 ? `${o.n} ` : ""}${e(objet(o.id).c)} pour ${e(r.pour.find(p => / niveau \d/.test(p)) || r.pour[0])}</span></span>`; }
function risque(c) {
  const l = vraisBoss(c).filter(b => b.chance >= .15).sort((a, b) => b.chance - a.chance), s = l.reduce((s, b) => s + b.chance, 0), [mot, ton] = s >= .55 ? ["Risqué", "rouge"] : s ? ["Moyen", "ambre"] : ["Calme", "vert"], vus = l.slice(0, 2), egal = vus.length > 1 && chances(vus[0].chance) === chances(vus[1].chance);
  return `<b class="${ton}">${mot}</b>, ${!s ? "aucun boss probable" : egal ? `${e(vus.map(b => b.nom).join(" et "))} : ${chances(vus[0].chance)} chacun` : vus.map(b => `${e(b.nom)} : ${chances(b.chance)}`).join(", ")}`;
}
const fond = x => { const { l, h } = dimensions(x.c.id), W = 175, H = W * h / l, [a, b] = ou(x.c.id, x.p); return `background-image:url('${fichier(x.c.id)}');background-size:${W}rem ${H.toFixed(1)}rem;background-position:${Math.min(0, Math.max(64 - W, 38 - a / l * W)).toFixed(1)}rem ${Math.min(0, 16 - b / h * H).toFixed(1)}rem`; };
const tuile = (x, i, dits) => `<button class="un-raid" data-a="ce-raid" data-v="${i}"><i style="${fond(x)}"></i><span class="tuile-haut">${x.signe}<span><em>${e(court(x.c))}</em>${pl(pretes(x.c).length, "quête prête", "quêtes prêtes")}</span></span>${goonsVus()?.carte === x.c.id ? `<span class="goons-la">${pic(KNIGHT(), "tete")}Goons, ${ilya(goonsVus().t)}</span>` : ""}${x.gros ? obj(x.gros, "gros") : ""}<span class="txt"><small>${x.envie}</small><strong>${e(x.titre)}</strong><span>${e(x.dit)}</span>${auPassage(x, dits)}<span class="risque">${risque(x.c)}</span></span></button>`;
export function accueil(p) {
  const x = presse(), l = S.raids = raids(), calme = [lu() && !relecture() && !coffre() && "Coffre rangé", Object.keys(S.etat.lance || {}).length && "fabrications lancées"].filter(Boolean).join(", ").replace(/^./, m => m.toUpperCase());
  const avec = `<div class="qui-part"><button class="lien" data-a="sous" data-v="accueil/liste">Choisir mes quêtes</button><div class="seul" role="group" aria-label="Tu joues">${[["", "Seul"], ["1", "Avec des potes"]].map(([v, n]) => `<button data-a="groupe" data-v="${v}" aria-pressed="${!!S.etat.groupe === !!v}">${n}</button>`).join("")}</div></div>`;
  const dits = new Set(); p.innerHTML = `<div class="mon-accueil ${x ? "" : "calme"}">${x ? `<section class="presse"><div><h1>${e(x.titre)}</h1><p>${e(x.dit)}</p><div class="gestes-a"><button class="grand" data-a="sous" data-v="${x.va}">${x.bouton}</button><button class="lien" data-a="pas-maintenant" data-v="${x.id}">Pas maintenant</button></div></div><ul>${x.images.join("")}</ul></section><header><h2>Ensuite, choisis ton raid</h2>${avec}</header>` : `<header><div><h1>Rien ne presse, tu pars pour quoi ?</h1>${calme ? `<p>${calme}.</p>` : ""}</div>${avec}</header>`}
  <section class="trois-raids">${l.map((x, i) => tuile(x, i, dits)).join("")}</section></div>`;
}
export const vues = { "accueil/briefing": accueil };
export const actions = {
  "pas-maintenant": v => { (S.remis ||= {})[v] = true; rendre(); },
  "ce-raid": v => { // la carte, ses quêtes cochées, puis le départ
    const x = S.raids?.[+v]; if (!x) return; versCarte(x.c.id); S.partout = false; S.etat.focus = null; if (x.quetes) completer(x.c, x.quetes); S.but = x.but || null; S.pourRoute = !!x.but; maj(); aller("accueil", { sous: { ...S.sous, accueil: "depart" } });
  },
};
