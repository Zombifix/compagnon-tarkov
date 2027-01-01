// Les données de départ partagées : d'où vient chaque objet, et les coins riches de chaque carte.
import { releve, typeContenant } from "./points.js"; import { classerSecteurs } from "./secteurs.js"; import { e, ic } from "../outils.js";
import { S, objet, vendeur, carte, besoins, maj, rendre, ouvrir } from "./demo.js"; import { conseil } from "./briefing.js"; import { recadrer } from "./raid.js"; import { aide } from "./panorama.js"; import { roubles } from "./pages.js"; import { moyens, contre } from "./avoir.js"; import { libre } from "./tri.js";

const stock=id=>S.etat.coffre?.t && !S.etat.coffre.ex ? S.etat.coffre.l[id] || 0 : null;
const fabricable=id=>S.C.crafts.some(c=>c.f[0]===id && !c.x && (!c.q || S.etat.faites[c.q]) && S.etat.planque[c.s]>=c.n);
// Où en est ce qu'il faut emporter : tu l'as (ok), tu peux l'avoir tout de suite (achat), ou il manque.
export function obtenir(x) {
  const l=x.choix || [x.id], cle=x.quoi==="cle" && l.find(id=>S.etat.cles[id]), pile=[...l].sort((a,b)=>(stock(b)||0)-(stock(a)||0));
  if (cle) return {id:cle,etat:"ok",dit:"Ta clé"};
  if (pile.reduce((n,id)=>n+(stock(id)||0),0)>=x.n) return {id:pile[0],etat:"ok",dit:"Dans ton coffre"};
  const m=l.flatMap(id=>moyens(id).filter(m=>m.ok).map(m=>({...m,id}))), achat=m.filter(m=>m.t==="achat").sort((a,b)=>a.p-b.p)[0];
  const cout=t=>t.contre.reduce((n,[id,k])=>n+objet(id).p*k,0), troc=m.filter(m=>m.t==="troc" && m.contre.every(([id,n])=>libre(id)>=n*x.n)).sort((a,b)=>cout(a)-cout(b))[0];
  if (troc && !(achat && achat.p<cout(troc))) return {id:troc.id,etat:"achat",v:troc.v,verbe:"Échange",dit:`${vendeur(troc.v)}, contre ${contre(troc)}`};
  if (achat) return {id:achat.id,etat:"achat",v:achat.v,verbe:"Achète",p:achat.p*(x.n||1),dit:`${vendeur(achat.v)}, ${roubles(achat.p*(x.n||1))}`};
  const f=l.find(fabricable); if (f) return {id:f,etat:"achat",verbe:"Fabrique",dit:"Dans ta planque"};
  // Le troc où il te manque le moins : on ne nomme que ce qui reste à trouver.
  const reste=t=>t.contre.filter(([id,n])=>libre(id)<n*x.n), t=m.sort((a,b)=>reste(a).length-reste(b).length)[0];
  return {id:t?.id || pile[0],etat:"manque",dit:t && reste(t).length<t.contre.length ? `${vendeur(t.v)}, il te reste à trouver ${contre({contre:reste(t)})}` : ""};
}

// La valeur est un critère de tri, pas une promesse de gain ou de présence.
let analyse, valeurs, secteurs;
export function secteursDe(c) {
  if (analyse!==S.an) { analyse=S.an; valeurs=new Map(); secteurs=new Map(); }
  if (secteurs.has(c)) return secteurs.get(c);
  function noter(id) {
    if (!valeurs.has(id)) {
      const o=objet(id);
      if (["cles","armes"].includes(o.f) || /keycard|access card/i.test(o.n)) return null;
      const b=besoins(id), x=b.tous.find(x=>!x.quand && (x.q || S.etat.planqueVue || S.etat.planque[x.s.id]));
      const cible=x && (x.fir || (stock(id)||0)<b.n) ? x : null;
      const valeur=Math.round(o.p/Math.max(1,o.l*o.h));
      valeurs.set(id,!cible && o.p>=150000 ? null : {id,cible,valeur,score:(cible ? 100 : 0)+Math.min(30,valeur/1000)});
    }
    return valeurs.get(id);
  }
  const liste=classerSecteurs(c,releve(c.id),S.etat.cles,noter,typeContenant);
  secteurs.set(c,liste);
  return liste;
}
export const reperer=c=>secteursDe(c).filter(l=>l.nom && l.score>0 && (l.caisses || l.objets.length));

const l=()=>S.page==="raid" && S.inverse ? [...S.plan.arrets].reverse() : S.plan.arrets;
export const gestesTable={
  "autre-point":v=>{
    const [id,a]=v.split("|"), p=S.etat.preparation ||= {}, x=p[S.carte] ||= {sac:{},sans:{},lieux:{}};
    x.lieux[id]=a; maj(); S.arret=Math.max(0,l().findIndex(stop=>stop.taches.some(t=>t.o.id===id))); rendre(); if (S.page==="raid") recadrer();
  },
  "fiche-arret":v=>{const [i,j=0]=v.split("|"),a=S.plan.arrets[i];aide(carte(),a,a.taches[j]);},
  "points-possibles":id=>{
    const o=S.plan.options.find(x=>x.t.o.id===id);
    ouvrir(`<header><h2>${e(o.t.q.nom)}</h2><button class="l-fermer" data-a="fermer" aria-label="Fermer">${ic("croix")}</button></header><p>${e(conseil(o.t))}</p>
      <div class="options-a">${o.candidats.map(a=>`<button data-a="autre-point" data-v="${id}|${a.id}" aria-pressed="${a===o.choix}"><b>${e(a.nom)}</b>${a===o.choix?"Sur ton trajet":"Choisir ce lieu selon ton départ"}</button>`).join("")}</div>`);
  },
};
