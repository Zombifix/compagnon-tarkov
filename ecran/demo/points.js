// Le butin exact : chaque point où une caisse ou un objet peut apparaître, avec son étage. On dit « peut être ici », jamais « est ici ».
import { e, pl, ic } from "../outils.js"; import * as C from "../cerveau.js"; import { S, nb, obj, objet, carte, besoins, rendre } from "./demo.js"; import { vignette } from "./carte.js"; import { caissesDe, enCaisse, pct, trouvables } from "./trouver.js"; import * as Raid from "./raid.js";
const OBJET = "pose", CHER = 15e3;
const combien = n => n >= 12 ? "Les 12 meilleurs endroits" : pl(n, "endroit précis", "endroits précis"); // au-delà de douze, seuls les plus sûrs sont gardés
// type du jeu → nom, au pluriel, et ce qu'on y trouve d'habitude (les données ne disent pas le contenu exact d'une caisse)
const TYPES = {
  safe: ["Coffre-fort", "Coffres-forts", "argent, bijoux, clés, documents"], "bank-safe": ["Coffre de banque", "Coffres de banque", "argent, bijoux, objets de valeur"], "cash-register": ["Caisse enregistreuse", "Caisses enregistreuses", "de l'argent"], "bank-cash-register": ["Caisse de banque", "Caisses de banque", "de l'argent"],
  "pc-block": ["Ordinateur", "Ordinateurs", "pièces d'ordinateur, parfois une carte graphique"], jacket: ["Veste", "Vestes", "clés, argent, petits papiers"],
  "weapon-box": ["Caisse d'armes", "Caisses d'armes", "armes et pièces d'arme"], "wooden-ammo-box": ["Caisse de munitions", "Caisses de munitions", "des munitions"], "grenade-box": ["Caisse de grenades", "Caisses de grenades", "des grenades"],
  medbag: ["Sac de soins", "Sacs de soins", "soins et piqûres"], medcase: ["Mallette de soins", "Mallettes de soins", "soins et piqûres"], "medical-supply-crate": ["Caisse de soins", "Caisses de soins", "soins et matériel médical"],
  "duffle-bag": ["Sac de sport", "Sacs de sport", "un peu de tout"], toolbox: ["Boîte à outils", "Boîtes à outils", "outils, vis, ampoules"], drawer: ["Tiroir", "Tiroirs", "petits objets, parfois une clé"], "wooden-crate": ["Caisse en bois", "Caisses en bois", "bricolage et nourriture"], "technical-supply-crate": ["Caisse technique", "Caisses techniques", "électronique et outils"], "ration-supply-crate": ["Caisse de rations", "Caisses de rations", "nourriture et boissons"],
  "ground-cache": ["Cachette", "Cachettes", "un peu de tout"], "buried-barrel-cache": ["Baril enterré", "Barils enterrés", "un peu de tout"], "plastic-suitcase": ["Valise", "Valises", "un peu de tout"], "dead-scav": ["Corps de Scav", "Corps de Scavs", "ce qu'un Scav porte"], "scav-body": ["Corps de Scav", "Corps de Scavs", "ce qu'un Scav porte"], "pmc-body": ["Corps de PMC", "Corps de PMC", "équipement et plaques"], "civilian-body": ["Corps de civil", "Corps de civils", "argent, clés, petits papiers"], "lab-technician-body": ["Corps de technicien", "Corps de techniciens", "soins, documents, cartes d'accès"],
};
// Les images des caisses : la vraie photo du wiki du jeu (escapefromtarkov.fandom.com) et, tant que le wiki la refuse, le dessin de la carte de tarkov.dev.
const PHOTOS = {
  toolbox: "4/46/Toolbox.png?cb=20240817011039", "duffle-bag": "d/d7/DuffleBag.png?cb=20240817032429", "wooden-ammo-box": "6/66/AmmoBox_Container.png?cb=20240817022533", "grenade-box": "5/5d/GrenadeCrate.png?cb=20240817020619", "weapon-box": "7/7c/Weapon_Box_5x2.png?cb=20240817023046", "wooden-crate": "1/11/WoodenCrate.png?cb=20240817021027", "plastic-suitcase": "8/81/Plastic_suitcase.png?cb=20240817030510",
  "dead-scav": "c/c6/DeadScav.png?cb=20240817015452", "ground-cache": "1/10/Groundcache.png?cb=20240618210602", "buried-barrel-cache": "6/69/Buried_Barrel_Cache.png?cb=20240618210855", "pc-block": "e/e8/Pc_Block.png?cb=20240817031058", jacket: "4/40/Jackets.png?cb=20240817033010", drawer: "f/f2/Drawers.png?cb=20240817030734", "cash-register": "0/0f/Register.png?cb=20240817004425", medbag: "3/3b/Med_Bag.png?cb=20240817020823", medcase: "d/de/Med_Case.png?cb=20240817023859",
  "technical-supply-crate": "4/4b/TechSupplyCrate.png?cb=20240817011446", safe: "8/87/Safe_Container.png?cb=20240817032253", "ration-supply-crate": "1/1a/RationSupplyCrate.png?cb=20240817011444", "medical-supply-crate": "3/34/MedicalSupplyCrate.png?cb=20240817011403", "civilian-body": "c/c0/Dead_Civilian_Loot_Container.png?cb=20240107164555", "pmc-body": "e/ed/DeadPMC-Container.png?cb=20240107162717", "scav-body": "9/9e/Scav_Body_Loot_Container.png?cb=20240107164558", "lab-technician-body": "0/01/Lab_technician_body_Loot_Container.png?cb=20240107164600", "bank-safe": "c/c1/Bank_safe.png?cb=20230815184842", "bank-cash-register": "a/a7/Bank_cash_register.png?cb=20230815184415",
};
const DESSINS = { "technical-supply-crate": "crate", "ration-supply-crate": "crate", "medical-supply-crate": "crate", "bank-safe": "safe", "bank-cash-register": "cash-register", "civilian-body": "dead-scav", "pmc-body": "dead-scav", "scav-body": "dead-scav", "lab-technician-body": "dead-scav" }; // tarkov.dev n'a pas de dessin à part pour celles-ci
export const photos = t => PHOTOS[t] ? [`https://tarkov.dev/maps/interactive/container_${DESSINS[t] || t}.png`, `https://static.wikia.nocookie.net/escapefromtarkov_gamepedia/images/${PHOTOS[t].replace("?", "/revision/latest?")}`] : [];
const FAMILLES = [["coffres", "Coffres", "coffre", ["safe", "bank-safe", "cash-register", "bank-cash-register"]], ["ordinateurs", "Ordinateurs", "ordinateur", ["pc-block"]], ["vestes", "Vestes", "veste", ["jacket"]], ["armes", "Caisses d'armes", "armes", ["weapon-box", "wooden-ammo-box", "grenade-box"]], ["soins", "Soins", "soins", ["medbag", "medcase", "medical-supply-crate"]], ["objets", "Objets posés", "objet", [OBJET]], ["reste", "Le reste", "caisse", []]];
const FAMILLE = Object.fromEntries(FAMILLES.flatMap(f => f[3].map(t => [t, f[0]]))), PICTO = Object.fromEntries(FAMILLES.map(f => [f[0], f[2]]));
import { serrure } from "./secteurs.js";
const lus = {};
export const releve = id => lus[id] || [];
export const typeContenant = (t,n) => TYPES[t]?.[n>1?1:0] || (n>1?"Caisses":"Caisse"), enPhrase = (t, n) => typeContenant(t, n).replace(/^./, c => c.toLowerCase());
export const charger = async id => { if (lus[id]) return; lus[id] = []; try { const r = await fetch(`points/${id}.json`); if (!r.ok) throw new Error(r.status); lus[id] = (await r.json()).map(lirePoint); } catch (err) { console.warn("Points de butin :", err.message); } if (S.page === "raid" && S.lentille === "butin" && S.carte === id) { rendre(); Raid.recadrer(); } };
export const picto = t => PICTO[FAMILLE[t] || "reste"];
const cle = (x, y, z) => [x, y, z].join("_"), lirePoint = ([x, y, z, t, lieu, et, n, val, ids]) => ({ x, y, z, t, lieu, et, n, val, ids, id: cle(x, y, z), f: FAMILLE[t] || "reste" });
const L = () => S.lieu, tous = () => lus[S.carte] || [];
export const precis = () => L().dedans || L().type || L().cherche; // on montre des points, plus des lieux
const vaut = p => p.t !== OBJET || p.val >= CHER || p.n <= 3 && p.ids.some(id => objet(id).f === "cles" || objet(id).p >= CHER || besoins(id).n);
const cherches = () => { const id = L().cherche, l = S.points[id]?.find(([c]) => c === S.carte)?.[1] || []; return l.map(([x, y, z, n, et]) => ({ x, y, z, n, et, t: OBJET, f: "objets", val: 0, id: cle(x, y, z), ...tous().find(p => p.x === x && p.y === y && p.z === z), ids: [id] })).concat(caissesDe(S.carte, id)); };
const verrou = p => { const s=serrure(carte(),p); return s && !S.etat.cles[s.cle] ? s.cle : null; };
function duLieu() {
  const c=L().dedans && Raid.coin();
  return c ? tous().filter(p=>p.lieu===c.i && (L().avecPortes || !verrou(p))) : tous();
}
const filtre = l => l.filter(p => L().type ? p.f === L().type && (p.t !== OBJET || vaut(p)) : (L().dedans || p.f !== "reste") && vaut(p));
const visibles = () => L().cherche ? cherches() : filtre(duLieu()).filter(p => L().etage == null || p.et === L().etage);
export const point = () => L().point ? visibles().find(p => p.id === L().point) : null;
const nomType = p => p.t === OBJET ? "Objet posé" : TYPES[p.t]?.[0] || "Caisse", meilleur = p => [...p.ids].sort((a, b) => !!besoins(b).n - !!besoins(a).n || objet(b).p - objet(a).p)[0];
const aEtages = () => tous().some(p => p.et), sol = et => et || (aEtages() ? "Au sol" : ""), nomLieu = p => S.D.loot[S.carte][p.lieu]?.nom || C.nomLieu(carte(), p) || carte().nom;
const compter = l => l.reduce((m, p) => ({ ...m, [p.f]: (m[p.f] || 0) + 1 }), {});

