// La touche qui photographie ton écran. Par défaut Alt + Impr. écran : Windows fait l'image. Si tu en choisis une autre, c'est le logiciel qui la fait (principal.mjs), et elle ne sert plus qu'à ça tant qu'il est ouvert.
import { S, garder } from "./demo.js"; import { seules, suivre } from "./valider.js"; import { appui } from "./captures.js";
const NOMS = { Control: "Ctrl", Shift: "Maj", PrintScreen: "Impr. écran", Insert: "Inser", Scrolllock: "Arrêt défil" };
export const noms = t => (t || "Alt+PrintScreen").split("+").map(x => NOMS[x] || x.replace(/^num/, "Pavé "));
const mienne = () => seules() ? S.etat.touche : "";
export const combo = () => noms(mienne()).map(x => `<kbd>${x}</kbd>`).join(" "), dite = () => noms(mienne()).join(" + "), choisie = () => !!mienne();
let attente = null; // l'app attend que tu appuies sur ta nouvelle touche
export const attend = () => !!attente;
export function arreter() { attente?.abort(); attente = null; }
// Attend ta touche. « redire(souci) » redessine l'écran à chaque étape.
export function demander(redire) {
  arreter(); attente = new AbortController(); const o = { capture: true, signal: attente.signal };
  const recu = ev => { if (!document.querySelector(".a-touche,.pf-photo")) return arreter(); if (ev.type === "keyup" && ev.key !== "PrintScreen") return; ev.preventDefault(); ev.stopImmediatePropagation(); if (["Control", "Alt", "AltGraph", "Shift", "Meta"].includes(ev.key)) return; // Windows ne dit Impr. écran qu'au relâchement
    if (ev.key === "Escape") { arreter(); return redire(""); } const t = appui(ev); if (!t) return redire("Celle-là sert déjà à jouer ou à écrire"); arreter(); choisir(t, redire); };
  addEventListener("keydown", recu, o); addEventListener("keyup", recu, o); redire("");
}
export async function choisir(t, redire) {
  const avant = S.etat.touche; S.etat.touche = t === "Alt+PrintScreen" ? "" : t;
  if (await suivre() === "prise") { S.etat.touche = avant; await suivre(); return redire("Un autre logiciel utilise déjà cette touche"); } garder(); redire("");
}
