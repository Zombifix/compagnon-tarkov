// Ce que disent les panneaux de gauche, la barre du bas et les grands choix. Aucune action ici, seulement du texte et des boutons.
import { e, ic, img, pl, u } from "./outils.js";
import * as C from "./cerveau.js"; import * as Plan from "./plan.js";
export const CAUSES = [["joueur", "Un joueur"], ["scav", "Un Scav"], ["boss", "Un boss"], ["sniper", "Un sniper"], ["mine", "Une mine"], ["blessure", "Mes blessures"], ["temps", "Le temps"]];
export const norme = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export const cartesDe = q => [...new Set(q.objectifs.flatMap(o => [...o.lieux.map(l => l.carte), ...(o.cartes.length <= 3 ? o.cartes : [])]))];
export const prix = n => n ? n.toLocaleString("fr-FR").replace(/\s/g, " ") + " ₽" : "";
export const court = n => n.replace(/ \((?!ZB).*?\)/, "").replace("Bunker des contrebandiers (ZB-1012)", "Bunker ZB-1012");
export const pct = n => Math.round(n * 100) + " %";
const carteDe = (S, id) => S.jeu.cartes.find(c => c.id === id);
const b = (a, t, o = {}) => `<button data-a="${a}" ${o.v != null ? `data-v="${e(o.v)}"` : ""} class="${o.c || ""}" ${o.p != null ? `aria-pressed="${!!o.p}"` : ""}>${o.i ? ic(o.i) : ""}<span>${t}</span></button>`;
export const mini = id => `/cartes/mini/${id}.jpg`;

// ---------- La barre du bas : une image, une phrase, un bouton ----------
export const barre = ({ vue = "", va = "", titre = "", sous = "", corps = "", petits = [], grand = "" }) => `${vue}<div class="dire">${va ? `<p class="va">${va}</p>` : ""}${titre ? `<h1 class="${titre.length > 34 ? "long" : ""}">${e(titre)}</h1>` : ""}${sous ? `<p class="sous">${sous}</p>` : ""}${corps}</div><div class="boutons">${petits.length ? `<div class="petits">${petits.join("")}</div>` : ""}${grand}</div>`;
export const gros = (S, p, carte = S.carte) => `<button class="vue" data-a="loupe" aria-label="Voir en grand">${Plan.grosPlan(carte.id, p, 330 * u(), 212 * u())}</button>`;
const retour = () => b("retour", "Retour", { i: "precedent" });

export function barreVue(S) {
  const t = S.tour, n = t.arrets.length, r = S.jeu.quetes.filter(q => aRendre(S, q)), rang = S.prog().findIndex(x => x.carte === S.carte), q = new Set([...t.quetes, ...t.enRoute.map(x => x.q)]).size;
  const vue = `<button class="vue choix-carte" data-a="ou"><img src="${mini(S.carte.id)}" alt=""><span>Changer de carte</span></button>`;
  const rendre = r.length ? ` <button class="lien" data-a="a-rendre">${pl(r.length, "quête")} à rendre</button>` : "";
  if (!n && !t.enRoute.length) return barre({ vue, titre: S.carte.nom, sous: `Rien à y faire pour l'instant.${rendre}`, petits: [b("sorties", "Sorties", { i: "sortie" })], grand: b("ou", "Où aller ?", { c: "grand" }) });
  return barre({ vue, va: rang === 0 ? "Ton meilleur raid maintenant" : rang > 0 ? `Raid ${rang + 1} de ta soirée` : "", titre: S.carte.nom, sous: `${n ? q ? `${pl(n, "arrêt")} pour ${pl(q, "quête")}, puis la sortie.` : `${pl(n, "porte")} à ouvrir, puis la sortie.` : `${pl(q, "quête")} sans lieu précis.`}${rendre}`, petits: [b("sorties", "Sorties", { i: "sortie" })], grand: b("prepa", "C'est parti", { c: "grand" }) });
}
export const barrePrepa = S => barre({ titre: "Avant de partir", sous: "La route change avec tes choix.", petits: [retour()], grand: b("partir", "Je suis en raid", { c: "grand" }) });
export const barreDepart = () => barre({ titre: "Clique où tu es apparu", sous: "Ta route partira de là.", petits: [b("annuler-raid", "Annuler le raid")], grand: b("sans-depart", "Je ne sais pas", { c: "grand doux" }) });

