// Tout ce que tu pourrais faire ce soir, carte par carte : ce que ça rapporte, la chance d'y arriver, et de quoi l'écrire à l'écran.
import * as C from "../cerveau.js"; import { S, objet, tete, vendeur, carte, pic } from "./demo.js";
import { connue, interet, prioritaire } from "./quetes.js"; import { quetesDe } from "./liste.js"; import { donneurs } from "./valider.js"; import { etapes as histoire } from "./missions.js"; import { argent, partDe, resume, rond10, routes, vautLeRaid } from "./route.js"; import { vraisBoss } from "./raid.js"; import { chances } from "./guide.js"; import { acquise, chanceQuete } from "./choisir.js"; import { trouves } from "./coffre.js";
const CALME = { vert: 1, ambre: .85, rouge: .65 }, SURVIE = { vert: .7, ambre: .55, rouge: .4 }, PRIX = 1.6e-5, VISITE = 8000; // PRIX : cent mille roubles valent une petite quête
const SEULES = /Punisher|Tarkov Shooter/; // depuis la version 1.1.0, le jeu ne compte pas ces quêtes en groupe
export const boss = c => vraisBoss(c).filter(b => b.chance >= .15).sort((a, b) => b.chance - a.chance), danger = c => { const s = boss(c).reduce((s, b) => s + b.chance, 0); return s >= .55 ? "rouge" : s ? "ambre" : "vert"; };
// Ce qu'il faut payer avant de partir, et ce qu'il manquera pour rendre la quête sans pouvoir le trouver dans ce raid.
const cout = x => x.sac.reduce((s, y) => s + (y.etat === "achat" ? y.p || 0 : 0), 0);
const manquera = x => x.q.objectifs.some(o => o.type === "giveItem" && !o.opt && o.objets.length && !S.etat.objectifs[o.id] && !x.etapes.some(y => /^find/.test(y.o.type) && y.o.objets.includes(o.objets[0])) && o.objets.reduce((s, id) => s + (o.fir ? trouves(id) : S.etat.coffre.l[id] || 0), 0) < o.n);
function uneQuete(c, x, ton, G) {
  const seule = SEULES.test(x.q.en || x.q.nom), etapes = x.etapes.map(({ o }) => { const cible = C.cibleDe(o), b = cible === "boss" && c.boss.filter(b => o.cibles.includes(b.id) && b.zones.length).sort((a, b) => b.chance - a.chance)[0]; return { cible, b, o: { ...o, solo: seule, la: cible === "boss" ? b?.chance || 0 : 1 } }; });
  return { q: x.q, x, seule, etapes, boss: etapes.find(y => y.b)?.b, finit: !manquera(x) && C.restants(x.q, S.etat).every(o => o.opt || x.etapes.some(t => t.o.id === o.id)), /* tout ce qu'il reste à faire en raid est sur cette carte */ p: chanceQuete(etapes, ton, G), v: (1 + Math.min(7, prioritaire(x.q))) * (manquera(x) ? .5 : 1) - PRIX * cout(x), cout: cout(x) };
}
export function idees() {
  const G = !!S.etat.groupe, out = [], H = histoire(), usd = S.etat.argent?.usd || 0, vers = donneurs().map(id => ({ id, k: C.chemin(S.jeu, S.etat, S.an, id) })).filter(x => x.k?.ok && x.k.n), M = argent().la;
  for (const c of S.jeu.cartes.filter(connue)) {
    const ton = danger(c), l = quetesDe(c).filter(x => x.prete).map(x => uneQuete(c, x, ton, G)).filter(y => y.p > 0 && y.v > .5 && !(G && y.seule)), plus = pris => l.filter(y => !pris.includes(y) && y.x.arrets.length && !y.boss).sort((a, b) => b.v * b.p - a.v * a.p);
    const a = (id, genre, y) => out.push({ id, genre, c: c.id, ton, calme: CALME[ton], l: [], ...y, plus: plus(y.l || []) });
    for (const { id, k } of vers) { const la = l.filter(y => y.q.vendeur === id && k.qs.includes(y.q) && !y.boss && y.finit).sort((a, b) => b.p * b.q.rep - a.p * a.q.rep).slice(0, k.n); if (la.length) a("vendeur:" + id, "vendeur", { vendeur: id, niveau: k.pal.n, encore: k.n - la.length, l: la, v: 10 * la.length / k.n - PRIX * la.reduce((s, y) => s + y.cout, 0), p: la.reduce((s, y) => s + y.p, 0) / la.length }); }
    for (const y of l) if (y.boss) a("boss:" + y.boss.id, "boss", { boss: y.boss, l: [y], v: y.v + 1.5, p: y.p }); else a("quete:" + y.q.id, "quete", { l: [y], v: y.v, p: y.p });
    const h = H.find(y => y[3] === c.id), avant = h ? H.filter(y => y[1] === h[1] && !y[3]).map(y => y[2]) : []; if (h && !(avant.some(y => /\$/.test(y)) && usd < VISITE)) a("histoire:" + h[0], "histoire", { h, avant, v: S.etat.niveau < 15 ? 2 : 5, p: .6 });
    const m = M.find(m => m.c === c); if (m) a("argent:" + c.id, "argent", { m, v: Math.min(4, PRIX * m.l[0].gain) * (G ? .5 : 1) * (S.etat.niveau < 15 ? .6 : 1), p: SURVIE[ton] }); // en groupe, le butin se partage ; au début, tes quêtes rapportent plus
  }
  for (const r of routes().filter(x => vautLeRaid(x))) { const m = r.la[0], ton = danger(m.c); out.push({ id: "objet:" + r.id, genre: "objet", c: m.c.id, ton, calme: CALME[ton], r, m, l: [], v: 4, p: partDe(m), plus: [] }); }
  return out.map(x => ({ ...x, tirs: x.l.some(y => y.etapes.some(z => z.o.type === "shoot")), lieux: new Set([...x.l, ...x.plus.slice(0, 2)].flatMap(y => y.x.arrets)).size })); // à plusieurs : ce qui se tue ensemble, les endroits à se partager
}
// ---------- De l'idée à l'écran ----------
export const nomme = q => q.nom.replace(/ \[.*$/, "").replace(/^The (Survivalist|Huntsman) Path - /, "");
const petit = s => s.replace(/^./, m => m.toLowerCase()), et = l => l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : l[0] || "", gesteDe = y => y.x.etapes[0].o.fais || y.x.etapes[0].o.texte, lieu = y => y.x.arrets[0]?.nom || "";
const taille = id => objet(id).l * objet(id).h; // à prix égal, l'arme montée plutôt que sa carcasse
const modele = id => objet(id).c.split(" ")[0];
// Ce qu'un vendeur met en rayon à ce niveau, sans quête à finir : son plus gros rangement, sinon ses plus belles armes.
function rayon(v, n) {
  const l = Object.keys(S.C.objets).filter(id => S.C.objets[id][9] === "armes" || /\bcase$/i.test(S.C.objets[id][2])).flatMap(id => objet(id).achats.filter(a => a.v === v && a.n === n && !a.q).map(a => ({ id, p: a.p, boite: /\bcase$/i.test(objet(id).n) }))).sort((a, b) => b.boite - a.boite || b.p - a.p || taille(b.id) - taille(a.id)), un = l.filter((x, i) => l.findIndex(y => modele(y.id) === modele(x.id)) === i);
  return un[0]?.boite ? un.slice(0, 1) : un.slice(0, 3);
}
const OU = { "witness-mot": ["Dorms", "chambre 110"] }; // où se fait une étape de l'histoire : relevé sur le wiki
const siMeurs = l => { const oui = l.filter(y => acquise(y.etapes)), non = l.filter(y => !acquise(y.etapes)); return !non.length ? "Ce que tu as fait compte" : !oui.length ? "Tout est à refaire, sors vivant" : `${et(oui.map(y => nomme(y.q)))} compte${oui.length > 1 ? "nt" : ""}, pas le reste`; };
const reperes = l => l.flatMap(y => y.x.arrets.map(a => ({ x: a.x, y: a.y, z: a.z, nom: a.nom || nomme(y.q), sous: a.taches.find(t => t.q === y.q)?.o.fais || "" }))).filter((a, i, l) => a.x != null && l.findIndex(b => b.x === a.x && b.z === a.z) === i).slice(0, 5); // sans endroit à elle, la carte montre les quêtes qui avancent en même temps
export function decrire(x) {
  const c = carte(x.c), quetes = x.l.map(y => y.q.id), [un] = x.l, faire = x.l.slice(0, 2).map(gesteDe), base = { ...x, c, quetes, meurs: siMeurs(x.l), points: reperes(x.l).length ? reperes(x.l) : reperes(x.plus.slice(0, 2)) };
  if (x.genre === "vendeur") { const r = rayon(x.vendeur, x.niveau), tous = [...new Set(x.l.slice(0, 2).flatMap(y => y.x.etapes.map(z => z.o.fais || z.o.texte)))], vrais = tous.filter(s => !/^Sors/.test(s)), pas = (vrais.length ? vrais : tous).slice(0, 3); return { ...base, signe: tete(x.vendeur), gros: r[0]?.id, titre: x.encore ? `Rapproche ${vendeur(x.vendeur)} du niveau ${x.niveau}` : `Fais monter ${vendeur(x.vendeur)} au niveau ${x.niveau}`, fais: pas.map((s, i) => i ? petit(s) : s).join(", puis ") + ".", gagne: r.length ? ["Tu débloques", `${et(r.map(y => r[0].boite ? objet(y.id).n : modele(y.id)))} en vente`] : ["Tu avances", `${vendeur(x.vendeur)} niveau ${x.niveau}`] }; }
  if (x.genre === "boss") return { ...base, signe: pic(x.boss.portrait, "tete", x.boss.nom), titre: `Chasse ${x.boss.nom}`, fais: `Il est là ${chances(x.boss.chance)}, à ${[...new Set(x.boss.zones.map(z => C.nomLieu(c, z)))].slice(0, 2).join(" ou à ")}.`, points: x.boss.zones.map(z => ({ ...z, nom: C.nomLieu(c, z), sous: "" })).slice(0, 3), gagne: ["Pour ta quête", nomme(un.q)] };
  if (x.genre === "histoire") { const [nom, piece] = OU[x.h[0]] || []; return { ...base, signe: "", titre: `Avance l'histoire, ${x.h[1]}`, fais: [...x.avant, x.h[4]].map((s, i) => i ? petit(s) : s).join(", puis ") + (nom ? `, à ${nom}, ${piece}.` : "."), points: c.lieux.filter(l => l.nom === nom).slice(0, 1).map(l => ({ ...l, nom, sous: piece })), meurs: /vivant/.test(x.h[4]) ? "Tout est à refaire, sors vivant" : "Ce que tu as lu compte", gagne: ["Tu avances", `Chapitre ${x.h[1]}`] }; }
  if (x.genre === "argent") { const [m] = x.m.l; return { ...base, signe: "", gros: m.objets[0].id, but: "argent", titre: `Fouille ${m.nom}, environ ${rond10(m.gain)}`, fais: `Ouvre ses ${m.caisses} meilleures caisses.`, points: [{ ...m.p, nom: m.nom, sous: "" }], meurs: "Tu perds ton butin", gagne: ["Tu trouves", et(m.objets.slice(0, 3).map(y => objet(y.id).n))] }; }
  if (x.genre === "objet") { const r = resume(x.r, x.m), o = r.objet; return { ...base, signe: "", gros: o.id, but: x.r.id, titre: `Trouve ${o.n > 1 ? o.n + " " : ""}${objet(o.id).c}`, fais: `${r.arrets > 1 ? "Commence par" : "Fouille"} ${r.lieu}, ${r.chance} de chances.`, points: x.m.l.slice(0, 3).map(y => ({ ...y.p, nom: y.nom, sous: "" })), meurs: "Tu perds ton butin", gagne: ["Il te le faut pour", x.r.pour] }; }
  const dit = interet(un.q) || `${vendeur(un.q.vendeur)} avance`;
  return { ...base, signe: tete(un.q.vendeur), ...(/^Sors/.test(faire[0]) ? { titre: `Finis ${nomme(un.q)}`, fais: `${faire[0]}.` } : { titre: faire[0], fais: `Pour ${nomme(un.q)}${lieu(un) ? `, à ${lieu(un)}` : ""}.` }), gagne: [/^(Donne|\+|\d)/.test(dit) ? "Tu gagnes" : "Pourquoi elle", dit.replace(/^Donne /, "")] };
}
