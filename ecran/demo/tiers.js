// Les tier lists : un rayon à la fois, du meilleur au pire. Tu touches un objet, sa fiche dit ses plus, ses moins et comment l'avoir.
import { e, pl } from "../outils.js"; import { S, nb, obj, objet, vendeur, rendre } from "./demo.js";
import { moyens, enBref } from "./avoir.js"; import { reste } from "./pages.js"; import { mil } from "./ramasser.js"; import { descendre } from "./trouver.js"; import { trocLibre, trocPromis } from "./tri.js";

const RANGS = ["S", "A", "B", "C", "D"], ORDRES = [["fort", "Les plus forts"], ["perce", "Ce qui perce"], ["prix", "Qualité-prix"]], ACCORD = { "d'accord": "Les guides sont d'accord", partagé: "Les guides ne sont pas d'accord entre eux", "un seul avis": "Un seul guide en parle", "chiffres seuls": "Aucun avis trouvé, rang tiré des chiffres du jeu" };
let ordre = "fort"; const vu = {}; // l'objet ouvert, rayon par rayon
const prix = p => p < 1e3 ? `${nb(Math.round(p))} ₽` : mil(p); // une balle coûte quelques centaines de roubles
const cle = x => x.cal || x.ids[0], nom = x => x.nom || objet(x.ids[0]).c, rang = x => x.cal ? x[ordre] : x.r;
// Ce que tu peux avoir maintenant. Un casque existe en plusieurs couleurs : la moins chère compte.
const aToi = x => !x.cal && x.ids.some(id => reste(id) > 0), offres = x => x.ids.flatMap(id => moyens(id).map(m => ({ ...m, id }))), offre = x => offres(x).filter(m => m.ok).sort((a, b) => (a.p ?? 1e9) - (b.p ?? 1e9))[0];
// Ce que tu peux prendre sans rien perdre : à toi, acheté, ou échangé sans toucher à un objet promis. À rang égal, le moins cher.
const cout = x => x.cal ? possible(x) ? 0 : Infinity : aToi(x) ? 0 : Math.min(...offres(x).filter(m => m.ok && (m.t === "achat" || trocLibre(m, m.id))).map(m => m.p ?? 1), Infinity);
const conseille = l => l.filter(x => cout(x) < Infinity).sort((a, b) => RANGS.indexOf(rang(a)) - RANGS.indexOf(rang(b)) || cout(a) - cout(b))[0];
const promis = x => { const m = !x.cal && !aToi(x) && offre(x); return m?.t === "troc" ? trocPromis(m, m.id) : ""; };
// La couleur à montrer : celle qu'un vendeur propose, même plus tard, avant celle qui ne se trouve qu'en raid.
const version = x => (offre(x) || offres(x).sort((a, b) => !!a.ferme - !!b.ferme || a.n - b.n)[0])?.id || x.ids[0];
const balles = x => S.D.balles.filter(b => b.cal === x.cal).map(b => ({ ...b, m: moyens(b.id).filter(m => m.ok).sort((a, b) => (a.t === "troc") - (b.t === "troc"))[0], a: reste(b.id) })).sort((a, b) => b.pen - a.pen);
const armes = x => S.D.armes.filter(a => a.cal === x.cal).map(a => ({ a, m: moyens(a.id).find(m => m.ok), toi: reste(a.id) > 0 || reste(a.base) > 0 })).filter(z => z.toi || z.m).sort((a, b) => b.toi - a.toi || (a.m?.p ?? 1e9) - (b.m?.p ?? 1e9)).filter((z, i, t) => t.findIndex(y => y.a.base === z.a.base) === i);
const maBalle = x => balles(x).find(b => b.m); // chez un vendeur : une pile rare de ton coffre ne fait pas un calibre à jouer
const possible = x => x.cal ? !!maBalle(x) && armes(x).length > 0 : aToi(x) || !!offre(x);
const etat = x => x.cal ? (b => !b ? "Pas de balle à ton niveau" : armes(x).length ? `${objet(b.id).c}, perce ${b.pen}` : "Pas d'arme à ton niveau")(maBalle(x)) : aToi(x) ? "Tu l'as" : (m => m ? m.t === "achat" ? `${vendeur(m.v)}, ${prix(m.p)}` : `${vendeur(m.v)}, en échange` : enBref(version(x)).t)(offre(x));

