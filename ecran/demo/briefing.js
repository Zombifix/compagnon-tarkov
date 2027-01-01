import { e } from "../outils.js";
import { S, obj, objet, vendeur, maj, aller, ouvrir, besoins } from "./demo.js";
import { flash } from "./butin.js";
import { aTroquer } from "./pages.js";

export const marque = `<button data-a="page" data-v="accueil" class="identite"><svg viewBox="0 0 34 34" aria-hidden="true"><path d="M2 12V2h10m10 0h10v10M2 22v10h10m10 0h10V22M8 11V9h18v2M17 9v17M10 17h3m8 0h3" stroke="currentColor" stroke-width="3" fill="none"/></svg>Tarkov</button>`;
const prix = n => Math.round(n).toLocaleString("fr-FR") + " ₽";
export const materiel = o => o.balise || (["plantItem", "useItem"].includes(o.type) && o.objets[0]) || o.cles?.[0]?.[0];
export const geste = o => o.fais || o.texte;
export function conseil({ q, o }) {
  if (q.nom === "Tigr Safari" && o.type === "mark" && o.n === 1) return "Un seul Tigr suffit. Garde le MS2000 dans un emplacement spécial.";
  if (q.nom === "Chemical Experiments" && o.type === "plantItem" && S.carte === "customs") return "Monte à l’étage du labo médical et cherche la table pour déposer le tuyau.";
  if (q.nom === "Pharmacist" && o.opt) return "La voiture est facultative. Vise la mallette en chambre 114.";
  if (o.opt) return "Étape facultative. Tu peux avancer sans ce détour.";
  if (o.ou) return o.ou;
  if (o.fir) return "Garde le statut « trouvé en raid » en sortant vivant.";
  if (o.cles?.length) return "Clé à vérifier avant de partir · " + o.cles.map(l => l.map(id => objet(id).c).join(" / ")).join(", ");
  return "Ouvre la fiche de l’étape pour vérifier ses conditions.";
}
function aEmporter(id) {
  return S.plan.arrets.find(a => a.taches.some(t => materiel(t.o) === id));
}
export function indice(id) {
  const a = aEmporter(id);
  if (a) return "À emporter · " + a.nom;
  const b = besoins(id);
  return b.n ? "À garder ×" + b.n : b.plusTard ? "À prévoir ×" + b.plusTard : "";
}
export function butin(id) {
  const o = objet(id), b = besoins(id), a = aEmporter(id), l = b.tous.slice(0, 5);
  ouvrir(`<div class="inspection">${obj(id)}<h2>${e(o.n)}</h2><div class="verdict-rapide">${flash(id)}</div>
    <h3>${e(indice(id) || (b.tard ? "Utile plus tard" : aTroquer(id).length ? "Utile pour un troc" : "Aucun besoin connu"))}</h3>
    ${a ? `<p>${e(a.taches.filter(t => materiel(t.o) === id).map(t => t.q.nom).join(" · "))}</p>` : ""}
    ${l.map(x => `<p>${x.quand ? "Plus tard" : "Maintenant"} · ${e(x.q?.nom || x.s.n)} ×${x.n}${x.fir ? " · trouvé en raid" : ""}</p>`).join("")}
    <p>${o.p ? prix(o.p / Math.max(1,o.l * o.h)) + " par case · " + e(vendeur(o.v)) : "Prix inconnu"} · ${S.etat.coffre?.ex ? "Coffre d’exemple" : "Coffre relevé"} ×${S.etat.coffre?.l?.[id] || 0}</p>
    </div><footer><button class="l-btn" data-a="fermer">Revenir au raid</button><button class="l-lien" data-a="voir-objet" data-v="${id}">Fiche complète</button></footer>`);
}
export const actions = {
  "depart-guide": () => { S.enRaid = true; S.lieu = {}; S.inverse = S.pres = false; S.arret = 0; maj(); aller("raid", { lentille: S.pourRoute ? "route" : S.plan.arrets.length ? "guide" : "quetes" }); },
};
