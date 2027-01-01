// Les serveurs, « Ta soirée » : où jouer maintenant, et quand changer de région. Le graphique explique la grande phrase, il ne la remplace pas.
import { e } from "../outils.js"; import { $, ilya } from "./demo.js"; import { ressort } from "./ressort.js";
import * as A from "./affluence.js";

const HEURE = 36e5, DUREE = 8, L = 1000, HL = 100, PAS = 96; // huit heures devant toi, un point toutes les cinq minutes
const MOTS = { calme: "Plutôt calme", moyen: "Un peu de monde", charge: "Chargé" };
const trouve = id => A.REGIONS.find(r => r.id === id), heure = h => { const m = Math.round(h * 60) % 1440; return `${m / 60 | 0} h ${String(m % 60).padStart(2, "0")}`; };
const ici = t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; }, dite = t => { const h = ici(t); return h === 0 ? "minuit" : heure(h).replace(/ 00$/, ""); };

let visee = null, ordre = [], debut = 0, x = 0, elan = 0, image = 0, minuterie, releve = null, tendance = null; // visee : l'heure que montre le repère, rien pour « maintenant »
const borne = t => Math.min(Math.max(t, Date.now()), debut + DUREE * HEURE), vue = () => borne(visee ?? 0), aller = (t, net) => { visee = t < Date.now() + 3e5 ? null : borne(t); viser(net); }, place = t => (t - debut) / (DUREE * HEURE) * 100;
// La fréquentation du jeu sur Steam : le serveur de l'app la garde, et la relève de lui-même tous les quatre jours.
async function relever() {
  try { const r = await fetch("/api/frequentation"); if (!r.ok) throw new Error(r.status); const n = await r.json(); if (n?.lu !== releve?.lu) { releve = n; tendance = A.tendance(n?.points); poser(); } } catch (err) { console.warn("Fréquentation :", err.message); }
}
const steam = () => { if (!tendance) return "La fréquentation du jeu n'est pas à jour : l'avis s'en passe."; const n = Math.round((tendance.tous - 1) * 10) * 10; return `Cette semaine, ${n ? `environ ${Math.abs(n)} % de joueurs en ${n > 0 ? "plus" : "moins"}` : "autant de joueurs"} que d'habitude sur Steam. Relevé ${ilya(releve.lu)}.`; };

