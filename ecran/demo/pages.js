// Préparer, quêtes, butin : une décision par écran, le détail à droite.
import { nomsCartes } from "./trouver.js"; import { e, ic } from "../outils.js"; import * as C from "../cerveau.js";
import { S, $, nb, obj, objet, tete, vendeur, carte, quete, maj, versCarte, rendre as tout, aller, ouvrir, besoins } from "./demo.js"; import { vignette } from "./carte.js"; import * as Raid from "./raid.js"; import { comment, moyens } from "./avoir.js"; import { coffre, combien } from "./coffre.js"; import { compte } from "./tri.js"; import * as Volet from "./volet.js";
export const seg = (a, l, v) => `<div class="seg l-onglets" role="group">${l.map(([id, n]) => `<button data-a="${a}" data-v="${id}" aria-pressed="${id === v}">${n}</button>`).join("")}</div>`, roubles = n => Math.round(n).toLocaleString("fr-FR").replace(/\s/g, " ") + " ₽", duree = s => s >= 36e2 ? `${Math.floor(s / 3600)} h${s % 3600 ? " " + String(Math.round(s % 3600 / 60)).padStart(2, "0") : ""}` : `${Math.round(s / 60)} min`;

// ---------- Quêtes ----------
export const gain = q => S.X.recomp[q.id] || [0, 0, []];
export const cartesDe = q => [...new Set(q.objectifs.flatMap(o => o.lieux.length ? o.lieux.map(l => l.carte) : o.cartes.length <= 2 ? o.cartes : []))].map(carte).filter(Boolean);
export const gagne = q => { const [arg, rep, obs] = gain(q); return `<h3>Tu gagnes</h3><ul class="gagne">${arg ? `<li>${ic("argent")}<b>${nb(arg)} ₽</b></li>` : ""}${rep ? `<li>${tete(q.vendeur)}<b>+ ${String(rep).replace(".", ",")}</b></li>` : ""}<li><b>${nb(q.xp)} XP</b></li>${obs.map(([id, n]) => `<li>${obj(id)}<b>${n > 1 ? "×" + n : e(objet(id).c)}</b></li>`).join("")}</ul>`; };

// ---------- Clés ----------
// Les vraies photos du wiki, une à la fois : où la clé apparaît, sa porte, la pièce derrière. Une clé que tu as déjà n'a plus à être trouvée.
const SERIES = { photos: "Où elle apparaît", porte: "Sa porte", piece: "Derrière la porte" }, WIKI = "https://escapefromtarkov.fandom.com/wiki/";
const HASARD = [["Jackets.png", "Dans une veste", "Jacket"], ["Drawers.png", "Dans un tiroir", "Drawer"], ["DeadScav.png", "Dans les poches d'un Scav", "Dead_Scav"]]; // sans endroit fixe : ce qu'il faut fouiller
const photosCle = (id, s) => { const f = S.A.cles[id], l = f?.[s] || []; return s !== "photos" ? l.map(x => [x]) : S.etat.cles[id] ? [] : l.length || !f?.commun ? l.map(x => [x]) : HASARD; };
const seriesCle = id => S.jeu.objets[id]?.wiki ? Object.keys(SERIES).filter(s => photosCle(id, s).length) : [];
export function vueCle(id, s = seriesCle(id)[0], n = 0) {
  const b = $("#dessus .cle-photos"); if (!b || !s) return; n = +n; const l = photosCle(id, s), [nom, dit = "", page] = l[n], f = b.closest(".feuille"), va = i => `data-a="vue-cle" data-v="${id}|${s}|${(i + l.length) % l.length}"`;
  b.innerHTML = `<div class="l-onglets" role="group" aria-label="Photos">${seriesCle(id).map(x => `<button data-a="vue-cle" data-v="${id}|${x}|0" aria-pressed="${x === s}">${SERIES[x]}</button>`).join("")}</div><div class="page-wiki"><p>J'ouvre la photo du wiki</p></div>${l.length > 1 || dit ? `<figcaption><span>${e(dit)}</span>${l.length > 1 ? `<span class="endroits"><button ${va(n - 1)} aria-label="Photo précédente">‹</button><span>${n + 1} / ${l.length}</span><button ${va(n + 1)} aria-label="Photo suivante">›</button></span>` : ""}</figcaption>` : ""}`;
  f.dataset.defile = "cle"; Volet.poserPhoto(b, page ? WIKI + page : S.jeu.objets[id].wiki, page ? [nom] : [nom, ...l.map(x => x[0]).filter(x => x !== nom)], () => { f.classList.toggle("en-plein"); dispatchEvent(new Event("scroll")); }); // le volet se remet à sa place
}
export function ficheCle(id) {
  const k = C.bilanCles(S.jeu, S.etat, S.an).find(k => k.id === id), o = S.jeu.objets[id]; if (!k) return `<div class="grand-objet">${obj(id)}</div><h1>${e(o.nom)}</h1><p class="verdict bof">Porte inconnue</p>`; const v = C.verdictCle(k), cs = Object.keys(k.cartes);
  const l = seriesCle(id), dit = `<div class="tete-cle">${obj(id)}<div><h1>${e(o.nom)}</h1><p class="verdict ${{ pas: "garde", vert: "bon", os: "bon" }[v.ton] || "bof"}">${e(v.mot)}</p></div></div>${Raid.behind(id)}${k.quetes.length ? k.quetes.slice(0, 2).map(Raid.ligneQuete).join("") : ""}${k.aMoi ? "" : comment(id)}${l.length && !Volet.present ? `<p><a class="l-lien" href="${e(o.wiki)}" target="_blank" rel="noopener">Voir les vraies photos sur le wiki</a></p>` : ""}${cs.length ? `<h3>Sa porte</h3><ul class="ou-ca petit">${cs.slice(0, 2).map(c => `<li><button data-a="porte" data-v="${c}|${id}" style="${vignette(c, carte(c).serrures.find(s => s.cle === id) || carte(c).sorties[0], 48, 7.8, 160)}"><b>${e(carte(c).nom)}</b><span>Voir la porte</span></button></li>`).join("")}</ul>` : ""}<div class="pied"><button class="${k.aMoi ? "l-btn l-second" : "l-btn"}" data-a="ma-cle-fiche" data-v="${id}">${k.aMoi ? "Je ne l'ai plus" : "Je l'ai"}</button></div>`; return l.length && Volet.present ? `<div class="cle-dit">${dit}</div><figure class="photo-etape cle-photos"></figure>` : dit;
}

