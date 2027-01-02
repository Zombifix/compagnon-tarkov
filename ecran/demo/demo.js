// Le compagnon : une rubrique à la fois, un menu pour passer de l'une à l'autre. Tout part de ta progression, gardée sur ce PC.
import { completerCatalogue } from "../releve.js";
import * as Releves from "./points.js";
import { gestesTable } from "./table.js"; import * as Liste from "./liste.js";
import { plan, recommandations, itineraire } from "./conseil.js";
import * as Panorama from "./panorama.js";
import * as Briefing from "./briefing.js";
import * as Filtres from "./filtres.js";
import { e, img, pl, li, ic, chargerPictos } from "../outils.js"; import * as C from "../cerveau.js"; import * as Plan from "../plan.js"; import { regler, fichier } from "./carte.js";
import "./ligne.js"; import * as Raid from "./raid.js"; import * as Route from "./route.js"; import * as Accueil from "./accueil.js"; import * as Pages from "./pages.js"; import * as Suite from "./suite.js"; import * as Depart from "./depart.js"; import * as Tenues from "./tenues.js"; import * as Tiers from "./tiers.js"; import * as Trouver from "./trouver.js"; import * as Serveurs from "./serveurs.js"; import * as Debloquer from "./debloquer.js"; import * as Valider from "./valider.js"; import * as Quetes from "./quetes.js"; import * as Butin from "./butin.js"; import * as Fabriquer from "./fabriquer.js"; import * as Cercle from "./cercle.js"; import * as Coffre from "./coffre.js"; import * as Tri from "./tri.js"; import * as Ramasser from "./ramasser.js"; import * as Avoir from "./avoir.js"; import * as Caches from "./cachettes.js"; import * as Volet from "./volet.js"; import * as Fiche from "./fiche.js"; import * as Missions from "./missions.js"; import * as Arrivee from "./arrivee.js"; import * as Version from "./version.js"; import { parler } from "./langue.js";
export const $ = (s, r = document) => r.querySelector(s), nb = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " M" : n >= 1e3 ? Math.round(n / 1e3) + " k" : String(Math.round(n));
export const norme = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export const S = { page: "accueil", lentille: "guide", sous: { accueil: "briefing", missions: "cocher", quetes: "cartes", butin: "coffre", planque: "fabriquer", autre: "audio", profil: "toi" } };
const json = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status); return r.json(); };
const vus = new Map(); // un objet : ses noms sont ceux de ton jeu, en anglais ; le nom français sert à la recherche
export const objet = id => {
  let o = vus.get(id); if (o) return o; const d = S.D.objets[id], j = S.jeu.objets[id], c = S.C.objets[id]; if (!c && !d && !j) return { n: "Objet", c: "?", l: 1, h: 1, p: 0, i: "", t: [], b: 0, x: 0, f: "", achats: [] };
  const net = s => s.replace(/ (Default|Standard)$/, "").replace(/^(\S+) \1\S*$/, "$1"), V = S.C.vendeurs; o = c ? { n: net(c[2]), c: net(c[3] || c[2]), fr: c[0], l: c[4], h: c[5], v: V[c[7]] || "", b: c[8], f: c[9], achats: c[10].map(([v, p, n, q, max]) => ({ v: V[v], p, n, q: q || "", max })), x: c[11] } : { n: d?.n || j.nom, c: d?.c || j.court, l: 1, h: 1, p: j?.prix || 0, v: "", b: 0, f: "", achats: [], x: 0 };
  Object.assign(o, { i: d?.i || j?.img || `https://assets.tarkov.dev/${id}-512.webp`, t: d?.t || [], ou: d?.ou, a: d?.a || o.achats[0] || null }); // shortcut: le meilleur acheteur est celui du niveau 1, à recalculer si l'écart de niveaux entre vendeurs grandit.
  if (c) Object.defineProperty(o, "p", { enumerable: true, get: () => Math.round(c[6] * C.reprise(vendeur(o.v), C.niveauVendeur(S.jeu, S.etat, o.v))) });
  vus.set(id, o); return o;
};
export const pic = (u, c = "", alt = "") => `<img ${c ? `class="${c}"` : ""} src="${img(u)}" alt="${e(alt)}" draggable="false" loading="lazy">`, obj = (id, c = "obj") => pic(objet(id).i, c, objet(id).n), tete = (id, c = "tete") => pic(S.jeu.vendeurs[id]?.portrait, c, S.jeu.vendeurs[id]?.nom), vendeur = id => S.jeu.vendeurs[id]?.nom || "";
export const carte = (id = S.carte) => S.jeu.cartes.find(c => c.id === id), quete = id => S.jeu.quetes.find(q => q.id === id);
export const focus = () => { const q = S.etat.focus && quete(S.etat.focus); return q && S.an.statut[q.id] === "ouverte" ? q : null; }; // une seule quête à la fois, tant qu'elle n'est pas finie
export const versCarte = id => { S.carte = id; S.departRaid = null; S.choisirDepart = false; S.arret = 0; S.sortie = null; S.route = null; S.pres = S.pourRoute = false; S.lieu = {}; maj(); }; // un raid tout neuf sur cette carte
let sauve; export const garder = () => { clearTimeout(sauve); sauve = setTimeout(() => fetch("/api/etat", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(S.etat) }).then(r => { if (!r.ok) throw new Error(r.status); }).catch(err => console.warn("Sauvegarde :", err.message)), 400); };
export function maj() {
  S.an = C.analyser(S.jeu, S.etat);
  const rang = C.classerCartes(S.jeu, S.etat, S.an);
  S.rang = Liste.classer(recommandations(S.jeu, S.etat, S.an, rang, S.points));
  S.carte ||= S.rang[0]?.carte.id || S.jeu.cartes[0].id;
  const choix = focus() ? null : Liste.choix(carte());
  S.tour = C.tournee(S.jeu, S.etat, carte(), { an: S.an, sortie: S.sortie, seule: focus()?.id, points: S.points, choix });
  S.plan = itineraire(S.jeu,S.etat,S.an,S.tour,plan(S.jeu,S.etat,S.an,S.tour,true),S.sortie);
  if (S.plan.options.length) {
    const positions = Object.fromEntries(S.plan.options.map(o=>[o.t.o.id,o.choix]));
    S.tour = C.tournee(S.jeu,S.etat,carte(),{an:S.an,sortie:S.sortie,seule:focus()?.id,points:S.points,positions,choix});
  }
  S.route = null;
  Filtres.calculer();
  if (S.pret2) garder();
}

