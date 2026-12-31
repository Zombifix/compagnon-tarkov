// La carte qui te suit : on lui dit quoi montrer, elle cadre, trace la route et range les étiquettes sans qu'elles se touchent.
import * as Plan from "./plan.js";
import { e, u } from "./outils.js";
const RANG = { ici: 0, arret: 1, fin: 1, depart: 2, boss: 3, sortie: 4, porte: 5, mort: 6 };
export class Scene {
  constructor(n, surClic) {
    this.n = n; this.poses = new Map(); this.v = { k: 1, x: 0, y: 0 };
    n.innerHTML = `<div id="monde"><img id="base" alt=""><svg><defs><filter id="flou" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20"/></filter><mask id="trou" maskUnits="userSpaceOnUse" x="-200" y="-200" width="4000" height="4000"><rect x="-200" y="-200" width="4000" height="4000" fill="#fff"/><g id="masque" filter="url(#flou)"></g></mask><pattern id="hachures" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="#ff5a45" stroke-width="3"/></pattern></defs><rect id="nuit" fill="#0a0b08" mask="url(#trou)"/><g id="zones"></g><g id="lignes" fill="none" stroke-linecap="round" stroke-linejoin="round"></g></svg></div><div id="poses"></div>`;
    this.monde = n.querySelector("#monde"); this.base = n.querySelector("#base"); this.svg = n.querySelector("svg");
    // Molette pour zoomer, glisser pour se déplacer. La prochaine étape recadre toute seule.
    let prise = null; n.addEventListener("wheel", ev => { ev.preventDefault(); const r = n.getBoundingClientRect(), a = ev.clientX - r.left, b = ev.clientY - r.top, { k, x, y } = this.v, c = Plan.cadre(this.id), K = Math.max(Math.min(n.clientWidth / c.l, n.clientHeight / c.h) * .9, Math.min(k * Math.exp(-ev.deltaY * .0012), 9 * u() / Plan.parMetre(this.id), 2 * c.px)); this.v = { k: K, x: a - (a - x) * K / k, y: b - (b - y) * K / k }; this.bouger(); }, { passive: false });
    n.addEventListener("pointerdown", ev => { if (ev.button) return; prise = { x: ev.clientX, y: ev.clientY, v: this.v, loin: false }; });
    addEventListener("pointermove", ev => { if (!prise) return; const a = ev.clientX - prise.x, b = ev.clientY - prise.y; if (!prise.loin && Math.hypot(a, b) < 6) return; prise.loin = true; this.v = { k: prise.v.k, x: prise.v.x + a, y: prise.v.y + b }; this.bouger(); });
    addEventListener("pointerup", () => { if (prise?.loin) this.glisse = true; prise = null; setTimeout(() => { this.glisse = false; }); });
    n.addEventListener("click", ev => { if (this.glisse) return ev.stopPropagation(); if (ev.target.closest("[data-a]")) return; const r = n.getBoundingClientRect(); surClic(Plan.retrouver(this.id, (ev.clientX - r.left - this.v.x) / this.v.k, (ev.clientY - r.top - this.v.y) / this.v.k)); }, true);
  }
  bouger() { this.n.classList.add("direct"); this.appliquer(); clearTimeout(this.range); this.range = setTimeout(() => this.ranger(), 120); }
  montrer(o) {
    const c = Plan.cadre(o.carte), neuve = this.id !== o.carte; this.o = o;
    if (neuve) { this.id = o.carte; this.poses.forEach(p => p.n.remove()); this.poses.clear(); this.base.src = Plan.image(o.carte); this.n.dataset.carte = o.carte; for (const x of [this.monde, this.base, this.svg]) { x.style.width = c.l + "px"; x.style.height = c.h + "px"; } this.svg.setAttribute("viewBox", `0 0 ${c.l} ${c.h}`); const r = this.svg.querySelector("#nuit"); r.setAttribute("width", c.l); r.setAttribute("height", c.h); }
    this.n.classList.toggle("direct", neuve || !!o.sec);
    const vus = new Set();
    for (const p of o.poses) { vus.add(p.id); let x = this.poses.get(p.id); const html = `<${p.a ? `button data-a="${p.a}" data-v="${e(p.v)}" aria-label="${e(p.nom || p.signe || "Point")}"` : "i"} class="rond">${p.signe ?? ""}</${p.a ? "button" : "i"}>${p.nom ? `<span class="nomme">${e(p.nom)}${p.sous ? `<small>${e(p.sous)}</small>` : ""}</span>` : ""}`;
      if (!x) { x = { n: document.createElement("div") }; this.n.lastChild.append(x.n); this.poses.set(p.id, x); x.neuf = true; }
      if (x.html !== html) { x.n.innerHTML = html; x.html = html; } x.n.className = `pose ${p.type} ${p.classe || ""}${x.neuf ? " neuf" : ""}`; x.p = p; x.c = Plan.poser(o.carte, p); }
    for (const [id, x] of this.poses) if (!vus.has(id)) { x.n.remove(); this.poses.delete(id); }
    this.cadrer(); this.appliquer(); this.ranger();
    const route = JSON.stringify((o.traces || []).map(t => [t.l[0], t.l.at(-1)])); if (route !== this.route) { this.route = route; if (!neuve && !o.sec) this.svg.querySelector("#lignes").animate({ opacity: [0, 0, 1] }, 600); } // la nouvelle route apparaît une fois la carte presque arrivée
    if (neuve || o.sec) this.n.offsetWidth; this.n.classList.remove("direct");
    this.poses.forEach(x => { if (x.neuf) { x.n.offsetWidth; x.n.classList.remove("neuf"); x.neuf = false; } });
  }
  cadrer() {
    const o = this.o, c = Plan.cadre(o.carte), U = u(), G = o.gauche || 0, L = this.n.clientWidth - G, H = this.n.clientHeight, tient = Math.min(L / c.l, H / c.h), v = (o.vise || []).map(p => Plan.poser(o.carte, p)), [mh, mv] = (o.marges || [270, 100]).map(m => m * 2 * U);
    let k = o.plein ? Math.max(L / c.l, H / c.h) : tient, cx = c.l / 2, cy = c.h / 2;
    if (v.length) { const X = v.map(p => p[0]), Y = v.map(p => p[1]), a = Math.min(...X), b = Math.max(...X), d = Math.min(...Y), f = Math.max(...Y); cx = (a + b) / 2; cy = (d + f) / 2;
      k = Math.max(tient * (o.pres || 1), Math.min((o.zoom || 4.6) * U / Plan.parMetre(o.carte), (L - Math.min(mh, L * .55)) / Math.max(1, b - a), (H - Math.min(mv, H * .5)) / Math.max(1, f - d))); k = Math.max(tient * Math.min(1, o.pres || 1), Math.min(k, 1.3 * c.px)); } // jamais plus près que ce que l'image sait montrer
    const cale = (taille, place, centre) => taille <= place ? (place - taille) / 2 : Math.min(0, Math.max(place - taille, place / 2 - centre));
    this.v = { k, x: G + cale(c.l * k, L, cx * k), y: cale(c.h * k, H, cy * k) };
    if (v.length) { const Y = v.map(p => p[1] * k + this.v.y), haut = Math.min(...Y), bas = Math.max(...Y), m = 42 * U; if (bas > H - m) this.v.y -= Math.min(bas - H + m, Math.max(0, haut - m)); else if (haut < m) this.v.y += Math.min(m - haut, H - m - bas); } // aucun repère visé ne reste coupé par le bord
  }
  appliquer() {
    const { k, x, y } = this.v, o = this.o, U = u(); this.monde.style.transform = `translate(${x}px,${y}px) scale(${k})`;
    const tous = [...this.poses.values()]; tous.forEach(p => { p.x = p.c[0] * k + x; p.y = p.c[1] * k + y; p.r = p.n.firstChild.offsetWidth / 2; });
    const ecartables = tous.filter(p => p.p.type === "arret" || p.p.type === "fin"); // deux arrêts collés s'écartent juste assez pour rester lisibles
    for (let t = 0; t < 12; t++) for (let i = 0; i < ecartables.length; i++) for (let j = i + 1; j < ecartables.length; j++) { const a = ecartables[i], b = ecartables[j], m = a.r + b.r + 3 * U, dx = b.x - a.x || .1, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < m) { const s = (m - d) / 2 / d; a.x -= dx * s; a.y -= dy * s; b.x += dx * s; b.y += dy * s; } }
    tous.forEach(p => { p.n.style.transform = `translate(${p.x}px,${p.y}px)`; });
    const trace = l => l.map((p, i) => (i ? "L" : "M") + Plan.poser(this.id, p).map(n => n.toFixed(1)).join(" ")).join("");
    this.svg.querySelector("#lignes").innerHTML = (o.traces || []).map(t => { const d = t.d ||= trace(t.l); const p = t.droit ? `stroke-dasharray="${.1 * U / k} ${20 * U / k}"` : ""; return `<path d="${d}" ${p} stroke="#0a0b08" stroke-width="${17 * U / k}" opacity=".7"/><path d="${d}" ${p} stroke="var(--${t.ton})" stroke-width="${10 * U / k}"/>`; }).join("");
    this.svg.querySelector("#zones").innerHTML = (o.zones || []).map(z => `<path d="${z.d ||= trace(z.l.map(p => ({ x: p[0], z: p[1] })))}Z" fill="url(#hachures)" stroke="#ff5a45" stroke-width="${2 * U / k}" opacity=".75"/>`).join("");
    this.svg.querySelector("#nuit").setAttribute("opacity", o.sombre || 0); this.svg.querySelector("#masque").innerHTML = o.sombre ? tous.filter(p => p.p.type !== "app").map(p => `<circle cx="${p.c[0]}" cy="${p.c[1]}" r="${60 * U / k}"/>`).join("") : "";
  }
  ranger() { // chaque étiquette essaie huit places et prend la première libre, en évitant la route
    const U = u(), G = (this.o.gauche || 0) + 10 * U, L = this.n.clientWidth - 10 * U, H = this.n.clientHeight - 10 * U, tous = [...this.poses.values()], prises = tous.filter(p => p.p.type !== "app").map(p => [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r, p]);
    const { k, x, y } = this.v, route = (this.o.traces || []).flatMap(t => t.l.filter((_, i) => i % 6 === 0).map(p => { const [a, b] = Plan.poser(this.id, p); return [a * k + x, b * k + y]; }));
    const loin = (p, B) => Math.hypot(Math.max(B[0] - p.x, 0, p.x - B[2]), Math.max(B[1] - p.y, 0, p.y - B[3])) - p.r; // une étiquette doit être plus près de son repère que d'un autre
    const rang = p => /\bici\b/.test(p.p.classe || "") ? 0 : RANG[p.p.type] ?? 9;
    for (const p of tous.sort((a, b) => rang(a) - rang(b))) {
      const n = p.n.querySelector(".nomme"); if (!n) continue; let mieux = null;
      for (const court of [false, true]) { n.classList.toggle("court", court); const w = n.offsetWidth, h = n.offsetHeight, r = p.r + 6 * U, s = r * .72;
        for (const [i, [a, b]] of [[r, -h / 2], [-r - w, -h / 2], [-w / 2, r], [-w / 2, -r - h], [s, s], [-s - w, s], [s, -s - h], [-s - w, -s - h]].entries()) {
          const B = [p.x + a, p.y + b, p.x + a + w, p.y + b + h]; if (B[0] < G || B[2] > L || B[1] < 6 * U || B[3] > H || prises.some(q => q[4] !== p && B[0] < q[2] + 3 && B[2] > q[0] - 3 && B[1] < q[3] + 3 && B[3] > q[1] - 3)) continue;
          const c = i + 3 * route.filter(([X, Y]) => X > B[0] && X < B[2] && Y > B[1] && Y < B[3]).length + (tous.some(q => q !== p && q.p.type !== "app" && loin(q, B) < loin(p, B)) ? 9 : 0); if (!mieux || c < mieux.c) mieux = { c, a, b, B }; }
        if (mieux) break; }
      if (!mieux && rang(p) === 0) { n.classList.remove("court"); mieux = { a: -n.offsetWidth / 2, b: p.r + 6 * U, B: [0, 0, 0, 0] }; }
      n.classList.toggle("muet", !mieux); if (mieux) { n.style.left = mieux.a + "px"; n.style.top = mieux.b + "px"; prises.push([...mieux.B, null]); } else { n.classList.remove("court"); n.style.left = p.r + 6 * U + "px"; n.style.top = -n.offsetHeight / 2 + "px"; }
    }
  }
}
