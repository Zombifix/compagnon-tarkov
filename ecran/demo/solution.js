// Quelle est la meilleure façon d'avoir ce qui te manque, et est-ce que ça vaut le coup maintenant ? Que du calcul, sans écran : les faits viennent de debloquer.js.
// Tout se compte dans la même monnaie, le nombre de raids que ça te coûte. Seuls les objets mesurés en raid ont un vrai chiffre ; les autres poids sont réglés à la main et ne s'affichent jamais.
const FACILE = 2, JOUABLE = 6, INCONNU = 2.1, HASARD = 30; // sans chance mesurée, on ne promet jamais « facile »
export const MOTS = { facile: "Facile", jouable: "Jouable", dur: "Oublie pour l'instant" };
const RANG = ["troc", "craft", "achat", "lieu", "raid", "boss", "hasard"]; // à effort égal, l'échange d'abord

// Des pièces qui se cherchent sur la même carte se cherchent ensemble ; ce qui s'achète s'additionne.
export function effortPieces(l) {
  const cartes = new Map(); let s = Math.max(0, l.length - 1) * .5; // chaque pièce de plus rallonge un peu
  for (const { voie: v } of l) if (!v) return Infinity; else if (v.c) cartes.set(v.c, Math.max(cartes.get(v.c) || 0, effort(v))); else s += effort(v);
  return s + [...cartes.values()].reduce((a, b) => a + b, 0);
}
export function effort(v) {
  if (v.ferme) return v.ferme.ouverte ? 5 : v.ferme.ecart ? 8 + 6 * v.ferme.ecart : 14; // une quête que tu peux déjà finir, des niveaux de vendeur à monter, ou une quête encore loin
  if (v.t === "hasard") return HASARD;
  if (v.t === "boss") return 3 / v.chance; // le croiser, le tuer, et qu'il l'ait sur lui
  if (v.t === "achat") return v.part > 1 ? 10 + v.part : v.part * 15; // un quinzième de ton argent vaut un raid
  if (v.t === "troc" || v.t === "craft") return effortPieces(v.pieces.filter(p => p.a < p.n));
  const r = v.n / v.taux; return (v.mesure ? r : Math.max(INCONNU, r)) * (1 + (v.danger || 0)) + (v.porte ? 8 : 0);
}
export const noter = e => e <= FACILE ? "facile" : e <= JOUABLE ? "jouable" : "dur";
export const classer = voies => voies.map(v => { const k = effort(v); return { ...v, effort: k, note: noter(k) }; }).sort((a, b) => a.effort - b.effort || RANG.indexOf(a.t) - RANG.indexOf(b.t));