// Ce que tu dois garder : pour tes quêtes, puis pour ta planque.
export function besoins(id, large) {
  const q = [...S.D.besoin[id] || [], ...large && S.D.large[id] || []].map(([q, n, fir, o]) => ({ q: quete(q), n, fir, o })).filter(b => b.q && S.an.statut[b.q.id] !== "faite" && !S.etat.objectifs[b.o] && (b.q.camp === "Any" || b.q.camp === S.etat.camp)).sort((a, b) => (S.an.statut[b.q.id] === "ouverte") - (S.an.statut[a.q.id] === "ouverte") || a.q.niveau - b.q.niveau);
  // Trois distances : maintenant (quête ouverte, station constructible), bientôt (dix niveaux devant toi), et le reste, qu'on ne stocke pas.
  const pl = S.etat.planque, st = S.D.planque.flatMap(s => s.niveaux.slice(pl[s.id]).flatMap(l => l.o.filter(o => o[0] === id).map(o => ({ s, n: o[1], niv: l.n, fir: o[2], pret: l.n === pl[s.id] + 1 && l.s.every(([x, n]) => (pl[x] || 0) >= n) })))), somme = l => l.reduce((s, b) => s + b.n, 0);
  for (const b of q) b.quand = S.an.statut[b.q.id] === "ouverte" ? 0 : b.q.en === "Collector" || b.q.niveau <= S.etat.niveau + 10 && (b.q.ll || 1) <= 2 ? 1 : 2; for (const b of st) b.quand = b.pret ? 0 : b.niv === pl[b.s.id] + 1 ? 1 : 2;
  const tous = [...q, ...st], a = k => somme(tous.filter(b => b.quand === k)); return { q, p: st.filter(b => b.pret), loin: st.filter(b => !b.pret), tous: tous.sort((a, b) => a.quand - b.quand), n: a(0), plusTard: a(1), tard: a(2) };
}
// Une seule règle pour se déplacer : cinq rubriques dans l'ordre d'une soirée, « Autre » pour ce qui aide à choisir, et ton profil à droite. Les pages rares s'ouvrent depuis la page qui en a besoin.
const RUBRIQUES = [["accueil", "Préparer"], ["missions", "Missions"], ["raid", "Raid"], ["butin", "Butin"], ["planque", "Planque"], ["autre", "Autre"]], VUES = { "quetes/cartes": Panorama.panorama, "quetes/faire": Fiche.ficheQuete, "accueil/liste": Liste.accueil, ...Accueil.vues, ...Pages.vues, ...Suite.vues, ...Depart.vues, ...Quetes.vues, ...Ramasser.vues, ...Tri.vues, ...Fabriquer.vues, ...Missions.vues, ...Tenues.vues, ...Tiers.vues, ...Trouver.vues, ...Serveurs.vues, "butin/cercle": Cercle.cercle };
const ici = () => S.page === "raid" ? S.lentille : S.page + "/" + S.sous[S.page];
const rubriqueDe = () => S.page === "quetes" ? ["cartes", "faire", "tard"].includes(S.sous.quetes) ? "accueil" : ["kappa", "mecano"].includes(S.sous.quetes) ? "autre" : "profil" : ici() === "accueil/vendeurs" ? "profil" : S.page;
const menu = () => S.page === "raid" ? Raid.menu() : Suite.menu[rubriqueDe()] || [];
const LIEU = new Set(["accueil/depart", "butin/coffre", "accueil/briefing", "accueil/liste", "butin/ramasser", "missions/cocher", "planque/fabriquer"]), PLEIN = new Set(["missions/cocher", "butin/ramasser", "butin/coffre", "quetes/cartes","quetes/faire", "accueil/briefing", "accueil/liste", "accueil/depart", "accueil/tenue", "autre/audio", "autre/casques", "autre/gilets", "autre/calibres", "autre/trouver", "autre/serveurs", "planque/fabriquer"]), plein = () => S.page === "raid" || PLEIN.has(S.page + "/" + S.sous[S.page]);
function pages() {
  const rail = S.page === "raid", a = !rail && Suite.annexe(ici()), l = menu(), m = $("#pages"); m.hidden = !a && !l.length; m.className = rail ? "rail" : "onglets";
  m.innerHTML = a ? `<button class="annexe-de" data-a="sous" data-v="${a.mere}">‹ ${e(a.nom)}</button>${a.titre ? `<b class="annexe">${e(a.titre)}</b>` : ""}` : l.map(([id, n]) => `<button data-a="sous" data-v="${id}" ${id === ici() ? 'aria-current="page"' : ""} data-t="${n}">${n}</button>`).join("");
}
// « page/sous » mène partout ; un nom seul reste dans la page où tu es.
export const sous = v => { const [p, s] = v.includes("/") ? v.split("/") : [S.page, v], r = ici() === "accueil/briefing" && ["liste", "tenue", "depart"].includes(s) && (S.raids?.find(x => x.id + x.c.id === S.grand) || S.raids?.[0]); if (r && r.c.id !== S.carte) versCarte(r.c.id); /* la suite prépare le raid que tu regardes */ return p !== "raid" ? aller(p, { sous: { ...S.sous, [p]: s } }) : S.page === "raid" ? Raid.actions.lentille(s) : aller("raid", { lentille: s }); };
export const ilya = t => { const m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 60 ? `il y a ${Math.max(1, m)} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${pl(Math.round(m / 1440), "jour")}`; }, FRAIS = 9e6, goonsVus = () => { const g = S.goons?.l[0]; return g && Date.now() - g.t < FRAIS ? g : null; }, /* ils changent de carte : au-delà de deux heures et demie, l'info ne vaut plus rien */ KNIGHT = () => S.jeu.cartes.flatMap(c => c.boss).find(b => b.nom === "Knight")?.portrait;
const goons = () => { const g = S.goons?.l[0]; $("#goons").innerHTML = g && carte(g.carte) ? `<button class="${goonsVus() ? "" : "vieux"}" data-a="voir-goons" data-v="${g.carte}" title="Goons vus sur ${e(carte(g.carte).nom)} ${ilya(g.t)}, d'après des joueurs en PvP">${pic(KNIGHT(), "tete")}<p><b>Goons sur ${e(Quetes.court(carte(g.carte)))}</b> <span>${ilya(g.t)}</span></p></button>` : ""; };
const AVEC_CARTE = new Set(["butin/ramasser", "accueil/depart"]);
export function haut() { // les rubriques, puis où tu es, chercher et toi
  const la = rubriqueDe();
  $("#haut").innerHTML = `<nav aria-label="Rubriques">${RUBRIQUES.map(([id, n]) => `<button data-a="page" data-v="${id}" data-t="${n}" ${la === id ? 'aria-current="page"' : ""}>${n}</button>`).join("")}</nav>${S.page === "raid" || AVEC_CARTE.has(ici()) ? `<button class="ou" data-a="choix-carte" title="Changer de carte"><b>${e(Quetes.court(carte()))}</b>${li("bas")}</button>` : ""}<div id="neuve"></div><div id="goons"></div><div class="cherche"><label>${li("cherche")}<input id="cherche" type="search" placeholder="Chercher" title="Un objet, une quête, une clé ou un lieu" autocomplete="off" aria-label="Chercher"></label></div><button class="moi" data-a="page" data-v="profil" ${la === "profil" ? 'aria-current="page"' : ""}>PMC <b>${S.etat.niveau}</b></button>`; goons(); Version.afficher();
}
export function aller(page, { tri, ...plus } = {}, trace = true) { Volet.actions["volet-fermer"](); const avant = S.page + S.sous[S.page]; if (!avant.startsWith(page) || avant !== page + S.sous[page]) S.plus = false; Object.assign(S, plus); if (tri) S.sous.butin = tri; S.page = page; rendre(avant !== page + S.sous[page]); const h = "#" + [page, ...(page === "raid" ? [S.carte, S.lentille] : [S.sous[page]])].join("/"); if (trace && location.hash !== h) history.pushState(null, "", h); }
function lireAdresse() { const [p, a, b] = location.hash.slice(1).split("/"); if (p === "raid") { if (a && carte(a)) S.carte = a; if (["guide", "route", "quetes", "butin", "cachettes", "boss", "cles", "sorties"].includes(b)) S.lentille = b; return p; } if (!S.sous[p]) return "accueil"; if (p + a === "planquecercle") { S.sous.butin = a; return "butin"; } if (a && VUES[p + "/" + a]) S.sous[p] = a; return p; }
addEventListener("popstate", () => { const c = S.carte, p = lireAdresse(); if (c !== S.carte) { S.departRaid = null; S.choisirDepart = S.pres = S.pourRoute = false; S.lieu = {}; S.route = null; S.sortie = null; } maj(); S.page = ""; aller(p, {}, false); });
export function rendre(neuf = false) {
  if (S.page === "raid") {
    if (S.session?.carte !== S.carte) S.session = { carte: S.carte, debut: Date.now(), niveaux: { ...S.etat.vendeurs }, faites: new Set(Object.keys(S.etat.faites).filter(id => S.etat.faites[id])) };
  }
  haut(); Volet.quitter(); fermer(); const p = $("#page"); if (neuf) { p.innerHTML = ""; p.scrollTop = 0; p.className = `p-${S.page} s-${S.page === "raid" ? "" : S.sous[S.page]}${plein() ? " plein" : ""}`; Raid.oublier(); }
  document.body.classList.toggle("lieu", S.page === "raid" || LIEU.has(ici())); document.body.dataset.vue = S.page === "raid" ? S.lentille : S.sous[S.page];
  if (!plein() && $("#fond").dataset.c !== S.carte) { $("#fond").dataset.c = S.carte; $("#fond").style.backgroundImage = `url(${fichier(S.carte)})`; } $("#fond").hidden = plein();
  const defile = [...p.querySelectorAll("[data-defile]")].map(n => [n.dataset.defile, n.scrollTop, n.scrollLeft]); pages(); /* avant la vue : la carte mesure la place qui reste sous les onglets */ (S.page === "raid" ? Raid.rendre : VUES[S.page + "/" + S.sous[S.page]])(p, neuf); pages(); if (!neuf) for (const [k, t, g] of defile) { const n = p.querySelector(`[data-defile="${k}"]`); if (n) { n.scrollTop = t; n.scrollLeft = g; } }
  plier(); Arrivee.afficher(); Version.afficher();
}
export const fermer = () => { // la feuille repart d'où elle vient, puis disparaît ; un clic dans le vide ne touche pas à la photo de la page
  const n = [...$("#dessus").querySelectorAll(":scope>:not(.part)")]; if (!n.length) return; Volet.quitter();
  const finir = () => { n.forEach(x => x.remove()); if (!$("#dessus").firstChild) Fiche.remettre(); }; // la photo du wiki passe devant tout : elle revient quand la feuille est partie
  if (!n.some(x => x.matches(".feuille")) || matchMedia("(prefers-reduced-motion:reduce)").matches) return finir();
  for (const x of n) { x.classList.add("part"); x.inert = true; } setTimeout(finir, 190);
};
// Un mot en bas de l'écran, avec de quoi revenir en arrière. Il s'en va tout seul.
let mot; export const dire = (h, annuler, temps = 8000) => { let n = $("#mot"); if (!n) { document.body.insertAdjacentHTML("beforeend", `<div id="mot" role="status"></div>`); n = $("#mot"); n.addEventListener("click", ev => { if (ev.target.closest("button")) { n.classList.remove("la"); n.annuler?.(); } }); } n.annuler = annuler; n.innerHTML = h + (annuler ? `<button>Annuler</button>` : ""); n.classList.add("la"); clearTimeout(mot); mot = setTimeout(() => n.classList.remove("la"), temps); };
export const ouvrir = (h, c = "") => { Volet.quitter(); $("#dessus").innerHTML = `<div class="voile" data-a="fermer"></div><section class="feuille ${c}" role="dialog" aria-modal="true">${h}</section>`; $("#dessus button, #dessus input")?.focus({ preventScroll: true }); };
const fermeture = () => `<button class="l-fermer" data-a="fermer" aria-label="Fermer">${ic("croix")}</button>`;
export const choixCarte = () => { const fermees = S.jeu.cartes.filter(c => S.etat.cartes && !S.etat.cartes.includes(c.id)); ouvrir(`<header><h2>Quelle carte ?</h2>${fermeture()}</header><ul class="lieux-choix">${S.rang.map((r, i) => `<li><button data-a="carte" data-v="${r.carte.id}" ${r.carte.id === S.carte ? 'aria-current="true"' : ""} style="background-image:url(${fichier(r.carte.id, 1)})"><b>${e(r.carte.nom)}</b>${goonsVus()?.carte === r.carte.id ? `<i>${pic(KNIGHT(), "tete")}Goons ${ilya(S.goons.l[0].t)}</i>` : ""}<span>${i === 0 ? "Conseil · " : ""}${r.conseil?.vendeur ? e(vendeur(r.conseil.vendeur.id)) + " niv. " + r.conseil.vendeur.n + " · " : ""}${r.quetes ? pl(r.quetes, "quête") : "aucune quête"}</span></button></li>`).join("")}</ul>${fermees.length ? `<h3 class="l-titre">Pas encore débloquées</h3><ul class="lieux-fermes">${fermees.map(c => `<li><img src="${fichier(c.id, 1)}" alt=""><p><b>${e(c.nom)}</b><span>${OUVRE[c.id] || ""}</span></p></li>`).join("")}</ul>` : ""}`, "large"); };
export const OUVRE = { reserve: "Sors vivant de Shoreline, puis 5 plaques de joueurs à Prapor", lighthouse: "8 000 $ à Mechanic", "the-lab": "Une carte d'accès au laboratoire", "the-labyrinth": "Par le transit de Shoreline" };

