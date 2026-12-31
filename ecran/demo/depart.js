// Avant de partir : ce que tu emportes, ta tenue prise d'abord dans ton coffre, ta sortie. Un seul écran, un seul bouton.
import { e, pl, ic, li } from "../outils.js"; import * as C from "../cerveau.js";
import { S, obj, objet, vendeur, carte, maj, versCarte, focus, rendre, aller, ouvrir, fermer } from "./demo.js";
import * as Raid from "./raid.js"; import { balle, cartesDe, cases, classeDe, CLE_LECTURE, echelle, monArme, reste, roubles, tenue } from "./pages.js";
import { etatArme } from "./tenues.js"; import { obtenir } from "./table.js"; import { coffre } from "./coffre.js"; import { mil } from "./ramasser.js"; import { resume, trajet } from "./route.js";

const GPS = "6b0c1d4a64f2b83e5e03d3f8", FUSEE = "6217726288ed9f0845317459", EUROS = "569668774bdc2da2298b4568", arrondi = n => n < 1e3 ? roubles(n) : mil(n);
// Ce que demande la sortie choisie, à mettre dans le sac avec le reste.
const pourSortir = s => { const [id, n = 1] = !s ? [] : /GPS/.test(s.courte) ? [GPS] : /[Ff]usée/.test(s.courte) ? [FUSEE] : /€|euros/.test(s.courte) ? [EUROS, +(s.courte.match(/\d+/)?.[0] || 150)] : []; return id ? [{ id, n, pour: [], sortie: true }] : []; };
export const secours = (c = carte(), s = S.tour.sortie) => { const dernier = S.tour.arrets.at(-1) || C.milieu(c.apparitions); return s ? C.sortiesPossibles(c, S.etat).filter(x => x.id !== s.id && !(x.untar && s.untar)).map(x => ({ x, c: C.dist(x, dernier) + (x.untar ? 0 : /Seul|Après|À vérifier/.test(x.courte) ? 60 : x.etat === "tard" ? 220 : 130) + (/GPS/.test(x.courte) && !S.etat.sac[GPS] ? 600 : 0) })).sort((a, b) => a.c - b.c)[0]?.x : null; };