function serveurs(p, neuf) {
  if (neuf || !$(".sv", p)) {
    visee = null; x = elan = 0; ordre = A.affluence(Date.now(), tendance).map(r => r.id); // les lignes ne changent plus de place tant que tu regardes la page
    p.innerHTML = `<section class="sv l-pleine"><header class="l-tetiere"><div><h1></h1><p></p></div></header><div class="sv-soiree"><ul class="sv-noms">${ordre.map(id => `<li data-r="${id}"><b>${trouve(id).nom}</b><span></span></li>`).join("")}</ul>
      <div class="sv-temps"><svg viewBox="0 0 ${L} ${HL * ordre.length}" preserveAspectRatio="none" aria-hidden="true"><defs>${ordre.map(id => `<linearGradient id="sv-g-${id}" gradientUnits="userSpaceOnUse" x1="0" x2="${L}" y1="0" y2="0"/>`).join("")}</defs>${ordre.map(id => `<path class="sv-ruban" data-r="${id}" style="fill:url(#sv-g-${id})"/>`).join("")}<path class="sv-trajet"/></svg><div class="sv-dates"></div><i class="sv-depuis"></i><div class="sv-repere"><i><b></b><svg viewBox="0 0 40 24" aria-hidden="true"><path d="m11 5-7 7 7 7M29 5l7 7-7 7M17 6v12M23 6v12"/></svg></i></div><ol class="sv-axe"></ol><input type="range" min="0" max="${DUREE * 60}" step="1" aria-label="Heure de ta soirée"></div></div>
      <footer><p>Plus la bande est épaisse, plus il y a de monde. C'est une tendance, jamais le nombre de joueurs en direct.<br><span class="sv-steam"></span></p><button class="l-lien" data-a="sv-maintenant" hidden>Revenir à maintenant</button></footer></section>`;
    const r = $(".sv-temps input", p); r.addEventListener("input", () => aller(debut + r.value * 6e4));
    r.addEventListener("keydown", ev => { const d = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15 }[ev.key]; if (d) { ev.preventDefault(); aller(vue() + d * 6e4, true); } });
    clearInterval(minuterie); minuterie = setInterval(() => $(".sv") ? poser() : clearInterval(minuterie), 3e4); relever(); // l'heure avance même si tu ne touches à rien
  }
  poser();
}
// Tout ce qui dépend de l'heure. Rien n'est recréé : le clavier garde sa place et les bandes changent d'épaisseur en douceur.
function poser() {
  const s = $(".sv"); if (!s) return; const t = Date.now(), d = new Date(t); d.setMinutes(0, 0, 0); debut = +d; if (visee != null && visee <= t) visee = null;
  const etapes = A.trajet(t, debut + DUREE * HEURE, tendance), [un, deux] = etapes, la = A.affluence(t, tendance).find(r => r.id === un.region), y = id => ordre.indexOf(id) * HL + HL / 2, X = h => place(h) / 100 * L;
  const b = deux ? null : A.bascule(un.region, t, debut + DUREE * HEURE, tendance), quand = b?.mieux ? `plus calme après ${dite(b.t)}` : b && la.niveau === "calme" ? `calme jusqu'à ${dite(b.t)}` : ""; // l'heure qui compte quand la région, elle, ne change pas
  $("h1", s).textContent = deux ? `Va ${la.au}, puis ${trouve(deux.region).au} dès ${dite(deux.t)}` : `Va ${la.au}, ${quand || "et n'en bouge pas"}`;
  $("header p", s).innerHTML = `${MOTS[la.niveau]}, <b>estimé</b> d'après l'heure sur place et l'avis des joueurs${deux ? `. Ensuite, moins de monde ${trouve(deux.region).au}` : la.niveau === "calme" ? "" : ". Ailleurs, ce n'est pas mieux"}`; $(".sv-steam", s).textContent = steam();
  const heures = Array.from({ length: PAS + 1 }, (_, i) => debut + i / PAS * DUREE * HEURE);
  for (const n of s.querySelectorAll(".sv-ruban")) { const id = n.dataset.r, e = heures.map(h => Math.max(2, A.charge(id, h, tendance) * 27)), bord = k => heures.map((h, i) => `${X(h).toFixed(1)},${(y(id) + k * e[i]).toFixed(1)}`); n.setAttribute("d", `M${bord(-1).join("L")}L${bord(1).reverse().join("L")}Z`);
    const ici = etapes.flatMap((k, i) => k.region === id ? [[X(k.t), X(etapes[i + 1]?.t ?? (quand && !b.mieux ? b.t : debut + DUREE * HEURE))]] : []); // jaune tant que c'est la bonne région, gris le reste du temps
    $(`#sv-g-${id}`, s).innerHTML = [[0, 0], ...ici, [L, L]].flatMap(([a, z], i, l) => [...(i ? [[a, "var(--attente)"], [a, "var(--faire)"], [z, "var(--faire)"]] : []), [z, "var(--attente)"]].filter(() => i < l.length - 1)).map(([x, c]) => `<stop offset="${(x / L).toFixed(4)}" style="stop-color:${c}"/>`).join(""); }
  $(".sv-trajet", s).setAttribute("d", etapes.map((k, i) => i ? `H${X(k.t) - 22}C${X(k.t)},${y(etapes[i - 1].region)} ${X(k.t)},${y(k.region)} ${X(k.t) + 22},${y(k.region)}` : `M${X(k.t)},${y(k.region)}`).join("") + (deux ? `H${L}` : "") + (quand ? `M${X(b.t)},${y(un.region) - 24}V${y(un.region) + 24}` : ""));
  $(".sv-dates", s).innerHTML = etapes.slice(1).map((k, i) => `<b style="left:${place(k.t)}%;top:${(y(k.region) + y(etapes[i].region)) / 2 / ordre.length}%">${e(dite(k.t))}</b>`).join("") + (quand ? `<b class="sous" style="left:${place(b.t)}%;top:${(y(un.region) + 37) / ordre.length}%">${dite(b.t)}</b>` : "");
  $(".sv-axe", s).innerHTML = [0, 2, 4, 6, 8].map(h => `<li style="left:${h / DUREE * 100}%">${dite(debut + h * HEURE)}</li>`).join(""); $(".sv-depuis", s).style.left = place(t) + "%";
  s.etapes = etapes; viser();
}
// Le repère : les textes suivent tout de suite. Le trait colle à la souris quand tu le glisses, et rejoint l'heure comme la caméra quand tu cliques loin de lui.
function viser(net) {
  const s = $(".sv"), t = vue(), now = visee == null, ou = s.etapes.findLast(k => k.t <= t)?.region ?? s.etapes[0].region, l = A.affluence(t, tendance), r = $(".sv-temps input", s);
  $(".sv-repere b", s).textContent = now ? "Maintenant" : heure(ici(t)); r.value = (t - debut) / 6e4; r.setAttribute("aria-valuetext", `${heure(ici(t))}, va ${trouve(ou).au}`); $('[data-a="sv-maintenant"]', s).hidden = now;
  for (const n of s.querySelectorAll("[data-r]")) { n.classList.toggle("la", n.dataset.r === ou); if (n.matches("li")) { const k = l.find(k => k.id === n.dataset.r); $("span", n).innerHTML = `<strong>${MOTS[k.niveau]}</strong>, ${heure(k.heure)} là-bas`; } }
  const poserA = () => { $(".sv-repere").style.translate = x + "%"; };
  if (net || !x || !image && Math.abs(place(t) - x) < 3 || matchMedia("(prefers-reduced-motion:reduce)").matches) { x = place(t); elan = 0; return poserA(); }
  if (!image) { let avant = performance.now(); const pas = h => { image = 0; if (!$(".sv")) return; const but = place(vue()); [x, elan] = ressort(x, but, elan, 28, Math.min(.05, Math.max(0, h - avant) / 1e3)); avant = h; if (Math.abs(x - but) < .02 && Math.abs(elan) < .05) { x = but; elan = 0; } poserA(); if (x !== but) image = requestAnimationFrame(pas); }; image = requestAnimationFrame(pas); }
}

export const vues = { "autre/serveurs": serveurs };
export const actions = { "sv-maintenant": () => { visee = null; viser(); $(".sv-temps input").focus({ preventScroll: true }); } };
