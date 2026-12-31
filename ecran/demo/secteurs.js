// Les relevés décrivent des emplacements possibles, pas des probabilités d'apparition.
// On compare une petite boucle à pied dans chaque secteur, indépendamment de sa superficie.
const RAYON = 35;
const poids = { safe: 4, "bank-safe": 4, "technical-supply-crate": 3, "medical-supply-crate": 3,
  "pc-block": 2, toolbox: 2, medcase: 2, medbag: 2, "weapon-box": 1.5, "duffle-bag": 1.5,
  drawer: .35, "cash-register": .35, "grenade-box": .5 };
const distance2 = (p,q) => (p.x-q.x)**2 + (p.z-q.z)**2;

// Sans contour de pièce, on écarte par prudence les abords de la serrure au même étage.
// Le bureau Tarcone s'étend jusqu'au coffre, à neuf mètres de la porte.
export function serrure(c,p) {
  let porte, min = Infinity;
  for (const s of c.serrures || []) {
    if (!s.cle || Math.abs(s.y-p.y)>2.35) continue;
    const d=distance2(p,s), rayon=c.id==="customs" && s.cle==="5780d0532459777a5108b9a2" ? 11 : 7;
    if (d<=rayon**2 && d<min) { min=d; porte=s; }
  }
  return porte;
}
export function classerSecteurs(c,points,cles,noter,nomType) {
  const groupes=(c.butin||[]).map((l,i)=>({l,i,libres:[],ecartes:[],cles:new Set()}));
  for (const p of points) {
    const g=groupes[p.lieu];
    if (!g) continue;
    const s=serrure(c,p);
    if (s && !cles[s.cle]) { g.ecartes.push(p); g.cles.add(s.cle); continue; }
    // Plusieurs positions parfois superposées pour une même fouille (ex. sacs et tiroirs).
    if (!g.libres.some(q=>q.t===p.t && Math.abs(p.y-q.y)<1.6 && distance2(p,q)<4)) g.libres.push(p);
  }
  return groupes.map(({l,i,libres,ecartes,cles})=>{
    // La valeur d'un seul spawn, même exceptionnel, ne vaut jamais une caisse.
    const poidsPoint=p=>p.t==="pose" ? Math.min(.7,(p.val||0)/40000)/Math.sqrt(Math.max(1,p.n/4)) : poids[p.t]??1;
    const poidsLocaux=libres.map(poidsPoint);
    let centre=l, densite=-1;
    for (const p of libres) {
      let total=0;
      for(let j=0;j<libres.length;j++) if(distance2(p,libres[j])<=RAYON**2) total+=poidsLocaux[j];
      if(total>densite) { centre=p; densite=total; }
    }
    const proches=libres.filter(p=>distance2(centre,p)<=RAYON**2);
    const types=new Map(), selections=new Map();
    let caisses=0;
    for (const p of proches) {
      if (p.t!=="pose") {
        types.set(p.t,(types.get(p.t)||0)+1); caisses++; continue;
      }
      for(const id of p.ids||[]) {
        const x=noter(id);
        if (!x || !x.score) continue;
        const r=selections.get(id)||{...x,points:0,choix:Infinity};
        r.points++; r.choix=Math.min(r.choix,p.n);
        selections.set(id,r);
      }
    }
    const objets=[...selections.values()].map(x=>({...x,score:x.score*Math.min(3,x.points)/Math.sqrt(x.choix)}))
      .sort((a,b)=>Number(!!b.cible)-Number(!!a.cible)||b.score-a.score);
    const meubles=[...types].sort(([a,n],[b,m])=>m*(poids[b]??1)-n*(poids[a]??1)).map(([t,n])=>[nomType(t,n),n]);
    const utiles=objets.filter(x=>x.cible).length;
    const score=Math.max(0,densite)+Math.min(5,types.size)+Math.min(6,utiles*2);
    return {...l,i,x:centre.x,y:centre.y,z:centre.z,meubles,caisses,score,objets,ecartes,manque:[...cles],
      pts:proches.map(p=>[p.x,p.y,p.z,poidsPoint(p)*10000])};
  }).sort((a,b)=>b.score-a.score||a.i-b.i);
}
