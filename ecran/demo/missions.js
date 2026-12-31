// La sélection pilote la fiche. Les coches restent communes à tous les vendeurs.
import { e, pl, li } from "../outils.js"; import * as C from "../cerveau.js"; import { S, $, pic, obj, objet, tete, vendeur, quete, carte, aller as ouvrirPage, versCarte } from "./demo.js";
import { donneurs, finirTout } from "./valider.js"; import { HORS, connue, court, image, manque, poids, situer } from "./quetes.js"; import { cocher, prise } from "./liste.js"; import * as Raid from "./raid.js"; import { geste } from "./briefing.js"; import { entrer, lieuxDe, mini, mot, pile, place } from "./fiche.js"; import { gagne } from "./pages.js"; import { fichier, pointDans, vignette } from "./carte.js";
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
function bilan() {
  const pris = ouvertes().filter(q => coches.has(q.id)), apres = C.rendu(S.jeu, S.etat, pris), an = pris.length ? C.analyser(S.jeu, apres) : S.an, nv = (etat, id) => C.niveauVendeur(S.jeu, etat, id), dit = {};
  for (const id of tous()) { const n = nv(apres, id), ch = C.chemin(S.jeu, apres, an, id), monte = n > nv(S.etat, id);
    dit[id] = { monte, n, reste: ch?.ok && ch.n ? [ch.pal.n, ch.n] : null, mot: monte ? `Passe niveau ${n}` : !n ? "Pas encore ouvert" : !ch ? `Niveau ${n}, au maximum` : ch.ok && ch.n ? `Niveau ${ch.pal.n} dans ${pl(ch.n, "quête")}` : S.etat.niveau < ch.pal.niveau ? `Atteins le niveau\u00a0${ch.pal.niveau}` : ch.ok ? `Niveau ${ch.pal.n} à ta portée` : `Niveau ${ch.pal.n} : pas encore` }; }
  return { dit, montent: tous().filter(id => dit[id].monte).map(id => `${vendeur(id)} passe niveau ${nv(apres, id)}`).join(", ") };
}
const ICI = "histoire", SANS = "sans", vue = { chez: null, m: null, o: null, carte: localStorage.getItem("missions-tri") === "carte" }; // ce que tu regardes : quel vendeur ou quelle carte, quelle mission, quelle étape
const duRaid = () => new Set(Object.values(S.etat.choix || {}).flat()), qs = id => ouvertes().filter(q => q.vendeur === id), nb = id => qs(id).filter(q => coches.has(q.id)).length;
// Le même contenu rangé par carte. Une étape de l'histoire qui se joue en raid est sur sa carte, comme une quête.
let memo = {};
const plan = () => memo.an === S.an ? memo.l : (memo = { an: S.an, l: C.parCarte(S.jeu, S.etat, ouvertes()) }).l;
const fil = id => etapes().filter(x => (x[5].lieu?.().carte || SANS) === id), faisables = id => plan().cartes[id].filter(x => !x.bloquee).length, sur = id => id === SANS ? plan().sans : plan().cartes[id].map(x => x.q), iciDe = q => vue.carte && plan().cartes[vue.chez]?.find(x => x.q === q)?.l || [];
const lesCartes = () => S.rang.map(r => r.carte.id).filter(id => sur(id).length || fil(id).length).sort((a, b) => faisables(b) - faisables(a)); // là où tu avances le plus d'abord ; à égalité, l'ordre conseillé
const chez = () => vue.carte ? [...lesCartes(), SANS] : [...(etapes().length ? [ICI] : []), ...tous()], contient = (id, m) => vue.carte ? sur(id).some(q => q.id === m) || fil(id).some(x => x[0] === m) : id === ICI ? etapes().some(x => x[0] === m) : qs(id).some(q => q.id === m);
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
function ligne(q) {
  if (Array.isArray(q)) return `<li class="k-row k-fil"><button class="k-name" data-a="d-mission" data-v="${q[0]}"><b>${e(q[2])}</b><small>Chapitre ${e(q[1])}</small></button></li>`;
  const la = iciDe(q), o = la[0] || C.resteAFaire(q, S.etat).l[0], l = o && !HORS.has(o.type) ? ou(o).split(",")[0].split(" ou ").filter(Boolean) : null;
  const zone = vue.carte ? vendeur(q.vendeur) : !l ? "" : !l.length ? "Partout" : l.length > 1 ? `${l.length} cartes` : l[0].replace(" of Tarkov", "");
  return `<li class="k-row"><button class="k-check" data-a="d-coche" data-v="${q.id}" role="checkbox" aria-label="Rendre ${e(nom(q))}"><i>${li("ok")}</i></button>
    <button class="k-name" data-a="d-mission" data-v="${q.id}"><span><b>${e(nom(q))}</b>${zone ? `<em>${e(zone)}</em>` : ""}</span><small>${e(o ? dire(o) + (la.length > 1 ? `, puis ${pl(la.length - 1, "autre étape", "autres étapes")}` : "") : `Va voir ${vendeur(q.vendeur)}, tout est fait`)}</small></button></li>`;
}
function gauche() {
  const chapitres = pl(new Set(etapes().map(x => x[1])).size, "chapitre ouvert", "chapitres ouverts"), bouton = (id, c, vu, n, t) => `<button class="${c}" data-a="d-chez" data-v="${id}">${vu}<span><b>${e(n)}<em></em></b><small>${e(t)}</small></span></button>`;
  $(".k-sellers").innerHTML = `<div class="k-tri" role="group" aria-label="Ranger les missions">${vue.carte ? "<p>Là où tu avances le plus d'abord</p>" : ""}${[["", "Par vendeur"], ["carte", "Par carte"]].map(([v, t]) => `<button data-a="k-tri" data-v="${v}" aria-pressed="${vue.carte === !!v}">${t}</button>`).join("")}</div>
    ${chez().map(id => id === ICI ? bouton(id, "k-story", "", "Histoire principale", chapitres) : id === SANS ? bouton(id, "k-lieu", `<i class="k-vue">${li("lieu")}</i>`, "Sans carte", pl(sur(id).length + fil(id).length, "mission"))
    : vue.carte ? bouton(id, "k-lieu", `<i class="k-vue" style="background-image:url(${fichier(id, 1)})"></i>`, court(carte(id)), pl(faisables(id) + fil(id).length, "mission")) : bouton(id, "", tete(id), vendeur(id), "")).join("")}`;
}
function milieu() {
  $(".k-list").innerHTML = `<header><h2>${e(vue.chez === ICI ? "Histoire principale" : vue.chez === SANS ? "Sans carte" : vue.carte ? court(carte(vue.chez)) : vendeur(vue.chez))}</h2><p></p></header>
    <div class="k-scroll">${groupes(vue.chez).map(([t, x]) => `${t ? `<h3>${e(t)}</h3>` : ""}<ul>${x.map(ligne).join("")}</ul>`).join("")}</div>`;
}
// Le fond et les repères partagent le même cadre, y compris sur un plan d'étage.
const L = 128, H = 96;
function meilleur(o, id) { // sans endroit imposé : le coin le plus probable, d'abord sur la carte de ton raid
  if (HORS.has(o.type)) return null; const l = S.jeu.cartes.filter(c => id ? c.id === id : connue(c)).map(c => ({ c, z: C.ouTrouver(c, S.etat, o, S.points)[0] })).filter(x => x.z).sort((a, b) => b.z.poids - a.z.poids);
  return l[0] ? { ...l[0].z, nom: "", carte: l[0].c.id } : null;
}
function decor(l, { titre, sur = "", exact = false, autres = [] }) {
  const c = carte(l.carte);
  if (l.x == null) return `<div class="k-map" style="background-image:url(${fichier(c.id)})"></div><div class="titre-lieu"><h2>${sur ? `<small>${e(sur)}</small>` : ""}${e(c.nom)}</h2></div>`;
  const precision = [titre === c.nom ? "" : c.nom, sur].filter(Boolean).join(", ");
  return `<div class="monde-etape" data-lieu><div class="ciel" style="${vignette(c.id, l, L, H, 120)}"><i class="cible" style="${pointDans(c.id, l, L, H, 120)}"></i></div></div>
    <div class="titre-lieu"><h2>${precision ? `<small>${e(precision)}</small>` : ""}${e(titre)}</h2>${exact ? pile(c, l) : ""}</div>
    ${mini(c, l, autres)}${exact ? `<p class="legende"><i class="esc"></i>Escaliers</p><p class="legende manque">Vu du ciel, je n'ai pas le plan de cet étage</p>` : ""}`;
}
function scene(q, o) {
  if (!o) return `<div class="k-alone">${tete(q.vendeur)}<h2>Va voir ${e(vendeur(q.vendeur))}</h2></div>`;
  const id = C.ouAller(o, S.etat, vue.chez), tousLa = lieuxDe(o).filter(x => !id || x.carte === id), l = tousLa[0]; if (l) return decor(l, { titre: l.nom || place(l).split(", ")[0], sur: tousLa.length > 1 ? `${tousLa.length} endroits` : "", exact: true, autres: tousLa.slice(1) });
  const z = meilleur(o, id), seule = !HORS.has(o.type) && (id || o.cartes[0]) && carte(id || o.cartes[0]); if (z) return decor(z, { titre: C.nomLieu(carte(z.carte), z) || carte(z.carte).nom, sur: "le plus de chances" });
  if (seule) return decor({ carte: seule.id }, { sur: o.type === "shoot" ? "Partout sur la carte" : o.type === "extract" && !o.sortie ? "Par la sortie de ton choix" : "Je ne connais pas l'endroit exact" });
  return `<div class="k-alone">${HORS.has(o.type) ? tete(q.vendeur) : image(o)}<h2>${e(o.type.startsWith("give") ? `Livre à ${vendeur(q.vendeur)}` : HORS.has(o.type) ? `Chez ${vendeur(q.vendeur)}` : "N'importe où")}</h2></div>`;
}
const aide = (q, o) => [o.ou && !ou(o).includes(o.ou) ? o.ou : "", o.type.startsWith("give") ? "" : mot(q, o)].filter(Boolean).join(". ").replace(/\.\. /g, ". ");
function pas(q, x, i, actif, multiple, dit) {
  const tag = actif ? "h1" : "div", vu = actif && photo(x), info = actif && aide(q, x);
  const texte = `<b>${e(dire(x)).replace(/-/g, "\u2011")}${x.opt ? " (facultatif)" : ""}${dit && C.ouAller(x, S.etat) ? `<small>${e(court(carte(C.ouAller(x, S.etat, vue.chez))))}</small>` : ""}</b>`;
  return `<li><${tag}>${multiple ? `<button data-a="d-etape" data-v="${x.id}" aria-current="${actif}"><i>${i + 1}</i>${texte}</button>` : texte}</${tag}>
    ${vu || info ? `<p>${vu || ""}${e(info || "")}</p>` : ""}</li>`;
}
function histoire([id, chapitre, , , , f]) {
  const l = f.lieu?.();
  return `<section class="k-content"><div class="k-brief"><h2>${e(chapitre)}</h2>
    ${(f.fait || []).map(t => `<p class="k-done">${li("ok")}${e(t)}</p>`).join("")}
    <ol class="k-steps">${f.fais.map(([b, t], i) => `<li>${i ? `<b>${e(b)}</b>` : `<h1>${e(b)}</h1>`}<p>${e(t)}</p></li>`).join("")}</ol>
    <div class="k-next"><h3>Ensuite</h3>${f.suite.map(t => `<p>${e(t)}</p>`).join("")}</div>
    <footer><button class="doux" data-a="d-histoire" data-v="${id}">C'est fait</button><a class="k-link" href="https://escapefromtarkov.fandom.com/wiki/${chapitre.replace(/ /g, "_")}#Guide" target="_blank" rel="noopener">Guide du wiki</a></footer>
    </div></section><section class="k-scene">${l ? decor(l, { titre: l.nom, sur: l.sur }) : `<div class="k-alone">${tete(tous().find(id => vendeur(id) === f.qui))}<h2>Chez ${e(f.qui)}</h2></div>`}</section>`;
}
// Le seul bouton plein : la page Raid s'ouvre sur cette carte, la mission dans ton raid.
const aller1 = (id, m, o = "") => id && connue(carte(id)) ? `<footer class="k-go"><button class="grand" data-a="k-y-aller" data-v="${id}|${m}|${o}">La faire sur ${e(court(carte(id)))}</button></footer>` : "";
function droite(reset = true) {
  const n = $(".k-detail"), x = HISTOIRE.find(x => x[0] === vue.m), q = !x && quete(vue.m);
  if (reset) n.scrollTop = 0;
  if (!x && !q) {
    const autre = tous().find(id => qs(id).length);
    n.innerHTML = `<div class="k-alone">${tete(vue.chez)}<h1>Rien à rendre chez ${e(vendeur(vue.chez))}</h1>${autre ? `<button class="k-link" data-a="d-chez" data-v="${autre}">Va voir ${e(vendeur(autre))}</button>` : ""}</div>`;
    return;
  }
  const retour = `<button class="k-back k-link" data-a="k-retour">${li("bas")}${vue.chez === SANS ? "Missions sans carte" : vue.carte ? `Missions sur ${e(court(carte(vue.chez)))}` : x ? "Histoire principale" : `Quêtes de ${e(vendeur(q.vendeur))}`}</button>`;
  if (x) { n.innerHTML = retour + histoire(x) + aller1(x[5].lieu?.().carte, x[0]); return; }
  const { l } = C.resteAFaire(q, S.etat), o = l.find(o => o.id === vue.o) || iciDe(q)[0] || l[0], ailleurs = new Set(l.map(x => C.ouAller(x, S.etat, vue.chez)).filter(Boolean)).size > 1, k = o && !HORS.has(o.type) && manque(o) || situer(q).k; S.endroit = 0;
  n.innerHTML = retour + `<section class="k-content">
    <figure>${q.image ? pic(q.image, "k-image") : ""}<figcaption><h2>${e(nom(q))}</h2><button class="k-link" data-a="voir-quete" data-v="${q.id}">Voir sa fiche</button></figcaption></figure>
    <div class="k-brief">${l.length ? `<ol class="k-steps">${l.map((x, i) => pas(q, x, i, x === o, l.length > 1, ailleurs)).join("")}</ol>` : `<h1>Va voir ${e(vendeur(q.vendeur))}</h1>`}
    ${k ? `<button class="k-key" data-a="avoir" data-v="${k}|1">${obj(k)}<span><b>Il te manque ${e(objet(k).n)}</b>Vois comment l’avoir</span></button>` : ""}
    ${q.objectifs[0]?.type === "releve" ? "" : `<footer>${gagne(q)}</footer>`}</div>
    </section><section class="k-scene" aria-label="Lieu de la mission">${scene(q, o)}</section>` + (o && !HORS.has(o.type) && !manque(o) ? aller1(C.ouAller(o, S.etat, vue.chez) || meilleur(o)?.carte, q.id, o.id) : "");
  if (o && lieuxDe(o).length) entrer(o);
}
// Une coche ne redessine rien : seuls les mots et les couleurs changent.
function suivre() {
  const p = $("#page"), { dit, montent } = bilan(), bas = $(".k-bar", p), n = coches.size, qui = tous().filter(nb);
  for (const b of p.querySelectorAll('[data-a="d-coche"]')) b.setAttribute("aria-checked", coches.has(b.dataset.v));
  for (const b of p.querySelectorAll('[data-a="d-mission"]')) b.setAttribute("aria-current", b.dataset.v === vue.m);
  for (const b of p.querySelectorAll('.k-sellers [data-a="d-chez"]')) {
    const id = b.dataset.v, d = dit[id], c = nb(id);
    b.setAttribute("aria-current", id === vue.chez);
    if (vue.carte) $("em", b).innerHTML = (k => k ? li("ok") + k : "")(sur(id).filter(q => coches.has(q.id)).length);
    if (!d) continue;
    $("small", b).textContent = d.mot;
    $("em", b).innerHTML = c ? li("ok") + c : "";
    b.classList.toggle("k-done", d.monte);
  }
  const d = dit[vue.chez], info = $(".k-list header p"), total = qs(vue.chez).length;
  info.textContent = vue.chez === SANS ? "N'importe où, ou chez les vendeurs" : vue.carte ? `${pl(faisables(vue.chez) + fil(vue.chez).length, "mission")} à faire ici` : !d ? pl(etapes().length, "étape ouverte", "étapes ouvertes") : !total ? "Aucune quête ouverte" : d.monte ? d.mot : d.reste ? `Rends ${pl(d.reste[1], "quête")} pour le niveau ${d.reste[0]}` : pl(total, "quête ouverte", "quêtes ouvertes");
  info.classList.toggle("k-done", !!d?.monte);
  bas.hidden = !n;
  if (n) {
    $("b", bas).textContent = `À rendre · ${qui.map(id => `${vendeur(id)} ${nb(id)}`).join(", ")}`;
    $("span", bas).textContent = montent;
  }
}
const premiere = () => { const x = groupes(vue.chez)[0]?.[1][0]; return Array.isArray(x) ? x[0] : x?.id; };
function missions(p) {
  const la = new Set(ouvertes().map(q => q.id)), V = chez(); for (const id of coches) if (!la.has(id)) coches.delete(id);
  if (!V.includes(vue.chez)) vue.chez = V.find(id => contient(id, vue.m)) || vue.carte && V[0] || tous().find(id => qs(id).some(q => duRaid().has(q.id))) || tous()[0]; // d'abord chez qui ton raid compte
  if (!contient(vue.chez, vue.m)) { vue.m = premiere(); vue.o = null; }
  p.innerHTML = `<div class="k-root"><nav class="k-sellers" aria-label="Vendeurs ou cartes"></nav>
    <button class="k-link k-import" data-a="mettre-a-jour">${li("photo")}Mettre à jour</button>
    <main class="k-list"></main><section class="k-detail" aria-live="polite"></section>
    <footer class="k-bar" hidden><p role="status"><b></b><span></span></p><button class="k-link" data-a="d-vider">Tout décocher</button><button class="grand" data-a="d-rendre">C'est rendu</button></footer></div>`;
  gauche(); milieu(); droite(); suivre();
  $('.k-sellers [aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  $('.k-name[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
}
function choisir(v) {
  vue.m = v; vue.o = null; droite(); suivre();
}
function aller(v) {
  $(".k-root").classList.remove("k-open");
  vue.chez = v; milieu(); choisir(premiere());
}
// La mission ouverte le reste : on la retrouve dans l'autre classement, la fiche ne bouge pas.
function trier(v) {
  if (vue.carte === !!v) return;
  vue.carte = !!v; localStorage.setItem("missions-tri", v); vue.chez = chez().find(id => contient(id, vue.m)); if (!vue.chez) { vue.chez = chez()[0]; vue.m = premiere(); vue.o = null; }
  gauche(); milieu(); droite(false); suivre(); $(`.k-tri [data-v="${v}"]`).focus({ preventScroll: true });
  $('.k-name[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  if (!matchMedia("(prefers-reduced-motion:reduce)").matches) for (const x of [...document.querySelectorAll(".k-sellers>button"), $(".k-list header"), $(".k-scroll")]) x.animate({ opacity: [.3, 1] }, { duration: 180, easing: "ease-out" });
}
function yAller(v) {
  const [c, m, o] = v.split("|"), q = quete(m); if (S.carte !== c) versCarte(c);
  if (q && !prise(m)) cocher(m);
  const l = Raid.points(), a = q && (l.find(a => a.taches?.some(t => t.o.id === o)) || l.find(a => a.quetes?.some(x => x.id === m))), z = q && !a && Raid.chasses().find(z => z.l.some(y => y.q.id === m));
  S.lieu.quetes = a ? "a:" + a.id : z ? "z:" + z.id : ""; ouvrirPage("raid", { lentille: "quetes", partout: false }); a ? Raid.suivre() : Raid.recadrer();
}
function retour() {
  $(".k-root").classList.remove("k-open");
  $('.k-name[aria-current="true"]')?.focus({ preventScroll: true });
}
export const vues = { "missions/cocher": missions };
export const actions = {
  "d-chez": aller, "k-retour": retour, "k-tri": trier, "k-y-aller": yAller,
  "d-mission": v => {
    choisir(v);
    if ($(".k-back").offsetWidth) {
      $(".k-root").classList.add("k-open");
      $(".k-back").focus({ preventScroll: true });
    }
  },
  "d-etape": v => { vue.o = v; droite(false); $('.k-steps [aria-current="true"]').focus(); },
  "d-coche": v => { if (!coches.delete(v)) coches.add(v); suivre(); },
  "d-vider": () => { coches.clear(); suivre(); },
  "d-rendre": () => { const l = [...coches], qui = tous().filter(nb).map(vendeur); if (!l.length) return; coches.clear(); finirTout(l, [], () => l.forEach(id => coches.add(id)), `${pl(l.length, "quête")} chez ${qui.length > 1 ? qui.slice(0, -1).join(", ") + " et " + qui.at(-1) : qui[0]}`); },
  "d-histoire": v => finirTout([], [v], null, HISTOIRE.find(x => x[0] === v)[2]),
};
// Au clavier : haut et bas changent de mission, gauche et droite de vendeur, espace coche.
document.addEventListener("keydown", ev => {
  if (!$(".k-root") || ev.ctrlKey || ev.altKey || ev.metaKey || ev.target.matches("input") || $("#dessus .feuille:not(.part)")) return;
  if (ev.key === "Escape" && $(".k-root.k-open")) return retour();
  const pas = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 }[ev.key], b = ev.target.closest("button, a");
  if (ev.key === " " && quete(vue.m) && (!b || b.matches(".k-name, .k-sellers>button"))) {
    ev.preventDefault(); if (!ev.repeat) actions["d-coche"](b?.matches(".k-name") ? b.dataset.v : vue.m); return;
  }
  if (!pas) return;
  ev.preventDefault();
  if (/Up|Down/.test(ev.key)) {
    const l = [...document.querySelectorAll(".k-name")], n = l[Math.min(l.length - 1, Math.max(0, l.findIndex(x => x.dataset.v === vue.m) + pas))];
    if (!n || n.dataset.v === vue.m) return;
    choisir(n.dataset.v);
    if ($(".k-root.k-open") && $(".k-back").offsetWidth) return $(".k-back").focus({ preventScroll: true });
    n.focus({ preventScroll: true }); n.scrollIntoView({ block: "nearest" });
  } else {
    const l = chez(); aller(l[(l.indexOf(vue.chez) + pas + l.length) % l.length]);
    const cible = $('.k-sellers [aria-current="true"]');
    cible.focus({ preventScroll: true }); cible.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
});
