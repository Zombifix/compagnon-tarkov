// Le premier lancement, une question par écran : ta langue, toi, ta planque, ta touche de capture, tes vendeurs, puis tes missions vendeur par vendeur. L'app déduit le reste (« deduire », releve.js).
import { e, ic, img, li, pl } from "../outils.js"; import * as C from "../cerveau.js"; import { arriver, consigne, deduire, missionsDe, possible, restesDe } from "../releve.js"; import { fichier } from "./carte.js";
import { S, $, obj, pic, vendeur, quete, carte as laCarte, garder, maj, rendre, ouvrir, fermer, aller } from "./demo.js"; import { donneurs, seules, suivre } from "./valider.js"; import { parle, parler } from "./langue.js"; import * as Touche from "./touche.js";
export const EDITIONS = ["Standard", "Left Behind", "Prepare for Escape", "Edge of Darkness", "Unheard"];
const BOITES = ["544a11ac4bdc2d470e8b456a", "544a11ac4bdc2d470e8b456a", "5857a8b324597729ab0a0e7d", "5857a8bc2459772bad15db29", "665ee77ccf2d642e98220bca"], PLAQUES = { USEC: "59f32c3b86f77472a31742f0", BEAR: "59f32bb586f774757e1e8442" }, RANGS = ["I", "II", "III", "IV"];
const A = () => S.etat.arrivee, nv = v => C.niveauVendeur(S.jeu, S.etat, v), permis = (v, n) => (S.jeu.vendeurs[v].seuils?.[n - 1]?.[0] || 0) <= S.etat.niveau;
const etapes = () => ["langue", "toi", "planque", ...(window.captures ? ["touche"] : []), "vendeurs", ...donneurs().filter(nv), "fin"], ici = () => etapes().includes(A().etape) ? A().etape : "langue"; // sans le logiciel, rien ne peut lire tes captures : pas d'étape
const cochees = () => A().coches.filter(id => { const q = quete(id); return q && possible(S.etat, q) && q.ll <= nv(q.vendeur); });
const commence = v => missionsDe(S.jeu, S.etat, v).some(q => A().coches.includes(q.id) || q.id in A().avis); // avant son premier geste chez un vendeur, rien ne paraît fini
let restes = false; // « Il t'en reste d'avant ? » est ouvert
let photo = null, appareil = "clavier"; // la photo d'essai, et ce qui appuie sur la touche
const portrait = v => pic(S.jeu.vendeurs[v].portrait.replace(/\.webp$/, "-4x.webp")); // la même image en 512 px
// ---------- Les écrans ----------
const LANGUES = [["fr", "Français", "Les noms du jeu restent en anglais"], ["en", "English", "Everything in English, like the game"]];
const langues = () => `<div class="a-langues" translate="no" role="group" aria-label="Langue / Language" style="background-image:url(${fichier("customs")})">${LANGUES.map(([l, n, t]) => `<button data-a="arrivee-langue" data-v="${l}" lang="${l}" aria-pressed="${parle() === l}"><b>${n}</b><span>${t}</span></button>`).join("")}</div>`;
const gestes = () => ({ clavier: ["Clavier", Touche.choisie() ? [`En jeu, appuie sur ${Touche.combo()}`, "Tant que l'app est ouverte, cette touche ne fait plus que ça"] : ["Maintiens <kbd>Alt</kbd>, puis appuie sur <kbd>Impr. écran</kbd>", "Sur certains portables, ajoute <kbd>Fn</kbd>"]], souris: ["Souris", ["Ouvre le logiciel de ta souris", "Choisis un bouton qui ne te sert pas", `Donne-lui ce raccourci : ${Touche.combo()}`]], deck: ["Stream Deck", ["Glisse l'action « Raccourci » (Hotkey) sur une touche vide", `Dans sa case, tape ${Touche.combo()}`]] });
let souci = ""; const changer = t => { souci = t; if ($("#arrivee")) afficher(); };
const touche = () => { const G = gestes(), att = Touche.attend(); return `<div class="a-touche ${photo && !att ? "prise" : seules() ? "attend" : ""}"><div class="a-essai">${photo && !att ? `<img src="${photo}" alt="Ta photo">` : ""}<p class="a-touches">${att ? "<kbd>?</kbd>" : Touche.combo().replaceAll("</kbd> ", "</kbd><i>+</i>")}</p>${!seules() ? "" : att ? `<button class="l-lien" data-a="touche-annuler">Garder ${Touche.dite()}</button>` : `<button class="l-lien" data-a="touche-changer">Choisir une autre touche</button>`}</div>
  <section><h2>Tu appuies avec quoi ?</h2><div class="l-onglets" role="group" aria-label="Tu appuies avec quoi ?">${Object.entries(G).map(([k, [n]]) => `<button data-a="arrivee-appareil" data-v="${k}" aria-pressed="${appareil === k}">${n}</button>`).join("")}</div><ol data-cle="${appareil}">${G[appareil][1].map((t, i) => `<li><b>${i + 1}</b><p>${t}</p></li>`).join("")}</ol><p class="l-doux">${risque()}</p></section></div>`; };
