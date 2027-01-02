// La fiche d'une quête : ses étapes l'une sous l'autre à gauche, et à droite l'endroit exact de celle que tu regardes, pièce comprise.
import { e, ic, li, img } from "../outils.js"; import * as C from "../cerveau.js";
import { S, $, carte, quete, tete, vendeur, obj, objet, versCarte, focus, aller, rendre } from "./demo.js"; import { parle } from "./langue.js";
import { vignette, pointDans, fichier, dimensions, ou } from "./carte.js"; import { conseil, geste } from "./briefing.js"; import { gagne, gain, actions as Pages } from "./pages.js"; import { besoin } from "./avoir.js"; import { avances, trier } from "./tri.js";
import { CHOIX, HORS, connue, court, image, interet, ouChercher, pourquoi, progres, raison } from "./quetes.js"; import { cocher, prise, sacDe } from "./liste.js"; import { aide, nomImage, photosIci } from "./panorama.js"; import { reperes } from "./reperes.js"; import * as Volet from "./volet.js"; import * as Guide from "./guide.js"; import { parcours } from "./guide.js"; import { interieur } from "./interieur.js";

const fini = (q, o) => S.an.statut[q.id] === "faite" || !!S.etat.objectifs[o.id], L = 128, H = 96, METRES = 62; // la scène, en rem, et sa largeur en mètres
const reste = q => q.objectifs.filter(o => !fini(q, o)), etapeDe = q => q.objectifs.find(o => o.id === S.etapeVue) || reste(q).find(o => !o.opt) || reste(q)[0];
const sortie = o => o.type === "extract" && o.sortie ? o.cartes.map(carte).filter(Boolean).flatMap(c => c.sorties.filter(s => s.x != null && norme(s.brut) === norme(o.sortie)).map(s => ({ carte: c.id, x: s.x, y: s.y, z: s.z, nom: s.nom }))) : [];
const norme = s => String(s).toLowerCase().replace(/[_ ]/g, "").replace(/o$/, "0");
export const lieuxDe = o => !o.lieux.length ? sortie(o) : o.lieux.some(l => connue(carte(l.carte) || {})) ? o.lieux.filter(l => connue(carte(l.carte) || {})) : o.lieux.filter(l => carte(l.carte));
const lieuDe = o => { const l = lieuxDe(o); return l[S.endroit] || l[0]; };
// « Dorms, 2e étage » : le bâtiment puis l'étage. Dehors, le nom du coin suffit.
export const place = l => { const c = carte(l.carte), et = C.etageDe(c, l); return [l.nom || C.nomLieu(c, l) || c.nom, et].filter(Boolean).join(", "); };
const oui = o => { const l = lieuDe(o), c = l ? [carte(l.carte)] : o.cartes.length <= 2 ? o.cartes.map(carte).filter(Boolean) : []; return HORS.has(o.type) ? "" : c.map(court).join(" ou ") || "N'importe quelle carte"; };
const ordre = ["premier", "deuxième", "troisième", "quatrième", "cinquième"], ANGLAIS = { "1er étage": "2nd floor", "2e étage": "3rd floor", "3e étage": "4th floor", "4e étage": "5th floor" };
// L'étage est déjà dit : la consigne ne le répète pas.
const precis = (o, l) => { if (!o.ou || l && o.ou === C.nomLieu(carte(l.carte), l)) return ""; return l && C.etageDe(carte(l.carte), l) ? o.ou.replace(/,? ?(au )?\d(er|e) étage,? ?/, "").replace(/^./, c => c.toUpperCase()) : o.ou; };
// Ce que l'étape attend de toi et que le jeu n'explique pas.
const COMMENT = { plantItem: "Garde la touche d'action appuyée jusqu'au bout.", plantQuestItem: "Garde la touche d'action appuyée jusqu'au bout.", mark: "Pose ta balise, puis attends la fin du décompte.", visit: "Entre dans l'endroit, l'étape se valide toute seule.", findQuestItem: "Ramasse-le, puis sors vivant.", giveItem: "Dans le jeu, ouvre la quête chez ton vendeur et donne l'objet.", giveQuestItem: "Dans le jeu, ouvre la quête chez ton vendeur et donne l'objet." };
const PIEGES = new Set(["Tigr Safari", "Pharmacist", "Chemical Experiments"]);
export const mot = (q, o) => PIEGES.has(q.nom) && conseil({ q, o }) !== o.ou ? conseil({ q, o }).replace(/^Ouvre la fiche.*/, "") : o.fir && o.type === "findItem" ? "Il doit être trouvé en raid : ramasse-le toi-même et sors vivant." : COMMENT[o.type] || "";