const tuile = (x, choisi) => `<li><button data-a="tl-voir" data-v="${cle(x)}" aria-pressed="${choisi}" class="${aToi(x) ? "a-toi" : x.pas || possible(x) ? "" : "ferme"}">${obj(x.ids[0])}<b>${e(nom(x))}</b><small>${x.pas ? `Course à ${x.pas[0]} m<br>Marche à ${x.pas[1]} m${aToi(x) ? "<br>Tu l'as" : ""}` : e(etat(x))}</small></button></li>`;
const liste = (l, c) => l?.length ? `<ul class="${c}">${l.map(t => `<li>${e(t)}</li>`).join("")}</ul>` : "";
function munitions(x) {
  const l = balles(x), ici = l.filter(b => b.m).slice(0, 3), coffre = l.filter(b => b.a > 0).slice(0, 4), top = l[0], fusils = armes(x).slice(0, 3);
  const ligne = (id, h) => `<li><button data-a="voir-objet" data-v="${id}">${obj(id)}<b>${e(objet(id).c)}</b><small>${h}</small></button></li>`, chez = m => m.t === "achat" ? `${e(vendeur(m.v))}, ${prix(m.p)}` : `${e(vendeur(m.v))}, en échange`;
  return `<h3>Chez tes vendeurs</h3>${ici.length ? `<ul class="tl-lignes">${ici.map(b => ligne(b.id, `Perce ${b.pen}, dégâts ${b.d}<br>${chez(b.m)}`)).join("")}</ul>` : `<p>Aucune balle à ton niveau. La meilleure du jeu : ${e(objet(top.id).c)}, perce ${top.pen}.</p>`}${coffre.length ? `<h3>Dans ton coffre</h3><p class="tl-coffre">${coffre.map(b => `${e(objet(b.id).c)}, perce ${b.pen}`).join("<br>")}</p>` : ""}${fusils.length ? `<h3>Avec quelle arme</h3><ul class="tl-lignes">${fusils.map(({ a, m, toi }) => ligne(a.id, toi ? "Tu l'as" : chez(m))).join("")}</ul>` : ""}`;
}
function fiche(x) {
  const R = S.R.sources, s = (x.s || []).map(i => R[i]).filter(Boolean);
  return `<aside class="tl-fiche" aria-live="polite"><div class="tl-objet">${obj(x.ids[0])}</div><header><h2>${e(nom(x))}</h2><strong class="r-${rang(x)}">${rang(x)}</strong></header>${x.cal ? "" : `<p class="tl-avoir${aToi(x) ? " a-toi" : ""}">${e(etat(x))}${promis(x) ? `<br>Mais ${e(promis(x))}` : ""}</p>`}<div class="tl-suite" data-defile="tl-${e(cle(x))}">
    <div class="tl-avis">${liste(x.plus, "plus")}${liste(x.moins, "moins")}</div>${x.chiffres?.length ? `<dl>${x.chiffres.map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join("")}</dl>` : ""}${x.cal ? munitions(x) : ""}
    <details class="tl-sources"><summary>${x.accord === "un seul avis" && s.length > 1 ? "Peu de guides en parlent" : ACCORD[x.accord] || ""}${s.length ? `, ${pl(s.length, "source")}` : ""}</summary>${s.map(z => e(`${z.n}${z.d ? `, ${z.d}` : ""}`)).join("<br>")}</details></div>${x.cal ? "" : aToi(x) ? `<button class="doux" data-a="voir-objet" data-v="${x.ids.find(id => reste(id) > 0)}">Sa fiche</button>` : `<button class="doux" data-a="avoir" data-v="${version(x)}">Comment l'avoir</button>`}</aside>`;
}
const rayon = k => p => {
  const l = [...S.R[k]].sort((a, b) => RANGS.indexOf(rang(a)) - RANGS.indexOf(rang(b)) || (k === "calibre" && ordre === "perce" ? (possible(b) ? maBalle(b).pen : 0) - (possible(a) ? maBalle(a).pen : 0) : k === "audio" ? b.pas[0] - a.pas[0] : 0)), ton = k === "calibre" && ordre === "perce" ? l.filter(possible).sort((a, b) => maBalle(b).pen - maBalle(a).pen)[0] : conseille(l), x = l.find(x => cle(x) === vu[k]) || ton || l[0], fermes = l.filter(x => !possible(x)).length;
  p.innerHTML = `<section class="tl"><header><div><h1>${ton ? k === "calibre" && ordre === "perce" ? `À ton niveau, ${e(nom(ton))} perce le plus` : `Ton meilleur choix : ${e(nom(ton))}` : "Rien à ton niveau pour l'instant"}</h1>${ton ? `<p>${k === "calibre" && ordre === "perce" ? "Avec la meilleure balle du jeu : S perce la classe 6, A la 5, B la 4, C la 3" : k === "audio" ? "Classés selon la distance où tu entends des pas. Sans rien, une course s'entend à 55 m. Les tirs portent aussi loin avec tous." : e(ton.plus[0] || "")}</p>` : ""}</div>${k === "calibre" ? `<div class="seul" role="group" aria-label="Classer par">${ORDRES.map(([o, n]) => `<button data-a="tl-ordre" data-v="${o}" aria-pressed="${o === ordre}">${n}</button>`).join("")}</div>` : fermes && k !== "audio" ? `<p>En sombre, ${pl(fermes, "objet")} que tes vendeurs n'ont pas encore</p>` : ""}</header>
    <div class="tl-rangs" data-defile="tl-${k}">${RANGS.map(r => [r, l.filter(x => rang(x) === r)]).filter(([, m]) => m.length).map(([r, m]) => `<div class="tl-rang"><strong class="r-${r}">${r}</strong><ul>${m.map(y => tuile(y, y === x)).join("")}</ul></div>`).join("")}</div></section>${fiche(x)}`;
};
export const vues = { "autre/audio": rayon("audio"), "autre/casques": rayon("casque"), "autre/gilets": rayon("gilet"), "autre/calibres": rayon("calibre") };
const RAYON = { audio: "audio", casques: "casque", gilets: "gilet", calibres: "calibre" };
export const actions = { "tl-voir": v => { vu[RAYON[S.sous.autre]] = v; rendre(); descendre(".tl-fiche"); }, "tl-ordre": v => { ordre = v; rendre(); } };
