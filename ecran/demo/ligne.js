// Les pièces de La ligne. Une page ne dessine jamais une ligne à la main : elle liste ses arrêts, le tracé suit.
import { e } from "../outils.js"; import { coupe, couvert, dimensions, enCss, fichier, ou, pli, plier } from "./carte.js"; import { S as E } from "./demo.js";
const REM = () => parseFloat(getComputedStyle(document.documentElement).fontSize), tous = (s, r) => [...r.querySelectorAll(s)];
// arret(états, contenu du rond, titre, précision, { plus : la suite en HTML, att : attributs, geste : « data-a="…" » si tout l'arrêt se touche })
// Le titre et la précision sont du HTML déjà échappé.
export const arret = (etats, n, titre, sous = "", { plus = "", att = "", geste = "" } = {}) => { const t = `${titre ? `<h3>${titre}</h3>` : ""}${sous ? `<small>${sous}</small>` : ""}`; return `<li class="l-arret ${etats.split(" ").filter(Boolean).map(x => "l-" + x).join(" ")}" ${att}><span class="l-n">${n ?? ""}</span>${geste ? `<button class="l-t" ${geste}>${t}</button>${plus ? `<div>${plus}</div>` : ""}` : `<div class="l-t">${t}${plus}</div>`}</li>`; };
export const ligne = (l, c = "") => `<ol class="l-ligne ${c}">${l.join("")}</ol>`;
// La ligne à plat : rang = arrêts par rang au plus, mini = largeur d'un arrêt au moins, en rem.
export const serpent = (l, { rang = 5, mini = 19, c = "" } = {}) => `<div class="l-serpent" style="--rang:${rang};--mini:${mini}rem"><svg aria-hidden="true"></svg>${ligne(l, c)}</div>`;
// brin([[image, il manque ?, nombre]…], ce que tu obtiens)
export const brin = (l, fin) => `<ul class="l-brin ${l.some(x => x[1]) ? "" : "l-pret"}">${l.map(([i, non, n]) => `<li class="${non ? "l-non" : ""}">${i}${n ? `<b>${n}</b>` : ""}</li>`).join("")}<li class="l-fin">${fin}</li></ul>`;
export const aiguillage = (plaque, branches, c = "") => `<div class="l-aiguillage ${c}"><svg aria-hidden="true"></svg>${plaque}<div class="l-branches">${branches.join("")}</div></div>`;
export const quai = `<i class="l-quai"></i>`;
export const pas = (faits, reste, bout) => `<span class="l-pas" aria-hidden="true">${`<i class="l-plein"></i>`.repeat(faits)}${"<i></i>".repeat(reste)}${bout ? `<b><span>${e(bout)}</span></b>` : ""}</span>`;
export const rangee = (im, nom, sous = "", fin = "", att = "") => `<button class="l-rangee${im ? "" : " l-nue"}" ${att}>${im}<span><b>${nom}</b>${sous ? `<small>${sous}</small>` : ""}</span>${fin}</button>`;
export const droite = (fort, doux = "") => `<span class="l-droite"><b class="num">${fort}</b>${doux ? `<small>${doux}</small>` : ""}</span>`;
export const bascule = (oui, texte, att = "") => `<button class="l-bascule" role="switch" aria-checked="${!!oui}" ${att}><i class="l-inter"></i>${texte}</button>`;

// ---------- UN LIEU : la carte en plein, une phrase qui dit quoi faire, le reste derrière « Voir le détail » ----------
// titre : du texte ; dit, actes, pied, detail : du HTML ; etal : des objets posés sur une table, à la place de la carte
export const lieu = ({ vue, titre, dit, actes, detail, plus, pied, coin, etal, c }) => `<div class="l-lieu ${c || ""}${E.plus ? " plus" : ""}"><section class="l-vue">${vue || ""}</section>${etal ? `<section class="l-etal">${etal}</section>` : ""}<div class="l-texte">${coin ? `<p class="l-coin">${coin}</p>` : ""}<section class="l-phrase" aria-live="polite">${phrase({ titre, dit, actes, detail, plus })}</section>${pied ? `<section class="l-pied">${pied}</section>` : ""}</div><aside class="l-detail" aria-label="Le détail" data-defile="detail"><button class="l-lien l-retour" data-a="detail">Fermer</button>${detail || ""}</aside></div>`;
// La même scène, rafraîchie sans reprendre la carte à zéro : seuls les textes changent.
export const relieu = (p, html) => { const t = Object.assign(document.createElement("template"), { innerHTML: html }).content; for (const c of [".l-texte", ".l-detail"]) { const a = p.querySelector(c); a.innerHTML = t.querySelector(c).innerHTML; } };
export const phrase = ({ titre, dit = "", actes = "", detail = true, plus = "Voir le détail" }) => `<h1 class="${titre.length > 46 ? "tres-long" : titre.length > 24 ? "long" : ""}">${e(titre)}</h1>${dit}<div class="l-actes">${actes}${detail ? `<button class="l-lien" data-a="detail">${plus}</button>` : ""}</div>`;
export const faits = l => `<div class="l-groupes">${l.filter(x => x[1]).map(([t, h]) => `<section><h2>${t}</h2>${h}</section>`).join("")}</div>`;

