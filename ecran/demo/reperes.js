// Captures publiques, rattachées à un objectif précis. Les autres étapes gardent
// leurs photos personnelles et la page du wiki, sans attribuer une image au hasard.
const aqua=(slug,photos)=>photos.map(([id,texte])=>({
  u:"https://tarkov.aquapado.com/guide/img/qshot/"+slug+"-"+id+".jpg", texte,
  source:"Aquapado", page:"https://tarkov.aquapado.com/guide/en/quest/"+slug+"/"
}));
const labo=aqua("chemical-experiments",[
  ["v2-3dd3b203","À l’étage, pose le tuyau sur une table sous une hotte."],
  ["v1-56c2dc7f","Salle d’expériences à l’étage de Crackhouse."]
]);
const avokado=aqua("hot-delivery",[
  ["n2-e0cd902d","Dépose l’équipement dans le tas de cartons et de sacs sous l’inscription AVOKADO."],
  ["1-555ab19b","Entrée de la boutique AVOKADO."]
]);
const images={
  "6a5c10e883a51e292d11b976":labo,
  "5b478c4c86f7744d1a393fac":avokado,
  "5b478c7386f7744d1a393fb1":avokado,
  "5b47938086f7747ccc057c22":aqua("informed-means-armed",[
    ["s1-c2d662fc","Dans Brutal, place la caméra sur une caisse face à KIBA."],
    ["n2-c4bfb96f","Vue de KIBA depuis la porte de Brutal."]
  ]),
  "5ae4511d86f7740ffc31ccb5":aqua("big-sale",[["1-b76f2eb2","Après Sports, repère l’enseigne TOP BRAND."]]),
  "5ae450ee86f7740f9307859d":aqua("big-sale",[["3-c755ba7b","Boutique tRend près de l’escalator."],["2-dafcf8d9","Intérieur de tRend."]])
};
const tigres=[
  [17.9,"Tretij-tigr-na-perekryostke-vozle-magazina","Près du pont, au carrefour devant le magasin."],
  [505,"Vtoroj-tigr-v-desyatke-metrov-ot-pervogo","Sur la route entre le checkpoint et New Gas."],
  [565.8,"Pervyj-tigr-vozle-blokposta","Au checkpoint, côté chaudières."]
];
const photoTigr=id=>"https://cdn.tarkov.help/production/img/articles/"+id+".jpg";
export const photosAutorisees=new Set([...Object.values(images).flat().map(x=>x.u),...tigres.map(x=>photoTigr(x[1]))]);
export function reperes(o,a) {
  if (o.id!=="66698a9eddc21e9441645819") return images[o.id]||[];
  const x=tigres.find(([x])=>Math.abs(a.x-x)<20);
  return x ? [{u:photoTigr(x[1]),texte:x[2],
    source:"Tarkov.help",page:"https://tarkov.help/en/quest/tigr-safari"}] : [];
}
