// La carte consultée est indépendante du raid préparé, y compris ses clés et son trajet.
import * as C from "../cerveau.js";
import { e, pl, img, li, ic } from "../outils.js";
import { S, $, carte, quete, tete, vendeur, obj, objet, ouvrir, versCarte, rendre, OUVRE } from "./demo.js";
import { reperes } from "./reperes.js";
import { vignette, pointDans } from "./carte.js";

import { conseil, geste, materiel } from "./briefing.js";
import * as Volet from "./volet.js"; import * as Liste from "./liste.js"; import { ailleurs, bande, dit, groupesDe, partout, plan, poserHaltes, prise, quetesDe } from "./liste.js";
import { interet, lots, serieDe, urgence } from "./quetes.js"; import { gagne } from "./pages.js"; import { FENCE, ficheFence } from "./fence.js";

const libre = c => !S.etat.cartes || S.etat.cartes.includes(c.id);
const cle = t => t.bloque?.length ? "Clé · " + t.bloque.map(g => g.map(k => objet(k).c).join(" ou ")).join(", ") : "";
function bilanTasks() {
  const r=S.etat.suiviTasks, actives=S.jeu.quetes.filter(q=>S.an.statut[q.id]==="ouverte" && !q.arena).sort((a,b)=>(r.progression[b.id]??-1)-(r.progression[a.id]??-1)||a.nom.localeCompare(b.nom));
  const ligne=q=>{
    const pct=r.progression[q.id];
    return `<button class="ligne-tasks" data-a="voir-quete" data-v="${q.id}">
      ${tete(q.vendeur)}<span><b>${e(q.nom)}</b><small>${e(vendeur(q.vendeur))}${q.objectifs[0]?.type==="releve"?" · Détail à lire en jeu":""}</small></span>
      <strong>${pct==null?"—":pct+" %"}</strong></button>`;
  };
  ouvrir(`<header><h2>Mes quêtes</h2><button class="doux" data-a="fermer">Fermer</button></header>
    <p class="lis">${pl(actives.length,"quête")}, relevées le ${new Date(r.date).toLocaleDateString("fr-FR")}</p>
    <div class="liste-tasks">${actives.map(ligne).join("")||"Aucune quête dans cette liste."}</div>`,"suivi-tasks");
}
// ---------- L'onglet : un vendeur, une carte, et ses quêtes de la plus utile à la moins urgente ----------
const GENS = ["Prapor", "Therapist", "Skier", "Peacekeeper", "Mechanic", "Ragman", "Jaeger", "Fence", "Ref"], ici = () => S.consulte || S.carte;
const chez = q => !S.chezQui || q.vendeur === S.chezQui, surCarte = c => quetesDe(c).filter(x => chez(x.q));
const cote = () => S.jeu.quetes.filter(q => S.an.statut[q.id] === "ouverte" && S.etat.plusTard[q.id] && chez(q)).length;
let vus = [];
const images = (l, n = 3) => [...new Map(l.map(o => [o.id, o])).values()].slice(0, n).map(o => `<u title="${e(objet(o.id).n)}, ${e(o.dit)}">${obj(o.id)}</u>`).join("");
function gens() {
  const ouvertes = S.jeu.quetes.filter(q => S.an.statut[q.id] === "ouverte" && !S.etat.plusTard[q.id]), l = GENS.map(n => Object.keys(S.jeu.vendeurs).find(id => vendeur(id) === n)).filter(Boolean);
  return `<nav class="gens" aria-label="Vendeur"><button data-a="chez-qui" data-v="" aria-pressed="${!S.chezQui}"><span>Tous</span><b>${ouvertes.length}</b></button>${l.map(id => { const n = ouvertes.filter(q => q.vendeur === id).length; return `<button data-a="chez-qui" data-v="${id}" aria-pressed="${S.chezQui === id}" class="${n || id === FENCE ? "" : "vide"}">${tete(id)}<span>${e(vendeur(id))}<small>${id === FENCE ? "Réputation" : vendeur(id) === "Ref" ? "Arena" : "Niveau " + C.niveauVendeur(S.jeu, S.etat, id)}</small></span>${n ? `<b>${n}</b>` : ""}</button>`; }).join("")}</nav>`;
}
// Une série : chaque quête à la suite, et ce qu'elle te donne en chemin.
const enBref = l => l.map((o, i) => objet(o.id).c + (l[i + 1]?.dit === o.dit ? "" : " " + o.dit)).join(", ");
const chaine = l => `<h3>Série de ${l.length} quêtes, et ce que chacune débloque</h3><ol class="chaine">${l.map(({ q, lots }, i) => `<li class="${i ? "" : "la"}"><i></i><button data-a="voir-quete" data-v="${q.id}"><b>${e(q.nom)}</b>${lots.length ? `<small>${e(enBref(lots.slice(0, 2)))}</small>` : ""}</button>${images(lots)}</li>`).join("")}</ol>`;
function rang(x, i, c) {
  const { q } = x, la = S.surligne === q.id, s = serieDe(q), gros = s ? s.flatMap(y => y.lots) : lots(q), u = urgence(q), on = c && prise(q.id) && S.carte === c.id;
  return `<li class="une-quete u${u} ${la ? "depliee" : ""}" data-q="${q.id}"><button data-a="surligner" data-v="${q.id}" aria-expanded="${la}"><i>${i + 1}</i>${tete(q.vendeur)}<span class="q-nom"><b>${e(q.nom)}</b><small>${x.cle ? `Clé ${e(objet(x.cle).c)} à trouver` : e([x.etapes.length ? dit(x) : "", c && !x.arrets.length && !x.manque?.length ? "partout sur la carte" : ""].filter(Boolean).join(", "))}</small></span><span class="q-gain">${s && !lots(q).length ? "" : e(interet(q))}${s ? `<small>Série de ${s.length} quêtes</small>` : ""}</span><span class="q-lots">${images(gros.sort((a, b) => b.v - a.v))}</span></button>
    ${la ? `<div>${s ? chaine(s) : ""}<h3>Ce qu'il faut faire</h3><ul class="ses-etapes">${x.etapes.map(t => { const a = x.arrets.findIndex(a => a.taches.includes(t)); return `<li><button ${a < 0 ? `data-a="voir-quete" data-v="${q.id}"` : `data-a="aide-vue" data-v="${q.id}|${t.o.id}"`}><b>${e(geste(t.o))}</b><small>${e([cle(t), a < 0 ? "" : x.arrets[a].nom].filter(Boolean).join(", "))}</small>${li(a < 0 ? "quetes" : "photo")}</button></li>`; }).join("")}</ul>${gagne(q)}<p>${c && !x.cle ? `<button class="${on ? "doux" : "grand"}" data-a="au-raid" data-v="${q.id}">${on ? "Dans ton raid, retirer" : "Ajouter à mon raid"}</button>` : ""}<button class="doux" data-a="voir-quete" data-v="${q.id}">Toute la quête</button></p></div>` : ""}</li>`;
}
export function panorama(p) {
  const P = partout().filter(chez), fence = S.chezQui === FENCE, monde = fence || ici() === "partout", c = monde ? null : carte(ici()) || carte(), v = S.chezQui, pal = v && v !== FENCE && C.palier(S.jeu, S.etat, v);
  const G = (monde ? ailleurs() : groupesDe(c)).map(([t, l, k = ""]) => [t, l.filter(x => chez(x.q)), k]).filter(g => g[1].length), L = G.flatMap(g => g[1]); vus = L;
  const cartes = S.rang.map(r => ({ c: r.carte, n: surCarte(r.carte).length || "" })).map(x => ({ ...x, vide: !x.n }));
  p.innerHTML = `<div class="ta-liste onglet-quetes">${gens()}${fence ? "" : bande([...cartes, { n: P.length || "", vide: !P.length }], "consulter", monde ? "partout" : c.id)}
    <div class="liste-et-carte ${monde ? "sans-plan" : ""}"><section aria-label="Tes quêtes" class="mes-quetes ${v ? "" : "sans-titre"} ${fence ? "chez-fence" : ""}">${fence ? "" : `<header>${v ? `<h1>${e(vendeur(v))}</h1><p>${vendeur(v) === "Ref" ? "Joue à Arena pour lui : après « Jack of All Trades », il t'envoie chaque jour jusqu'à 150 GP, 2 Lega Medals et 400 000 ₽" : pal ? pal.manque ? `Encore ${pal.manque.toFixed(2).replace(".", ",")} de réputation pour le niveau ${pal.n}` : `Niveau ${pal.n} à portée` : monde ? "Sur n'importe quelle carte" : `Sur ${e(c.nom)}`}</p>` : ""}<button class="q-maj" data-a="mettre-a-jour">${li("photo")}Mettre à jour</button>${cote() ? `<button class="q-maj" data-a="sous" data-v="tard">${pl(cote(), "mise de côté", "mises de côté")}</button>` : ""}${S.etat.suiviTasks ? `<button class="q-maj" data-a="bilan-tasks">Mon relevé</button>` : ""}</header>`}
    <div data-defile="q-${v}${ici()}">${fence ? ficheFence() : G.map(([t, l, k]) => `<h2 class="${k}">${t}</h2><ul>${l.map(x => rang(x, L.indexOf(x), c)).join("")}</ul>`).join("") || `<p class="lis">${libre(c || {}) || monde ? `Rien ici${v ? ` pour ${e(vendeur(v))}` : ""} en ce moment.` : e(OUVRE[c.id] || "Carte verrouillée")}</p>`}</div></section>${monde ? "" : plan(c)}</div></div>`;
  if (!monde) poser(c);
}
// Le numéro d'une quête dans la liste est celui de tous ses endroits sur le plan.
function poser(c) {
  const l = new Map(); vus.forEach((x, i) => { for (const a of x.arrets) { const k = a.nom || a.id, y = l.get(k) || { ...a, quetes: [], n: [], id: k }; if (!y.quetes.includes(x.q)) { y.quetes.push(x.q); y.n.push(i + 1); } l.set(k, y); } });
  poserHaltes(c, [...l.values()].sort((a, b) => b.n[0] - a.n[0]).map(a => { const la = a.quetes.some(q => q.id === S.surligne); return { ...a, signe: a.n.slice(0, 3).join(" · ") + (a.n.length > 3 ? ` + ${a.n.length - 3}` : ""), geste: "surligner-ici", v: a.quetes.map(q => q.id).join("|"), ton: `u${Math.max(...a.quetes.map(urgence))} ${la ? "la" : S.surligne ? "efface" : ""}` }; }), false);
}

