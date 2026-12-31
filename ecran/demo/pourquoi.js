// Pourquoi faire ça plutôt qu'autre chose : ce qu'un raid rapporte, dit partout avec les mêmes mots et les mêmes images.
import { e, pl, ic } from "../outils.js"; import * as C from "../cerveau.js"; import { S, nb, obj, objet, pic, tete, vendeur } from "./demo.js"; import { gain, apres } from "./pages.js"; import { catalogue } from "./suite.js"; import { imp, image } from "./quetes.js";
const uniques = (l, f = x => x) => [...new Map(l.map(x => [f(x), x])).values()], roubles = l => l.reduce((s, q) => s + gain(q)[0], 0);
// Ce qu'un vendeur met en vente à ce niveau : une chose de chaque sorte, puis le reste.
export const nouveautes = (v, n, max = 4) => { const l = catalogue(v, n).map(x => x[1].filter(y => !y.a.q).sort((a, b) => (b.x.pen || b.x.c || b.a.p) - (a.x.pen || a.x.c || a.a.p))); return uniques([...apres().filter(x => x.m.v === v && x.m.n === n).map(x => x.id), ...[0, 1, 2].flatMap(i => l.map(x => x[i]).filter(Boolean)).map(y => y.x.id)]).slice(0, max); };
export const gagne = r => ({ argent: roubles(r.finies), xp: r.xp });
// Le petit mot à droite d'une mission : la meilleure raison, une seule.
export function pour(q, passe) {
  if (passe) return `<span class="gain or">${tete(q.vendeur)}<b>niveau ${passe.n + 1}</b></span>`; const l = imp(q)?.raisons || [], r = l.find(r => r.t === "objets") || l[0];
  if (!r) return gain(q)[0] ? `<span class="gain"><b>${nb(gain(q)[0])} ₽</b></span>` : ""; const o = r.t === "objets" ? r.l[0] : null;
  return o ? `<span class="gain">${obj(o.id)}<b>débloque ${e(objet(o.id).c)}</b></span>` : r.t === "palier" ? `<span class="gain">${tete(r.id)}<b>vers niveau ${r.n}</b></span>` : `<span class="gain">${ic("suivant")}<b>${r.t === "ouvre" ? `ouvre ${pl(r.l.length, "quête")}` : `suite de ${r.n}`}</b></span>`;
}
let memo = null; const garde = t => memo?.t === t ? memo : (memo = { t, b: C.apresRaid(S.jeu, S.etat, t) }); export const bilan = (t = S.tour) => garde(t).b;
// Les missions du raid en trois rangs. 1 : elles font passer un vendeur, ou comptent vraiment. 2 : elles se finissent ici et ouvrent la suite. 3 : le reste.
export function missions(r = S.tour) {
  if (garde(r).l) return memo.l; const b = bilan(r), m = new Map(); for (const a of r.arrets) for (const t of a.taches) { const x = m.get(t.q.id) || { q: t.q, o: t.o, arrets: [], n: new Set() }; if (!x.arrets.includes(a)) x.arrets.push(a); x.n.add(t.o.id); m.set(t.q.id, x); }
  const l = [...m.values()].map(x => { const i = imp(x.q), fin = b.finies.includes(x.q), passe = fin && b.vendeurs.find(v => v.passe && v.id === x.q.vendeur); return { ...x, passe, note: i?.note || 0, rang: passe || i?.rang === 2 ? 1 : fin && i?.raisons.length || i?.rang ? 2 : 3 }; });
  if (l.length && !l.some(x => x.rang === 1)) l.sort((a, b) => b.note - a.note)[0].rang = 1; l.sort((a, b) => a.rang - b.rang || !!b.passe - !!a.passe || b.note - a.note); memo.l = l; return l;
}
// Un arrêt sur la carte : l'objet de sa mission la plus utile, et sa taille dit si elle compte.
export function repere(a, r) {
  if (a.genre === "porte") return { rang: 3, h: `<i class="mk">${obj(a.cles[0][0])}</i>` }; if (a.genre === "boss") return { rang: 2, h: `<i class="mk">${pic(a.boss.portrait, "tete")}</i>` };
  const x = missions(r).find(x => x.arrets.some(y => y.id === a.id)), t = a.taches.find(t => t.q === x?.q) || a.taches[0]; return { rang: x?.rang || 3, h: `<i class="mk">${t ? image(t.o) : ic("reperer")}</i>` };
}