// ---------- La recherche : un seul champ pour tout ----------
function resultats(t) {
  const m = norme(t).trim(); if (m.length < 2) return ""; const ok = s => { const n = norme(s); return n.startsWith(m) ? 3 : n.includes(" " + m) ? 2 : n.includes(m) ? 1 : 0; }, r = [];
  for (const [id, o] of Object.entries(S.C.objets)) { const cle = o[9] === "cles"; if (o[11] & 1 || o[9] === "autre" && !o[6]) continue; const k = Math.max(ok(o[3]) * 1.1, ok(o[2]), ok(o[0]), ok(o[1])); if (k) r.push([k + (o[6] ? .5 : 0) - (o[9] === "pieces" ? .6 : 0) - o[2].length / 400, cle && S.jeu.objets[id]?.cle ? "cle" : "objet", id, 0, objet(id).n, cle ? "Clé" : o[6] ? nb(o[6]) : ""]); }
  for (const q of S.jeu.quetes) { const k = ok(q.nom); if (k) r.push([k + (S.an.statut[q.id] === "ouverte" ? .8 : 0), "quete", q.id, tete(q.vendeur), q.nom, S.an.statut[q.id] === "faite" ? "Finie" : "Quête"]); }
  for (const c of S.jeu.cartes) { if (ok(c.nom)) r.push([4, "carte", c.id, `<img src="${fichier(c.id, 1)}" alt="">`, c.nom, "Carte"]); for (const l of S.D.loot[c.id] || []) if (l.nom && ok(l.nom)) r.push([ok(l.nom) + .6, "lieu", c.id + "|" + l.nom, `<img src="${fichier(c.id, 1)}" alt="">`, l.nom, c.nom]); }
  return r.sort((a, b) => b[0] - a[0]).slice(0, 7).map((x, i) => `<li><button data-a="trouve" data-t="${x[1]}" data-v="${e(x[2])}" class="${i ? "" : "premier"}">${x[3] || obj(x[2])}<b>${e(x[4])}</b><span>${e(x[1] === "objet" ? Butin.decision(x[2])[1] + (x[5] ? `, ${x[5]} ₽` : "") : x[5])}</span></button></li>`).join("") || `<li class="rien">Rien ne porte ce nom.</li>`;
}
function trouve(t, v) {
  if (t === "objet" && S.page === "raid") return Briefing.butin(v); if (t === "objet" || t === "cle") return ACTIONS["voir-objet"](v); if (t === "quete") return Quetes.actions["voir-quete"](v);
  const [c, l] = v.split("|"); versCarte(c); S.lieu = l ? { butin: l, dedans: true } : {}; aller("raid", { lentille: l ? "butin" : "guide" }); Raid.recadrer(); }