// ---------- À gauche : les étapes ----------
function sac(q, o) { // clé, objet à poser, arme, tenue : tu l'as, ou un clic dit où l'avoir
  if (HORS.has(o.type)) return ""; const l = lieuDe(o), tout = reste(q).filter(x => x.type === o.type && x.objets[0] === o.objets[0]).reduce((s, x) => s + x.n, 0);
  return sacDe([{ q, o }], l ? carte(l.carte) : carte()).map(x => { const a = S.etat.coffre?.l?.[x.id] || 0, plus = x.n > 1 && o.objets[0] === x.id && tout > x.n && x.etat === "ok" ? `Tu en as ${a}, il en faut ${tout} en tout` : ""; return `<button class="l-rangee pris ${x.etat}" data-a="avoir" data-v="${x.id}|${x.n}${x.etat === "ok" ? `|${x.n}|0` : ""}"><u>${obj(x.id)}</u><span><b>${x.n > 1 ? x.n + " × " : ""}${x.quoi === "cle" ? "Clé " : ""}${e(objet(x.id).c)}</b><small>${e(plus || (x.etat === "ok" ? "Tu l'as" : x.etat === "achat" ? `${x.verbe}, ${x.dit}` : x.dit || "Il te manque, vois où"))}</small></span></button>`; }).join("");
}
// Les photos de cet endroit, la plus parlante d'abord.
const vuesDe = (q, o, l = lieuDe(o)) => { if (!l || l.nom && !l.taches) return []; const ici = reperes(o, l); if (ici.length) return ici.map(x => ({ src: img(x.u), dit: x.texte })); return Volet.present && q.wiki ? photosIci(q, carte(l.carte), o).map(x => ({ nom: nomImage(x), dit: x.l || x.brut || "" })) : []; };
export function planches(q, o, lieu) {
  const l = vuesDe(q, o, lieu), n = l[S.vuePhoto] ? S.vuePhoto : 0, x = l[n]; if (!x) return "";
  return `<figure class="photo-etape"><div class="page-wiki">${x.src ? `<button data-a="photos-etape" data-v="${q.id}|${o.id}" aria-label="Voir en grand"><img src="${x.src}" alt="${e(x.dit)}"></button>` : `<p></p>`}</div><figcaption><span>${e(x.dit)}</span>${l.length > 1 ? `<span class="endroits" role="group" aria-label="Photos"><button data-a="vue-photo" data-v="${(n || l.length) - 1}" aria-label="Photo précédente">‹</button><span>${n + 1} / ${l.length}</span><button data-a="vue-photo" data-v="${(n + 1) % l.length}" aria-label="Photo suivante">›</button></span>` : ""}</figcaption></figure>`;
}
export function montrerPhoto(q, o, lieu) { const l = o ? vuesDe(q, o, lieu) : [], n = l[S.vuePhoto] ? S.vuePhoto : 0, b = $(".photo-etape"); if (b && l[n].nom) Volet.poserPhoto(b, q.wiki + "#Guide", [l[n], ...l.filter((_, i) => i !== n)].map(x => x.nom), () => actions["photos-etape"](`${q.id}|${o.id}`)); }
export const remettre = () => { if (S.page === "raid") return Guide.photo(); const q = quete(S.quete); if (q && S.page === "quetes" && S.sous.quetes === "faire" && $(".photo-etape")) montrerPhoto(q, etapeDe(q)); }; // une fenêtre vient de se fermer : la photo reprend sa place
let bientot; if (Volet.present) document.addEventListener("pointerover", ev => { if (!S.jeu) return; const q = quete(ev.target.closest?.('[data-a="voir-quete"],[data-a="surligner"]')?.dataset.v); clearTimeout(bientot); if (q?.wiki) bientot = setTimeout(() => Volet.preparer(q.wiki + "#Guide", photosIci(q, carte()).map(nomImage)), 150); }); // la page du wiki se prépare dès que tu vises une quête
function etape(q, o, i, vue) {
  const f = fini(q, o), la = o === vue, l = lieuDe(o), n = lieuxDe(o).length, c = l && carte(l.carte), photos = c && !l.nom ? photosIci(q, c).length : 0;
  return `<li class="l-arret ${f ? "l-fait" : la ? "l-faire" : o.opt ? "l-option" : ""}"><span class="l-n">${f ? li("ok") : i + 1}</span><button class="l-t tete-etape" data-a="etape-vue" data-v="${o.id}" aria-expanded="${la}"><small>${e([oui(o), l && !la ? C.nomLieu(c, l) : "", o.opt ? "facultatif" : ""].filter(Boolean).join(", ") || `Chez ${vendeur(q.vendeur)}`)}</small><h3>${e(geste(o))}</h3></button>
    ${la ? `<div class="corps-etape">${l || o.ou ? `<p class="ou-etape">${l ? li("lieu") : ic("condition")}<span>${l ? `<b>${e(place(l))}</b>` : ""}${e(precis(o, l))}</span></p>` : ""}
      ${sac(q, o)}${planches(q, o)}${mot(q, o) && !f ? `<p class="mot-etape">${e(mot(q, o))}</p>` : ""}
      ${n > 1 ? `<div class="endroits" role="group" aria-label="Endroits possibles"><span>${n} endroits</span>${lieuxDe(o).map((x, k) => `<button data-a="endroit" data-v="${k}" aria-pressed="${x === l}">${k + 1}</button>`).join("")}</div>` : ""}
      <div class="gestes-etape">${photos && !vuesDe(q, o).length ? `<button class="l-lien" data-a="photos-etape" data-v="${q.id}|${o.id}">Voir en photo</button>` : ""}${o.type === "buildWeapon" && S.X.mecano.some(m => m.q === q.id) ? `<button class="l-lien" data-a="voir-montage" data-v="${q.id}">Voir l'arme, pièce par pièce</button>` : ""}${S.an.statut[q.id] === "ouverte" ? `<button class="l-lien" data-a="etape-faite" data-v="${o.id}">${f ? "Pas faite, en fait" : "C'est fait"}</button>` : ""}</div></div>` : ""}</li>`;
}