export const poses = () => visibles().map(p => { const la = p.id === L().point; return { p, prio: la ? 99 : p.t === OBJET ? 20 + Math.min(20, p.val / 1e4) : p.f === "coffres" ? 50 : 30, fixe: la, a: "point-butin", v: p.id, nom: `${nomType(p)}${sol(p.et) ? ", " + sol(p.et) : ""}`, c: "pt" + (la ? " la" : ""), h: p.ids && (p.n <= 6 || L().cherche) ? obj(meilleur(p)) : ic(PICTO[p.f]) }; });
export const cadre = () => { const p = L().dedans || L().cherche ? visibles() : []; return p.length ? p : tous(); };
export function outils() { // les filtres, posés en haut de la carte
  if (L().cherche) return `<button data-a="ensemble">${ic("precedent")}Toute la carte</button><button data-a="ensemble" aria-pressed="true">${obj(L().cherche)}${e(objet(L().cherche).c)}${ic("croix")}</button>`;
  const n = compter(duLieu().filter(p => p.t !== OBJET || vaut(p)));
  return `${precis() ? `<button data-a="ensemble">${ic("precedent")}Toute la carte</button>` : ""}<div class="sortes" role="group" aria-label="Quoi chercher">${FAMILLES.filter(f => n[f[0]] || f[0] === L().type).map(([id, nom, i]) => `<button data-a="sorte" data-v="${id}" aria-pressed="${L().type === id}" title="${nom}">${ic(i)}<span>${nom}</span><b>${n[id] || 0}</b></button>`).join("")}</div>`;
}
export function phrase() {
  const n = visibles().length, p = point(), c = Raid.coin(), f = FAMILLES.find(f => f[0] === L().type), retour = Raid.puis(Raid.lien("ensemble", "", "Toute la carte")), dit = t => `<p>${t}.</p>${retour}`;
  if (L().cherche) { const la = lieuxCherches(visibles())[0]; return { titre: `Cherche ${objet(L().cherche).c}`, dit: `<div class="l-gain">${obj(L().cherche)}<p>${la ? `${e(la.nom)}<br>${e(la.dit)}` : "Aucun endroit connu ici"}</p></div>${retour}` }; }
  return { titre: p ? nomLieu(p) : L().dedans && c ? `Fouille ${c.nom}` : f ? f[1] : "Fouille ici", dit: dit(p ? [nomType(p), sol(p.et)].filter(Boolean).map(e).join(", ") : pl(n, "endroit à fouiller", "endroits à fouiller")) };
}
const ligneLieu = (i, n) => `<li><button data-a="entrer" data-v="${i}" ><i style="${vignette(S.carte, S.D.loot[S.carte][i], 48.8, 7, 200)}"></i><b>${e(S.D.loot[S.carte][i].nom || C.nomLieu(carte(), S.D.loot[S.carte][i]) || "Coin à fouiller")}</b><span>${n}</span></button></li>`;
function fichePoint(p) {
  const T = TYPES[p.t], ids = L().cherche ? tous().find(q => q.id === p.id)?.ids || p.ids : p.ids || [], memes = p.t === OBJET ? 0 : duLieu().filter(q => q.t === p.t && q.lieu === p.lieu).length;
  return `<div class="point-la">${verrou(p)?`<p class="lis">Accès à vérifier · ${e(objet(verrou(p)).c)} à proximité</p>`:""}<p class="quoi">${ic(PICTO[p.f])}<b>${e(nomType(p))}</b>${sol(p.et) ? `<em>${ic("etage")}${e(sol(p.et))}</em>` : ""}</p>${T ? `<p class="lis">D'habitude : ${e(T[2])}.${memes > 1 ? ` ${memes} dans ce lieu.` : ""}</p>` : `<p class="lis">${p.n === 1 ? "Il peut être ici, ou rien." : `Un objet sur ${p.n} possibles, ou rien.`}</p><ul class="sac">${ids.slice(0, 6).map(id => `<li><button data-a="voir-objet" data-v="${id}" class="${besoins(id).n || id === L().cherche ? "garde" : ""}" title="${e(objet(id).n)}">${obj(id)}<b>${objet(id).p ? nb(objet(id).p) : "–"}</b><span>${e(objet(id).c)}</span></button></li>`).join("")}</ul>`}</div>`;
}
// Les lieux de « Trouver un objet », dans le même ordre et avec les mêmes chances. Ce qui est derrière une porte dont tu n'as pas la clé vient après, avec la clé qu'il faut.
function lieuxCherches(vus) {
  const id = L().cherche, cles = new Map(vus.map(p => [p, verrou(p)])), ouverts = vus.filter(p => !cles.get(p)), pris = new Set(), memePoint = (a, b) => a.x === b.x && a.y === b.y && a.z === b.z;
  const l = trouvables(S.carte, id).l.map(r => ({ nom: r.nom, s: r.s, pts: ouverts.filter(p => !pris.has(p) && [...r.pts, ...r.vus].some(q => memePoint(p, q)) && pris.add(p)) })).filter(x => x.pts.length);
  const dit = x => { const [p] = x.pts, n = x.pts.length, t = new Set(x.pts.map(p => p.t)); return enCaisse(id) && x.s && !(t.size === 1 && p.t === OBJET) ? `${pct(x.s)}, ${n} ${t.size > 1 ? enPhrase("", n) : p.t === OBJET ? n > 1 ? "endroits" : "endroit" : enPhrase(p.t, n)}` : n > 1 ? `${n} endroits` : [sol(p.et), p.n > 1 ? `1 sur ${p.n}` : ""].filter(Boolean).join(", "); };
  return [...l.map(x => ({ ...x, dit: dit(x) })), ...[...Map.groupBy(vus.filter(p => cles.get(p)), nomLieu)].map(([nom, pts]) => { const k = [...new Set(pts.map(p => cles.get(p)))]; return { nom, pts, cle: k[0], dit: k.length > 1 ? `${k.length} clés` : `Clé ${objet(k[0]).c}` }; })];
}
export function fiche() {
  const p = point(), vus = visibles(); if (!tous().length && !L().cherche) return `<div class="corps haut"><p class="rien">Je charge les points de la carte.</p></div>`;
  const la = L().cherche ? lieuxCherches(vus) : [];
  if (L().cherche) return Raid.tete1({ ...(p || la[0]?.pts[0] || carte().lieux[0]), nom: p ? nomLieu(p) : objet(L().cherche).c }, "Il peut être ici") + `<div class="corps">${p ? fichePoint(p) : ""}<h3>${vus.some(x => x.t !== OBJET) ? "Où fouiller" : pl(vus.length, "endroit possible", "endroits possibles")}</h3><ul class="ici lieux-points">${la.map(x => `<li><button data-a="point-butin" data-v="${x.pts[0].id}" ${x.pts.some(q => q.id === p?.id) ? 'aria-current="true"' : ""}>${ic(x.cle ? "cle" : "objet")}${e(x.nom)}<b>${e(x.dit)}</b></button></li>`).join("")}</ul></div>`;
  if (!L().dedans) { // une sorte de caisse sur toute la carte : les lieux où il y en a le plus
    const f = FAMILLES.find(f => f[0] === L().type), par = Object.entries(vus.reduce((m, x) => ({ ...m, [x.lieu]: (m[x.lieu] || 0) + 1 }), {})).filter(([i]) => i >= 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
    return (p ? Raid.tete1({ ...p, nom: nomLieu(p) }, "Ça peut être ici") : "") + `<div class="corps ${p ? "" : "haut"}">${p ? fichePoint(p) : `<h2>${f[1]}, ${vus.length} endroits</h2>`}<h3>Là où il y en a le plus</h3><ul class="ou-ca petit">${par.map(([i, n]) => ligneLieu(+i, `${n} ${n > 1 ? f[1].toLowerCase() : "seul endroit"}`)).join("")}</ul></div>`;
  }
  const c = Raid.coin(), ici = duLieu(), ets = [...new Set(ici.map(x => x.et))].map(et => { const l = ici.filter(x => x.et === et); return { et, n: filtre(l).length, y: l.reduce((s, x) => s + x.y, 0) / l.length }; }).filter(x => x.n || x.et === L().etage).sort((a, b) => b.y - a.y);
  if (!c) return "Aucun secteur sélectionné.";
  const sac = Raid.aRamasser(c).slice(0, 4);
  return Raid.tete1(c, `${pl(filtre(ici).length, "endroit à fouiller", "endroits à fouiller")}`, true) + `<div class="corps">${c.ecartes?.length?`<button class="l-lien" data-a="avec-portes" aria-pressed="${!!L().avecPortes}">${L().avecPortes?"Masquer":"Afficher"} ${pl(c.ecartes.length,"point")} près de portes sans clé</button>`:""}${ets.length > 1 ? `<div class="etages" role="group" aria-label="Étage"><button data-a="etage-butin" aria-pressed="${L().etage == null}">Tous les étages</button>${ets.map(x => `<button data-a="etage-butin" data-v="${e(x.et || "sol")}" aria-pressed="${L().etage === x.et}">${e(sol(x.et))}<b>${x.n}</b></button>`).join("")}</div>` : ""}
  ${p ? fichePoint(p) : `<button class="l-lien" data-a="secteur-butin" data-v="${S.carte}|${c.i}">Guide du lieu · Photos</button><h3>Où fouiller</h3><div class="contenants">${vus.filter(x=>x.t!==OBJET).slice(0,14).map(x=>`<button data-a="point-butin" data-v="${x.id}">${e(nomType(x))} ${e(sol(x.et) || "")} ›</button>`).join("")}</div><h3>Butin possible dans la zone</h3><ul class="sac">${sac.map(o => `<li><button data-a="${S.points[o]?.some(([id])=>id===S.carte)?"chercher":"express-objet"}" data-v="${S.points[o]?.some(([id])=>id===S.carte)?S.carte+"|"+o:o}" class="${besoins(o).n ? "garde" : ""}">${obj(o)}<b>${nb(objet(o).p)}</b><span>${e(objet(o).c)}</span></button></li>`).join("")}</ul>`}</div>`;
}