document.addEventListener("error",ev=>{
  if(ev.target.matches?.("img.obj")) ev.target.classList.add("image-indisponible");
},true);
document.addEventListener("input", ev => { if (ev.target.id !== "cherche") return; const h = resultats(ev.target.value); $("#dessus").innerHTML = h ? `<ul class="trouvailles">${h}</ul>` : ""; });

// ---------- Les gestes ----------
function rubrique(v) {
  if (v === "butin") return aller("butin", { tri: S.enRaid ? "ramasser" : "coffre" }); // en raid tu ramasses, à la planque tu tries
  if (v === "raid" && S.page === "raid") return Raid.actions.lentille("guide");
  if (v === "raid") { S.lentille = "guide"; S.pres = S.plus = false; }
  const main = { accueil: "briefing", planque: "fabriquer", profil: "toi" }[v]; aller(v, main ? { sous: { ...S.sous, [v]: main } } : {});
}
// Le détail s'ouvre par-dessus la phrase ; ce qui est caché ne se touche pas.
function plier(n = $("#page .l-lieu")) { if (!n) return; n.classList.toggle("plus", !!S.plus); n.querySelector(".l-detail").inert = !S.plus; n.querySelector(".l-texte").inert = !!S.plus; }
const detail = () => { S.plus = !S.plus; plier(); if (!S.plus && S.page === "raid" && S.lentille === "guide" && S.pres) Raid.actions.recentrer(); $(S.plus ? "#page .l-retour" : "#page .l-phrase [data-a=detail]")?.focus({ preventScroll: true }); dispatchEvent(new Event("toggle")); };
export const replier = () => { if (S.plus) detail(); };
const ACTIONS = {
  detail, page: v => rubrique(v), sous, fermer, "choix-carte": choixCarte, recommencer: () => ouvrir(`<header><h2>Repartir de zéro ?</h2>${fermeture()}</header><p class="l-dit">Ton niveau, tes quêtes, ton coffre et ta planque sont effacés. À faire pour une nouvelle saison.</p><footer><button class="l-btn" data-a="recommencer-oui">Repartir de zéro</button><button class="l-lien" data-a="fermer">Garder ma progression</button></footer>`),
  "recommencer-oui": () => { const avant = S.etat; S.etat = { ...nouveau(), capturesSeules: avant.capturesSeules, langue: avant.langue, edition: avant.edition || "Unheard" }; fermer(); maj(); rendre(true); dire("Tu repars de zéro", () => { S.etat = avant; maj(); rendre(true); }); },
  carte: v => { versCarte(v); rendre(); Raid.recadrer(); }, trouve: (v, b) => trouve(b.dataset.t, v), ...Raid.actions, ...Filtres.actions, ...Route.actions, ...Accueil.actions, ...Pages.actions, ...Suite.actions, ...Depart.actions, ...Tenues.actions, ...Tiers.actions, ...Trouver.actions, ...Serveurs.actions, ...Quetes.actions, ...Butin.actions, ...Ramasser.actions, ...Fabriquer.actions, ...Coffre.actions, ...Tri.actions, ...Cercle.actions, ...Avoir.actions, ...Debloquer.actions, ...Caches.actions, ...Volet.actions, ...Valider.actions, ...Briefing.actions, ...gestesTable, ...Panorama.actions, ...Liste.actions, ...Fiche.actions, ...Missions.actions, ...Arrivee.actions, ...Version.actions,
  "express-objet": v => S.page==="raid" ? Briefing.butin(v) : ACTIONS["voir-objet"](v),
  "aide-raid": () => { const a = S.trace.arrets[S.arret]; if (a?.taches.length) Panorama.aide(carte(), a, a.taches[0]); },
};
document.addEventListener("click", ev => { const b = ev.target.closest("[data-a]"); if (!b) { if (!ev.target.closest("#dessus,.cherche")) fermer(); return; } ACTIONS[b.dataset.a]?.(b.dataset.v, b, ev); });
document.addEventListener("keydown", ev => {
  if (S.etat?.arrivee && ev.key !== "Escape") return; // au premier lancement, les raccourcis attendent
  if (ev.key === "Escape") { if (!$("#dessus").innerHTML && S.page === "raid") $("#page .fermer-fiche")?.click(); if (!$("#dessus").innerHTML && S.plus) detail(); fermer(); ev.target.blur?.(); } if (ev.target.matches("input:not([type=checkbox],[type=radio])")) { if (ev.key === "Enter" && ev.target.id === "cherche") { ev.preventDefault(); $("#dessus .trouvailles button")?.click(); } if (ev.key === "ArrowDown") $("#dessus .trouvailles button")?.focus(); return; } if (ev.ctrlKey || ev.altKey || ev.metaKey) return; if (ev.key.toLowerCase()==="b" && S.page==="raid" && !$("#dessus").innerHTML) return Raid.actions.lentille("butin"); if (ev.key === "/") { ev.preventDefault(); $("#cherche").focus(); return; }
  if ($("#dessus .feuille:not(.part)")) return; const n = +ev.key, l = menu(), k = ev.key.toLowerCase(), i = l.findIndex(x => x[0] === ici());
  if (n >= 1 && n <= RUBRIQUES.length + 1) rubrique([...RUBRIQUES.map(x => x[0]), "profil"][n - 1]); else if (l.length && (k === "arrowright" || k === "arrowleft")) { ev.preventDefault(); sous(l[(Math.max(0, i) + (k === "arrowright" ? 1 : l.length - 1)) % l.length][0]); } else if (k === "m") choixCarte();
});
let attend; addEventListener("resize", () => { clearTimeout(attend); attend = setTimeout(() => S.pret2 && rendre(true), 120); }); // la fenêtre s'agrandit pendant le chargement : rien à redessiner encore

