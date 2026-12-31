// Fence ne monte pas avec des quêtes : sa réputation se gagne surtout en jouant ton Scav.
// Relevé le 28/12/2026 : notes officielles 1.4.0.0 et page « Karma » du wiki.
import { e, ic } from "../outils.js";
import { S, obj, tete, vendeur } from "./demo.js";

export const FENCE="579dc571d53a0658a154fbec";
const nombre=n=>n.toFixed(2).replace(".",",");
const ref=()=>Object.keys(S.jeu.vendeurs).find(id=>vendeur(id)==="Ref");
const PALIERS=[
  [1,"Quête de Ref","la quête de Ref",()=>tete(ref())],
  [3,"Kappa","le conteneur Kappa",()=>obj("5c093ca986f7740a1867ab12")],
  [4,"Savior","la fin Savior",()=>ic("sortie")],
  [6,"−30 %","ses meilleurs prix",()=>ic("argent")],
];
const SCAV_FENCE=[
  ["sortie","Sors vivant avec ton Scav","+0,01","La voiture ne rapporte plus rien depuis la saison 2"],
  ["fait","Fais la mission Scav de Fence","+0,01 à 0,05"],
  ["eliminer","Tue un joueur qui a tué des Scavs","+0,02 à 0,03"],
];
const PERTES=[["Scav de l’IA","−0,05"],["Joueur Scav","−0,10"],["Garde","−0,05"],["Boss","−0,20"]];

export function ficheFence() {
  const sansScav = S.etat.regles?.includes("sans-scav"); // « No Scav Runs » : il ne reste que la sortie à deux, en PMC
  const r=S.etat.rep?.[FENCE] || 0, but=PALIERS.find(([n])=>r<n), max=PALIERS.at(-1)[0];
  const place=n=>Math.max(0,Math.min(100,n/max*100));
  // La première sortie à deux sur une carte vaut 0,25 ; ces sorties sont signalées dans les données du jeu.
  const deux=S.jeu.cartes.filter(c=>c.sorties.some(s=>s.coop)), ouvertes=deux.filter(c=>!S.etat.cartes || S.etat.cartes.includes(c.id));
  return `<div class="cible-table">${tete(FENCE)}<span><small>${sansScav ? "Tu joues sans Scav, il monte peu" : "Ton objectif · en Scav"}</small><strong>Fence <em>${nombre(r)}</em></strong>
      ${but ? `Encore <b>${nombre(but[0]-r)}</b> pour ${but[2]}` : "Tout est débloqué"}</span></div>
    <div class="paliers-fence"><i style="width:${place(r)}%"></i>${PALIERS.map(p=>`<span class="${r>=p[0]?"ok":p===but?"but":""}" style="left:${place(p[0])}%">${p[3]()}<b>${p[0]}</b><small>${e(p[1])}</small></span>`).join("")}</div>
    <section class="a-faire"><h3>Pour monter</h3>
      ${sansScav ? "" : SCAV_FENCE.map(([i,t,n,s])=>`<div class="acte fixe"><u>${ic(i)}</u><span><b>${t}</b>${s?`<small>${s}</small>`:""}</span><em class="plus">${n}</em></div>`).join("")}
      <div class="acte fixe"><u>${ic("depart")}</u><span><b>${sansScav ? "Sors avec un joueur Scav" : "Sors à deux, un PMC et un Scav"}</b><small>${ouvertes.length ? "Sur "+e(ouvertes.map(c=>c.nom).join(", ")) : deux.length ? "Sur "+e(deux.map(c=>c.nom).join(", "))+", pas encore débloquée" : "Aucune sortie connue"}</small></span><em class="plus">+0,25</em></div></section>
    ${sansScav ? "" : `<section class="pertes"><h3>En Scav, ne tue pas</h3><div>${PERTES.map(([t,n])=>`<span>${t}<b>${n}</b></span>`).join("")}</div></section>`}`;
}