// ---------- Ta tenue ----------
const SORTES = { arme: "Ton arme", casque: "Ton casque", audio: "Ton casque audio", gilet: "Ton gilet", porte: "Ton porte-chargeurs", sac: "Ton sac" }, PORTEES = ["arme", "casque", "audio", "gilet", "porte", "sac", "balle"];
const pen = id => S.D.balles.find(b => b.id === id)?.pen || 0, perce = id => { const n = Math.min(6, Math.floor(pen(id) / 10)); return n >= 2 ? `Perce la classe ${n}` : "Perce mal les armures"; };
const quoi = (k, c, x) => ({ arme: () => `${objet(k.balle.id).c}, ${perce(k.balle.id).toLowerCase()}`, balle: () => (x.m.t === "coffre" ? pl(x.n, "pile") : `${x.n} balles`) + (k.chargeur ? `, et ${pl(k.chargeur.n, "chargeur")}` : ""), audio: () => "Audio", sac: () => `Sac, ${pl(cases(x.id) || 0, "case")}`, porte: () => `Porte-chargeurs, ${pl(cases(x.id) || 0, "case")}` }[c] || (() => `${c === "gilet" ? "Gilet" : "Casque"}${classeDe(x.id) ? `, classe ${classeDe(x.id)}` : ""}`))();
const aPayer = x => x.m.t === "achat" ? x.m.p * x.n : 0, comment = x => x.m.t === "coffre" ? "" : x.hasard ? "Si tu en trouves un" : x.m.t === "troc" ? `À échanger, ${vendeur(x.m.v)}` : `À acheter, ${arrondi(aPayer(x))}`;
const piece = (k, c) => { const x = k[c]; if (!x) return c === "porte" ? "" : `<li class="piece-${c} sans"><p><b>Sans ${SORTES[c].replace(/^Ton /, "")}</b><small>Aucun dans ton coffre ni chez tes vendeurs</small></p></li>`; const m = [comment(x), c === "arme" && etatArme(x.id)].filter(Boolean).join(", ").replace(/, (D'|E)/, m => m.toLowerCase()), manque = x.m.t !== "coffre"; return `<li class="piece-${c} ${manque ? "manque" : ""}"><button data-a="piece" data-v="${c}" aria-label="${e(`${SORTES[c] || "Tes balles"}, ${objet(x.id).n}. Voir les autres choix`)}"><span>${obj(x.id)}</span><p><b>${e(objet(x.id).c)}</b><small>${e(quoi(k, c, x))}</small>${m ? `<em>${e(m)}</em>` : ""}</p></button></li>`; };

// ---------- L'écran ----------
const insecable = t => e(t).replace(/\S+-\S+/g, m => `<span class="un-mot">${m}</span>`); // « RK-PT-25 » ne se coupe pas au milieu
function aPrendre(x) {
  const euros = x.id === EUROS && (S.etat.argent?.eur || 0) >= x.n, o = euros ? { id: x.id, etat: "ok" } : obtenir(x), pour = x.sortie ? "Pour ta sortie" : `Pour ${x.pour.map(q => q.nom).join(" et ") || `ouvrir ${S.plan.arrets.find(a => a.cles?.some(l => [l].flat().includes(x.id)))?.nom || "la porte"}`}`;
  return { ...x, ...o, dit: o.etat === "achat" ? `${o.verbe}, ${o.dit}` : pour };
}
function phrase(l, k, achats) {
  const m = l.filter(x => x.etat === "manque"), p = l.filter(x => x.etat === "achat"), total = k.total + p.reduce((s, x) => s + (x.p || 0), 0), n = achats.length + p.length, nom = x => `${x.n > 1 && x.n < 30 ? x.n + "\u00a0" : ""}${objet(x.id).c}`;
  if (m.length) return [m.length > 1 ? `Il te manque ${m.length} objets` : `Il te manque ${nom(m[0])}`, m.length > 1 ? m.map(nom).join(", ") : "Pars sans, ou décoche la quête qui le demande."];
  if (!n) return ["Tu as tout", "Ta tenue et tes objets sont dans ton coffre."];
  const [un] = [...p, ...achats], libre = coffre().ex || !coffre().t;
  const echange = achats.some(x => x.m.t === "troc") || p.some(x => !x.p);
  return [total && !echange ? `Achète ${n > 1 ? `${n} objets` : nom(un)}, ${arrondi(total)}` : n > 1 ? `Il te manque ${n} choses${total ? `, ${arrondi(total)}` : ""}` : `${un.verbe || "Échange"} ${nom(un)}`, libre ? "Mets ton coffre à jour : je prendrai d'abord dedans." : "Le reste est dans ton coffre."];
}
// Les grilles du jeu : ce que tu ranges dans tes poches, ta boîte, ton gilet et ton sac.
const TAS = 30; // au-delà, ce sont des balles ou de l'argent : une pile tient dans une case
function grille(titre, poches, l) {
  const n = poches.reduce((s, p) => s + p[2] * p[3], 0); if (!n) return ""; const cols = Math.max(...poches.map(p => p[0] + p[2])), objets = l.flatMap(x => Array.from({ length: x.n >= TAS ? 1 : Math.min(x.n, 12) }, () => x)), pose = C.poserPoches(poches, objets.map(x => objet(x.id))), hors = objets.filter((x, i) => !pose[i]).length;
  return `<section class="un-sac"><h2>${e(titre)}<span>${pl(n, "case")}</span></h2><div class="cases-sac" style="--c:${cols}">${poches.map(([x, y, l, h]) => Array.from({ length: l * h }, (_, i) => `<i style="grid-area:${y + Math.floor(i / l) + 1}/${x + i % l + 1}"></i>`).join("") + `<b style="grid-area:${y + 1}/${x + 1}/span ${h}/span ${l}"></b>`).join("")}${objets.map((x, i) => pose[i] ? `<u class="${x.etat || "ok"}" style="grid-area:${pose[i].y + 1}/${pose[i].x + 1}/span ${pose[i].h}/span ${pose[i].l}">${obj(x.id)}</u>` : "").join("")}</div>${l.length ? `<ul>${l.map(x => `<li><button class="${x.etat || "ok"}" data-a="${x.etat && x.etat !== "ok" ? "avoir" : "voir-objet"}" data-v="${x.etat && x.etat !== "ok" ? `${x.id}|${x.n}` : x.id}">${e(x.note)}</button></li>`).join("")}</ul>` : ""}${hors ? `<p>${pl(hors, "objet")} en trop${/^(Poches|Boîte)/.test(titre) ? "" : ", prends un plus grand sac"}.</p>` : ""}</section>`;
}
const larges = n => [5, 6, 4, 7].find(k => n % k === 0 && n / k <= 6) || 6;
const poches = id => { const n = cases(id) || 0, k = larges(n); return S.G.g[id] || (n ? [[0, 0, k, Math.floor(n / k)], ...(n % k ? [[0, Math.floor(n / k), n % k, 1]] : [])].filter(p => p[3]) : []); }; // sans relevé, un rectangle du bon nombre de cases
// Tes poches et ta boîte dépendent de ton édition du jeu. Sans réponse, celles d'Unheard, relevées dans grilles.json.
const mesPoches = () => (S.etat.edition || "Unheard") === "Unheard" ? S.G.poches : [0, 1, 2, 3].map(x => [x, 0, 1, 1]), maBoite = () => ({ "Standard": [[0, 0, 2, 2]], "Left Behind": [[0, 0, 2, 2]], "Prepare for Escape": [[0, 0, 3, 2]] })[S.etat.edition] || S.G.boite;
function ecran(p) {
  const c = carte(), k = tenue(), R = S.pourRoute && trajet(), s = R ? R.sortie : S.tour.sortie; if (k.trouve && k.casque) k.casque.hasard = true;
  const l = [...R ? [] : S.plan.materiel, ...pourSortir(s)].map(aPrendre).sort((a, b) => (a.etat === "ok") - (b.etat === "ok")), achats = PORTEES.concat("chargeur").map(c => k[c]).filter(x => x && x.m.t !== "coffre" && !x.hasard), [titre, sous] = phrase(l, k, achats), verif = k.dit.match(/Vérifie .+/)?.[0], quetes = S.plan.quetes.length;
  const nomme = x => `${x.id === EUROS ? `${x.n} €` : (x.quoi === "cle" ? "Clé " : x.n > 1 ? `${x.n} ` : "") + objet(x.id).c}, ${x.sortie && x.etat === "ok" ? "pour payer ta sortie" : x.dit.replace(/^./, m => m.toLowerCase())}`, note = x => ({ ...x, note: nomme(x) });
  const pour = l.filter(x => x.sortie).map(note), boite = l.filter(x => x.quoi === "cle").map(note), dedans = l.filter(x => !x.sortie && x.quoi !== "cle").map(note), piles = k.balle && (k.balle.m.t === "coffre" ? k.balle.n : Math.ceil(k.balle.n / 60));
  const veste = k.porte || (k.gilet && cases(k.gilet.id) ? k.gilet : null), mag = k.chargeur?.id || S.G.chargeurs[k.arme?.id]?.[0], nb = k.chargeur?.n || 3, charges = !k.balle ? [] : mag ? [{ id: mag, n: nb, note: `${k.chargeur ? "" : "Prévois "}${pl(nb, "chargeur plein", "chargeurs pleins")} de ${objet(k.balle.id).c}, en plus de celui de l'arme` }] : [{ id: k.balle.id, n: Math.min(piles, 4), note: `${pl(Math.min(piles, 4), "pile")} de ${objet(k.balle.id).c}` }], reserve = mag && k.balle?.m.t === "coffre" && piles > 1 ? [{ id: k.balle.id, n: 1, note: `1 pile de ${objet(k.balle.id).c}, à l'abri si tu meurs` }] : [], pret = titre === "Tu as tout";
  p.innerHTML = `<section class="d-gauche" data-defile="depart"><h1>${insecable(pret ? "Range ça, puis pars" : titre)}</h1><p class="sous">${e(pret ? `${dedans.length ? "" : "Le sac part vide. "}Le reste est déjà dans ton coffre.` : sous)}</p>
    <div class="mes-sacs">${veste ? grille(objet(veste.id).c, poches(veste.id), charges) : ""}${grille("Poches", mesPoches(), pour)}${grille("Boîte sécurisée", maBoite(), [...boite, ...reserve])}${k.sac ? grille(objet(k.sac.id).c, poches(k.sac.id), dedans) : ""}</div>
    ${verif ? `<p class="verif">${e(verif.replace(" ses ", " les "))}.</p>` : ""}</section>
  <section class="plateau" aria-label="Ta tenue"><ul>${PORTEES.filter(c => c !== "balle").map(c => piece(k, c)).join("")}</ul><button class="doux" data-a="sous" data-v="accueil/tenue">Changer de tenue</button></section>
  <footer class="barre-depart"><p><b>${e(c.nom)}</b><small>${R ? `${e(resume(R.b).titre)}, ${pl(R.arrets.length, "endroit")}` : quetes ? `${pl(quetes, "quête")}, ${pl(S.plan.arrets.length, "endroit")}` : "Sans quête cochée"}</small></p><button class="ta-sortie-d" data-a="sortie-guide-depart" data-v="${s?.id || ""}" ${s ? "" : "disabled"}><b>${s ? e(Raid.court(s.nom)) : "Sortie à vérifier en jeu"}</b><small>${s ? e(pour.length ? `Garde ${pour[0].id === EUROS ? `${pour[0].n} €` : objet(pour[0].id).c} pour sortir` : s.courte || (s.untar ? "Tenue par l'UNTAR" : "Toujours ouverte")) : ""}</small></button><button class="grand" data-a="depart-guide">En raid</button></footer>`;
}

// ---------- Une pièce : les autres choix de ton coffre, et celle de tes vendeurs ----------
function choisir(c) {
  if (c === "balle") c = "arme"; const k = tenue(), x = k[c]; if (!x) return;
  const arme = c === "arme" && S.D.armes.find(a => a.id === x.id || a.base === x.id), dit = id => c === "arme" || c === "audio" ? "" : ["sac", "porte"].includes(c) ? pl(cases(id) || 0, "case") : classeDe(id) ? `Classe ${classeDe(id)}` : "";
  const miens = [...new Set((coffre().ex ? [] : Object.keys(coffre().l)).filter(id => reste(id) > 0 && (c === "arme" ? monArme(0, id) : S.M.porter[id]?.[0] === c)))].sort((a, b) => c === "arme" ? objet(b).p - objet(a).p : (classeDe(b) || cases(b) || 0) - (classeDe(a) || cases(a) || 0) || objet(b).p - objet(a).p);
  const ligne = (id, d, la) => `<li><button class="ligne-c" data-a="prendre-piece" data-v="${c}|${id}" aria-pressed="${la}">${obj(id)}<span><b>${e(objet(id).c)}</b><small>${e([dit(id), d].filter(Boolean).join(", ").replace(/^./, l => l.toUpperCase()))}</small></span>${la ? li("ok") : ""}</button></li>`;
  ouvrir(`<header><h2>${SORTES[c]}</h2><button data-a="fermer" aria-label="Fermer">${ic("croix")}</button></header><div><ul>${S.etat.pieces?.[c] ? `<li><button class="ligne-c" data-a="prendre-piece" data-v="${c}|">${ic("fait")}<span><b>${S.etat.maTenue ? "Celle de ta tenue" : "Le choix conseillé"}</b><small>${S.etat.maTenue ? "Je reprends la pièce prévue" : "Je reprends la meilleure pièce de ton coffre"}</small></span></button></li>` : ""}${x.m.t === "coffre" ? "" : ligne(x.id, comment(x), true)}${miens.slice(0, 8).map(id => ligne(id, "dans ton coffre", id === x.id)).join("")}</ul>
    ${arme ? `<h3>Ce que tes balles percent</h3>${echelle(balle(arme.cal).filter(b => b.d1 || reste(b.id) > 0).slice(0, 5), k.balle.id)}${CLE_LECTURE}` : c === "gilet" ? `<p class="lis">Vérifie les plaques et leur état : la classe du gilet ne suffit pas.</p>` : ""}</div>
    <footer>${arme ? `<button class="doux" data-a="modifier-arme" data-v="${x.id}">Modifier l'arme</button><button class="doux" data-a="annexe" data-v="balles">Toutes les balles</button>` : `<button class="doux" data-a="voir-objet" data-v="${x.id}">Sa fiche</button>`}</footer>`, "avant-raid une-piece");
}
const jouables = c => { const { arrets, enRoute } = C.arretsDe(S.jeu, S.etat, c, S.an); return new Set([...arrets.flatMap(a => a.quetes), ...enRoute.map(x => x.q), ...C.enChemin(S.jeu, S.etat, c, S.an, S.points).map(x => x.q)]); };
export const vues = { "accueil/depart": ecran };
export const actions = {
  piece: choisir,
  "prendre-piece": v => { const [c, id] = v.split("|"), p = S.etat.pieces ||= {}; if (id) { p[c] = id; } else delete p[c]; maj(); fermer(); rendre(); },
  "sortie-guide-depart": v => { S.lieu.sorties = v; aller("raid", { lentille: "sorties" }); Raid.recadrer(); },
  groupe: v => { S.etat.groupe = !!v; S.sortie = null; S.route = null; maj(); rendre(); },
  focus: v => { S.etat.focus = v || null; S.lieu.quetes = ""; S.route = null; maj(); const q = focus(); if (q && !jouables(carte()).has(q)) { const c = cartesDe(q).find(c => !S.etat.cartes || S.etat.cartes.includes(c.id)); if (c) versCarte(c.id); } if (S.page === "raid") { rendre(); Raid.recadrer(); } else if (q) aller("raid", { lentille: "quetes" }); else rendre(); },
};