// ---------- Planque ----------
export const suivant = s => s.niveaux[S.etat.planque[s.id]];
export { dispo, ferme, balle };
export const bloque = l => l.s.filter(([id, n]) => (S.etat.planque[id] ?? 9) < n).map(([id, n]) => `${S.D.planque.find(s => s.id === id)?.n || "Station"} niveau ${n}`).concat(l.v.filter(([id, n]) => S.jeu.vendeurs[id] && C.niveauVendeur(S.jeu, S.etat, id) < n).map(([id, n]) => `${vendeur(id)} niveau ${n}`));
// Où trouver un objet qui manque : chez un vendeur ouvert, sinon en raid.
export const source = id => { if (id === "5449016a4bdc2d6f028b456f") return { t: "rien", mot: "À économiser" }; const a = objet(id).a, ok = a && !ferme(a) && C.niveauVendeur(S.jeu, S.etat, a.v) >= a.n; if (ok) return { t: "achat", v: a.v, p: a.p, mot: `Chez ${vendeur(a.v)}` }; const la = nomsCartes(id, 2), m = la.length ? la : (objet(id).ou || []).map(c => carte(c)?.nom).filter(Boolean).slice(0, 2); if (m.length) return { t: "raid", mot: m.join(", ") }; return a ? { t: "bloque", v: a.v, mot: `${vendeur(a.v)} niveau ${a.n}` } : { t: "rien", mot: "En raid ou à fabriquer" }; };