// ---------- À droite : l'endroit ----------
export function pile(c, l) { // à quel étage monter, d'un coup d'œil
  const t = C.etages(c, l), nom = C.etageDe(c, l) || "Rez-de-chaussée"; if (!t.length) return "";
  return `<ol class="pile" aria-label="Étage">${t.map(x => `<li class="${x.nom === nom ? "la" : ""}">${e(x.nom)}${x.nom === nom && ANGLAIS[nom] && parle() === "fr" ? `<small>${ANGLAIS[nom]} en anglais</small>` : ""}</li>`).join("")}</ol>`;
}
export function mini(c, l, autres = []) { // où c'est sur la carte entière ; un clic l'ouvre en grand
  const d = dimensions(c.id), [x, y] = ou(c.id, l), k = Math.min(34 / d.l, 24 / d.h);
  return `<button class="mini-carte" data-a="sur-carte" data-v="${c.id}" aria-label="Voir sur la carte de ${e(c.nom)}" style="width:${d.l * k}rem;height:${d.h * k}rem;background-image:url(${fichier(c.id, 1)})">${autres.map(p => ou(c.id, p)).map(([x, y]) => `<i class="autre" style="left:${x / d.l * 100}%;top:${y / d.h * 100}%"></i>`).join("")}<i style="left:${x / d.l * 100}%;top:${y / d.h * 100}%"></i><span>${e(court(c))}</span></button>`;
}
function scene(q, o) {
  if (!o) return `<div class="sans-lieu"><h2>Tout est fait, va voir ${e(vendeur(q.vendeur))}</h2><p>Récupère ta récompense dans le jeu.</p></div>`;
  const l = lieuDe(o); if (l) { const c = carte(l.carte);
    return `<div class="monde-etape" data-lieu><div class="ciel" style="${vignette(c.id, l, L, H, 120)}"><i class="cible" style="${pointDans(c.id, l, L, H, 120)}"></i></div></div><div class="titre-lieu"><h2>${e(l.nom || C.nomLieu(c, l) || c.nom)}</h2>${l.nom ? "" : pile(c, l)}</div>${mini(c, l)}<p class="legende"><i class="esc"></i>Escaliers${carte(l.carte).serrures.length ? `<i class="clos"></i>Pièce fermée à clé` : ""}</p><p class="legende manque">Vu du ciel, je n'ai pas le plan de cet étage.${photosIci(q, c).length ? " Regarde plutôt les photos." : ""}</p>`; }
  if (o.type === "giveItem" || o.type === "findItem") { const du = avances(trier(), true).find(x => x.q === q)?.o.find(x => o.objets.includes(x.id)), id = du?.id || o.objets[0], a = du?.a || 0; if (id) return `<div class="sans-lieu besoins">${besoin({ id, n: o.n, a, fir: o.fir, etat: a >= o.n ? "ok" : "manque", choix: o.objets.length > 1 ? o.objets : null })}</div>`; }
  const zones = HORS.has(o.type) ? "" : ouChercher(q, o, [90, 40, 260]); if (zones) return `<div class="sans-lieu coins">${zones}</div>`;
  const cs = HORS.has(o.type) ? [] : o.cartes.map(carte).filter(c => c && connue(c)).slice(0, 4); return `<div class="sans-lieu simple">${cs.length ? `<h2>${cs.length > 1 ? "Au choix" : "N'importe où sur " + e(cs[0].nom)}</h2><ul class="cartes-etape">${cs.map(c => `<li style="background-image:url(${fichier(c.id)})"><b>${e(c.nom)}</b></li>`).join("")}</ul>` : `<span class="grand-signe">${o.type === "buildWeapon" && o.objets[0] ? obj(o.objets[0]) : o.type === "shoot" || o.type === "extract" ? image(o) : tete(q.vendeur)}</span><h2>${e(HORS.has(o.type) ? `Chez ${vendeur(q.vendeur)}` : "N'importe où")}</h2><p>${e(geste(o))}</p>`}</div>`;
}
// Le plan de l'étage remplace la vue du ciel dès qu'il est prêt, avec les portes à clé pour se repérer.
export async function entrer(o) {
  const l = o && lieuDe(o); if (!l) return; const c = carte(l.carte), boite = $("[data-lieu]"), r = await interieur(c, l, METRES, L / H); if (!boite?.isConnected) return; if (!r) { if (C.etageDe(c, l)) boite.parentNode.classList.add("sans-plan"); return; }
  const va = C.dansCadre(c, l, r.metres, L / H), et = C.etageDe(c, l), vus = [], portes = c.serrures.filter(s => C.etageDe(c, s) === et && S.jeu.objets[s.cle]).sort((a, b) => o.cles.flat().includes(b.cle) - o.cles.flat().includes(a.cle) || C.dist(a, l) - C.dist(b, l)).flatMap(s => { const [x, y] = va(s); if (x < 4 || x > 96 || y < 5 || y > 95 || vus.some(([a, b]) => Math.abs(a - x) < 11 && Math.abs(b - y) < 4.5) || Math.hypot(x - 50, (y - 50) * H / L) < 5) return []; vus.push([x, y]); return [`<span class="porte ${o.cles.flat().includes(s.cle) ? "la" : ""}" style="left:${x}%;top:${y}%">${ic("cle")}${e(objet(s.cle).c)}</span>`]; });
  boite.insertAdjacentHTML("beforeend", `<div class="dedans"><img src="${r.url}" style="${r.style || ""}" alt="Plan de l'étage">${portes.join("")}<i class="cible"></i></div>`); if (!r.style) boite.parentNode.classList.add("a-plan");
}