const risque = () => `Le règlement du jeu interdit les logiciels qui récupèrent ses infos. ${Touche.choisie() ? "Avec ta propre touche, c'est l'app qui photographie l'écran, comme Discord" : "L'app lit seulement l'image copiée par Windows"}, mais personne ne peut te garantir zéro risque.`;
// La première photo prise à l'étape « touche » est un essai : on la montre, on ne la lit pas.
export const essai = image => { if (!A() || ici() !== "touche") return false; Touche.arreter(); if (photo) URL.revokeObjectURL(photo); photo = URL.createObjectURL(image); afficher(); return true; };
const toi = () => `<div class="a-profil"><label class="a-niveau"><input id="a-niveau" type="number" min="1" max="79" inputmode="numeric" value="${A().niveau || ""}" placeholder="?" aria-label="Ton niveau"></label>
  <div class="a-camps" role="group" aria-label="Ton camp">${Object.entries(PLAQUES).map(([c, id]) => `<button data-a="arrivee-camp" data-v="${c}" aria-pressed="${A().camp === c}">${obj(id)}<b>${c}</b></button>`).join("")}</div>
  <div class="a-editions" role="group" aria-label="Ton édition du jeu">${EDITIONS.map((x, i) => `<button data-a="arrivee-edition" data-v="${x}" aria-pressed="${S.etat.edition === x}">${obj(BOITES[i])}<b>${x}</b></button>`).join("")}</div></div>`;