const faire = a => a.genre === "porte" ? "Ouvre ta porte" : a.genre === "boss" ? `Cherche ${a.boss.nom}` : a.taches[0].o.fais;
export const resume = (a, S) => { const n = new Set((a.taches || []).map(t => t.o.id)).size; return (a.genre === "porte" && a.cles[0] ? `Porte ${S.jeu.objets[a.cles[0].find(k => S.etat.cles[k]) || a.cles[0][0]]?.court.replace(/^Clé /, "") || ""}` : faire(a)) + (n > 1 ? `, et ${n - 1} de plus` : ""); };
export function barreRoute(S) {
  const t = S.tour, c = S.etape, a = t.arrets[c], leg = S.trajets[c], faits = S.etat.raid.faits || {}, avant = c ? t.arrets[c - 1] : S.depart, but = a || t.sortie;
  const petits = [b("sorties", "Sorties", { i: "sortie" }), b("fin", "Je suis mort", { v: "mort", i: "mort", c: "mort" }), ...(c ? [b("pas", "Revenir", { v: -1, i: "precedent" })] : [])];
  const va = `${leg && avant ? `${Math.max(10, Math.round(leg.m / 10) * 10)} m vers ${Plan.cap(S.carte, avant, but)}` : a?.nom ? `Va à ${e(a.nom)}` : "Premier arrêt"}`;
  if (!a) return barre({ vue: gros(S, but), va, titre: "Sors par ici", sous: `${e(court(but.nom))}${but.condition ? `. ${e(but.condition.length < 80 ? but.condition : but.courte || "Sous condition")}` : but.toujours ? ", toujours ouverte" : ", à vérifier en jeu"}`, petits, grand: b("fin", "Je suis sorti", { v: "sorti", c: "grand vert" }) });
  const l = [...new Map(a.taches.map(t => [t.o.id, t])).values()], reste = l.filter(x => !faits[x.o.id]), chercher = reste.length && reste.every(x => x.possible);
  const al = C.alertes(S.carte, S.etat, a)[0], puces = [a.etage && `<i>${ic("etage")}${e(a.etage)}</i>`, l.length === 1 && l[0].possible && `<i>${ic("reperer")}${l[0].possible} endroits possibles</i>`, al && (al.t === "boss" ? `<i class="alerte">${ic("boss")}Attention, ${e(al.nom)}</i>` : `<i class="alerte">${ic("mort")}Tu es déjà mort ici</i>`)].filter(Boolean).join("");
  petits.push(b("pas", chercher ? "Pas ici" : "Passer", { v: 1, i: "suivant" }));
  const cle = a.cles.map(g => S.jeu.objets[g.find(k => S.etat.cles[k]) || g[0]]).filter(Boolean)[0], avec = cle ? `<span class="avec"><img src="${img(cle.icone)}" alt="">${e(cle.court || cle.nom)}</span>` : "";
  const corps = l.length > 1 ? `<ul class="taches n${Math.min(l.length, 5)}">${l.map(x => `<li><button data-a="fait-un" data-v="${x.o.id}" role="checkbox" aria-checked="${!!faits[x.o.id]}"><i class="case">${faits[x.o.id] ? ic("fait") : ""}</i><span><b>${e(x.o.fais)}</b>${l.length < 4 && x.o.ou ? `<small>${e(x.o.ou)}</small>` : ""}</span></button></li>`).join("")}</ul>` : "";
  return barre({ vue: gros(S, a.taches[0]?.lieux[0] || a), va: va + puces, titre: corps ? "" : faire(a), sous: corps ? "" : (a.genre === "porte" ? e(cle?.nom) : a.genre === "boss" ? `${pct(a.boss.chance)} de chances d'être là` : e(l[0].o.ou || a.nom)) + (a.genre === "quete" ? avec : ""), corps, petits, grand: b("fait", chercher ? "Trouvé" : "Fait", { c: "grand" }) });
}
export function barreSorties(S) {
  const s = S.carte.sorties.find(s => s.id === S.sortieVue), retour = b("sorties", S.etat.raid ? "Ma route" : "Retour", { i: "precedent" });
  if (!s) return barre({ titre: "Les sorties", sous: "En vert, ouvertes. En jaune, sous condition. Clique sur l'une d'elles pour savoir comment l'ouvrir.", petits: [], grand: b("sorties", S.etat.raid ? "Ma route" : "Retour", { c: "grand doux" }) });
  const ferme = S.etat.fermees[s.id];
  return barre({ vue: gros(S, s), va: ferme ? "Tu l'as notée fermée" : s.condition ? "Sous condition" : s.toujours ? "Ouverte" : "À vérifier en jeu", titre: court(s.nom), sous: e(s.condition || (s.toujours ? "Aucune condition connue." : "Regarde la liste des sorties en jeu avant d'y aller.")), petits: [b("fermee", ferme ? "Elle est ouverte" : "Elle est fermée", { v: s.id }), retour], grand: ferme ? "" : b("sortir-ici", S.tour.sortie?.id === s.id ? "C'est la tienne" : "Sortir ici", { v: s.id, c: "grand vert" }) });
}
export function barreBilan(S) {
  const x = S.bilan, dos = b("retour-raid", "Revenir au raid", { i: "precedent" });
  if (x.pas === "lieu") return barre({ titre: "Où es-tu mort ?", sous: "Clique sur la carte. Tes prochaines routes éviteront ce coin.", petits: [dos], grand: b("bilan-pas", "Je ne sais pas", { v: "cause", c: "grand doux" }) });
  if (x.pas === "cause") return barre({ titre: "Tué par quoi ?", corps: `<div class="causes">${CAUSES.map(([k, n]) => b("cause", n, { v: k })).join("")}</div>`, petits: [dos] });
  return barre({ titre: x.taches.length ? "C'est bien ça ?" : "Raid terminé", sous: x.taches.length ? (x.issue === "mort" ? "Les objets ramassés sont perdus : je les ai décochés." : "Coche tout ce que tu as réussi.") : "", petits: [dos], grand: b("valider", "Valider", { c: "grand" }) });
}

