// Chaque capture est une page : le coffre, une caisse. Reprise, elle remplace ce qu'elle montrait. Défilée, elle prolonge sa page. Sinon elle s'ajoute.
import { estCoffre } from "./caisses.js";
const communs = (l, P) => { const n = {}; for (const c of P) n[c.id] = (n[c.id] || 0) + 1; return l.filter(c => n[c.id]-- > 0).length; }, part = (l, P) => communs(l, P) / Math.min(l.length, P.length);
// « vu » : ce que la photo montre en plus des objets, dans les colonnes et rangées de la page. « vides » : cases vues sans objet. « flous » : un objet est là, illisible. « autres » : une autre fenêtre est posée dessus. Une case absente de tout ça est cachée : on garde ce qu'on savait d'elle.
export const decaler = (vu, dc, dr) => vu && { ...vu, ...Object.fromEntries(["vides", "flous", "autres"].map(k => [k, vu[k].map(([c, r, ...t]) => [c + dc, r + dr, ...t])])) };
const casesDe = (c, r, w = 1, h = 1) => Array.from({ length: w * h }, (_, k) => `${c + k % w}|${r + Math.floor(k / w)}`), siennes = c => casesDe(c.col, c.rang, c.w, c.h);
// Les anciens objets que la photo ne contredit pas : ni remplacés, ni vus vides. Si la caisse a été rangée entre-temps, un objet retrouvé ailleurs ne compte pas deux fois.
export function gardes(P, l, vu) {
  const parti = new Set([...l.flatMap(siennes), ...vu.vides.map(([c, r]) => `${c}|${r}`)]), va = P.filter(c => siennes(c).some(k => parti.has(k))), reste = P.filter(c => !va.includes(c)), place = new Set(P.map(c => `${c.col}|${c.rang}|${c.id}`));
  if (l.filter(c => place.has(`${c.col}|${c.rang}|${c.id}`)).length >= l.length * .6) return reste;
  const n = {}; for (const c of l) n[c.id] = (n[c.id] || 0) + 1; for (const c of va) n[c.id]--; return reste.filter(c => !(n[c.id]-- > 0));
}
// Une fenêtre posée devant : au moins douze cases cachées d'un seul tenant. Un rectangle juste de la taille d'un objet est plutôt un objet que l'app ne sait pas lire, sauf si on voit une autre fenêtre dessus.
// Rend les cases cachées et l'endroit, ou null. « zone » : [colonnes, première rangée, dernière rangée exclue].
export function voile(l, vu, [L, de, a]) {
  const su = new Set([...l.flatMap(siennes), ...vu.vides.map(([c, r]) => `${c}|${r}`), ...vu.flous.flatMap(x => casesDe(...x))]), dessus = new Set(vu.autres.map(([c, r]) => `${c}|${r}`)), reste = new Set(); let cachees = [];
  for (let r = de; r < Math.min(a, vu.bas ?? a); r++) for (let c = 0; c < L; c++) if (!su.has(`${c}|${r}`)) reste.add(`${c}|${r}`);
  for (const k of reste) { reste.delete(k); const bloc = [k]; for (const b of bloc) { const [c, r] = b.split("|").map(Number); for (const v of [`${c + 1}|${r}`, `${c - 1}|${r}`, `${c}|${r + 1}`, `${c}|${r - 1}`]) if (reste.delete(v)) bloc.push(v); }
    const C = bloc.map(b => b.split("|").map(Number)), e = i => Math.max(...C.map(x => x[i])) - Math.min(...C.map(x => x[i])) + 1; if (bloc.length < 12 || bloc.length === e(0) * e(1) && Math.min(e(0), e(1)) < 3 && !bloc.some(b => dessus.has(b))) continue; cachees.push(...C); }
  if (!cachees.length) return null; const m = i => cachees.reduce((s, x) => s + x[i] + .5, 0) / cachees.length, x = m(0) / L - .5, y = (m(1) - de) / (a - de) - .5;
  return { cases: cachees, ou: Math.max(Math.abs(x), Math.abs(y)) < .12 ? "le milieu" : Math.abs(y) >= Math.abs(x) ? y < 0 ? "le haut" : "le bas" : x < 0 ? "la gauche" : "la droite" };
}
export function ajouter(avant, l, sinon = true, triee = true, vu = null) {
  const cle = c => `${c.col}|${c.rang}|${c.id}`, pages = Map.groupBy(avant, c => c.p || 0), bas = Math.max(...l.map(c => c.rang)); let mieux = null;
  for (const [p, P] of pages) {
    const A = new Set(P.map(cle)), fin = Math.max(...P.map(c => c.rang)), lues = P.some(c => c.coffre) && new Set(P.map(c => c.rang)); // un coffre lu en partie a des trous : seules ses rangées lues se comparent
    for (let d = -bas; d <= fin; d++) { const la = l.filter(c => c.rang + d >= 0 && c.rang + d <= fin && (!lues || lues.has(c.rang + d))), ok = la.filter(c => A.has(cle({ ...c, rang: c.rang + d }))).length; if (ok >= 4 && ok >= la.length * .6 && ok > (mieux?.ok || 0)) mieux = { p, d, ok }; }
  }
  if (!mieux && triee) for (const [p, P] of pages) { // la même caisse, triée entre-temps : les objets sont les mêmes, pas leur place
    const ok = communs(l, P); if (ok >= 8 && ok >= Math.max(l.length, P.length) * .75 && ok > (mieux?.ok || 0)) mieux = { p, d: 0, ok, tout: true };
  }
  if (!mieux && !sinon) return null;
  const p = mieux ? mieux.p : Math.max(-1, ...pages.keys()) + 1, d = mieux?.d || 0, page = vu && mieux ? gardes(pages.get(p), l.map(c => ({ ...c, rang: c.rang + d })), decaler(vu, 0, d)) : (pages.get(p) || []).filter(c => !mieux.tout && (c.rang < d || c.rang > d + bas)), fixe = pages.get(p)?.some(c => c.coffre), neuve = [...page, ...l.map(c => ({ ...c, rang: c.rang + d, ...fixe && { coffre: 1 } }))], haut = fixe ? 0 : Math.min(...neuve.map(c => c.rang)); // les rangées du coffre sont les vraies : elles ne bougent pas
  return [...avant.filter(c => (c.p || 0) !== p), ...neuve.map(c => ({ ...c, p, rang: c.rang - haut }))];
}
// Une photo du coffre sans sa barre : ses rangées se recoupent avec celles déjà lues. Elle s'y range, quel que soit le mot écrit au-dessus. Sinon null.
// « dc » : une icône du menu lue à gauche, ou une fenêtre posée devant, décale les colonnes.
export const auCoffre = (cases, l, vu = null) => raccorder(cases, l, vu, c => c.coffre, 10);
// La même chose pour une caisse dont une fenêtre cache le nom : ses objets sont à leur place, on sait laquelle c'est.
export function raccorder(cases, l, vu, bonne, large = LARGE) {
  const K = cases.filter(bonne); if (K.length) for (const dc of [0, -1, 1, 2, 3, 4, 5, 6]) { const m = l.map(c => ({ ...c, col: c.col + dc })).filter(c => c.col >= 0 && c.col + c.w <= large), r = m.length >= l.length * .8 && ajouter(K, m, false, false, decaler(vu, dc, 0)); if (r) return [...cases.filter(c => !bonne(c)), ...r]; }
  return null;
}
export const LARGE = 14; // la plus grande caisse du jeu : une grille plus large mélange plusieurs fenêtres
// Les mots de l'écran du jeu, toujours en capitales, ne sont pas des noms de caisse. Le 30/12, SEARCH et ACHIEVEMENTS, écrits au-dessus du coffre, en avaient fait trois fausses.
const JEU = new Set("OVERALL GEAR HEALTH CUSTOMIZATION SKILLS MAP TASKS ACHIEVEMENTS BACK SEARCH SORT TABLE STASH BACKPACK POUCH POCKETS RIG SPECIAL SLOTS SLING HOLSTER SHEATH QUICK USE EARPIECE HEADWEAR FACE COVER ARMBAND EYEWEAR DOGTAG TRADING SERVICES MAIN MENU HIDEOUT CHARACTER TRADERS FLEA MARKET BUILDS HANDBOOK MESSENGER SURVEY EXPANSIONS".split(" "));
export const duJeu = titre => titre.split(/[^\p{L}]+/u).some(m => JEU.has(m));
// Répare un relevé où ces mots ont servi de nom : la fausse caisse rejoint le coffre si elle s'y cale, sinon elle part, comme les restes sans nom qui la répètent. « noms » : ceux que tu as donnés, on n'y touche pas.
export function soigner(cases, titres = {}, noms = {}) {
  const pages = [...Map.groupBy(cases, c => c.p || 0)].filter(([p, P]) => !noms[p] && !P.some(c => c.coffre)), faux = pages.filter(([p]) => titres[p] && duJeu(titres[p])); if (!faux.length) return null;
  const ref = [...cases.filter(c => c.coffre), ...faux.flatMap(([, P]) => P)], restes = pages.filter(([p, P]) => !titres[p] && (Math.max(...P.map(c => c.col + c.w)) > LARGE || part(P, ref) >= .6)), partis = new Set([...faux, ...restes].map(([p]) => p));
  let l = cases.filter(c => !partis.has(c.p || 0)); for (const [, P] of faux) l = auCoffre(l, P) || (part(P, ref.filter(c => c.coffre)) < .5 ? [...l, ...P.map(c => ({ ...c, bout: 1 }))] : l); return l;
}
// L'étiquette que tu poses sur une caisse (« junk 1 ») : le jeu l'écrit en haut à gauche de son image, et le nom de la caisse reste en haut à droite.
const net = s => s.toLowerCase().replace(/(^|\s)[l|!i]$/, "$11").replace(/[^\p{L}\d]/gu, "");
// Le même nom, à une ou deux lettres mal lues près (« Doetaes » pour Dogtags). Un chiffre, lui, doit être le même : junk 1 n'est pas junk 2.
export function pareils(a, b) {
  a = net(a); b = net(b); if (a === b) return true; const chiffres = s => s.replace(/\D/g, ""), [x, y] = [a, b].map(s => s.replace(/\d/g, "")), court = Math.min(x.length, y.length); if (chiffres(a) !== chiffres(b) || court < 4) return false;
  let d = Array.from({ length: y.length + 1 }, (_, j) => j); for (let i = 1; i <= x.length; i++) { const n = [i]; for (let j = 1; j <= y.length; j++) n[j] = Math.min(d[j] + 1, n[j - 1] + 1, d[j - 1] + (x[i - 1] !== y[j - 1])); d = n; } return d[y.length] <= (court > 6 ? 2 : 1);
}
// Une étiquette sans le nom de la caisse, que le jeu écrit à côté. « devant » : il peut aussi être écrit avant, dans la fenêtre ouverte (« Junk junk 1 »). Rien d'autre que ce nom : pas d'étiquette.
export function sansNom(mots, nom, devant) {
  const k = nom.split(" ").length, dit = l => l.join(" "), long = mots.length > k; if (pareils(dit(mots), nom)) return "";
  const r = long && pareils(dit(mots.slice(-k)), nom) ? mots.slice(0, -k) : devant && long && pareils(dit(mots.slice(0, k)), nom) && /\p{L}/u.test(dit(mots.slice(k))) ? mots.slice(k) : mots; return dit(r).replace(/(^|\s)[l|!I]$/, "$11").replace(/^[^\p{L}\d]+/u, "").slice(0, 24);
}
// « mots » : [texte, x, y, largeur] lus dans la bande du haut, « pas » : la taille d'une case dans cette bande. L'étiquette part du bord gauche.
export function etiquette(mots, nom, pas) {
  const l = mots.filter(([t]) => /[\p{L}\d]/u.test(t)).sort((a, b) => a[1] - b[1]); if (!l.length || l[0][1] > pas * .5) return "";
  const s = [l[0][0]]; for (let i = 1; i < l.length && l[i][1] - l[i - 1][1] - l[i - 1][3] < pas * .5; i++) s.push(l[i][0]); return sansNom(s, nom);
}
// Le jeu écrit le nom de chaque caisse en haut de sa fenêtre : à une demi-case du bord gauche, un quart de case au-dessus des objets. Mesuré sur huit caisses. Le nom donne aussi la vraie première case, même vide.
// « objets » : tout ce qui est lu à l'écran. Un mot posé sur un objet est son étiquette, pas le nom d'une caisse.
// « tags » : les étiquettes déjà lues dans ton coffre, « genres » : les noms des caisses du jeu. Le titre est ton étiquette si la fenêtre la montre, où qu'elle soit sur la ligne.
export function titrer(g, mots, pas, objets = [], loin = 20, tags = [], genres = []) {
  const connu = (l, i) => tags.find(t => pareils(l.slice(i, i + t.split(" ").length).map(m => m[0]).join(" "), t));
  const c = g[0], X = c.x - c.col * pas, Y = c.y - c.rang * pas, pres = (v, max, t) => { const n = Math.round(v) + 0; return n >= 0 && n <= max && Math.abs(v - n) <= t ? n : -1; }; let mieux = null;
  for (const l of mots) for (let i = 0; i < l.length; i++) {
    const [t, x, y, , h] = l[i]; if (!/[\p{L}\d]/u.test(t)) continue; const tag = connu(l, i), dc = pres((X - x) / pas + .48, Math.min(13, loin), tag?.length > 2 ? .5 : .16), dr = pres((Y - y - h / 2) / pas - .24, loin, .13); if (dc < 0 || dr < 0 || objets.some(o => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h)) continue;
    const s = [t]; for (let j = i + 1; j < l.length && l[j][1] - l[j - 1][1] - l[j - 1][3] < pas * .3; j++) s.push(l[j][0]); if (!tag && duJeu(s.join(" "))) continue; if (!mieux || dr + dc < mieux.dr + mieux.dc) mieux = { titre: s.join(" "), dc, dr, s, x, y: y + h / 2 };
  }
  if (!mieux) return null; const { titre, dc, dr, s, x, y } = mieux, droite = Math.max(X + 4 * pas, ...g.map(c => c.x + (c.w || pas))), suite = mots.flat().filter(m => m[1] >= x - 1 && m[1] < droite && Math.abs(m[2] + m[4] / 2 - y) < pas * .13 && !objets.some(o => m[1] >= o.x && m[1] < o.x + o.w && m[2] >= o.y && m[2] < o.y + o.h)).sort((a, b) => a[1] - b[1]), lu = suite.map((_, i) => connu(suite, i)).find(Boolean), genre = genres.find(n => pareils(titre, n) || pareils(s.slice(0, n.split(" ").length).join(" "), n) || pareils(s.slice(-n.split(" ").length).join(" "), n)), seul = lu || genre && sansNom(s, genre, true);
  return { titre: seul || titre, dc, dr, ...seul && { tag: true }, ...genre && { genre } };
}
// Une caisse nommée : la page du même nom, tant que ses objets se ressemblent. Mesuré sur deux Junk : la même, un jour après, garde 80 % de ses objets ; l'autre en partage 42 %. Deux caisses du même nom restent deux, et une photo ne montre jamais deux fois la même.
// « max » : combien de caisses de ce nom on voit dans ton coffre, 0 si on ne sait pas. Au-delà, c'est forcément une des connues, vidée ou remplie autrement.
// « genre » : le nom du jeu (Junk) d'une caisse que tu viens d'étiqueter. Sa page d'avant, connue sous ce nom-là, prend l'étiquette. « pleins » : toutes tes caisses de ce genre sont déjà connues, c'est donc l'une d'elles.
export function nommee(avant, l, titre, titres, t, vu = null, max = 0, genre = "", pleins = false) {
  const dit = (p, nom) => titres[p] && pareils(titres[p], nom), vides = new Set(vu?.vides.map(([c, r]) => `${c}|${r}`)), pages = [...Map.groupBy(avant.filter(c => !c.coffre), c => c.p || 0)].map(([p, P]) => ({ p, P, n: l.length ? part(l, P) : 0, ok: communs(l, P), neuve: P.some(c => c.lu > t - FRAIS), videe: P.filter(c => siennes(c).some(k => vides.has(k))).length >= P.length * .5 })).filter(x => !x.P.some(c => c.lu === t)).sort((a, b) => b.n - a.n);
  const memes = pages.filter(x => dit(x.p, titre)), avants = genre ? pages.filter(x => dit(x.p, genre)) : [], sans = pages.filter(x => !titres[x.p] && x.ok >= 4 && x.n >= .5), connues = new Set(avant.map(c => c.p || 0).filter(p => dit(p, titre))).size;
  const la = memes.find(x => x.n >= .6) || memes.find(x => !x.neuve && (x.n >= .45 || x.videe)) || (max && connues >= max ? memes.find(x => !x.neuve) || memes[0] : null) || avants.find(x => x.n >= .6) || avants.find(x => !x.neuve && (x.n >= .45 || pleins)) || sans[0], p = la ? la.p : Math.max(-1, ...avant.map(c => c.p || 0)) + 1; if (vu && la && l.length < 4 && memes.filter(x => !x.neuve && x.n === la.n).length > 1) return null; // vide, et deux caisses portent ce nom : rien ne dit laquelle
  const page = [...la && vu ? gardes(la.P, l, vu) : [], ...l.map(c => ({ ...c, p }))];
  const doubles = new Set([p, ...sans.filter(x => communs(x.P, page) >= x.P.length * .8).map(x => x.p)]); return { p, cases: [...avant.filter(c => !doubles.has(c.p || 0)), ...page] };
}
// La même chose quand la barre a dit où tu en es : ces rangées remplacent les anciennes. Si tu as trié entre-temps, un objet retrouvé ici quitte son ancienne place au lieu de compter deux fois.
export const FRAIS = 9e5; // une série d'appuis : un quart d'heure
// Les photos du coffre prises juste avant sans sa barre : elles se rangent dedans si des rangées se recoupent, sinon elles restent à côté jusqu'à ce que tout soit relu. Les vieilles partent.
export const bouts = (cases, titres) => [...Map.groupBy(cases, c => c.p || 0)].filter(([k, P]) => !titres[k] && !P.some(c => c.coffre) && estCoffre(P));
export function placer(avant, l, v, t, titres = {}) {
  const B = bouts(avant, titres).filter(([, P]) => P[0].bout || avant.some(c => c.coffre) || Math.max(...P.map(c => c.rang + c.h)) < 15), k = new Set(B.map(([p]) => p)), r = poser(avant.filter(c => !k.has(c.p || 0)), l, v, t), recents = B.map(([, P]) => P).filter(P => P.some(c => c.lu > t - FRAIS)); let cases = r.cases;
  for (const P of recents) cases = ajouter(cases, P);
  return { pareil: r.pareil, cases: recents.length ? poser(cases, l, v, t).cases : cases };
}
function poser(avant, l, { rangs, de, a, vu }, t) {
  const pages = [...Map.groupBy(avant, c => c.p || 0)], p = pages.find(([, P]) => P.some(c => c.coffre))?.[0] ?? pages.find(([, P]) => Math.max(...P.map(c => c.col + c.w)) === 10 && Math.max(...P.map(c => c.rang + c.h)) > 14)?.[0] ?? Math.max(-1, ...pages.map(([k]) => k)) + 1;
  const page = avant.filter(c => (c.p || 0) === p), nues = vu && new Set(vu.vides.map(([c, r]) => `${c}|${r}`)), dans = c => (nues ? siennes(c).some(k => nues.has(k)) : c.rang >= de && c.rang + c.h <= a) || l.some(x => x.col < c.col + c.w && c.col < x.col + x.w && x.rang < c.rang + c.h && c.rang < x.rang + x.h), partis = page.filter(dans), cle = c => `${c.col}|${c.rang}|${c.id}`, A = new Set(partis.map(cle));
  const pareil = l.filter(c => A.has(cle(c))).length >= Math.max(l.length, partis.length) * .6; let reste = page.filter(c => !dans(c) && c.rang < rangs);
  if (!pareil) { const n = {}; for (const c of l) n[c.id] = (n[c.id] || 0) + 1; for (const c of partis) n[c.id]--; reste = reste.filter(c => t - (c.lu || 0) < FRAIS || !(n[c.id]-- > 0)); }
  return { pareil, cases: [...avant.filter(c => (c.p || 0) !== p), ...reste.map(c => ({ ...c, coffre: 1 })), ...l.map(c => ({ ...c, p, lu: t, coffre: 1 }))] };
}
// Un coffre de 72 rangées, lu en morceaux côte à côte : on coupe là où aucun objet n'est à cheval. Le haut pas encore lu ne s'affiche pas.
export function couper(l, max = 24) {
  const bas = Math.max(...l.map(c => c.rang + c.h)), out = [], premier = Math.min(...l.map(c => c.rang)); let haut = premier > 13 ? premier : 0;
  while (haut < bas) {
    let fin = bas - haut <= max * 1.25 ? bas : haut + max; const nette = f => f >= bas || !l.some(c => c.rang < f && c.rang + c.h > f);
    while (!nette(fin)) fin = fin - 1 > haut + max / 2 ? fin - 1 : bas;
    out.push({ l: l.filter(c => c.rang >= haut && c.rang < fin), haut, h: fin - haut }); haut = fin;
  }
  return out;
}
// La barre de défilement du jeu, à droite du coffre, dit où tu en es : première rangée visible et nombre de rangées. 17 : le jeu dessine la poignée un peu plus longue que la part visible.
export const barre = (im, g, pas) => chercher(im, g, pas) || chercher(im, g, pas, true);
// « terne » : la poignée change de teinte sous la souris. Au second passage, on la reconnaît à sa couleur unie posée sur le rail sombre, pas à sa clarté.
function chercher({ data, width, height }, g, pas, terne) {
  const unie = (x, y, v) => terne && v > 70 && [6, -6].some(s => y + s >= 0 && y + s < height && [0, 1, 2].every(a => Math.abs(data[((y + s) * width + x) * 3 + a] - data[(y * width + x) * 3 + a]) <= 8)) && [1, 2, 3, 4, 5, 6].some(d => Math.max(...data.subarray((y * width + x - d) * 3, (y * width + x - d) * 3 + 3)) < 24);
  const clair = (x, y) => { const i = (y * width + x) * 3, v = Math.min(data[i], data[i + 1], data[i + 2]); return v > 150 || unie(x, y, v) ? 1 : Math.max(data[i], data[i + 1], data[i + 2]) < 24 ? 0 : -1; };
  const droite = Math.max(...g.map(c => c.x)) + pas, milieu = Math.round((Math.min(...g.map(c => c.y)) + Math.max(...g.map(c => c.y)) + pas) / 2);
  // Une bulle d'aide du jeu peut passer devant la barre : on saute jusqu'à trois cases, si la barre et le trait gris qui la longe reprennent derrière.
  const longe = (x, y) => { for (let d = 1; d < pas / 8; d++) { const v = data[(y * width + x - d) * 3]; if (v > 60 && v < 130) return true; } return false; };
  const bout = (x, y, s) => { for (;;) { while (y + s >= 0 && y + s < height && clair(x, y + s) >= 0) y += s; let k = 2; const la = k => y + s * k > 0 && y + s * k < height && clair(x, y + s * k) >= 0 && longe(x, y + s * k); while (k < pas * 3 && ![0, .15, .3, .45, .6].every(f => la(k + Math.round(f * pas)))) k++; if (k >= pas * 3) return y; y += s * k; } };
  for (let x = Math.round(droite) + 2; x < Math.min(width, droite + pas * 6); x++) {
    let n = 0, y0; if (clair(x, milieu) < 0) continue; const a = bout(x, milieu, -1), b = bout(x, milieu, 1);
    const H = b - a + 1; if (H < pas * 6) continue; let morceaux = 0; for (let y = a; y <= b; y++) if (clair(x, y) > 0) { if (!n || clair(x, y - 1) <= 0) morceaux++; y0 ??= y; n++; }
    if (y0 - 3 > a && clair(x, y0 - 3) < 0 || y0 + n + 2 <= b && clair(x, y0 + n + 2) < 0) continue; // la bulle cache un bout de la poignée : la mesure serait fausse. Un bord adouci tient sur deux pixels
    if (morceaux !== 1 || n < pas / 2 || n > H * .9) continue;
    if (Math.abs((x - g[0].x) % pas - pas * .06) > pas * .06 || g.some(c => c.y < a - pas || c.y > b || x - c.x > pas * 10.2)) continue; // une caisse ouverte devant le coffre n'est pas le coffre
    const rangs = Math.round(H * H / (n - 17 * pas / 84) / pas); if (g.length < 10 && rangs < 28) continue; return { x, y: a, rangs, bas: b, haut: (y0 - a) / (H - n) * (rangs * pas - H) / pas, vues: H / pas };
  }
}
// Les photos prises à la suite, à moins de trois minutes l'une de l'autre, font une seule relecture : les premières comptent, même si elles ne montraient rien de neuf.
const PAUSE = 18e4;
export const suivre = (s, { de, a, luDe = de, luA = a, cachees = [] }, t) => { const d = s && t - s.t <= PAUSE ? s : { d: t, vues: [] }; return { d: d.d, t, vues: [...new Set([...d.vues, ...Array.from({ length: Math.max(0, luA - luDe) }, (_, i) => luDe + i).filter(r => !cachees.includes(r))])] }; };
export const debut = (cases, t) => [...new Set(cases.filter(c => c.coffre && c.lu <= t).map(c => c.lu))].sort((a, b) => b - a).reduce((d, x) => d - x <= PAUSE ? x : d, t);
// Une rangée est lue si la photo la montrait entière, ou si sept de ses dix cases ont été relues : un gros objet coupé par le bord en prend moins.
export function rangsLus(cases, { d, vues = [], sur }) {
  const n = Array(sur).fill(0); for (const c of cases) if (c.coffre && c.lu >= d) for (let r = c.rang; r < Math.min(sur, c.rang + c.h); r++) n[r] += c.w;
  return [...new Set([...vues, ...n.flatMap((x, r) => x >= 7 ? r : [])])].filter(r => r < sur).sort((a, b) => a - b);
}
// Trois rangées oubliées sur 72 ne valent pas une photo de plus. Sinon, dit quel morceau montrer.
export const manque = ({ vues, sur }) => { const la = new Set(vues), l = Array.from({ length: sur }, (_, i) => i).filter(i => !la.has(i)); return l.length <= 3 ? "" : ["le haut", "le milieu", "le bas"][Math.floor(l[l.length >> 1] / sur * 3)]; };
// Un objet coupé par le bord de l'écran n'est pas lu : les rangées qu'il occupe restent à relire, sauf tout en haut et tout en bas du coffre.
export function entieres(l, { rangs, de, a }) {
  const pris = new Set(l.flatMap(c => Array.from({ length: (c.slotsWide || 1) * (c.slotsHigh || 1) }, (_, k) => `${c.col + k % (c.slotsWide || 1)}|${c.rang + Math.floor(k / (c.slotsWide || 1))}`)));
  const coupees = (r, s) => Math.max(...Array.from({ length: 10 }, (_, col) => { let n = 0; while (n < 7 && !pris.has(`${col}|${r + n * s}`)) n++; return n; }));
  return { luDe: de > 0 ? Math.min(a, de + coupees(de, 1)) : 0, luA: a < rangs ? Math.max(de, a - coupees(a - 1, -1)) : a };
}
// Une capture de tout l'écran montre plusieurs grilles : le coffre, les caisses ouvertes par-dessus, ta poche. Chacune devient sa page ; moins de 10 objets, c'est ce que tu portes.
// Au bord d'une grille, une lecture faible est une icône du jeu ou un objet coupé par l'écran : elle décalerait toute la page.
// « vides » : les cases sans objet. Elles disent où est le coffre même quand il n'y reste presque rien.
// « flous » : les cases dont on voit le cadre sans reconnaître l'objet. Le résultat dit, pour chaque page, ce qui a été vu en plus des objets (« vus »).
export function grilles(l, pas, im, vides = [], flous = []) {
  const G = []; for (const c of [...l, ...vides]) { const g = G.find(([k]) => ["x", "y"].every(a => { const d = Math.abs(c[a] - k[a]) % pas; return Math.min(d, pas - d) <= pas * .06; })); g ? g.push(c) : G.push([c]); }
  const pareille = (c, k) => ["x", "y"].every(a => { const d = Math.abs(c[a] - k[a]) % pas; return Math.min(d, pas - d) <= pas * .06; });
  let coffre; const plein = g => g.filter(c => !vides.includes(c)), calee = g => g.filter(c => !c.faible), barres = new Map(G.filter(g => im && calee(g).length > 1).map(g => [g, barre(im, calee(g), pas)])); const haute = Math.max(...[...barres.values()].map(b => b?.vues || 0)); for (const [g, b] of barres) if (b && b.vues < haute) barres.set(g, undefined); // un seul coffre à l'écran : la barre la plus haute. Le bord d'une fenêtre peut ressembler à une autre
  const vraies = G.filter(g => barres.get(g) || plein(g).length >= 10), pose = (g, i) => {
    const B = barres.get(g), s = calee(g), x0 = Math.min(...s.map(c => c.x)), x1 = Math.max(...s.map(c => c.x)), net = [...s, ...g.filter(c => vides.includes(c) && !c.isolee)], y0 = Math.min(...net.map(c => c.y)), y1 = Math.max(...net.map(c => c.y + (c.height || pas))), b = s.length ? plein(g).filter(c => !c.faible || c.x >= x0 - pas / 2 && c.x <= x1 + pas / 2 && !(B ? c.y + pas > B.bas + 9 : c.y < y0 - pas / 2 || c.y > y1 - pas / 2)) : g, X = Math.min(...b.map(c => c.x)), Y = Math.min(...b.map(c => c.y));
    if (B) { const v = coffre = { rangs: B.rangs, de: Math.ceil(B.haut - .3), a: Math.floor(B.haut + B.vues + .15) }, situer = c => ({ col: 10 - Math.round((B.x - c.x) / pas), rang: Math.round((c.y - B.y) / pas + B.haut) }), l = b.map(c => ({ ...c, grille: i, coffre: v, ...situer(c) })); Object.assign(v, entieres([...l, ...g.filter(c => vides.includes(c)).map(c => ({ ...c, ...situer(c) }))], v)); return l; }
    return b.map(c => ({ ...c, grille: i, col: Math.round((c.x - X) / pas), rang: Math.round((c.y - Y) / pas) }));
  }, out = (vraies.length ? vraies : [l]).flatMap(pose), petites = vraies.length ? G.filter(g => !vraies.includes(g) && plein(g).length > 1).flatMap((g, i) => pose(plein(g), vraies.length + i)) : []; // une petite caisse ne compte que si son nom se lit
  // Une caisse vidée n'a plus d'objet pour la situer : ses cases vides la montrent encore.
  const nues = G.filter(g => im && !barres.get(g) && plein(g).length < 2 && g.length >= 12).map((g, i) => { const X = Math.min(...g.map(c => c.x)), Y = Math.min(...g.map(c => c.y)); return { x: X, y: Y, col: 0, rang: 0, grille: 1e3 + i, l: plein(g).map(c => ({ ...c, grille: 1e3 + i, col: Math.round((c.x - X) / pas), rang: Math.round((c.y - Y) / pas) })) }; });
  const ou = (c, o) => [Math.round((c.x - o.x) / pas) + o.col, Math.round((c.y - o.y) / pas) + o.rang], tous = [...out, ...petites], origines = [...[...Map.groupBy(tous, c => c.grille).values()].map(g => g[0]), ...nues];
  const vus = origines.map(o => ({ grille: o.grille, bas: im && Math.floor((im.height - o.y) / pas + .1) + o.rang, vides: vides.filter(c => !c.isolee && pareille(c, o)).map(c => ou(c, o)), flous: flous.filter(c => pareille(c, o)).map(c => [...ou(c, o), c.slotsWide, c.slotsHigh]), autres: tous.filter(c => !pareille(c, o)).map(c => ou({ x: c.x, y: c.y }, o)) }));
  return Object.assign(out, { coffre, petites, nues, vus });
}
// Ce qu'une photo montre : tes quêtes, ton coffre, les deux à la fois, ou rien de connu. « tasks » : la page des quêtes y est écrite. « plein » : tout l'écran a été pris, deux objets isolés n'y prouvent rien.
export const sorte = (tasks, data, plein) => tasks ? !data.erreur && (data.coffre || data.l.length >= 10) ? "deux" : "quetes" : !data.erreur && (data.coffre || data.petites.length || data.nues.length || data.l.length >= (plein ? 6 : 2)) ? "coffre" : "rien";
const SEULES = /^(F(?!12$)\d+|PrintScreen|Insert|Scrolllock|num\d)$/;
// Windows garde F12 pour lui.
// L'appui, écrit comme Electron l'attend. Rien si cette touche sert déjà à jouer ou à écrire : prise par l'app, elle ne répondrait plus dans le jeu.
export function appui({ key = "", code = "", ctrlKey, altKey, shiftKey, metaKey }) {
  const k = key === "ScrollLock" ? "Scrolllock" : /^Numpad\d$/.test(code) ? "num" + code.at(-1) : /^[a-z]$/i.test(key) ? key.toUpperCase() : key, avec = [ctrlKey && "Control", altKey && "Alt", shiftKey && "Shift"].filter(Boolean);
  if (metaKey || altKey && k === "F4" || !(SEULES.test(k) || /^[A-Z]$/.test(k) && avec.length > 1)) return null; return [...avec, k].join("+");
}