// ---------- Le tracé : des droites et des diagonales à 45°, comme sur un plan de métro ----------
export function metro(P, r) {
  const Q = [P[0]]; let s;
  for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], dx = c - a, dy = d - b, m = Math.min(Math.abs(dx), Math.abs(dy)); if (m > 4 && Math.abs(Math.abs(dx) - Math.abs(dy)) > 4) Q.push([a + Math.sign(dx) * (Math.abs(dx) - m), b + Math.sign(dy) * (Math.abs(dy) - m)]); Q.push([c, d]); }
  s = `M${Q[0]}`;
  for (let i = 1; i < Q.length - 1; i++) { const [p, q, n] = [Q[i - 1], Q[i], Q[i + 1]], a = Math.hypot(q[0] - p[0], q[1] - p[1]), b = Math.hypot(n[0] - q[0], n[1] - q[1]), k = Math.min(r, a / 2, b / 2); s += k < 1 ? `L${q}` : `L${q[0] + (p[0] - q[0]) * k / a},${q[1] + (p[1] - q[1]) * k / a}Q${q} ${q[0] + (n[0] - q[0]) * k / b},${q[1] + (n[1] - q[1]) * k / b}`; }
  return s + `L${Q.at(-1)}`;
}
const centre = (n, R) => { const b = n.getBoundingClientRect(); return [b.left + b.width / 2 - R.left, b.top + b.height / 2 - R.top]; };
const trace = (P, r, c, large, plus = "") => { const d = metro(P, 2.2 * r); return `<path d="${d}" stroke="#120b06b0" stroke-width="${(large + .7) * r}" ${plus}/><path d="${d}" stroke="${c}" stroke-width="${large * r}" ${plus}/>`; };
function serpenter(S) {
  const R = S.firstElementChild.getBoundingClientRect(), r = REM(), A = tous(":scope>.l-ligne>.l-arret", S), N = A.map(a => centre(a.firstElementChild, R)); let s = "";
  A.slice(0, -1).forEach((a, i) => { const [x, y] = N[i], [u, v] = N[i + 1], c = getComputedStyle(a).getPropertyValue("--voie").trim(), b = a.getBoundingClientRect().right - R.left - 1.5 * r, h = v - A[i + 1].firstElementChild.offsetHeight / 2 - 1.9 * r; s = trace(Math.abs(y - v) < 4 || Math.abs(x - u) < 4 ? [[x, y], [u, v]] : [[x, y], [b, y], [b, h], [u, h], [u, v]], r, c, .7, a.classList.contains("l-suite-coupee") ? `stroke-dasharray="${.5 * r} ${2.2 * r}"` : "") + s; });
  S.firstElementChild.innerHTML = s;
}
function aiguiller(S) {
  const R = S.firstElementChild.getBoundingClientRect(), r = REM(), D = S.querySelector(":scope>.l-plaque")?.getBoundingClientRect(), B = tous(":scope>.l-branches>*", S).filter(b => b.querySelector(":scope>.l-quai")); if (!D || !B.length) return; let s = "";
  const large = B[0].getBoundingClientRect().left > D.right, dx = D.right - R.left, dy = D.top + Math.min(D.height / 2, 24 * r) - R.top;
  B.map(b => [centre(b.querySelector(".l-quai"), R), b.classList.contains("l-conseil") ? "var(--faire)" : "#8b8a85"]).reverse().forEach(([[x, y], c]) => { const m = (dx + x) / 2; s += trace(large ? [[dx, dy], [m, dy], [m, y], [x, y]] : [[x, D.bottom - R.top], [x, y]], r, c, .7); });
  S.firstElementChild.innerHTML = s;
}
// ---------- LE PLAN : la vraie carte au soleil couchant, et la ligne du trajet par-dessus. Il se cadre tout seul sur ce qui compte, quelle que soit sa place. ----------
// points : { p : point du jeu, n : contenu du rond, c : état, nom, sous, ton : couleur du panneau, geste } ; sans n, un petit point ; hors : n'entre pas dans le cadre
// marge en rem [haut, droite, bas, gauche] ; metres : la largeur minimale montrée, pour ne pas coller le nez au sol
export function plan(id, points, { trajet = true, marge = [6, 6, 6, 6], metres = 220, c = "", image = fichier(id) } = {}) {
  const { l, h } = dimensions(id), a = ou(id, { x: 0, z: 0, y: 0 }), b = ou(id, { x: 100, z: 0, y: 0 }), un = Math.hypot(a[0] - b[0], a[1] - b[1]) / 100, r = v => Math.round(v * 10) / 10;
  return `<div class="l-plan ${c}" data-l="${l}" data-h="${h}" data-large="${r(metres * un)}" data-marge="${marge}" ${trajet ? "data-trajet" : ""}><img src="${image}" alt="" draggable="false"><svg aria-hidden="true"></svg>${points.map(x => { const [u, v] = ou(id, x.p), T = x.geste ? "button" : "span"; return `<${T} class="l-marque ${x.c ? "l-" + x.c : ""}" ${x.geste || ""} data-x="${r(u)}" data-y="${r(v)}" ${x.hors ? "data-hors" : ""}>${x.n == null ? x.nom ? "" : `<i class="l-point"></i>` : `<span class="l-n">${x.n}</span>`}${x.nom ? `<span class="${x.n == null && !x.ton ? "l-nom" : `l-panneau l-plaque ${x.ton ? "l-" + x.ton : ""}`}"><b>${e(x.nom)}</b>${x.sous ? `<small>${e(x.sous)}</small>` : ""}</span>` : ""}</${T}>`; }).join("")}</div>`;
}
const COTES = ["d", "g", "h", "b", "hd", "hg", "bd", "bg"];
function cadrer(S) {
  const W = S.clientWidth, H = S.clientHeight, r = REM(); if (!W || !H) return; const w = +S.dataset.l, h = +S.dataset.h, M = tous(":scope>.l-marque", S), dans = M.filter(n => !("hors" in n.dataset)), m = S.dataset.marge.split(",").map((v, i) => (i === 2 && H < 50 * r ? Math.min(v, 4) : v) * r), [tete, , bas0, bord0] = couvert(S), fx = Math.min(1, (W - bord0) * .55 / (m[1] + m[3])), fy = Math.min(1, (H - bas0) * .5 / (m[0] + m[2])), [mh, md, mb, mg] = [Math.max(m[0] * fy, tete), m[1] * fx, m[2] * fy + bas0, m[3] * fx + bord0];
  const X = dans.length ? dans.map(n => +n.dataset.x) : [0, w], Y = dans.length ? dans.map(n => +n.dataset.y) : [0, h], x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), zw = W - mg - md, zh = H - mh - mb;
  const tient = Math.min(zw / Math.max(x1 - x0, 1), zh / Math.max(y1 - y0, 1)), k = Math.max(Math.min((W - bord0) / w, H / h), Math.min(tient, Math.max((W - bord0) / w, H / h, zw / Math.max(x1 - x0, +S.dataset.large)))), borne = (t, a, b, l) => l * k < b - a ? (a + b - l * k) / 2 : Math.min(a, Math.max(b - l * k, t)), tx = borne(mg + zw / 2 - (x0 + x1) / 2 * k, bord0, W, w), cy = mh + zh / 2 - (y0 + y1) / 2 * k, ty = h * k < H ? cy : borne(cy, 0, bord0 ? H : H - bas0, h), couche = pli(mg + zw / 2, mh + zh / 2, H);
  S.firstElementChild.style.cssText = `width:${w * k}px;height:${h * k}px;transform:${enCss(couche)} translate(${tx}px,${ty}px);clip-path:${coupe(couche, ty, h * k)}`;
  const P = M.map(n => plier(couche, +n.dataset.x * k + tx, +n.dataset.y * k + ty)), ronds = M.map((n, i) => n.querySelector(":scope>.l-n") && i).filter(i => i !== false && i !== null);
  if (!("trajet" in S.dataset)) ronds.forEach((i, j) => ronds.slice(0, j).forEach(q => { const dx = P[i][0] - P[q][0] || .1, dy = P[i][1] - P[q][1], d = Math.hypot(dx, dy); if (d < 5.4 * r) P[i] = [P[q][0] + dx / d * 5.4 * r, P[q][1] + dy / d * 5.4 * r]; })); // deux numéros ne se couvrent jamais
  M.forEach((n, i) => { n.style.transform = `translate(${P[i][0]}px,${P[i][1]}px)`; });
  const L = "trajet" in S.dataset ? ronds.map(i => P[i]) : []; S.children[1].innerHTML = L.length > 1 ? trace(L, r, "var(--voie-faire)", .7) : "";
  // Aucun nom ne se marche dessus : un panneau prend le côté libre, un nom de lieu qui gêne s'efface.
  const R = S.getBoundingClientRect(), B = n => n.getBoundingClientRect(), aire = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)), pris = ronds.map(i => [M[i], B(M[i].querySelector(".l-n"))]), bord = { left: R.left + bord0 + r, right: R.right - r, top: R.top + Math.max(r, tete), bottom: R.bottom - r };
  const chemin = S.children[1].querySelector("path"), T = chemin ? Array.from({ length: Math.floor(chemin.getTotalLength() / r) }, (_, i) => chemin.getPointAtLength(i * r)) : [], sur = b => T.filter(p => p.x + R.left > b.left - r && p.x + R.left < b.right + r && p.y + R.top > b.top - r && p.y + R.top < b.bottom + r).length * r * r * 1.4;
  const large = o => ({ left: o.left - .6 * r, right: o.right + .6 * r, top: o.top - .6 * r, bottom: o.bottom + .6 * r }); // un nom ne frôle pas le numéro d'à côté
  const gene = (n, b) => pris.reduce((t, [p, o]) => p === n.parentNode ? t : t + aire(b, large(o)) * 3, (b.width * b.height - aire(b, bord)) * 4 + sur(b));
  const poser = n => { let mieux = [1 / 0, "d"]; for (const c of COTES) { n.dataset.cote = c; const g = gene(n, B(n)); if (g < mieux[0] - 1) mieux = [g, c]; if (g < 1) break; } n.dataset.cote = mieux[1]; return mieux[0]; }, couvre = n => pris.some(([p, o]) => p !== n.parentNode && aire(B(n), o) > r * r);
  for (const n of tous(".l-panneau", S)) { n.classList.remove("l-court"); n.style.visibility = ""; poser(n); if (couvre(n)) { n.classList.add("l-court"); poser(n); if (couvre(n)) { n.style.visibility = "hidden"; continue; } } pris.push([n.parentNode, B(n)]); }
  for (const n of tous(".l-nom", S)) { const b = B(n), g = gene(n, b) > 1; n.style.visibility = g ? "hidden" : ""; if (!g) pris.push([n.parentNode, b]); }
}
// Tout ce qui est tracé se retrace dès que sa place change. Les pages posent leur HTML, la ligne se dessine toute seule.
if (globalThis.document?.body && globalThis.ResizeObserver) {
  const QUOI = ".l-serpent,.l-aiguillage,.l-plan", RO = new ResizeObserver(l => { for (const n of new Set(l.map(x => x.target.closest(QUOI)))) if (n) n.classList.contains("l-serpent") ? serpenter(n) : n.classList.contains("l-plan") ? cadrer(n) : aiguiller(n); });
  const suivre = n => (n.classList.contains("l-aiguillage") ? tous(":scope>svg,:scope>.l-plaque,:scope>.l-branches", n) : [n]).forEach(x => RO.observe(x)); // un aiguillage peut être posé en « display:contents » : on regarde ses morceaux
  new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches(QUOI)) suivre(n); tous(QUOI, n).forEach(suivre); } }).observe(document.body, { childList: true, subtree: true });
}
