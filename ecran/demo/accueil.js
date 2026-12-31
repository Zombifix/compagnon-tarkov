// L'accueil : un seul raid en grand, sur sa carte. Les autres à un geste, et une ligne pour ce qui se règle avant de partir.
import { e, pl } from "../outils.js"; import * as C from "../cerveau.js";
import { $, S, obj, objet, maj, versCarte, rendre, aller, ilya, goonsVus } from "./demo.js"; import { aRelief, dimensions, enRelief, fichier, ou } from "./carte.js"; import { arrondi, lu, parPrix, place, reponses, somme } from "./tri.js"; import { aLancer, finies, nomX } from "./fabriquer.js";
import { court } from "./quetes.js"; import { frais, relecture } from "./coffre.js"; import { completer } from "./liste.js"; import { partDe, resume, routes } from "./route.js"; import { chances } from "./guide.js"; import { choisir, montrer, partir, refuser, tourner } from "./choisir.js"; import { boss, danger, decrire, idees, nomme } from "./idees.js";

// ---------- Avant de partir ----------
const PLEIN = 40, CHER = 3e5; // en dessous, ton coffre peut attendre le prochain raid
function coffre() {
  if (!lu()) return null; const vends = reponses().vends.filter(x => !relecture() || frais(x)), s = somme(vends), p = place(vends); if (s < CHER && p < PLEIN) return null;
  return { id: "coffre", signe: Math.round(s / 1e5) + "|" + Math.round(p / 20), image: parPrix(vends).map(x => x[0].id).find(id => id !== finies()[0]?.c.f[0]) || parPrix(vends)[0][0].id, titre: `Vends ${pl(vends.length, "objet")}, ${arrondi(s)}`, va: "butin/coffre" };
}
function fabrication() {
  const f = finies(), l = lu() ? aLancer() : []; if (f.length) return { id: "finies", signe: f.map(nomX).join(), image: f[0].c.f[0], titre: `Récupère ${f.length > 1 ? `tes ${f.length} fabrications` : nomX(f[0])}`, va: "planque/fabriquer" };
  if (!l.length) return null; const g = C.gainEnsemble(l);
  return { id: "lancer", signe: l.map(nomX).join(), image: l[0].c.f[0], titre: `${l.length > 1 ? `Lance ${l.length} fabrications` : `Fabrique ${nomX(l[0])}`}, + ${arrondi(g)}`, va: "planque/fabriquer" };
}
// Seulement ce qui sert maintenant. « Plus tard » tient jusqu'à ce que le contenu change pour de bon.
const presse = () => [fabrication, coffre].map(f => f()).filter(x => x && S.etat.accueil?.plusTard?.[x.id] !== x.signe);