const ENGLISH = !/^fr/i.test(navigator.language); // avant de connaître ton choix : la langue de Windows
[S.jeu, S.D, S.X, S.M, S.C, S.A, S.relief, S.points, S.caches, S.T, S.K, S.G, S.R, S.L, S.chances, S.E, S.documents] = await Promise.all([json("/api/jeu").catch(err => { document.body.classList.add("pret"); $("#page").textContent = ENGLISH ? "The game data isn't loading. Check your connection, then restart the app." : "Les données du jeu n'arrivent pas. Vérifie ta connexion, puis relance l'app."; throw err; }), json("donnees.json"), json("suite.json"), json("meta.json"), json("catalogue.json"), json("acces.json"), json("cartes/relief.json"), json("points/objets.json"), json("points/cachettes.json"), json("tenues.json"), json("caisses.json"), json("grilles.json"), json("tiers.json"), json("lieux.json"), json("chances.json"), json("equip.json"), json("points/documents.json"), Plan.charger(), chargerPictos()]); for (const c of S.jeu.cartes) c.butin = S.D.loot[c.id]; regler(S.D.calage, S.relief); S.D.objets = { ...S.M.objets, ...S.X.objets, ...S.D.objets };
// Ce qui manque à une progression ancienne se complète avec du vide, jamais avec celle d'un autre.
const neuf = () => C.etatNeuf(S.D.planque.map(s => s.id)), nouveau = () => ({ ...neuf(), histoire: Missions.sansHistoire(), edition: "Standard", capturesSeules: false, langue: ENGLISH ? "en" : "fr", arrivee: {} });
// Les stations portent le nom qu'elles ont dans ton jeu.
const STATIONS = { "Chauffage": "Heating", "Générateur": "Generator", "Ventilation": "Vents", "Sécurité": "Security", "Sanitaires": "Lavatory", "Récupérateur d'eau": "Water Collector", "Unité de soins": "Medstation", "Cuisine": "Nutrition Unit", "Coin repos": "Rest Space", "Établi": "Workbench", "Centre de renseignement": "Intelligence Center", "Stand de tir": "Shooting Range", "Bibliothèque": "Library", "Boite des scavs": "Scav Case", "Éclairage": "Illumination", "Unité de filtration d'air": "Air Filtering Unit", "Énergie solaire": "Solar Power", "Alambic": "Booze Generator", "Ferme à Bitcoin": "Bitcoin Farm" }; for (const s of S.D.planque) s.n = STATIONS[s.n] || s.n;
for (const q of S.jeu.quetes) if (q.recomp) S.X.recomp[q.id] = q.recomp; // saison et Arena, relevées sur le wiki
const mien = await json("/api/etat").catch(err => { document.body.classList.add("pret"); $("#page").textContent = ENGLISH ? "Can't read your progress. Restart the companion to try again." : "Progression illisible. Relance le compagnon pour réessayer."; throw err; });
S.etat = mien ? { ...neuf(), ...mien } : nouveau(); S.lieu = {}; for (const x of S.etat.coffre?.cases || []) if (typeof x.t === "number") { x.lu = x.t; delete x.t; } // « t » est l'échange prévu dans le tri : l'heure de lecture s'y était glissée
completerCatalogue(S.jeu,S.etat);
// Ce que les quêtes demandent, lu dans les quêtes du jour. « N'importe lequel parmi quatre objets ou plus » est mis à part : seul le tri du coffre s'en sert.
S.D.besoin = {}; S.D.large = {};
for (const q of S.jeu.quetes) for (const o of q.objectifs) if (["giveItem", "plantItem"].includes(o.type)) { const l = o.accepte || o.objets || []; for (const id of l) ((l.length > 3 ? S.D.large : S.D.besoin)[id] ||= []).push([q.id, o.n, o.fir ? 1 : 0, o.id]); }
for (const q of S.jeu.quetes) for (const o of q.objectifs) for (const id of o.pieces || []) (S.D.besoin[id] ||= []).push([q.id, 1, 0, o.id + id]); S.etat.butRaid = "grouper"; // l'objectif se choisit en cochant tes quêtes
await Promise.all(S.jeu.cartes.map(c=>Releves.charger(c.id)));
S.page = lireAdresse(); S.an = C.analyser(S.jeu, S.etat); Coffre.reparer(); maj(); S.pret2 = true; await parler(S.etat.langue || "fr", S).catch(err => console.warn("Langue :", err.message)); Coffre.ecouter(); Valider.suivre(); rendre(true); Version.suivre(); document.body.classList.add("pret");
const voirGoons = async () => { try { S.goons = await json("/api/goons"); goons(); } catch (err) { console.warn("Goons :", err.message); } }; voirGoons(); setInterval(voirGoons, 600e3);
