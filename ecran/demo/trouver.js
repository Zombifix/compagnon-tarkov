// Trouver un objet : la meilleure carte, les coins à fouiller, et les endroits relevés par les joueurs. Tout est une estimation, jamais une promesse.
import { e, pl, ic } from "../outils.js"; import * as C from "../cerveau.js"; import { norme } from "../vues.js"; import { S, nb, obj, objet, carte, besoins, rendre, aller, pic, tete, vendeur, quete, $ } from "./demo.js";
import { Carte, dimensions, vignette } from "./carte.js"; import { typeContenant, enPhrase, picto, releve, photos } from "./points.js"; import { serrure } from "./secteurs.js"; import { combien } from "./coffre.js"; import { moyens } from "./avoir.js"; import { temps } from "./fabriquer.js"; import { gain } from "./pages.js"; import { arret, ligne as serie, rangee } from "./ligne.js";

const COINS = 4, POSE = .3, RELEVE = .03, MUR = .01; // quatre arrêts par raid ; le poids d'un objet posé, d'un endroit relevé et d'un objet derrière une porte fermée, réglés à la main
const SANS_NOM = "Coin sans nom", HORS = new Set(["Lightkeeper Island"]); // fermée tant que Lightkeeper n'est pas ouvert
const V = { id: null, carte: null, coin: null, texte: "" };
const ouverte = c => !S.etat.cartes || S.etat.cartes.includes(c), fiches = id => S.L.objets[id] || cleSur(id);
const porteur = q => q === "Scavs" ? "les Scavs" : q;
const cleSur = id => { const a = S.A.cles[id], q = a?.chez.length ? a.chez : a?.commun ? ["Scavs"] : null; return q ? { q } : {}; }; // une clé que le wiki des lieux ne cite pas : qui la porte
// Une caisse vaut la chance d'y trouver l'objet, mesurée en raid, fois la part des raids où elle est là. Sans mesure : une chance sur tout ce que cette sorte de caisse peut contenir.
const mesure = id => !!S.chances.objets[id], sortes = id => mesure(id) ? Object.entries(S.chances.objets[id]) : (fiches(id).c || []).map(t => [t, 1 / S.L.sortes[t]]), la = (c, t) => S.chances.la[c]?.[t] ?? 1;
// Au-dessus d'une chance sur cent dans sa meilleure caisse, les chances mesurées décident seules. En dessous, il se trouve surtout posé quelque part.
export const enCaisse = id => mesure(id) && Math.max(...sortes(id).map(x => x[1])) >= .01, appoint = id => enCaisse(id) ? 1e-4 : 1; // les objets posés ne font que départager : l'ordre suit les chances affichées
export const manque = (c, p) => { const k = serrure(carte(c), p)?.cle; return k && !S.etat.cles[k] ? k : null; };
// Qui porte l'objet, et où il apparaît. Partisan, Black Division et les boss du Labyrinth n'ont pas de zone connue : ils restent un simple nom.
const PORTEURS = { Reshala: "bossBully", Glukhar: "bossGluhar", Kaban: "bossBoar", Kollontay: "bossKolontay", Sanitar: "bossSanitar", Shturman: "bossKojaniy", Zryachiy: "bossZryachiy", Killa: "bossKilla", Tagilla: "bossTagilla", Knight: "bossKnight", "Big Pipe": "bossKnight", Birdeye: "bossKnight", "The Goons": "bossKnight", Cultists: "sectantPriest", Rogues: "exUsecFree", "Scav Raiders": "PmcBot" };
const chef = (c, nom) => carte(c).boss?.filter(b => b.id === PORTEURS[nom] && b.zones.length).sort((a, b) => b.chance - a.chance)[0], raids = n => n >= .95 ? "toujours là" : `là ${part(n)} du temps`;
const zonesDe = (c, nom, note) => { const b = chef(c, nom); return b ? b.zones.map(z => ({ nom: C.nomLieu(carte(c), z) || nom, boss: nom, b, p: z, part: b.chance * z.chance, t: [nom], notes: note ? [note] : [], pts: [], vus: [z], l: {}, clos: {}, s: 0, poses: 0 })) : []; };
const porteursA = (c, id) => (fiches(id).q || []).filter(q => chef(c, q)).filter((q, i, l) => l.findIndex(x => PORTEURS[x] === PORTEURS[q]) === i);
const lots = {}, noms = {}, lot = (c, t) => (lots[c] ||= Map.groupBy(releve(c).filter(p => p.lieu >= 0), p => p.t)).get(t) || [], nomme = (c, i) => noms[c + i] ||= S.D.loot[c][i].nom || C.nomLieu(carte(c), S.D.loot[c][i]) || "";
// Le lieu d'une caisse ou d'un objet posé : celui du relevé, sinon le nom le plus proche sur la carte. Une rue écrite plusieurs fois sur la carte fait autant de lieux, chacun dit de quoi il est près.
const rangs = {}, places = new WeakMap(), cleDe = p => [p.x, p.y, p.z].join("_"); // un point ne change jamais de lieu : cherché une fois, gardé
export function lieuDe(c, p) {
  const deja = places.get(p); if (deja) return deja; const garder = x => (places.set(p, x), x), id = cleDe(p), i = (rangs[c] ||= new Map(releve(c).map(q => [cleDe(q), q.lieu]))).get(id) ?? -1, L = S.D.loot[c]?.[i], nom = L ? nomme(c, i) : C.nomLieu(carte(c), p), tous = carte(c).lieux || [], pres = l => l.map(l => ({ l, d: C.dist(l, p) })).sort((a, b) => a.d - b.d)[0]?.l, memes = nom ? tous.filter(l => l.nom === nom) : [];
  if (memes.length < 2) return garder({ nom, k: nom || (L ? i : id), p: L || p });
  const ici = pres(memes), long = C.nomLong(carte(c), ici); return garder({ nom: long, k: long, p: { ...ici, y: p.y } });
}
// Un coin additionne ses caisses ouvertes et les objets posés à côté. Ce qui est derrière une porte dont tu n'as pas la clé est compté à part.
let faits = {}; // gardé tant que ta progression, donc tes clés, ne change pas
function tousCoins(c, id) {
  if (faits.an !== S.an) faits = { an: S.an }; if (faits[c + id]) return faits[c + id];
  const L = S.D.loot[c] || [], m = new Map(), lieu = p => { const { nom, k, p: la } = lieuDe(c, p); if (!m.has(k)) m.set(k, { nom: nom || SANS_NOM, p: la, pts: [], k: 0, s: 0, l: {}, poses: 0, vus: [], clos: {} }); return m.get(k); }, clore = (r, k) => { r.clos[k] = (r.clos[k] || 0) + 1; };
  for (const [t, q] of sortes(id)) for (const p of lot(c, t)) if (L[p.lieu]) { const r = lieu(p), k = manque(c, p); r.pts.push(p); if (k) { clore(r, k); continue; } r.s -= Math.log(1 - Math.min(.999, q * la(c, t))); r.l[t] = (r.l[t] || 0) + 1; }
  if (L.length) for (const p of poses(c, id)) { const r = lieu(p), k = manque(c, p); r.vus.push(p); if (k) { clore(r, k); continue; } r.k += POSE / p.n; r.poses++; }
  for (const r of m.values()) r.k = r.s + r.k * appoint(id);
  return faits[c + id] = [...m.values()].filter(r => r.k && !HORS.has(r.nom)).sort((a, b) => b.k - a.k);
}
export const coins = (c, id) => tousCoins(c, id).slice(0, COINS);
// « À ramasser » lit ici, pour qu'un objet ait le même lieu et la même chance sur les deux écrans.
export const trouvables = (c, id) => { const l = tousCoins(c, id); return { fois: l.reduce((s, r) => s + r.k, 0) / POSE, n: l.reduce((s, r) => s + r.pts.length + r.vus.length, 0), l }; };
// Les lieux où tomber sur un de ces objets, le plus probable d'abord : leurs chances mesurées s'additionnent, les objets posés départagent.
export function lieuxPour(objets) {
  const m = new Map(); for (const { id, l } of objets) for (const r of l) { if (r.nom === SANS_NOM) continue; const x = m.get(r.nom) || { nom: r.nom, p: r.p, s: 0, k: 0, objets: [] }; m.set(r.nom, x); if (enCaisse(id)) x.s += r.s; x.k += enCaisse(id) ? r.k : r.k * 1e-4; x.objets.push({ id, r }); }
  const l = [...m.values()].sort((a, b) => b.k - a.k); for (const x of l) x.objets.sort((a, b) => enCaisse(b.id) - enCaisse(a.id) || b.r.k - a.r.k); return l;
}
// Ce que rapporte un lieu, en moyenne : ses vingt meilleures caisses ouvertes, au prix des objets qui valent la place. Les gros lots, les clés et les armes ne comptent pas : on ne les promet pas.
const FOUILLE = 20, PLACE = 8000, GROS_LOT = 15e4; let vaut2, cours = {};
const prixDe = () => vaut2 ||= Object.keys(S.chances.objets).filter(id => S.C.objets[id]).map(id => ({ id, o: objet(id) })).filter(({ o }) => !["cles", "armes"].includes(o.f) && o.p < GROS_LOT && o.p / (o.l * o.h) >= PLACE);
export function rentables(c) {
  if (cours.an !== S.an) cours = { an: S.an }; if (cours[c]) return cours[c]; const parType = {}, m = new Map(); for (const { id, o } of prixDe()) for (const [t, q] of sortes(id)) parType[t] = (parType[t] || 0) + q * o.p;
  for (const p of releve(c)) if (parType[p.t] && S.D.loot[c]?.[p.lieu] && !manque(c, p)) { const { nom, p: la0 } = lieuDe(c, p); if (!nom || HORS.has(nom)) continue; const x = m.get(nom) || { nom, p: la0, v: [] }; m.set(nom, x); x.v.push(parType[p.t] * la(c, p.t)); }
  const l = [...m.values()].map(({ nom, p, v }) => ({ nom, p, caisses: Math.min(FOUILLE, v.length), gain: v.sort((a, b) => b - a).slice(0, FOUILLE).reduce((s, x) => s + x, 0) })).sort((a, b) => b.gain - a.gain).slice(0, 3);
  return cours[c] = l.filter(x => x.gain > l[0].gain / 3).map(x => { const objets = prixDe().map(({ id, o }) => ({ id, r: tousCoins(c, id).find(r => r.nom === x.nom), o })).filter(y => y.r?.s).sort((a, b) => b.r.s * b.o.p - a.r.s * a.o.p).slice(0, 3).map(({ id, r }) => ({ id, r })); return { ...x, s: 0, objets }; }).filter(x => x.objets.length);
}
export const classe = id => !!(S.L.objets[id] || mesure(id)); // un objet de quête, lui, n'a que ses points exacts
// Les cartes où chercher ces objets ensemble : pour un seul objet, le même ordre que cet écran. Une carte connue par les seules notes de joueurs donne les lieux cités ; sans lieu ouvert, elle n'a pas de trajet.
export function cartesPour(ids) {
  const m = new Map(); for (const id of ids) for (const x of lieux(id)) { const l = x.l.length ? trouvables(x.c, id).l : x.r.filter(r => !r.boss && !fermee(r)).map(r => ({ ...r, k: RELEVE * appoint(id) })); if (!l.length) continue; const y = m.get(x.c) || { c: x.c, k: 0, o: [] }; m.set(x.c, y); y.k += enCaisse(id) ? x.k : x.k * 1e-4; y.o.push({ id, l }); }
  return [...m.values()].sort((a, b) => b.k - a.k).map(({ c, k, o }) => ({ c, k, l: lieuxPour(o) })).filter(x => x.l.length);
}
const parSorte = (c, id, l) => sortes(id).map(([t, q]) => ({ t, q, la: la(c, t), n: l.reduce((s, r) => s + (r.l[t] || 0), 0) })).filter(x => x.n).sort((a, b) => b.n * b.q * b.la - a.n * a.q * a.la);
export const caissesDe = (c, id, l = coins(c, id)) => { const t = parSorte(c, id, l).slice(0, 3).map(x => x.t); return l.flatMap(r => r.pts).filter(p => t.includes(p.t)); }; // ses trois meilleures sortes de caisses, dans les coins conseillés
// Une carte connue par les seules notes des joueurs : la porte de la clé citée, sinon le lieu nommé, quand il est sûr. Le reste garde sa phrase, sans repère.
export const NOMMES = { customs: [[/^Ancienne station-service$|^Sur le bureau à l'intérieur$|giving tree/, "Old Gas"], [/entrepôt 3 /, "Warehouse 3"], [/ZB-1011/, "ZB-1011"]], interchange: [[/centrale électrique/, "Power Station"], [/magasin IDEA/, "IDEA"], [/magasin Goshan/, "Goshan"]], "ground-zero": [[/Tarbank/, "Tarbank"]], shoreline: [[/centrale hydroélectrique/, "Power Station"]], reserve: [[/marqués « K »/, "K Buildings"]], woods: [[/scierie/, "Sawmill"]],
  lighthouse: [[/Southern Road/, "Southern Road"], [/bâtiment 2 de traitement/, "Plant 2"], [/gare de triage|gare de fret/, "Train Yard"]], "streets-of-tarkov": [[/immeuble d'appartements Cardinal/, "Cardinal Apartments"], [/Burger Spot/, "Burger Spot"]], "the-lab": [[/zone de détente/, "Recreation Area"]] };
export const lieuNomme = (c, nom) => { const x = carte(c); return [...x.lieux || [], ...x.sorties || []].find(l => l.nom === nom); };
const posesDe = {}, poses = (c, id) => posesDe[c + id] ||= (S.points[id]?.find(p => p[0] === c)?.[1] || []).map(([x, y, z, n]) => ({ x, y, z, n })), murs = (c, id) => poses(c, id).map(p => ({ p, k: manque(c, p) })).filter(x => x.k); // posés derrière une porte dont tu n'as pas la clé
export function reperes(c, notes, id) {
  const boss = [], m = new Map(), poser = (nom, p, t, cle, dit = t) => { if (m.has(nom)) m.get(nom).vus.push(p); else m.set(nom, { nom, p, cle, t: [], notes: [], pts: [], vus: [p], l: {}, clos: {}, s: 0, poses: 0 }); m.get(nom).t.push(dit); m.get(nom).notes.push(t); };
  for (const [t, ...k] of notes) { const portes = k.map(x => [x, carte(c).serrures?.find(s => s.cle === x)]).filter(x => x[1]); for (const [x, s] of portes) poser(objet(x).c, s, t, x, portes.length > 1 && /chambres marquées/.test(t) ? "Chambre marquée" : t); if (portes.length) continue; const nom = NOMMES[c]?.find(([r]) => r.test(t))?.[1], p = nom && lieuNomme(c, nom); if (p) poser(nom, p, t); else { const q = Object.keys(PORTEURS).find(q => new RegExp(`^Sur .*\\b${q}\\b`).test(t) && chef(c, q)); if (q) boss.push(...zonesDe(c, q, t)); } }
  for (const { p, k } of id ? murs(c, id) : []) if (!m.get(objet(k).c)?.vus.some(v => v.x === p.x && v.z === p.z)) poser(objet(k).c, p, "", k, m.has(objet(k).c) ? "" : DERRIERE);
  return [...[...m.values()].sort((a, b) => !!fermee(a) - !!fermee(b)), ...boss];
}
const joindre = (l, r) => [...l.map(x => { const y = r.find(y => y.nom === x.nom); return y ? { ...x, notes: y.notes, dit: y.t } : x; }), ...r.filter(x => !l.some(y => y.nom === x.nom))].slice(0, COINS); // la note d'un endroit déjà connu le précise, les autres s'ajoutent
const DERRIERE = "Posé derrière cette porte", fermee = r => r.cle && !S.etat.cles[r.cle];
export const cartes = id => { const l = lieux(id); return fiches(id).q?.includes("Scavs") ? l : [...l, ...chasses(id, l)]; };
// Une carte où seul un boss peut l'avoir passe après les autres. Un objet que n'importe quel Scav porte ne mérite pas une chasse au boss.
const chasses = (id, l) => S.jeu.cartes.filter(c => !l.some(x => x.c === c.id)).map(({ id: c }) => { const r = porteursA(c, id).flatMap(q => zonesDe(c, q)).sort((a, b) => b.part - a.part).slice(0, 6), b = r[0] && chef(c, r[0].boss); return { c, l: [], n: [], s: 0, r, boss: r[0]?.boss, b, k: b ? b.chance * 1e-6 : 0 }; }).filter(x => x.k).sort((a, b) => b.k - a.k);
const lieux = id => S.jeu.cartes.map(({ id: c }) => { const l = coins(c, id), n = fiches(id).m?.[c] || [], s = l.reduce((s, r) => s + r.s, 0); return { c, l, n, s, r: l.length ? joindre(l, reperes(c, n)) : reperes(c, n, id), k: l.reduce((s, r) => s + r.k, 0) + RELEVE * Math.min(10, n.length) * appoint(id) + (l.length ? 0 : murs(c, id).reduce((s, x) => s + MUR / x.p.n, 0) * appoint(id)) }; }).filter(x => x.k > 0).sort((a, b) => b.k - a.k);
export const pct = s => { const p = 100 * (1 - Math.exp(-s)); return p < 1 ? "moins de 1 %" : `${Math.round(p)} %`; };
const minuscule = t => t[0].toLowerCase() + t.slice(1), contenu = (c, id, r) => { if (r.t) return [r.t.filter(Boolean).map((t, i) => i ? minuscule(t) : t).join(", ")]; const l = parSorte(c, id, [r]).map(x => `${x.n} ${enPhrase(x.t, x.n)}`), p = r.poses ? [pl(r.poses, "endroit où il est posé", "endroits où il est posé")] : []; return enCaisse(id) ? [...l, ...p] : [...p, ...l]; };
const autres = m => m.n.filter(n => !m.r.some(r => r.notes?.includes(n[0]))); // les notes qu'aucun repère ne montre
const vaut = (id, x) => x.boss ? `${x.boss}, ${part(x.b.chance)}` : enCaisse(id) ? pct(x.s) : !x.l.length && x.r.length && x.r.every(fermee) && !autres(x).length ? pl(x.r.length, "porte à clé", "portes à clé") : pl(x.r.length - x.l.length + Math.max(autres(x).length + x.r.filter(r => r.dit).length, x.l.reduce((s, r) => s + r.poses, 0)) || x.l.length, "endroit");
// Les trois meilleures cartes ouvertes, pour la fiche d'un objet : le même classement que cet écran. Une carte connue par les seules notes des joueurs n'a pas de point à montrer : elle ouvre cet écran.
export const ou = id => { const l = cartes(id).filter(x => ouverte(x.c)).slice(0, 3); return l.length ? `<h3>Où le chercher</h3><ul class="ou-ca petit">${l.map(x => `<li><button data-a="${x.l.length ? "chercher" : "tr-voir"}" data-v="${x.c}|${id}" style="${vignette(x.c, x.r[0]?.p || S.D.loot[x.c][0], 46, 7, 160)}"><b>${e(carte(x.c).nom)}</b><span>${vaut(id, x)}${enCaisse(id) && !x.boss ? " de chances" : ""}</span></button></li>`).join("")}</ul>` : ""; };
// Leurs noms, pour un résumé d'une ligne ; un objet que l'écran ne sait pas classer garde les cartes du catalogue.
export const nomsCartes = (id, n) => { const l = cartes(id).map(x => x.c).filter(ouverte); return (l.length ? l : (objet(id).ou || []).filter(ouverte)).slice(0, n).map(c => carte(c)?.nom).filter(Boolean); };

const kappa = () => (S.jeu.quetes.find(q => q.en === "Collector" || q.nom === "Collector")?.objectifs || []).filter(o => o.objets[0] && !S.etat.objectifs[o.id]).map(o => o.objets[0]);
let tous; const connus = () => tous ||= [...new Set([...Object.keys(S.L.objets), ...Object.keys(S.points), ...Object.keys(S.C.objets).filter(id => S.C.objets[id][9] === "cles")])].filter(id => S.C.objets[id] && !/^(Roubles|Euros|Dollars)$/.test(S.C.objets[id][2]));
function chercher(t) { // « toolbox » ne donne rien : on raccourcit le mot jusqu'à tomber sur « Toolset »
  const note = (o, m) => Math.max(...[3, 2, 0, 1].map(i => { const n = norme(o[i] || ""); return n === m ? 4 : n.startsWith(m) ? 3 : n.includes(" " + m) ? 2 : n.includes(m) ? 1 : 0; }));
  for (let m = norme(t).trim(); m.length > 1; m = m.slice(0, -1)) { const l = connus().map(id => [id, note(S.C.objets[id], m)]).filter(x => x[1]).sort((a, b) => b[1] - a[1] || S.C.objets[a[0]][2].length - S.C.objets[b[0]][2].length); if (l.length) return l.slice(0, 30).map(x => x[0]); if (m.length <= 3) break; }
  return [];
}
const ligne = id => { const m = cartes(id).find(x => ouverte(x.c)); return `<li>${rangee(obj(id), e(objet(id).c), m ? e((m.boss ? `${m.boss}, ` : "") + carte(m.c).nom) : fiches(id).q ? `Sur ${e(porteur(fiches(id).q[0]))}` : "Pas de lieu connu", "", `data-a="tr-objet" data-v="${id}" aria-pressed="${id === V.id}"`)}</li>`; };
const groupe = (t, l) => l.length ? `<h3 class="l-titre">${t}</h3><ul>${l.map(ligne).join("")}</ul>` : "";
const manquants = () => { const k = kappa(); return connus().filter(id => !k.includes(id) && S.L.objets[id] && besoins(id).n > combien(id)).slice(0, 20); };
function trouvailles() {
  if (V.texte.trim().length > 1) { const l = chercher(V.texte); return l.length ? groupe(pl(l.length, "objet"), l) : `<p>Rien ne porte ce nom. Essaie le nom anglais, par exemple toolset.</p>`; }
  return groupe("Il te manque maintenant", manquants()) + groupe("Il te manque pour Kappa", kappa());
}
const choisi = m => { const z = typeof V.coin === "string" && zonesDe(m.c, V.coin); return z?.length ? { ...z[0], vus: z.map(x => x.p) } : m?.r[V.coin]; }; // un endroit de la liste, ou toutes les zones d'un boss
let M, vise; // la carte reste la même d'un rendu à l'autre : la caméra glisse au lieu de sauter
function plan(id, m, neuf) {
  if (!M) { M = new Carte(document.createElement("div")); M.gene = () => M.el.parentNode.querySelectorAll(".tr-retour"); if (globalThis.ResizeObserver) new ResizeObserver(() => M.el.clientWidth && M.recadrer?.()).observe(M.el); } // la fenêtre change de taille : la carte se recadre
  $(".tr-plan>div").replaceWith(M.el); const change = M.montrer(m.c), r = choisi(m), caisses = caissesDe(m.c, id, r ? [r] : m.r), rem = parseFloat(getComputedStyle(document.documentElement).fontSize), cible = [m.c, id, V.coin].join(), phare = parSorte(m.c, id, m.l)[0]?.t;
  M.air = r ? [9 * rem, 6 * rem, 6 * rem, 6 * rem] : [7 * rem, 12 * rem, 6 * rem, 12 * rem]; M.lieux = r || m.r.length > m.l.length || !m.l.length ? carte(m.c).lieux : [];
  M.poser([...m.r.map((x, i) => ({ p: x.p, prio: 90 - i, nom: e(x.nom), fixe: true, a: "tr-coin", v: i, c: "jalon", h: `<b><strong>${e(x.boss || affiche(m.c, x))}</strong><small>${x.boss ? e(x.boss === x.nom ? raids(x.b.chance) : x.nom) : x.t ? !x.cle ? "Vu par des joueurs" : fermee(x) ? "Il te faut la clé" : "Tu as la clé" : contenu(m.c, id, x)[0]}</small></b><i>${i + 1}</i>` })).filter(() => !r),
    ...(r?.vus || []).map(p => ({ p, prio: r.boss ? 95 : 20, fixe: !!r.boss, nom: r.boss || "Il peut être posé ici", c: `pt tr-pt pres${r.boss ? " tr-boss" : ""}`, h: r.boss ? pic(r.b.portrait, "tete") : obj(id) })),
    ...(r || m.r.some(x => x.boss) ? [] : porteursA(m.c, id)).flatMap(q => zonesDe(m.c, q)).filter(z => z.part >= .05).map(z => ({ p: z.p, prio: 15, nom: z.boss, c: "pt tr-pt tr-boss", h: pic(z.b.portrait, "tete") })),
    ...caisses.map(p => ({ p, prio: p.t === phare ? 11 : 10, nom: typeContenant(p.t, 1), c: `pt tr-pt${r ? " pres" : ""}${manque(m.c, p) ? " clos" : p.t === phare ? " tr-un" : ""}`, h: r ? ic(picto(p.t)) : "" }))]);
  const place = () => { // le choix de carte flotte en haut : rien ne se pose dessous
    M.libre = [($(".tr-cartes")?.offsetHeight || 0) + 2.4 * rem, 0, 0, 0]; }, points = r ? [...caisses, ...r.vus] : m.r.map(x => x.p); place();
  const voir = doux => { const bas = !r && M.el.clientWidth > M.el.clientHeight * 1.3 && innerWidth < 1140 && points[0], k = M.el.clientWidth * .95 / dimensions(m.c).l; if (bas) M.viser([bas], { min: k, max: k, doux }); else M.viser(points, { doux }); }; // carte toute en largeur : on voit de près, autour du meilleur endroit
  M.recadrer = () => { place(); voir(false); }; if (neuf || change || vise !== cible) voir(!neuf && !change && 8); vise = cible;
}
const entre = ([, ...k]) => !k.length || k.some(x => S.etat.cles[x]), cle = k => `<button class="tr-porte${S.etat.cles[k] ? " la" : ""}" data-a="voir-objet" data-v="${k}">${obj(k)}${S.etat.cles[k] ? "Tu as la clé" : "Il te faut la clé"} ${e(objet(k).c)}</button>`, vu = ([t, ...k]) => `<li>${e(t)}${k.map(cle).join("")}</li>`;
const enPlus = r => { const k = Object.entries(r.clos).sort((a, b) => b[1] - a[1]); return k.length && { k: k[0][0], t: `${objet(k[0][0]).c}${k.length > 1 ? " et d'autres clés en ouvrent plus" : " en ouvre plus"}` }; };
const affiche = (c, r) => { const ou = r.cle && C.nomLieu(carte(c), r.p); return ou && !r.nom.toLowerCase().includes(ou.slice(0, 4).toLowerCase()) ? `${ou}, ${r.nom}` : r.nom; }; // une porte porte le nom de sa clé : on dit aussi où elle est
function cles(m) { // faut-il une clé sur cette carte ?
  const k = [...new Set([...m.l.flatMap(r => Object.keys(r.clos)), ...m.n.filter(n => !entre(n)).flatMap(n => n.slice(1)), ...m.r.filter(fermee).map(r => r.cle)])]; if (!k.length) return "Pas besoin de clé.";
  if (m.l.length || m.n.some(entre)) return `Aucune clé obligatoire, ${k.length > 1 ? `${k.length} en ouvrent plus` : `${e(objet(k[0]).c)} en ouvre plus`}.`; return k.length > 1 ? `Il te faut une clé parmi ${k.length}.` : `Il te faut la clé ${e(objet(k[0]).c)}.`;
}
const part = n => n < .01 ? "moins de 1 %" : `${Math.round(n * 100)} %`;
// Ce qu'on y ouvre, en images : ses trois meilleures sortes de caisses, l'objet lui-même s'il y est posé, ou la tête du boss.
function vignettes(c, id, r) {
  if (r.boss) return `<ul class="tr-vues"><li><span>${pic(r.b.portrait, "tete")}</span>${e(r.boss)}</li></ul>`;
  const l = parSorte(c, id, [r]).slice(0, 3).map(x => `<li><span>${ic(picto(x.t))}${photos(x.t).map(u => pic(u, "obj")).join("")}</span>${typeContenant(x.t, 1)}</li>`), p = r.poses && l.length ? [`<li><span>${obj(id)}</span>${r.poses > 1 ? `Posé, ${r.poses} endroits` : "Posé ici"}</li>`] : [];
  if (r.cle) l.unshift(`<li${S.etat.cles[r.cle] ? ' class="la"' : ""}><button data-a="voir-objet" data-v="${r.cle}">${obj(r.cle)}</button>${S.etat.cles[r.cle] ? "Tu as la clé" : "Il te faut cette clé"}</li>`);
  return l.length + p.length ? `<ul class="tr-vues">${(enCaisse(id) ? [...l, ...p] : [...p, ...l]).slice(0, 3).join("")}</ul>` : "";
}
// Un lieu : le choisi (sinon le premier) dit tout, les autres tiennent sur une ligne.
function lieu(id, m, r, i) {
  const grand = i === (typeof V.coin === "number" ? V.coin : 0), k = r.cle ? { k: r.cle, t: `${S.etat.cles[r.cle] ? "Tu as la clé" : "Il te faut la clé"} ${objet(r.cle).c}` } : enPlus(r), dit = [...new Set([r.poses && !r.pts.some(p => r.l[p.t]) ? r.poses > 1 ? `Posé, ${r.poses} endroits` : "Posé ici" : "", ...(r.boss ? [] : r.t || []), ...(r.dit || [])])].filter(t => t && t !== DERRIERE), chiffre = r.boss ? part(r.part) : enCaisse(id) && r.s ? pct(r.s) : "";
  return arret(`${grand ? "faire ouvert" : fermee(r) ? "manque" : ""}${/moins/.test(chiffre) ? " peu" : ""}`, i + 1, `<b>${e(affiche(m.c, r))}</b>${chiffre ? `<strong>${chiffre}</strong>` : ""}`, "", { geste: `data-a="tr-coin" data-v="${i}" aria-pressed="${i === V.coin}"`, plus: grand ? `${vignettes(m.c, id, r)}${dit.length ? `<p>${dit.map(e).join("<br>")}</p>` : ""}${k && !r.cle ? `<button class="tr-porte" data-a="voir-objet" data-v="${k.k}">${obj(k.k)}${e(k.t)}</button>` : ""}` : k ? `<button class="tr-cle" data-a="voir-objet" data-v="${k.k}" title="${e(k.t)}" aria-label="${e(k.t)}">${obj(k.k)}</button>` : "" });
}
// Les autres moyens de l'avoir : ce qui marche maintenant, puis les boss, puis ce qui attend encore quelque chose.
function autrement(id, m) {
  const fir = besoins(id).tous.filter(x => !x.quand).map(x => !!x.fir), rang = s => S.etat.planque[s] || 0, sac = l => `<ul class="tr-contre">${l.map(([i, n]) => `<li><button data-a="voir-objet" data-v="${i}" title="${e(objet(i).n)}" aria-label="${n} ${e(objet(i).n)}">${obj(i)}<span>${n > 0 && n < 1 ? "" : nb(n)}</span></button></li>`).join("")}</ul>`;
  const bloc = (ok, tete, nom, dit, prix = "", l) => ({ ok, nom, h: `<li${ok ? "" : ' class="attend"'}>${tete}<p><b>${e(nom)}</b><span>${e(dit)}</span></p>${prix ? `<strong>${prix}</strong>` : ""}${l && (ok || !m) ? sac(l) : ""}</li>` }), attend = q => `après ${quete(q) ? `« ${quete(q).nom} »` : "une quête"}`;
  const achete = fir.length && fir.every(Boolean) ? [] : moyens(id).map(x => bloc(x.ok, tete(x.v), vendeur(x.v), x.ok ? x.t === "achat" ? "À acheter" : "En échange de" : `${x.t === "achat" ? "Achat" : "Échange"} ${x.ferme && C.niveauVendeur(S.jeu, S.etat, x.v) >= x.n ? attend(x.q) : `à son niveau ${x.n}`}`, x.t === "achat" ? `${Math.round(x.p).toLocaleString("fr")} ₽` : "", x.t === "troc" && x.contre));
  const fabrique = S.C.crafts.filter(x => x.f[0] === id && !x.x && S.D.planque.some(s => s.id === x.s)).map(x => { const s = S.D.planque.find(y => y.id === x.s), la = rang(x.s) >= x.n, q = x.q && !S.etat.faites[x.q]; return bloc(la && !q, pic(s.i, "tete"), s.n, la && !q ? `À fabriquer, ${temps(x.t)}` : `Fabrication ${la ? attend(x.q) : `au niveau ${x.n}`}`, "", x.o); });
  const quetes = S.jeu.quetes.filter(q => S.an.statut[q.id] === "ouverte" && gain(q)[2]?.some(o => o[0] === id)).map(q => bloc(true, tete(q.vendeur), q.nom, "Récompense de quête"));
  const vus = (fiches(id).q || []).filter(q => q !== m?.boss).map(q => ({ q, ...S.jeu.cartes.filter(c => ouverte(c.id)).map(c => ({ c: c.id, b: chef(c.id, q) })).filter(x => x.b).sort((a, b) => (b.c === m?.c) - (a.c === m?.c) || b.b.chance - a.b.chance)[0] })), la = cartes(id);
  const boss = vus.filter(x => x.b).map(x => { const h = `${pic(x.b.portrait, "tete")}<p><b>${e(x.q)}</b><span>À croiser à ${e(carte(x.c).nom)}</span></p><strong>${part(x.b.chance)}</strong>`; return { ok: true, h: `<li>${la.some(y => y.c === x.c) ? `<button data-a="tr-boss" data-v="${x.c}|${e(x.q)}" aria-pressed="${x.c === m?.c && x.q === V.coin}">${h}</button>` : h}</li>` }; }), reste = vus.filter(x => !x.b).map(x => porteur(x.q));
  const tous = [...achete, ...fabrique, ...quetes], l = [...tous.filter(x => x.ok), ...boss, ...tous.filter(x => !x.ok)].filter((x, i, l) => l.findIndex(y => m && !x.ok ? !y.ok && y.nom === x.nom : y.h === x.h) === i), liste = l => `<ul class="tr-moyens${m ? "" : " seuls"}">${l.map(x => x.h).join("")}</ul>`;
  if (!l.length && !reste.length) return `<p class="tr-aucun">${m ? "Aucun autre moyen de l'avoir" : "Ni achat, ni échange, ni fabrication connus"}</p>`;
  return `<h3>${m ? "Ou l'avoir autrement" : "Comment l'avoir"}</h3>${liste(l.slice(0, 3))}${l.length > 3 ? `<details><summary>${l.length > 4 ? `Voir les ${l.length - 3} autres` : "Voir le dernier"}</summary>${liste(l.slice(3))}</details>` : ""}${reste.length ? `<p>${l.length ? "Aussi sur" : "Sur"} ${reste.map(e).join(", ")}</p>` : ""}`;
}
// La réponse et tout ce qu'il faut pour la suivre : la phrase, l'objet, les lieux dans l'ordre, les autres moyens.
function fiche(id, m, tete) {
  const a = combien(id), b = besoins(id).n, notes = (m ? autres(m) : []).sort((a, b) => entre(b) - entre(a)), chance = m?.r[0]?.boss ? `chance que ${m.r.every(r => r.boss === m.r[0].boss) ? e(leNom(m.r[0].boss)) : "le boss"} y soit` : m && enCaisse(id) ? "chance d'en trouver" : "";
  return `<aside class="tr-fiche" data-defile="tr-fiche">${tete}<button class="l-rangee l-nue tr-objet" data-a="voir-objet" data-v="${id}">${obj(id)}<span><b>${e(objet(id).n)}</b><small>${[b ? `Il t'en faut ${nb(b)}` : "", a ? `${b ? "tu" : "Tu"} en as ${nb(a)}` : ""].filter(Boolean).join(", ")}</small></span></button>
    ${moyens(id).length && besoins(id).tous.some(x => !x.quand && x.fir) ? `<p>Il t'en faut trouvé en raid : acheté ou échangé, il ne comptera pas.</p>` : ""}
    ${m?.r.length ? `<h3>Où aller${chance ? `<small>${chance}</small>` : ""}</h3>${serie(m.r.map((r, i) => lieu(id, m, r, i)), "tr-lieux")}` : ""}
    ${notes.length ? `<details class="tr-notes"${m.r.length ? "" : " open"}><summary>${m.r.length > m.l.length ? "Vu aussi" : "Vu"} par des joueurs, ${pl(notes.length, "endroit")}</summary><ul class="tr-vus">${notes.map(vu).join("")}</ul></details>` : ""}
    ${autrement(id, m)}
    <div class="tr-pied">${m?.l.length ? `<button class="l-btn" data-a="chercher" data-v="${m.c}|${id}">Voir en raid</button>` : ""}${m && !m.boss ? `<small>${mesure(id) ? "Chances relevées en raid, octobre 2025" : "Pas de chance mesurée pour cet objet"}</small>` : ""}</div></aside>`;
}
const leNom = q => /^(Cultists|Rogues|Scav Raiders)$/.test(q) ? `les ${q}` : q;
function phrase(id, m, a) { // la réponse : quelle carte, quoi ouvrir ; ailleurs, ce qu'on y perd
  const nom = e(objet(id).c), ici = e(carte(m.c).nom), t = parSorte(m.c, id, m.l)[0]?.t; if (m === a[0] && m.boss) return `${nom} : cherche ${e(leNom(m.boss))} à ${ici}`; if (m !== a[0]) return `${nom} à ${ici} : ${enCaisse(id) && a[0].s > m.s ? `${pct(m.s)} de chances, contre ${pct(a[0].s)} à ${e(carte(a[0].c).nom)}` : `${e(carte(a[0].c).nom)} reste mieux`}`;
  return `${nom} : va à ${ici}${t && (enCaisse(id) || !mesure(id) && !m.l[0].poses) ? `, ouvre les ${enPhrase(t, 2)}` : ""}`;
}
function trouver(p, neuf) {
  if (!V.id) V.id = manquants()[0] || kappa()[0] || connus()[0];
  const l = cartes(V.id), a = l.filter(x => ouverte(x.c)), m = a.find(x => x.c === V.carte) || a[0], mieux = l[0] && !ouverte(l[0].c) ? l[0] : null, nom = e(objet(V.id).c), haut = a[0]?.k || 1, x = fiches(V.id);
  const focus = document.activeElement?.id === "tr-texte"; if (!m || !choisi(m)) V.coin = null;
  p.innerHTML = `<nav class="tr-liste" aria-label="Objets"><label><input id="tr-texte" class="l-champ" type="search" placeholder="Quel objet cherches-tu ?" value="${e(V.texte)}" autocomplete="off" aria-label="Quel objet cherches-tu ?"></label><div data-defile="tr-liste">${trouvailles()}</div></nav>
    ${fiche(V.id, m, `<header><h1>${m ? phrase(V.id, m, a) : `${nom} : ${x.q ? `à prendre sur ${e(porteur(x.q.includes("Scavs") ? "Scavs" : x.q[0]))}` : mieux ? `va à ${e(carte(mieux.c).nom)}` : "pas de lieu connu"}`}</h1>${m ? `<p>${enCaisse(V.id) && m.s ? `<b>${pct(m.s)} de chances</b> en ouvrant tout ${m.l.length > 1 ? `aux ${m.l.length} endroits` : "à cet endroit"}. ` : mesure(V.id) ? m.boss ? "" : "Rare dans les caisses, cherche-le plutôt posé. " : ""}${m.boss ? `${e(m.boss)} : ${raids(m.b.chance)}${m.r.length > 1 ? `, dans une des ${m.r.length} zones de la carte` : ""}.` : cles(m)}</p>` : ""}${mieux ? `<p>${m ? `Encore mieux à ${e(carte(mieux.c).nom)}, que tu n'as pas ouverte` : "Tu n'as pas encore ouvert cette carte"}</p>` : ""}</header>`)}
    <section class="tr">${m ? `<div class="tr-plan"><div></div>${V.coin === null ? "" : `<button class="tr-retour" data-a="tr-coin" data-v="${V.coin}">${ic("precedent")}Toute la carte</button>`}</div><div class="tr-cartes l-plaque" role="group" aria-label="Cartes, de la meilleure à la moins bonne">${a.slice(0, 6).map((x, i) => `<button data-a="tr-carte" data-v="${x.c}" aria-pressed="${x === m}"><b>${i + 1}. ${e(carte(x.c).nom.replace(" of Tarkov", ""))}</b><small>${vaut(V.id, x)}</small><i style="--k:${Math.max(.06, x.k / haut).toFixed(2)}"></i></button>`).join("")}</div>` : x.q || mieux ? "" : `<p class="tr-rien">Le wiki ne dit pas où il tombe, et aucun point du jeu ne le cite.</p>`}</section>`;
  if (m) plan(V.id, m, neuf);
  p.classList.toggle("sans-objet", !$(".tr-liste li"));
  if (focus || neuf && matchMedia("(hover:hover) and (min-width:1140px)").matches) { const i = $("#tr-texte"); i.focus({ preventScroll: true }); i.setSelectionRange(i.value.length, i.value.length); }
}
document.addEventListener("input", ev => { if (ev.target.id !== "tr-texte") return; V.texte = ev.target.value; $(".tr-liste>div").innerHTML = trouvailles(); $("#page").classList.toggle("sans-objet", !$(".tr-liste li")); });
document.addEventListener("keydown", ev => { if (ev.target.id === "tr-texte" && ev.key === "Enter") $(".tr-liste button")?.click(); });
export const descendre = q => { if (innerWidth <= 1139) $(q)?.scrollIntoView({ block: "start" }); }; // en étroit tout est empilé : la réponse vient sous le doigt
export const vues = { "autre/trouver": trouver };
export const actions = { "tr-objet": v => { V.id = v; V.carte = V.coin = null; if (S.page === "autre" && S.sous.autre === "trouver") { rendre(); descendre(".tr"); } else { V.texte = ""; aller("autre", { sous: { ...S.sous, autre: "trouver" } }); } }, "tr-carte": v => { V.carte = v; V.coin = null; rendre(); }, "tr-coin": v => { V.coin = V.coin === +v ? null : +v; rendre(); },
  "tr-boss": v => { const [c, q] = v.split("|"); V.coin = V.carte === c && V.coin === q ? null : q; V.carte = c; rendre(); descendre(".tr"); },
  "tr-voir": v => { const [c, id] = v.split("|"); Object.assign(V, { id, carte: c, coin: null, texte: "" }); aller("autre", { sous: { ...S.sous, autre: "trouver" } }); } };
