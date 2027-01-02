// Le cerveau de l'app : quelles quêtes sont ouvertes, où aller, dans quel ordre, par où sortir.
// Aucune dépendance et aucun accès à l'écran : le même fichier sert à la page et aux tests (app/test.mjs).
export const etatVide = () => ({ v: 1, niveau: 1, camp: "USEC", vendeurs: {}, faites: {}, objectifs: {}, cles: {}, epingles: {}, plusTard: {}, fermees: {}, raids: [], raid: null, envies: { cles: true, boss: "eviter" } });
// Quelqu'un qui ouvre l'app pour la première fois : rien de fait, rien en poche, aucune station construite. « stations » : leurs identifiants.
export const etatNeuf = stations => ({ ...etatVide(), argent: { rub: 0, usd: 0, eur: 0 }, cartes: null, rep: {}, absentes: {}, sac: {}, groupe: false, budget: 1, lance: {}, retour: "soir", releve: null, cercle: { seuil: 4e5, passe: [], non: {}, libre: {} }, planque: Object.fromEntries(stations.map(id => [id, 0])), planqueVue: false, coffre: { l: {}, ex: false, doute: [], t: 0 } });

const HORS_RAID = new Set(["giveItem", "giveQuestItem", "buildWeapon", "traderLevel", "skill", "taskStatus", "traderStanding", "globalVariable", "dialogue", "sellItem", "arena"]);
const TARDIFS = ["Lightkeeper", "BTR Driver", "Ref"]; // vendeurs qui ne sont pas ouverts au départ
const ARRETS_MAX = 6, CHOISIS_MAX = 10, PORTES_MAX = 3;
// Poser des objets dans une grille de sac, comme dans le jeu : la première place libre, tourné si besoin. Rend la place de chacun, ou rien quand ça déborde.
export function poserDans(cols, cases, objets) {
  const pris = new Set(), libre = (x, y, l, h) => { for (let i = 0; i < l; i++) for (let j = 0; j < h; j++) if (x + i >= cols || (y + j) * cols + x + i >= cases || pris.has((y + j) * cols + x + i)) return false; return true; };
  return objets.map(({ l = 1, h = 1 }) => { for (const [a, b] of l === h ? [[l, h]] : [[l, h], [h, l]]) for (let n = 0; n < cases; n++) { const x = n % cols, y = Math.floor(n / cols); if (!libre(x, y, a, b)) continue; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) pris.add((y + j) * cols + x + i); return { x, y, l: a, h: b }; } return null; });
}
// La même chose dans un gilet fait de plusieurs poches [x, y, largeur, hauteur] : chaque objet va dans la plus petite poche qui le prend.
export function poserPoches(poches, objets) {
  const l = poches.map(([x, y, l, h]) => ({ x, y, l, n: l * h, dans: [] })).sort((a, b) => a.n - b.n);
  return objets.map(o => { for (const p of l) { const la = poserDans(p.l, p.n, [...p.dans, o]).at(-1); if (la) { p.dans.push(o); return { ...la, x: la.x + p.x, y: la.y + p.y }; } } return null; });
}
// « Balise la troisième ambulance, 1 sur 4 » : deux comptes qui se contredisent. Celui du jeu s'en va, celui du trajet reste.
export const sansRang = x => x.replace(/\b(l[ae]) (?:premi(?:er|ère)|second|(?:deux|trois|quatr|cinqu|six)ième) (\p{L})/iu, (_, a, b) => (/[aeiouyéèêh]/i.test(b) ? "l'" : `${a} `) + b);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- Quêtes ----------
// Le carburant d'une fabrication, en ₽ : seulement les heures de générateur qu'elle ajoute à ce qui tourne déjà. Les sanitaires marchent sans courant, l'énergie solaire divise par deux.
// 1 unité dure 12 min 38 s ; un jerrican en plastique, 60 unités, se revend 22 000 ₽. shortcut: un jerrican en métal revient presque deux fois moins cher, à distinguer si Zombifix dit lequel il brûle.
export const FUEL = 1740, SANITAIRES = "5d484fba654e7600691aadf7", SOLAIRE = "5d494a385b56502f18c98a0c";
export function carburant({ s, t }, { lance = {}, planque = {} }, la = Date.now()) {
  if (s === SANITAIRES) return 0;
  const allume = Math.max(0, ...Object.entries(lance).filter(([x]) => x !== s && x !== SANITAIRES).map(([, l]) => ((l?.fin ?? l) - la) / 1000));
  return Math.max(0, t - allume) / 3600 * FUEL * (planque[SOLAIRE] ? .5 : 1);
}
// Lancées en même temps, elles se partagent le générateur : le carburant ne se paie qu'une fois, pour la plus longue.
export const gainEnsemble = l => l.reduce((s, x) => s + x.gain + x.fuel, 0) - Math.max(0, ...l.map(x => x.fuel));
// Un vendeur paie mieux à chaque niveau (relevé le 28/12/2026) ; les prix du catalogue sont ceux du niveau 1.
const REPRISE = { Prapor: [.41, .43, .45, .47], Peacekeeper: [.41, .43, .45, .47], Ref: [.4, .45, .45, .5], Fence: [.25] };
export const reprise = (nom, n) => { const t = REPRISE[nom] || [.44, .46, .48, .5]; return (t[n - 1] || t[0]) / t[0]; };
export const niveauVendeur = (jeu, etat, id) => etat.vendeurs[id] ?? (TARDIFS.includes(jeu.vendeurs[id]?.nom) ? 0 : 1);
const compare = (a, sens, b) => sens === "<=" ? a <= b : sens === "==" ? a === b : a >= b;

