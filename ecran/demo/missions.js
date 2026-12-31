// Missions : tu reviens de chez les vendeurs, tu coches ce que tu as rendu, une colonne par vendeur. Rien ne bouge avant « C'est rendu ».
import { e, pl, li } from "../outils.js"; import * as C from "../cerveau.js"; import { S, $, obj, objet, tete, vendeur } from "./demo.js";
import { donneurs, finirTout } from "./valider.js"; import { manque, poids } from "./quetes.js";
// Les étapes qui se jouent en raid portent leur carte. L'histoire n'est dans aucune liste de quêtes : ces étapes viennent de Zombifix (30/12/2026). Une étape cochée s'écrit dans S.etat.histoire.
const HISTOIRE = [["tour-dollars", "Tour", "Donne 8 000 $"], ["tour-raids", "Tour", "Survis à 3 raids, dont Shoreline", "shoreline", "Sors vivant de Shoreline"], ["falling-usb", "Falling Skies", "Donne la clé USB à Prapor"], ["witness-mot", "Accidental Witness", "Lis le mot chez Kozlov, Customs", "customs", "Lis le mot sur la porte de Kozlov"]];
const tous = () => [...donneurs(), ...Object.keys(S.jeu.vendeurs).filter(id => S.jeu.vendeurs[id].nom === "Ref")]; // l'ordre du jeu, Ref en dernier
const coches = new Set(); // cochées, pas encore rendues
const nom = q => q.nom.replace(/ \[.*$/, "").replace("The Survivalist Path - ", "").replace("The Huntsman Path - ", "Huntsman, ").replace(/ - Part/, "\u00a0- Part").replace(/Part (\d)/, "Part\u00a0$1");
const ouvertes = () => S.jeu.quetes.filter(q => S.an.statut[q.id] === "ouverte"); export const etapes = () => HISTOIRE.filter(([id]) => !S.etat.histoire?.[id]), sansHistoire = () => Object.fromEntries(HISTOIRE.map(([id]) => [id, 1])); // un nouveau joueur n'en est pas là : ces étapes ne sont pas les siennes
const ligne = (id, h, cle = "") => `<li class="${cle ? "avec-cle" : ""}"><button data-a="cocher" data-v="${id}" role="checkbox" aria-checked="${coches.has(id)}"><i>${li("ok")}</i><span>${h}</span></button>${cle}</li>`;
const histoire = id => HISTOIRE.some(x => x[0] === id), cleDe = q => q.objectifs.filter(o => !o.opt && !S.etat.objectifs[o.id]).map(manque).find(Boolean); // une porte fermée bloque la quête, à n'importe quelle étape
const cle = k => k ? `<button class="m-cle" data-a="voir-objet" data-v="${k}" title="${e(objet(k).n)} te manque" aria-label="${e(objet(k).n)} te manque : où la trouver">${obj(k)}</button>` : "";

const compte = l => { const h = l.filter(histoire).length, q = l.length - h; return [q && pl(q, "quête"), h && pl(h, "étape")].filter(Boolean).join(" et "); };
// Ce que tes coches changeraient : le mot sous chaque vendeur, et la phrase du bas.
function bilan() {
  const pris = ouvertes().filter(q => coches.has(q.id)), apres = C.rendu(S.jeu, S.etat, pris), an = pris.length ? C.analyser(S.jeu, apres) : S.an, nv = (etat, id) => C.niveauVendeur(S.jeu, etat, id), dit = {};
  for (const id of tous()) { const n = nv(apres, id), ch = C.chemin(S.jeu, apres, an, id), monte = n > nv(S.etat, id);
    dit[id] = { monte, mot: monte ? `Passe niveau ${n}` : !n ? "Pas encore ouvert" : !ch ? `Niveau ${n}, au maximum` : ch.ok && ch.n ? `Niveau\u00a0${ch.pal.n} : ${pl(ch.n, "quête")}` : S.etat.niveau < ch.pal.niveau ? `Toi niveau\u00a0${ch.pal.niveau}` : ch.ok ? `Niveau ${ch.pal.n} à ta portée` : `Niveau ${ch.pal.n} : pas encore` }; }
  return { dit, montent: tous().filter(id => dit[id].monte).map(id => `${vendeur(id)} passe niveau ${nv(apres, id)}`).join(", ") };
}
// Une coche ne redessine pas la page : seuls les mots et les couleurs changent, en douceur.
function suivre(p) {
  const { dit, montent } = bilan(), bas = $(".m-bas", p), n = coches.size;
  for (const b of p.querySelectorAll('[data-a="cocher"]')) b.setAttribute("aria-checked", coches.has(b.dataset.v));
  for (const x of p.querySelectorAll("[data-vendeur]")) { const d = dit[x.dataset.vendeur]; x.classList.toggle("monte", d.monte); $("header span", x).textContent = d.mot; }
  bas.classList.toggle("la", n > 0); bas.inert = !n; if (n) { $("b", bas).textContent = compte([...coches]); $("span", bas).textContent = montent; }
}
export function missions(p) {
  const l = ouvertes(), ici = etapes(); for (const id of coches) if (!l.some(q => q.id === id) && !ici.some(x => x[0] === id)) coches.delete(id); // une capture a pu la finir entre-temps
  const duRaid = new Set(Object.values(S.etat.choix || {}).flat()), V = tous().map(id => ({ id, qs: l.filter(q => q.vendeur === id).sort((a, b) => duRaid.has(b.id) - duRaid.has(a.id) || poids(b) - poids(a)) })); // celles que tu as préparées : les plus probables à rendre
  p.innerHTML = `<header class="m-tete"><h1>Coche ce que tu as rendu</h1>${l.some(q => duRaid.has(q.id)) ? `<p><span><b>En jaune</b>, celles de ton raid</span></p>` : ""}${l.some(cleDe) ? `<p>${li("cles")}Il te manque la clé, touche-la</p>` : ""}<button class="lien" data-a="coller-quetes">Coller une capture à la place</button></header>
  <div class="m-cols" data-defile="missions">${ici.length ? `<section class="m-histoire"><header><p><b>Histoire</b><span>${pl(new Set(ici.map(x => x[1])).size, "chapitre ouvert", "chapitres ouverts")}</span></p></header><ul>${ici.map(([id, t, x]) => ligne(id, `${t}<small>${x}</small>`)).join("")}</ul></section>` : ""}${V.map(v => `<section data-vendeur="${v.id}"><header>${tete(v.id)}<p><b>${e(vendeur(v.id))}</b><span></span></p></header><ul>${v.qs.map(q => ligne(q.id, duRaid.has(q.id) ? `<b>${e(nom(q))}</b>` : e(nom(q)), cle(cleDe(q)))).join("") || `<li class="m-rien">Rien à rendre</li>`}</ul></section>`).join("")}</div>
  <footer class="m-bas" role="status"><b></b><span></span><button class="lien" data-a="tout-decocher">Tout décocher</button><button class="grand" data-a="rendre-missions">C'est rendu</button></footer>`;
  suivre(p);
}
export const vues = { "missions/cocher": missions };
export const actions = {
  cocher: v => { if (!coches.delete(v)) coches.add(v); suivre($("#page")); }, "tout-decocher": () => { coches.clear(); suivre($("#page")); },
  "rendre-missions": () => { const l = [...coches]; if (!l.length) return; coches.clear(); finirTout(l.filter(id => !histoire(id)), l.filter(histoire), () => l.forEach(id => coches.add(id)), compte(l)); }, // « Annuler » rend aussi les coches : tu corriges au lieu de tout refaire
};