// Les images du wiki restent sur leur page d’origine, dans le volet isolé : le volet défile jusqu'à la bonne.
export const nomImage = p => p.u.match(/\/([^/]+\.(?:png|jpe?g|webp))(?:\/revision\/|$)/i)?.[1] || "";
// Seulement les photos de cette carte ; sans certitude, on les garde toutes.
export function photosIci(q,c,o) {
  const l = C.photosParCarte(q).filter(x => nomImage(x.p)), ici = l.filter(x => !x.carte || x.carte === c.id);
  const p = (ici.length ? ici : l).map(x => x.p); return o ? C.photosPour(o, p) : p;
}
// Même fiche réduite en préparation et en raid. Les captures restent attachées au point.
let ouverte;
function planLocal(c,a) {
  return `<div class="plan-local" style="${vignette(c.id,a,48,19,110)}"><i style="${pointDans(c.id,a,48,19,110)}"></i></div>`;
}
function galerieLocale(c,a,vues) {
  return `<section class="reperes-photos"><button class="retour-repere doux" data-a="fermer">Revenir à la carte</button>${vues.map((x,i)=>`<figure ${i?"hidden":""}>
    <img referrerpolicy="no-referrer" src="${img(x.u)}" alt="${e(x.texte)}">
    <div hidden>${planLocal(c,a)}Photo indisponible · repère sur la carte</div>
    <figcaption>${e(x.texte)} <a href="${e(x.page)}" target="_blank" rel="noopener">${x.source} ↗</a></figcaption></figure>`).join("")}
    ${vues.length>1?`<div>${vues.map((_,i)=>`<button data-a="repere-photo" data-v="${i}" aria-pressed="${i===0}">Photo ${i+1}</button>`).join("")}</div>`:""}</section>`;
}
export function aide(c, a, t, vue) {
  ouverte={c,a}; S.photoDe=t.q.id;
  const {q,o} = t, id = materiel(o), k = cle(t), astuce = conseil(t);
  const galerie = photosIci(q,c,o), vues=reperes(o,a), wiki = !vues.length && q.wiki && Volet.present;
  // Un seul conseil : ce qui t'empêcherait de valider, sinon l'astuce, sinon le geste de fin.
  const mot = k ? "Il te faut la " + k.replace(/^Clé · /,"clé ") : astuce && astuce!==o.ou && !/^(Ouvre la fiche|Clé à)/.test(astuce) ? astuce :
    o.type === "mark" ? "Attends la fin du décompte avant de partir." : o.type === "plantItem" ? "Garde la touche appuyée jusqu’à la fin du dépôt." : "";
  const liste = vues.length ? "" : galerie.map((x,i) => `<li>${wiki ? `<button data-a="image-guide" data-v="${e(nomImage(x))}" aria-pressed="${vue ? nomImage(x) === vue : !i}">` : `<a target="_blank" rel="noopener" href="https://escapefromtarkov.fandom.com/wiki/File:${e(nomImage(x))}">`}<i>${i+1}</i>${e(x.l || x.brut || q.nom)}${wiki ? "</button>" : "</a>"}</li>`).join("");
  ouvrir(`<div class="${wiki ? "fiche-photo" : vues.length ? "fiche-reperes" : ""}"><section class="fiche-gauche aide-vue"><div class="fiche-corps">
    <header class="qui-quete">${tete(q.vendeur)}<div><small>${e(q.nom)}</small><h2>${o.opt ? "Facultatif · " : ""}${e(geste(o))}</h2></div></header>
    <p class="lieu-quete">${li("lieu")}<span><b>${e(a.nom || c.nom)}${a.etage ? ", "+e(a.etage) : ""}</b>${o.ou && o.ou!==a.nom ? e(o.ou) : e(c.nom)}</span>${id ? `<span class="a-poser">${obj(id)}${o.n>1?"×"+o.n:""}</span>` : ""}</p>
    ${a.taches.length>1?`<div class="choix-etape">${a.taches.map((x,i)=>`<button data-a="etape-photo" data-v="${i}" aria-pressed="${x===t}">${e(x.o.fais||x.q.nom)}</button>`).join("")}</div>`:""}
    ${wiki||vues.length?"":planLocal(c,a)}
    ${mot ? `<p class="mot-quete">${ic("condition")}<span>${e(mot)}</span></p>` : ""}
    ${liste ? `<ol class="liste-photos">${liste}</ol>` : ""}
    </div>
    <div class="gestes"><button class="grand" data-a="fermer">Revenir à la carte</button><button class="doux" data-a="voir-quete" data-v="${q.id}">Toute la quête</button></div></section>
    ${vues.length?galerieLocale(c,a,vues):""}${wiki ? `<section class="cote-wiki"><div class="page-wiki" style="${vignette(c.id,a,118,86,190)}"><p></p></div></section>` : ""}</div>`, wiki ? "large aide-illustree" : vues.length?"large aide-reperes":"");
  for(const image of document.querySelectorAll("#dessus .reperes-photos img")) {
    image.onerror=()=>{ image.hidden=true; image.nextElementSibling.hidden=false; };
  }
  if (wiki) { const noms = galerie.map(nomImage), n = noms.includes(vue) ? vue : noms[0]; Volet.integrer($("#dessus .cote-wiki"), q.wiki+"#Guide", n, n && [n, ...noms.filter(x => x !== n)]); }
}
export const actions = {
  "bilan-tasks": bilanTasks,
  "etape-photo": i=>aide(ouverte.c,ouverte.a,ouverte.a.taches[i]),
  "repere-photo": v=>{
    document.querySelectorAll(".reperes-photos figure").forEach((el,i)=>el.hidden=i!==+v);
    document.querySelectorAll(".reperes-photos button").forEach((el,i)=>el.setAttribute("aria-pressed",i===+v));
  },
  consulter: id => { S.consulte = id; S.surligne = null; rendre(); },
  "chez-qui": id => { S.chezQui = id; S.surligne = null; if (id && id !== FENCE && ici() !== "partout" && !surCarte(carte(ici())).length) S.consulte = S.rang.map(r => r.carte).sort((a, b) => surCarte(b).length - surCarte(a).length).find(c => surCarte(c).length)?.id || "partout"; rendre(); },
  surligner: id => { S.surligne = S.surligne === id ? null : id; rendre(); },
  "surligner-ici": v => { const l = v.split("|"); S.surligne = l[(l.indexOf(S.surligne) + 1) % l.length]; rendre(); $(".une-quete.depliee")?.scrollIntoView({ block: "nearest" }); },
  "au-raid": id => { if (S.carte !== ici()) versCarte(ici()); Liste.cocher(id); rendre(); },
  "image-guide": (nom,b) => {
    for (const x of b.closest("ol").querySelectorAll("button")) x.setAttribute("aria-pressed",x===b);
    Volet.integrer($("#dessus .cote-wiki"),quete(S.photoDe)?.wiki+"#Guide",nom,[nom]);
  },
  "aide-vue": v => { const [q, o] = v.split("|"), x = vus.find(x => x.q.id === q), a = x.arrets.find(a => a.taches.some(t => t.q.id === q && t.o.id === o)); aide(carte(ici()), a, a.taches.find(t => t.q.id === q && t.o.id === o)); },
};