// ---------- Trois raids ----------
const compte = c => S.rang.find(r => r.carte.id === c.id)?.pretes || 0; // le même compte que ta liste de quêtes
// Le même tour rend les mêmes raids. Un nouveau tour commence tout seul : rien à noter après une partie.
export function raids(t = Date.now()) {
  const avant = S.etat.accueil, mem = tourner(avant, t), l = choisir(idees(), mem, t, !!S.etat.groupe).map(decrire); if (mem.idees && l.every(x => mem.idees[x.id]?.n === mem.n)) { S.etat.accueil = mem; return l; }
  S.etat.accueil = montrer(mem, l.map(x => x.id), t); if (S.pret2) setTimeout(maj); return l;
}
// Ce qui se ramasse sur la même carte et sert maintenant, le plus probable d'abord : jamais le but, toujours en plus.
const PASSAGE = .05;
function auPassage(x) {
  const [r] = routes().filter(r => !r.quand && r.id !== x.but).map(r => ({ pour: r.pour, r, m: r.la.find(y => y.c === x.c) })).filter(y => y.m && partDe(y.m) >= PASSAGE).sort((a, b) => partDe(b.m) - partDe(a.m)); if (!r) return "";
  const { objet: o, lieu, chance } = resume(r.r, r.m); return `<dt>Au passage</dt><dd class="passage">${obj(o.id)}<span>${o.n > 1 ? `${o.n} ` : ""}${e(objet(o.id).c)} pour ${e(r.pour).replace(/ (\d+)$/, "&nbsp;$1")}<small>${e(lieu)}${chance ? `, ${chance} de chances` : ""}</small></span></dd>`;
}
const MOTS = { rouge: "Risqué", ambre: "Moyen", vert: "Calme" };
function risque(c) {
  const l = boss(c).slice(0, 2), egal = l.length > 1 && chances(l[0].chance) === chances(l[1].chance), ton = danger(c), g = goonsVus();
  return `<b class="${ton}">${MOTS[ton]}</b>, ${g?.carte === c.id ? `Goons vus ${e(ilya(g.t))}` : !l.length ? "aucun boss probable" : egal ? `${e(l.map(b => b.nom).join(" et "))} : ${chances(l[0].chance)} chacun` : l.map(b => `${e(b.nom)} : ${chances(b.chance)}`).join(", ")}`;
}
// ---------- La carte ----------
// Tout est en rem. Fenêtre large : la carte à droite du texte. Fenêtre haute ou étroite (même règle dans accueil.css) : une bande au-dessus.
// lieu : ce que la carte doit remplir. zone : où tiennent les étapes. noms : où peuvent se poser leurs noms.
const EMPILE = "(max-width:740px),(max-aspect-ratio:115/100)";
function format() {
  const W = globalThis.innerWidth ? Math.min(192, innerWidth / parseFloat(getComputedStyle(document.documentElement).fontSize)) : 192, H = Math.min(58, W / 2);
  return globalThis.matchMedia?.(EMPILE).matches ? { W, H, lieu: [4, 0, W - 8, H], zone: [8, 6, W - 18, H - 12], noms: [.5, .5, W - 2.5, H - .5] } : { W, H: 75, lieu: [62, 2, W - 66, 72], zone: [72, 14, W - 82, 52], noms: [66, 9, W - 2, 73] };
}
const r1 = n => +n.toFixed(1);
const cote = (v, taille, debut, large) => taille > large ? Math.min(debut, Math.max(debut + large - taille, v)) : debut + (large - taille) / 2; // une carte plus petite que la zone se centre
function cadrer(x, F) {
  const { l, h } = dimensions(x.c.id), pts = x.points.map(p => ({ ...p, p: ou(x.c.id, p) })), X = pts.map(p => p.p[0]), Y = pts.map(p => p.p[1]), n = pts.length, [lx, ly, ll, lh] = F.lieu, [zx, zy, zl, zh] = F.zone;
  const base = 1.15 * Math.sqrt(ll / l * lh / h), tient = n ? Math.min(zl / (Math.max(...X) - Math.min(...X) || 1), zh / (Math.max(...Y) - Math.min(...Y) || 1)) : base, k = Math.min(tient, Math.max(base, Math.min(base * 1.8, tient * .85))), mx = n ? (Math.max(...X) + Math.min(...X)) / 2 : l / 2, my = n ? (Math.max(...Y) + Math.min(...Y)) / 2 : h / 2;
  const g = cote(zx + zl / 2 - mx * k, l * k, lx, ll), t = cote(zy + zh / 2 - my * k, h * k, ly, lh); return { g, t, l: l * k, h: h * k, pts: pts.map(p => ({ ...p, x: p.p[0] * k + g, y: p.p[1] * k + t })) };
}
// L'ordre le plus court pour passer partout : cinq arrêts au plus, on essaie tout.
function ordre(l) { const suites = l => l.length < 2 ? [l] : l.flatMap((x, i) => suites(l.filter((_, j) => j !== i)).map(s => [x, ...s])), long = s => s.slice(1).reduce((t, p, i) => t + Math.hypot(p.x - s[i].x, p.y - s[i].y), 0); return suites(l).map(s => [long(s), s]).sort((a, b) => a[0] - b[0])[0][1]; }
// Chaque nom se pose du premier côté où il ne couvre rien : ni un autre repère, ni un autre nom, ni le trait si possible.
function etiquettes(l, trait, [x0, y0, x1, y1]) {
  const fil = trait ? l.slice(1).flatMap((p, i) => Array.from({ length: 60 }, (_, j) => [l[i].x + (p.x - l[i].x) * j / 60, l[i].y + (p.y - l[i].y) * j / 60])) : [];
  const pris = l.map(p => [p.x - 2, p.y - 2, p.x + 2, p.y + 2]), touche = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  return l.map(p => { const w = Math.max(p.nom.length * 1.12, p.sous.length * .95) + 1, h = p.sous ? 4.8 : 2.6, cotes = { d: [p.x + 2.4, p.y - 1.6, p.x + 2.4 + w, p.y - 1.6 + h], g: [p.x - 2.4 - w, p.y - 1.6, p.x - 2.4, p.y - 1.6 + h], b: [p.x - w / 2, p.y + 2.2, p.x + w / 2, p.y + 2.2 + h], h: [p.x - w / 2, p.y - 2.2 - h, p.x + w / 2, p.y - 2.2] };
    const libres = Object.keys(cotes).filter(k => { const c = cotes[k]; return c[0] > x0 && c[2] < x1 && c[1] > y0 && c[3] < y1 && !pris.some(q => touche(c, q)); }), cle = libres.find(k => !fil.some(([x, y]) => touche(cotes[k], [x, y, x, y]))) || libres[0]; if (cle) pris.push(cotes[cle]); return { ...p, cle: cle || "" }; });
}
const imageDe = id => aRelief(id) && enRelief(id) ? `cartes/${id}-3d-soir.webp` : fichier(id);
function scene(x) {
  const F = format(), c = cadrer(x, F), suite = !["boss", "objet", "argent"].includes(x.genre), l = etiquettes(suite && c.pts.length > 1 ? ordre(c.pts) : c.pts, suite, F.noms), id = x.c.id;
  return `<div class="gr-monde" style="height:${r1(F.H)}rem"><i class="gr-carte" style="left:${r1(c.g)}rem;top:${r1(c.t)}rem;width:${r1(c.l)}rem;height:${r1(c.h)}rem;background-image:url('${imageDe(id)}')"></i><svg viewBox="0 0 ${r1(F.W)} ${r1(F.H)}" style="width:${r1(F.W)}rem" aria-hidden="true">${suite && l.length > 1 ? `<polyline points="${l.map(p => `${r1(p.x)},${r1(p.y)}`).join(" ")}"/>` : ""}</svg>${l.map((p, i) => `<span class="gr-pt ${p.cle}" style="left:${r1(p.x)}rem;top:${r1(p.y)}rem"><u>${suite && l.length > 1 ? i + 1 : ""}</u>${p.cle ? `<span><b>${e(p.nom)}</b>${p.sous ? `<small>${e(p.sous)}</small>` : ""}</span>` : ""}</span>`).join("")}</div>`;
}
const vignette = x => { const id = x.c.id, { l, h } = dimensions(id), L = Math.max(140, 190 * Math.sqrt(l / h / 2)), H = L * h / l, [a, b] = ou(id, x.points[0] || C.milieu(x.c.sorties)), part = (vise, v, large) => Math.round(100 * Math.min(1, Math.max(0, (vise - v) / (large - (large > 50 ? L : H))))); return `background-image:url('${fichier(id)}');background-size:${r1(L)}rem;background-position:${part(62, a / l * L, 88)}% ${part(8.5, b / h * H, 17)}%`; };
// ---------- L'écran ----------
const ROLES = { utile: "Le raid qui te sert le plus", sur: "Le plus sûr", autre: "Pour changer", chasse: "À tuer ensemble", partage: "À vous partager" };
const sinon = (x, i) => `<button class="gr-autre" data-a="en-grand" data-v="${i}"><i style="${vignette(x)}"></i>${x.gros ? obj(x.gros) : x.signe}<span><small>${ROLES[x.role]}, ${e(court(x.c))}</small><strong>${e(x.titre)}</strong><em>${e(x.fais)}</em></span></button>`;
export function accueil(p) {
  const l = S.raids = raids(), i = Math.max(0, l.findIndex(x => x.id + x.c.id === S.grand)), x = l[i], avant = presse(), n = x && compte(x.c), avec = x?.plus.slice(0, 2).map(y => nomme(y.q)) || [];
  const mode = `<div class="gr-mode" role="group" aria-label="Tu joues">${[["", "Seul"], ["1", "À plusieurs"]].map(([v, n]) => `<button data-a="groupe" data-v="${v}" aria-pressed="${!!S.etat.groupe === !!v}">${n}</button>`).join("")}</div>`;
  const ligne = avant.length ? `<div class="gr-avant"><span>Avant de partir</span>${avant.map(y => `<button data-a="sous" data-v="${y.va}">${obj(y.image)}<b>${e(y.titre)}</b></button>`).join("")}<button class="tard" data-a="pas-maintenant">Plus tard</button></div>` : "";
  p.innerHTML = `<div class="gr ${S.change ? "gr-neuf" : ""}">${x ? `<section class="gr-scene">${scene(x)}
    <div class="gr-txt"><header>${x.signe}<p><b>${e(court(x.c))}</b><span>${ROLES[x.role]}${n ? `, ${pl(n, "quête prête", "quêtes prêtes")}` : ""}</span></p></header><h1>${e(x.titre)}</h1><p class="fais">${e(x.fais)}</p>
      ${x.genre === "histoire" ? "" : `<div class="gr-gain">${x.gros ? obj(x.gros) : ""}<p><small>${x.gagne[0]}</small>${e(x.gagne[1])}</p></div>`}
      <dl><dt>Si tu meurs</dt><dd>${e(x.meurs)}</dd><dt>Danger</dt><dd>${risque(x.c)}</dd>${avec.length ? `<dt>Sur la carte</dt><dd>Avance aussi ${e(avec.join(" et "))}</dd>` : ""}${auPassage(x)}</dl>
      <div class="gr-gestes"><button class="grand" data-a="ce-raid" data-v="${i}">Préparer ce raid</button><button class="lien" data-a="autre-idee" data-v="${i}">Une autre idée</button><button class="lien" data-a="sous" data-v="accueil/liste">Choisir mes quêtes</button></div></div></section>`
    : `<section class="gr-scene vide"><div class="gr-txt"><h1>Choisis tes quêtes</h1><p class="fais">Aucun raid ne se détache ce soir. Prends-en une dans ta liste.</p><div class="gr-gestes"><button class="grand" data-a="sous" data-v="accueil/liste">Voir mes quêtes</button></div></div></section>`}${ligne}
  <section class="gr-sinon"><header><h2>${l.length > 1 ? "Sinon" : "Tu joues"}</h2>${mode}</header>${l.map((x, j) => j === i ? "" : sinon(x, j)).join("")}</section></div>`; S.change = false; if (globalThis.Image) for (const y of l) if (y !== x) new Image().src = imageDe(y.c.id); // la carte suivante est déjà là quand tu cliques
}
export const vues = { "accueil/briefing": accueil };
export const actions = {
  "pas-maintenant": () => { S.etat.accueil = { ...S.etat.accueil, plusTard: { ...S.etat.accueil?.plusTard, ...Object.fromEntries(presse().map(x => [x.id, x.signe])) } }; maj(); rendre(); },
  "en-grand": v => { const x = S.raids?.[+v]; if (!x) return; S.grand = x.id + x.c.id; S.change = true; rendre(); $("#page").scrollTop = 0; },
  "autre-idee": v => { const x = S.raids?.[+v]; if (!x) return; S.etat.accueil = refuser(S.etat.accueil, x.id, Date.now()); S.grand = null; S.change = true; maj(); rendre(); },
  "ce-raid": v => { // la carte, ses quêtes cochées, puis le départ
    const x = S.raids?.[+v]; if (!x) return; S.etat.accueil = partir(S.etat.accueil, x.id, Date.now()); versCarte(x.c.id); S.partout = false; S.etat.focus = null; if (x.quetes.length) completer(x.c, x.quetes); S.but = x.but || null; S.pourRoute = !!x.but; maj(); aller("accueil", { sous: { ...S.sous, accueil: "depart" } });
  },
};
