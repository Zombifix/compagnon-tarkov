// Le classement général reste disponible. Un palier atteignable prime si le joueur vise les vendeurs.
import * as C from "../cerveau.js";

// Les cases cochées décrivent le sac de ce départ, jamais le contenu du coffre.
export const preparation = (etat, id) => etat.preparation?.[id] || {};
const avec = (a, taches) => ({ ...a, taches, quetes: [...new Set(taches.map(t => t.q))],
  cles: taches.flatMap(t => t.cles || []) });
const extraire = (arrets, garde) => arrets.map(a => avec(a, a.taches.filter(garde))).filter(a => a.taches.length);
const besoin = t => t.o.balise || (["plantItem","useItem"].includes(t.o.type) && t.o.objets[0]);
const stock = (etat,id) => etat.coffre?.ex || !etat.coffre?.t ? 0 : etat.coffre.l[id] || 0;

// Départager deux chemins vers le même seuil en comparant leur préparation et les détours.
function coutGroupe(g, etapes, etat, sac, carte) {
  const l = extraire(etapes, t => g.includes(t.q));
  const materiel = C.emporter(null,etat,carte,{arrets:l});
  const verifier = materiel.filter(x => !(sac[x.id]>=x.n || stock(etat,x.id)>=x.n || etat.cles[x.id]));
  const distance = l.slice(1).reduce((d,a,i)=>d+C.dist(l[i],a),0);
  return verifier.length*2 + l.length + distance/Math.max(1,C.taille(carte)) + g.length*.25;
}
function combinaison(groupe, seuil, etapes, etat, sac, carte) {
  let meilleur;
  function tester(g, gain, i) {
    if (gain+1e-6 >= seuil) {
      const cout = coutGroupe(g,etapes,etat,sac,carte);
      if (!meilleur || cout<meilleur.cout) meilleur={quetes:g,cout};
      return;
    }
    for (let j=i;j<groupe.length;j++) tester([...g,groupe[j]],gain+groupe[j].rep,j+1);
  }
  // Une tournée comporte six arrêts. Borner aussi le cas où plusieurs missions partagent le même point.
  tester([],0,Math.max(0,groupe.length-10));
  return meilleur;
}

export function plan(jeu, etat, an, tour, choisies = false) {
  const {sac={},sans={}}=preparation(etat,tour.carte.id);
  const retires = new Set(tour.arrets.flatMap(a=>a.taches.filter(t=>sans[besoin(t)] || t.cles?.some(g=>g.some(id=>sans[id]))).map(t=>t.q)));
  const etapes = extraire(tour.arrets,t=>!retires.has(t.q));
  const finies = C.apresRaid(jeu, etat, { ...tour, arrets:etapes }).finies.filter(q =>
    !retires.has(q) && !C.obstacles(q, etat) && C.effort(q, etat).rang < 2);
  const paliers = [];
  for (const id of new Set(finies.map(q => q.vendeur))) {
    const seuil = C.palier(jeu, etat, id);
    if (!seuil || etat.niveau < seuil.niveau || !seuil.manque || etat.rep?.[id] == null) continue;
    const groupe = finies.filter(q => q.vendeur === id && q.rep > 0).sort((a,b)=>a.rep-b.rep);
    const choix = combinaison(groupe,seuil.manque,etapes,etat,sac,tour.carte);
    if (choix) paliers.push({ id, ...seuil, ...choix });
  }
  const marchand = etat.butRaid?.startsWith("marchand-") ? etat.butRaid.slice(9) : null;
  const palier = paliers.filter(x => !marchand || x.id === marchand).sort((a, b) => a.cout - b.cout)[0];
  const epingles = tour.quetes.filter(q => etat.epingles[q.id] && !retires.has(q));
  const cible = tour.quetes.find(q => q.id === etat.focus && !retires.has(q));
  const vendeur = !cible && !epingles.length && (!etat.butRaid || etat.butRaid === "vendeur" || marchand) && palier;
  const utiles = tour.quetes.filter(q => etapes.some(a => a.taches.some(t => t.q === q && !t.o.opt)))
    .sort((a, b) => C.effort(a, etat).rang - C.effort(b, etat).rang || Number(finies.includes(b)) - Number(finies.includes(a)) || an.valeur(b) - an.valeur(a));
  const chez = marchand && utiles.filter(q => q.vendeur === marchand || jeu.vendeurs[marchand]?.nom === "Jaeger" && q.nom === "Introduction");
  const simples = utiles.filter(q => C.effort(q,etat).rang < 2);
  const prioritaires = cible ? [cible] : choisies ? tour.quetes.filter(q => !retires.has(q)) : epingles.length ? epingles : vendeur ? vendeur.quetes : marchand ? chez.slice(0,3) : etat.butRaid === "grouper" ? utiles.slice(0,5) : (simples.length ? simples : utiles).slice(0,2);
  // Un même lieu peut mélanger une étape obligatoire et un repérage facultatif.
  const arrets = extraire(etapes,t => prioritaires.includes(t.q) && (!t.o.opt || cible));
  const quetes = [...new Set(arrets.flatMap(a => a.quetes))];
  return { arrets, quetes, vendeur, retires, epingle: !!epingles.length, cible, finies, palier, marchand, chez };
}