const planque = () => `<ul class="a-planque">${S.D.planque.map(s => { const n = S.etat.planque[s.id] || 0, m = s.niveaux.length; return `<li class="${n ? "la" : ""}"><button data-a="arrivee-piece" data-v="${s.id}" aria-label="${e(s.n)}, niveau ${n} sur ${m}">${pic(s.i)}<b>${e(s.n)}</b><span class="crans">${s.niveaux.map((_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span><em>${n ? `Niveau ${n}` : "Pas construite"}</em></button>${n ? `<button class="moins" data-a="arrivee-moins" data-v="${s.id}" aria-label="Baisser ${e(s.n)}">−</button>` : ""}</li>`; }).join("")}</ul>`;
const vendeurs = () => `<ul class="a-vendeurs">${donneurs().map(v => `<li class="${nv(v) ? "" : "absent"}">${portrait(v)}<h2>${e(vendeur(v))}</h2><div role="group" aria-label="Niveau de ${e(vendeur(v))}">${RANGS.map((r, i) => `<button data-a="arrivee-rang" data-v="${v}" data-n="${i + 1}" aria-pressed="${nv(v) === i + 1}" aria-label="Niveau ${i + 1}" ${permis(v, i + 1) ? "" : "disabled"}>${r}</button>`).join("")}</div>${vendeur(v) === "Jaeger" ? `<button class="l-lien" data-a="arrivee-rang" data-v="${v}" data-n="${nv(v) ? 0 : 1}">${nv(v) ? "Pas encore rencontré" : "Je l'ai rencontré"}</button>` : ""}</li>`).join("")}</ul>`;
// Une mission, telle qu'il la reconnaît : l'image du jeu, ce qu'il faut faire, où. Son nom vient en petit.
const lieux = q => [...new Set(q.objectifs.flatMap(o => o.cartes))].filter(id => laCarte(id));
const image = q => { const [c] = lieux(q), o = q.objectifs.flatMap(x => x.objets || [])[0]; return q.image ? pic(q.image) : c ? `<img src="${fichier(c, 1)}" alt="" draggable="false">` : o ? obj(o) : ""; };
const dit = q => { const o = q.objectifs[0], l = lieux(q).map(id => laCarte(id).nom); // le lieu ne se dit qu'une fois
  const comment = (o?.ou || "").split(". ").filter(p => !p.split(/, | ou /).every(x => l.some(n => n.startsWith(x)))).join(". ");
  return { quoi: consigne(o?.fais || q.nom), comment, lieu: l.length && l.every(n => comment.includes(n)) ? "" : l.length > 3 ? "Plusieurs cartes" : l.join(", ") || "Toutes les cartes" }; };
function mission(q, F, T) {
  const d = dit(q), av = A().avis[q.id], c = T.has(q.id) ? "la" : F.has(q.id) ? "finie" : av === 0 ? "non" : "";
  return `<li class="${c}" data-cle="${q.id}"><button data-a="arrivee-touche" data-v="${q.id}" aria-pressed="${c === "la"}">${image(q)}<b>${e(d.quoi)}</b><strong>${e(q.nom)}</strong><span>${[d.comment, d.lieu].filter(Boolean).map(x => `<i>${e(x)}</i>`).join("")}</span></button>${c === "la" ? `<i class="etat">${li("ok")}Dans ma liste</i>` : `<button class="etat" data-a="arrivee-avis" data-v="${q.id}">${{ finie: li("ok") + "Finie", non: "Pas encore" }[c] || "Déjà finie ?"}</button>`}</li>`;
}
const colonnes = n => n < 5 ? Math.max(3, n) : n < 7 ? 3 : n < 9 ? 4 : n < 11 ? 5 : n < 13 ? 4 : n < 16 ? 5 : 6;
const grille = (l, F, T) => `<ul class="a-missions" data-cle="${ici()}${restes}" style="--n:${colonnes(l.length)}">${l.map(q => mission(q, F, T)).join("")}</ul>`;
function fin(F, T) {
  const k = donneurs().map(v => [v, T.filter(id => quete(id).vendeur === v).length]).filter(x => x[1]), p = Object.values(S.etat.planque).filter(Boolean).length, c = Object.keys(S.etat.coffre?.l || {}).length, L = S.lecture || {};
  const vues = k.map(([v]) => T.find(id => quete(id).vendeur === v)), n = Math.min(3, vues.length) || 1; // une image par vendeur : le jeu réutilise souvent la même pour toute une suite
  return `<div class="a-fin"><ul class="a-mosaique" style="--n:${n}" aria-hidden="true">${vues.slice(0, vues.length - vues.length % n).map(id => `<li>${image(quete(id))}</li>`).join("")}</ul><h1>C'est prêt.</h1><p>Niveau ${S.etat.niveau}, ${pl(p, "pièce construite", "pièces construites")}, ${pl(T.length, "mission")} en cours, ${pl(F.size, "finie")}.</p><ul class="a-bilan">${k.map(([v, n]) => `<li>${portrait(v)}<b>${n}</b></li>`).join("")}</ul>
  <section class="${c ? "ok" : ""}"><h2>${L.cours ? "Je lis ton image" : c ? `${li("ok")}Ton coffre est lu, ${pl(c, "objet")}` : "Ton coffre, si tu veux"}</h2><p>${c ? "Colle une autre image pour ajouter la suite" : seules() ? `Ouvre-le en jeu et prends une photo : ${Touche.combo()}. Tu pourras le faire plus tard` : `Ouvre-le en jeu, ${Touche.combo()}, puis ici <kbd>Ctrl</kbd> <kbd>V</kbd>. Tu pourras le faire plus tard`}</p></section></div>`;
}
// ---------- Le cadre : où tu en es, la question, la suite ----------
function ecran() {
  const v = ici(), l = etapes(), i = l.indexOf(v), T = cochees(), Ts = new Set(T), F = deduire(S.jeu, S.etat, T, A().avis), qui = S.jeu.vendeurs[v], fini = v === "fin";
  let titre, sous = "", corps, gauche = "", suite = "Continuer", bloque = false;
  if (v === "langue") return langues();
  if (v === "touche") {
    corps = touche(); const lit = seules();
    [titre, sous] = Touche.attend() ? ["Appuie sur la touche que tu veux", souci || "F1 à F11, ou une lettre avec deux touches, comme Ctrl et Maj"] : souci ? ["Essaie encore", souci] : photo ? ["Ça marche", "En jeu, fais pareil devant ton coffre ou tes missions : l'app se met à jour toute seule"] : lit ? ["Essaie maintenant", `Appuie sur ${Touche.dite()}, ici même. Ta photo doit apparaître`] : ["Une touche, et l'app se met à jour", "En jeu, tu prends une photo de ton coffre ou de tes missions. L'app la lit toute seule"];
    if (!lit) suite = "Activer et essayer"; gauche = `<button class="l-lien" data-a="${lit ? "arrivee-lire" : "arrivee-suite"}" data-v="non">${lit ? "Ne pas lire mes photos" : "Non, je coche à la main"}</button>`;
  }
  else if (v === "toi") { titre = "Tu es niveau combien ?"; corps = toi(); bloque = !A().niveau || !A().camp; sous = "Ton niveau, USEC ou BEAR, puis ton édition du jeu"; }
  else if (v === "planque") { titre = "Où en est ta planque ?"; sous = "Touche une pièce pour monter son niveau"; corps = planque(); if (!Object.values(S.etat.planque).some(Boolean)) suite = "Je n'ai rien construit"; }
  else if (v === "vendeurs") { titre = "Quel niveau chez tes vendeurs ?"; sous = "C'est le chiffre romain sur leur portrait, dans le jeu"; corps = vendeurs(); }
  else if (fini) { corps = fin(F, T); suite = "Entrer dans l'app"; }
  else {
    const m = missionsDe(S.jeu, S.etat, v), r = restesDe(S.jeu, S.etat, v, T, A().avis), touche = commence(v), apres = l[i + 1];
    titre = restes ? "Lesquelles as-tu encore ?" : "Lesquelles sont dans ta liste ?"; sous = restes ? "Des missions plus anciennes. Touche seulement celles qui te restent" : `Ouvre ${e(qui.nom)} en jeu, onglet Tasks, et touche les mêmes`;
    corps = grille(restes ? r : m, restes || touche ? F : new Set(), Ts); suite = !restes && !touche ? "Je n'en ai aucune" : apres === "fin" ? "C'est tout" : `Passer à ${vendeur(apres)}`;
    gauche = r.length || restes ? `<button class="l-lien" data-a="arrivee-restes">${restes ? "Revenir à ses missions" : `Il te reste des missions plus anciennes ? <b>${r.length}</b>`}</button>` : ""; if (!restes && !touche) gauche += `<button class="l-lien" data-a="arrivee-toutes">Je les ai toutes finies</button>`; gauche += `<button class="l-lien photo" data-a="arrivee-photo">${li("photo")}Remplir avec une photo</button>`;
  }
  const pas = ["Toi", "Planque", ...(window.captures ? ["Captures"] : []), "Vendeurs", "Missions", "Prêt"], M = pas.length - 2, ou = fini ? M + 1 : Math.min(M, i - 1), part = n => n < ou ? 1 : n > ou ? 0 : n === M ? (i - 1 - M) / (l.length - 2 - M) : 0;
  return `<header class="a-haut">${i ? `<button class="l-lien" data-a="arrivee-retour">${li("bas")}Retour</button>` : `<span></span>`}<ol class="a-ligne">${pas.map((x, n) => `<li class="${n < ou ? "fait" : n > ou ? "" : "la"}" ${n === ou ? 'aria-current="step"' : ""} style="--p:${part(n)}">${x}</li>`).join("")}</ol><span></span></header>
  ${titre ? `<div class="a-question ${qui ? "chez" : ""}" data-cle="${v}">${qui ? portrait(v) : ""}<div>${qui ? `<h3>${e(qui.nom)}, niveau ${nv(v)}</h3>` : ""}<h1>${titre}</h1><p>${sous}</p></div></div>` : ""}<div class="a-corps" data-cle="c${v}${restes}">${corps}</div>
  <footer>${gauche}<span></span><button class="l-btn" data-a="${fini ? "arrivee-entrer" : v === "touche" && !seules() ? "arrivee-lire" : "arrivee-suite"}" data-v="oui" ${bloque ? "disabled" : ""}>${suite}</button></footer>`;
}
// On ne touche qu'à ce qui change : les images ne clignotent pas, le défilement et le clavier restent où ils sont.
function accorder(a, b) {
  if (a.nodeName !== b.nodeName || a.dataset?.cle !== b.dataset?.cle) return a.replaceWith(b); if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name); for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  const x = [...a.childNodes], y = [...b.childNodes]; y.forEach((n, i) => x[i] ? accorder(x[i], n) : a.append(n)); x.slice(y.length).forEach(n => n.remove());
}
export function afficher() {
  let n = $("#arrivee"); for (const x of ["haut", "pages", "page"]) $("#" + x).inert = !!A(); if (!A()) return n?.remove();
  S.etat.arrivee = { etape: "langue", coches: [], avis: {}, ...A() }; if (!n) { document.body.insertAdjacentHTML("beforeend", `<section id="arrivee" aria-label="Premier lancement"></section>`); n = $("#arrivee"); }
  const neuf = n.cloneNode(false); neuf.innerHTML = ecran(); accorder(n, neuf);
}
// Une photo de Tasks remplit la liste : ses missions, et le niveau des vendeurs qu'on y voit.
export function lues(pages) {
  const l = pages.flatMap(p => [...p.vues]).filter(([, rouge]) => !rouge).map(([id]) => id); for (const id of l) { const q = quete(id); if (!A().coches.includes(id)) A().coches.push(id); delete A().avis[id]; if (nv(q.vendeur) < q.ll) S.etat.vendeurs[q.vendeur] = q.ll; }
  for (const p of pages) for (const [v, k] of Object.entries(p.niveaux)) if (k) S.etat.vendeurs[v] = k; garder(); return new Set(l).size;
}
// ---------- Les gestes ----------
const change = f => (v, b) => { f(v, b); garder(); afficher(); }, haut = () => { const c = $("#arrivee .a-corps"); if (c) c.scrollTop = 0; }, vers = d => { const l = etapes(); A().etape = l[Math.max(0, l.indexOf(ici()) + d)]; };
const piece = (id, d) => { S.etat.planque[id] = Math.min(S.D.planque.find(s => s.id === id).niveaux.length, Math.max(0, (S.etat.planque[id] || 0) + d)); S.etat.planqueVue = true; };
document.addEventListener("input", ev => { if (ev.target.id === "a-niveau") { const n = Math.min(79, Math.max(0, Math.floor(+ev.target.value) || 0)); A().niveau = n; S.etat.niveau = n || 1; for (const v of donneurs()) while (nv(v) > 1 && !permis(v, nv(v))) S.etat.vendeurs[v] = nv(v) - 1; garder(); afficher(); } });
export const actions = {
  "arrivee-langue": async v => { try { await parler(v, S); } catch (err) { return console.warn("Langue :", err.message); } S.etat.langue = v; if (ici() === "langue") vers(1); garder(); afficher(); },
  "arrivee-lire": change(v => { S.etat.capturesSeules = v === "oui"; if (photo) URL.revokeObjectURL(photo); photo = null; souci = ""; Touche.arreter(); suivre(); }), "arrivee-appareil": change(v => { appareil = v; }),
  "touche-changer": () => { if (photo) URL.revokeObjectURL(photo); photo = null; Touche.demander(changer); }, "touche-annuler": () => { Touche.arreter(); changer(""); },
  "arrivee-camp": change(v => { A().camp = S.etat.camp = v; }), "arrivee-edition": change(v => { S.etat.edition = v; }), "arrivee-piece": change(v => piece(v, 1)), "arrivee-moins": change(v => piece(v, -1)),
  "arrivee-rang": change((v, b) => { S.etat.vendeurs[v] = +b.dataset.n; }),
  "arrivee-touche": change(v => { const l = A().coches, i = l.indexOf(v); i < 0 ? l.push(v) : l.splice(i, 1); delete A().avis[v]; }),
  "arrivee-avis": change(v => { const non = (restes || commence(ici())) && deduire(S.jeu, S.etat, cochees(), A().avis).has(v) ? 0 : 1; if (A().avis[v] === 1 - non) delete A().avis[v]; else A().avis[v] = non; }),
  "arrivee-toutes": change(() => { for (const q of missionsDe(S.jeu, S.etat, ici())) A().avis[q.id] = 1; vers(1); }),
  "arrivee-restes": change(() => { restes = !restes; haut(); }), "arrivee-suite": change(() => { restes = false; souci = ""; Touche.arreter(); if (ici() === "planque") S.etat.planqueVue = true; vers(1); haut(); }),
  "arrivee-retour": change(() => { souci = ""; Touche.arreter(); if (restes) restes = false; else vers(-1); haut(); }),
  "arrivee-entrer": () => { S.etat = arriver(S.jeu, S.etat, cochees(), A().avis); S.carte = null; maj(); aller("accueil", { sous: { ...S.sous, accueil: "briefing" } }); rendre(true); },
  "arrivee-photo": () => ouvrir(`<header><h2>Tes missions en photo</h2><button class="l-fermer" data-a="fermer" aria-label="Fermer">${ic("croix")}</button></header><div class="a-photo"><ol><li><b>1</b><p>En jeu, <b>hors raid</b>, ouvre <b>Tasks</b></p></li><li><b>2</b><p>${Touche.combo()}${seules() ? "" : ", puis ici <kbd>Ctrl</kbd> <kbd>V</kbd>"}</p></li><li><b>3</b><p>Fais défiler et recommence jusqu'en bas</p></li></ol><p class="l-dit">${risque()}</p></div><footer><button class="l-btn" data-a="fermer">D'accord</button>${window.captures && !seules() ? `<button class="l-lien" data-a="arrivee-photo-oui">Les lire sans coller</button>` : ""}</footer>`),
  "arrivee-photo-oui": () => { S.etat.capturesSeules = true; garder(); suivre(); fermer(); },
};
