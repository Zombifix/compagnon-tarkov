// En raid, le trajet reste le point de départ de toutes les fiches.
import { e, pl, ic, li } from "../outils.js"; import * as C from "../cerveau.js"; 
import { S, $, nb, pic, obj, objet, tete, carte, maj, versCarte, focus, rendre as tout, aller, ouvrir, fermer, besoins } from "./demo.js"; import * as Volet from "./volet.js";
import { geste } from "./briefing.js"; import * as Guide from "./guide.js"; import { parcours } from "./guide.js"; import * as Route from "./route.js"; import * as Filtres from "./filtres.js";
import { secteursDe } from "./table.js";
import { aide } from "./panorama.js";
import { Carte, rond, aire, vignette, pointDans, cote, parMetre, dimensions } from "./carte.js"; import * as Points from "./points.js"; import { bascule, phrase } from "./ligne.js"; import * as Caches from "./cachettes.js"; import { repere } from "./pourquoi.js"; import { finirVite } from "./valider.js"; import { secours } from "./depart.js"; import * as Ramasser from "./ramasser.js"; import { cartesPour, classe, pct as chance } from "./trouver.js";
let M = null; export const oublier = () => { M = null; };
export const court = n => n.replace("(fusée détresse)", "avec fusée").replace(/ \((?!ZB).*?\)/, "").replace("Bunker des contrebandiers (ZB-1012)", "ZB-1012").replace("Voie ferrée vers la Réserve", "Voie ferrée").replace("Bateau des contrebandiers", "Bateau"), pct = n => Math.round(n * 100) + " %";
export const CAUSES = [["joueur", "Un joueur", "eliminer"], ["scav", "Un Scav", "depart"], ["boss", "Un boss", "boss"], ["sniper", "Un sniper", "reperer"], ["mine", "Une mine", "mine"], ["blessure", "Mes blessures", "condition"], ["temps", "Le temps", "temps"]];
const route = () => S.route?.carte.id === S.carte ? S.route : (S.route = S.tour);
export const sorties = c => c.sorties.filter(s => !/^ex_|^exit_|_/.test(s.nom) && s.camp !== "scav"), sur = s => s.toujours === true && !s.condition && !s.coop;
export const fermee = s => S.etat.hostile && s.untar || S.etat.groupe && /^Seul/.test(s.courte || "") || !!S.etat.fermees[s.id];
const patrouilles = () => uniq(untar(carte()), z => Math.round(z.x / 20) + "," + Math.round(z.z / 20)).slice(0, 6);
export const vraisBoss = c => c.boss.filter(b => !/UNTAR/.test(b.nom)), untar = c => c.boss.filter(b => /UNTAR/.test(b.nom)).flatMap(b => b.zones), uniq = (l, f) => [...new Map(l.map(x => [f(x), x])).values()];
export const taches = a => uniq(a.taches, t => t.o.id);
const portes = () => { const c = carte(), b = Object.fromEntries(C.bilanCles(S.jeu, S.etat, S.an).map(k => [k.id, k])), r = C.taille(c) * .02; return uniq(c.serrures.filter(s => b[s.cle]).map(s => ({ ...s, k: b[s.cle], v: C.verdictCle(b[s.cle]) })), s => s.cle).map(s => ({ ...s, id: s.cle, rang: s.k.maintenant.length ? 6 : s.k.aMoi ? 4 + (s.k.objet.porte?.note || 0) / 3 : s.k.quetes.length ? 3 : (s.k.objet.porte?.note || 0) - .5 })).filter(s => s.rang > 1.4).sort((a, b) => b.rang - a.rang).filter((p, i) => i < 14 || p.cle === S.lieu.cles); };
let vus;
function coins() {
  const secteurs=secteursDe(carte());
  if(vus?.secteurs!==secteurs) vus={secteurs,l:ranger(secteurs)};
  return vus.l.filter((c,i)=>i<10 || c.id===S.lieu.butin || "~"+c.i===S.lieu.butin);
}
export const coin = () => coins().find(c => c.id === S.lieu.butin || "~" + c.i === S.lieu.butin);
const pres = p => { const l = carte().lieux.map(l => ({ l, d: C.dist(l, p) })).sort((a, b) => a.d - b.d)[0]; return l ? `Vers ${l.l.nom}` : "Coin à fouiller"; };
function ranger(l) {
  const deja = {}, noms = new Set();
  return l.map((c,rang)=>{
    const objets=c.objets.map(x=>x.id), tetes=[...objets].sort((a,b)=>(deja[a]||0)-(deja[b]||0));
    const id=c.nom && !noms.has(c.nom)?c.nom:"~"+c.i;
    noms.add(c.nom);
    tetes.slice(0,rang<3?3:1).forEach(o=>{deja[o]=(deja[o]||0)+1;});
    return {...c,id,objets,tetes,nom:c.nom||pres(c)};
  });
}
const zones = () => vraisBoss(carte()).flatMap(b => { const v = b.zones.map((z, i) => ({ b, z, id: b.id + (b.variante || "") + i, c: b.chance * z.chance })); return v; }).filter(z => z.c >= .02).sort((a, b) => b.c - a.c);
export const nomDe = p => p.coin || C.nomLieu(carte(), p) || pres(p);
// ---------- Ce que tu chasses en chemin ----------
let ch = null; const CIBLES = { scav: "Scavs", tireur: "Scavs snipers", joueur: "Joueurs" };
export function chasses() { // les quêtes sans endroit imposé, regroupées quand elles visent la même chose
  if (ch?.an === S.an && ch.c === S.carte) return ch.l; const g = {}; for (const x of C.enChemin(S.jeu, S.etat, carte(), S.an, S.points, focus()?.id)) { const m = x.but === "butin" && x.o.objets.some(classe) && cartesPour(x.o.objets).find(y => y.c === S.carte); if (m) x.zones = Route.arrets(carte(), m.l.slice(0, 6)).map(a => ({ ...a, coin: a.nom, n: a.pts.length })); const t = C.cibleDe(x.o), nom = x.but === "butin" ? objet(x.zones[0].ids[0]).c : t === "boss" ? x.zones[0].nom : CIBLES[t], k = x.but + nom + (x.zones[0].zone ? x.o.id : ""); (g[k] ||= { id: x.o.id, nom, but: x.but, zones: x.zones, l: [] }).l.push(x); }
  ch = { an: S.an, c: S.carte, l: Object.values(g) }; return ch.l;
}
const coinsDe = x => x.zones.slice(0, x.zones[0].zone ? 8 : 6), motZone = (x, z, i) => x.but === "butin" ? z.s ? chance(z.s) : z.n > 1 ? `${z.n} endroits` : "1 endroit" : z.chance != null ? pct(z.chance) : !i ? "Le plus sûr" : z.n >= x.zones[0].n * .6 ? "Souvent" : "Parfois";
const formeZone = (z, c = "chasse") => z.zone ? aire(S.carte, z.zone, c) : rond(S.carte, z, Math.min(z.r || 30, 90) * parMetre(S.carte), c);
export const resume = () => { const n = points().length; return n ? `${pl(n, "endroit")} pour tes quêtes` : "Aucune quête ici"; };
// ---------- Tout ce qui compte sur cette carte, sans ordre imposé ----------
export const points = () => { const t = route(); return [...t.arrets.filter(a => a.genre !== "porte"), ...(focus() ? [] : t.plusTard)]; };
const choix = () => { const [t, v] = (S.lieu.quetes || "").split(/:(.*)/); return { t, v, x: t === "a" ? points().find(a => a.id === v) : t === "z" ? chasses().find(z => z.id === v) : t === "b" ? coins().find(c => c.id === v) : t === "s" ? sorties(carte()).find(s => s.id === v) : null }; };
// Les trois sorties à retenir : la conseillée, celle de secours, puis une qui marche toujours.
const dehors = () => { const s = route().sortie; return [...new Set([s, secours(carte(), s), ...ouvertes().sort((a, b) => sur(b) - sur(a) || !!a.untar - !!b.untar)])].filter(x => x && !fermee(x)).slice(0, 3); };
const ouvertes = () => sorties(carte()).filter(s => !fermee(s)), poseSortie = (s, la, a, v) => ({ p: s, prio: la ? 90 : dehors().includes(s) ? 75 : s.untar ? 45 : 40, fixe: la, a, v, nom: s.nom, c: `sortie ${la ? "mienne " : ""}${s.untar ? "onu" : sur(s) ? "" : "peut"}`, h: `${ic("sortie")}<b>${e(court(s.nom))}</b>` });
export const posesMissions = (a, la) => { const t = route(); return points().map((p, i) => { const m = repere(p, t); return { p, prio: p.id === la ? 99 : 98 - m.rang * 9 - i / 10, fixe: p.id === la || m.rang === 1, a, v: a === "lieu" ? "a:" + p.id : p.id, nom: p.nom, c: `apres m${m.rang}${p.id === la ? " choisi" : ""}`, h: `${m.h}<b>${e(p.nom || nomDe(p))}</b>` }; }); };
export const posesSorties = a => { const la = route().sortie; return ouvertes().map(s => poseSortie(s, s === la, a, a === "lieu" ? "s:" + s.id : s.id)); };
const posesButin = () => coins().slice(0, 8).map((l, i) => ({ p: l, prio: 20 - i, a: "lieu", v: "b:" + l.id, nom: `À fouiller : ${l.nom || nomDe(l)}`, c: "pt butin-aussi", h: l.tetes.length?obj(l.tetes[0]):ic("caisse") }));
const posesBoss = () => { return zones().filter(z => z.b.chance >= .15 && z.c >= .1).slice(0, 3).map(z => ({ p: z.z, prio: 45, a: "danger", v: z.id, nom: z.b.nom, c: "danger", h: pic(z.b.portrait, "tete") + `<b>${pct(z.c)}</b>` })); };