// Distinguer « choisis l'un de ces lieux » de « cherche à plusieurs endroits ».
export function itineraire(jeu,etat,an,tour,p,sortie) {
  const c=tour.carte, { lieux={} }=preparation(etat,c.id);
  let arrets=p.arrets;
  const options=[];
  const libres=arrets.flatMap(a=>a.taches).filter(t=>t.o.n===1 && !t.lieux[0]?.choix && t.o.lieux.filter(l=>l.carte===c.id).length>1);
  if (libres.length) {
    const panorama=C.arretsDe(jeu,etat,c,an,null,true).arrets;
    for (const t of libres) {
      const candidats=extraire(panorama,u=>u.o===t.o && !u.bloque.length);
      if (candidats.length < 2) continue;
      const autres=extraire(arrets,u=>u.o!==t.o);
      const cout=a=>autres.length ? Math.min(...autres.map(b=>C.cout(c,etat,a,b))) : C.dist(a,t);
      const choix=candidats.find(a=>a.id===lieux[t.o.id]) || [...candidats].sort((a,b)=>cout(a)-cout(b))[0];
      options.push({t,candidats,choix});
      const voisin=autres.find(a=>a.id===choix.id || C.dist(a,choix)<5);
      if (voisin) autres[autres.indexOf(voisin)]=avec(voisin,[...voisin.taches,...choix.taches]);
      else autres.push(choix);
      arrets=autres;
    }
  }
  if (options.length) arrets=C.ordonner(c,etat,arrets,{sortie}).arrets;
  const materiel=C.emporter(jeu,etat,c,{arrets});
  const projection=C.apresRaid(jeu,etat,{arrets,quetes:p.quetes.filter(q=>p.finies.includes(q))});
  const autres=extraire([...tour.arrets,...tour.plusTard], t=>!t.o.opt && !p.quetes.includes(t.q) && !p.retires.has(t.q) && C.effort(t.q,etat).rang<2);
  const detours=autres.map(a=>({a,d:Math.min(...arrets.map(b=>C.dist(a,b)))}))
    .filter(x=>x.d<C.taille(c)*.16).sort((a,b)=>a.d-b.d);
  return {...p, arrets, options, materiel, projection, detours};
}

export function recommandations(jeu, etat, an, rang, points) {
  return rang.map(r => {
    const tour = C.tournee(jeu, etat, r.carte, { an, points });
    const p = plan(jeu, etat, an, tour);
    const focus = tour.quetes.some(q => q.id === etat.focus) || tour.enRoute.some(t => t.q.id === etat.focus);
    const recentes = etat.raids.slice(-3).filter(x => x.carte === r.carte.id && x.issue === "mort").length;
    const materiel=C.emporter(jeu,etat,r.carte,p);
    const {sac={}}=preparation(etat,r.carte.id);
    const incertains=materiel.filter(x=>!(sac[x.id]>=x.n || stock(etat,x.id)>=x.n || etat.cles[x.id])).length;
    const score = (focus ? 10000 : p.epingle ? 1000 : 0) +
      (etat.butRaid === "grouper" ? r.quetes * 10 : p.vendeur ? 100 - p.vendeur.cout : p.chez?.length ? 40 + p.chez.length : 0) +
      r.score + p.quetes.filter(q=>p.finies.includes(q)).length*2 - incertains - (recentes >= 2 ? 3 : 0);
    return { ...r, conseil: p, priorite: score, recentes, incertains };
  }).sort((a, b) => b.priorite - a.priorite);
}

// La meilleure pièce à toi pour un emplacement : au moins aussi bonne que le conseil, libre, et portable avec le reste.
export const duCoffre = (stock, porter, type, mini, libre, prix, non = () => false) => Object.keys(stock)
  .filter(id => porter[id]?.[0] === type && porter[id][1] >= mini && !non(id) && libre(id) > 0)
  .sort((a, b) => porter[b][1] - porter[a][1] || prix(b) - prix(a))[0];

// Ce qui vaut le détour sur une carte. « chance » additionne la vraie part de chaque endroit : un point à treize objets possibles compte pour un treizième.
export function duRaid(l, lignes, sous) {
  const rare = x => x.carteAcces || x.prix >= 1.5e5, frequent = x => x.chance >= 2 && (x.prix >= 15e3 && x.n >= 8 || x.prix >= 2e4 && x.n >= 5);
  const manque = l.filter(x => x.manque && !rare(x)).sort((a, b) => b.vite - a.vite || b.chance - a.chance), vaut = l.filter(x => !x.manque && !rare(x) && frequent(x)).sort((a, b) => b.chance * b.prix - a.chance * a.prix);
  const s = vaut.slice(0, Math.max(sous, lignes - manque.length)), objectifs = manque.slice(0, lignes - s.length);
  return { objectifs, sous: s, toujours: l.filter(x => rare(x) || x.prix >= 3e4 && !s.includes(x) && !objectifs.includes(x)).sort((a, b) => b.prix - a.prix) };
}
// L'équipement en trop : trois de chaque sorte (« max » quand il en faut plus), les meilleurs. Les armes ne partent qu'au-delà de trois tenues complètes. On libère d'abord ce qui se rachète et prend de la place.
export function enTrop(l, tenues = 3) {
  const par = Map.groupBy(l, x => x.sorte), complet = ["arme", "gilet", "casque"].every(s => par.get(s)?.length >= tenues);
  return [...par].flatMap(([s, g]) => s === "arme" && !complet ? [] : g.sort((a, b) => b.note - a.note).slice(g[0].max || tenues)).sort((a, b) => b.rachat - a.rachat || b.cases - a.cases);
}
