// Les données du jeu : téléchargées en ligne, gardées dans local/cache, mises en forme pour l'écran.
// Rien n'est lu dans le jeu. Une source en panne laisse la dernière copie en place, avec sa date.
import fs from "node:fs";
import path from "node:path";

const TD = "https://json.tarkov.dev/pvp-season/";
const DEPOT = "https://raw.githubusercontent.com/the-hideout/tarkov-dev/main/";
const WIKI = "https://escapefromtarkov.fandom.com/api.php?format=json&formatversion=2&action=query";
const H = 3600e3;
const CARTES = ["ground-zero", "customs", "factory", "woods", "interchange", "shoreline", "reserve", "lighthouse", "streets-of-tarkov", "the-lab", "the-labyrinth"];
const JUMELLES = { "night-factory": "factory", "ground-zero-21": "ground-zero" };
const PAGES = { "ground-zero": "Ground Zero", customs: "Customs", factory: "Factory", woods: "Woods", interchange: "Interchange", shoreline: "Shoreline",
  reserve: "Reserve", lighthouse: "Lighthouse", "streets-of-tarkov": "Streets of Tarkov", "the-lab": "The Lab", "the-labyrinth": "The Labyrinth" };

async function telecharger(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(60e3) });
  if (!r.ok) throw new Error(`${r.status} sur ${url}`);
  return r.json();
}
const lire = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
export function ecrire(f, v) { // jamais de fichier à moitié écrit : on écrit à côté, puis on remplace
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f + ".tmp", JSON.stringify(v)); fs.renameSync(f + ".tmp", f);
}

async function source(cache, nom, ttl, obtenir, valide) {
  const f = path.join(cache, nom + ".json"), garde = lire(f);
  if (garde && Date.now() - garde.le < ttl && valide(garde.donnees)) return garde;
  try {
    const donnees = await obtenir();
    if (!valide(donnees)) throw new Error("contenu inattendu");
    const neuf = { le: Date.now(), donnees }; ecrire(f, neuf); return neuf;
  } catch (e) {
    if (garde) return { ...garde, panne: `${nom} : ${e.message}` };
    throw new Error(`${nom} : ${e.message}`);
  }
}

// ---------- Wiki ----------
const parPaquets = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));
export const nettoyer = t => t.replace(/<ref[^>]*>.*?<\/ref>/gs, "").replace(/\[\[File:[^\]]*?\|?link=([^\]|]*)[^\]]*\]\]/g, "$1").replace(/\[\[File:[^\]]*\]\]/g, "")
  .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, "$1").replace(/\[\[([^\]]*)\]\]/g, "$1").replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/'{2,}/g, "").replace(/\s+/g, " ").trim();