const COUCHES = {
  guide: Guide.couche, route: Route.couche,
  quetes: {
    nom: "Tout",
    poses() { const c = choix(), z = c.t === "z" && c.x; return [...(z ? coinsDe(z).map((p, i) => ({ p, prio: 97 - i, nom: nomDe(p), lieu: nomDe(p), c: "coin-zone", h: `<b>${e(nomDe(p))}</b><em>${motZone(z, p, i)}</em>` })) : []), ...posesMissions("lieu", c.t === "a" && c.v), ...posesSorties("lieu"), ...posesBoss(), ...posesButin()]; },
    traits() { const c = choix(); return !c.x ? "" : c.t === "z" ? coinsDe(c.x).map(z => formeZone(z)).join("") : c.t === "a" ? c.x.genre === "chasse" ? c.x.taches[0].lieux.map(z => formeZone(z)).join("") : taches(c.x).flatMap(t => t.o.type === "shoot" ? (t.o.lieux.some(l => l.zone) ? C.ouTrouver(carte(), S.etat, t.o) : t.lieux).map(z => formeZone(z)) : t.o.lieux.filter(l => l.carte === S.carte).length > 1 ? t.o.lieux.filter(l => l.carte === S.carte).map(z => rond(S.carte, z, 6, "grain")) : []).join("") : c.t === "b" ? c.x.pts.map(p => rond(S.carte, { x: p[0], y: p[1], z: p[2] }, 5, "grain")).join("") : ""; },
    fiche() { const c = choix(); return !c.x ? "" : `<button class="fermer-fiche" data-a="lieu" data-v="" aria-label="Fermer la fiche">${ic("croix")}</button>${c.t === "a" ? ficheMission(c.x) : c.t === "z" ? ficheChasse(c.x) : c.t === "b" ? ficheCoin(c.x) : ficheSortie(c.x)}`; },
  },
  butin: {
    nom: "Butin",
    poses: () => Points.precis() ? Points.poses() : Ramasser.poses(),
    traits: () => "",
    fiche: () => Points.precis() ? Points.fiche() : Ramasser.liste(), // la même liste que Butin, À ramasser
  },
  cachettes: { nom: "Cachettes", poses: () => Caches.poses(), traits: () => Caches.traits(), fiche: () => Caches.fiche() },
  boss: {
    nom: "Dangers", ids: () => zones().map(z => z.id),
    poses: () => [...zones().map((z, i) => ({ p: z.z, prio: z.id === S.lieu.boss ? 99 : 50 - i, fixe: z.id === S.lieu.boss, a: "lieu", v: z.id, nom: z.b.nom, c: "danger " + (z.id === S.lieu.boss ? "la" : ""), h: pic(z.b.portrait, "tete") + `<b>${pct(z.c)}</b>` })), ...C.mortsSur(S.etat, S.carte).map(m => ({ p: m, prio: 1, c: "mort", h: ic("mort"), nom: "Une de tes morts" }))], traits: () => mines(),
    fiche() { const z = zones().find(z => z.id === S.lieu.boss); if (!z) return vide("Aucun boss sur cette carte."); const eux = zones().filter(x => x.b === z.b), evite = S.etat.envies.boss === "eviter", morts = C.mortsSur(S.etat, S.carte).length;
      const m = carte().mines.length; return `<div class="corps haut"><div class="qui-boss">${pic(z.b.portrait, "tete")}<div><h2>${evite ? "Évite" : "Chasse"} ${e(z.b.nom)}</h2><p class="enorme rouge">${pct(z.b.chance)}</p></div></div>${z.b.escorte ? `<p class="lis">Avec ${pl(z.b.escorte, "garde")}</p>` : ""}<ul class="ici">${eux.slice(0, 4).map(x => `<li><button data-a="lieu" data-v="${x.id}" ${x.id === z.id ? 'aria-current="true"' : ""}>${e(nomDe(x.z))}<b>${pct(x.c)}</b></button></li>`).join("")}</ul>${m ? `<p class="gare">${ic("mine")}Mines et tireurs de bordure en rouge</p>` : ""}${morts ? `<p class="gare">${ic("mort")}${pl(morts, "mort")} à toi sur la carte</p>` : ""}</div><div class="pied deux" role="group" aria-label="Ta route"><button data-a="envie" data-v="eviter" aria-pressed="${evite}">Je l'évite</button><button data-a="envie" data-v="chasser" aria-pressed="${!evite}">Je le chasse</button></div>`; },
  },
  cles: {
    nom: "Clés", ids: () => portes().map(p => p.id),
    poses: () => portes().map((s, i) => ({ p: s, prio: s.id === S.lieu.cles ? 99 : 50 - i, fixe: s.id === S.lieu.cles, a: "lieu", v: s.id, nom: s.k.objet.nom, c: (s.id === S.lieu.cles ? "la " : "") + (s.k.aMoi ? "" : "ferme"), h: obj(s.cle) + (s.id === S.lieu.cles ? `<b>${e(s.k.objet.court)}</b>` : "") })), traits: () => "",
    fiche() { const s = portes().find(p => p.id === S.lieu.cles); if (!s) return vide("Pas de porte utile ici."); return tete1({ ...s, nom: s.k.aMoi ? va(nomDe(s)) : nomDe(s) }, s.k.aMoi ? "Tu as la clé" : "Il te manque la clé") + `<div class="corps"><div class="porte-la">${obj(s.cle)}<p><b>${e(s.k.objet.nom)}</b><span class="ton-${s.v.ton}">${e(s.v.mot)}</span></p></div>${behind(s.cle)}${s.v.q ? ligneQuete(s.v.q) : ""}</div><div class="pied"><button class="l-btn${s.k.aMoi ? " l-second" : ""}" data-a="ma-cle" data-v="${s.cle}">${s.k.aMoi ? "Je ne l'ai plus" : "Je l'ai trouvée"}</button></div>`; },
  },
  sorties: {
    nom: "Sorties", ids: () => sorties(carte()).map(s => s.id), defaut: () => route().sortie?.id,
    poses: () => [...sorties(carte()).map(s => { const la = s.id === (S.lieu.sorties || route().sortie?.id), non = fermee(s); return { p: s, prio: la ? 99 : non ? 5 : s.untar ? 45 : 40, fixe: la, a: "lieu", v: s.id, nom: s.nom, c: `sortie ${s.untar ? "onu" : sur(s) ? "" : "peut"} ${non ? "close" : ""} ${la ? "la" : ""}`, h: `${ic(non ? "croix" : "sortie")}<b>${e(court(s.nom))}</b>` }; }), ...patrouilles().map((z, i) => ({ p: z, prio: 12 - i, c: "bleu", h: `${ic("boss")}<b>UNTAR</b>`, nom: "Soldats UNTAR" }))],
    traits: () => patrouilles().map(z => rond(S.carte, z, 26 * parMetre(S.carte), S.etat.hostile ? "noir" : "zone")).join(""),
    fiche() { const l = sorties(carte()), s = l.find(s => s.id === S.lieu.sorties) || route().sortie; return s ? ficheSortie(s) : vide("Aucune sortie connue."); },
  },
};
// ---------- La liste : à lire d'un coup d'œil, sans rien toucher ----------
const va = n => /^Vers /.test(n) ? `Va v${n.slice(1)}` : `Va à ${n}`;
const quoiFaire = a => { const l = a.genre === "boss" ? [`Tue ${a.boss.nom}`] : [...new Set(taches(a).map(t => t.o.fais))]; return l.length > 2 ? `${l[0]}, et ${l.length - 1} autres choses` : l.join(". "); };
const etatCourt = s => s.untar ? `Tenue par l'UNTAR${s.courte.includes(",") ? "," + s.courte.split(",")[1] : ""}` : sur(s) ? "Toujours ouverte" : s.courte?.replace(/^(?=\d)/, "Il faut ") || "À vérifier en jeu";
function liste() {
  const t = route(), f = focus(), la = S.lieu.quetes, l = points().map(a => ({ a, m: repere(a, t) })).sort((x, y) => x.m.rang - y.m.rang), H = chasses().slice(0, 3), max = 8 - Math.min(2, H.length), un = (v, c, im, b, s) => `<li class="${c}"><button data-a="lieu" data-v="${v}" ${la === v ? 'aria-current="true"' : ""}>${im}<p><b>${e(b)}</b><span>${e(s)}</span></p></button></li>`;
  const S1 = t.sortie, D = dehors();
  return `${f ? `<p class="une-quete">${li("focus")}<span>Seulement <b>${e(f.nom)}</b></span><button data-a="focus" data-v="">Tout revoir</button></p>` : ""}
  ${l.length ? `<h1>${e(va(l[0].a.nom || nomDe(l[0].a)))}</h1><h2>Où aller</h2><ul class="ou-aller">${l.slice(0, max).map(({ a, m }) => un("a:" + a.id, "m" + m.rang, `<span class="im">${m.h}</span>`, a.nom || nomDe(a), quoiFaire(a))).join("")}</ul>${l.length > max ? `<p class="lis">Et ${pl(l.length - max, "autre point", "autres points")} sur la carte</p>` : ""}` : `<h1>Aucune quête à faire ici</h1><p class="lis">Les petits points sont les meilleurs coins à fouiller.</p>`}
  ${H.length ? `<h2>En chemin</h2><ul class="ou-aller">${H.map(x => un("z:" + x.id, "m3", `<span class="im"><i class="mk">${x.but === "butin" ? obj(x.zones[0].ids[0]) : ic(x.zones[0].chance != null ? "boss" : "eliminer")}</i></span>`, x.but === "butin" ? `Trouver ${objet(x.zones[0].ids[0]).f === "cles" ? "la clé " : ""}${x.nom}` : `Tuer ${x.zones[0].chance != null ? "" : "des "}${x.nom}`, `Surtout ${nomDe(x.zones[0]).replace(/^Vers /, "vers ")}`)).join("")}</ul>` : ""}
  ${D.length ? `<h2 class="bleu">Par où sortir</h2><ul class="ou-aller dehors">${D.map(s => un("s:" + s.id, s === S1 ? "" : "second", `<span class="im">${ic("sortie")}</span>`, court(s.nom), etatCourt(s))).join("")}</ul>` : ""}`;
}
// D'abord ce que tu dois faire et pour qui, ensuite où, enfin ce qui est autour.
function ficheMission(a) {
  const l = taches(a), al = C.alertes(carte(), S.etat, a), cle = a.cles.map(g => g.find(k => S.etat.cles[k]) || g[0])[0], q = a.quetes[0];
  return `<div class="corps mission-raid"><h2>${l.length > 1 ? `Tes ${l.length} objectifs ici` : "Ton objectif ici"}</h2><ul class="buts-raid">${l.map(({ q, o }) => { const c = chose(o); return `<li>${tete(q.vendeur)}<p><b>${o.opt ? "Facultatif · " : ""}${e(geste(o))}</b><span>${e(q.nom)}</span></p>${c ? `<i>${obj(c)}${o.n > 1 ? `<small>×${o.n}</small>` : ""}</i>` : ""}</li>`; }).join("")}</ul>
  <div class="ou-raid"><i class="sol-vu" style="${vignette(S.carte, a, 48.8, 15, 130)}"></i><i style="${pointDans(S.carte, a, 48.8, 15, 130)}"></i><p>${li("lieu")}<b>${e(a.nom || nomDe(a))}</b>${a.etage ? e(a.etage) : ""}</p></div>
  ${l.length === 1 && l[0].o.ou ? `<p class="lis">${e(l[0].o.ou)}</p>` : ""}${cle ? `<div class="avec">${obj(cle)}<p>Prends <b>${e(objet(cle).c)}</b></p></div>` : ""}${cachettes(l)}${al.map(x => `<p class="alerte">${ic(x.t === "boss" ? "boss" : "mort")}${x.t === "boss" ? `${e(x.nom)} ici, ${pct(x.chance)}` : `Tu es mort ici ${x.n} fois`}</p>`).join("")}${butinPres(a)}</div>
  <div class="pied">${q ? `<button class="l-btn" data-a="photo-mission" data-v="${a.id}" data-q="${q.id}">${li("photo")}${q.photos?.length ? "Voir où c'est en photo" : "Voir l'aide"}</button>${focus() ? "" : `<button class="l-btn l-second" data-a="focus" data-v="${q.id}">Que cette quête</button>`}` : ""}</div>`;
}
function ficheCoin(l) { const chance = l.objets.filter(o => !courant(o)).slice(0, 5); return tete1({ ...l, nom: l.nom || nomDe(l) }, l.score ? pl(l.caisses,"contenant")+" à 35 m"+(l.manque.length?" · Accès écartés":"") : "Accès à vérifier") + `<div class="corps"><ul class="sac un-grand">${aRamasser(l).slice(0, 5).map(o => { const b = besoins(o).n; return `<li><button data-a="express-objet" data-v="${o}" class="${b ? "garde" : ""}">${obj(o)}<p><b>${nb(objet(o).p)}</b><span>${e(objet(o).c)}</span></p>${b ? `<i class="ruban">×${b}</i>` : ""}</button></li>`; }).join("")}</ul>${l.meubles.length ? `<ul class="meubles">${l.meubles.map(([n, q]) => `<li><b>${q}</b>${e(n)}</li>`).join("")}</ul>` : ""}${chance.length ? `<h3>Avec beaucoup de chance</h3><p class="lis">${chance.map(o => e(objet(o).c)).join(", ")}</p>` : ""}</div><div class="pied"><button class="l-btn" data-a="entrer" data-v="${l.i}">Voir chaque point</button></div>`; }
const ficheChasse = x => tete1({ ...x.zones[0], nom: x.nom }, x.but === "chasse" ? "Où les trouver" : "Où ça peut être posé") + `<div class="corps"><ul class="taches">${x.l.map(tache).join("")}</ul><h3>Les meilleurs coins</h3><ul class="ici">${coinsDe(x).slice(0, 5).map((z, i) => `<li><span>${e(nomDe(z))}<b>${motZone(x, z, i)}</b></span></li>`).join("")}</ul></div>${x.l[0].q && !focus() ? `<div class="pied"><button class="l-btn l-second" data-a="focus" data-v="${x.l[0].q.id}">Que cette quête</button></div>` : ""}`;
// ---------- Morceaux de fiche ----------
const mines = (c = "") => `<svg class="bornes" width="100%" height="100%">${carte().mines.map(m => aire(S.carte, m.zone, `mine ${c}`)).join("")}</svg>`;
// Deux points à quelques pas l'un de l'autre sont le même endroit : on ne montre que de vrais choix.
export const cachettes = l => { const o = l.map(x => x.o).find(o => o.lieux.filter(p => p.carte === S.carte).length > 1); if (!o) return ""; const p = o.lieux.filter(p => p.carte === S.carte).reduce((l, x) => l.some(y => C.dist(x, y) < 15) ? l : [...l, x], []); if (p.length < 2) return ""; return `<div class="cachettes"><h3>${p.length} endroits possibles</h3><ul>${p.slice(0, 3).map(x => `<li><i class="sol-vu" style="${vignette(S.carte, x, 15.6, 9.6, 90)}"></i><i style="${pointDans(S.carte, x, 15.6, 9.6, 90)}"></i></li>`).join("")}</ul></div>`; };
export const tete1 = (p, sus, bas) => `<div class="vue ${bas ? "bas" : ""}"><i style="${vignette(S.carte, p, 48.8, 20, 150)}"></i><p>${e(sus)}</p><h2>${e(p.nom || nomDe(p))}</h2></div>`, vide = t => `<div class="corps haut"><p class="rien">${t}</p></div>`;
const chose = o => o.balise || (["plantItem", "giveItem", "useItem", "findItem"].includes(o.type) ? o.objets[0] : null);
const tache = ({ q, o }) => { const c = chose(o); return `<li>${c ? `<span class="double">${obj(c)}${tete(q.vendeur)}</span>` : tete(q.vendeur)}<p><b>${o.opt ? "Facultatif · " : ""}${e(geste(o))}</b><span>${c && o.type !== "findItem" ? `Emporte ${o.n} ${e(o.auChoix ? "petit objet électronique" : objet(c).c)}. ` : ""}${e(o.ou || q.nom)}</span></p></li>`; };
export const ligneQuete = q => `<button class="ligne" data-a="voir-quete" data-v="${q.id}">${tete(q.vendeur)}<p><b>${e(q.nom)}</b><span>${S.an.statut[q.id] === "ouverte" ? "Quête en cours" : "Quête à venir"}</span></p></button>`;
export const behind = id => { const p = S.jeu.objets[id]?.porte; return p?.butin?.length || p?.sortie ? `<div class="derriere"><h3>Derrière la porte</h3><p>${p.sortie ? "Une sortie. " : ""}${e(p.butin.slice(0, 4).join(", ").replace(/^./, c => c.toUpperCase()))}</p></div>` : ""; };
// Les cartes du labo, LEDX et compagnie tombent si rarement qu'on ne les annonce pas comme du butin à ramasser.
const courant = id => { const o = objet(id); return !["cles", "armes"].includes(o.f) && o.p < 26e4 && !/keycard|access card/i.test(o.n); }; export const aRamasser = l => l.ecartes ? l.objets : l.objets.filter(courant).sort((a, b) => !!besoins(b).n - !!besoins(a).n || objet(b).p - objet(a).p);
export const butinPres = a => { const l = coins().map(c => ({ c, d: C.dist(c, a) })).sort((x, y) => x.d - y.d)[0]; if (!l || l.d > C.taille(carte()) * .07) return ""; return `<div class="pres"><h3>Butin à côté</h3><div>${aRamasser(l.c).slice(0, 5).map(o => `<button data-a="express-objet" data-v="${o}" title="${e(objet(o).n)}">${obj(o)}<b>${nb(objet(o).p)}</b></button>`).join("")}</div><button class="lien-table" data-a="spot" data-v="${l.c.i}">Fouiller ${e(l.c.nom || "ce coin")}, à ${Math.round(l.d)} m ›</button></div>`; };
const etatDe = s => S.etat.hostile && s.untar ? ["rouge", "mort", "Fermée pour toi, l'UNTAR te cherche"] : fermee(s) ? ["rouge", "mort", "Pas en groupe"] : s.untar ? ["bleu", "boss", "Tenue par l'UNTAR"] : sur(s) ? ["vert", "fait", "Toujours ouverte"] : ["jaune", "condition", s.courte || "À vérifier en jeu"];
const ligneSortie = (x, la) => `<li><button data-a="lieu" data-v="${x.id}" class="${fermee(x) ? "close" : ""}" ${la ? 'aria-current="true"' : ""}>${ic(fermee(x) ? "croix" : "sortie")}${e(court(x.nom))}<b>${e(x.untar ? x.courte.replace(/^UNTAR,? ?/, "") || "Gratuite" : sur(x) ? "Ouverte" : x.courte || "À vérifier")}</b></button></li>`;
export function ficheSortie(s, finale = false) {
  if (!s) return vide("Aucune sortie connue."); const mienne = route().sortie?.id === s.id, d = ici(), l = sorties(carte()).sort((a, b) => !!fermee(a) - !!fermee(b) || C.dist(a, d) - C.dist(b, d)), onu = l.filter(x => x.untar), [ton, i, t] = etatDe(s), autre = finale ? l.find(x => x !== s && !fermee(x) && x.untar !== s.untar) : null;
  const onuDit = onu.length ? `${bascule(S.etat.hostile, "L'UNTAR m'est hostile", `data-a="hostile" title="Ça arrive si tu tues quelqu'un sans leur radio, touches un soldat, ouvres une caisse UN ou passes un ruban."`)}${S.etat.hostile ? `<p class="lis">Leurs sorties te sont fermées jusqu'à la fin du raid.</p>` : ""}` : "";
  return tete1({ ...s, nom: finale || fermee(s) ? court(s.nom) : `Sors par ${court(s.nom)}` }, finale ? "Sors par ici" : mienne ? "La plus pratique" : "Autre sortie") + `<div class="corps"><p class="etat ${ton}">${ic(i)}${e(t)}</p>${s.condition && s.condition !== s.courte ? `<p class="lis">${e(s.condition)}.</p>` : s.untar && !S.etat.hostile ? `<p class="lis">Les soldats te laissent passer tant que tu restes neutre.</p>` : ""}${s.untar ? onuDit : ""}${autre ? `<h3>Si elle est fermée</h3><ul class="ici vertes">${ligneSortie(autre)}</ul>` : ""}
  ${finale ? "" : `${onu.length ? `<h3 class="bleu">Tenues par l'UNTAR</h3><ul class="ici onu">${onu.map(x => ligneSortie(x, x === s)).join("")}</ul>` : ""}<h3>${onu.length ? "Les autres" : "Toutes les sorties"}</h3><ul class="ici vertes">${l.filter(x => !x.untar).map(x => ligneSortie(x, x === s)).join("")}</ul>`}
  ${s.untar ? "" : onuDit}</div>
  ${finale ? `<div class="pied"><button class="l-btn" data-a="raid-fini">Raid fini</button></div>` : ""}`;
}
const ici = () => route().sortie || C.milieu(carte().apparitions);

