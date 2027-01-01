// Les tier lists : un rayon à la fois, du meilleur au pire. Tu touches un objet, sa fiche dit ses plus, ses moins et comment l'avoir.
import { e, pl } from "../outils.js"; import { S, nb, obj, objet, vendeur, rendre } from "./demo.js";
import { moyens, enBref } from "./avoir.js"; import { reste } from "./pages.js"; import { mil } from "./ramasser.js"; import { descendre } from "./trouver.js"; import { arret, ligne, rangee } from "./ligne.js"; import { trocLibre, trocPromis } from "./tri.js";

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

const tuile = (x, choisi, mieux) => `<li><button data-a="tl-voir" data-v="${cle(x)}" aria-pressed="${choisi}" class="${aToi(x) ? "a-toi" : x.pas || possible(x) ? "" : "ferme"}${mieux ? " mieux" : ""}">${obj(x.ids[0])}<span><b>${e(nom(x))}</b><small>${x.pas ? `Course à ${x.pas[0]}\u00a0m<br>Marche à ${x.pas[1]}\u00a0m${aToi(x) ? "<br>Tu l'as" : ""}` : e(etat(x))}</small></span></button></li>`;
const liste = (l, c) => (l || []).map(t => `<li class="${c}">${e(t)}</li>`).join("");
function munitions(x) {
  const l = balles(x), ici = l.filter(b => b.m).slice(0, 3), coffre = l.filter(b => b.a > 0).slice(0, 4), top = l[0], fusils = armes(x).slice(0, 3);
  const item = (id, h) => `<li>${rangee(obj(id), e(objet(id).c), h, "", `data-a="voir-objet" data-v="${id}"`)}</li>`, chez = m => m.t === "achat" ? `${e(vendeur(m.v))}, ${prix(m.p)}` : `${e(vendeur(m.v))}, en échange`;
  return `<h3 class="l-titre">Chez tes vendeurs</h3>${ici.length ? `<ul>${ici.map(b => item(b.id, `Perce ${b.pen}, dégâts ${b.d}<br>${chez(b.m)}`)).join("")}</ul>` : `<p>Aucune balle à ton niveau. La meilleure du jeu : ${e(objet(top.id).c)}, perce ${top.pen}.</p>`}${coffre.length ? `<h3 class="l-titre">Dans ton coffre</h3><p class="tl-coffre">${coffre.map(b => `${e(objet(b.id).c)}, perce ${b.pen}`).join("<br>")}</p>` : ""}${fusils.length ? `<h3 class="l-titre">Avec quelle arme</h3><ul>${fusils.map(({ a, m, toi }) => item(a.id, toi ? "Tu l'as" : chez(m))).join("")}</ul>` : ""}`;
}
function fiche(x) {
  const R = S.R.sources, s = (x.s || []).map(i => R[i]).filter(Boolean);
  return `<aside class="l-fond tl-fiche" data-defile="tl-${e(cle(x))}" aria-live="polite"><header class="tl-tete">${obj(x.ids[0])}<div><h2>${e(nom(x))}</h2><p>Rang <b>${rang(x)}</b>${x.cal ? "" : `. <span class="${aToi(x) ? "a-toi" : ""}">${e(etat(x))}</span>`}</p>${!x.cal && promis(x) ? `<p>Mais ${e(promis(x))}</p>` : ""}</div></header>
    <div class="l-actes">${x.cal ? "" : aToi(x) ? `<button class="l-btn" data-a="voir-objet" data-v="${x.ids.find(id => reste(id) > 0)}">Sa fiche</button>` : `<button class="l-btn" data-a="avoir" data-v="${version(x)}">Comment l'avoir</button>`}<details class="tl-sources"><summary>${x.accord === "un seul avis" && s.length > 1 ? "Peu de guides en parlent" : ACCORD[x.accord] || ""}${s.length ? `, ${pl(s.length, "source")}` : ""}</summary>${s.map(z => e(`${z.n}${z.d ? `, ${z.d}` : ""}`)).join("<br>")}</details></div>
    <ul class="l-pour">${liste(x.plus, "")}${liste(x.moins, "l-contre")}</ul>${x.chiffres?.length ? `<dl>${x.chiffres.map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join("")}</dl>` : ""}${x.cal ? munitions(x) : ""}</aside>`;
}
const rayon = k => p => {
  const l = [...S.R[k]].sort((a, b) => RANGS.indexOf(rang(a)) - RANGS.indexOf(rang(b)) || (k === "calibre" && ordre === "perce" ? (possible(b) ? maBalle(b).pen : 0) - (possible(a) ? maBalle(a).pen : 0) : k === "audio" ? b.pas[0] - a.pas[0] : 0)), ton = k === "calibre" && ordre === "perce" ? l.filter(possible).sort((a, b) => maBalle(b).pen - maBalle(a).pen)[0] : conseille(l), x = l.find(x => cle(x) === vu[k]) || ton || l[0], fermes = l.filter(x => !possible(x)).length;
  p.innerHTML = `<div class="l-deux l-classement tl"><section class="l-fil" data-defile="tl-${k}"><h1>${ton ? k === "calibre" && ordre === "perce" ? `À ton niveau, ${e(nom(ton))} perce le plus` : `Ton meilleur choix\u00a0: ${e(nom(ton)).replaceAll("-", "\u2011")}` : "Rien à ton niveau pour l'instant"}</h1>${ton ? `<p>${k === "calibre" && ordre === "perce" ? "Avec la meilleure balle du jeu : S perce la classe 6, A la 5, B la 4, C la 3" : k === "audio" ? "Classés selon la distance où tu entends des pas. Sans rien, une course s'entend à 55 m. Les tirs portent aussi loin avec tous." : e(ton.plus[0] || "")}</p>` : ""}${k === "calibre" ? `<div class="l-onglets" role="group" aria-label="Classer par">${ORDRES.map(([o, n]) => `<button data-a="tl-ordre" data-v="${o}" aria-pressed="${o === ordre}">${n}</button>`).join("")}</div>` : fermes && k !== "audio" ? `<p class="l-doux tl-fermes">En sombre, ${pl(fermes, "objet")} que tes vendeurs n'ont pas encore</p>` : ""}
    ${ligne(RANGS.map(r => [r, l.filter(x => rang(x) === r)]).filter(([, m]) => m.length).map(([r, m]) => arret(m.includes(x) ? "fait suite-attente" : "", r, "", "", { plus: `<ul class="tl-tuiles">${m.map(y => tuile(y, y === x, y === ton)).join("")}</ul>` })), "tl-rangs")}</section>${fiche(x)}</div>`;
};
export const vues = { "autre/audio": rayon("audio"), "autre/casques": rayon("casque"), "autre/gilets": rayon("gilet"), "autre/calibres": rayon("calibre") };
const RAYON = { audio: "audio", casques: "casque", gilets: "gilet", calibres: "calibre" };
export const actions = { "tl-voir": v => { vu[RAYON[S.sous.autre]] = v; rendre(); descendre(".tl-fiche"); }, "tl-ordre": v => { ordre = v; rendre(); } };
