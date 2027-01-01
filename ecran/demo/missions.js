// Trois colonnes qui se voient ensemble : chez qui (ou sur quelle carte), ses missions, et celle que tu regardes. Les coches restent communes à tous les vendeurs.
import { e, pl, li, ic } from "../outils.js"; import * as C from "../cerveau.js"; import { S, $, pic, obj, objet, tete, vendeur, quete, carte, aller as ouvrirPage, versCarte } from "./demo.js";
import { donneurs, finirTout } from "./valider.js"; import { HORS, connue, court, image, manque, poids, situer } from "./quetes.js"; import { cocher, prise, sacDe, verdict } from "./liste.js"; import * as Raid from "./raid.js"; import { geste } from "./briefing.js"; import { entrer, lieuxDe, mini, mot, pile, place } from "./fiche.js"; import { gagne } from "./pages.js"; import { fichier, pointDans, vignette } from "./carte.js"; 
// L'histoire n'est dans aucune liste de quêtes : ces étapes viennent de Zombifix (30/12/2026), leur détail du wiki (31/12/2026). Une étape finie s'écrit dans S.etat.histoire.
// id, chapitre, étape, puis sa carte et la consigne si elle se joue en raid, et enfin son fil : ce qui est fait, quoi faire, la suite, et où (un lieu ou un vendeur).
const point = p => ({ x: p.x, y: p.y, z: p.z }), HISTOIRE = [
  ["tour-dollars", "Tour", "Donne 8 000 $ à Mechanic", , , { qui: "Mechanic", fais: [["Réunis 8 000 $", "Peacekeeper vend des dollars contre des roubles."], ["Donne-les à Mechanic", "Va le voir dans le jeu et choisis la réplique qui en parle."]], suite: ["Lighthouse s'ouvre"] }],
  ["tour-raids", "Tour", "Sors vivant de Shoreline", "shoreline", "Sors vivant de Shoreline", { fait: ["Sors vivant de Woods"], fais: [["Sors vivant de Shoreline", "Une fois suffit. Si tu meurs, y être allé 3 fois compte aussi."]], suite: ["Donne 5 plaques de PMC à Prapor", "Reserve s'ouvre"], lieu: () => ({ carte: "shoreline" }) }],
  ["falling-usb", "Falling Skies", "Donne la clé USB à Prapor", , , { fait: ["Trouve l'avion tombé"], fais: [["Trouve la clé USB sur Shoreline", "Sur le marchepied du G-Wagon, côté conducteur, à côté de la sortie Tunnel."], ["Donne-la à Prapor", "Attends 30 minutes, puis reparle-lui de l'avion."]], suite: ["Prends la boîte noire de l'avion, sur Woods"], lieu: () => ({ carte: "shoreline", nom: "Sortie Tunnel", ...point(carte("shoreline").sorties.find(s => s.nom === "Tunnel")) }) }],
  ["witness-mot", "Accidental Witness", "Lis le mot chez Kozlov", "customs", "Lis le mot sur la porte de Kozlov", { fait: ["Trouve où vivait Kozlov"], fais: [["Va au dortoir à 2 étages de Customs", "Chambre 110, au rez-de-chaussée."], ["Prends le mot et lis-le", "Il est sous le numéro de la chambre."]], suite: ["Ouvre la chambre 110", "Parle d'Anastasia aux vendeurs"], lieu: () => ({ carte: "customs", nom: "Chambre 110, rez-de-chaussée", sur: "vu du ciel", ...point(carte("customs").serrures.find(s => s.cle === "59136e1e86f774432f15d133")) }) }],
];
const tous = () => [...donneurs(), ...Object.keys(S.jeu.vendeurs).filter(id => S.jeu.vendeurs[id].nom === "Ref")]; // l'ordre du jeu, Ref en dernier
const coches = new Set();
const nom = q => q.nom.replace(/ \[.*$/, "").replace("The Survivalist Path - ", "").replace("The Huntsman Path - ", "Huntsman ").replace(/ - Part/, "\u00a0- Part").replace(/Part (\d)/, "Part\u00a0$1");
const ouvertes = () => S.jeu.quetes.filter(q => S.an.statut[q.id] === "ouverte"); export const etapes = () => HISTOIRE.filter(([id]) => !S.etat.histoire?.[id]), sansHistoire = () => Object.fromEntries(HISTOIRE.map(([id]) => [id, 1]));
const ou = o => { const l = HORS.has(o.type) ? [] : lieuxDe(o), noms = [...new Set((l.length ? l.map(x => x.carte) : HORS.has(o.type) || o.cartes.length > 4 ? [] : o.cartes).map(id => carte(id)?.nom).filter(Boolean))].join(" ou "); return l.length === 1 && place(l[0]) !== noms ? `${noms}, ${place(l[0])}` : l.length > 1 ? `${noms}, ${l.length} endroits` : noms; };
// Ce que tes coches changeraient : le mot sous chaque vendeur, et la phrase du bas.
function bilan(pris = ouvertes().filter(q => coches.has(q.id))) {
  const apres = C.rendu(S.jeu, S.etat, pris), an = pris.length ? C.analyser(S.jeu, apres) : S.an, nv = (etat, id) => C.niveauVendeur(S.jeu, etat, id), dit = {};
  for (const id of tous()) { const n = nv(apres, id), ch = C.chemin(S.jeu, apres, an, id), monte = n > nv(S.etat, id);
    dit[id] = { monte, n, reste: ch?.ok && ch.n ? [ch.pal.n, ch.n] : null, mot: monte ? `${vendeur(id)} passe niveau ${n}` : !n ? "Pas encore ouvert" : !ch ? `Niveau ${n}, au maximum` : ch.ok && ch.n ? `Encore ${pl(ch.n, "mission")} et ${vendeur(id)} passe niveau ${ch.pal.n}` : S.etat.niveau < ch.pal.niveau ? `Son niveau ${ch.pal.n} arrive quand tu es niveau\u00a0${ch.pal.niveau}` : ch.ok ? `Son niveau ${ch.pal.n} est à ta portée` : `Son niveau ${ch.pal.n} demande d'autres missions` }; }
  return { dit, montent: tous().filter(id => dit[id].monte).map(id => `${vendeur(id)} passe niveau ${nv(apres, id)}`).join(", ") };
}
const ICI = "histoire", SANS = "sans", vue = { chez: null, m: null, o: null, plusieurs: false, carte: localStorage.getItem("missions-tri") === "carte" }; // ce que tu regardes : quel vendeur ou quelle carte, quelle mission, quelle étape ; « plusieurs » : tu coches au lieu de lire
const duRaid = () => new Set(Object.values(S.etat.choix || {}).flat()), qs = id => ouvertes().filter(q => q.vendeur === id), nb = id => qs(id).filter(q => coches.has(q.id)).length;
// Le même contenu rangé par carte. Une étape de l'histoire qui se joue en raid est sur sa carte, comme une quête.
let memo = {};
const plan = () => memo.an === S.an ? memo.l : (memo = { an: S.an, l: C.parCarte(S.jeu, S.etat, ouvertes()) }).l;
const fil = id => etapes().filter(x => (x[5].lieu?.().carte || SANS) === id), faisables = id => plan().cartes[id].filter(x => !x.bloquee).length, sur = id => id === SANS ? plan().sans : plan().cartes[id].map(x => x.q), iciDe = q => vue.carte && plan().cartes[vue.chez]?.find(x => x.q === q)?.l || [];
const lesCartes = () => S.rang.map(r => r.carte.id).filter(id => sur(id).length || fil(id).length).sort((a, b) => faisables(b) - faisables(a)); // là où tu avances le plus d'abord ; à égalité, l'ordre conseillé
let rangs = {}; // le vendeur le plus près de monter d'abord, puis l'ordre du jeu ; tes coches ne déplacent personne
const vendeurs = () => { if (rangs.an !== S.an) { const { dit } = bilan([]); rangs = { an: S.an, l: tous().sort((a, b) => (dit[a].reste?.[1] ?? 99) - (dit[b].reste?.[1] ?? 99)) }; } return rangs.l; };
const chez = () => vue.carte ? [...lesCartes(), SANS] : [...vendeurs(), ...(etapes().length ? [ICI] : [])], contient = (id, m) => vue.carte ? sur(id).some(q => q.id === m) || fil(id).some(x => x[0] === m) : id === ICI ? etapes().some(x => x[0] === m) : qs(id).some(q => q.id === m);
const dire = o => { const x = objet(o.objets[0]); return geste(o).replace(" : ", " ").replace(x.n, / key$/i.test(x.n) ? `la clé ${x.c}` : x.c); }; // le nom court : la photo de l'objet est à côté
// Au milieu : les missions rangées selon ce qu'elles te demandent.
function groupes(id) {
  if (id === ICI) return [["", etapes()]];
  if (vue.carte) return groupesCarte(id).filter(x => x[1].length);
  const raid = duRaid(), g = [["Dans tes raids préparés", []], ["À faire en raid", []], [`À régler chez ${vendeur(id)}`, []], ["Il te manque une clé", []], ["Carte pas encore ouverte", []]];
  for (const q of qs(id).sort((a, b) => poids(b) - poids(a))) { const s = situer(q); g[raid.has(q.id) ? 0 : s.etat === "soir" ? 1 : s.etat === "vendeur" ? 2 : s.k ? 3 : 4][1].push(q); }
  return g.filter(x => x[1].length);
}
function groupesCarte(id) {
  const tri = l => l.sort((a, b) => poids(b) - poids(a));
  if (id === SANS) { const l = tri([...plan().sans]), de = f => l.filter(q => f(situer(q))); return [["Sur n'importe quelle carte", de(s => s.etat === "soir")], ["Chez les vendeurs", de(s => s.etat === "vendeur")], ["Histoire principale", fil(SANS)], ["Il te manque une clé", de(s => s.etat === "bloquee" && s.k)], ["Carte pas encore ouverte", de(s => s.etat === "bloquee" && !s.k)]]; }
  const ok = tri(plan().cartes[id].filter(x => !x.bloquee).map(x => x.q)), ici = new Set(S.etat.choix?.[id]);
  return [["Dans ton raid préparé", ok.filter(q => ici.has(q.id))], ["Histoire principale", fil(id)], ["À faire ici", ok.filter(q => !ici.has(q.id))], ["Il te manque une clé", tri(plan().cartes[id].filter(x => x.bloquee).map(x => x.q))]];
}
const boss = o => { const b = o.type === "shoot" && S.jeu.cartes.flatMap(c => c.boss).find(b => (o.cibles || []).some(x => x.toLowerCase() === b.id.toLowerCase())); return b ? pic(b.portrait, "tete") : ""; }, photo = o => boss(o) || (o.icone || o.objets[0] || o.balise ? image(o) : ""); // la tête du boss ou l'objet, jamais un signe passe-partout
const SIGNE = { shoot: "eliminer", visit: "reperer", mark: "marquer", plantItem: "deposer", plantQuestItem: "deposer", extract: "sortie" }, signe = n => `<i class="k-signe">${ic(n)}</i>`;
// Une mission : ce que tu fais d'abord, son nom dessous, l'endroit à droite. Quand tu en rends plusieurs, toute la ligne est une case.
function ligne(q) {
  const rang = (id, vu, t, s, z, coche) => `<li><button class="k-name" data-a="${coche ? "d-coche" : "d-mission"}" data-v="${id}"${coche ? ` role="checkbox"` : ""}>${coche ? `<i class="k-check">${li("ok")}</i>` : ""}${vu}<span><b title="${e(t)}">${e(t)}</b><small>${e(s)}</small></span><em>${e(z)}</em></button></li>`;
  if (Array.isArray(q)) { const c = q[5].lieu?.().carte; return rang(q[0], `<i class="k-signe">${li("lieu")}</i>`, q[2], `Chapitre ${q[1]}`, vue.carte ? "Histoire" : c ? court(carte(c)) : "Sans raid"); }
  const la = iciDe(q), o = la[0] || C.resteAFaire(q, S.etat).l[0], l = o && !HORS.has(o.type) ? ou(o).split(",")[0].split(" ou ").filter(Boolean) : null;
  const zone = vue.carte ? vendeur(q.vendeur) : !l ? "Sans raid" : !l.length ? "Partout" : l.length > 1 ? `${l.length} cartes` : l[0].replace(" of Tarkov", "");
  return rang(q.id, o && photo(o) || signe(SIGNE[o?.type] || (!o || HORS.has(o.type) ? "parler" : "recuperer")), o ? dire(o) : `Va voir ${vendeur(q.vendeur)}`, nom(q) + (la.length > 1 ? `, et ${pl(la.length - 1, "autre étape", "autres étapes")} ici` : ""), zone, vue.plusieurs);
}
// À gauche : les vendeurs, ou les cartes.
function gauche() {
  const bouton = (id, c, vu, n, t) => `<button class="${c}" data-a="d-chez" data-v="${id}">${vu}<span><b>${e(n)}<em></em></b><small>${e(t)}</small></span></button>`, signeLieu = `<i class="k-vue">${li("lieu")}</i>`;
  $(".k-sellers").innerHTML = chez().map(id => id === ICI ? bouton(id, "", signeLieu, "Histoire", pl(etapes().length, "étape")) : id === SANS ? bouton(id, "", signeLieu, "Sans carte", pl(sur(id).length + fil(id).length, "mission"))
    : vue.carte ? bouton(id, "", `<i class="k-vue" style="background-image:url(${fichier(id, 1)})"></i>`, court(carte(id)), pl(faisables(id) + fil(id).length, "mission")) : bouton(id, "", tete(id), vendeur(id), "")).join("");
  $(".k-tri").innerHTML = [["", "Par vendeur"], ["carte", "Par carte"]].map(([v, t]) => `<button data-a="k-tri" data-v="${v}" aria-pressed="${vue.carte === !!v}">${t}</button>`).join("");
}
function milieu() {
  const g = groupes(vue.chez), n = $(".k-list"); $(".k-root").classList.toggle("k-plusieurs", vue.plusieurs);
  n.innerHTML = `<header><p role="status"></p>${g.some(x => x[1].some(q => !Array.isArray(q))) || vue.plusieurs ? `<button class="l-lien" data-a="k-plusieurs">${vue.plusieurs ? "Annuler" : "En rendre plusieurs"}</button>` : ""}</header>${g.map(([t, x]) => `${t ? `<h3>${e(t)}<small>${x.length}</small></h3>` : ""}<ul>${x.map(ligne).join("")}</ul>`).join("")}`;
}
// Le fond et les repères partagent le même cadre, y compris sur un plan d'étage.
const L = 128, H = 96;
function meilleur(o, id) { // sans endroit imposé : le coin le plus probable, d'abord sur la carte de ton raid
  if (HORS.has(o.type)) return null; const l = S.jeu.cartes.filter(c => id ? c.id === id : connue(c)).map(c => ({ c, z: C.ouTrouver(c, S.etat, o, S.points)[0] })).filter(x => x.z).sort((a, b) => b.z.poids - a.z.poids);
  return l[0] ? { ...l[0].z, nom: "", carte: l[0].c.id } : null;
}
// Au bord d'une carte, le lieu n'est plus au centre de l'image : on la glisse pour que le repère reste dégagé.
const recentre = (id, l) => pointDans(id, l, L, H, 120).match(/-?[\d.]+/g).map((v, i) => { const d = v - [L, H][i] / 2, m = [8, 4][i]; return `${Math.abs(d) > m ? Math.sign(d) * m - d : 0}rem`; }).join(" ");
function decor(l, { titre, sur = "", exact = false, autres = [] }) {
  const c = carte(l.carte);
  if (l.x == null) return `<div class="k-map" style="background-image:url(${fichier(c.id)})"></div><div class="titre-lieu"><h2>${sur ? `<small>${e(sur)}</small>` : ""}${e(c.nom)}</h2></div>`;
  const precision = [titre === c.nom ? "" : c.nom, sur].filter(Boolean).join(", ");
  return `<div class="monde-etape" data-lieu><div class="ciel" style="${vignette(c.id, l, L, H, 120)};translate:${recentre(c.id, l)}"><i class="cible" style="${pointDans(c.id, l, L, H, 120)}"></i></div></div>
    <div class="titre-lieu"><h2>${precision ? `<small>${e(precision)}</small>` : ""}${e(titre)}</h2>${exact ? pile(c, l) : ""}</div>
    ${mini(c, l, autres)}${exact ? `<p class="legende"><i class="esc"></i>Escaliers</p><p class="legende manque">Vu du ciel, je n'ai pas le plan de cet étage</p>` : ""}`;
}
function scene(q, o) {
  if (!o) return `<div class="k-alone">${tete(q.vendeur)}<h2>Chez ${e(vendeur(q.vendeur))}</h2></div>`;
  const id = C.ouAller(o, S.etat, vue.chez), tousLa = lieuxDe(o).filter(x => !id || x.carte === id), l = tousLa[0]; if (l) return decor(l, { titre: l.nom || place(l).split(", ")[0], sur: tousLa.length > 1 ? `${tousLa.length} endroits` : "", exact: true, autres: tousLa.slice(1) });
  const z = meilleur(o, id), seule = !HORS.has(o.type) && (id || o.cartes[0]) && carte(id || o.cartes[0]); if (z) return decor(z, { titre: C.nomLieu(carte(z.carte), z) || carte(z.carte).nom, sur: "le plus de chances" });
  if (seule) return decor({ carte: seule.id }, { sur: o.type === "shoot" ? "Partout sur la carte" : o.type === "extract" && !o.sortie ? "Par la sortie de ton choix" : "Je ne connais pas l'endroit exact" });
  return `<div class="k-alone">${HORS.has(o.type) ? tete(q.vendeur) : image(o)}<h2>${e(HORS.has(o.type) ? `Chez ${vendeur(q.vendeur)}` : "N'importe où")}</h2></div>`;
}
const aide = (q, o) => [o.ou && !ou(o).includes(o.ou) ? o.ou : "", o.type.startsWith("give") ? "" : mot(q, o)].filter(Boolean).join(". ").replace(/\.\. /g, ". ");
// Ce qu'il faut avoir pour cette étape : tu l'as, ou un clic dit où l'avoir.
function besoin(q, l, c) {
  const sac = sacDe(l.filter(o => !HORS.has(o.type)).map(o => ({ q, o })), c), [o] = sac, k = l[0] && !HORS.has(l[0].type) && manque(l[0]) || situer(q).k, pret = (c, id, v, b, s) => `<button class="k-besoin ${c}" data-a="${v}" data-v="${id}">${obj(id.split("|")[0])}<span><b>${e(b)}</b>${s ? `<small>${e(s)}</small>` : ""}</span></button>`;
  if (k && !sac.some(x => x.id === k && x.etat !== "ok")) return pret("manque", `${k}|1`, "avoir", `Il te manque ${objet(k).c}`, "Vois comment l'avoir");
  if (!o) return ""; const [b, t] = verdict(sac); return o.etat === "ok" ? pret("ok", o.id, "voir-objet", b, t) : pret(o.etat, `${o.id}|${o.n}`, "avoir", b, t);
}
function histoire([id, chapitre, , , , f]) {
  const l = f.lieu?.(), [[titre, quoi], ...puis] = f.fais;
  return [{ titre, dit: `<p class="k-nom">Chapitre ${e(chapitre)}</p><p class="k-info">${e(quoi)}</p>${puis.map(([b, t]) => `<p class="l-apres"><b>Puis ${e(b.replace(/^./, c => c.toLowerCase()))}.</b> ${e(t)}</p>`).join("")}<p class="l-apres">Ensuite : ${e(f.suite.join(", "))}.</p><p class="puis"><a class="l-lien" href="https://escapefromtarkov.fandom.com/wiki/${chapitre.replace(/ /g, "_")}#Guide" target="_blank" rel="noopener">Guide du wiki</a></p>`,
    actes: `${aller1(l?.carte, id)}<button class="l-btn${l ? " l-second" : ""}" data-a="d-histoire" data-v="${id}">C'est fait</button>` }, l ? decor(l, { titre: l.nom, sur: l.sur }) : `<div class="k-alone">${tete(tous().find(id => vendeur(id) === f.qui))}<h2>Chez ${e(f.qui)}</h2></div>`];
}
// Le seul bouton plein : la page Raid s'ouvre sur cette carte, la mission dans ton raid.
const aller1 = (id, m, o = "") => id && connue(carte(id)) ? `<button class="l-btn" data-a="k-y-aller" data-v="${id}|${m}|${o}">La faire sur ${e(court(carte(id)))}</button>` : "";
// À droite : l'endroit, puis la mission en une phrase : quoi faire, pour qui, avec quoi, ce que tu gagnes.
function droite() {
  const x = HISTOIRE.find(x => x[0] === vue.m), q = !x && quete(vue.m), poser = ({ titre, dit, actes = "" }, s) => { $(".k-dit").innerHTML = `<h1 class="${titre.length > 46 ? "tres-long" : titre.length > 26 ? "long" : ""}">${e(titre)}</h1>${dit}<div class="l-actes">${actes}</div>`; const n = $(".k-scene"); n.className = "k-scene"; n.innerHTML = s; };
  if (x) return poser(...histoire(x));
  if (!q) { const autre = vendeurs().find(id => qs(id).length); return poser({ titre: `Rien à faire chez ${vendeur(vue.chez)}`, dit: "", actes: autre ? `<button class="l-btn" data-a="d-chez" data-v="${autre}">Va voir ${e(vendeur(autre))}</button>` : "" }, `<div class="k-alone">${tete(vue.chez)}</div>`); }
  const { l } = C.resteAFaire(q, S.etat), i = Math.max(0, l.findIndex(o => o.id === vue.o) < 0 ? l.indexOf(iciDe(q)[0]) : l.findIndex(o => o.id === vue.o)), o = l[i], suite = l.length > 1 && l[(i + 1) % l.length], c = o && !HORS.has(o.type) && (C.ouAller(o, S.etat, vue.chez) || meilleur(o)?.carte), info = o && aide(q, o), faut = o ? besoin(q, [o, ...l.filter(y => y !== o)], carte(c || undefined)) : ""; S.endroit = 0;
  const ou1 = suite && C.ouAller(suite, S.etat, vue.chez), la = ou1 && ou1 !== c ? `, sur ${court(carte(ou1))}` : "", va = o && c && !manque(o) ? aller1(c, q.id, o.id) : "";
  poser({ titre: o ? dire(o) + (o.opt ? " (facultatif)" : "") : `Va voir ${vendeur(q.vendeur)}`,
    dit: `<p class="k-nom">${e(nom(q))}, pour ${e(vendeur(q.vendeur))}${l.length > 1 ? `. Étape ${i + 1} sur ${l.length}` : ""}</p>${info ? `<p class="k-info">${e(info).replace(/\.*$/, ".")}</p>` : ""}${suite ? `<button class="l-lien k-suite" data-a="d-etape" data-v="${suite.id}">${i + 1 < l.length ? "Ensuite" : "Revoir"} : ${e(dire(suite).replace(/^./, m => m.toLowerCase()) + la)}</button>` : ""}${faut}${q.objectifs[0]?.type === "releve" ? "" : `<div class="k-gain">${gagne(q)}</div>`}`,
    actes: `${va}<button class="l-btn${va || o && manque(o) ? " l-second" : ""}" data-a="d-rendue" data-v="${q.id}">Je l'ai rendue</button><button class="l-lien" data-a="voir-quete" data-v="${q.id}">Voir sa fiche</button>` }, scene(q, o));
  if (o && lieuxDe(o).length) entrer(o);
}
// Une coche ne redessine rien : seuls les mots et les couleurs changent.
function suivre() {
  const p = $("#page"), { dit, montent } = bilan(), bas = $(".k-bar", p), n = coches.size, qui = tous().filter(nb);
  for (const b of p.querySelectorAll(".k-name")) { b.setAttribute("aria-current", b.dataset.v === vue.m); if (b.role === "checkbox") b.setAttribute("aria-checked", coches.has(b.dataset.v)); }
  for (const b of p.querySelectorAll('.k-sellers [data-a="d-chez"]')) {
    const id = b.dataset.v, d = dit[id], c = vue.carte ? sur(id).filter(q => coches.has(q.id)).length : nb(id);
    b.setAttribute("aria-current", id === vue.chez); $("em", b).innerHTML = c ? li("ok") + c : "";
    if (!d) continue;
    $("small", b).textContent = d.monte ? `Passe niveau ${d.n}` : d.reste ? `Niveau ${d.reste[0]} dans ${pl(d.reste[1], "mission")}` : pl(qs(id).length, "mission");
    b.classList.toggle("k-pres", d.monte || !!d.reste);
  }
  const d = dit[vue.chez], info = $(".k-list header p"), total = vue.carte ? 0 : qs(vue.chez).length;
  info.textContent = vue.plusieurs && !n ? "Touche celles que tu as rendues" : vue.chez === SANS ? "N'importe où, ou chez les vendeurs" : vue.carte ? `${pl(faisables(vue.chez) + fil(vue.chez).length, "mission")} à faire ici` : d ? total || !d.n ? d.mot : "Aucune mission ouverte" : pl(etapes().length, "étape ouverte", "étapes ouvertes");
  info.classList.toggle("k-pres", !!(d?.monte || d?.reste) && (!vue.plusieurs || !!n));
  bas.hidden = !vue.plusieurs || !n;
  if (n) {
    $("b", bas).textContent = `À rendre : ${qui.map(id => `${vendeur(id)} ${nb(id)}`).join(", ")}`;
    $("span", bas).textContent = montent;
  }
}
const premiere = () => { const x = groupes(vue.chez)[0]?.[1][0]; return Array.isArray(x) ? x[0] : x?.id; };
function missions(p) {
  const la = new Set(ouvertes().map(q => q.id)), V = chez(); for (const id of coches) if (!la.has(id)) coches.delete(id);
  if (!V.includes(vue.chez)) vue.chez = V.find(id => contient(id, vue.m)) || vue.carte && V[0] || vendeurs().find(id => qs(id).some(q => duRaid().has(q.id))) || V.find(id => id === ICI || qs(id).length) || V[0]; // d'abord chez qui ton raid compte
  if (!contient(vue.chez, vue.m)) { vue.m = premiere(); vue.o = null; }
  p.innerHTML = `<div class="k-root"><nav class="k-gens" data-defile="k-gens" aria-label="Vendeurs ou cartes"><div class="l-onglets k-tri" role="group" aria-label="Ranger les missions"></div><div class="k-sellers"></div><button class="l-lien k-maj" data-a="mettre-a-jour">Mettre à jour</button></nav>
    <section class="k-milieu"><div class="k-list" data-defile="k-list" aria-label="Missions"></div><footer class="k-bar" hidden><p role="status"><b></b><span></span></p><button class="l-btn" data-a="d-rendre">C'est rendu</button><button class="l-lien" data-a="d-vider">Tout décocher</button></footer></section>
    <section class="k-fiche"><div class="k-scene"></div><div class="k-dit" aria-live="polite"></div></section></div>`;
  gauche(); milieu(); droite(); suivre(); montrer();
}
const montrer = () => { for (const n of document.querySelectorAll('.k-root [aria-current="true"]')) n.scrollIntoView({ block: "nearest", inline: "nearest" }); };
function choisir(v) { vue.m = v; vue.o = null; droite(); suivre(); }
function aller(v) { vue.chez = v; milieu(); $(".k-list").scrollTop = 0; choisir(premiere()); montrer(); }
// La mission ouverte le reste : on la retrouve dans l'autre classement, la fiche ne bouge pas.
function trier(v) {
  if (vue.carte === !!v) return;
  vue.carte = !!v; localStorage.setItem("missions-tri", v); vue.chez = chez().find(id => contient(id, vue.m)); if (!vue.chez) { vue.chez = chez()[0]; vue.m = premiere(); vue.o = null; }
  gauche(); milieu(); droite(); suivre(); $(`.k-tri [data-v="${v}"]`).focus({ preventScroll: true });
  montrer();
  if (!matchMedia("(prefers-reduced-motion:reduce)").matches) for (const x of [...document.querySelectorAll(".k-sellers>button"), $(".k-list")]) x.animate({ opacity: [.3, 1] }, { duration: 180, easing: "ease-out" });
}
function yAller(v) {
  const [c, m, o] = v.split("|"), q = quete(m); if (S.carte !== c) versCarte(c);
  if (q && !prise(m)) cocher(m);
  const l = Raid.points(), a = q && (l.find(a => a.taches?.some(t => t.o.id === o)) || l.find(a => a.quetes?.some(x => x.id === m))), z = q && !a && Raid.chasses().find(z => z.l.some(y => y.q.id === m));
  S.lieu.quetes = a ? "a:" + a.id : z ? "z:" + z.id : ""; ouvrirPage("raid", { lentille: "quetes", partout: false }); a ? Raid.suivre() : Raid.recadrer();
}
// Cocher ou lire : la liste garde sa place, seules les lignes changent de rôle.
function plusieurs(oui) { vue.plusieurs = oui; if (!oui) coches.clear(); const y = $(".k-list").scrollTop; milieu(); $(".k-list").scrollTop = y; suivre(); }
function cocherLa(v) { if (!coches.delete(v)) coches.add(v); choisir(v); }
export const vues = { "missions/cocher": missions };
export const actions = {
  "d-chez": aller, "k-tri": trier, "k-y-aller": yAller, "d-mission": choisir, "d-coche": cocherLa,
  "k-plusieurs": () => { plusieurs(!vue.plusieurs); $("[data-a=k-plusieurs]").focus({ preventScroll: true }); },
  "d-etape": v => { vue.o = v; droite(); $(".k-suite")?.focus({ preventScroll: true }); },
  "d-vider": () => { coches.clear(); suivre(); },
  // Une seule : la suivante de la liste prend sa place.
  "d-rendue": v => { const l = [...document.querySelectorAll(".k-name")].map(n => n.dataset.v), i = l.indexOf(v); vue.m = l[i + 1] || l[i - 1]; vue.o = null; finirTout([v], [], () => { vue.m = v; }); },
  "d-rendre": () => { const l = [...coches], qui = tous().filter(nb).map(vendeur); if (!l.length) return; coches.clear(); vue.plusieurs = false; finirTout(l, [], () => { vue.plusieurs = true; l.forEach(id => coches.add(id)); }, `${pl(l.length, "mission")} chez ${qui.length > 1 ? qui.slice(0, -1).join(", ") + " et " + qui.at(-1) : qui[0]}`); },
  "d-histoire": v => finirTout([], [v], null, HISTOIRE.find(x => x[0] === v)[2]),
};
// Au clavier : haut et bas changent de mission, gauche et droite de vendeur ou de carte, espace coche quand tu en rends plusieurs.
document.addEventListener("keydown", ev => {
  if (!$(".k-root") || ev.ctrlKey || ev.altKey || ev.metaKey || ev.target.matches("input") || $("#dessus .feuille:not(.part)")) return;
  if (ev.key === "Escape" && vue.plusieurs) return plusieurs(false);
  const pas = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!pas) return;
  ev.preventDefault(); let n;
  if (/Up|Down/.test(ev.key)) {
    const l = [...document.querySelectorAll(".k-name")]; n = l[Math.min(l.length - 1, Math.max(0, l.findIndex(x => x.dataset.v === vue.m) + pas))];
    if (!n || n.dataset.v === vue.m) return;
    choisir(n.dataset.v);
  } else { const l = chez(); aller(l[(l.indexOf(vue.chez) + pas + l.length) % l.length]); n = $('.k-sellers [aria-current="true"]'); }
  n.focus({ preventScroll: true }); n.scrollIntoView({ block: "nearest", inline: "nearest" });
});
