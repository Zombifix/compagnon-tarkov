// Ce que tu peux faire avancer : chaque vendeur, puis l'histoire. Pour chacun, le raid qui te sert le plus. Aucun HTML ici : l'accueil l'écrit.
import * as C from "../cerveau.js"; import { S } from "./demo.js"; import { connue } from "./quetes.js"; import { donneurs } from "./valider.js"; import { etapes } from "./missions.js"; import { CALME, danger, enPlus, faisables } from "./idees.js";
const LIGNES = 3; // trois choses par raid au plus
export const carteDe = h => h[3] || h[5].lieu?.().carte; // où se joue une étape de l'histoire ; rien si elle se règle chez un vendeur
const utile = l => l.reduce((s, y) => s + y.v * y.p, 0), moyenne = l => l.reduce((s, y) => s + y.p, 0) / l.length;
export function vises() {
  const debut = S.etat.niveau < 15, HISTOIRE = (debut ? 2 : 5) * .6; // une étape de l'histoire vaut une bonne quête, et réussit six fois sur dix ; un débutant monte d'abord ses vendeurs
  const H = etapes().sort((a, b) => /^Sors/.test(a[4]) - /^Sors/.test(b[4])), cartes = S.jeu.cartes.filter(connue).map(c => { const ton = danger(c); return { c, ton, l: faisables(c, ton), h: H.filter(h => carteDe(h) === c.id) }; });
  // Une carte, ce que tu y fais d'abord, puis ce qui avance en même temps. Le danger pèse : à gain proche, la carte calme passe devant.
  // « choix » range les cartes d'un même vendeur : d'abord lui, l'histoire départage ; « note » compare les raids entre eux.
  const raid = ({ c, ton, l, h }, la, v) => { const pas = h.slice(0, Math.max(0, LIGNES - la.length)), plus = enPlus(l, la).slice(0, LIGNES - la.length - pas.length), avec = pas.length * HISTOIRE + .5 * utile(plus); return { c, ton, la, h: pas, plus, choix: v * (1 + .3 * pas.length) * CALME[ton], note: (v + avec) * CALME[ton] }; };
  const gens = donneurs().map(id => {
    const k = C.chemin(S.jeu, S.etat, S.an, id); if (!k) return null; const { pal } = k, jeune = S.etat.niveau < pal.niveau, x = { id, pal, jeune, pret: !pal.manque && !jeune /* il devrait déjà être monté : à vérifier en jeu */, n: k.n, assez: k.s >= pal.manque - .001, qs: k.qs }; if (x.pret) return x;
    const rep = l => l.reduce((s, q) => s + q.rep, 0), R = cartes.map(y => { const la = []; for (const z of y.l.filter(z => z.q.vendeur === id && k.qs.includes(z.q) && !z.boss && z.finit).sort((a, b) => b.p * b.q.rep - a.p * a.q.rep)) if (la.length < LIGNES && (!la.length || rep(la.map(z => z.q)) < pal.manque - .001)) la.push(z); return la.length && raid(y, la, 10 * Math.min(1, pal.manque ? rep(la.map(z => z.q)) / pal.manque : .5) * moyenne(la)); }).filter(Boolean), r = R.sort((a, b) => b.choix - a.choix)[0]; if (!r) return x;
    // Ce qu'il restera à finir après ce raid, avec les quêtes qui rapportent le plus de réputation.
    const faites = r.la.map(y => y.q), suite = k.qs.filter(q => !faites.includes(q)).sort((a, b) => b.rep - a.rep); let s = rep(faites), encore = 0; while (s < pal.manque - .001 && encore < suite.length) s += suite[encore++].rep;
    const puis = encore && R.flatMap(y => y.la.filter(z => !faites.includes(z.q)).map(z => ({ c: y.c, y: z, note: z.p * z.q.rep * CALME[y.ton] }))).sort((a, b) => b.note - a.note)[0] || null;
    if (puis) r.plus = r.plus.slice(0, Math.max(0, LIGNES - 1 - r.la.length - r.h.length));
    return { ...x, n: r.la.length + encore, r, encore, puis, monte: x.assez && !jeune && !encore };
  }).filter(Boolean);
  // L'histoire : la carte où elle avance le plus, avec le vendeur qui y monte en même temps.
  const monte = c => gens.find(g => g.monte && g.r.c === c), h = H.length && { id: "histoire", etapes: H, n: H.length, r: cartes.filter(x => x.h.length).map(x => { const g = monte(x.c), r = raid({ ...x, h: [] }, [], 0), pas = x.h.slice(0, LIGNES), la = g ? g.r.la.slice(0, LIGNES - pas.length) : []; return { ...r, la, avec: g && la.length === g.r.la.length ? g : null, h: pas, plus: enPlus(x.l, la).slice(0, LIGNES - pas.length - la.length), note: (pas.length * HISTOIRE + (g ? 5 : 0)) * CALME[x.ton] }; }).sort((a, b) => b.note - a.note)[0] };
  // Le meilleur raid d'abord, l'histoire jamais loin, puis du plus proche au plus loin. Un vendeur à vérifier passe en dernier.
  const sortir = gens.filter(g => g.r && (g.monte || debut)).sort((a, b) => debut && (b.r.ton === "vert") - (a.r.ton === "vert") || b.r.note - a.r.note), tete = sortir[0], rang = g => g === h ? debut ? 4.5 : 1 : g === tete ? 0 : g.pret ? 6 : g.jeune ? 4 : g.assez ? 3 : 5;
  return [...gens, ...h ? [h] : []].sort((a, b) => rang(a) - rang(b) || a.n - b.n || (a.pal?.niveau || 0) - (b.pal?.niveau || 0));
}
