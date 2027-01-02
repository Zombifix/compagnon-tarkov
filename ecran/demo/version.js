// La version de l'app : une ligne dans ton profil, et un bouton en haut quand la suivante est prête. Dans un navigateur, sans le logiciel, rien ne s'affiche.
import { S, $ } from "./demo.js"; import { parle } from "./langue.js"; const pont = window.version; let v = null;
const quand = d => new Date(d).toLocaleString(parle() === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }), DIT = { "à jour": "L'app est à jour", "posée": "L'app vient de se mettre à jour", "prête": "Une nouvelle version est prête", "en fond": "Une nouvelle version arrive", panne: "Mises à jour pas vérifiées, l'app réessaie toute seule" };
export const texte = v => v?.date ? `${DIT[v.etat] ? DIT[v.etat] + ". " : ""}Version du ${quand(v.date)}.` : "";
export function afficher() { // en raid, rien à cliquer : le bouton attend la sortie
  $("#neuve").innerHTML = v?.etat === "prête" && S.page !== "raid" ? `<button data-a="relancer" title="Nouvelle version prête"><span>Nouvelle version prête </span><b>Relancer</b></button>` : "";
  const n = $("#version"); if (n) n.textContent = texte(v);
}
const lire = async () => { v = await pont.lire(); afficher(); };
export const suivre = () => { if (!pont) return; pont.ecouter(lire); lire(); };
export const actions = { relancer: (_, b) => { b.disabled = true; setTimeout(pont.relancer, 600); } }; // le temps que ta progression s'enregistre