export function analyser(jeu, etat) {
  const compte = {}; // quêtes finies par vendeur et par niveau de fidélité : c'est ce qui ouvre les suivantes. Celles de la saison ne comptent pas
  for (const q of jeu.quetes) if (etat.faites[q.id] && q.rep !== 0 && !q.saison) compte[q.vendeur + q.ll] = (compte[q.vendeur + q.ll] || 0) + 1;
  const statut = {}, manque = {};
  const ouverte = (q, pile = new Set()) => {
    if (statut[q.id]) return statut[q.id] !== "bloquee";
    if (etat.faites[q.id]) { statut[q.id] = "faite"; return true; }
    if (pile.has(q.id)) return false; pile.add(q.id);
    const m = []; if (etat.absentes?.[q.id]) m.push({ t: "absente" }); // son vendeur ne la propose pas chez toi, l'app ne sait pas pourquoi
    if (q.camp !== "Any" && q.camp !== etat.camp) m.push({ t: "camp", v: q.camp });
    if (q.niveau > etat.niveau) m.push({ t: "niveau", v: q.niveau });
    const nv = niveauVendeur(jeu, etat, q.vendeur);
    if (nv < Math.max(1, q.ll)) m.push({ t: "vendeur", id: q.vendeur, v: Math.max(1, q.ll) });
    if (q.llq > (compte[q.vendeur + q.ll] || 0)) m.push({ t: "compte", id: q.vendeur, ll: q.ll, v: q.llq - (compte[q.vendeur + q.ll] || 0) });
    for (const r of q.vendeurs) if (r.type === "level" && !compare(niveauVendeur(jeu, etat, r.id), r.sens, r.valeur) && !(r.id === q.vendeur && r.valeur <= q.ll)) m.push({ t: "vendeur", id: r.id, v: r.valeur });
    for (const r of q.vendeurs) if (r.type === "reputation" && !compare(etat.rep?.[r.id] || 0, r.sens, r.valeur)) m.push({ t: "rep", id: r.id, sens: r.sens, v: r.valeur });
    const autre = q.echoue?.find(id => etat.faites[id] && etat.faites[id] !== "ratee"); if (autre) m.push({ t: "exclue", id: autre }); // le jeu la fait échouer dès que l'autre est finie
    for (const r of q.avant) {
      const p = jeu.quetes.find(x => x.id === r.id); if (!p) continue; // retirée du jeu : elle ne bloque plus
      const ok = etat.faites[r.id] ? r.etats.some(e => e !== "failed") || etat.faites[r.id] === "ratee" : r.etats.includes("active") && ouverte(p, pile);
      if (!ok) m.push({ t: "quete", id: r.id });
    }
    if (etat.forcees?.[q.id] && !etat.absentes?.[q.id] && !m.some(x => x.t === "camp")) m.length = 0; // vue dans ton jeu : elle est ouverte, même si l'app ne sait pas pourquoi
    statut[q.id] = m.length ? "bloquee" : "ouverte"; manque[q.id] = m; return !m.length;
  };
  jeu.quetes.forEach(q => ouverte(q));
  const suites = {};
  for (const q of jeu.quetes) for (const r of q.avant) suites[r.id] = (suites[r.id] || 0) + 1;
  // Une quête vaut plus si elle en ouvre d'autres : directement, ou en faisant monter le compteur de son vendeur.
  const valeur = q => 1 + Math.min(1.5, .5 * (suites[q.id] || 0)) + (q.ll && jeu.quetes.some(x => x.vendeur === q.vendeur && x.ll === q.ll && x.llq > (compte[q.vendeur + q.ll] || 0)) ? .4 : 0) + (q.kappa ? .2 : 0) + (etat.epingles[q.id] ? 3 : 0);
  return { statut, manque, valeur, compte };
}
export const restants = (q, etat) => q.objectifs.filter(o => !etat.objectifs[o.id] && !HORS_RAID.has(o.type));
// Finir une quête : elle rapporte sa réputation, et le vendeur monte de niveau tout seul si elle suffit.
export const palier = (jeu, etat, id) => { const s = jeu.vendeurs[id]?.seuils || [], n = niveauVendeur(jeu, etat, id), but = s[n]; return n && but ? { n: n + 1, niveau: but[0], rep: but[1], manque: Math.max(0, +(but[1] - (etat.rep?.[id] || 0)).toFixed(2)) } : null; };
// Un vendeur que tu montes à la main : sa réputation suit, sinon le palier d'après serait faux.
export function passer(jeu, etat, id, n) { etat.vendeurs[id] = n; const s = jeu.vendeurs[id]?.seuils?.[n - 1]; if (etat.rep && s) etat.rep[id] = Math.max(etat.rep[id] || 0, s[1] || 0); }
// Ta réputation est déduite, jamais lue : celle de départ selon ton édition, plus tes quêtes finies.
export const reputation = (jeu, etat, id) => jeu.quetes.reduce((s, q) => s + (q.vendeur === id && etat.faites[q.id] && q.rep || 0), ["Standard", "Left Behind"].includes(etat.edition) ? 0 : .2);
// Un vendeur monte tout seul dès que ton niveau et ta réputation suffisent : s'il n'est pas monté, tu as moins que le palier d'après.
export function borner(jeu, etat, id) {
  const s = jeu.vendeurs[id]?.seuils, n = niveauVendeur(jeu, etat, id), bas = s?.[n - 1]?.[1] || 0, but = s?.[n]; if (!etat.rep || !n || !s) return;
  let r = Math.max(bas, etat.rep[id] || 0); if (but && but[1] > bas && etat.niveau >= but[0]) r = Math.min(r, but[1] - .01); etat.rep[id] = +r.toFixed(2);
}
export function finir(jeu, etat, q, sens = 1) {
  if (sens > 0 === !!etat.faites[q.id]) return; if (sens > 0) etat.faites[q.id] = 1; else delete etat.faites[q.id]; delete etat.absentes?.[q.id]; delete etat.forcees?.[q.id];
  if (!etat.rep || !q.rep) return; etat.rep[q.vendeur] = +((etat.rep[q.vendeur] || 0) + sens * q.rep).toFixed(2); const n0 = niveauVendeur(jeu, etat, q.vendeur), auto = etat.montees?.[q.id];
  if (sens > 0) { for (let p; (p = palier(jeu, etat, q.vendeur)) && !p.manque && etat.niveau >= p.niveau;) etat.vendeurs[q.vendeur] = p.n; if (etat.vendeurs[q.vendeur] > n0) (etat.montees ||= {})[q.id] = [n0, etat.vendeurs[q.vendeur]]; else if (auto) delete etat.montees[q.id]; }
  else if (auto) { if (n0 === auto[1]) etat.vendeurs[q.vendeur] = auto[0]; delete etat.montees[q.id]; } // décochée : le niveau qu'elle avait donné repart, pas celui que tu as réglé à la main
}
// Et si tu rendais ces quêtes ? Une copie de ta progression, la vraie ne bouge pas.
// Ce qui reste à faire, sans répéter « livre-le » après « trouve-le » : « rapporte » dit qu'il faudra repasser chez le vendeur.
export function resteAFaire(q, etat) {
  const vraies = q.objectifs.filter(o => !etat.objectifs[o.id]), double = o => q.objectifs.some(x => o.type === "giveQuestItem" ? x.type === "findQuestItem" : o.type === "giveItem" && x.type === "findItem" && x.objets[0] === o.objets[0]);
  const l = vraies.filter(o => !double(o)); return { l, rapporte: l.length < vraies.length };
}
// Les missions rangées par carte : chacune apparaît partout où une étape obligatoire se joue, avec ces étapes-là. « sans » : n'importe où, chez un vendeur, ou carte fermée.
const cartesDeLEtape = (o, etat) => HORS_RAID.has(o.type) ? [] : [...new Set(o.lieux?.length ? o.lieux.map(l => l.carte) : o.cartes || [])].filter(c => !etat.cartes || etat.cartes.includes(c));
export const ouAller = (o, etat, ici) => { const l = cartesDeLEtape(o, etat); return l.includes(ici) ? ici : l[0] || null; };
export function parCarte(jeu, etat, quetes) {
  const cartes = Object.fromEntries(jeu.cartes.map(c => [c.id, []])), sans = [], ferme = o => (o.cles || []).some(g => !g.some(k => etat.cles[k]));
  for (const q of quetes) {
    const m = {}; for (const o of resteAFaire(q, etat).l) if (!o.opt) for (const c of cartesDeLEtape(o, etat)) if (cartes[c]) (m[c] ||= []).push(o);
    for (const [c, l] of Object.entries(m)) cartes[c].push({ q, l: [...l.filter(o => !ferme(o)), ...l.filter(ferme)], bloquee: l.every(ferme) });
    if (!Object.keys(m).length) sans.push(q);
  }
  return { cartes, sans };
}
export function rendu(jeu, etat, l) { const e = { ...etat, faites: { ...etat.faites }, vendeurs: { ...etat.vendeurs }, rep: etat.rep && { ...etat.rep }, absentes: { ...etat.absentes }, forcees: { ...etat.forcees }, montees: { ...etat.montees } }; for (const q of l) finir(jeu, e, q); return e; }
// Le wiki aligne toutes les photos d'une quête : on range celles de chaque carte. Un nom de carte, ou l'ordre des étapes, dit où l'on est ; sinon la photo reste « ? ».
const MOTS = { "streets-of-tarkov": /streets/i, "the-lab": /the.?lab(?!yr)/i, "ground-zero": /ground.?zero|sandbox/i, woods: /wood(?!en)/i };
// Parmi les photos d'une quête, d'abord celle qui montre ce que cette étape te fait chercher ; le plan en dernier.
const mots = t => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z]{4,}/g)?.filter(m => !/^(tarkov|dans|avec|pour|celui|celle|trouve|repere|depose|localise|obten|depos|emplacement|lieu|sont)/.test(m)).map(m => m.slice(0, 6)) || [];
const RANGS = [/\b1re?\b|premi[eè]re?|\b1\b/i, /\b2e\b|deuxi[eè]me|seconde?\b|\b2\b/i, /\b3e\b|troisi[eè]me|\b3\b/i, /\b4e\b|quatri[eè]me|\b4\b/i];
export function photosPour(o, l) {
  const fais = mots(o.fais), but = new Set(fais), tout = new Set([...mots(o.texte), ...mots(o.ou)]), r = [o.fais, o.ou, o.texte].map(t => RANGS.find(x => x.test((t || "").replace(/\b\d+ /g, "")))).find(Boolean), objet = /^(find|plant)/.test(o.type);
  const note = p => { const t = p.l || p.brut || ""; if (/^Sur la carte/.test(t) || !t && /map\b|map[_.]/i.test(p.u)) return -9; if (!t) return -2;
    return mots(t).reduce((s, m) => s + (m === fais[0] ? 4 : but.has(m) ? 3 : tout.has(m) ? 1 : 0), 0) + (r?.test(t) ? 2 : 0) + (objet && /emplacement|endroit où|planque/i.test(t) ? 1 : 0) - (/^Vue d'ensemble|^Chemin|^Porte|^Escalier/.test(t) ? 1 : 0); };
  return l.map(p => [note(p), p]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
export function photosParCarte(q) {
  const suite = q.objectifs.map(o => [...new Set(o.lieux.map(l => l.carte))]).filter(l => l.length === 1).map(l => l[0]).filter((c, i, l) => c !== l[i - 1]), cartes = [...new Set(q.objectifs.flatMap(o => o.lieux.map(l => l.carte)))];
  if (cartes.length < 2) return (q.photos || []).map(p => ({ p, carte: cartes[0] || "" })); const groupes = [];
  for (const p of q.photos || []) {
    const t = decodeURIComponent(p.u.split("/revision/")[0].split("/").pop()) + " " + (p.brut || p.l || ""), plan = /marked on map|map\b|map[_.]/i.test(t), nom = cartes.filter(c => (MOTS[c] || new RegExp(c, "i")).test(t)), g = groupes.at(-1);
    if (!g || plan && g.l.some(x => !x.plan)) groupes.push({ l: [{ p, plan, nom }], noms: new Set(nom) }); else { g.l.push({ p, plan, nom }); nom.forEach(c => g.noms.add(c)); }
  }
  const muets = groupes.filter(g => !g.noms.size), reste = cartes.filter(c => !groupes.some(g => g.noms.has(c)));
  return groupes.flatMap((g, i) => { const carte = g.noms.size === 1 ? [...g.noms][0] : g.noms.size ? "" : muets.length === 1 && reste.length === 1 ? reste[0] : groupes.length === suite.length ? suite[i] : ""; return g.l.map(({ p, nom }) => ({ p, carte: carte || (nom.length === 1 ? nom[0] : "") })); });
}
export const finie = (q, etat) => q.objectifs.every(o => o.opt || etat.objectifs[o.id] || HORS_RAID.has(o.type));

// ---------- Importance ----------
const horsPortee = (o, etat) => { const l = o.lieux.length ? o.lieux.map(x => x.carte) : o.cartes; return !!etat.cartes && l.length > 0 && !l.some(c => etat.cartes.includes(c)); };
// Le nombre d'étapes qu'une quête ouverte ne peut pas encore finir : une clé manque, ou la carte n'est pas débloquée.
const pareil = r => r.l.map(x => x.id).sort().join();
export const obstacles = (q, etat) => restants(q, etat).filter(o => !o.opt && (horsPortee(o, etat) || o.cles.some(g => !g.some(k => etat.cles[k])))).length;
// Les quêtes qui font passer un vendeur au niveau suivant, les plus simples d'abord : n suffisent si « ok ».
export function chemin(jeu, etat, an, id) {
  const pal = palier(jeu, etat, id); if (!pal) return null;
  const qs = jeu.quetes.filter(q => q.vendeur === id && an.statut[q.id] === "ouverte" && !etat.plusTard[q.id] && q.rep > 0).map(q => ({ q, o: obstacles(q, etat), r: restants(q, etat).filter(o => !o.opt).length })).sort((a, b) => a.o - b.o || b.q.rep - a.q.rep || a.r - b.r || an.valeur(b.q) - an.valeur(a.q)).map(x => x.q);
  let s = 0, n = 0; while (n < qs.length && s < pal.manque - .001) s += qs[n++].rep;
  return { pal, qs, n, s, ok: s >= pal.manque - .001 && etat.niveau >= pal.niveau };
}
// Pourquoi une quête ouverte compte. Chaque raison est calculée : on la finit pour de faux et on regarde ce qui change. « debloque » : ce que chaque quête met en vente ou en fabrication.
export function importance(jeu, etat, an, debloque = {}) {
  const out = {}, ch = {}, fils = {}; for (const q of jeu.quetes) for (const r of q.avant) if (r.etats.includes("complete")) (fils[r.id] ||= []).push(q);
  const suite = (id, s = new Set()) => { for (const f of fils[id] || []) if (!s.has(f) && an.statut[f.id] !== "faite") { s.add(f); suite(f.id, s); } return s; }, prete = d => !d.v || niveauVendeur(jeu, etat, d.v) >= d.n;
  for (const q of jeu.quetes) {
    if (an.statut[q.id] !== "ouverte") continue; const r = [], c = ch[q.vendeur] ??= chemin(jeu, etat, an, q.vendeur) || { qs: [] }, l = c.ok && c.n <= 3 ? c.qs.slice(0, c.n) : [];
    if (l.includes(q)) r.push({ t: "palier", id: q.vendeur, n: c.pal.n, reste: c.n, avec: l.filter(x => x !== q), v: [0, 5, 4, 2.5][c.n] });
    const a = analyser(jeu, rendu(jeu, etat, [q])), ouvre = jeu.quetes.filter(x => a.statut[x.id] === "ouverte" && an.statut[x.id] === "bloquee");
    if (ouvre.length) r.push({ t: "ouvre", l: ouvre, v: Math.min(3, 1 + .5 * ouvre.length) });
    const d = debloque[q.id]; if (d?.length) r.push({ t: "objets", l: d, v: Math.max(...d.map(x => x.poids * (prete(x) ? 1 : .6))) });
    const s = [...suite(q.id)]; if (s.length >= 3) { const l = s.flatMap(x => debloque[x.id] || []).sort((a, b) => b.poids * (prete(b) ? 1 : .6) - a.poids * (prete(a) ? 1 : .6)); r.push({ t: "suite", n: s.length, l, v: l[0]?.poids >= 3 && prete(l[0]) ? 3.2 : 1.5 }); }
    out[q.id] = { raisons: r };
  }
  // Quand plusieurs quêtes ouvrent la même chose, une seule suffit : celle qui sert déjà un vendeur, sinon la plus simple.
  const g = {}; for (const id in out) for (const r of out[id].raisons) if (r.t === "ouvre") (g[pareil(r)] ||= []).push({ q: jeu.quetes.find(q => q.id === id), r, p: out[id].raisons.some(x => x.t === "palier") });
  for (const l of Object.values(g)) l.sort((a, b) => b.p - a.p || obstacles(a.q, etat) - obstacles(b.q, etat) || restants(a.q, etat).length - restants(b.q, etat).length).slice(1).forEach(x => { x.r.v = .5; x.r.une = true; });
  for (const x of Object.values(out)) { x.raisons.sort((a, b) => b.v - a.v); x.note = x.raisons.reduce((s, r, i) => s + r.v * (i ? .3 : 1), 0); x.rang = x.note >= 3.5 ? 2 : x.note >= 2 ? 1 : 0; }
  return out;
}

// La suite de quêtes la plus payante derrière celle-ci. « lots » dit ce que chaque quête donne : [{ v }]. Rend le chemin, chaque étape avec ses lots.
export function serie(jeu, an, q, lots) {
  const vus = new Map([[q.id, [q]]]), file = [q], somme = l => l.reduce((s, x) => s + lots(x).reduce((t, o) => t + o.v, 0), 0);
  while (file.length) { const x = file.shift(); for (const y of jeu.quetes) if (!vus.has(y.id) && an.statut[y.id] !== "faite" && y.avant.some(r => r.id === x.id && r.etats.includes("complete"))) { vus.set(y.id, [...vus.get(x.id), y]); file.push(y); } }
  const l = [...vus.values()].filter(c => c.length > 1 && lots(c.at(-1)).length).map(c => ({ c, v: somme(c) / (1 + .25 * c.length) })).sort((a, b) => b.v - a.v)[0];
  return l ? l.c.map(q => ({ q, lots: lots(q) })) : null;
}

// ---------- Arrêts ----------
export const taille = c => Math.hypot(c.plan.bornes[0][0] - c.plan.bornes[1][0], c.plan.bornes[0][1] - c.plan.bornes[1][1]);
const rayon = c => Math.max(9, Math.min(38, taille(c) * .03));
export const milieu = l => ({ x: l.reduce((s, p) => s + p.x, 0) / l.length, y: l.reduce((s, p) => s + p.y, 0) / l.length, z: l.reduce((s, p) => s + p.z, 0) / l.length });
export function grappes(points, r) {
  const g = [];
  for (const p of points) { const v = g.find(k => dist(milieu(k), p) < r); if (v) v.push(p); else g.push([p]); }
  return g;
}
// Une rue écrite plusieurs fois sur la carte fait autant de lieux : chacun dit de quoi il est près.
export function nomLong(carte, lieu) {
  if (carte.lieux.filter(l => l.nom === lieu.nom).length < 2) return lieu.nom;
  return `${lieu.nom} près de ${carte.lieux.filter(l => l.nom !== lieu.nom).sort((a, b) => dist(a, lieu) - dist(b, lieu))[0].nom}`;
}
export function nomLieu(carte, p) {
  const l = carte.lieux.map(l => ({ n: l.nom, d: dist(l, p) })).sort((a, b) => a.d - b.d)[0];
  return l && l.d < taille(carte) * .14 ? l.n : "";
}
export function etageDe(carte, p) {
  const dans = z => !z.bounds || z.bounds.some(b => { const [a, c] = b; return p.x <= Math.max(a[0], c[0]) && p.x >= Math.min(a[0], c[0]) && p.z <= Math.max(a[1], c[1]) && p.z >= Math.min(a[1], c[1]); });
  return carte.plan.etages.find(e => e.zones.some(z => p.y >= z.height[0] && p.y < z.height[1] && dans(z)))?.nom || "";
}

export function arretsDe(jeu, etat, carte, an = analyser(jeu, etat), seule = null, panorama = false, positions = {}, cochees = null) {
  const r = rayon(carte), fixes = [], choix = [], enRoute = [];
  for (const q of jeu.quetes) {
    if (seule && q.id !== seule || cochees && !cochees.has(q.id)) continue;
    if (an.statut[q.id] !== "ouverte" || etat.plusTard[q.id] && !seule) continue;
    const reste = restants(q, etat);
    for (const o of reste) {
      const ici = o.lieux.filter(l => l.carte === carte.id);
      // On ne pose pas un objet de quête qu'on n'a pas encore ramassé, sauf si on le ramasse sur cette même carte.
      if (o.type === "plantQuestItem" && reste.some(x => x.type === "findQuestItem" && x.porte === o.porte && !x.lieux.some(l => l.carte === carte.id))) continue;
      if (!ici.length) { if (o.cartes.includes(carte.id)) enRoute.push({ q, o }); continue; }
      const g = grappes(ici, r * 1.3).map(k => ({ q, o, lieux: k, ...milieu(k) }));
      if (panorama) g.forEach(k => fixes.push({ ...k, possible: g.length }));
      else if (g.length === 1) fixes.push(g[0]);
      else if (ici[0].choix) g.slice(0, 4).forEach(k => fixes.push({ ...k, possible: g.length })); // l'objet peut être à chacun de ces endroits
      else choix.push(g); // un seul de ces endroits suffit
    }
  }
  for (const g of choix) {
    const p = positions[g[0].o.id];
    if (p) { fixes.push(g.slice().sort((a,b)=>dist(p,a)-dist(p,b))[0]); continue; }
    fixes.push(g.map(k => ({ k, d: fixes.length ? Math.min(...fixes.map(f => dist(f, k))) : 0 })).sort((a, b) => a.d - b.d)[0].k);
  }

  // Chaque groupe de clés s'ouvre avec UNE des clés du groupe. Deux portes voisines restent deux arrêts : la clé de l'une ne doit pas dépendre de l'autre.
  for (const t of fixes) { t.cles = t.o.cles.length ? t.o.cles : t.q.cles.filter(k => k.carte === carte.id).flatMap(k => k.cles).filter(k => carte.serrures.some(s => s.cle === k && t.lieux.some(l => dist(l, s) < 25))).map(k => [k]); t.bloque = t.cles.filter(g => !g.some(k => etat.cles[k])); t.serrure = t.bloque.map(g => g.join()).sort().join("|"); }
  const arrets = [];
  for (const p of fixes) {
    const a = arrets.filter(a => a.taches[0].serrure === p.serrure).map(a => ({ a, d: dist(a, p) })).sort((x, y) => x.d - y.d)[0];
    if (a && a.d < r) { a.a.taches.push(p); Object.assign(a.a, milieu(a.a.taches)); } else arrets.push({ genre: "quete", taches: [p], x: p.x, y: p.y, z: p.z });
  }
  for (const a of arrets) {
    a.id = "a" + a.taches.map(t => t.o.id).sort()[0] + Math.round(a.x);
    a.nom = nomLieu(carte, a); a.etage = etageDe(carte, a.taches[0].lieux[0]);
    a.quetes = [...new Set(a.taches.map(t => t.q))];
    a.valeur = a.taches.reduce((s, t) => s + an.valeur(t.q) / Math.max(1, restants(t.q, etat).length) / (t.possible || 1) + .15, 0);
    a.cles = [...new Map(a.taches.flatMap(t => t.cles).map(g => [g.join(), g])).values()];
    a.manquantes = a.cles.filter(g => !g.some(k => etat.cles[k]));
  }
  return { arrets, enRoute };
}

// ---------- Route ----------
export function croise(a, b, poly) {
  const cote = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const A = [a.x, a.z], B = [b.x, b.z];
  return poly.some((p, i) => { const q = poly[(i + 1) % poly.length]; return cote(A, B, p) * cote(A, B, q) < 0 && cote(p, q, A) * cote(p, q, B) < 0; });
}
export function distSegment(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}
export function cout(carte, etat, a, b) {
  const D = taille(carte); let c = dist(a, b);
  for (const m of carte.mines) if (croise(a, b, m.zone)) c += D * .3;
  if (etat.envies.boss === "eviter") for (const k of carte.boss) for (const z of k.zones) if (distSegment(z, a, b) < D * .05) c += D * .2 * k.chance * z.chance;
  // Tes dernières morts sur cette carte rendent leur coin plus « cher » : la route les contourne si elle peut.
  for (const m of mortsSur(etat, carte.id).slice(-10)) if (distSegment(m, a, b) < D * .045) c += D * .08;
  return c;
}
export const mortsSur = (etat, id) => etat.raids.filter(r => r.issue === "mort" && r.mort?.x != null && (!id || r.carte === id)).map(r => ({ ...r.mort, carte: r.carte, fin: r.fin }));

export function sortiesPossibles(carte, etat) { return carte.sorties.filter(s => !etat.fermees[s.id] && !s.coop && !(etat.hostile && s.untar) && !(etat.groupe && /^Seul/.test(s.courte || ""))); }
export function coutSortie(carte, etat, s, depart, forcee, voulues) {
  if (forcee) return s.id === forcee ? 0 : Infinity;
  const D = taille(carte); let c = 0;
  if (s.untar) c += D * .1; else if (s.condition) c += D * .35; if (s.toujours !== true) c += D * .15; if (s.etat === "tard") c += D * .3; // une sortie sûre vaut un détour
  if (depart && dist(s, depart) < D * .3) c += D * 2; // le jeu te fait presque toujours sortir loin de ton point de départ
  if (voulues.has(s.brut)) c -= D * .6;
  return c;
}

// La meilleure sortie quand on se trouve en p.
export const sortieDepuis = (carte, etat, p, { depart = null, sortie = null, voulues = new Set() } = {}) => (sortie ? carte.sorties.filter(s => s.id === sortie) : sortiesPossibles(carte, etat)).map(s => ({ s, c: cout(carte, etat, p, s) + coutSortie(carte, etat, s, depart, sortie, voulues) })).sort((a, b) => a.c - b.c)[0];

// Ce qui peut te surprendre près d'un arrêt : un boss, ou un endroit où tu es déjà mort.
export function alertes(carte, etat, p) {
  const D = taille(carte), out = [];
  for (const b of carte.boss) { const c = b.zones.filter(z => dist(z, p) < Math.max(18, D * .05)).reduce((s, z) => s + z.chance, 0); if (c && b.chance * Math.min(1, c) >= .08) out.push({ t: "boss", nom: b.nom, chance: b.chance * Math.min(1, c) }); }
  const m = mortsSur(etat, carte.id).filter(m => dist(m, p) < Math.max(15, D * .045)).length; if (m) out.push({ t: "mort", n: m });
  return out.sort((a, b) => (b.chance || 1) - (a.chance || 1));
}

// Ordre exact (Held-Karp) : jusqu'à 9 points, toutes les combinaisons sont comparées, sortie comprise.
export function ordonner(carte, etat, arrets, { depart = null, sortie = null, voulues = new Set() } = {}) {
  const n = arrets.length, sorties = sortiesPossibles(carte, etat);
  const fin = p => sortieDepuis(carte, etat, p, { depart, sortie, voulues });
  if (!n) { const p = depart || milieu(carte.apparitions.length ? carte.apparitions : sorties); return { arrets: [], sortie: sorties.length ? fin(p)?.s || null : null, longueur: 0 }; }
  const C = arrets.map(a => arrets.map(b => a === b ? 0 : cout(carte, etat, a, b)));
  const quetes = arrets.some(a => a.genre === "quete"), debut = arrets.map(a => a.genre === "porte" && quetes ? 1e9 : depart ? cout(carte, etat, depart, a) : Math.min(...carte.apparitions.map(s => dist(s, a)), taille(carte)) * .3); // départ inconnu : il pèse peu, sinon la route zigzague pour rien
  const fins = arrets.map(a => fin(a) || { s: null, c: 0 });
  // Poser un objet de quête vient après l'avoir ramassé.
  const avant = arrets.map(a => arrets.reduce((m, b, j) => b !== a && a.taches?.some(t => t.o.type === "plantQuestItem" && b.taches?.some(u => u.o.type === "findQuestItem" && u.o.porte === t.o.porte)) ? m | 1 << j : m, 0));
  const N = 1 << n, best = Array.from({ length: N }, () => new Float64Array(n).fill(Infinity)), de = Array.from({ length: N }, () => new Int8Array(n).fill(-1));
  for (let i = 0; i < n; i++) if (!avant[i]) best[1 << i][i] = debut[i];
  for (let m = 1; m < N; m++) for (let i = 0; i < n; i++) if (best[m][i] < Infinity) for (let j = 0; j < n; j++) if (!(m >> j & 1) && (avant[j] & m) === avant[j]) {
    const c = best[m][i] + C[i][j]; if (c < best[m | 1 << j][j]) { best[m | 1 << j][j] = c; de[m | 1 << j][j] = i; }
  }
  let f = 0; for (let i = 1; i < n; i++) if (best[N - 1][i] + fins[i].c < best[N - 1][f] + fins[f].c) f = i;
  const suite = []; for (let m = N - 1, i = f; i >= 0;) { suite.unshift(arrets[i]); const p = de[m][i]; m ^= 1 << i; i = p; }
  const pts = [...(depart ? [depart] : []), ...suite, ...(fins[f].s ? [fins[f].s] : [])];
  return { arrets: suite, sortie: fins[f].s, longueur: Math.round(pts.slice(1).reduce((s, p, i) => s + dist(pts[i], p), 0)) };
}

export function tournee(jeu, etat, carte, { depart = null, sortie = null, retires = {}, ajouts = {}, an = analyser(jeu, etat), seule = null, points = {}, positions = {}, choix = null } = {}) { // « choix » : les seules quêtes que tu as cochées
  const { arrets, enRoute } = arretsDe(jeu, etat, carte, an, seule, false, positions, choix), max = choix ? CHOISIS_MAX : ARRETS_MAX;
  // Une seule quête sans endroit imposé, ou un boss à tuer parmi tes quêtes cochées : ses meilleurs coins deviennent les arrêts.
  const chasses = seule ? (arrets.length ? [] : [seule]) : [...choix || []].filter(id => an.statut[id] === "ouverte" && !etat.plusTard?.[id]);
  for (const id of chasses) {
    const q = jeu.quetes.find(q => q.id === id), faits = new Set(); if (q) for (const o of restants(q, etat)) if (seule || !o.opt && cibleDe(o) === "boss" && o.cartes?.length) for (const z of ouTrouver(carte, etat, o, points).slice(0, 3)) { const nom = nomLieu(carte, z); if (faits.has(nom)) continue; faits.add(nom); arrets.push({ genre: "chasse", id: "z" + o.id + Math.round(z.x), x: z.x, y: z.y, z: z.z, zone: z, nom, etage: "", quetes: [q], taches: [{ q, o, lieux: [z], cles: [] }], cles: [], manquantes: [], valeur: 1 }); }
  }
  const fermes = arrets.filter(a => a.manquantes.length), ouverts = arrets.filter(a => !a.manquantes.length && !retires[a.id]);
  let retenus = ouverts.sort((a, b) => b.valeur - a.valeur).slice(0, max);
  const plusTard = ouverts.slice(max);
  // Chasse au boss : seulement si tu le veux et qu'il a une zone connue.
  if (etat.envies.boss === "chasser" && !seule) {
    const b = carte.boss.filter(b => b.zones.length).sort((a, b) => b.chance - a.chance)[0];
    if (b) { const z = [...b.zones].sort((a, b) => b.chance - a.chance)[0]; retenus = [...retenus.slice(0, ARRETS_MAX), { genre: "boss", id: "b" + b.id, boss: b, x: z.x, y: z.y, z: z.z, nom: nomLieu(carte, z), etage: "", quetes: [], taches: [], cles: [], manquantes: [], valeur: 1 }]; }
  }
  const voulues = new Set(enRoute.filter(t => t.o.type === "extract" && t.o.sortie).map(t => t.o.sortie));
  let route = ordonner(carte, etat, retenus, { depart, sortie, voulues });
  let bonus = [];
  if (etat.envies.cles && !seule) { // tes portes : proposées à part quand le détour est court, jamais imposées ; aucune quête ne les demande
    const D = taille(carte), garde = p => carte.boss.some(b => /UNTAR/.test(b.nom) && b.zones.some(z => dist(z, p) < D * .05)), l = [...(depart ? [depart] : []), ...route.arrets, ...(route.sortie ? [route.sortie] : [])];
    const detour = p => l.length < 2 ? 0 : Math.min(...l.slice(1).map((b, i) => dist(l[i], p) + dist(p, b) - dist(l[i], b)));
    bonus = grappes(carte.serrures.filter(s => etat.cles[s.cle]), rayon(carte)).map(k => { const p = milieu(k); return { genre: "porte", id: "p" + k[0].cle + Math.round(p.x), ...p, nom: nomLieu(carte, p), etage: etageDe(carte, k[0]), quetes: [], taches: [], cles: [...new Set(k.map(s => s.cle))].map(c => [c]), manquantes: [], valeur: .5, detour: Math.round(detour(p)), garde: garde(p) }; })
      .filter(p => ajouts[p.id] || p.detour < D * .13 && !retenus.some(a => a.cles.some(g => g.includes(p.cles[0][0])))).sort((a, b) => a.garde - b.garde || a.detour - b.detour).slice(0, PORTES_MAX);
    const prises = bonus.filter(p => ajouts[p.id]); bonus = bonus.filter(p => !ajouts[p.id]);
    if (prises.length) route = ordonner(carte, etat, [...retenus, ...prises], { depart, sortie, voulues });
  }
  return { carte, ...route, bonus, fermes, plusTard, enRoute, quetes: [...new Set([...route.arrets.flatMap(a => a.quetes)])], emporter: emporter(jeu, etat, carte, { ...route, arrets: [...route.arrets, ...plusTard] }) };
}
// Les clés qui manquent, la plus utile d'abord : combien d'arrêts chacune ouvre à elle seule.
export function clesManquantes(fermes) {
  const l = {}; for (const a of fermes) for (const g of a.manquantes) { const k = l[g[0]] ||= { id: g[0], n: 0, quetes: new Set(), valeur: 0 }; if (a.manquantes.length === 1) k.n++; a.quetes.forEach(q => k.quetes.add(q)); k.valeur += a.valeur; }
  return Object.values(l).map(k => ({ ...k, quetes: [...k.quetes] })).sort((a, b) => b.valeur - a.valeur);
}
export function emporter(jeu, etat, carte, route) {
  const l = new Map(), plus = (id, n, quoi, t) => { const o = l.get(id) || { id, n: 0, quoi, pour: [], dit: t?.o.auChoix || "" }; o.n += n; if (t && !o.pour.includes(t.q)) o.pour.push(t.q); l.set(id, o); };
  // Une arme, un casque, un fil : n'importe lequel de la liste convient. On retient celui du coffre, et la liste.
  const auChoix = (ids, n, quoi, t) => { const id = ids.find(i => etat.coffre?.l?.[i]) || ids[0], d = l.get(id), porte = quoi !== "poser"; if (!d || !porte) plus(id, n, quoi, t); else if (!d.pour.includes(t.q)) d.pour.push(t.q); if (ids.length > 1) l.get(id).choix = d?.choix ? d.choix.filter(i => ids.includes(i)) : ids; };
  const vus = new Set();
  for (const a of route.arrets) {
    for (const g of a.cles) { const k = g.find(k => etat.cles[k]) || g[0]; if (!l.has(k)) { plus(k, 1, "cle"); if (g.length > 1) l.get(k).choix = g; } }
    for (const t of a.taches) { if (vus.has(t.o.id)) continue; vus.add(t.o.id);
      if (t.o.balise) plus(t.o.balise, t.o.n, "balise", t); if ((t.o.type === "plantItem" || t.o.type === "useItem") && t.o.objets[0]) auChoix(t.o.accepte || t.o.objets, t.o.n, "poser", t);
      if (t.o.arme?.length) auChoix(t.o.arme, 1, "arme", t); if (t.o.embouts?.[0]?.length) auChoix(t.o.embouts.map(g => g[0]), 1, "piece", t); for (const g of t.o.tenue || []) auChoix(g, 1, "tenue", t); }
  }
  return [...l.values()];
}

// ---------- Les coins de chasse et de butin ----------
const SCAVS = /^(Savage|assaultGroup|assault|Any)$/, TIREURS = /^(Marksman)$/, JOUEURS = /^(AnyPmc|PmcBot|Bear|Usec)$/;
export const cibleDe = o => { const c = o.cibles || []; return !c.length ? null : c.some(x => SCAVS.test(x)) ? "scav" : c.every(x => TIREURS.test(x)) ? "tireur" : c.some(x => JOUEURS.test(x)) ? "joueur" : "boss"; };
// Où faire avancer une étape qui ne dit pas d'endroit : là où ses cibles apparaissent, ou là où ses objets peuvent être posés. Vide : l'app ne sait pas, et le dit.
export function ouTrouver(carte, etat, o, points = {}) {
  const zones = o.lieux?.filter(l => l.carte === carte.id && l.zone) || [];
  if (o.type === "shoot") {
    if (zones.length) return zones.map(z => ({ x: z.x, y: z.y, z: z.z, r: 40, poids: 1, zone: z.zone }));
    if (o.cartes?.length && !o.cartes.includes(carte.id)) return []; const t = cibleDe(o);
    if (t === "scav") return (carte.scavs || []).filter(z => !z.sniper && z.n > 1).map(z => ({ ...z, poids: z.n })).sort((a, b) => b.poids - a.poids);
    if (t === "tireur") return (carte.scavs || []).filter(z => z.sniper).map(z => ({ ...z, r: Math.min(z.r, 22), poids: 1 }));
    if (t === "joueur") return coinsChauds(carte).slice(0, 5);
    return t ? carte.boss.filter(b => o.cibles.some(c => c.toLowerCase() === b.id.toLowerCase())).flatMap(b => b.zones.map(z => ({ x: z.x, y: z.y, z: z.z, r: 45, poids: b.chance * z.chance, chance: b.chance * z.chance, nom: b.nom }))).sort((a, b) => b.poids - a.poids) : [];
  }
  if (o.type !== "findItem" && !(o.type === "giveItem" && o.fir)) return [];
  const l = (o.objets || []).flatMap(id => (points[id] || []).filter(([c]) => c === carte.id).flatMap(([, p]) => p.map(([x, y, z, n]) => ({ x, y, z, id, poids: 1 / Math.max(1, n) }))));
  return grappes(l, taille(carte) * .07).map(g => ({ ...g.reduce((a, b) => a.poids >= b.poids ? a : b), r: 26, n: g.length, poids: g.reduce((s, p) => s + p.poids, 0), ids: [...new Set(g.map(p => p.id))] })).sort((a, b) => b.poids - a.poids);
}
// Ce qu'il y a à chasser ou à ramasser sans endroit imposé, avec ses coins sur cette carte.
export function enChemin(jeu, etat, carte, an, points = {}, seule = null) {
  const out = [], vus = new Set(); for (const q of jeu.quetes) if (an.statut[q.id] === "ouverte" && (seule ? q.id === seule : !etat.plusTard[q.id])) for (const o of q.objectifs) { // une étape « livre » répète la récolte : une seule des deux suffit
    if (o.opt || etat.objectifs[o.id] || o.lieux.some(l => l.carte === carte.id && !(o.type === "shoot" && l.zone)) || o.lieux.length && !o.lieux.some(l => l.carte === carte.id)) continue; const k = q.id + (o.objets.join() || o.id); if (vus.has(k)) continue; const zones = ouTrouver(carte, etat, o, points); if (zones.length) { vus.add(k); out.push({ q, o, zones, but: o.type === "shoot" ? "chasse" : "butin" }); }
  } return out;
}
// Pourquoi une quête se fait mieux seule. Trois points ou plus : on conseille de ne rien mélanger avec.
export function effort(q, etat) {
  const r = [], l = restants(q, etat).filter(o => !o.opt); for (const o of l) if (o.type === "shoot") { const t = cibleDe(o); if (t === "boss") r.push(["boss", 3]); else if (t === "joueur") r.push(["joueurs", 2 + (o.n >= 4)]); if (o.lieux.length) r.push(["zone", 1]); if (o.n >= 8) r.push(["nombre", 1, o.n]); if (/sans |uniquement|silenc|avec un|à plus de|à moins de|la nuit|d'affilée/i.test(o.ou + " " + o.fais)) r.push(["condition", 1]); }
  if (l.some(o => o.cles.length && o.cles.some(g => !g.some(k => etat.cles[k])))) r.push(["cle", 1]);
  if (l.filter(o => o.lieux.length).length >= 4) r.push(["etapes", 1, l.filter(o => o.lieux.length).length]); if (l.filter(o => /^plant/.test(o.type)).length >= 3) r.push(["poser", 1]);
  const vus = new Map(r.map(x => [x[0], x])), raisons = [...vus.values()].sort((a, b) => b[1] - a[1]), n = raisons.reduce((s, x) => s + x[1], 0); return { note: n, rang: n >= 3 ? 2 : n >= 2 ? 1 : 0, raisons: raisons.map(([t, , v]) => ({ t, n: v })) };
}

// ---------- D'où tu pars ----------
export const coinsChauds = (carte, lieux = carte.butin || []) => lieux.filter(l => l.nom).sort((a, b) => b.val - a.val).slice(0, 6).map((l, i) => ({ x: l.x, y: l.y ?? 0, z: l.z, r: Math.max(35, Math.min(80, taille(carte) * .045)), nom: l.nom, poids: 1 - i * .12 }));
// Les grands départs d'une carte. On ne donne pas le point exact, on dit ce qu'il y a autour : un coin riche, un boss, d'autres joueurs qui démarrent à côté.
export function departs(carte, etat, lieux = carte.butin || []) {
  const D = taille(carte), g = grappes(carte.apparitions, D * .15).sort((a, b) => b.length - a.length), gros = g.filter(x => x.length >= Math.min(4, g[0]?.length || 0)); for (const x of g) if (!gros.includes(x)) gros.map(y => ({ y, d: dist(milieu(x), milieu(y)) })).sort((a, b) => a.d - b.d)[0].y.push(...x);
  const l = gros.map(x => { const m = milieu(x), p = [...x].sort((a, b) => dist(a, m) - dist(b, m))[0]; return { ...p, n: x.length, pts: x, r: Math.round(Math.max(20, ...x.map(q => dist(q, p)))), nom: nomLieu(carte, p) }; }), pres = D * .11, d = (z, x) => { const t = x.pts.map(q => dist(q, z)).sort((a, b) => a - b); return t[t.length >> 2]; }; // le quart des points le plus proche, pas un seul point isolé
  const out = l.map((x, i) => { const pour = [], c = coinsChauds(carte, lieux).map(z => ({ z, d: d(z, x) })).filter(y => y.d < pres).sort((a, b) => b.z.poids / (b.d + 40) - a.z.poids / (a.d + 40))[0]; if (c) pour.push({ t: "riche", nom: c.z.nom, m: Math.round(c.d), v: 2 * c.z.poids * (1 - c.d / pres / 2) });
    const b = carte.boss.filter(b => !/UNTAR/.test(b.nom)).flatMap(b => b.zones.map(z => ({ b, c: b.chance * z.chance, d: d(z, x) }))).filter(y => y.d < pres && y.c >= .08).sort((a, b) => b.c - a.c)[0]; if (b) pour.push({ t: "boss", nom: b.b.nom, m: Math.round(b.d), c: b.c, v: .6 + 2 * b.c });
    const v = l.filter((y, j) => j !== i && Math.min(...y.pts.map(q => d(q, x))) < pres * .7); if (v.length) pour.push({ t: "joueurs", n: v.length, v: .6 * v.length });
    const m = mortsSur(etat, carte.id).filter(m => d(m, x) < pres * .7).length; if (m) pour.push({ t: "mort", n: m, v: .6 * m }); pour.sort((a, b) => b.v - a.v); const note = pour.reduce((s, y) => s + y.v, 0); return { ...x, id: "d" + Math.round(p0(x)), pour, note, rang: note >= 2.4 ? 2 : note >= 1.1 ? 1 : 0 }; });
  return out.sort((a, b) => a.note - b.note);
}
const p0 = p => p.x * 10 + p.z;
// Les coins chauds que traverse un trajet : ce qui rend une route plus offensive qu'une autre.
export const traverse = (carte, pts, lieux = carte.butin || []) => coinsChauds(carte, lieux).filter(z => pts.slice(1).some((p, i) => distSegment(z, pts[i], p) < z.r));

// ---------- Où aller ----------
export function classerCartes(jeu, etat, an = analyser(jeu, etat)) {
  return jeu.cartes.filter(c => !etat.cartes || etat.cartes.includes(c.id)).map(c => { // jamais une carte que tu n'as pas débloquée
    const { arrets, enRoute } = arretsDe(jeu, etat, c, an), ouverts = arrets.filter(a => !a.manquantes.length);
    const quetes = new Set([...ouverts.flatMap(a => a.taches.filter(t => !t.o.opt).map(t => t.q)), ...enRoute.filter(t => !t.o.opt && t.o.cartes.length <= 2).map(t => t.q)]); // celles qui avancent partout ne disent rien de cette carte
    const meilleurs = [...ouverts].sort((a, b) => b.valeur - a.valeur).slice(0, ARRETS_MAX);
    const score = meilleurs.reduce((s, a) => s + a.valeur, 0) + enRoute.filter(t => t.o.cartes.length <= 2).length * .25 + enRoute.length * .05;
    return { carte: c, quetes: quetes.size, arrets: ouverts.length, fermes: arrets.length - ouverts.length, score };
  }).sort((a, b) => b.score - a.score || b.quetes - a.quetes);
}

export const MINUTES_PAR_RAID = 35; // raid, menus et vente compris : une moyenne, pas une promesse
// Une route finie pour de faux : les quêtes bouclées, et ce que chaque vendeur y gagne.
export function apresRaid(jeu, etat, t) {
  const e = structuredClone(etat); for (const a of t.arrets) for (const x of a.taches) e.objectifs[x.o.id] = true;
  const finies = t.quetes.filter(q => finie(q, e)), qui = [...new Set(finies.map(q => q.vendeur))].map(id => ({ id, n: niveauVendeur(jeu, etat, id), de: etat.rep?.[id] || 0, seuil: palier(jeu, etat, id)?.rep })); let xp = 0;
  for (const q of finies) { finir(jeu, e, q); xp += q.xp; }
  return { e, finies, xp, vendeurs: qui.map(v => ({ ...v, a: e.rep?.[v.id] || 0, passe: niveauVendeur(jeu, e, v.id) > v.n })).sort((a, b) => b.passe - a.passe || b.a - b.de - (a.a - a.de)) };
}
export function programme(jeu, etat, minutes) {
  let e = structuredClone(etat); const raids = [];
  for (let i = 0; i < Math.max(1, Math.floor(minutes / MINUTES_PAR_RAID)); i++) {
    const an = analyser(jeu, e), c = classerCartes(jeu, e, an)[0]; if (!c || c.score <= 0) break;
    const t = tournee(jeu, e, c.carte, { an }), avant = new Set(jeu.quetes.filter(q => an.statut[q.id] !== "bloquee").map(q => q.id));
    if (!t.arrets.some(a => a.genre === "quete")) { raids.push({ carte: c.carte, quetes: t.enRoute.map(x => x.q), finies: [], xp: 0, vendeurs: [], ouvre: [], arrets: 0 }); break; }
    const f = apresRaid(jeu, e, t); e = monter(jeu, f.e, f.xp);
    const apres = analyser(jeu, e);
    raids.push({ carte: c.carte, quetes: t.quetes, finies: f.finies, xp: f.xp, vendeurs: f.vendeurs, arrets: t.arrets.length, ouvre: jeu.quetes.filter(q => apres.statut[q.id] === "ouverte" && !avant.has(q.id)) });
  }
  return raids;
}
function monter(jeu, e, xp) { const total = jeu.niveaux.slice(0, e.niveau).reduce((s, n) => s + n, 0) + xp; let n = e.niveau, s = jeu.niveaux.slice(0, n).reduce((a, b) => a + b, 0); while (jeu.niveaux[n] != null && s + jeu.niveaux[n] <= total) s += jeu.niveaux[n++]; return { ...e, niveau: n }; }

// ---------- Clés ----------
export function bilanCles(jeu, etat, an = analyser(jeu, etat)) {
  const l = {};
  for (const c of jeu.cartes) for (const s of c.serrures) { const k = l[s.cle] ||= { id: s.cle, cartes: {}, quetes: new Set() }; k.cartes[c.id] = (k.cartes[c.id] || 0) + 1; }
  for (const q of jeu.quetes) for (const id of new Set([...q.cles.flatMap(k => k.cles), ...q.objectifs.flatMap(o => o.cles.flat())])) (l[id] ||= { id, cartes: {}, quetes: new Set() }).quetes.add(q);
  return Object.values(l).filter(k => jeu.objets[k.id]).map(k => { const reste = [...k.quetes].filter(q => !etat.absentes?.[q.id] && an.statut[q.id] !== "faite" && (q.camp === "Any" || q.camp === etat.camp));
    return { ...k, objet: jeu.objets[k.id], quetes: reste, maintenant: reste.filter(q => an.statut[q.id] === "ouverte"), aMoi: !!etat.cles[k.id] }; });
}

export function verdictCle(k) { // la quête d'abord, puis la sortie qu'elle ouvre, puis ce que le wiki a vu derrière la porte
  const q = k.maintenant[0] || k.quetes[0], p = k.objet.porte, plus = p?.sortie ? "ouvre une sortie" : p?.butin.slice(0, 2).join(", ") || "";
  if (!k.aMoi && k.maintenant.length) return { mot: "Il te la faut", ton: "pas", q };
  if (q) return { mot: k.aMoi ? "Garde-la" : "Garde-la si tu la trouves", ton: k.aMoi ? "vert" : "os", q };
  if (p?.sortie || p?.note === 3) return { mot: k.aMoi ? "Garde-la" : "Bonne à prendre", ton: k.aMoi ? "vert" : "os", plus };
  if (!p?.note) return { mot: p?.rien ? "Rien sans sa quête" : "Pas d'info", ton: "gris", plus };
  return p.note === 2 ? { mot: k.aMoi ? "Garde-la si tu as la place" : "Utile", ton: "os", plus } : { mot: k.aMoi ? "Tu peux la vendre" : "Butin courant", ton: "gris", plus };
}

// Finir une quête veut dire que toutes celles d'avant le sont aussi.
export function avantElle(jeu, etat, q, l = new Map()) {
  for (const r of q.avant) if (!etat.forcees?.[r.id] && !etat.faites[r.id] && !l.has(r.id) && r.etats.includes("complete") && !r.etats.includes("active")) { const p = jeu.quetes.find(x => x.id === r.id); if (p) { l.set(p.id, p); avantElle(jeu, etat, p, l); } }
  return [...l.values()];
}

// ---------- Carnet de morts ----------
export function lecons(jeu, etat) {
  const r = etat.raids, morts = r.filter(x => x.issue === "mort"), out = [];
  const top = (l, f) => { const c = {}; l.forEach(x => { const k = f(x); if (k) c[k] = (c[k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]; };
  if (morts.length < 3) return out; // en dessous, ce serait du hasard
  const cause = top(morts, m => m.mort?.cause); if (cause && cause[1] >= 3 && cause[1] / morts.length >= .4) out.push({ t: "cause", cause: cause[0], n: cause[1], sur: morts.length });
  for (const c of jeu.cartes) {
    const g = grappes(mortsSur(etat, c.id), taille(c) * .06).filter(k => k.length >= 2).sort((a, b) => b.length - a.length)[0];
    if (g) out.push({ t: "coin", carte: c, n: g.length, ...milieu(g), nom: nomLieu(c, milieu(g)) });
    const ici = r.filter(x => x.carte === c.id), m = ici.filter(x => x.issue === "mort").length;
    if (ici.length >= 4 && m / ici.length >= .7) out.push({ t: "carte", carte: c, n: m, sur: ici.length });
  }
  return out;
}

// ---------- Les cachettes ----------
// Les coins à éviter quand on ne veut que ramasser : les lieux les plus riches, là où rôde un boss, là où tu es mort.
export function chauds(carte, etat, lieux = []) {
  const r = Math.max(35, Math.min(80, taille(carte) * .045)), nommes = lieux.filter(l => l.nom).sort((a, b) => b.val - a.val), haut = nommes[0]?.val || 0;
  return [...nommes.filter(l => l.val >= haut * .4).slice(0, 5).map(l => ({ x: l.x, z: l.z, r, nom: l.nom })), ...carte.boss.filter(b => !/UNTAR/.test(b.nom)).flatMap(b => b.zones.filter(z => b.chance * z.chance >= .1).map(z => ({ x: z.x, z: z.z, r, nom: b.nom }))), ...mortsSur(etat, carte.id).slice(-10).map(m => ({ x: m.x, z: m.z, r: r * .7, nom: "mort" }))];
}
export const entrees = carte => grappes(carte.apparitions, taille(carte) * .09).map(g => { const m = milieu(g); return [...g].sort((a, b) => dist(a, m) - dist(b, m))[0]; }); // un vrai point d'apparition, pas une moyenne qui tomberait dans un mur
// La route la plus courte qui passe par « max » cachettes, d'une entrée à une sortie. On part de la ligne droite et on ajoute à chaque fois la cachette qui rallonge le moins.
export function routeCachettes(carte, etat, points, { max = 10, depart = null, lieux = [] } = {}) {
  const zones = chauds(carte, etat, lieux), dedans = p => zones.some(z => dist(z, p) < z.r), sures = points.filter(p => !dedans(p)), D = taille(carte), vus = new Map(); let id = 0; const num = new Map(), n = p => { if (!num.has(p)) num.set(p, id++); return num.get(p); };
  const prix = (a, b) => { const x = n(a), y = n(b), k = x < y ? x * 1e4 + y : y * 1e4 + x; if (!vus.has(k)) vus.set(k, cout(carte, etat, a, b) + zones.reduce((s, z) => s + (distSegment(z, a, b) < z.r ? D * .25 : 0), 0)); return vus.get(k); };
  const departs = depart ? [depart] : entrees(carte).filter(p => !dedans(p)), sorties = sortiesPossibles(carte, etat).filter(s => s.camp !== "scav"); let mieux = null;
  for (const a of departs.length ? departs : entrees(carte)) for (const s of sorties) {
    const l = [a, s], reste = new Set(sures);
    while (l.length < max + 2 && reste.size) { let q = null; for (const p of reste) for (let i = 1; i < l.length; i++) { const c = prix(l[i - 1], p) + prix(p, l[i]) - prix(l[i - 1], l[i]); if (!q || c < q.c) q = { p, i, c }; } l.splice(q.i, 0, q.p); reste.delete(q.p); }
    for (let mieux2 = true; mieux2;) { mieux2 = false; for (let i = 1; i < l.length - 2; i++) for (let j = i + 1; j < l.length - 1; j++) if (prix(l[i - 1], l[j]) + prix(l[i], l[j + 1]) < prix(l[i - 1], l[i]) + prix(l[j], l[j + 1]) - .01) { l.splice(i, j - i + 1, ...l.slice(i, j + 1).reverse()); mieux2 = true; } } // on défait les croisements
    const c = l.slice(1).reduce((t, p, i) => t + prix(l[i], p), 0) + coutSortie(carte, etat, s, a, null, new Set()); if (!mieux || c < mieux.c) mieux = { c, l };
  }
  return mieux ? { depart: mieux.l[0], arrets: mieux.l.slice(1, -1), sortie: mieux.l.at(-1), chauds: zones, evitees: points.length - sures.length } : null;
}

// ---------- Se repérer dans un bâtiment ----------
// Un point du jeu → sa place sur la carte entière, de 0 à 1, et la taille de la carte en mètres.
export function repere(c) {
  const [[a, b], [d, f]] = c.plan.bornesSvg, x = [Math.min(a, d), Math.max(a, d)], z = [Math.min(b, f), Math.max(b, f)], L = x[1] - x[0], P = z[1] - z[0];
  return c.plan.rotation === 90 ? { l: P, h: L, va: p => [(z[1] - p.z) / P, (x[1] - p.x) / L] } : { l: L, h: P, va: p => [(x[1] - p.x) / L, (p.z - z[0]) / P] };
}
// Où tombe un point dans un cadre de « metres » de large centré sur p, en pour cent.
export const dansCadre = (c, p, metres, forme) => { const r = repere(c), [a, b] = r.va(p); return q => { const [x, y] = r.va(q); return [50 + (x - a) * r.l / metres * 100, 50 + (y - b) * r.h / (metres / forme) * 100]; }; };
export const etages = (c, p) => { // les étages de ce bâtiment, du plus haut au plus bas
  const l = c.plan.etages.flatMap(t => { const z = t.zones.filter(z => !z.bounds || z.bounds.some(([a, b]) => p.x <= Math.max(a[0], b[0]) && p.x >= Math.min(a[0], b[0]) && p.z <= Math.max(a[1], b[1]) && p.z >= Math.min(a[1], b[1]))); return z.length ? [{ nom: t.nom, y: Math.min(...z.map(z => z.height[0])) }] : []; }), bas = t => /sous-sol|tunnel|garage|bunker|technique/i.test(t.nom), tri = (a, b) => b.y - a.y;
  for (let n = Math.max(0, ...l.map(t => parseInt(t.nom) || 0)) - 1; n > 0; n--) { const nom = n === 1 ? "1er étage" : n + "e étage"; if (!l.some(t => t.nom === nom)) l.push({ nom, y: Math.min(...l.filter(t => parseInt(t.nom) > n).map(t => t.y)) - .1 }); } // le relevé en saute parfois un
  return l.length ? [...l.filter(t => !bas(t)).sort(tri), { nom: "Rez-de-chaussée" }, ...l.filter(bas).sort(tri)] : [];
};
