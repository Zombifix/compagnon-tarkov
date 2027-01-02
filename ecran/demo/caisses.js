import { pareils } from "./captures.js";
// Une caisse vaut-elle le coup ? Ce qu'elle te coûte vraiment, une fois revendue, contre les cases qu'elle libère dans ton coffre.
export const verdict = ({ places, gain }) => gain <= 0 ? "non" : places >= 10 ? "bon" : "revente";
// Les cases gagnées : ce qui y rentrerait, une fois remplies celles que tu as déjà, moins la place qu'elle prend.
export const placesGagnees = (rentre, cap, taille, libre = 0) => Math.max(0, Math.min(cap, rentre - libre) - taille);
// Une Junk box se reconnaît à sa grille de 14 sur 14. Les autres caisses n'ont pas de forme à elles.
export const JUNK = "5b7c710788a4506dec015957", LARGE = 14;
// « bout » : une photo du coffre sans sa barre, reconnue aux caisses qu'on y voit ou à sa taille. Sinon : le coffre a dix colonnes et défile ; une caisse à clés mal lue peut en montrer dix, jamais plus de dix rangées.
export const estCoffre = p => p.some(c => c.bout) || Math.max(...p.map(c => c.col + c.w)) === 10 && Math.max(...p.map(c => c.rang + c.h)) > 10;
export function libreJunk(l) {
  const pages = [...Map.groupBy(l, c => c.p || 0).values()].filter(p => Math.max(...p.map(c => c.col + c.w)) === LARGE && Math.max(...p.map(c => c.rang + c.h)) === LARGE);
  return { n: pages.length, libre: pages.reduce((s, p) => s + LARGE * LARGE - p.reduce((t, c) => t + c.w * c.h, 0), 0) };
}
// Les caisses posées dans ton coffre, et celles que tu as ouvertes : rend celles qui manquent, groupées. « boites » : { id, c, tag }. « pages » : les noms de chaque caisse ouverte.
// Une page connue sous le seul nom du jeu (Junk) compte pour une boîte de ce genre, sans qu'on sache laquelle : alors « tags » reste vide.
export function manquantes(boites, pages) {
  const reste = [...pages], prendre = nom => { const i = reste.findIndex(l => l.some(n => pareils(n, nom))); return i >= 0 && reste.splice(i, 1); }, sans = boites.filter(b => !b.tag || !prendre(b.tag));
  return [...Map.groupBy(sans, b => b.c)].map(([c, l]) => { let n = 0; while (n < l.length && prendre(c)) n++; return { id: l[0].id, c, n: l.length - n, sur: boites.filter(b => b.c === c).length, tags: n ? [] : l.flatMap(b => b.tag || []) }; }).filter(x => x.n);
}
