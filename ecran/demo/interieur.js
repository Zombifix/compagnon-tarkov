// L'intérieur d'un bâtiment : le vrai plan de l'étage, pièce par pièce, découpé autour d'un point.
import { img } from "../outils.js"; import * as C from "../cerveau.js"; import * as Plan from "../plan.js";
const plans = new Map(), faits = new Map(), PIECE = [74, 78, 64], FERMEE = [45, 48, 39], ESCALIER = [201, 160, 92], rvb = c => `rgb(${c})`;
// Nos couleurs à la place de celles du plan. Le dehors reste presque noir : on ne regarde que l'étage.
const STYLE = `.floor{fill:${rvb(PIECE)}}.locked{fill:${rvb(FERMEE)}}.stairs{fill:${rvb(ESCALIER)}}.land,.trees,.gravel_land{fill:#12140f}.building,.structure{fill:#1d2019}.cement,.tarmac,.gravel,.rock,.wood{fill:#1a1c16}.water{fill:#16201f}.misc,.plane,.chopper{fill:#24261f}.road_tarmac,.road_gravel,.road_small,.road_medium,.road_large{fill:none;stroke:#1a1c16}.road_small{stroke-width:5}.road_medium{stroke-width:8}.road_large{stroke-width:12}.fence,.wall{fill:none;stroke:#2f3229;stroke-width:.4}.railroad{fill:none;stroke:#24261f;stroke-width:2}.map_border,.powerline,.danger,.danger_small,.task{display:none}`;
const lire = c => { if (!plans.has(c.id)) plans.set(c.id, fetch(img(c.plan.svg)).then(r => { if (!r.ok) throw new Error("plan " + r.status); return r.text(); }).catch(err => { plans.delete(c.id); throw err; })); return plans.get(c.id); };
// Un étage sans plan des pièces mais dessiné vu du ciel (tunnels de Factory, The Lab) : on montre ce dessin, un peu plus large.
function dessin(c, p, forme) {
  const t = p.y == null ? null : Plan.etage(c.id, p); if (!t?.f) return null; const metres = 90, k = Plan.poser(c.id, p, t.P), u = Math.hypot(t.P[0], t.P[2]), [L, H] = [metres * u, metres / forme * u];
  return { url: Plan.image(c.id, t.f), metres, style: `left:${50 - k[0] / L * 100}%;top:${50 - k[1] / H * 100}%;width:${t.l / L * 100}%;height:${t.h / H * 100}%` };
}
// Le plan si le point est dans une pièce, rien s'il est dehors : la vue du ciel suffit alors.
export const interieur = async (c, p, metres, forme) => await pieces(c, p, metres, forme) || dessin(c, p, forme);
function pieces(c, p, metres, forme) {
  if (!c.plan.svg || p.y == null) return Promise.resolve(null); const nom = C.etageDe(c, p), calque = nom ? c.plan.etages.find(t => t.nom === nom).calque : c.plan.calque, cle = [c.id, calque, p.x, p.z, metres, forme].join();
  if (!faits.has(cle)) faits.set(cle, dessiner(c, p, metres, forme, calque).catch(err => { faits.delete(cle); console.warn("Plan d'étage :", err.message); return null; })); return faits.get(cle);
}
async function dessiner(c, p, metres, forme, calque) {
  const d = new DOMParser().parseFromString(await lire(c), "image/svg+xml"), s = d.documentElement, v = s.getAttribute("viewBox").split(/[ ,]+/).map(Number), r = C.repere(c), [a, b] = r.va(p), trouve = n => d.getElementById(n) || d.querySelector(`[data-layer="${n}"]`), but = trouve(calque), sol = trouve(c.plan.calque); if (!but) return null;
  d.querySelectorAll("style").forEach((x, i) => { x.textContent = i ? "" : STYLE; }); for (const g of [...but.parentNode.children]) if (g.localName === "g" && g !== but && g !== sol) g.remove();
  if (sol && sol !== but) for (const x of sol.querySelectorAll(".floor,.locked,.stairs")) x.setAttribute("style", "fill:#1d2019"); // le rez-de-chaussée s'éteint sous l'étage montré
  const vers = async (m, l, h) => { const w = m / r.l * v[2], t = m / forme / r.h * v[3]; s.setAttribute("viewBox", [v[0] + a * v[2] - w / 2, v[1] + b * v[3] - t / 2, w, t].join(" ")); s.setAttribute("width", l); s.setAttribute("height", h); s.setAttribute("preserveAspectRatio", "none"); const i = new Image(); i.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)], { type: "image/svg+xml" })); await i.decode(); return i; };
  const essai = await vers(4, 40, Math.round(40 / forme)), t = document.createElement("canvas"); t.width = essai.width; t.height = essai.height; const x = t.getContext("2d", { willReadFrequently: true }); x.drawImage(essai, 0, 0); URL.revokeObjectURL(essai.src);
  const px = x.getImageData(0, 0, t.width, t.height).data; let n = 0; for (let i = 0; i < px.length; i += 4) if ([PIECE, FERMEE, ESCALIER].some(k => k.every((v, j) => Math.abs(v - px[i + j]) < 4))) n++; if (n < px.length / 4 * .15) return null; // à deux mètres à la ronde, presque pas de pièce
  return { metres, url: (await vers(metres, 1600, Math.round(1600 / forme))).src };
}