// ---------- La phrase : où aller et quoi y faire, lisible en deux secondes. Tout le reste est dans le détail. ----------
export const lien = (a, v, t, plus = "") => `<button class="l-lien" data-a="${a}" data-v="${e(v)}" ${plus}>${t}</button>`, puis = (...l) => l.filter(Boolean).length ? `<div class="puis">${l.filter(Boolean).join("")}</div>` : "";
const suivant = l => { const i = l.findIndex(x => x.id === S.lieu[S.lentille]); return l.length > 1 ? l[(i + 1) % l.length] : null; };
const PHRASES = {
  guide: Filtres.phrase, route: Route.phrase, cachettes: Caches.phrase,
  quetes() {
    const c = choix(), f = focus(), l = points().map(a => ({ a, m: repere(a, route()) })).sort((x, y) => x.m.rang - y.m.rang), a = c.t === "a" ? c.x : l[0]?.a, autres = l.length - 1, tout = f && lien("focus", "", "Revoir toutes tes quêtes");
    if (c.t === "z" || c.t === "b" || c.t === "s") return { titre: c.t === "s" ? `Sors par ${court(c.x.nom)}` : c.t === "b" ? `Fouille ${nomDe(c.x)}` : `Cherche ${c.x.nom}`, dit: `<p class="${c.t === "s" ? "bleu" : ""}">${e(c.t === "s" ? etatCourt(c.x) : c.t === "b" ? pl(c.x.caisses || 0, "contenant") : `Surtout ${nomDe(c.x.zones[0]).replace(/^Vers /, "vers ")}`)}.</p>${puis(tout)}` };
    return a ? { titre: va(a.nom || nomDe(a)), dit: `<p>${e(quoiFaire(a))}.</p>${f ? `<p>Seulement pour ${e(f.nom)}.</p>` : autres > 0 ? `<p class="l-apres">${pl(autres, "autre endroit utile", "autres endroits utiles")} sur la carte.</p>` : ""}${puis(tout)}` } : { titre: "Aucune quête ici", dit: `<p>Les petits points sont les meilleurs coins à fouiller.</p>` };
  },
  butin: () => Points.precis() ? Points.phrase() : Ramasser.phrase(),
  boss() {
    const z = zones().find(z => z.id === S.lieu.boss), evite = S.etat.envies.boss === "eviter"; if (!z) return { titre: "Aucun boss ici", dit: carte().mines.length ? `<p>Évite les bords, en rouge : mines et tireurs.</p>` : "" };
    const autre = zones().find(x => x.b.nom !== z.b.nom && x.b.chance >= .1);
    return { titre: `${evite ? "Évite" : "Chasse"} ${z.b.nom}`, dit: `<p>${pct(z.b.chance)} de chances qu'il soit sur la carte${z.b.escorte ? `, avec ${pl(z.b.escorte, "garde")}` : ""}.</p>${puis(lien("envie", evite ? "chasser" : "eviter", evite ? "Je le chasse" : "Je l'évite"), autre && lien("lieu", autre.id, `Voir ${e(autre.b.nom)}`))}` };
  },
  cles() {
    const l = portes(), s = l.find(p => p.id === S.lieu.cles), n = suivant(l); if (!s) return { titre: "Pas de porte utile ici" };
    return { titre: s.k.aMoi ? va(nomDe(s)) : `Trouve la clé ${s.k.objet.court}`, dit: `<div class="l-gain">${obj(s.cle)}<p>${s.k.aMoi ? `Tu as la clé ${e(s.k.objet.court)}` : `Elle ouvre ${e(nomDe(s).replace(/^Vers /, "une porte vers "))}`}<br>${e(s.v.mot)}</p></div>${puis(s.k.aMoi ? "" : lien("ma-cle", s.cle, "Je l'ai trouvée"), n && lien("lieu", n.id, "Voir la suivante"))}` };
  },
  sorties() {
    const l = sorties(carte()), s = l.find(s => s.id === S.lieu.sorties) || route().sortie; if (!s) return { titre: "Aucune sortie connue" }; const non = fermee(s);
    return { titre: non ? `${court(s.nom)} est fermée` : `Sors par ${court(s.nom)}`, dit: `<p class="${non ? "rouge" : "bleu"}">${e(non ? etatDe(s)[2] : etatCourt(s))}.</p>${non ? "" : puis(lien("ma-sortie", s.id, S.sortie === s.id ? "Laisser choisir la sortie" : "Choisir cette sortie"))}${l.some(x => x.untar) ? puis(lien("hostile", "", S.etat.hostile ? "L'UNTAR me laisse passer" : "L'UNTAR m'est hostile", `title="Ça arrive si tu tues quelqu'un sans leur radio, touches un soldat, ouvres une caisse UN ou passes un ruban."`)) : ""}` };
  },
};
// ---------- L'écran ----------
export function rendre(p, neuf) {
  if (neuf) { p.innerHTML = `<div class="l-lieu r-raid"><section class="l-vue"><div id="terrain"></div></section><div class="l-texte"><section class="l-phrase" aria-live="polite"></section></div><aside class="l-detail" aria-label="Le détail" data-defile="raid"><button class="l-lien l-retour" data-a="detail">Fermer</button><div class="r-corps"><div class="titre-raid"></div><div class="outils-carte"></div><div class="guidage"></div><div class="liste-raid"></div><div class="r-fiche"></div></div><div class="outils-bas l-bas"></div></aside></div>`; M = new Carte($("#terrain")); M.gene = () => document.querySelectorAll("#pages.rail"); }
  const L = COUCHES[S.lentille] ? S.lentille : (S.lentille = "guide"), K = COUCHES[L], change = M.montrer(S.carte), tout = L === "quetes", ids = K.ids?.() || []; if (ids.length && !ids.includes(S.lieu[L])) S.lieu[L] = K.defaut?.() || ids[0]; if (tout && S.lieu.quetes && !choix().x) S.lieu.quetes = ""; p.dataset.l = p.firstElementChild.dataset.l = L;
  $(".liste-raid", p).hidden = !tout; if (tout) $(".liste-raid", p).innerHTML = liste();
  $(".guidage", p).innerHTML = L === "guide" ? Guide.barre() : "";
  $(".outils-bas", p).innerHTML = L === "guide" ? Guide.outils() : ""; $(".outils-carte", p).innerHTML = L === "butin" ? Points.outils() : L === "cachettes" ? Caches.outils() : ""; if (L === "butin") Points.charger(S.carte);
  $(".titre-raid", p).innerHTML = L === "guide" ? Guide.titre() : "";
  const h = K.fiche(), fil = $(".l-detail", p), cle = [L, S.carte, tout ? S.lieu.quetes : L === "guide" ? S.pres && S.arret : ""].join("|"), F = $(".r-fiche", p); F.className = "r-fiche" + (L === "butin" && !Points.precis() ? " r-liste" : L === "route" ? " r-route" : ""); F.innerHTML = h; F.hidden = !h; if (tout) $(".liste-raid", p).hidden = !!h; // une fiche prend la place de la liste
  dire();
  if (fil.dataset.cle !== cle) {
    fil.dataset.cle = cle; fil.dataset.defile = "raid" + cle;
    const a = L === "guide" && S.pres && $(".g-ligne [aria-current]", p);
    fil.scrollTop = a ? fil.scrollTop + a.getBoundingClientRect().top - fil.getBoundingClientRect().top - parseFloat(getComputedStyle(fil).paddingTop) - 60 : 0;
  }
  cadre(); M.el.dataset.c = L; M.etiquette = l => {
    const i=S.D.loot[S.carte]?.findIndex(x=>x.nom===C.nomLong(carte(),l));
    return i>=0 ? `<button data-a="secteur-butin" data-v="${S.carte}|${i}">${e(l.nom)}</button>` : e(l.nom);
  };
  M.lieux = L !== "guide" && L !== "route" ? carte().lieux : []; // chaque arrêt porte déjà le nom de son lieu
  if (neuf || change) recadrer(false); M.chemin = K.chemin?.() || []; M.poser(K.poses(), K.traits()); if (L === "guide") Guide.photo(); p.classList.toggle("approche", M.el.classList.toggle("rasante", L === "guide" && !!S.pres));
}
const dire = () => { const x = PHRASES[S.lentille](); $("#page .l-phrase").ariaLive = S.lentille === "guide" ? "off" : "polite"; $("#page .l-phrase").innerHTML = phrase({ ...x, actes: `${x.actes || ""}<button class="l-btn${S.lentille === "guide" ? "" : " l-second"}" data-a="raid-fini">Raid fini</button>` }); };
function cadre() { // en plus de ce que couvrent l'en-tête et la phrase : un peu d'air autour des repères
  const r = parseFloat(getComputedStyle(document.documentElement).fontSize), petit = $("#terrain").clientWidth < 140 * r; M.libre = [0, 0, petit && S.lentille !== "guide" ? 5 * r : 0, 0];
  M.petit = petit; M.air = (S.lentille === "guide" ? petit ? [3, 6, 3, 6] : [5, 12, 6, 16] : petit ? [7, 12, 4, 12] : S.lentille === "route" ? [8, 22, 7, 20] : [S.lentille === "butin" && !Points.precis() ? 16 : 7, 9, 6, 9]).map(v => v * r);
}
export const menu = () => S.lentille === "guide" ? [] : [["guide", "Retour au trajet"]], zonesDe = nom => zones().filter(z => z.b.nom === nom);
// De près : 170 mètres dans la hauteur libre, sans grossir l'image au-delà de sa finesse.
const zoomPres = () => Math.max(M.mini() * 1.28, Math.min(1.05, M.zone().h / (170 * parMetre(S.carte))));
export function recadrer(doux = true) { if (!M || S.page !== "raid") return; if (S.lentille === "guide") return S.pres && parcours()[S.arret] ? M.viser([parcours()[S.arret]], { max: zoomPres(), doux: doux && 8 }) : M.viser(Guide.couche.poses().filter(x => x.fixe || x.c.endsWith("peril")).map(x => x.p), { max: Math.min(1, M.mini() * 3.4), doux: doux && 8 }); if (S.lentille === "route") { const l = Route.couche.poses().filter(x => !x.c.endsWith("peril")); return l.length ? M.viser(l.map(x => x.p), { max: 1.1, doux: doux && 8 }) : M.viser([C.milieu(carte().sorties)], { max: M.mini(), doux }); } const c = choix(), l = S.lentille === "quetes" ? c.t === "z" && c.x ? coinsDe(c.x) : [...points(), ...ouvertes()] : S.lentille === "cachettes" ? Caches.cadre() : exact() ? Points.cadre() : COUCHES[S.lentille].poses().map(r => r.p); M.viser(l, { max: exact() ? 2.2 : S.lentille === "sorties" ? Math.min(1, M.mini() * 1.4) : 1, min: M.petit ? Math.min(1, M.zone().h * .9 / dimensions(S.carte).h) : 0, doux }); const m = centre(); if ((M.petit || S.lentille !== "quetes") && m) M.amener(m); } // fenêtre étroite : la carte remplit la hauteur, autour de ce qui compte
// Garde le zoom du joueur tant que le nouveau trajet tient à l'écran.
export function ajuster() {
  const z = M.zone();
  if (M.chemin.some(p => { const [x, y] = M.ecran(...M.place(p), M.v); return x < z.x + 20 || y < z.y + 20 || x > z.x + z.w - 20 || y > z.y + z.h - 20; })) recadrer();
}
export const approcher = p => p && M.viser([p], { max: zoomPres(), doux: 8 });
const centre = () => { const L = S.lentille; return L === "quetes" ? (c => c.t === "z" ? c.x?.zones[0] : c.x)(choix()) : L === "cachettes" ? Caches.centre() : L === "boss" ? zones().find(z => z.id === S.lieu.boss)?.z : L === "butin" ? Points.precis() ? Points.point() : null : L === "cles" ? portes().find(c => c.id === S.lieu.cles) : carte().sorties.find(s => s.id === (S.lieu.sorties || route().sortie?.id)); };
const cadrer = plus => { S.lieu = { ...S.lieu, point: null, etage: null, ...plus }; tout(); recadrer(); };
const exact = () => S.lentille === "butin" && Points.precis();
export const metre = () => parMetre(S.carte), retracer = () => { if (M) { M.svg.innerHTML = COUCHES[S.lentille].traits(); $("#page .r-fiche").innerHTML = COUCHES[S.lentille].fiche(); dire(); cadre(); } };
export const suivre = () => { tout(); const c = centre(); if (c) M.amener(c, exact() || S.lentille === "cachettes" ? 1.6 : .5); };
const nouvelle = () => { S.route = null; maj(); };
// ---------- Le raid est fini : le seul moment où tu touches à quelque chose ----------
function bilan() {
  const l = [...new Set([...S.plan.quetes, ...points().flatMap(a => a.quetes)])].concat(chasses().flatMap(x => x.l.map(y => y.q))).filter((q, i, t) => t.indexOf(q) === i).slice(0, 9);
  const etapes = [...new Map(S.plan.arrets.flatMap(a => a.taches.map(t => [t.o.id, t]))).values()];
  if (etapes.length && S.session) S.session.etapes ??= etapes;
  const partiel = (S.session?.etapes || etapes).filter(t => !S.etat.faites[t.q.id]);
  ouvrir(`<header><h2>Raid fini sur ${e(carte().nom)}</h2><button class="l-fermer" data-a="fermer" aria-label="Fermer">${ic("croix")}</button></header><div class="fin-raid"><h3>Prends une photo de Tasks ou de ton coffre</h3><button class="colle" data-a="mettre-a-jour">${li("photo")}<p><b>Mettre à jour</b><span>Tes quêtes ou ton coffre, je reconnais tout seul</span></p></button>${partiel.length ? `<h3>Étapes faites sans rendre la quête</h3><div class="partiel">${partiel.map(t => `<button data-a="partiel" data-v="${t.o.id}" aria-pressed="${!!S.etat.objectifs[t.o.id]}"><i class="l-coche">${li("ok")}</i>${e(geste(t.o))}</button>`).join("")}</div>` : ""}${l.length ? `<h3>Ou touche celles que tu as rendues</h3><ul class="lignes-releve">${l.map(q => `<li><button data-a="rendue" data-v="${q.id}" aria-label="${e(q.nom)}, je l'ai rendue">${tete(q.vendeur)}<b>${e(q.nom)}</b><i class="rond">${li("ok")}</i></button></li>`).join("")}</ul>` : ""}</div><footer><button class="l-btn l-blanc" data-a="sorti">Je suis sorti</button><button class="l-btn l-second" data-a="mourir">Je suis mort</button></footer>`);
}
function fin(issue, mort = null) {
  const fait = Object.keys(S.etat.faites).filter(id => S.etat.faites[id] && !S.session.faites.has(id));
  const paliers = Object.entries(S.etat.vendeurs).filter(([id,n]) => n > (S.session.niveaux[id] ?? 1)).map(([id,n]) => ({id,n}));
  const etapes = (S.session.etapes || []).filter(t => S.etat.objectifs[t.o.id] && !S.etat.faites[t.q.id]).map(t => geste(t.o));
  delete S.etat.preparation?.[S.carte];
  S.etat.raids.push({ carte: S.carte, debut: S.session.debut, fin: Date.now(), issue, fait, mort, paliers, etapes });
  $("#mot")?.classList.remove("la");
  Caches.remettre(); S.session = null; S.lieu = {}; S.etat.hostile = false;
  S.carte = null; S.sortie = null; S.arret = 0; S.departRaid = null; S.choisirDepart = S.pres = S.enRaid = S.pourRoute = false; S.remis = null; nouvelle();
  aller("butin", { tri: "coffre" }); // tu rentres avec un sac plein : quoi vendre, quoi garder
}
// Ne pas déplacer le marqueur sous le pointeur avant le deuxième clic.
let attente;
function pointer(b,a,simple) {
  if(!a?.taches?.length || !b?.closest(".rep,.ou-aller")) return simple();
  clearTimeout(attente?.timer);
  if(attente?.bouton===b) {
    attente=null;
    return aide(carte(),a,a.taches[0]);
  }
  attente={bouton:b,timer:setTimeout(()=>{
    attente=null;
    if(b.isConnected && S.page==="raid" && !$("#dessus").firstChild) simple();
  },300)};
}