async function pagesWiki(titres) {
  const pages = {};
  for (const p of parPaquets(titres, 40)) {
    const r = (await telecharger(`${WIKI}&redirects=1&prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(p.join("|"))}`)).query;
    const vers = Object.fromEntries([...(r.normalized || []), ...(r.redirects || [])].map(x => [x.from, x.to]));
    const textes = Object.fromEntries(r.pages.map(x => [x.title, x.revisions?.[0].slots.main.content]));
    for (const t of p) { let n = t; while (vers[n] && vers[n] !== n) n = vers[n]; pages[t] = textes[n]; }
  }
  return pages;
}
export function lireQueteWiki(w) {
  const champ = n => w.match(new RegExp(`\\|\\s*${n}\\s*=[ \\t]*([^\\n|]*)`))?.[1].trim() || "";
  const photos = [];
  const guide = w.slice(Math.max(0, w.search(/==\s*Guide\s*==/)));
  for (const g of guide.matchAll(/<gallery[^>]*>([\s\S]*?)<\/gallery>/g))
    for (const l of g[1].split("\n")) {
      const m = l.trim().match(/^(?:File:|Image:)?([^|]+\.(?:png|jpe?g|webp|gif))\s*(?:\|(.*))?$/i);
      if (m) photos.push({ f: m[1].trim(), l: nettoyer((m[2] || "").replace(/^(?:link|alt)=[^|]*\|?/, "")) });
    }
  for (const m of guide.matchAll(/\[\[File:([^|\]]+\.(?:png|jpe?g|webp))\|[^\]]*?thumb[^\]]*?(?:\|([^|\]]*))?\]\]/gi)) photos.push({ f: m[1].trim(), l: nettoyer(m[2] || "") });
  return { retiree: /\{\{\s*Historical content/i.test(w), ll: +champ("LL requirement") || 0, llq: +champ("LL quests") || 0, niveau: +champ("PMC level") || 0, photos };
}
export function lireSortiesWiki(w) {
  const i = w.search(/==\s*Extractions/i); if (i < 0) return [];
  return w.slice(i, w.indexOf("\n|}", i)).split(/\n\|-/).slice(1).map(r => {
    const cel = r.split(/\n[|!]/).slice(1).map(c => c.replace(/^\s*style="[^"]*"\s*\|/, "").trim());
    if (cel.length < 5) return null;
    const camp = /^(all|pmc|scav)/i.test(cel[2]) ? 1 : 0; // le labo n'a pas de colonne « camp »
    return { nom: nettoyer(cel[1]), photo: cel[0].match(/File:([^|\]]+)/)?.[1] || null, toujours: !/✘/.test(cel[2 + camp]), unique: /✔/.test(cel[3 + camp]),
      condition: nettoyer(cel[4 + camp] || "").replace(/^-$/, "") };
  }).filter(Boolean);
}
// Ce que cache une porte : le mot du wiki, notre mot, et s'il est rare (3), bon (2) ou courant (1).
const BUTIN = [[/LEDX/, "LEDX", 3], [/keycard \((Red|Blue|Green|Black|Violet|Yellow)\)/, "cartes d'accès du Labo", 3], [/\[\[Graphics card/, "carte graphique", 3], [/Physical Bitcoin/, "Bitcoin", 3], [/Virtex|VPX|COFDM|Phased array|military battery/, "électronique militaire", 3], [/Blue Folders/, "documents TerraGroup", 3],
  [/Intelligence folder/, "renseignements", 2], [/\[\[Safe\b/, "coffre-fort", 2], [/#Valuables|GP coin/, "objets de valeur", 2], [/Weapon (box|rack|safe)/i, "caisses d'armes", 2], [/stimulants/, "stimulants", 2], [/PC block/, "ordinateurs", 2],
  [/Medcase|Medbag|Medical/, "soins", 1], [/weapon spawn|\[\[Weapons?[\]|]|\]\]\)? spawn|assault rifle/i, "armes", 1], [/Weapon mods/, "pièces d'arme", 1], [/#Electronics/, "électronique", 1], [/Currency|Roubles/, "argent", 1], [/Ammo packs|Ammunition|ammo box/i, "munitions", 1], [/Provisions|Ration/, "vivres", 1], [/Toolbox|#Tools|Technical/, "outils", 1], [/Jacket|Drawer|Sports? bag/, "vestes et tiroirs", 1]];
export function lireCleWiki(w, titre = "") {
  const marquee = /\bmarked\b/i.test(titre); // les salles marquées : le meilleur butin du jeu, que le wiki décrit mal
  const d = (w.split(/==\s*Behind the Lock\s*==/i)[1] || "").split(/\n==[^=]|\{\{Navbox|\[\[Category:/)[0].replace(/<gallery[\s\S]*?<\/gallery>/g, "");
  const l = BUTIN.filter(([r]) => r.test(d)), bons = l.filter(x => x[2] === 2).length;
  return { butin: [...(marquee ? ["salle marquée"] : []), ...l.map(x => x[1])], note: marquee || l[0]?.[2] === 3 ? 3 : !l.length ? 0 : bons >= 2 ? 2 : 1, sortie: /extraction/i.test((w.match(/\|\s*usage\s*=(.*)/)?.[1] || "") + d), rien: /nothing unless/i.test(d) };
}
async function wiki(titresQuetes, titresCles) {
  const titres = Object.values(PAGES), textes = await pagesWiki([...titresQuetes, ...titres, ...titresCles]);
  const cles = Object.fromEntries(titresCles.filter(t => textes[t]).map(t => [t, lireCleWiki(textes[t], t)])), quetes = {}, sorties = {}, fichiers = new Set();
  for (const t of titresQuetes) if (textes[t]) { quetes[t] = lireQueteWiki(textes[t]); quetes[t].photos.forEach(p => fichiers.add(p.f)); }
  for (const [id, t] of Object.entries(PAGES)) { sorties[id] = lireSortiesWiki(textes[t] || ""); sorties[id].forEach(s => s.photo && fichiers.add(s.photo)); }
  const photos = {};
  const paquets = parPaquets([...fichiers], 50);
  await Promise.all([0, 1, 2, 3].map(async () => { // 4 demandes à la fois, pas plus
    for (let p; (p = paquets.pop());) {
      const r = (await telecharger(`${WIKI}&prop=imageinfo&iiprop=url|size&titles=${encodeURIComponent(p.map(f => "File:" + f).join("|"))}`)).query;
      const de = Object.fromEntries((r.normalized || []).map(n => [n.to, n.from]));
      for (const x of r.pages) if (x.imageinfo) photos[(de[x.title] || x.title).replace(/^File:/, "")] = { u: x.imageinfo[0].url, w: x.imageinfo[0].width, h: x.imageinfo[0].height };
    }
  }));
  return { quetes, sorties, photos, cles };
}

// ---------- Mise en forme ----------
const pt = p => ({ x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1) });
const titreWiki = u => decodeURIComponent((u || "").split("/wiki/")[1] || "").replace(/_/g, " ").split("#")[0];
const rep = q => (q.finishRewards?.traderStanding || []).find(r => r.trader === q.trader)?.standing || 0; // la réputation gagnée chez son vendeur
const cleNom = s => (s || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");

export function mettreEnForme(S, trad) {
  const t = S.taches.donnees.data, m = S.cartes.donnees.data, it = S.objets.donnees.data;
  const tf = S.taches_fr.donnees.data, te = S.taches_en?.donnees.data || {}, mf = S.cartes_fr.donnees.data, me = S.cartes_en.donnees.data, of = S.objets_en.donnees.data, vf = S.vendeurs_en.donnees.data, saison = trad.saison || { sorties: {}, quetes: [] }; // les noms sont ceux du jeu en anglais, les consignes sont en français
  const W = S.wiki.donnees, plans = S.plans.donnees;
  const brutes = Object.values(m.maps), parNom = Object.fromEntries(brutes.map(c => [c.normalizedName, c]));
  const idVers = Object.fromEntries(brutes.map(c => [c.id, JUMELLES[c.normalizedName] || c.normalizedName]));
  const legende = l => trad.legendes[l] || l;
  const photo = p => W.photos[p.f] && { u: W.photos[p.f].u, w: W.photos[p.f].w, h: W.photos[p.f].h, l: legende(p.l), brut: p.l };
  const utiles = new Set();

  const cartes = CARTES.filter(id => parNom[id]).map(id => {
    const c = parNom[id], jumelles = brutes.filter(b => JUMELLES[b.normalizedName] === id), plan = plans.find(g => g.normalizedName === id)?.maps.find(x => x.projection === "interactive");
    if (!plan) return null;
    const vus = new Set(), boss = [];
    for (const [i, b] of [c, ...jumelles].flatMap((k, i) => k.bosses.map(b => [i, b]))) {
      if (vus.has(b.mob) || !b.spawnLocations.length || !b.spawnChance) continue; vus.add(b.mob);
      const mob = m.mobs[b.mob];
      boss.push({ id: b.mob, en: me[b.mob], nom: trad.noms[b.mob] || mf[b.mob] || mob?.name || b.mob, unite: /^untar/.test(b.mob), portrait: mob?.imagePortraitLink || null, chance: b.spawnChance, escorte: b.escorts.reduce((n, e) => n + (e.amount[0]?.count || 0), 0),
        variante: i ? mf[jumelles[i - 1].name] : null,
        zones: b.spawnLocations.filter(z => z.positions?.length).map(z => ({ chance: z.chance, ...pt(centre(z.positions)), n: z.positions.length })) });
    }
    boss.sort((a, b) => a.unite - b.unite || b.chance - a.chance);
    const dispo = [...(W.sorties[id] || [])], S2 = saison.sorties[id]; // cette saison, sur ces cartes, seules les sorties de la liste existent
    const sorties = S2 ? S2.map(([brut, nom, etat, courte, condition]) => {
      const e = c.extracts.find(e => e.name === brut); if (!e) return null; const en = me[brut] || brut, w = dispo.find(s => cleNom(s.nom) === cleNom(en)) || dispo.find(s => cleNom(s.nom) === cleNom(nom.replace(/^UN /, ""))), ph = w?.photo && W.photos[w.photo];
      return { id: e.id, brut, nom, en, camp: "pmc", ...pt(e.position), courant: false, photo: ph ? { u: ph.u, w: ph.w, h: ph.h } : null, toujours: etat === "ouverte" ? true : etat === "tard" ? false : null, unique: /V-Ex/.test(nom), coop: false, condition, courte, etat, untar: etat === "untar" };
    }).filter(Boolean) : c.extracts.filter(e => e.faction !== "scav").map(e => {
      const en = me[e.name] || e.name, w = dispo.find(s => cleNom(s.nom) === cleNom(en)) || dispo.find(s => cleNom(s.nom).includes(cleNom(en)) || cleNom(en).includes(cleNom(s.nom)));
      const ph = w?.photo && W.photos[w.photo];
      // tarkov.dev range parfois sous une carte une sortie de la carte voisine : hors du cadre et inconnue du wiki, on l'écarte.
      const [[x0, z0], [x1, z1]] = plan.bounds, dehors = e.position.x > Math.max(x0, x1) || e.position.x < Math.min(x0, x1) || e.position.z > Math.max(z0, z1) || e.position.z < Math.min(z0, z1);
      if (dehors && !w) return null;
      return { id: e.id, brut: e.name, nom: en, en, camp: e.faction, ...pt(e.position), courant: !!e.switches?.length, photo: ph ? { u: ph.u, w: ph.w, h: ph.h } : null,
        toujours: w ? w.toujours : null, unique: !!w?.unique, coop: /co-?op/i.test(en), condition: w?.condition ? (trad.conditions[w.condition] ?? w.condition) : "", courte: trad.courtes[w?.condition] || "" };
    }).filter(Boolean);
    const serrures = c.locks.filter(l => l.lockType === "door" || l.lockType === "trunk"); serrures.forEach(l => utiles.add(l.key)); // la source y mêle aussi des caisses et des interrupteurs
    return { id, nom: PAGES[id] || c.name, duree: c.raidDuration, plan: { transform: plan.transform, rotation: plan.coordinateRotation || 0, bornes: plan.bounds, bornesSvg: plan.svgBounds || plan.bounds,
        tuiles: plan.tilePath || null, taille: plan.tileSize || 256, svg: plan.svgPath || null, calque: plan.svgLayer || null, min: plan.minZoom, max: plan.maxZoom, auteur: plan.author,
        etages: (plan.layers || []).filter(l => l.extents).map(l => ({ nom: trad.etages[l.name] || l.name, calque: l.svgLayer, zones: l.extents })) },
      lieux: (plan.labels || []).map(l => ({ nom: l.text.replace(/^\S - /, ""), x: l.position[0], z: l.position[1], bas: l.bottom ?? null, haut: l.top ?? null })),
      boss, sorties: sorties.filter(s => !s.nom.includes("_")), // un nom de code : sortie dont on ne sait rien, on n'y envoie personne
      serrures: serrures.map(l => ({ cle: l.key, type: l.lockType, courant: l.needsPower, ...pt(l.position) })),
      mines: c.hazards.filter(h => h.outline && h.hazardType !== "flame").map(h => ({ type: h.hazardType, zone: h.outline.map(p => [+p.x.toFixed(1), +p.z.toFixed(1)]) })),
      apparitions: c.spawns.filter(s => s.sides.some(x => x === "pmc" || x === "all") && s.categories.includes("player")).map(s => pt(s.position)), scavs: zonesScavs(c.spawns, plan.bounds) };
  }).filter(Boolean);
  const connues = new Set(cartes.map(c => c.id));
  const versCartes = ids => [...new Set((ids || []).map(i => idVers[i]).filter(i => connues.has(i)))];

  // Une arme de ton coffre est rangée sous son modèle monté : les deux comptent.
  const montees = {}; for (const o of Object.values(it.items)) if (o.properties?.baseItem) (montees[o.properties.baseItem] ||= []).push(o.id);
  const avecMontees = l => [...l, ...l.flatMap(id => montees[id] || [])], famille = id => it.itemCategories?.[it.items[id]?.categories?.[0]]?.normalizedName || "";
  // Ce qu'il faut porter : deux modèles de la même famille sont au choix, un chapeau et des lunettes vont ensemble.
  const tenue = l => [...Map.groupBy([...new Set(l.flat().map(x => x.id || x))], famille).values()].map(avecMontees);
  // Le wiki marque « Historical content » les quêtes retirées du jeu : tarkov.dev les garde, l'app non.
  const quetes = Object.values(t.tasks).filter(q => !W.quetes[titreWiki(q.wikiLink)]?.retiree).map(q => {
    const titre = titreWiki(q.wikiLink), w = { ...(W.quetes[titre] || { ll: 0, llq: 0, niveau: 0, photos: [] }), ...saison.corrections?.[titre] }; // niveau affiché en jeu, clés relevées sur le wiki : ils passent avant la source
    const compteur = (q.otherRequirements || []).find(r => r.type === "globalVariable");
    const objectifs = q.objectives.map(o => {
      const lieux = [];
      const poser = (carte, p, plus) => { carte = idVers[carte]; if (connues.has(carte) && p && !lieux.some(l => l.carte === carte && Math.hypot(l.x - p.x, l.z - p.z) < 1.5 && Math.abs(l.y - p.y) < 1.5)) lieux.push({ carte, ...pt(p), ...plus }); };
      (o.zones || []).forEach(z => poser(z.map, z.position, z.outline ? { zone: z.outline.map(p => [+p.x.toFixed(1), +p.z.toFixed(1)]) } : {}));
      (o.possibleLocations || []).forEach(l => l.positions.forEach(p => poser(l.map, p, { choix: true })));
      const objets = (o.items || (o.item ? [o.item] : [])).slice(0, 12); objets.forEach(i => utiles.add(i));
      if (o.markerItem) utiles.add(o.markerItem);
      const cles = (w.cles && o.requiredKeys?.length ? [w.cles] : o.requiredKeys || []).map(g => (Array.isArray(g) ? g : [g]).map(k => k.id || k)); cles.flat().forEach(k => utiles.add(k));
      const nomObjet = o.questItem && t.questItems?.[o.questItem];
      const texte = tf[o.description] || o.description, [fais, ou] = trad.consignes[o.id] || [abreger(texte, o, objets.length === 1 && it.items[objets[0]] ? of[it.items[objets[0]].name] : ""), ""];
      return { id: o.id, texte, en: te[o.description], fais, ou, type: o.type, opt: !!o.optional, n: o.count || 1, cartes: versCartes(o.maps), lieux, cles, objets, nbObjets: o.items?.length || 0, ...(o.items?.length > 12 && { accepte: o.items }),
        ...(o.usingWeapon?.length && { arme: avecMontees(o.usingWeapon.map(x => x.id || x)) }), ...(o.usingWeaponMods?.length && { embouts: o.usingWeaponMods.map(g => [g].flat().map(x => x.id || x)) }), ...(o.wearing?.length && { tenue: tenue(o.wearing) }), ...(o.timeFromHour !== o.timeUntilHour && { heures: [o.timeFromHour, o.timeUntilHour] }),
        fir: !!o.foundInRaid, balise: o.markerItem || null, sortie: o.exitName || null, porte: o.questItem || null, cibles: o.targetNames || [], icone: nomObjet?.iconLink || null };
    });
    const cles = (q.neededKeys || []).map(k => ({ carte: idVers[k.map], cles: (w.cles || k.keys).map(x => x.id || x) })); cles.forEach(k => k.cles.forEach(x => utiles.add(x)));
    return { id: q.id, nom: titre || tf[q.name] || q.name, en: titre, rep: rep(q), vendeur: q.trader, niveau: Math.max(q.minPlayerLevel || 0, w.niveau), camp: q.factionName, xp: q.experience || 0,
      avant: (q.taskRequirements || []).map(r => ({ id: r.task, etats: r.status })), ll: w.ll, llq: compteur ? Math.max(compteur.value, w.llq) : w.llq,
      vendeurs: (q.traderRequirements || []).map(r => ({ id: r.trader, type: r.requirementType, sens: r.compareMethod, valeur: r.value })),
      echoue: (q.failConditions || []).filter(c => c.type === "taskStatus" && c.status?.includes("complete") && c.task).map(c => c.task?.id || c.task),
      kappa: !!q.kappaRequired, gardien: !!q.lightkeeperRequired, wiki: q.wikiLink, image: q.taskImageLink, objectifs, cles, photos: w.photos.map(photo).filter(Boolean) };
  });

  const parFamille = l => Object.values(it.items).filter(o => l.includes(famille(o.id))).map(o => o.id), plaques = n => Object.values(it.items).filter(o => famille(o.id) === "plates" && o.properties?.class >= n).map(o => o.id);
  // Les quêtes de la saison que la source ne connaît pas encore, relevées à la main.
  for (const q of saison.quetes) quetes.push({ id: q.id, nom: q.en.replace(/^\[.*?\] /, ""), en: q.en, rep: q.rep ?? null, vendeur: q.vendeur, niveau: 0, camp: "Any", xp: q.xp, avant: (q.avant || []).map(id => ({ id, etats: ["complete"] })), recomp: q.recomp, ouvre: q.ouvre, arena: q.arena, ll: vf[Object.values(S.vendeurs.donnees.data.traders || S.vendeurs.donnees.data).find(v => v?.id === q.vendeur)?.name] === "Ref" ? 0 : 1, llq: 0, vendeurs: [], kappa: false, gardien: false, wiki: q.wiki, image: null, saison: true, cles: [], photos: [],
    objectifs: q.objectifs.map(o => ({ texte: o.fais, opt: false, n: 1, cartes: o.carte ? [o.carte] : [], lieux: o.x != null ? [{ carte: o.carte, x: o.x, y: o.y, z: o.z }] : [], cles: [], objets: [], nbObjets: 0, fir: false, balise: null, sortie: null, porte: null, cibles: [], icone: null, ...o, ...(o.familles && { accepte: parFamille(o.familles) }), ...(o.plaques && { accepte: plaques(o.plaques) }), ...(o.arme && { arme: avecMontees(o.arme) }) })) });

  const objets = {};
  for (const id of utiles) { const o = it.items[id]; if (o) objets[id] = { nom: of[o.name] || o.normalizedName, court: of[o.shortName] || "", fr: S.objets_fr.donnees.data[o.name] || "", icone: o.iconLink, img: o.image512pxLink, prix: o.avg24hPrice || o.lastLowPrice || 0, cle: o.types.includes("keys"), wiki: o.wikiLink, porte: W.cles?.[titreWiki(o.wikiLink)] || null }; }
  const vendeurs = Object.fromEntries(Object.values(S.vendeurs.donnees.data.traders || S.vendeurs.donnees.data).filter(v => v?.normalizedName).map(v => [v.id, { nom: vf[v.name] || v.normalizedName, portrait: v.imageLink || `https://assets.tarkov.dev/${v.id}.webp`, niveaux: v.levels.length, seuils: v.levels.map(l => [l.requiredPlayerLevel || 0, l.requiredReputation || 0]) }]));
  return { cartes, quetes, objets, vendeurs, niveaux: it.playerLevels.map(n => n.exp),
    fraicheur: { quetes: S.taches.le, prix: S.objets.le, wiki: S.wiki.le, pannes: Object.values(S).map(s => s.panne).filter(Boolean) } };
}
// Objectifs sans consigne écrite à la main (livrer, vendre, monter une arme) : la phrase du jeu, en tutoyant.
const TU = { Livrez: "Livre", Trouvez: "Trouve", Obtenez: "Obtiens", Modifiez: "Modifie", Vendez: "Vends", Complétez: "Termine", Donnez: "Donne", Assemblez: "Assemble", Atteignez: "Atteins", Ramenez: "Ramène", Remettez: "Remets", Parlez: "Parle", Localisez: "Repère", obtenez: "obtiens", tuez: "tue" };
export function abreger(texte, o, nom) {
  const n = o.count > 1 ? o.count + " × " : "", fir = o.foundInRaid ? ", trouvé en raid" : "";
  if (nom && o.type === "giveItem") return `Livre : ${n}${nom}${fir}`;
  if (nom && o.type === "findItem") return `Trouve : ${n}${nom}${fir && " en raid"}`;
  return texte.replace(/pour (se conformer|qu.elle corresponde) aux spécifications requises?/, "selon la demande").replace(/[\p{L}]+/gu, m => TU[m] || m);
}
// Là où le jeu fait apparaître des Scavs : ses propres zones, coupées en deux quand elles sont trop étalées. Les soldats UNTAR et les points réservés à un événement n'y sont pas.
export function zonesScavs(spawns, bornes) {
  const parZone = {}, D = Math.hypot(bornes[0][0] - bornes[1][0], bornes[0][1] - bornes[1][1]);
  for (const s of spawns) if (s.sides.includes("scav") && s.categories.some(c => c === "bot" || c === "all")) (parZone[s.zoneName] ||= []).push(pt(s.position));
  return Object.entries(parZone).flatMap(([nom, l]) => { const sniper = /snip/i.test(nom), g = []; for (const p of l) { const v = g.find(k => { const m = centre(k); return Math.hypot(m.x - p.x, m.z - p.z) < D * .11; }); if (v) v.push(p); else g.push([p]); } return g.map(k => { const m = centre(k); return { ...pt(m), n: k.length, sniper, r: Math.round(Math.max(18, ...k.map(p => Math.hypot(p.x - m.x, p.z - m.z)))) }; }); }).sort((a, b) => b.n - a.n);
}
function centre(l) { const s = l.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y, z: a.z + p.z }), { x: 0, y: 0, z: 0 }); return { x: s.x / l.length, y: s.y / l.length, z: s.z / l.length }; }

export async function charger(cache, dossierTrad) {
  const td = (nom, f, ttl) => source(cache, nom, ttl, () => telecharger(TD + f), d => d?.data && Object.keys(d.data).length > 0);
  const noms = ["taches", "taches_fr", "cartes", "cartes_fr", "cartes_en", "objets", "objets_fr", "objets_en", "vendeurs", "vendeurs_en", "plans"];
  const r = await Promise.all([td("taches", "tasks", 6 * H), td("taches_fr", "tasks_fr", 24 * H), td("cartes", "maps", 6 * H), td("cartes_fr", "maps_fr", 24 * H), td("cartes_en", "maps_en", 24 * H),
    td("objets", "items", 1 * H), td("objets_fr", "items_fr", 24 * H), td("objets_en", "items_en", 24 * H), td("vendeurs", "traders", 24 * H), td("vendeurs_en", "traders_en", 24 * H),
    source(cache, "plans", 24 * H, () => telecharger(DEPOT + "src/data/maps.json"), Array.isArray)]);
  const S = Object.fromEntries(noms.map((n, i) => [n, r[i]]));
  S.taches_en = await td("taches_en", "tasks_en", 24 * H).catch(e => ({ donnees: { data: {} }, panne: e.message })); // sans elles, l'app en anglais garde ses propres consignes
  const titres = [...new Set(Object.values(S.taches.donnees.data.tasks).map(q => titreWiki(q.wikiLink)).filter(Boolean))];
  const cles = [...new Set(Object.values(S.objets.donnees.data.items).filter(o => o.types.includes("keys")).map(o => titreWiki(o.wikiLink)).filter(Boolean))];
  S.wiki = await source(cache, "wiki", 24 * H, () => wiki(titres, cles), d => Object.keys(d.quetes).length > 300 && !!d.cles);
  const trad = { legendes: {}, conditions: {}, courtes: {}, etages: {}, noms: {}, consignes: lire(path.join(dossierTrad, "consignes.json")) || {}, saison: lire(path.join(dossierTrad, "saison2.json")), ...lire(path.join(dossierTrad, "fr.json")) };
  const bon = path.join(cache, "jeu.json"); // une source qui change de format casse la mise en forme : on rend la dernière bonne version
  let jeu; try { jeu = mettreEnForme(S, trad); } catch (e) { jeu = lire(bon); if (!jeu) throw e; jeu.fraicheur.pannes.push("format : " + e.message); return jeu; }
  ecrire(bon, jeu); return jeu;
}
