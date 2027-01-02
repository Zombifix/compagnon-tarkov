// La carte vue du ciel : la même partout (préparer, raid). On lui donne des repères et des lignes, elle s'occupe du reste.
import * as Plan from "../plan.js"; import { ressort } from "./ressort.js";
let plat = {}, relief = {}, cal = {}; export const regler = (c, d = {}) => { plat = c; relief = d; vue3d(localStorage.getItem("carte-plate") !== "1"); };
export const enRelief = id => !!relief[id] && cal[id] === relief[id], aRelief = id => !!relief[id], vue3d = oui => { cal = oui ? { ...plat, ...relief } : plat; localStorage.setItem("carte-plate", oui ? "0" : "1"); };
export function ou(id, p) { // un point du jeu → un pixel de l'image (en relief, l'altitude compte aussi)
  const c = cal[id]; if (c.m?.length === 8) { const y = p.y ?? Plan.altitude(id, p.x, p.z); return [c.m[0] * p.x + c.m[1] * y + c.m[2] * p.z + c.m[3], c.m[4] * p.x + c.m[5] * y + c.m[6] * p.z + c.m[7]]; } if (c.m) return [c.m[0] * p.x + c.m[1] * p.z + c.m[2], c.m[3] * p.x + c.m[4] * p.z + c.m[5]];
  const [a, b] = Plan.poser(id, p.y == null ? { x: p.x, z: p.z } : p), k = c.l / Plan.cadre(id).l; return [a * k, b * k];
}
export const dimensions = id => cal[id];
export const parMetre = id => cal[id].m ? Math.hypot(cal[id].m[0], cal[id].m.length === 8 ? cal[id].m[2] : cal[id].m[3]) : Plan.parMetre(id) * cal[id].l / Plan.cadre(id).l;
export const fichier = (id, mini) => `cartes/${id}${enRelief(id) ? mini ? "-3d" : "-3d-soir" : ""}${mini ? "-mini" : ""}.webp`; // partout la même lumière : le soleil bas
// La carte est couchée devant toi, comme une maquette sur une table. « pli » dit autour de quel point et sous quel angle ; plier() suit exactement ce que fait le navigateur, pour que les repères restent posés dessus.
const ANGLE = 36 * Math.PI / 180, COS = Math.cos(ANGLE), SIN = Math.sin(ANGLE);
export const pli = (ox, oy, h) => ({ ox, oy, d: Math.max(900, h * 1.9) }), enCss = p => `translate(${p.ox}px,${p.oy}px) perspective(${p.d}px) rotateX(36deg) translate(${-p.ox}px,${-p.oy}px)`;
export function plier({ ox, oy, d }, x, y) { const Y = y - oy, f = d / Math.max(d * .15, d - Y * SIN); return [ox + (x - ox) * f, oy + Y * COS * f]; }
// Zoomée, une grande carte passe derrière la caméra et recouvre tout l'écran, menu compris. On la coupe avant, toujours sous le bas de l'écran. y : le haut de l'image, h : sa hauteur, k : son échelle.
export const coupe = ({ oy, d }, y, h, k = 1) => { const t = h - (oy + d - y) / k; return t > 0 ? `inset(-100vh -100vw ${t}px)` : "none"; };
export function deplier({ ox, oy, d }, x, y) { const v = y - oy, Y = v * d / Math.max(d * .15, d * COS + v * SIN); return [ox + (x - ox) * (d - Y * SIN) / d, oy + Y]; }
const cadrer = (id, p, w, h, metres) => { const c = cal[id], [x, y] = ou(id, p), k = Math.max(w / (metres * parMetre(id)), w / c.l, h / c.h), b = (v, t, f) => Math.min(0, Math.max(t - f * k, t / 2 - v * k)), g = b(x, w, c.l), t = b(y, h, c.h); return { g, t, l: c.l * k, h: c.h * k, x: x * k + g, y: y * k + t }; };
export function vignette(...a) { // un lieu vu du ciel, en style de fond (tailles en rem)
  const r = cadrer(...a); return `background:url(${fichier(a[0])}) ${r.g}rem ${r.t}rem/${r.l}rem ${r.h}rem no-repeat #12140f`;
}
export const pointDans = (...a) => { const r = cadrer(...a); return `left:${r.x}rem;top:${r.y}rem`; }; // au bord de la carte, le lieu n'est plus au centre de sa vignette
export function cote(id, p) { // de quel côté de l'image : on se repère d'un coup d'œil, sans connaître les noms
  const [x, y] = ou(id, p), c = cal[id], a = x / c.l - .5, b = (y / c.h - .5) * Math.min(1, c.h / c.l * 1.4), h = a < 0 ? "à gauche" : "à droite", v = b < 0 ? "en haut" : "en bas"; return Math.abs(a) < .12 && Math.abs(b) < .12 ? "au centre" : Math.abs(a) > Math.abs(b) * 2.2 ? h : Math.abs(b) > Math.abs(a) * 2.2 ? v : `${v} ${h}`;
}
const PHARES = new Set(["IDEA", "OLI", "Goshan", "Power Station", "Kiba", "Scav Camp", "Highway Construction", "Dorms", "New Gas", "Old Gas", "Big Red", "Fortress", "Resort", "Sawmill", "Dome", "White Queen", "White Bishop", "Black Bishop", "Train Yard", "Water Treatment", "Gas Station", "Weather Station"]); // les lieux dont le nom passe avant les autres quand la place manque
const calme = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
// Ce que l'en-tête et le texte couvrent de la carte, [haut, droite, bas, gauche] : elle se cadre dans ce qui reste. Le texte est à gauche en large, en bas quand la fenêtre est étroite.
export function couvert(n) {
  const Z = n.getBoundingClientRect(), R = (s, r = document) => r.querySelector(s)?.getBoundingClientRect(), haut = Math.max(0, ...["#haut", "#pages:not([hidden])"].map(s => (R(s)?.bottom || 0) - Z.top)); if (!Z.width) return [0, 0, 0, 0];
  const L = n.closest(".l-lieu"), t = L && R(":scope>.l-texte>.l-phrase", L), p = L && R(":scope>.l-texte>.l-pied", L), f = n.closest(".l-deux") && R(":scope>.l-fil", n.closest(".l-deux"));
  if (t) return t.right < Z.left + Z.width * .62 ? [haut, 0, p ? Z.bottom - p.top : 0, t.right - Z.left] : [haut, 0, Z.bottom - R(":scope>.l-texte", L).top + 30, 0];
  return [haut, 0, 0, f && f.bottom > Z.top + Z.height * .6 && f.top < Z.top + Z.height * .4 && f.right < Z.right ? Math.max(0, f.right - Z.left) : 0];
}
export class Carte {
  place(p) { const [a, b] = ou(this.id, p), c = cal[this.id]; return [Math.min(c.l * .985, Math.max(c.l * .015, a)), Math.min(c.h * .985, Math.max(c.h * .06, b))]; } // un repère hors de l'image est ramené à son bord
  constructor(el, { fixe = false } = {}) {
    el.classList.add("carte"); el.innerHTML = `<div class="monde"><img alt=""><svg></svg></div><div class="poses"></div>`; this.el = el; [this.monde, this.poses] = el.children; [this.img, this.svg] = this.monde.children; this.v = { x: 0, y: 0, k: 1 }; this.o = this.v; this.elan = [0, 0, 0]; // v : où la caméra va, o : où elle est
    this.libre = [0, 0, 0, 0]; this.air = [60, 60, 40, 60]; this.fixe = fixe;
    if (!fixe) this.gestes();
  }
  montrer(id) { if (this.id === id && this.cal === cal[id]) return false; this.id = id; const c = this.cal = cal[id]; this.arreter(); this.img.src = fichier(id); this.img.width = c.l; this.img.height = c.h; this.svg.setAttribute("viewBox", `0 0 ${c.l} ${c.h}`); this.svg.setAttribute("width", c.l); this.svg.setAttribute("height", c.h); return true; }
  // Ce que l'en-tête et le texte couvrent de la carte : elle se cadre dans ce qui reste.
  set libre(v) { const c = couvert(this.el); this.bords = [Math.max(v[0], c[0]), v[1], v[2] + c[2], v[3] + c[3]]; }
  get libre() { return this.bords; }
  plan() { const z = this.zone(); return this.pli = pli(z.x + z.w / 2, z.y + z.h / 2, this.el.clientHeight); }
  ecran(a, b, v = this.o) { return plier(this.pli || this.plan(), a * v.k + v.x, b * v.k + v.y); }
  zone() { const { clientWidth: W, clientHeight: H } = this.el, [h, d, b, g] = this.libre; return { x: g, y: h, w: W - g - d, h: H - h - b }; }
  mini() { const c = cal[this.id], z = this.zone(); return this.fixe ? Math.max((this.el.clientWidth - z.x * .55) / c.l, this.el.clientHeight / c.h) * 1.1 : Math.min(z.w / c.l, z.h / c.h) * .92; }
  viser(points, { max = 1.15, min = 0, doux = true } = {}) { // cadre tous les points dans la partie libre de l'écran
    const l = points.map(p => ou(this.id, p)), z = this.zone(), c = cal[this.id]; if (!l.length) l.push([0, 0], [c.l, c.h]);
    const x0 = Math.min(...l.map(p => p[0])), x1 = Math.max(...l.map(p => p[0])), y0 = Math.min(...l.map(p => p[1])), y1 = Math.max(...l.map(p => p[1]));
    const [h, d, b, g] = this.air, k = Math.max(this.mini() * .8, min, Math.min(max, (z.w - g - d) / Math.max(1, x1 - x0), (z.h - h - b) / Math.max(1, y1 - y0))); this.aller((x0 + x1) / 2 - (g - d) / 2 / k, (y0 + y1) / 2 - (h - b) / 2 / k, k, doux);
  }
  aller(cx, cy, k = this.v.k, doux = true) { const z = this.zone(); this.plan(); this.v = this.borner({ k, x: z.x + z.w / 2 - cx * k, y: z.y + z.h / 2 - cy * k }); this.bouger(doux); }
  amener(p, marge = .5) { // glisse juste assez pour que le point et son étiquette se voient en entier
    const [a, b] = ou(this.id, p), { k } = this.v, z = this.zone(), [h, d, bas, g] = this.air, [x, y] = this.ecran(a, b, this.v), dx = Math.max(0, z.x + g - x) - Math.max(0, x - z.x - z.w + d), dy = Math.max(0, z.y + h * .7 - y) - Math.max(0, y - z.y - z.h + bas * marge);
    if (dx || dy) { this.v = this.borner({ k, x: this.v.x + dx, y: this.v.y + dy }); this.bouger(true); }
  }
  arreter() { this.el.classList.remove("vole"); cancelAnimationFrame(this.vol); this.vol = 0; this.v = this.o; this.elan = [0, 0, 0]; }
  bouger(w) { // w : la vitesse du ressort ; true pour un petit déplacement, 8 pour un voyage, qui range les étiquettes à l'arrivée
    if (!w || calme()) { this.el.classList.remove("vole"); cancelAnimationFrame(this.vol); this.vol = 0; this.o = this.v; this.elan = [0, 0, 0]; return this.peindre(); }
    if (w === true) { w = 15; this.demeler(); } if (this.vol) cancelAnimationFrame(this.vol); let avant = performance.now(); this.el.classList.add("vole");
    const pas = t => { const dt = Math.min(.05, Math.max(0, t - avant) / 1e3); avant = t; const q = ["x", "y", "k"].map((c, i) => { const [p, e] = ressort(this.o[c], this.v[c], this.elan[i], w, dt); this.elan[i] = e; return p; }); this.o = { x: q[0], y: q[1], k: q[2] };
      if (Math.abs(q[0] - this.v.x) < .3 && Math.abs(q[1] - this.v.y) < .3 && Math.abs(q[2] / this.v.k - 1) < 5e-4) { this.vol = 0; this.o = this.v; this.elan = [0, 0, 0]; this.el.classList.remove("vole"); return this.peindre(); } this.placer(); this.vol = requestAnimationFrame(pas); };
    this.vol = requestAnimationFrame(pas);
  }
  borner(v) { const c = cal[this.id], z = this.zone(); if (this.fixe) { const b = (t, dim, d, f, m) => Math.min(d - m, Math.max(d + f - dim * v.k + m, t)), W = this.el.clientWidth, H = this.el.clientHeight, g = z.x * .55; return { k: v.k, x: b(v.x, c.l, g, W - g, c.l * v.k * .035), y: b(v.y, c.h, 0, H, c.h * v.k * .035) }; } const un = (t, dim, d, f, s) => dim * v.k + s * 2 <= f ? d + (f - dim * v.k) / 2 : Math.min(d + s, Math.max(d + f - dim * v.k - s, t)); return { k: v.k, x: un(v.x, c.l, z.x, z.w, this.air[3]), y: un(v.y, c.h, z.y, z.h, this.air[0]) }; }
  poser(liste, traits = "") { this.liste = liste = [...liste, ...(this.lieux || []).filter(l => !liste.some(r => r.lieu === l.nom || r.fixe && r.nom === l.nom)).map(l => ({ p: l, prio: PHARES.has(l.nom) ? -1 : -2, c: "nom", nom: l.nom, h: this.etiquette?.(l) || l.nom }))]; this.svg.innerHTML = traits; this.poses.innerHTML = liste.map((r, i) => `<div class="rep ${r.c || ""}" data-i="${i}" ${r.css ? `style="${r.css}"` : ""}>${r.c === "nom" ? `<span>${r.h}</span>` : `<button ${r.a ? `data-a="${r.a}" data-v="${r.v}"` : "tabindex=-1"} aria-label="${r.nom || ""}">${r.h}</button>`}</div>`).join(""); this.peindre(); }
  peindre() { this.placer(); this.demeler(); }
  placer() {
    const { x, y, k } = this.o; this.monde.style.transform = `${enCss(this.pli || this.plan())} translate(${x}px,${y}px) scale(${k})`; this.monde.style.clipPath = coupe(this.pli, y, cal[this.id].h, k); if (Math.abs((this.ik || 0) * k - 1) > (this.vol ? .08 : 0)) this.el.style.setProperty("--ik", this.ik = 1 / k); // en vol, les traits ne changent d'épaisseur que par paliers
    const l = [...this.poses.children]; l.forEach((n, i) => { const [a, b] = this.place(this.liste[i].p); const [X, Y] = this.ecran(a, b); n.style.transform = `translate(${X}px,${Y}px)`; });
  }
  demeler() { // deux repères ne se marchent jamais dessus : le moins important devient un point
    const { k } = this.v, ecran = p => { const [a, b] = this.place(p); return this.ecran(a, b, this.v); }, pris = [], bute = (R, m = 0) => pris.some(q => R[0] < q[2] - m && R[2] > q[0] + m && R[1] < q[3] - m && R[3] > q[1] + m), W = this.el.clientWidth, ordre = [...this.poses.children].map((n, i) => ({ n, r: this.liste[i], i })).sort((a, b) => (b.r.prio || 0) - (a.r.prio || 0)); for (const { n } of ordre) n.classList.remove("point", "bord", "gauche", "cache", "dessous", "muet", "a-droite", "a-gauche", "en-bas");
    const cadre = this.el.getBoundingClientRect(); for (const n of this.gene?.() || []) { const r = n.getBoundingClientRect(); if (r.width) pris.push([r.left - cadre.left, r.top - cadre.top, r.right - cadre.left, r.bottom - cadre.top]); } // les textes posés sur la carte
    const plaques = pris.slice(), commun = R => pris.reduce((s, q) => s + Math.max(0, Math.min(R[2], q[2]) - Math.max(R[0], q[0])) * Math.max(0, Math.min(R[3], q[3]) - Math.max(R[1], q[1])), 0);
    const boites = ordre.map(o => ({ ...o, w: o.n.firstElementChild.offsetWidth, h: o.n.firstElementChild.offsetHeight, mk: /\bm[12]\b/.test(o.r.c || "") && o.n.querySelector(".mk")?.offsetWidth })), dit = n => boites.some(q => q.r.c !== "nom" && q.r.nom === n && !/point|cache|muet/.test(q.n.className)); // un repère porte déjà ce nom
    const jalons = boites.filter(o => /\bjalon\b/.test(o.r.c || "")), centre = o => { const [a, b] = ecran(o.r.p); return [a + (o.dx || 0), b + (o.dy || 0)]; };
    jalons.forEach((o, i) => { const [u, v] = centre(o); if (/\bperil\b/.test(o.r.c) && plaques.some(p => u > p[0] && u < p[2] && v > p[1] && v < p[3])) return o.n.classList.add("cache"); const r = o.w / 2 + 8, voisins = jalons.slice(0, i).filter(j => !/\bcercle\b/.test(j.r.c)).map(centre), q = !/\bcercle\b/.test(o.r.c) && voisins.find(c => Math.hypot(c[0] - u, c[1] - v) < o.w + 12); if (q) o.dx = q[0] + Math.sqrt(Math.max(0, (2 * r) ** 2 - (v - q[1]) ** 2)) * (u < q[0] ? -1 : 1) - u;
      // Un troisième repère peut déjà occuper la place à côté.
      if (q && o.r.c === "jalon bonus") {
        const libre = (x, y) => x > r && x < W - r && y > this.libre[0] + r && voisins.every(([a, b]) => Math.hypot(x - a, y - b) >= 2 * r - 1);
        if (!libre(u + o.dx, v)) {
          for (let k = 0; k < 96; k++) {
            const d = r * (1 + Math.floor(k / 8)), x = d * Math.cos(k * Math.PI / 4), y = Math.min(d, 2 * r) * Math.sin(k * Math.PI / 4);
            if (libre(u + x, v + y)) { o.dx = x; o.dy = y; break; }
          }
        }
      }
      o.n.style.setProperty("--dx", `${o.dx || 0}px`); if (o.r.c === "jalon bonus") o.n.style.top = `${o.dy || 0}px`; const [U, V] = centre(o); pris.push([U - r, V - r, U + r, V + r]); }); // deux arrêts au même endroit se mettent côte à côte
    const route = (this.chemin || []).map(ecran).flatMap((p, i, l) => { if (!i) return []; const q = l[i - 1], n = Math.max(1, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 12)); return Array.from({ length: n }, (_, j) => [q[0] + (p[0] - q[0]) * j / n, q[1] + (p[1] - q[1]) * j / n]); }), coupe = R => route.filter(([a, b]) => a > R[0] && a < R[2] && b > R[1] && b < R[3]).length; // ce qu'une étiquette cacherait du trajet
    for (const o of jalons) { // le numéro d'un arrêt reste toujours lisible : c'est son nom qui change de côté
      if (o.n.classList.contains("cache")) continue; o.n.classList.remove("muet"); const n = o.n.querySelector("b"), w = n.offsetWidth, h = n.offsetHeight, [u, v] = centre(o), r = o.w / 2 + 6; if (!w) continue;
      const cotes = [0, -.45, .45, -.9, .9].flatMap(d => [["a-droite", [u + r, v + (d - .5) * h, u + r + w, v + (d + .5) * h], d], ["a-gauche", [u - r - w, v + (d - .5) * h, u - r, v + (d + .5) * h], d]]).toSpliced(2, 0, ["", [u - w / 2, v - r - h, u + w / 2, v - r]], ["en-bas", [u - w / 2, v + r, u + w / 2, v + r + h]]), dedans = cotes.filter(([, R]) => R[0] > this.libre[3] + 4 && R[2] < W - 4 && R[1] > this.libre[0] && R[3] < this.el.clientHeight - this.libre[2]), garde = /\b(actif|fin|cercle)\b/.test(o.r.c), libre = dedans.filter(([, R]) => !bute(R, 3)).map(q => [q, coupe(q[1])]).sort((a, b) => a[1] - b[1])[0]?.[0], [c, R, d = 0] = libre || garde && dedans.map(q => [q, commun(q[1])]).sort((a, b) => a[1] - b[1])[0]?.[0] || cotes[0]; if (c) o.n.classList.add(c); n.style.marginTop = d ? `${d * h}px` : ""; if (libre || garde) pris.push(R); else o.n.classList.add("muet"); // pas la place : l'étiquette vient au survol
    }
    for (const o of boites) { if (jalons.includes(o)) continue; const [px, py] = ecran(o.r.p); if (px > W - this.libre[1] + 12 || !o.r.fixe && (py < this.libre[0] || px < this.libre[3] || py > this.el.clientHeight - this.libre[2])) { o.n.classList.add("cache"); continue; }
      if (o.r.c === "nom") { if (dit(o.r.nom)) { o.n.classList.add("cache"); continue; } const R = [px - o.w / 2 - 4, py - o.h / 2, px + o.w / 2 + 4, py + o.h / 2]; if (R[0] < this.libre[3] || R[1] < this.libre[0] || R[3] > this.el.clientHeight - this.libre[2] || R[2] > W - this.libre[1] || pris.some(q => R[0] < q[2] && R[2] > q[0] && R[1] < q[3] && R[3] > q[1])) o.n.classList.add("cache"); else pris.push(R); continue; } if (o.r.c?.startsWith("pt")) { const d = o.w / 2, R = [px - d, py - d, px + d, py + d]; if (!o.r.fixe && bute(R, 3)) o.n.classList.add("point"); else pris.push(R); continue; } const aCote = /^(sortie|entree|apres|bleu|danger)/.test(o.r.c || ""), bord = px + (aCote ? o.w - 24 : o.w / 2) > W - this.libre[1] - 6, gauche = !bord && (aCote || px - o.w / 2 < this.libre[3] + 6), X = bord ? px - o.w + 24 : gauche ? px - 24 : px - o.w / 2, marge = aCote ? 2 : 18, R = /\bdep\b/.test(o.r.c || "") ? [px - o.w / 2, py - o.h / 2, px + o.w / 2, py + o.h / 2] : [X - 5, py - o.h - marge, X + o.w + 5, py + 4]; o.n.classList.toggle("bord", bord); o.n.classList.toggle("gauche", gauche);
      if ((!o.r.fixe || this.fixe || aCote) && bute(R)) { if (/^(sortie|entree|danger|bleu)|\bm[12]\b/.test(o.r.c || "")) { // une sortie garde son nom, une mission son image : on essaie les autres côtés avant de réduire
          const X0 = { "": px - o.w / 2, bord: px - o.w + 24, gauche: px - 24 }, essai = (aCote ? ["gauche", "bord"] : ["", "bord", "gauche"]).flatMap(c => [[c, 0], [c, 1]]).concat(o.mk ? [["gauche", 0, 1], ["gauche", 1, 1]] : []).map(([c, bas, muet]) => ({ c, bas, muet, B: [X0[c] - 5, bas ? py + 9 : py - o.h - marge, X0[c] + (muet ? o.mk : o.w) + 5, bas ? py + o.h + 18 : py + 4] })).find(({ B }) => B[0] > this.libre[3] && B[2] < W - this.libre[1] && B[3] < this.el.clientHeight + 12 && !bute(B));
          if (essai) { o.n.classList.remove("bord", "gauche"); if (essai.c) o.n.classList.add(essai.c); if (essai.bas) { o.n.classList.add("dessous"); pris.push([px - 8, py - 8, px + 8, py + 8]); } if (essai.muet) o.n.classList.add("muet"); pris.push(essai.B); continue; } if (o.r.fixe) { pris.push(R); continue; } } const t = this.mini16 ||= parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.9, r = [px - t, py - t, px + t, py + t], plein = bute(r, 4); o.n.classList.add(plein && !/\bm[12]\b/.test(o.r.c || "") ? "cache" : "point"); if (!plein) pris.push(r); } else pris.push(R); }
  }
  gestes() {
    let d = null, bouge = 0; const el = this.el, sol = ev => { const r = el.getBoundingClientRect(); return deplier(this.pli || this.plan(), ev.clientX - r.left, ev.clientY - r.top); }; // ce que tu attrapes reste sous ta souris
    el.addEventListener("wheel", ev => { ev.preventDefault(); this.arreter(); const r = el.getBoundingClientRect(); this.zoomer(Math.exp(-ev.deltaY * .0014), ev.clientX - r.left, ev.clientY - r.top); }, { passive: false });
    el.addEventListener("pointerdown", ev => { if (ev.button) return; const volait = this.vol; this.arreter(); if (volait) this.demeler(); const [x, y] = sol(ev); d = { x: x - this.v.x, y: y - this.v.y, X: ev.clientX, Y: ev.clientY }; bouge = 0; });
    const fin = new AbortController(), o = { signal: fin.signal }; // une carte retirée de l'écran lâche la fenêtre, sinon chaque carte ouverte écoutait la souris pour toujours
    addEventListener("pointermove", ev => { if (!el.isConnected) return fin.abort(); if (!d) return; bouge = Math.max(bouge, Math.hypot(ev.clientX - d.X, ev.clientY - d.Y)); if (bouge < 5) return; el.classList.add("tenue"); const [x, y] = sol(ev); this.v = this.borner({ ...this.v, x: x - d.x, y: y - d.y }); this.bouger(false); }, o);
    addEventListener("pointerup", () => { d = null; el.classList.remove("tenue"); }, o); el.addEventListener("click", ev => { if (bouge >= 5) { ev.stopPropagation(); bouge = 0; } }, true);
  }
  zoomer(f, px, py, doux = false) { const z = this.zone(); this.pli || this.plan(); [px, py] = px == null ? [z.x + z.w / 2, z.y + z.h / 2] : deplier(this.pli, px, py); const k = Math.max(this.mini(), Math.min(2.2, this.v.k * f)), r = k / this.v.k; this.v = this.borner({ k, x: px - (px - this.v.x) * r, y: py - (py - this.v.y) * r }); this.bouger(doux); }
}
export const trait = (id, l, c) => `<polyline class="${c}" points="${l.map(p => ou(id, p).map(v => v.toFixed(1)).join()).join(" ")}"/>`;
export function fleches(id, l, pas = 70 * parMetre(id)) { // des chevrons le long du trajet : on voit dans quel sens marcher
  const q = l.map(p => ou(id, p)); let s = "", r = pas / 2;
  for (let i = 1; i < q.length; i++) { const [a, b] = q[i - 1], [x, y] = q[i], d = Math.hypot(x - a, y - b); while (r < d) { const t = r / d; s += `<path class="sens" d="M-5-6 3 0-5 6" style="transform:translate(${(a + (x - a) * t).toFixed(1)}px,${(b + (y - b) * t).toFixed(1)}px) rotate(${Math.atan2(y - b, x - a).toFixed(2)}rad) scale(var(--ik))"/>`; r += pas; } r -= d; }
  return s;
}
export const aire = (id, zone, c) => `<polygon class="${c}" points="${zone.map(([x, z]) => ou(id, { x, z }).map(v => v.toFixed(1)).join()).join(" ")}"/>`;
export const rond = (id, p, r, c) => { const [x, y] = ou(id, p); return `<circle class="${c}" cx="${x}" cy="${y}" r="${r}"/>`; };
