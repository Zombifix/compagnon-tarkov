// Trouver un objet : la meilleure carte, les coins à fouiller, et les endroits relevés par les joueurs. Tout est une estimation, jamais une promesse.
import { e, pl, ic } from "../outils.js"; import * as C from "../cerveau.js"; import { norme } from "../vues.js"; import { S, nb, obj, objet, carte, besoins, rendre, aller, $ } from "./demo.js";
import { Carte, vignette } from "./carte.js"; import { typeContenant, enPhrase, picto, releve } from "./points.js"; import { serrure } from "./secteurs.js"; import { combien } from "./coffre.js"; import { comment, feuille } from "./avoir.js";

const COINS = 4, POSE = .3, RELEVE = .03, MUR = .01; // quatre arrêts par raid ; le poids d'un objet posé, d'un endroit relevé et d'un objet derrière une porte fermée, réglés à la main
const HORS = new Set(["Lightkeeper Island"]); // fermée tant que Lightkeeper n'est pas ouvert
const V = { id: null, carte: null, coin: null, texte: "" };
const ouverte = c => !S.etat.cartes || S.etat.cartes.includes(c), fiches = id => S.L.objets[id] || cleSur(id);
const porteur = q => q === "Scavs" ? "les Scavs" : q;
const cleSur = id => { const a = S.A.cles[id], q = a?.chez.length ? a.chez : a?.commun ? ["Scavs"] : null; return q ? { q } : {}; }; // une clé que le wiki des lieux ne cite pas : qui la porte
// Une caisse vaut la chance d'y trouver l'objet, mesurée en raid, fois la part des raids où elle est là. Sans mesure : une chance sur tout ce que cette sorte de caisse peut contenir.
const mesure = id => !!S.chances.objets[id], sortes = id => mesure(id) ? Object.entries(S.chances.objets[id]) : (fiches(id).c || []).map(t => [t, 1 / S.L.sortes[t]]), la = (c, t) => S.chances.la[c]?.[t] ?? 1;
// Au-dessus d'une chance sur cent dans sa meilleure caisse, les chances mesurées décident seules. En dessous, il se trouve surtout posé quelque part.
const enCaisse = id => mesure(id) && Math.max(...sortes(id).map(x => x[1])) >= .01, appoint = id => enCaisse(id) ? 1e-4 : 1; // les objets posés ne font que départager : l'ordre suit les chances affichées
export const manque = (c, p) => { const k = serrure(carte(c), p)?.cle; return k && !S.etat.cles[k] ? k : null; };
const lots = {}, noms = {}, lot = (c, t) => (lots[c] ||= Map.groupBy(releve(c).filter(p => p.lieu >= 0), p => p.t)).get(t) || [], nomme = (c, i) => noms[c + i] ||= S.D.loot[c][i].nom || C.nomLieu(carte(c), S.D.loot[c][i]) || "";
// Un coin additionne ses caisses ouvertes et les objets posés à côté. Ce qui est derrière une porte dont tu n'as pas la clé est compté à part.
export function coins(c, id) {
  const L = S.D.loot[c] || [], m = new Map(), lieu = i => { const nom = nomme(c, i), k = nom || i; if (!m.has(k)) m.set(k, { nom: nom || "Coin sans nom", p: L[i], pts: [], k: 0, s: 0, l: {}, poses: 0, vus: [], clos: {} }); return m.get(k); }, clore = (r, k) => { r.clos[k] = (r.clos[k] || 0) + 1; };
  for (const [t, q] of sortes(id)) for (const p of lot(c, t)) if (L[p.lieu]) { const r = lieu(p.lieu), k = manque(c, p); r.pts.push(p); if (k) { clore(r, k); continue; } r.s -= Math.log(1 - Math.min(.999, q * la(c, t))); r.l[t] = (r.l[t] || 0) + 1; }
  for (const [px, y, pz, n] of S.points[id]?.find(p => p[0] === c)?.[1] || []) { const i = L.map((l, i) => [i, Math.hypot(l.x - px, l.z - pz)]).sort((a, b) => a[1] - b[1])[0]?.[0]; if (i !== undefined) { const r = lieu(i), k = manque(c, { x: px, y, z: pz }); r.vus.push({ x: px, y, z: pz }); if (k) { clore(r, k); continue; } r.k += POSE / n; r.poses++; } }
  for (const r of m.values()) r.k = r.s + r.k * appoint(id);
  return [...m.values()].filter(r => r.k && !HORS.has(r.nom)).sort((a, b) => b.k - a.k).slice(0, COINS);
}
const parSorte = (c, id, l) => sortes(id).map(([t, q]) => ({ t, q, la: la(c, t), n: l.reduce((s, r) => s + (r.l[t] || 0), 0) })).filter(x => x.n).sort((a, b) => b.n * b.q * b.la - a.n * a.q * a.la);
export const caissesDe = (c, id, l = coins(c, id)) => { const t = parSorte(c, id, l).slice(0, 3).map(x => x.t); return l.flatMap(r => r.pts).filter(p => t.includes(p.t)); }; // ses trois meilleures sortes de caisses, dans les coins conseillés
// Une carte connue par les seules notes des joueurs : la porte de la clé citée, sinon le lieu nommé, quand il est sûr. Le reste garde sa phrase, sans repère.
export const NOMMES = { customs: [[/^Ancienne station-service$|^Sur le bureau à l'intérieur$|giving tree/, "Old Gas"], [/entrepôt 3 /, "Warehouse 3"], [/ZB-1011/, "ZB-1011"]], interchange: [[/centrale électrique/, "Power Station"], [/magasin IDEA/, "IDEA"], [/magasin Goshan/, "Goshan"]], "ground-zero": [[/Tarbank/, "Tarbank"]], shoreline: [[/centrale hydroélectrique/, "Power Station"]], reserve: [[/marqués « K »/, "K Buildings"]], woods: [[/scierie/, "Sawmill"]],
  lighthouse: [[/Southern Road/, "Southern Road"], [/bâtiment 2 de traitement/, "Plant 2"], [/gare de triage|gare de fret/, "Train Yard"]], "streets-of-tarkov": [[/immeuble d'appartements Cardinal/, "Cardinal Apartments"], [/Burger Spot/, "Burger Spot"]], "the-lab": [[/zone de détente/, "Recreation Area"]] };
export const lieuNomme = (c, nom) => { const x = carte(c); return [...x.lieux || [], ...x.sorties || []].find(l => l.nom === nom); };
const poses = (c, id) => (S.points[id]?.find(p => p[0] === c)?.[1] || []).map(([x, y, z, n]) => ({ x, y, z, n })), murs = (c, id) => poses(c, id).map(p => ({ p, k: manque(c, p) })).filter(x => x.k); // posés derrière une porte dont tu n'as pas la clé
export function reperes(c, notes, id) {
  const m = new Map(), poser = (nom, p, t, cle, dit = t) => { if (m.has(nom)) m.get(nom).vus.push(p); else m.set(nom, { nom, p, cle, t: [], notes: [], pts: [], vus: [p], l: {}, clos: {}, s: 0, poses: 0 }); m.get(nom).t.push(dit); m.get(nom).notes.push(t); };
  for (const [t, ...k] of notes) { const portes = k.map(x => [x, carte(c).serrures?.find(s => s.cle === x)]).filter(x => x[1]); for (const [x, s] of portes) poser(objet(x).c, s, t, x, portes.length > 1 && /chambres marquées/.test(t) ? "Chambre marquée" : t); if (portes.length) continue; const nom = NOMMES[c]?.find(([r]) => r.test(t))?.[1], p = nom && lieuNomme(c, nom); if (p) poser(nom, p, t); }
  for (const { p, k } of id ? murs(c, id) : []) if (!m.get(objet(k).c)?.vus.some(v => v.x === p.x && v.z === p.z)) poser(objet(k).c, p, "", k, m.has(objet(k).c) ? "" : "Posé derrière cette porte");
  return [...m.values()].sort((a, b) => !!fermee(a) - !!fermee(b));
}
const joindre = (l, r) => [...l.map(x => { const y = r.find(y => y.nom === x.nom); return y ? { ...x, notes: y.notes, dit: y.t } : x; }), ...r.filter(x => !l.some(y => y.nom === x.nom))].slice(0, COINS); // la note d'un endroit déjà connu le précise, les autres s'ajoutent
const fermee = r => r.cle && !S.etat.cles[r.cle];
const cartes = id => S.jeu.cartes.map(({ id: c }) => { const l = coins(c, id), n = fiches(id).m?.[c] || [], s = l.reduce((s, r) => s + r.s, 0); return { c, l, n, s, r: l.length ? joindre(l, reperes(c, n)) : reperes(c, n, id), k: l.reduce((s, r) => s + r.k, 0) + RELEVE * Math.min(10, n.length) * appoint(id) + (l.length ? 0 : murs(c, id).reduce((s, x) => s + MUR / x.p.n, 0) * appoint(id)) }; }).filter(x => x.k > 0).sort((a, b) => b.k - a.k);
const pct = s => { const p = 100 * (1 - Math.exp(-s)); return p < 1 ? "moins de 1 %" : `${Math.round(p)} %`; }, sur = q => q >= .95 ? "à coup sûr" : q >= .5 ? "1 chance sur 2" : `1 chance sur ${(q > .01 ? Math.round(1 / q) : +(1 / q).toPrecision(2)).toLocaleString("fr")}`;
const minuscule = t => t[0].toLowerCase() + t.slice(1), contenu = (c, id, r) => { if (r.t) return [r.t.filter(Boolean).map((t, i) => i ? minuscule(t) : t).join(", ")]; const l = parSorte(c, id, [r]).map(x => `${x.n} ${enPhrase(x.t, x.n)}`), p = r.poses ? [pl(r.poses, "endroit où il est posé", "endroits où il est posé")] : []; return enCaisse(id) ? [...l, ...p] : [...p, ...l]; };
const autres = m => m.n.filter(n => !m.r.some(r => r.notes?.includes(n[0]))); // les notes qu'aucun repère ne montre
const vaut = (id, x) => enCaisse(id) ? pct(x.s) : !x.l.length && x.r.length && x.r.every(fermee) && !autres(x).length ? pl(x.r.length, "porte à clé", "portes à clé") : pl(x.r.length - x.l.length + Math.max(autres(x).length + x.r.filter(r => r.dit).length, x.l.reduce((s, r) => s + r.poses, 0)) || x.l.length, "endroit");
// Les trois meilleures cartes ouvertes, pour la fiche d'un objet : le même classement que cet écran. Une carte connue par les seules notes des joueurs n'a pas de point à montrer : elle ouvre cet écran.
export const ou = id => { const l = cartes(id).filter(x => ouverte(x.c)).slice(0, 3); return l.length ? `<h3>Où le chercher</h3><ul class="ou-ca petit">${l.map(x => `<li><button data-a="${x.l.length ? "chercher" : "tr-voir"}" data-v="${x.c}|${id}" style="${vignette(x.c, x.r[0]?.p || S.D.loot[x.c][0], 46, 7, 160)}"><b>${e(carte(x.c).nom)}</b><span>${vaut(id, x)}${enCaisse(id) ? " de chances" : ""}</span></button></li>`).join("")}</ul>` : ""; };
// Leurs noms, pour un résumé d'une ligne ; un objet que l'écran ne sait pas classer garde les cartes du catalogue.
export const nomsCartes = (id, n) => { const l = cartes(id).map(x => x.c).filter(ouverte); return (l.length ? l : (objet(id).ou || []).filter(ouverte)).slice(0, n).map(c => carte(c)?.nom).filter(Boolean); };

const kappa = () => (S.jeu.quetes.find(q => q.en === "Collector" || q.nom === "Collector")?.objectifs || []).filter(o => o.objets[0] && !S.etat.objectifs[o.id]).map(o => o.objets[0]);
let tous; const connus = () => tous ||= [...new Set([...Object.keys(S.L.objets), ...Object.keys(S.points), ...Object.keys(S.C.objets).filter(id => S.C.objets[id][9] === "cles")])].filter(id => S.C.objets[id] && !/^(Roubles|Euros|Dollars)$/.test(S.C.objets[id][2]));
function chercher(t) { // « toolbox » ne donne rien : on raccourcit le mot jusqu'à tomber sur « Toolset »
  const note = (o, m) => Math.max(...[3, 2, 0, 1].map(i => { const n = norme(o[i] || ""); return n === m ? 4 : n.startsWith(m) ? 3 : n.includes(" " + m) ? 2 : n.includes(m) ? 1 : 0; }));
  for (let m = norme(t).trim(); m.length > 1; m = m.slice(0, -1)) { const l = connus().map(id => [id, note(S.C.objets[id], m)]).filter(x => x[1]).sort((a, b) => b[1] - a[1] || S.C.objets[a[0]][2].length - S.C.objets[b[0]][2].length); if (l.length) return l.slice(0, 30).map(x => x[0]); if (m.length <= 3) break; }
  return [];
}
const ligne = id => { const m = cartes(id).find(x => ouverte(x.c)); return `<li><button data-a="tr-objet" data-v="${id}" aria-pressed="${id === V.id}">${obj(id)}<b>${e(objet(id).c)}</b><small>${m ? e(carte(m.c).nom) : fiches(id).q ? `Sur ${e(porteur(fiches(id).q[0]))}` : "Pas de lieu connu"}</small></button></li>`; };
const groupe = (t, l) => l.length ? `<h3>${t}</h3><ul>${l.map(ligne).join("")}</ul>` : "";
const manquants = () => { const k = kappa(); return connus().filter(id => !k.includes(id) && S.L.objets[id] && besoins(id).n > combien(id)).slice(0, 20); };
function trouvailles() {
  if (V.texte.trim().length > 1) { const l = chercher(V.texte); return l.length ? groupe(pl(l.length, "objet"), l) : `<p>Rien ne porte ce nom. Essaie le nom anglais, par exemple toolset.</p>`; }
  return groupe("Il te manque maintenant", manquants()) + groupe("Il te manque pour Kappa", kappa());
}
let M, vise; // la carte reste la même d'un rendu à l'autre : la caméra glisse au lieu de sauter
function plan(id, m, neuf) {
  if (!M) { M = new Carte(document.createElement("div")); M.gene = () => M.el.parentNode.querySelectorAll(".tr-retour"); }
  $(".tr-plan>div").replaceWith(M.el); const change = M.montrer(m.c), r = m.r[V.coin], caisses = caissesDe(m.c, id, r ? [r] : m.r), rem = parseFloat(getComputedStyle(document.documentElement).fontSize), cible = [m.c, id, V.coin].join(), phare = parSorte(m.c, id, m.l)[0]?.t;
  M.air = r ? [9 * rem, 6 * rem, 6 * rem, 6 * rem] : [9 * rem, 12 * rem, 6 * rem, 12 * rem]; M.lieux = r || m.r.length > m.l.length || !m.l.length ? carte(m.c).lieux : [];
  M.poser([...m.r.map((x, i) => ({ p: x.p, prio: 90 - i, nom: e(x.nom), fixe: true, a: "tr-coin", v: i, c: "jalon", h: `<b><strong>${e(x.nom)}</strong><small>${x.t ? !x.cle ? "Vu par des joueurs" : fermee(x) ? "Il te faut la clé" : "Tu as la clé" : contenu(m.c, id, x)[0]}</small></b><i>${i + 1}</i>` })).filter(() => !r),
    ...(r?.vus || []).map(p => ({ p, prio: 20, nom: "Il peut être posé ici", c: "pt tr-pt pres", h: obj(id) })),
    ...caisses.map(p => ({ p, prio: p.t === phare ? 11 : 10, nom: typeContenant(p.t, 1), c: `pt tr-pt${r ? " pres" : ""}${manque(m.c, p) ? " clos" : p.t === phare ? " tr-un" : ""}`, h: r ? ic(picto(p.t)) : "" }))]);
  if (neuf || change || vise !== cible) M.viser(r ? [...caisses, ...r.vus] : m.r.map(x => x.p), { doux: !neuf && !change && 8 }); vise = cible;
}
const entre = ([, ...k]) => !k.length || k.some(x => S.etat.cles[x]), cle = k => `<button data-a="voir-objet" data-v="${k}" class="${S.etat.cles[k] ? "la" : ""}">${obj(k)}${S.etat.cles[k] ? `Tu as la clé ${e(objet(k).c)}` : `Il te faut la clé ${e(objet(k).c)}`}</button>`, vu = ([t, ...k]) => `<li>${e(t)}${k.map(cle).join("")}</li>`;
const avec = r => { const k = Object.entries(r.clos).sort((a, b) => b[1] - a[1]), n = k.reduce((s, x) => s + x[1], 0); return k.length ? `<em>${obj(k[0][0])}${n} de plus avec ${k.length > 1 ? `${k.length} clés, dont` : "la clé"} ${e(objet(k[0][0]).c)}</em>` : ""; };
function cles(m) { // faut-il une clé sur cette carte ?
  const k = [...new Set([...m.l.flatMap(r => Object.keys(r.clos)), ...m.n.filter(n => !entre(n)).flatMap(n => n.slice(1)), ...m.r.filter(fermee).map(r => r.cle)])]; if (!k.length) return "Pas besoin de clé.";
  if (m.l.length || m.n.some(entre)) return `Aucune clé obligatoire, ${k.length > 1 ? `${k.length} en ouvrent plus` : `${e(objet(k[0]).c)} en ouvre plus`}.`; return k.length > 1 ? `Il te faut une clé parmi ${k.length}.` : `Il te faut la clé ${e(objet(k[0]).c)}.`;
}
function fiche(id, m) {
  const x = fiches(id), a = combien(id), b = besoins(id).n, vus = (m ? autres(m) : []).sort((a, b) => entre(b) - entre(a)), quoi = m ? parSorte(m.c, id, m.l) : []; // ce qui t'est ouvert d'abord
  return `<aside class="tr-fiche" data-defile="tr-fiche"><header>${obj(id)}<p><b>${e(objet(id).n)}</b><span>${[b ? `Il t'en faut ${nb(b)}` : "", a ? `${b ? "tu" : "Tu"} en as ${nb(a)}` : ""].filter(Boolean).join(", ")}</span></p></header>
    ${quoi.length ? `<h3>Quoi ouvrir</h3><ul class="tr-quoi">${quoi.slice(0, 3).map(q => `<li>${ic(picto(q.t))}<b>${typeContenant(q.t, 1)}</b>${mesure(id) ? `<strong>${sur(q.q)}</strong>` : ""}<span>${mesure(id) ? `${pl(q.n, "emplacement")}, ${q.la > .94 ? "toujours là" : `là ${Math.round(q.la * 10) || 1} raid${q.la >= .15 ? "s" : ""} sur 10`}` : pl(q.n, "emplacement")}</span></li>`).join("")}</ul>` : ""}
    ${m?.r.length ? `<h3>Où aller à ${e(carte(m.c).nom)}</h3><ol>${m.r.map((r, i) => `<li><button data-a="tr-coin" data-v="${i}" aria-pressed="${i === V.coin}"><b>${e(r.nom)}</b>${enCaisse(id) && r.s ? `<strong>${pct(r.s)}</strong>` : ""}<span>${[...contenu(m.c, id, r).slice(0, 2), ...(r.dit || []).map(minuscule)].join(", ")}</span>${avec(r)}</button>${r.cle ? cle(r.cle) : ""}</li>`).join("")}</ol>` : ""}
    ${vus.length ? `<h3>${m.r.length > m.l.length ? "Vu aussi" : "Vu ici"} par des joueurs</h3><ul class="tr-vus">${vus.slice(0, 5).map(vu).join("")}</ul>${vus.length > 5 ? `<details><summary>${vus.length > 6 ? `Voir les ${vus.length - 5} autres` : "Voir le dernier"}</summary><ul class="tr-vus">${vus.slice(5).map(vu).join("")}</ul></details>` : ""}` : ""}
    ${x.q ? `<h3>Il peut être sur</h3><p>${x.q.map(e).join(", ")}</p>` : ""}
    ${m ? `<p class="tr-source">${mesure(id) ? `Chances relevées en raid, octobre 2025.` : quoi.length ? "Pas de chance mesurée pour cet objet : classé d'après le nombre de caisses." : "Pas de chance mesurée pour un objet posé."}</p>` : ""}
    <div class="gestes">${m?.l.length ? `<button class="grand" data-a="chercher" data-v="${m.c}|${id}">Voir en raid</button>` : ""}<button class="doux" data-a="tr-avoir" data-v="${id}">Autres moyens de l'avoir</button></div></aside>`;
}
function phrase(id, m, a) { // la réponse : quelle carte, quoi ouvrir ; ailleurs, ce qu'on y perd
  const nom = e(objet(id).c), ici = e(carte(m.c).nom), t = parSorte(m.c, id, m.l)[0]?.t; if (m !== a[0]) return `${nom} à ${ici} : ${enCaisse(id) && a[0].s > m.s ? `${pct(m.s)} de chances, contre ${pct(a[0].s)} à ${e(carte(a[0].c).nom)}` : `${e(carte(a[0].c).nom)} reste mieux`}`;
  return `${nom} : va à ${ici}${t && (enCaisse(id) || !mesure(id) && !m.l[0].poses) ? `, ouvre les ${enPhrase(t, 2)}` : ""}`;
}
function trouver(p, neuf) {
  if (!V.id) V.id = manquants()[0] || kappa()[0] || connus()[0];
  const l = cartes(V.id), a = l.filter(x => ouverte(x.c)), m = a.find(x => x.c === V.carte) || a[0], mieux = l[0] && !ouverte(l[0].c) ? l[0] : null, nom = e(objet(V.id).c), haut = a[0]?.k || 1, x = fiches(V.id);
  const focus = document.activeElement?.id === "tr-texte"; if (!m?.r[V.coin]) V.coin = null;
  p.innerHTML = `<nav class="tr-liste" aria-label="Objets"><label><input id="tr-texte" type="search" placeholder="Quel objet cherches-tu ?" value="${e(V.texte)}" autocomplete="off" aria-label="Quel objet cherches-tu ?"></label><div data-defile="tr-liste">${trouvailles()}</div></nav>
    <section class="tr"><header><h1>${m ? phrase(V.id, m, a) : `${nom} : ${x.q ? `à prendre sur ${e(porteur(x.q[0]))}` : "pas de lieu connu"}`}</h1>${m ? `<p>${enCaisse(V.id) && m.s ? `<b>${pct(m.s)} de chances</b> en ouvrant tout ${m.l.length > 1 ? `aux ${m.l.length} endroits` : "à cet endroit"}. ` : mesure(V.id) ? "Rare dans les caisses, cherche-le plutôt posé. " : ""}${cles(m)}</p>` : ""}${mieux ? `<p>Encore mieux à ${e(carte(mieux.c).nom)}, que tu n'as pas ouverte</p>` : ""}</header>
    ${m ? `<div class="tr-cartes" role="group" aria-label="Cartes, de la meilleure à la moins bonne">${a.slice(0, 6).map((x, i) => `<button data-a="tr-carte" data-v="${x.c}" aria-pressed="${x === m}"><b>${i + 1}. ${e(carte(x.c).nom.replace(" of Tarkov", ""))}</b><small>${vaut(V.id, x)}</small><i style="--k:${Math.max(.06, x.k / haut).toFixed(2)}"></i></button>`).join("")}</div><div class="tr-plan"><div></div>${V.coin === null ? "" : `<button class="tr-retour" data-a="tr-coin" data-v="${V.coin}">${ic("precedent")}Toute la carte</button>`}</div>` : x.q ? "" : `<p class="tr-rien">Le wiki ne dit pas où il tombe, et aucun point du jeu ne le cite. Regarde les autres moyens de l'avoir.</p>`}</section>${fiche(V.id, m)}`;
  if (m) plan(V.id, m, neuf);
  p.classList.toggle("sans-objet", !$(".tr-liste li"));
  if (focus || neuf && matchMedia("(hover:hover)").matches) { const i = $("#tr-texte"); i.focus({ preventScroll: true }); i.setSelectionRange(i.value.length, i.value.length); }
}
document.addEventListener("input", ev => { if (ev.target.id !== "tr-texte") return; V.texte = ev.target.value; $(".tr-liste>div").innerHTML = trouvailles(); $("#page").classList.toggle("sans-objet", !$(".tr-liste li")); });
document.addEventListener("keydown", ev => { if (ev.target.id === "tr-texte" && ev.key === "Enter") $(".tr-liste button")?.click(); });
export const descendre = q => { if (innerWidth <= 1100) $(q)?.scrollIntoView({ block: "start" }); }; // en étroit tout est empilé : la réponse vient sous le doigt
export const vues = { "autre/trouver": trouver };
export const actions = { "tr-objet": v => { V.id = v; V.carte = V.coin = null; if (S.page === "autre" && S.sous.autre === "trouver") { rendre(); descendre(".tr"); } else { V.texte = ""; aller("autre", { sous: { ...S.sous, autre: "trouver" } }); } }, "tr-carte": v => { V.carte = v; V.coin = null; rendre(); }, "tr-coin": v => { V.coin = V.coin === +v ? null : +v; rendre(); },
  "tr-voir": v => { const [c, id] = v.split("|"); Object.assign(V, { id, carte: c, coin: null, texte: "" }); aller("autre", { sous: { ...S.sous, autre: "trouver" } }); },
  "tr-avoir": id => feuille(objet(id).c, `${besoins(id).tous.some(x => !x.quand && x.fir) ? `<p class="lis">Il t'en faut trouvé en raid : acheté ou échangé, il ne comptera pas.</p>` : ""}${comment(id)}`) };