export function ficheQuete(p) {
  const q = quete(S.quete) || S.jeu.quetes.find(q => S.an.statut[q.id] === "ouverte" && !S.etat.plusTard[q.id]); if (!q) return void (p.innerHTML = `<p class="rien l-pleine">Aucune quête ouverte.</p>`); if (S.quete !== q.id) S.quete = q.id;
  const st = S.an.statut[q.id], ouverte = st === "ouverte", o = st === "faite" ? null : etapeDe(q), r = reste(q), l = o && lieuDe(o), c = l ? carte(l.carte) : o && !HORS.has(o.type) && o.cartes.length === 1 ? carte(o.cartes[0]) : null, cartes = new Set(r.filter(o => !HORS.has(o.type)).flatMap(o => lieuDe(o) ? [lieuDe(o).carte] : [])), choix = CHOIX.find(x => x.l.includes(q.en)), la = focus() === q, n = r.filter(x => !x.opt).length || r.length, on = c && S.carte === c.id && prise(q.id);
  p.innerHTML = `<div class="l-deux fiche-quete"><section class="l-fil cote-etapes"><header class="qui">${tete(q.vendeur)}<div><h1>${e(q.nom)}</h1><p>${e(vendeur(q.vendeur))}${q.saison ? ", quête de saison" : ""}${st === "faite" ? ", terminée" : r.length ? `, ${n > 1 ? `${n} choses à faire` : "une chose à faire"}${cartes.size > 1 ? `, sur ${cartes.size} cartes` : ""}` : ""}</p></div></header>
    <div class="defile-etapes" data-defile="etapes-${q.id}">${ouverte || st === "faite" ? "" : `<p class="pas-ouverte"><b>Pas encore ouverte</b>${S.an.manque[q.id].slice(0, 2).map(raison).join(", et ")}</p>`}${choix && ouverte ? `<button class="l-rangee attention" data-a="sous" data-v="suite">${ic("condition")}<span><b>Cette quête en ferme une autre</b><small>Vois laquelle prendre avant de la rendre</small></span></button>` : ""}
    <ol class="l-ligne etapes">${q.objectifs.map((x, i) => etape(q, x, i, o)).join("")}</ol>
    <section class="gains">${q.objectifs[0]?.type === "releve" || !q.xp && !gain(q)[0] && !gain(q)[2].length ? `<p class="lis">Récompenses non renseignées</p>` : gagne(q)}${pourquoi(q) ? `<details><summary>${e(interet(q) || "Pourquoi elle compte")}</summary>${pourquoi(q)}${q.rep && S.etat.rep ? progres(q) : ""}</details>` : q.rep && S.etat.rep ? progres(q) : ""}</section></div>
    <footer class="l-bas l-actes">${!ouverte ? st === "faite" ? `<button class="l-lien" data-a="pas-finie" data-v="${q.id}">Pas finie, en fait</button>` : `${S.etat.absentes?.[q.id] ? `<button class="l-btn" data-a="je-l-ai" data-v="${q.id}">Je l'ai en jeu</button>` : ""}<button class="l-lien" data-a="finie" data-v="${q.id}">Je l'ai déjà finie</button>` : !r.length ? `<button class="l-btn" data-a="finie" data-v="${q.id}">Quête rendue</button>` : `${c && connue(c) ? `<button class="l-btn ${on ? "l-second" : ""}" data-a="dans-mon-raid" data-v="${q.id}|${c.id}">${on ? "Dans ton raid ›" : `La faire sur ${e(court(c))}`}</button>` : ""}<button class="l-lien" data-a="finir-vite" data-v="${q.id}">Quête finie</button><details class="autre"><summary class="l-lien">Autre chose</summary><div class="l-plaque">${r.some(x => !HORS.has(x.type)) ? `<button data-a="focus" data-v="${la ? "" : q.id}">${la ? "Arrêter le focus" : "Un raid rien que pour elle"}</button>` : ""}<button data-a="epingle" data-v="${q.id}">${S.etat.epingles[q.id] ? "Ne plus la suivre" : "La suivre en priorité"}</button><button data-a="plus-tard" data-v="${q.id}">${S.etat.plusTard[q.id] ? "La reprendre" : "La mettre de côté"}</button>${q.wiki ? `<a href="${e(q.wiki)}#Guide" target="_blank" rel="noopener">Page du wiki</a>` : ""}</div></details>`}</footer></section>
    <section class="l-vue scene-etape" aria-label="L'endroit">${st === "faite" ? `<div class="sans-lieu"><h2>Terminée, elle est derrière toi</h2></div>` : scene(q, o)}</section></div>`;
  entrer(o); montrerPhoto(q, o);
}
export const actions = {
  "etape-vue": v => { S.etapeVue = v; S.endroit = S.vuePhoto = 0; rendre(); }, "vue-photo": v => { S.vuePhoto = +v; rendre(); }, endroit: v => { S.endroit = +v; rendre(); },
  "etape-faite": v => { S.etapeVue = null; S.endroit = S.vuePhoto = 0; Pages.objectif(v); },
  "photos-etape": v => { const [i, j] = v.split("|"), q = quete(i), o = q.objectifs.find(o => o.id === j), l = S.page === "raid" ? { ...parcours().find(a => a.taches.some(t => t.o === o)), carte: S.carte } : lieuDe(o), c = carte(l.carte), t = { q, o }; aide(c, { ...l, nom: C.nomLieu(c, l) || c.nom, etage: C.etageDe(c, l), taches: [t] }, t, (vuesDe(q, o, l)[S.vuePhoto] || vuesDe(q, o, l)[0])?.nom); },
  "dans-mon-raid": v => { const [q, c] = v.split("|"); if (S.carte !== c) versCarte(c); S.partout = false; if (!prise(q)) cocher(q); aller("accueil", { sous: { ...S.sous, accueil: "liste" } }); },
};
