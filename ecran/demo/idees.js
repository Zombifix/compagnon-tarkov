// Tout ce que tu pourrais faire ce soir en plus de tes vendeurs et de l'histoire (viser.js) : ce que ça rapporte, la chance d'y arriver, et de quoi l'écrire à l'écran.
import * as C from "../cerveau.js"; import { S, objet, tete, vendeur, carte, pic } from "./demo.js";
import { connue, interet, prioritaire } from "./quetes.js"; import { quetesDe } from "./liste.js"; import { argent, partDe, resume, rond10, routes, vautLeRaid } from "./route.js"; import { vraisBoss } from "./raid.js"; import { chances } from "./guide.js"; import { acquise, chanceQuete } from "./choisir.js"; import { trouves } from "./coffre.js";
export const CALME = { vert: 1, ambre: .85, rouge: .65 }, SURVIE = { vert: .7, ambre: .55, rouge: .4 }, PRIX = 1.6e-5; // PRIX : cent mille roubles valent une petite quête
const SEULES = /Punisher|Tarkov Shooter/; // depuis la version 1.1.0, le jeu ne compte pas ces quêtes en groupe
export const boss = c => vraisBoss(c).filter(b => b.chance >= .15).sort((a, b) => b.chance - a.chance), danger = c => { const s = boss(c).reduce((s, b) => s + b.chance, 0); return s >= .55 ? "rouge" : s ? "ambre" : "vert"; };
// Ce qu'il faut payer avant de partir, et ce qu'il manquera pour rendre la quête sans pouvoir le trouver dans ce raid.
const cout = x => x.sac.reduce((s, y) => s + (y.etat === "achat" ? y.p || 0 : 0), 0);
const manquera = x => x.q.objectifs.some(o => o.type === "giveItem" && !o.opt && o.objets.length && !S.etat.objectifs[o.id] && !x.etapes.some(y => /^find/.test(y.o.type) && y.o.objets.includes(o.objets[0])) && o.objets.reduce((s, id) => s + (o.fir ? trouves(id) : S.etat.coffre.l[id] || 0), 0) < o.n);
function uneQuete(c, x, ton, G) {
  const seule = SEULES.test(x.q.en || x.q.nom), etapes = x.etapes.map(({ o }) => { const cible = C.cibleDe(o), b = cible === "boss" && c.boss.filter(b => o.cibles.includes(b.id) && b.zones.length).sort((a, b) => b.chance - a.chance)[0]; return { cible, b, o: { ...o, solo: seule, la: cible === "boss" ? b?.chance || 0 : 1 } }; });
  return { q: x.q, x, seule, etapes, boss: etapes.find(y => y.b)?.b, finit: !manquera(x) && C.restants(x.q, S.etat).every(o => o.opt || x.etapes.some(t => t.o.id === o.id)), /* tout ce qu'il reste à faire en raid est sur cette carte */ p: chanceQuete(etapes, ton, G), v: (1 + Math.min(7, prioritaire(x.q))) * (manquera(x) ? .5 : 1) - PRIX * cout(x), cout: cout(x) };
}
// Les quêtes de cette carte que tu peux faire ce soir, de la plus utile à la moins utile.
export const faisables = (c, ton = danger(c), G = !!S.etat.groupe) => quetesDe(c).filter(x => x.prete).map(x => uneQuete(c, x, ton, G)).filter(y => y.p > 0 && y.v > .5 && !(G && y.seule)).sort((a, b) => b.v * b.p - a.v * a.p);
export const enPlus = (l, pris) => l.filter(y => !pris.includes(y) && y.x.arrets.length && !y.boss);
export function idees() {
  const G = !!S.etat.groupe, out = [], M = argent().la;
  for (const c of S.jeu.cartes.filter(connue)) {
    const ton = danger(c), l = faisables(c, ton, G);
    const a = (id, genre, y) => out.push({ id, genre, c: c.id, ton, calme: CALME[ton], l: [], ...y, plus: enPlus(l, y.l || []) });
    for (const y of l) if (y.boss) a("boss:" + y.boss.id, "boss", { boss: y.boss, l: [y], v: y.v + 1.5, p: y.p }); else a("quete:" + y.q.id, "quete", { l: [y], v: y.v, p: y.p });
    const m = M.find(m => m.c === c); if (m) a("argent:" + c.id, "argent", { m, v: Math.min(4, PRIX * m.l[0].gain) * (G ? .5 : 1) * (S.etat.niveau < 15 ? .6 : 1), p: SURVIE[ton] }); // en groupe, le butin se partage ; au début, tes quêtes rapportent plus
  }
  for (const r of routes().filter(x => vautLeRaid(x))) { const m = r.la[0], ton = danger(m.c); out.push({ id: "objet:" + r.id, genre: "objet", c: m.c.id, ton, calme: CALME[ton], r, m, l: [], v: 4, p: partDe(m), plus: [] }); }
  return out.map(x => ({ ...x, tirs: x.l.some(y => y.etapes.some(z => z.o.type === "shoot")), lieux: new Set([...x.l, ...x.plus.slice(0, 2)].flatMap(y => y.x.arrets)).size })); // à plusieurs : ce qui se tue ensemble, les endroits à se partager
}
// ---------- De l'idée à l'écran ----------
export const nomme = q => q.nom.replace(/ \[.*$/, "").replace(/^The (Survivalist|Huntsman) Path - /, "");
export const petit = s => s.replace(/^./, m => m.toLowerCase()), et = l => l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : l[0] || "", gesteDe = y => y.x.etapes[0].o.fais || y.x.etapes[0].o.texte, lieu = y => y.x.arrets[0]?.nom || "";
const taille = id => objet(id).l * objet(id).h; // à prix égal, l'arme montée plutôt que sa carcasse
const modele = id => objet(id).c.split(" ")[0];
// Ce qu'un vendeur met en rayon à ce niveau, sans quête à finir : ses plus gros rangements, sinon ses plus belles armes.
export function rayon(v, n, max = 3) {
  const l = Object.keys(S.C.objets).filter(id => S.C.objets[id][9] === "armes" || /\bcase$/i.test(S.C.objets[id][2])).flatMap(id => objet(id).achats.filter(a => a.v === v && a.n === n && !a.q).map(a => ({ id, p: a.p, boite: /\bcase$/i.test(objet(id).n) }))).sort((a, b) => b.boite - a.boite || b.p - a.p || taille(b.id) - taille(a.id)), un = l.filter((x, i) => l.findIndex(y => modele(y.id) === modele(x.id)) === i);
  return (un[0]?.boite ? un.filter(x => x.boite) : un).slice(0, max).map(x => x.id);
}
export const siMeurs = l => { const oui = l.filter(y => acquise(y.etapes)), non = l.filter(y => !acquise(y.etapes)); return !non.length ? "Ce que tu as fait compte" : !oui.length ? "Tout est à refaire, sors vivant" : `${et(oui.map(y => nomme(y.q)))} compte${oui.length > 1 ? "nt" : ""}, pas le reste`; };
export function decrire(x) {
  const c = carte(x.c), quetes = x.l.map(y => y.q.id), [un] = x.l, faire = x.l.slice(0, 2).map(gesteDe), base = { ...x, c, quetes, meurs: siMeurs(x.l) };
  if (x.genre === "boss") return { ...base, signe: pic(x.boss.portrait, "tete", x.boss.nom), titre: `Chasse ${x.boss.nom}`, fais: `Il est là ${chances(x.boss.chance)}, à ${[...new Set(x.boss.zones.map(z => C.nomLieu(c, z)))].slice(0, 2).join(" ou à ")}.`, gagne: ["Pour ta quête", nomme(un.q)] };
  if (x.genre === "argent") { const [m] = x.m.l; return { ...base, signe: "", gros: m.objets[0].id, but: "argent", titre: `Fouille ${m.nom}, environ ${rond10(m.gain)}`, fais: `Ouvre ses ${m.caisses} meilleures caisses.`, meurs: "Tu perds ton butin", gagne: ["Tu trouves", et(m.objets.slice(0, 3).map(y => objet(y.id).n))] }; }
  if (x.genre === "objet") { const r = resume(x.r, x.m), o = r.objet; return { ...base, signe: "", gros: o.id, but: x.r.id, titre: `Trouve ${o.n > 1 ? o.n + " " : ""}${objet(o.id).c}`, fais: `${r.arrets > 1 ? "Commence par" : "Fouille"} ${r.lieu}, ${r.chance} de chances.`, meurs: "Tu perds ton butin", gagne: ["Il te le faut pour", x.r.pour] }; }
  const dit = interet(un.q) || `${vendeur(un.q.vendeur)} avance`;
  return { ...base, signe: tete(un.q.vendeur), ...(/^Sors/.test(faire[0]) ? { titre: `Finis ${nomme(un.q)}`, fais: `${faire[0]}.` } : { titre: faire[0], fais: `Pour ${nomme(un.q)}${lieu(un) ? `, à ${lieu(un)}` : ""}.` }), gagne: [/^(Donne|\+|\d)/.test(dit) ? "Tu gagnes" : "Pourquoi elle", dit.replace(/^Donne /, "")] };
}
