// Quel raid proposer : toutes les idées passent par la même mesure, ce qu'elles rapportent multiplié par la chance d'y arriver.
// Aucun accès à l'écran : le même fichier sert à la page et aux tests.
const MIN = 6e4, JOUR = 864e5, SURVIE = { vert: .7, ambre: .55, rouge: .4 }; // des repères grossiers, jamais affichés : ils servent à ranger, pas à promettre
export const REPOS = 3, SOIR = 40 * MIN, RETOUR = 15 * MIN; // refusée : trois tours de repos. Un tour finit 40 min après son début, ou 15 min après « Préparer ce raid »
// La chance de réussir une étape. « acquis » : elle compte même si tu meurs juste après.
export function chanceEtape(o, cible, groupe) {
  const n = o.n || 1, aide = groupe && !o.solo ? 1.5 : 1, precis = o.arme?.length || /tête|distance|mètres|nuit|silenc/i.test((o.fais || "") + (o.ou || "")) ? .6 : 1;
  if (o.type === "shoot") return { p: Math.min(.95, (cible === "joueur" ? 2 : cible === "boss" ? .6 : 6) * precis * aide / n) * (o.la ?? 1), acquis: !/d'affilée|sans mourir/i.test(o.fais || "") };
  if (/^find/.test(o.type)) return { p: .85, acquis: false };
  if (o.type === "extract") return { p: 1, acquis: false };
  return { p: .9, acquis: true };
}
export const acquise = etapes => etapes.every(x => chanceEtape(x.o, x.cible).acquis);
// Une quête, ses étapes de cette carte : la moins probable commande.
export const chanceQuete = (etapes, ton, groupe) => etapes.length ? Math.min(...etapes.map(x => chanceEtape(x.o, x.cible, groupe).p)) * .95 ** (etapes.length - 1) * (acquise(etapes) ? .85 : SURVIE[ton]) : 0;
// Ce que l'app retient toute seule : ce qu'elle t'a montré, ce que tu as choisi, ce que tu as refusé. Rien à noter après un raid.
export function tourner(mem, t) { // un nouveau tour commence, ou le même continue
  if (mem?.t && t - mem.t < SOIR && !(mem.parti && t - mem.parti > RETOUR)) return mem;
  const n = (mem?.n || 0) + 1, idees = Object.fromEntries(Object.entries(mem?.idees || {}).filter(([, x]) => n - x.n < 12 && t - x.t < 7 * JOUR)); return { ...mem, n, t, parti: 0, idees };
}
const POIDS = { parti: .8, tete: .4, vu: .15 };
const retenir = (mem, id, quoi, t) => { const x = mem.idees?.[id] || {}, l = (x.l || []).filter(([n]) => n !== mem.n && mem.n - n < 6), p = Math.max(POIDS[quoi], ...(x.l || []).filter(([n]) => n === mem.n).map(y => y[1])); return { ...mem, idees: { ...mem.idees, [id]: { ...x, n: mem.n, t, l: [...l, [mem.n, p]] } } }; };
export const montrer = (mem, ids, t) => ids.reduce((m, id, i) => retenir(m, id, i ? "vu" : "tete", t), mem);
export const partir = (mem, id, t) => ({ ...retenir(mem, id, "parti", t), parti: t });
export const refuser = (mem, id, t) => { const m = retenir(mem, id, "vu", t); return { ...m, idees: { ...m.idees, [id]: { ...m.idees[id], non: mem.n, nonT: t } } }; };
// 1 quand l'idée est neuve, moins quand tu viens de la voir ou de la jouer, 0 quand elle se repose. Dans un même tour, rien ne bouge.
export function fraicheur(id, mem, t) {
  const m = mem?.idees?.[id]; if (!m) return 1; if (m.non != null && mem.n - m.non < REPOS && t - m.nonT < JOUR) return 0;
  return Math.max(0, 1 - (m.l || []).filter(([n]) => n < mem.n).reduce((s, [n, p]) => s + p * Math.max(0, 1 - (mem.n - n - 1) / 4), 0) * Math.max(0, 1 - (t - m.t) / (3 * JOUR)));
}
export const note = (x, mem, t) => (x.v * x.p + .5 * x.plus.slice(0, 2).reduce((s, y) => s + y.v * y.p, 0)) * fraicheur(x.id, mem, t);
// Trois rôles, trois cartes. Une place reste vide plutôt que mal remplie.
export function choisir(idees, mem, t, groupe) {
  const l = idees.map(x => ({ ...x, e: note(x, mem, t) })).filter(x => x.e > .3).sort((a, b) => b.e - a.e), out = []; if (!l.length) return out;
  const prendre = (role, part, ok = () => true, tri = (a, b) => b.e - a.e) => { const c = l.filter(x => !out.some(y => y.c === x.c || y.id === x.id) && x.e >= l[0].e * part && ok(x)), neuf = c.filter(x => !out.some(y => y.genre === x.genre)), x = (neuf.length ? neuf : c).sort(tri)[0]; if (x) out.push({ ...x, role }); };
  prendre("utile", 0);
  if (groupe) { prendre("chasse", 0, x => x.tirs); prendre("partage", 0, x => x.lieux >= 3 && !/boss|argent/.test(x.genre)); } else prendre("sur", .25, undefined, (a, b) => b.p * b.calme - a.p * a.calme || b.e - a.e);
  while (out.length < 3) { const n = out.length; prendre("autre", .15); if (out.length === n) break; } return out;
}