function zoneButin(v) {
  const [id,i]=v.split("|"), zone=secteursDe(carte(id)).find(x=>x.i===+i);
  if (!zone) return;
  const l={...zone,objets:zone.objets.map(x=>x.id)};
  const portes=carte(id).serrures.filter(x=>(l.manque.includes(x.cle)||C.dist(x,l)<35) && S.jeu.objets[x.cle]?.wiki);
  const liens=uniq(portes,x=>x.cle).map(x=>({id:x.cle,...S.jeu.objets[x.cle]}));
  const wiki=Volet.present && liens.length>0;
  ouvrir(`<div class="zone-seule ${wiki?"fiche-photo":""}"><section class="fiche-gauche"><div class="fiche-corps">
    <h3>${e(carte(id).nom)} · Sur place</h3><h2>${e(l.nom)}</h2>
    <p class="lis">${pl(l.caisses,"contenant")} dans un rayon de 35 m · présence variable</p>
    ${l.ecartes.length?`<p class="lis">${pl(l.ecartes.length,"point écarté","points écartés")} dans le secteur, près des portes sans clé déclarée · ${e(l.manque.map(x=>objet(x).c).join(", "))}</p>`:""}
    <div class="contenants">${l.meubles.map(([nom,n])=>`<span>${e(nom)} ×${n}</span>`).join(" · ")}</div>
    ${liens.length?`<h3>Mes clés dans ce secteur</h3><div class="cles-secteur">${liens.map(x=>`<button data-a="cle-secteur" data-v="${v}|${x.id}" aria-pressed="${!!S.etat.cles[x.id]}">${S.etat.cles[x.id]?"✓":"+"} ${e(objet(x.id).c)}</button>`).join("")}</div>`:""}
    ${liens.length?`<h3>Portes à proximité</h3>${liens.map(x=>`<a class="porte-vue" href="${e(x.wiki)}#Behind_the_Lock" ${wiki?'data-dehors data-a="photo-porte"':""} target="_blank" rel="noopener">${obj(x.id)}<span>${e(x.fr || x.court)} ›<small>${e(x.porte?.butin?.join(", ") || "Voir le guide")} · ${S.etat.cles[x.id]?"Clé acquise":"Clé non déclarée"}</small></span></a>`).join("")}`:""}
    <h3>${l.objets.length?"Objets possibles":"Pas d’objet au sol à conseiller"}</h3>
    <div class="objets-vue">${aRamasser(l).slice(0,5).map(x=>`<button data-a="express-objet" data-v="${x}">${obj(x)}${e(objet(x).c)}</button>`).join("")}</div></div>
    <footer class="gestes">${S.carte===id?`<button class="l-btn" data-a="spot" data-v="${i}">Voir les points</button>`:""}<button class="l-btn l-second" data-a="fermer">Fermer</button></footer></section>
    ${wiki?`<section class="cote-wiki"><header>${e(l.nom)} · Guide en images</header><div class="page-wiki"><p></p></div></section>`:""}</div>`);
  if(wiki) Volet.integrer($("#dessus .cote-wiki"),liens[0].wiki+"#Behind_the_Lock");
}
export const actions = {
  "secteur-butin":zoneButin,
  "cle-secteur": v=>{
    const [id,i,cle]=v.split("|");
    actions["ma-cle"](cle);
    zoneButin(id+"|"+i);
  },
  "photo-porte":(_,b,ev)=>{ ev.preventDefault(); Volet.integrer($("#dessus .cote-wiki"),b.href); },
  partiel: v => { if (S.etat.objectifs[v]) delete S.etat.objectifs[v]; else S.etat.objectifs[v] = true; nouvelle(); tout(); bilan(); },
  "raid-fini": bilan, rendue: v => { finirVite(v); bilan(); }, hostile: () => { S.etat.hostile = !S.etat.hostile; if (carte().sorties.some(s => s.id === S.sortie && fermee(s))) S.sortie = null; nouvelle(); if (S.etat.hostile && sorties(carte()).find(s => s.id === S.lieu.sorties)?.untar) S.lieu.sorties = route().sortie?.id; suivre(); },
  "photo-mission": (v,b) => {
    const a=points().find(x=>x.id===v);
    if(a?.taches.length) aide(carte(),a,a.taches.find(x=>x.q.id===b.dataset.q)||a.taches[0]);
  },
  jalon: (v,b) => pointer(b,parcours()[+v],()=>{ S.arret = +v; S.tache = S.vuePhoto = 0; S.pres = S.plus = true; tout(); recadrer(); }),
  "ma-sortie": v => { S.sortie = S.sortie === v ? null : v; nouvelle(); actions.lentille("guide"); },
  "guide-quete": v => { const l = parcours(), a = l.map((x, i) => x.quetes.some(q => q.id === v) ? i : -1).filter(i => i >= 0); S.arret = S.pres && a.find(i => i > S.arret) || a[0]; S.tache = Math.max(0, taches(l[S.arret]).findIndex(t => t.q.id === v)); S.vuePhoto = 0; S.pres = S.plus = true; tout(); recadrer(); },
  "tache-vue": v => { S.tache = +v; S.vuePhoto = 0; tout(); },
  recentrer: () => { S.pres = S.plus = false; tout(); recadrer(); },
  "sortie-guide": v => { S.lieu.sorties = v; actions.lentille("sorties"); },
  lentille: v => { S.lentille = v; S.choisirDepart = S.pres = S.plus = false; history.replaceState(null, "", `#raid/${S.carte}/${v}`); tout(); recadrer(); }, danger: v => { S.lieu.boss = v; actions.lentille("boss"); },
  lieu: (v,b) => pointer(b,v.startsWith("a:") && points().find(a=>a.id===v.slice(2)),()=>{ S.lieu[S.lentille] = S.lentille === "quetes" && S.lieu.quetes === v ? "" : v; if (S.lentille === "quetes" && v) S.plus = true; if (S.lentille === "butin") return cadrer({ dedans: true, cherche: null }); suivre(); }),
  "avec-portes": () => cadrer({avecPortes:!S.lieu.avecPortes}),
  spot: v => { fermer(); S.lieu={butin:"~"+v,dedans:true}; aller("raid",{lentille:"butin"}); recadrer(); },
  entrer: v => { S.lentille = "butin"; cadrer({ butin: "~" + v, dedans: true, cherche: null }); }, ensemble: () => cadrer({ avecPortes:false, dedans: false, type: null, cherche: null }), sorte: v => cadrer({ type: S.lieu.type === v ? null : v }), "etage-butin": v => { S.lieu.etage = v == null ? null : v === "sol" ? "" : v; S.lieu.point = null; tout(); },
  "point-butin": v => { S.lieu.point = S.lieu.point === v ? null : v; S.plus = !!S.lieu.point; suivre(); $(".l-detail").scrollTop = 0; }, chercher: v => { const [c, id] = v.split("|"); if (S.carte !== c) versCarte(c); S.lieu = { cherche: id }; aller("raid", { lentille: "butin" }); recadrer(); },
  envie: v => { S.etat.envies.boss = v; nouvelle(); suivre(); }, "ma-cle": v => { if (S.etat.cles[v]) delete S.etat.cles[v]; else S.etat.cles[v] = true; nouvelle(); tout(); },
  sorti: () => fin("sorti"), mourir: () => ouvrir(`<header><h2>Qui t'a eu ?</h2><button class="l-fermer" data-a="fermer" aria-label="Fermer">${ic("croix")}</button></header><ul class="causes">${CAUSES.map(([id, n, i]) => `<li><button data-a="mort" data-v="${id}">${ic(i)}<b>${n}</b></button></li>`).join("")}</ul>`), mort: v => { fermer(); fin("mort", { cause: v }); },
};