// ---------- Panneaux ----------
const objet = (S, id, n = 1, manque) => { const o = S.jeu.objets[id]; return o ? `<li class="${manque ? "manque" : ""}"><img src="${img(o.icone)}" alt=""><span>${e(o.nom)}${manque ? "<small>Il te la faut pour un arrêt de plus</small>" : ""}</span>${n > 1 ? `<b>× ${n}</b>` : ""}</li>` : ""; };
export function panneauPrepa(S) {
  const t = S.tour, v = S.etat.envies, manque = [...new Set(t.fermes.flatMap(a => a.manquantes.map(g => g[0])))].slice(0, 2), portes = new Set(S.carte.serrures.filter(s => S.etat.cles[s.cle]).map(s => s.cle)).size, boss = S.carte.boss.filter(x => x.zones.length && !x.variante && !x.unite).sort((a, b) => b.chance - a.chance).slice(0, 3), chemin = t.enRoute.filter(x => ["shoot", "findItem", "extract"].includes(x.o.type)).slice(0, 5);
  return `<div class="pan" data-defile="prepa"><h2>Mets dans ton sac</h2>${t.emporter.length || manque.length ? `<ul class="sac">${t.emporter.map(o => objet(S, o.id, o.n)).join("")}${manque.map(k => objet(S, k, 1, true)).join("")}</ul>` : '<p class="rien">Rien de spécial pour ces quêtes.</p>'}
    ${chemin.length ? `<h2>En chemin</h2><ul class="chemin">${chemin.map(x => `<li>${ic({ shoot: "eliminer", extract: "sortie" }[x.o.type] || "recuperer")}<span>${e(x.o.fais)}${x.o.ou ? `<small>${e(x.o.ou)}</small>` : ""}</span></li>`).join("")}</ul>` : ""}
    ${portes ? `<h2>Tu as ${pl(portes, "clé")} d'ici</h2><div class="choix">${b("envie-cles", "J'ouvre mes portes", { v: 1, p: v.cles })}${b("envie-cles", "Pas cette fois", { v: "", p: !v.cles })}</div>` : ""}
    ${boss.length ? `<h2>Les boss</h2><ul class="boss">${boss.map(x => `<li><img src="${img(x.portrait)}" alt=""><span>${e(x.nom)}<small>${pct(x.chance)}</small></span></li>`).join("")}</ul><div class="choix">${[["eviter", "Je les évite"], ["ignorer", "Peu importe"], ["chasser", "Je les chasse"]].map(([k, n]) => b("boss", n, { v: k, p: v.boss === k })).join("")}</div>` : ""}</div>`;
}
export function panneauBilan(S) {
  const x = S.bilan; if (x.pas !== "liste" || !x.taches.length) return "";
  return `<div class="pan" data-defile="bilan"><h2>${x.issue === "mort" ? "Ce qui compte quand même" : "Ce que tu as fait"}</h2><ul class="objectifs">${x.taches.map(t => coche(t.o, !!x.coches[t.o.id], "bilan", t.q.nom)).join("")}</ul></div>`;
}
const coche = (o, f, a, sous, num) => `<li><button data-a="${a}" data-v="${o.id}" role="checkbox" aria-checked="${f}"><i class="case">${f ? ic("fait") : ""}</i><span><b>${e(o.fais)}</b>${sous ? `<small>${e(sous)}</small>` : ""}</span>${num ? `<em>${num}</em>` : ""}</button></li>`;

const rail = (S, l, total) => `<ul class="rail" data-defile="rail">${l.map(([id, nom, n]) => `<li><button data-a="filtre-carte" data-v="${id}" aria-pressed="${S.filtre.carte === id}" class="${n ? "" : "vide"}"><span>${e(nom)}</span><b>${n || ""}</b></button></li>`).join("")}</ul>`;
const chercher = (S, mot) => `<input id="cherche" type="search" placeholder="${mot}" aria-label="${mot}" value="${e(S.filtre.texte)}">`;
export const aRendre = (S, q) => S.an.statut[q.id] === "ouverte" && C.finie(q, S.etat) && q.objectifs.some(o => S.etat.objectifs[o.id]);

export function listeQuetes(S) {
  const f = S.filtre, t = norme(f.texte), dansEtat = S.jeu.quetes.filter(q => S.an.statut[q.id] === f.statut), ici = q => { const c = cartesDe(q); return c.length && c.length < 4 ? c : ["partout"]; };
  const parCarte = {}; dansEtat.forEach(q => ici(q).forEach(c => (parCarte[c] ||= []).push(q)));
  const cartes = [...S.jeu.cartes.map(c => [c.id, c.nom, parCarte[c.id]?.length || 0]).sort((a, b) => b[2] - a[2]), ["partout", "Partout", parCarte.partout?.length || 0]];
  if (!parCarte[f.carte] && !t) f.carte = cartes.find(c => c[2])?.[0] || "partout";
  const l = (t ? S.jeu.quetes.filter(q => norme(q.nom + " " + q.en).includes(t)) : parCarte[f.carte] || []).sort((a, b) => aRendre(S, b) - aRendre(S, a) || !!S.etat.plusTard[a.id] - !!S.etat.plusTard[b.id] || S.an.valeur(b) - S.an.valeur(a));
  if (!l.some(q => q.id === S.quete)) S.quete = l[0]?.id || null;
  return { l, cartes };
}
export function panneauQuetes(S) {
  const { l, cartes } = listeQuetes(S), f = S.filtre, n = { ouverte: 0, bloquee: 0, faite: 0 }; S.jeu.quetes.forEach(q => n[S.an.statut[q.id]]++);
  return `<div class="tete">${chercher(S, "Chercher une quête")}<div class="choix">${[["ouverte", "À faire"], ["bloquee", "Bloquées"], ["faite", "Finies"]].map(([k, x]) => b("statut", `${x} <b>${n[k]}</b>`, { v: k, p: !f.texte && f.statut === k })).join("")}</div></div>
    ${f.texte ? "" : rail(S, cartes)}<ul class="liste${f.texte ? " large" : ""}" data-defile="quetes">${l.map(q => ligneQuete(S, q)).join("") || `<li class="rien">${f.texte ? "Aucune quête de ce nom." : f.statut === "faite" ? "Aucune quête finie pour l'instant." : "Rien ici."}</li>`}</ul>`;
}
function ligneQuete(S, q) {
  const v = S.jeu.vendeurs[q.vendeur], fait = q.objectifs.filter(o => S.etat.objectifs[o.id]).length, ouvert = q.id === S.quete, etat = aRendre(S, q) ? "À rendre" : S.etat.epingles[q.id] ? "En priorité" : S.etat.plusTard[q.id] ? "Plus tard" : fait && S.an.statut[q.id] === "ouverte" ? `${fait} sur ${q.objectifs.length}` : "";
  return `<li class="${ouvert ? "ouvert" : ""}"><button class="ligne" data-a="quete" data-v="${q.id}" aria-expanded="${ouvert}"><img src="${img(v?.portrait)}" alt="${e(v?.nom)}" loading="lazy"><span>${e(q.nom)}${etat ? `<small>${etat}</small>` : ""}</span></button>${ouvert ? detail(S, q) : ""}</li>`;
}
function detail(S, q) {
  const cles = [...new Set([...q.cles.flatMap(k => k.cles), ...q.objectifs.flatMap(o => o.cles.flat())])].filter(k => S.jeu.objets[k]), suites = S.jeu.quetes.filter(x => x.avant.some(a => a.id === q.id)), num = numeros(S, q);
  return `<div class="detail"><ul class="objectifs">${q.objectifs.map(o => coche(o, !!S.etat.objectifs[o.id], "objectif", [o.ou, o.opt && "facultatif"].filter(Boolean).join(", "), num[o.id])).join("")}</ul>
    ${cles.length ? `<div class="cles">${cles.slice(0, 6).map(k => { const o = S.jeu.objets[k]; return `<button data-a="voir-cle" data-v="${k}" class="${S.etat.cles[k] ? "" : "manque"}"><img src="${img(o.icone)}" alt=""><span>${e(o.court || o.nom)}<small>${S.etat.cles[k] ? "Tu l'as" : "Il te la faut"}</small></span></button>`; }).join("")}</div>` : ""}
    ${suites.length ? `<p class="suites">Ouvre ${suites.slice(0, 4).map(s => `<button class="lien" data-a="quete" data-v="${s.id}">${e(s.nom)}</button>`).join(", ")}${suites.length > 4 ? ` et ${suites.length - 4} autres` : ""}.</p>` : ""}</div>`;
}
export function numeros(S, q) { const c = carteQuete(S, q), r = {}; let n = 0; if (c) for (const o of q.objectifs) if (o.lieux.some(l => l.carte === c)) r[o.id] = ++n; return r; }
export const carteQuete = (S, q) => { const avec = [...new Set(q.objectifs.flatMap(o => o.lieux.map(l => l.carte)))]; return avec.includes(S.filtre.carte) ? S.filtre.carte : avec[0] || cartesDe(q)[0] || null; };
function raison(S, m) { const v = e(S.jeu.vendeurs[m.id]?.nom), q = m.t === "quete" && S.jeu.quetes.find(q => q.id === m.id);
  return m.t === "camp" ? `être ${m.v}` : m.t === "niveau" ? `ton niveau ${m.v}` : m.t === "vendeur" ? (m.v <= 1 ? `débloquer ${v}` : `${v} au niveau ${m.v}`) : m.t === "compte" ? `${pl(m.v, "quête")} de plus pour ${v}` : `finir <button class="lien" data-a="quete" data-v="${m.id}">${e(q?.nom)}</button>`; }
export function barreQuete(S) {
  const q = S.jeu.quetes.find(q => q.id === S.quete); if (!q) return barre({ titre: "Tes quêtes", sous: "Choisis un lieu, puis une quête." });
  const st = S.an.statut[q.id], v = S.jeu.vendeurs[q.vendeur], c = cartesDe(q).map(id => carteDe(S, id)).filter(Boolean), m = S.an.manque[q.id] || [], rendre = aRendre(S, q);
  const wiki = q.wiki ? `<a href="${e(q.wiki)}" target="_blank" rel="noreferrer"><span>Voir le wiki</span></a>` : "";
  return barre({ vue: `<div class="vue"><img src="${img(q.image)}" alt="" class="plein"></div>`, va: st === "bloquee" ? "Bloquée" : rendre ? "À rendre" : st === "faite" ? "Finie" : e(v?.nom), titre: q.nom, sous: st === "bloquee" ? `Il te faut ${m.slice(0, 2).map(x => raison(S, x)).join(", et ")}${m.length > 2 ? `, et ${m.length - 2} de plus` : ""}.` : rendre ? `Retourne voir ${e(v?.nom)}.` : c.length ? c.slice(0, 4).map(c => e(c.nom)).join(", ") : "Pas de lieu précis",
    petits: [...(st === "ouverte" && !rendre ? [b("epingler", "En priorité", { v: q.id, p: S.etat.epingles[q.id] }), b("tard", "Plus tard", { v: q.id, p: S.etat.plusTard[q.id] }), b("finie", "Déjà finie", { v: q.id })] : st === "bloquee" ? [b("finie", "Déjà finie", { v: q.id })] : []), wiki].filter(Boolean),
    grand: st === "faite" ? b("finie", "Rouvrir", { v: q.id, c: "grand doux" }) : rendre ? b("finie", "C'est rendu", { v: q.id, c: "grand vert" }) : st === "ouverte" && c.length ? b("y-aller", "Y aller", { v: carteQuete(S, q) || c[0].id, c: "grand" }) : "" });
}

const valeur = k => (k.objet.porte?.sortie ? 4 : 0) + (k.objet.porte?.note || 0);
export function listeCles(S) {
  const f = S.filtre, t = norme(f.texte), tout = S.bilanCles(), par = {}; tout.forEach(k => Object.keys(k.cartes).forEach(c => (par[c] ||= []).push(k)));
  const cartes = S.jeu.cartes.filter(c => par[c.id]).map(c => [c.id, c.nom, par[c.id].filter(k => k.aMoi || k.maintenant.length).length]);
  if (!par[f.carte]) f.carte = par[S.carte.id] ? S.carte.id : cartes[0][0];
  const l = (t ? tout.filter(k => norme(k.objet.nom + " " + k.objet.court).includes(t)) : par[f.carte]).sort((a, b) => b.maintenant.length - a.maintenant.length || b.quetes.length - a.quetes.length || valeur(b) - valeur(a));
  const g = [["Il te les faut", l.filter(k => !k.aMoi && k.maintenant.length)], ["Tes clés", l.filter(k => k.aMoi)], ["Les autres", l.filter(k => !k.aMoi && !k.maintenant.length)]].filter(x => x[1].length);
  if (!l.some(k => k.id === S.cle)) S.cle = g[0]?.[1][0].id || null;
  return { g, cartes };
}
export function panneauCles(S) {
  const { g, cartes } = listeCles(S);
  return `<div class="tete">${chercher(S, "Chercher une clé")}</div>${S.filtre.texte ? "" : rail(S, cartes)}<div class="liste${S.filtre.texte ? " large" : ""}" data-defile="cles">${g.map(([t, l]) => `<h2>${t}</h2><ul>${l.map(k => { const v = C.verdictCle(k); return `<li class="${k.id === S.cle ? "ouvert" : ""}"><button class="ligne cle" data-a="cle" data-v="${k.id}" aria-pressed="${k.id === S.cle}"><img src="${img(k.objet.icone)}" alt="" loading="lazy"><span>${e(k.objet.nom)}<small class="t-${v.ton}">${v.mot}${v.q || v.plus ? `, ${e(v.q?.nom || v.plus)}` : ""}</small></span></button><button class="case" role="checkbox" aria-checked="${k.aMoi}" aria-label="Je l'ai" data-a="avoir-cle" data-v="${k.id}">${k.aMoi ? ic("fait") : ""}</button></li>`; }).join("")}</ul>`).join("") || '<p class="rien">Aucune clé de ce nom.</p>'}</div>`;
}
export function barreCle(S) {
  const k = S.bilanCles().find(k => k.id === S.cle); if (!k) return barre({ titre: "Tes clés", sous: "Coche celles que tu as." });
  const v = C.verdictCle(k), c = carteDe(S, S.filtre.carte), p = S.portes?.[0], ou = p ? [C.nomLieu(c, p), C.etageDe(c, p)].filter(Boolean).join(", ") : "", o = k.objet, q = k.maintenant.length ? k.maintenant : k.quetes;
  return barre({ vue: p ? gros(S, p, c) : `<div class="vue"><img src="${img(o.img || o.icone)}" alt="" class="tient"></div>`, va: `<span class="t-${v.ton}">${v.mot}</span>${o.prix ? `<i>${prix(o.prix)}</i>` : ""}`, titre: o.nom, sous: `${q.length ? `Pour ${q.slice(0, 2).map(q => `<button class="lien" data-a="quete" data-v="${q.id}">${e(q.nom)}</button>`).join(", ")}${q.length > 2 ? ` et ${q.length - 2} de plus` : ""}. ` : ""}${ou ? `Sa porte : ${e(ou)}.` : "Porte non située sur la carte."}${o.porte?.sortie ? " Elle ouvre une sortie." : ""}${o.porte?.butin.length ? ` Derrière : ${o.porte.butin.slice(0, 3).map(e).join(", ")}.` : ""}`,
    petits: o.wiki ? [`<a href="${e(o.wiki)}" target="_blank" rel="noreferrer"><span>Voir le wiki</span></a>`] : [], grand: b("avoir-cle", k.aMoi ? "Je ne l'ai plus" : "Je l'ai", { v: k.id, c: k.aMoi ? "grand doux" : "grand" }) });
}

const LECON = { joueur: "Laisse passer les premières minutes avant les gros bâtiments.", scav: "Avance d'abri en abri et finis chaque Scav avant de fouiller.", boss: "Garde « Je les évite » pour tes raids de quêtes.", sniper: "Regarde les zones rouges de la carte avant de longer la bordure.", mine: "Reste loin des hachures rouges, même pour couper.", blessure: "Soigne-toi avant de fouiller, et garde un garrot en raccourci.", temps: "Prends moins d'arrêts." };
export function lecon(l) { const cause = Object.fromEntries(CAUSES);
  return l.t === "coin" ? [l.nom ? `Méfie-toi de ${l.nom}` : "Un coin te tue souvent", `${l.carte.nom}, ${l.n} morts au même endroit. Tes routes le contournent quand elles peuvent.`] : l.t === "cause" ? [`${cause[l.cause]} te tue ${l.n} fois sur ${l.sur}`, LECON[l.cause]] : [`${l.carte.nom} te coûte cher`, `${l.n} morts sur ${l.sur} raids. Joue-la seulement pour une quête prioritaire.`]; }
export function panneauCarnet(S) {
  const f = S.filtre, morts = C.mortsSur(S.etat), c = carteDe(S, f.carte) || S.carte, r = S.etat.raids, ici = r.filter(x => x.carte === c.id), L = C.lecons(S.jeu, S.etat).slice(0, 2), cause = Object.fromEntries(CAUSES); f.carte = c.id;
  const boss = c.boss.filter(x => x.zones.length); if (!boss.some(x => x.id === S.boss)) S.boss = boss[0]?.id || null;
  return `${rail(S, S.jeu.cartes.map(c => [c.id, c.nom, r.filter(x => x.carte === c.id && x.issue === "mort").length]))}<div class="liste haute" data-defile="carnet">
    ${L.map(l => { const [a, t] = lecon(l); return `<div class="lecon"><b>${e(a)}</b><p>${e(t)}</p></div>`; }).join("")}
    <h2>Qui rôde ici</h2>${boss.length ? `<ul>${boss.map(x => `<li class="${x.id === S.boss ? "ouvert" : ""}"><button class="ligne tete-boss" data-a="voir-boss" data-v="${x.id}" aria-pressed="${x.id === S.boss}"><img src="${img(x.portrait)}" alt=""><span>${e(x.nom)}<small>${pct(x.chance)}${x.escorte ? `, ${pl(x.escorte, "garde")}` : ""}${x.variante ? `, ${e(x.variante)}` : ""}</small></span></button></li>`).join("")}</ul>` : '<p class="rien">Pas de boss connu ici.</p>'}
    <h2>Tes raids ici</h2>${ici.length ? `<ul class="raids">${[...ici].reverse().slice(0, 12).map(x => `<li class="${x.issue}">${ic(x.issue === "mort" ? "mort" : "sortie")}<span>${x.issue === "mort" ? (x.mort?.cause ? `Mort, ${cause[x.mort.cause].toLowerCase()}` : "Mort") : "Sorti"}<small>${x.fait?.length ? `${pl(x.fait.length, "objectif")}, ` : ""}${new Date(x.fin).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</small></span></li>`).join("")}</ul>` : '<p class="rien">Aucun raid noté ici. À la fin du prochain, dis-moi si tu es sorti ou mort : je placerai tes morts sur cette carte.</p>'}</div>`;
}
export function barreCarnet(S) {
  const c = carteDe(S, S.filtre.carte) || S.carte, x = c.boss.find(b => b.id === S.boss), m = C.mortsSur(S.etat, c.id).length, bilan = m ? `${pl(m, "mort")} sur cette carte.` : "";
  if (!x) return barre({ titre: c.nom, sous: `${bilan} ${c.mines.length ? "Hachures rouges : les mines." : ""}` });
  const lieux = [...new Set(x.zones.map(z => C.nomLieu(c, z)).filter(Boolean))];
  return barre({ vue: `<div class="vue"><img src="${img(x.portrait)}" alt="" class="tient"></div>`, va: `<span class="t-danger">${pct(x.chance)} de chances${x.variante ? `, ${e(x.variante)}` : ""}</span>`, titre: x.nom, sous: `${lieux.length ? `Vers ${lieux.slice(0, 4).map(e).join(", ")}.` : ""} ${x.escorte ? `${pl(x.escorte, "garde")} avec lui.` : "Il est seul."} ${bilan}${c.mines.length ? " Hachures rouges : les mines." : ""}`, grand: b("y-aller", "Voir ma route", { v: c.id, c: "grand doux" }) });
}

// ---------- Où aller ce soir ----------
export function ecranOu(S) {
  const p = S.prog(), l = C.classerCartes(S.jeu, S.etat, S.an);
  return `<div class="ou"><div class="choix">${[60, 120, 180].map(m => b("duree", `${m / 60} h`, { v: m, p: S.duree === m })).join("")}</div>
    <ol class="soiree n${p.length}">${p.map((r, i) => `<li><button data-a="carte" data-v="${r.carte.id}"><img src="${mini(r.carte.id)}" alt=""><i>${i + 1}</i><span><b>${e(r.carte.nom)}</b><small>${r.arrets ? pl(r.arrets, "arrêt") : pl(r.quetes.length, "quête")}${r.finies.length ? `, ${pl(r.finies.length, "quête finie", "quêtes finies")}` : ""}</small></span></button></li>`).join("")}</ol>
    <h2>Toutes les cartes</h2><ul class="cartes">${l.map(x => `<li><button data-a="carte" data-v="${x.carte.id}" aria-pressed="${x.carte === S.carte}" class="${x.quetes ? "" : "vide"}"><span>${e(x.carte.nom)}</span><b>${x.quetes ? pl(x.quetes, "quête") : ""}</b></button></li>`).join("")}</ul></div>`;
}
export function barreOu(S) { const p = S.prog(), f = p.reduce((s, r) => s + r.finies.length, 0), o = p.reduce((s, r) => s + r.ouvre.length, 0);
  return barre({ titre: "Où aller ce soir ?", sous: p.length ? `${pl(p.length, "raid")}${f ? ` pour finir ${pl(f, "quête")}` : ""}${o ? ` et en ouvrir ${o}` : ""}.` : "Aucune quête ouverte. Vérifie ton niveau dans les réglages.", petits: [], grand: b("retour", "Retour", { c: "grand doux" }) }); }

// ---------- Réglages ----------
export function reglages(S) {
  const t = S.etat;
  return `<div class="fond" data-a="fermer-moi"></div><section class="reglages" role="dialog" aria-modal="true" aria-label="Réglages" data-defile="moi"><h1>Où en es-tu ?</h1>
    <div class="rang"><span>Ton niveau</span><div class="compteur"><button data-a="niveau" data-v="-1" aria-label="Moins">−</button><input id="niveau" inputmode="numeric" aria-label="Niveau" value="${t.niveau}"><button data-a="niveau" data-v="1" aria-label="Plus">+</button></div></div>
    <div class="rang"><span>Ton camp</span><div class="choix">${["USEC", "BEAR"].map(c => b("camp", c, { v: c, p: t.camp === c })).join("")}</div></div>
    <h2>Tes vendeurs</h2><ul class="vendeurs">${Object.entries(S.jeu.vendeurs).filter(([id]) => S.jeu.quetes.some(q => q.vendeur === id)).map(([id, v]) => { const n = C.niveauVendeur(S.jeu, t, id); return `<li><img src="${img(v.portrait)}" alt=""><span>${e(v.nom)}</span><div class="choix">${Array.from({ length: Math.min(4, v.niveaux) + 1 }, (_, i) => `<button data-a="fidelite" data-v="${id}:${i}" aria-pressed="${n === i}" aria-label="${e(v.nom)}, ${i ? "niveau " + i : "pas débloqué"}">${i || ic("verrou")}</button>`).join("")}</div></li>`; }).join("")}</ul>
    <p class="source">Cartes de re3mr et monkimonkimonk (CC BY-NC-SA). Données de tarkov.dev et du wiki, du ${new Date(S.jeu.fraicheur.quetes).toLocaleDateString("fr-FR")}. Tracés d'après Shebuka.</p><button class="grand" data-a="fermer-moi">C'est bon</button></section>`;
}