// ---------- Équipement ----------
const ligneBalle = (b, la) => `<div class="${la ? "la" : ""} ${b.d1 ? "" : "non"}">${obj(b.id)}<p><b>${e(objet(b.id).c)}</b><span>${b.d1 ? `${roubles(b.d1.p)} pièce` : b.a[0] ? `${e(vendeur(b.a[0].v))} niveau ${b.a[0].n}${b.a[0].q ? ", après quête" : ""}` : "Pas en magasin"}</span></p>${[2, 3, 4, 5, 6].map(n => `<i class="${b.pen >= n * 10 ? "oui" : b.pen >= n * 10 - 7 ? "peut" : ""}" aria-label="Classe ${n} : ${b.pen >= n * 10 ? "traverse" : b.pen >= n * 10 - 7 ? "parfois" : "non"}"></i>`).join("")}</div>`;
export const echelle = (l, la, tete = true) => `<div class="echelle">${tete ? `<p class="classes"><span>Armure de classe</span>${[2, 3, 4, 5, 6].map(n => `<b>${n}</b>`).join("")}</p>` : ""}${l.map(b => ligneBalle(b, b.id === la)).join("")}</div>`, CLE_LECTURE = `<p class="cle-lecture"><i class="oui"></i>Traverse<i class="peut"></i>Parfois<i></i>Non</p>`;
const ferme = a => !!a.q && !S.etat.faites[a.q], dispo = a => (a || []).filter(x => !ferme(x) && S.jeu.vendeurs[x.v] && C.niveauVendeur(S.jeu, S.etat, x.v) >= x.n).sort((a, b) => a.p - b.p)[0], balle = cal => S.D.balles.filter(b => b.cal === cal).map(b => ({ ...b, d1: dispo(b.a) })).sort((a, b) => b.pen - a.pen);
export const PIECES = ["arme", "balle", "chargeur", "casque", "audio", "gilet", "porte", "sac"], nomArme = a => objet(a.id).c;
// Un objet conseillé : l'échange d'abord, l'achat sinon. Rien si ton vendeur n'y est pas encore.
const eu = (id, n = 1, sansTroc = false) => { const l = moyens(id).filter(m => m.ok), t = !sansTroc && l.find(m => m.t === "troc"), a = l.find(m => m.t === "achat"), m = t || a; return m ? { id, n, m, a } : null; };
import { tenueChoisie } from "./tenues.js";
import { duCoffre } from "./conseil.js";
// Ce qui dort dans ton coffre passe avant l'achat, sauf ce qu'une quête ou la planque attend. Ne pas passer par trier() : il passe lui-même par ici.
export const reste = id => coffre().ex ? 0 : combien(id) - besoins(id).tous.filter(b => compte(id, b)).reduce((s, b) => s + b.n, 0), aToi = (id, n = 1) => ({ id, n, m: { t: "coffre" } });
// Une pièce que tu as choisie passe avant le calcul, tant qu'elle est dans ton coffre.
const choisie = type => { const id = S.etat.pieces?.[type]; return id && reste(id) > 0 ? id : null; };
const mien = (type, mini, non) => { const id = choisie(type) || duCoffre(coffre().l, S.M.porter, type, mini, reste, id => objet(id).p, non); return id ? aToi(id) : null; };
// Une arme du coffre ne remplace le conseil que si sa balle perce au moins autant : deux piles à toi, sinon une balle en vente.
const GENRES = ["assault-rifle", "assault-carbine", "smg", "marksman-rifle"];
export const monArme = (pen, la) => S.D.armes.filter(a => (la ? a.id === la : GENRES.includes(a.t)) && reste(a.id) > 0).flatMap(a => S.D.balles.filter(b => b.cal === a.cal && b.pen >= pen && (reste(b.id) >= 2 || dispo(b.a))).map(b => ({ a, b, la: reste(b.id) >= 2 }))).sort((x, y) => y.b.pen - x.b.pen || y.la - x.la || y.a.cad - x.a.cad)[0];
const solder = l => { const pris = PIECES.filter(c => l[c] && !(c === "casque" && l.trouve)).map(c => l[c]); l.trocs = pris.filter(x => x.m.t === "troc"); l.total = pris.reduce((s, x) => s + (x.m.t === "achat" ? x.m.p * x.n : 0), 0); return l; };
export function tenue(B, boutique) {
  const prise = B === undefined && tenueChoisie(Object.fromEntries(["arme", "casque", "audio", "gilet", "porte", "sac"].map(c => [c, choisie(c)]))); if (prise) return solder(prise); B ??= S.etat.tenue ?? 0;
  // chaque pièce monte dès que SON vendeur monte : l'arme avec sa balle et ses chargeurs d'un côté, chaque protection de l'autre
  const tous = [4, 3, 2, 1].map(n => ({ niv: n, k: S.M.kits[n][B] })), sans = /^Sans/.test(S.M.kits[1][B].nom), une = (id, n = 1) => id && eu(id, n, sans), tir = k => { const m = S.M.mieux[k.balle]; return m && eu(m, k.n, true) || eu(k.balle, k.n, true); };
  const { k } = tous.find(({ k }) => une(k.arme) && tir(k)) || tous.at(-1), l = { dit: k.dit, arme: une(k.arme), balle: tir(k), chargeur: k.chargeur ? eu(k.chargeur[0], k.chargeur[1], true) : null };
  const g = tous.find(({ k }) => une(k.gilet)), c = tous.find(({ k }) => k.casque && une(k.casque)); l.gilet = g ? une(g.k.gilet) : null; l.casque = c ? une(c.k.casque) : null; l.trouve = !!c?.k.trouve;
  if (!boutique) {
    l.gilet = mien("gilet", S.M.classes[l.gilet?.id] || 3) || l.gilet; const c = mien("casque", l.trouve ? 3 : S.M.classes[l.casque?.id] || 3); if (c) { l.casque = c; l.trouve = false; }
    const x = choisie("arme") && monArme(0, choisie("arme")) || B !== 1 && monArme(S.D.balles.find(b => b.id === l.balle?.id)?.pen || 0); if (x) Object.assign(l, { arme: aToi(x.a.id), balle: x.la ? aToi(x.b.id, reste(x.b.id)) : eu(x.b.id, k.n, true), chargeur: null, dit: `Elle est dans ton coffre${x.la ? `, avec ${reste(x.b.id)} piles de ${objet(x.b.id).c}` : ""}` });
    const v = [x && "ses chargeurs", l.gilet?.m.t === "coffre" && "les plaques de ton gilet"].filter(Boolean); if (v.length) l.dit += `. Vérifie ${v.join(" et ")} avant de partir`;
  }
  l.audio = tous.map(({ k }) => l.casque && S.M.refus.some(([a, b]) => a === l.casque.id && b === k.audio) ? null : une(k.audio)).find(Boolean) || null; l.sac = tous.map(({ k }) => une(k.sac)).find(Boolean) || null; l.porte = (l.gilet?.m.t === "coffre" ? S.M.porter[l.gilet.id][2] : g && !g.k.porte) ? null : tous.map(({ k }) => une(k.porte)).find(Boolean) || null;
  if (!boutique) { l.audio = mien("audio", 0, id => S.M.refus.some(([a, b]) => a === l.casque?.id && b === id)) || l.audio; l.sac = mien("sac", cases(l.sac?.id) || 1) || l.sac; if (l.porte) l.porte = mien("porte", cases(l.porte.id) || 1) || l.porte; }
  return solder(l);
}
export const apres = () => S.M.apres.map(id => ({ id, m: moyens(id).filter(m => !m.ferme).sort((a, b) => b.ok - a.ok || a.n - b.n || (b.t === "troc") - (a.t === "troc"))[0] })).filter(x => x.m && !x.m.ok && x.m.n === C.niveauVendeur(S.jeu, S.etat, x.m.v) + 1);
// Tout ce qui se garde pour un échange utile : tes clés de quête, tes tenues, et la première chose que chaque vendeur ouvrira.
let garde = null; export function aTroquer(id) {
  if (garde?.an !== S.an) { const l = {}, plus = (t, pour, quand) => t.contre.forEach(([x, n]) => (l[x] ||= []).push({ n, pour, v: t.v, quand })); garde = { an: S.an, l };
    for (const k of C.bilanCles(S.jeu, S.etat, S.an)) if (!k.aMoi && k.maintenant.length) { const t = moyens(k.id).find(m => m.t === "troc" && !m.ferme); if (t) plus(t, k.id, t.ok ? 0 : 1); }
    const vus = new Set(); for (const B of ["prise", 0, 1, 2]) for (const x of B === "prise" ? S.etat.maTenue ? tenue().trocs : [] : tenue(B, true).trocs) if (!vus.has(x.id)) { vus.add(x.id); plus(x.m, x.id, 0); } for (const x of apres()) if (x.m.t === "troc" && !vus.has(x.id)) plus(x.m, x.id, 1); }
  return garde.l[id] || [];
}
export const cases = id => [...S.D.sacs, ...S.D.portes].find(g => g.id === id)?.c || (S.M.porter[id]?.[0] === "gilet" ? S.M.porter[id][2] : S.M.porter[id]?.[1]);
export const classeDe = id => S.M.classes[id] || (/casque|gilet/.test(S.M.porter[id]?.[0]) ? S.M.porter[id][1] : 0);
const redire = () => tout(false);
export const actions = {
  epingle: v => { if (S.etat.epingles[v]) delete S.etat.epingles[v]; else S.etat.epingles[v] = true; S.route = null; maj(); redire(); }, "pas-finie": v => { C.finir(S.jeu, S.etat, quete(v), -1); maj(); redire(); },
  objectif: v => { const q = S.jeu.quetes.find(q => q.objectifs.some(o => o.id === v)); if (S.etat.faites[q.id]) return; if (S.etat.objectifs[v]) delete S.etat.objectifs[v]; else S.etat.objectifs[v] = true; S.quete = q.id; S.route = null; maj(); redire(); }, "sur-carte": v => { if (S.carte !== v) versCarte(v); const a = Raid.points().find(a => a.quetes.some(q => q.id === S.quete)); S.lieu.quetes = a ? "a:" + a.id : ""; aller("raid", { lentille: "quetes" }); Raid.suivre(); },
  "plus-tard": v => { if (S.etat.plusTard[v]) delete S.etat.plusTard[v]; else S.etat.plusTard[v] = true; S.quete = null; S.route = null; maj(); redire(); }, coin: v => { const [c, n] = v.split("|"); S.carte = c; S.route = null; S.sortie = null; S.pourRoute = false; maj(); S.lieu = { butin: n || "~" + S.D.loot[c].findIndex(x => x.objets.includes(S.objet)), dedans: true }; aller("raid", { lentille: "butin" }); }, porte: v => { const [c, id] = v.split("|"); S.carte = c; S.route = null; S.sortie = null; S.pourRoute = false; maj(); S.lieu = { cles: id }; aller("raid", { lentille: "cles" }); },
};
