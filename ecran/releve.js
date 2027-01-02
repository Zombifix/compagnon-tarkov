// Ta progression, lue sur une capture de la page « Tasks » d'un vendeur : ce qui y est encore est en cours, ce qui n'y est plus est fini.
// Aucun accès à l'écran : le même fichier sert à la page et aux tests (app/test.mjs).
import * as C from "./cerveau.js";
const ROMAINS = { i: "1", ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8" };
const net = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ø/g, "0").replace(/\[[^\]]*\]/g, " ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\bpart (\w+)$/, (t, n) => `part ${ROMAINS[n] || n}`);
export function ecart(a, b, max = 99) { // combien de lettres diffèrent ; on s'arrête dès que c'est trop
  if (Math.abs(a.length - b.length) > max) return max + 1; let l = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const m = [i]; for (let j = 1; j <= b.length; j++) m[j] = Math.min(l[j] + 1, m[j - 1] + 1, l[j - 1] + (a[i - 1] !== b[j - 1])); if (Math.min(...m) > max) return max + 1; l = m; } return l[b.length];
}
// Le nom d'une ligne : la quête la plus proche, à une ou deux lettres mal lues près. Devant, l'icône est parfois prise pour une ou deux lettres.
function reconnaitre(t, noms) {
  const tout = net(t), l = [tout, tout.replace(/^\w{1,2} /, "")]; let mieux = null; if (tout.length < 4) return null;
  for (const [n, q] of noms) for (const x of l) { const max = Math.floor(Math.max(n.length, 5) / 6), d = x === n ? 0 : ecart(x, n, max); if (d <= max && (!mieux || d < mieux.d)) mieux = { d, q }; } return mieux?.q || null;
}
// Une page : ses lignes de texte (t, x, y, w, h, rouge), sa taille, et les niveaux lus sur les portraits.
export function lirePage(jeu, etat, { l, haut, niveaux = {} }) {
  // Windows coupe parfois un nom en deux au tiret : « Gunsmith » puis « - MP-133 ».
  const milieu = x => x.y + x.h / 2; l = [...l, ...l.flatMap(a => { const b = l.find(b => b !== a && b.x > a.x && b.x - a.x - a.w < 40 && Math.abs(milieu(b) - milieu(a)) < Math.max(a.h, b.h)); return b ? [{ ...a, t: a.t + " " + b.t, w: b.x + b.w - a.x }] : []; })];
  const noms = new Map(jeu.quetes.filter(q => q.camp === "Any" || q.camp === etat.camp).map(q => [net(q.nom), q])), liste = l.some(x => /LOYALTY LEVEL|Show (completed|locked)/i.test(x.t)), titre = l.find(x => /^LOYALTY LEVEL/i.test(x.t)), bord = liste && titre ? titre.x + titre.h * 12 : 1e9;
  const r = l.map(x => ({ x, q: reconnaitre(x.t, noms) })).filter(x => x.q && x.x.x < bord), compte = {}; for (const { q } of r) compte[q.vendeur] = (compte[q.vendeur] || 0) + 1;
  const vendeur = liste ? Object.entries(compte).sort((a, b) => b[1] - a[1])[0]?.[0] || null : null, vues = new Map(); for (const { q, x } of r) if (!vendeur || q.vendeur === vendeur) vues.set(q.id, !!x.rouge && vues.get(q.id) !== false);
  const ys = r.filter(x => x.q.vendeur === vendeur).map(x => x.x.y).sort((a, b) => a - b), rang = ys.length > 1 ? Math.min(...ys.slice(1).map((y, i) => y - ys[i]).filter(d => d > 8)) : haut * .065, version = l.find(x => /^\W*\d[.,]\d.*(PvP|PvE)/i.test(x.t))?.y || haut;
  const pct = {}; if (!liste) for (const { q, x } of r) { const p = l.find(p => /^\W*(\d{1,3}|[OØø]) ?%/.test(p.t) && p.x > x.x && Math.abs(p.y - x.y) < x.h * 2); if (p) pct[q.id] = Math.min(100, parseInt(p.t.replace(/^\D+(?=\d)/, "")) || 0); } // ton onglet Tasks dit aussi où tu en es
  const n = Math.max(0, ...l.map(x => +(x.t.match(/LOYALTY LEVEL ?([1-4])/i)?.[1] || 0))), niveau = l.map(x => x.t.match(/^LVL ?(\d{1,2})\b.*(spent|k \()/i)?.[1]).find(Boolean);
  return { vendeur, vues, suite: !!vendeur && ys.length > 0 && version - ys.at(-1) < rang * 1.05, ll: vendeur ? Math.max(n, niveaux[vendeur] || 0) : 0, niveaux, pct, niveau: +niveau || 0 };
}
// Le niveau de chaque vendeur, sur son portrait : on compte les barres du chiffre romain. Au-delà de trois, on ne devine pas.
export function lireNiveaux(jeu, l, px, W) {
  const N = Object.entries(jeu.vendeurs).map(([id, v]) => ({ id, x: l.find(x => x.t.trim() === v.nom) })).filter(v => v.x).map(v => ({ ...v, c: v.x.x + v.x.w / 2 })).sort((a, b) => a.c - b.c); if (N.length < 3) return {};
  const y = N[0].x.y, rangee = N.filter(v => Math.abs(v.x.y - y) < v.x.h * 2), ecarts = rangee.slice(1).map((v, i) => v.c - rangee[i].c).sort((a, b) => a - b), pas = ecarts[0], r = {}; if (!(pas > 40)) return {};
  for (const v of rangee) { const vus = [-.7, -.69, -.68, -.67, -.66].map(k => { const Y = Math.round(v.x.y + v.x.h / 2 + k * pas); let bars = 0, clair = 0, sombre = 0; for (let X = Math.round(v.c - pas * .415); X < v.c - pas * .262; X++) { const i = (Y * W + X) * 4, s = Math.min(px[i], px[i + 1], px[i + 2]); if (s > 175) { if (clair > 0 && sombre && sombre < pas * .06) bars++; clair++; sombre = 0; } else sombre++; } return clair > pas * .06 ? bars : 0; }).sort(); const n = vus[2]; if (n >= 1 && n <= 3 && vus.filter(x => x === n).length >= 3) r[v.id] = n; } return r;
}
const monter = (jeu, e, id, n) => { if (n <= C.niveauVendeur(jeu, e, id)) return false; C.passer(jeu, e, id, n); return true; };
// Les quêtes en cours d'un vendeur, cochées à la main, dans la forme d'une page lue en photo : les mêmes règles en déduisent les finies.
export const pageDe = l => ({ haut: 1e6, l: [{ t: "LOYALTY LEVEL", x: 0, y: 0, w: 900, h: 100 }, ...l.map((q, i) => ({ t: q.nom, x: 0, y: 200 + i * 40, w: 300, h: 20 }))] });
// ---------- L'arrivée d'un nouveau joueur : il touche les missions de sa liste, l'app en déduit le reste ----------
// « coches » : les missions dans sa liste. « avis » : ce qu'il a corrigé lui-même, 1 finie, 0 pas finie.
export const possible = (etat, q) => (q.camp === "Any" || q.camp === etat.camp) && q.niveau <= etat.niveau && !q.arena;
const parPalier = (a, b) => a.llq - b.llq || a.niveau - b.niveau || a.nom.localeCompare(b.nom, "en", { numeric: true });
export const missionsDe = (jeu, etat, v) => { const n = C.niveauVendeur(jeu, etat, v); return n ? jeu.quetes.filter(q => q.vendeur === v && q.ll === n && !q.saison && possible(etat, q)).sort(parPalier) : []; };
// Le jeu ouvre les missions d'un niveau par paliers : « llq » dit combien il faut en avoir fini. Celle d'un palier atteint est donc dans sa liste, ou finie.
export function deduire(jeu, etat, coches, avis = {}) {
  const T = new Set(coches), F = new Set(), Q = new Map(jeu.quetes.map(q => [q.id, q])), pas = id => T.has(id) || avis[id] === 0, avantDe = new Map(), chaine = q => { let l = avantDe.get(q.id); if (!l) avantDe.set(q.id, l = C.avantElle(jeu, { faites: {} }, q)); return l; };
  const clore = q => { if (!pas(q.id) && !chaine(q).some(x => pas(x.id))) { F.add(q.id); chaine(q).forEach(x => F.add(x.id)); } };
  for (const id of [...T, ...Object.keys(avis).filter(id => avis[id])]) { const q = Q.get(id); if (q) { if (!T.has(id)) F.add(id); chaine(q).forEach(x => pas(x.id) || F.add(x.id)); } }
  for (const v of Object.keys(jeu.vendeurs)) for (let n = C.niveauVendeur(jeu, etat, v), ll = 1; ll <= n; ll++) {
    const l = jeu.quetes.filter(q => q.vendeur === v && q.ll === ll && !q.saison && possible(etat, q)), haut = Math.max(-1, ...l.filter(q => T.has(q.id)).map(q => q.llq)); if (ll === n && haut < 0) continue; // rien touché à ce niveau : on ne devine pas
    for (const [llq, g] of [...Map.groupBy(l, q => q.llq)].sort((a, b) => a[0] - b[0])) { if (llq > haut && (ll === n || l.filter(q => F.has(q.id) && q.rep !== 0).length < llq)) break; g.forEach(clore); }
  }
  return F;
}
// Le premier état de l'app. Ce qui serait ouvert sans être dans sa liste attend : on ne le dit pas fini, on ne le propose pas non plus.
export function arriver(jeu, etat, coches, avis = {}) {
  const e = { ...structuredClone(etat), faites: {}, absentes: {}, forcees: {}, rep: { ...etat.rep } }, F = deduire(jeu, e, coches, avis); delete e.arrivee; for (const id of F) e.faites[id] = 1;
  for (const [v, { seuils }] of Object.entries(jeu.vendeurs)) { const n = C.niveauVendeur(jeu, e, v); if (n && seuils?.length) { e.rep[v] = C.reputation(jeu, e, v); C.borner(jeu, e, v); } }
  const T = new Set(coches), avant = C.analyser(jeu, e).statut; for (const id of T) if (avant[id] === "bloquee") e.forcees[id] = 1;
  if (T.size) { const an = C.analyser(jeu, e).statut; for (const q of jeu.quetes) if (an[q.id] === "ouverte" && !T.has(q.id) && !q.arena) e.absentes[q.id] = 1; }
  return e;
}
// Les restes : les missions des niveaux d'avant, et celles sans niveau que la suite de ses missions rend possibles.
export function restesDe(jeu, etat, v, coches, avis = {}) {
  const n = C.niveauVendeur(jeu, etat, v), ici = new Set(jeu.quetes.filter(q => q.vendeur === v && q.ll < n).map(q => q.id)), dehors = coches.filter(id => !ici.has(id)); // toucher une carte de cette liste ne la fait pas bouger
  const F = deduire(jeu, etat, dehors, Object.fromEntries(Object.entries(avis).filter(([id]) => !ici.has(id)))), T = new Set(coches), an = C.analyser(jeu, { ...etat, faites: Object.fromEntries([...F].map(id => [id, 1])), absentes: {}, forcees: {} }).statut, faites = Object.fromEntries([...F].map(id => [id, 1]));
  // Une suite sans niveau peut être entamée : on montre aussi les suivantes, tant que rien d'autre ne les bloque.
  const suite = q => { const l = C.avantElle(jeu, { faites }, q); return l.length && l.every(x => !x.ll && !x.saison && possible(etat, x) && (ici.has(x.id) || !T.has(x.id) && avis[x.id] !== 0)) && C.analyser(jeu, { ...etat, faites: { ...faites, ...Object.fromEntries(l.map(x => [x.id, 1])) }, absentes: {}, forcees: {} }).statut[q.id] === "ouverte"; };
  return jeu.quetes.filter(q => n && q.vendeur === v && possible(etat, q) && (q.saison || !q.ll ? T.has(q.id) || an[q.id] === "ouverte" || !q.saison && !F.has(q.id) && suite(q) : q.ll < n)).sort((a, b) => b.ll - a.ll || parPalier(b, a));
}
// Ce que la consigne du jeu veut dire, sans ses deux-points : « Trouve : 3 × Salewa en raid » devient « Trouve 3 Salewa en raid ».
export const consigne = t => String(t || "").replace(/^(\S+) : (?:(\d+) × )?/, (_, v, n) => `${v} ${n ? (+n).toLocaleString("fr-FR") + " " : ""}`);
// La couleur du fond à droite du nom : rouge sombre, la quête est verrouillée.
export const estRouge = (x, px, W, H) => { let r = 0, v = 0, n = 0; for (let Y = x.y; Y < x.y + x.h; Y += 3) for (let X = x.x + x.w + x.h; X < x.x + x.w + x.h * 3; X += 3) { const i = (Math.round(Y) * W + Math.round(X)) * 4; if (X >= W || Y >= H) continue; r += px[i]; v += px[i + 1]; n++; } return n > 0 && r / n > 20 && v / r < .5; };
// Le jeu propose une quête quand tu en as assez fini chez son vendeur, à son niveau. La voir prouve donc que celles d'avant, à ce niveau, sont passées : si elles ne sont plus dans ta liste, elles sont finies.
export function passees(jeu, etat, vues, vendeur = null) {
  const seuil = {}, sien = q => (!vendeur || q.vendeur === vendeur) && !q.saison && q.ll && (q.camp === "Any" || q.camp === etat.camp);
  for (const q of jeu.quetes) if (sien(q) && vues.has(q.id)) seuil[q.vendeur + q.ll] = Math.max(seuil[q.vendeur + q.ll] || 0, q.llq);
  return jeu.quetes.filter(q => sien(q) && !vues.has(q.id) && !etat.faites[q.id] && seuil[q.vendeur + q.ll] > 0 && q.llq <= seuil[q.vendeur + q.ll] && q.niveau <= etat.niveau && !q.avant.some(r => vues.has(r.id)));
}
// Deux captures qui se suivent ont une quête en commun. Sinon une ligne a pu passer entre les deux, et on ne finit rien sans l'avoir vue partir.
export function suivies(P) { const l = P.map(p => [...p.vues.keys()]).filter(v => v.length), la = new Set(l[0]); let reste = l.slice(1), n; do { n = reste.length; reste = reste.filter(v => { if (!v.some(id => la.has(id))) return true; v.forEach(id => la.add(id)); return false; }); } while (reste.length < n); return !reste.length; }
// Compare avec ce que l'app croyait. « pas » : les quêtes que tu dis ne pas avoir finies. Rend un nouvel état, l'ancien ne bouge pas.
// La page des quêtes, reconnue à ses mots ou au bandeau des vendeurs.
export const estTasks = p => p.l.some(x => /LOYALTY LEVEL|Show (completed|locked)/i.test(x.t)) || Object.keys(p.niveaux).length >= 5 || p.l.filter(x => /^active/i.test(x.t)).length > 1;
export function comparer(jeu, etat, pages, pas = {}) {
  const e = structuredClone(etat), r = { finies: [], nouvelles: [], reprises: [], vendeurs: [], niveau: 0, suite: null, vues: 0 }, P = pages.map(p => lirePage(jeu, e, p)), vues = new Map(), avant = { ...etat.vendeurs }; e.absentes ||= {}; e.forcees ||= {};
  for (const p of P) for (const [id, rouge] of p.vues) vues.set(id, rouge && vues.get(id) !== false); r.vues = vues.size; r.pages = P;
  for (const id of Object.keys(jeu.vendeurs)) C.borner(jeu, e, id); const repAvant = { ...e.rep };
  const n = Math.max(0, ...P.map(p => p.niveau)); if (n > e.niveau && n < 80) { e.niveau = n; r.niveau = n; }
  const sur = {}, prouver = (id, n) => { sur[id] = Math.max(sur[id] || 0, n); monter(jeu, e, id, n); }; // les niveaux que tes photos prouvent
  for (const p of P) { if (p.vendeur && p.ll) prouver(p.vendeur, p.ll); }
  const lus = Object.assign({}, ...P.map(p => p.niveaux)), Q = new Map(jeu.quetes.map(q => [q.id, q])), avantAn = C.analyser(jeu, etat).statut, clore = q => { if (e.faites[q.id] || vues.has(q.id) || pas[q.id]) return; C.finir(jeu, e, q); r.finies.push(q); }, serie = v => { for (const q of passees(jeu, e, vues, v)) [...C.avantElle(jeu, e, q), q].forEach(clore); };
  for (const [id, rouge] of vues) { // d'abord ce qui est à l'écran : ça prouve que tout ce qui précède est fini
    const q = Q.get(id); if (rouge) { if (avantAn[id] === "ouverte") e.absentes[id] = 1; continue; } if (e.faites[id]) { C.finir(jeu, e, q, -1); r.reprises.push(q); } const bloquee = avantAn[id] === "bloquee"; delete e.absentes[id];
    C.avantElle(jeu, e, q).forEach(clore); prouver(q.vendeur, Math.max(1, q.ll)); if (C.analyser(jeu, e).statut[id] === "bloquee") e.forcees[id] = 1; if (bloquee) r.nouvelles.push(q);
  }
  const parVendeur = Map.groupBy(P.filter(p => p.vendeur), p => p.vendeur); // puis ce qui n'y est plus
  // Ton propre onglet Tasks mélange les vendeurs : s'il montre l'essentiel de tes quêtes, tu l'as fait défiler en entier.
  const ouvertes = jeu.quetes.filter(q => avantAn[q.id] === "ouverte" && !q.arena), vuesOuvertes = [...vues].filter(([, rouge]) => !rouge).length, assez = !parVendeur.size && vuesOuvertes >= 10 && vuesOuvertes >= ouvertes.length * .7, tout = assez && suivies(P);
  if (!parVendeur.size && !tout && vuesOuvertes) r.reste = { vues: vuesOuvertes, sur: ouvertes.length, trou: assez };
  // Jamais vue, et rien ne l'a ouverte à part le niveau du vendeur : elle n'est pas finie, ton vendeur ne la propose pas encore.
  const partie = q => { const p = e.suiviTasks?.progression; return !vues.has(q.id) && (!p || q.id in p || q.llq > 0 || q.avant.length > 0); };
  if (tout) { for (const q of ouvertes) if (partie(q)) clore(q); serie(); }
  for (const [v, l] of parVendeur) { if (l.length === 1 && l[0].suite) { r.suite ||= v; continue; } for (const q of jeu.quetes) if (q.vendeur === v && avantAn[q.id] === "ouverte" && !q.arena && partie(q)) clore(q); serie(v); }
  // Une quête finie depuis longtemps peut déjà compter dans ta réputation : on ne dépasse pas ce que tes quêtes finies expliquent, et un niveau gagné par ce surplus repart. Ref en donne aussi par Arena.
  if (e.rep) for (const id of new Set([...r.finies, ...r.reprises].map(q => q.vendeur))) if (jeu.vendeurs[id]?.nom !== "Ref") {
    const a = repAvant[id] || 0, b = e.rep[id] || 0, s = jeu.vendeurs[id]?.seuils || [], min = Math.max(sur[id] || 0, C.niveauVendeur(jeu, etat, id)); e.rep[id] = +Math.min(Math.max(a, b), Math.max(Math.min(a, b), C.reputation(jeu, e, id))).toFixed(2);
    for (let n; (n = C.niveauVendeur(jeu, e, id)) > min && e.rep[id] < (s[n - 1]?.[1] || 0) - .001;) e.vendeurs[id] = n - 1;
  }
  for (const [id, k] of Object.entries(lus)) if (C.niveauVendeur(jeu, e, id) && !monter(jeu, e, id, k) && k < C.niveauVendeur(jeu, e, id)) e.vendeurs[id] = k; // le portrait du jeu a toujours raison
  const lue = v => tout || parVendeur.has(v) && (parVendeur.get(v).length > 1 || !parVendeur.get(v)[0].suite);
  // Aucune quête d'un niveau, alors qu'il en ouvre plusieurs d'un coup : tu n'as pas encore ce niveau, ta réputation était surestimée.
  for (const id of Object.keys(jeu.vendeurs)) for (let n; (n = C.niveauVendeur(jeu, e, id)) > 1 && lue(id) && !lus[id];) { const l = jeu.quetes.filter(q => q.vendeur === id && q.ll === n && !q.saison && (q.camp === "Any" || q.camp === e.camp)); if (l.some(q => vues.has(q.id) || e.faites[q.id]) || l.filter(q => !q.llq && !q.avant.length && q.niveau <= e.niveau).length < 2) break; e.vendeurs[id] = n - 1; }
  for (const id of Object.keys(jeu.vendeurs)) if (lus[id] || lue(id)) C.borner(jeu, e, id);
  for (const id of Object.keys(e.absentes)) if (lue(Q.get(id)?.vendeur) && !vues.has(id)) delete e.absentes[id];
  const an = C.analyser(jeu, e).statut; for (const q of jeu.quetes) if (lue(q.vendeur) && !q.arena && an[q.id] === "ouverte" && !vues.has(q.id) && !pas[q.id]) e.absentes[q.id] = 1; // ouverte pour l'app, mais pas dans ton jeu : elle attend, sans rien te demander
  for (const id of Object.keys(e.forcees)) { delete e.forcees[id]; if (vues.has(id) && !vues.get(id) && C.analyser(jeu, e).statut[id] === "bloquee") e.forcees[id] = 1; else if (!vues.has(id) && !e.faites[id] && !lue(Q.get(id)?.vendeur)) e.forcees[id] = 1; } // les séries expliquent presque toutes les quêtes : on ne garde que les autres
  if (e.suiviTasks?.progression && vues.size) { const p = e.suiviTasks.progression; for (const q of r.finies) delete p[q.id]; for (const [id, rouge] of vues) if (!rouge) p[id] = Math.max(...P.map(x => x.pct[id] ?? -1), p[id] ?? 0); e.suiviTasks.date = new Date().toISOString(); }
  for (const id of Object.keys(jeu.vendeurs)) { const a = avant[id] ?? C.niveauVendeur(jeu, etat, id), b = C.niveauVendeur(jeu, e, id); if (b !== a) r.vendeurs.push({ id, de: a, a: b }); } r.etat = e; return r;
}

// Les quêtes temporaires peuvent manquer au catalogue. Garder uniquement ce que
// le tableau Tasks montre, sans inventer de récompense ni de point sur la carte.
// Winter Drops 2027 : objectifs relevés sur Output Lag le 28/12/2026. À finir avant le 5 janvier 2027, 15 h 59 à Paris.
const HIVER = "Avant le 5 janvier, 15 h 59", CONNUES = {
  "Undesirable Elements [WINTER DROPS 2027]": [["Tue 30 Scavs avec une arme en 5.56", 30]],
  "Supply Disruptions [WINTER DROPS 2027]": [["Donne à Prapor 5 boîtes de balles en 5.45x39, 7.62x39 ou 7.62x54R. Ref en vend une pour 2 pièces GP", 5]],
  "Winter Stockpile [WINTER DROPS 2027]": [["Donne à Jaeger 5 conserves trouvées en raid. Garde tes petits pois pour Christmas Dinner", 5]],
  "Shortage [WINTER DROPS 2027]": [["Donne à Ragman 7 sacs à dos trouvés en raid, même les plus petits", 7]],
  "A Package for Good People [WINTER DROPS 2027]": [["Donne à Peacekeeper un G36 avec un viseur MRS, une poignée RVG noire et un silencieux Hybrid 46", 1, ["570fd721d2720bc5458b4596", "59fc48e086f77463b1118392", "59bffc1f86f77435b128b872", "59bffbb386f77435b379b9c2"]], ["Donne un casque UNTAR, à prendre sur un soldat déjà mort", 1], ["Donne un gilet UNTAR. Peacekeeper en vend au niveau 2", 1]],
};
export function completerCatalogue(jeu,etat) {
  for(const {id,nom,vendeur,carte} of etat.suiviTasks?.horsCatalogue || []) {
    if(!jeu.vendeurs[vendeur] || jeu.quetes.some(q=>q.id===id || q.nom===nom)) continue;
    const buts=CONNUES[nom] || [["Consulte le détail dans Tasks pour connaître l’objectif",1]];
    jeu.quetes.push({id,nom,en:nom,vendeur,niveau:0,camp:"Any",saison:true,rep:null,xp:0,
      avant:[],ll:1,llq:0,vendeurs:[],cles:[],photos:[],wiki:null,image:null,
      objectifs:buts.map(([fais,n,pieces],i)=>({id:id+"-tasks"+(i || ""),type:"releve",fais,texte:fais,ou:CONNUES[nom] ? HIVER : "Détail absent du catalogue",
        n,pieces,opt:false,cartes:carte?[carte]:[],lieux:[],cles:[],objets:[],cibles:[],nbObjets:0}))});
  }
}
