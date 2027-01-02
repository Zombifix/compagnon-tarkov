// Mettre tes quêtes à jour sans les cocher : une capture de la page « Tasks » d'un vendeur suffit. À la main : un geste, et un autre pour revenir.
import { e, pl, ic } from "../outils.js"; import * as C from "../cerveau.js"; import { comparer, estRouge, estTasks, lireNiveaux } from "../releve.js"; import { etiquette, sorte } from "./captures.js";
import { S, obj, objet, tete, vendeur, quete, maj, rendre, ouvrir, fermer, dire } from "./demo.js"; import { absentes, analyser, coffre, estCaisse, morceau, nomAbsente, poser, relecture } from "./coffre.js"; import { tenue, PIECES } from "./pages.js"; import { nouveautes } from "./pourquoi.js"; import { essai, lues } from "./arrivee.js"; import { combo } from "./touche.js"; import { arret, ligne, rangee } from "./ligne.js";
const DONNEURS = ["Prapor", "Therapist", "Skier", "Peacekeeper", "Mechanic", "Ragman", "Jaeger"], idDe = n => Object.keys(S.jeu.vendeurs).find(id => S.jeu.vendeurs[id].nom === n), nv = id => C.niveauVendeur(S.jeu, S.etat, id);
export const donneurs = () => DONNEURS.map(idDe).filter(Boolean);
const remettre = avant => { S.etat = avant; S.route = null; maj(); fermer(); rendre(); };
// ---------- À la main ----------
const portees = () => new Set([undefined, 0, 1, 2].flatMap(B => { const t = tenue(B); return PIECES.map(c => t[c]?.id).filter(Boolean); }));
function suivreTenue(f) { const a = portees(); f(); const n = [...portees()].filter(id => !a.has(id)); if (n.length) { const p = portees(); S.etat.neuves = [...n, ...(S.etat.neuves || []).filter(id => p.has(id) && !n.includes(id))]; } return n; } // ce qui vient d'entrer dans ta tenue
const objets = l => l.length ? `<span class="dit-objets">${l.map(id => `<i title="${e(objet(id).n)}">${obj(id)}<small>${e(objet(id).c)}</small></i>`).join("")}</span>` : "";
export const finirVite = id => finirTout([id]);
// Tout ce que tu viens de rendre, d'un seul geste : un seul message, et un seul « Annuler ».
export function finirTout(ids, histoire = [], annule, titre) {
  const avant = structuredClone(S.etat), l = ids.map(quete), an = S.an.statut, v = Object.fromEntries(l.map(q => [q.vendeur, nv(q.vendeur)])); let n = [];
  n = suivreTenue(() => { for (const q of l) for (const x of [...C.avantElle(S.jeu, S.etat, q), q]) C.finir(S.jeu, S.etat, x); for (const id of histoire) (S.etat.histoire ||= {})[id] = 1; S.route = null; maj(); });
  const ouvre = S.jeu.quetes.filter(x => S.an.statut[x.id] === "ouverte" && an[x.id] === "bloquee"), passe = Object.keys(v).filter(id => nv(id) > v[id]), seule = l.length === 1 && !histoire.length; rendre();
  const suite = passe.length ? passe.map(id => `${e(vendeur(id))} passe niveau ${nv(id)}`).join(", ") : ouvre.length ? `Ouvre ${ouvre.slice(0, 2).map(x => e(x.nom)).join(" et ")}${ouvre.length > 2 ? ` et ${pl(ouvre.length - 2, "autre")}` : ""}` : l.length + histoire.length === 1 ? "Elle quitte ta liste" : "Elles quittent ta liste";
  dire(`${l.length ? tete(passe[0] || l[0].vendeur) : ""}<p><b>${seule ? `${e(l[0].nom)}, c'est fini` : `${titre || pl(l.length, "quête")}, c'est rendu`}</b><span>${suite}</span></p>${objets(n.slice(0, 4))}`, () => { annule?.(); remettre(avant); });
}
export function monter(id) {
  const n = nv(id); if (n >= 4) return dire(`${tete(id)}<p><b>${e(vendeur(id))} est au maximum</b><span>Rien de plus à débloquer chez lui</span></p>`); const avant = structuredClone(S.etat);
  const l = suivreTenue(() => { C.passer(S.jeu, S.etat, id, n + 1); S.route = null; maj(); }), vend = nouveautes(id, n + 1, 4); rendre();
  dire(`${tete(id)}<p><b>${e(vendeur(id))} niveau ${n + 1}</b><span>${l.length ? "Ta tenue change" : vend.length ? "Il te vend maintenant" : "Ses quêtes de ce niveau sont ouvertes"}</span></p>${objets(l.length ? l.slice(0, 4) : vend)}`, () => remettre(avant));
}
// Il n'est pas monté en jeu : ta réputation était surestimée.
function pasMonte(id) { const avant = structuredClone(S.etat); C.borner(S.jeu, S.etat, id); S.route = null; maj(); rendre(); dire(`${tete(id)}<p><b>${e(vendeur(id))} reste niveau ${nv(id)}</b><span>J'ai baissé sa réputation</span></p>`, () => remettre(avant)); }
// ---------- Par capture ----------
let suite = null; // les captures d'une même série s'ajoutent : la comparaison repart toujours de l'état d'avant
const signe = x => JSON.stringify([x.faites, x.vendeurs, x.niveau, x.camp]);
async function lignes(f) {
  const r = await fetch("/api/lire", { method: "POST", headers: { "content-type": f.type }, body: f }); if (!r.ok) throw new Error(await r.text()); const l = await r.json(), b = await createImageBitmap(f), c = new OffscreenCanvas(b.width, b.height).getContext("2d", { willReadFrequently: true }); c.drawImage(b, 0, 0);
  const px = c.getImageData(0, 0, b.width, b.height).data; return { l: l.map(x => ({ ...x, rouge: estRouge(x, px, b.width, b.height) })), haut: b.height, niveaux: lireNiveaux(S.jeu, l, px, b.width) };
}
// Tes étiquettes sont écrites trop petit pour Windows : on découpe le haut de chaque caisse du coffre, agrandi, et on relit le tout d'un coup.
async function etiqueter(f, data) {
  const l = data.erreur ? [] : data.l.filter(x => x.coffre && estCaisse(x.pareils[0])); if (!l.length) return data;
  const b = await createImageBitmap(f), k = 252 / data.pas, h = Math.round(data.pas * .25 * k), pas = h + 30, t = new OffscreenCanvas(40 + Math.max(...l.map(x => x.w)) * k, 30 + l.length * pas), c = t.getContext("2d"); c.fillStyle = "#141414"; c.fillRect(0, 0, t.width, t.height);
  l.forEach((x, i) => c.drawImage(b, (x.x + 1) / data.z, (x.y + 1) / data.z, (x.w - 2) / data.z, data.pas * .25 / data.z, 20, 30 + i * pas, (x.w - 2) * k, h));
  const r = await fetch("/api/lire", { method: "POST", headers: { "content-type": "image/png" }, body: await t.convertToBlob() }); if (!r.ok) throw new Error(await r.text()); const mots = (await r.json()).flatMap(x => x.m);
  l.forEach((x, i) => { x.tag = etiquette(mots.filter(m => Math.floor((m[2] + m[4] / 2 - 15) / pas) === i).map(([s, X, ...m]) => [s, X - 20, ...m]), objet(x.pareils[0]).c, 252); }); return data;
}
// Toutes les photos passent par ici : le bouton, Ctrl + V, une image déposée ou choisie, la touche SCAN. Elles se suivent et se mélangent ; un seul message à la fin.
// « discret » : une image que tu as copiée sans dire que c'était pour l'app. Si elle n'a rien à voir, on se tait.
let file = Promise.resolve(), mots = Promise.resolve(), attend = 0, serie = null;
export function recevoir(l, { plein = false, discret = false } = {}) {
  l = [...l].filter(f => f.type.startsWith("image/")); if (!l.length) return Promise.resolve(dire(`<p><b>Ce n'est pas une image</b><span>Donne-moi une capture de ton coffre ou de tes quêtes</span></p>`));
  attend += l.length; if (!discret) { S.lecture = { cours: true }; if (attend === l.length) rendre(); dire(`<p><b>Je lis ta photo</b><span>${attend > 1 ? `${attend} à lire` : "Quelques secondes"}</span></p>`); }
  return Promise.all(l.map(f => { const data = analyser(f).then(d => etiqueter(f, d).catch(err => { console.warn("Étiquettes :", err); return d; })), page = mots = mots.then(() => lignes(f)).catch(err => { console.warn("Mots :", err); return { l: [], haut: 0, niveaux: {} }; }); // sans les mots, une caisse n'a pas de nom mais se lit quand même
    return file = file.then(async () => traiter(await page, await data, plein, discret)).catch(err => { console.warn("Capture :", err); (serie ||= neuve()).soucis.add("Une photo n'a pas pu être lue. Reprends-la."); }).then(() => { if (!--attend) conclure(); }); }));
}
const INCONNUE = "Une photo ne montre ni ton coffre ni tes quêtes. Ouvre l'un des deux en jeu, et reprends-la.", neuve = () => ({ coffre: structuredClone(S.etat.coffre), noms: new Set(), quetes: 0, soucis: new Set() });
function traiter(p, data, plein, discret) {
  const quoi = sorte(estTasks(p), data, plein || discret); if (quoi === "rien" && discret && Date.now() - Math.max(coffre().t || 0, suite?.t || 0) > 6e5) return; serie ||= neuve();
  if (quoi === "deux") return void serie.soucis.add("Une photo montre tes quêtes et des objets à la fois. Ouvre seulement ton coffre ou tes quêtes, et reprends-la.");
  if (quoi === "rien") return void serie.soucis.add(INCONNUE);
  if (quoi === "coffre") { const r = poser(data, p.l.map(x => x.m || []), plein); if (r.erreur) return void serie.soucis.add(r.erreur); for (const n of r.noms) { serie.noms.add(n); for (const x of [...serie.soucis]) if (x.caisse === n) serie.soucis.delete(x); } serie.lu = true; for (const x of r.caches) serie.soucis.add({ caisse: x.nom || "Coffre", dit: x.dit || x.nom && `Une fenêtre cache ${x.ou} de ${x.nom}. Déplace-la et reprends la photo.` || "Une fenêtre cache une partie du coffre. Déplace-la et reprends la photo." }); return; }
  if (S.etat.arrivee) { serie.missions = (serie.missions || 0) + lues(comparer(S.jeu, S.etat, [p]).pages); return; }
  if (!suite || suite.signe !== signe(S.etat) || Date.now() - suite.t > 18e5) suite = { avant: structuredClone(S.etat), pages: [], pas: {}, cles: new Set(["neuves"]) }; if (!suite.pages.some(x => JSON.stringify(x.l) === JSON.stringify(p.l))) suite.pages.push(p); serie.quetes++; // la même photo deux fois ferait croire que la liste a défilé jusqu'en bas
  appliquer();
}
// Ce qui a changé dans ton coffre, en une ligne.
const total = c => Object.values(c?.l || {}).reduce((s, n) => s + n, 0) + (c?.doute || []).reduce((s, d) => s + d.n, 0);
function ecart(avant, apres) {
  if (!total(avant) || avant.ex) return pl(total(apres), "objet lu", "objets lus"); const d = [...new Set([...Object.keys(avant.l), ...Object.keys(apres.l)])].map(id => (apres.l[id] || 0) - (avant.l[id] || 0)), plus = d.reduce((s, x) => s + Math.max(0, x), 0), moins = d.reduce((s, x) => s + Math.max(0, -x), 0);
  return [plus && `${pl(plus, "objet")} en plus`, moins && `${plus ? moins : pl(moins, "objet")} en moins`].filter(Boolean).join(", ") || "rien n'a changé";
}
const resteCoffre = () => relecture() ? `Il reste ${morceau()} du coffre à montrer.` : "";
const ditAbsentes = () => { const l = absentes().flatMap(nomAbsente); return l.length ? `Il me manque ${l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : l[0]}. Ouvre-${l.length > 1 ? "les" : "la"} en jeu et prends une photo.` : ""; };
function conclure() {
  const s = serie; serie = null; S.lecture = null; if (!s) return; const soucis = [...s.soucis].map(x => x.dit || x), noms = [...s.noms], suiteCoffre = s.noms.has("Coffre") && resteCoffre() || s.lu && ditAbsentes() || "";
  if (s.quetes) { rendre(); suite.coffre = s.lu ? s.coffre : undefined; suite.dit = [[s.lu && `${titreCoffre(noms)} : ${ecart(s.coffre, coffre())}.`, suiteCoffre].filter(Boolean).join(" "), soucis]; return montrer(); }
  if (!s.lu && !s.missions) { rendre(); return dire(`<p><b>${s.soucis.has(INCONNUE) && soucis.length < 2 ? "Je ne reconnais pas cette photo" : "Photo pas comptée"}</b><span>${soucis.map(e).join("<br>")}</span></p>`, undefined, LONG); }
  rendre(); const lignes = [s.missions && "Fais défiler en jeu et recommence, jusqu'en bas.", s.lu && s.missions && `${titreCoffre(noms)} : ${ecart(s.coffre, coffre())}.`, ...soucis, suiteCoffre].filter(Boolean);
  dire(`<p><b>${s.missions ? pl(s.missions, "mission lue", "missions lues") : `${e(titreCoffre(noms))} : ${ecart(s.coffre, coffre())}`}</b><span>${lignes.map(e).join("<br>") || "C'est à jour"}</span></p>`, s.lu && JSON.stringify(s.coffre?.l) !== JSON.stringify(coffre().l) ? () => { S.etat.coffre = s.coffre; maj(); rendre(); } : undefined, soucis.length || suiteCoffre ? LONG : undefined);
}
const LONG = 2e4; // il reste quelque chose à faire : le mot attend que tu reviennes du jeu
const titreCoffre = l => l.length < 3 ? l.join(" et ") || "Caisse" : l.includes("Coffre") ? `Coffre et ${pl(l.length - 1, "caisse")}` : pl(l.length, "caisse");
// Seules les données que le relevé change sont remplacées : ton coffre, lu entre deux photos de quêtes, reste comme il est.
const poserCles = (de, cles) => { for (const k of cles) if (de[k] === undefined) delete S.etat[k]; else S.etat[k] = structuredClone(de[k]); };
function appliquer() {
  poserCles(suite.avant, suite.cles); S.an = C.analyser(S.jeu, S.etat); const r = comparer(S.jeu, suite.avant, suite.pages, suite.pas); for (const k of new Set([...Object.keys(r.etat), ...Object.keys(suite.avant)])) if (JSON.stringify(r.etat[k]) !== JSON.stringify(suite.avant[k])) suite.cles.add(k);
  suivreTenue(() => { poserCles(r.etat, [...suite.cles].filter(k => k !== "neuves")); S.route = null; maj(); }); Object.assign(suite, { r, signe: signe(S.etat), t: Date.now() });
}
function montrer() {
  const { r, dit: [objets, soucis] } = suite, vus = new Set(r.pages.map(p => p.vendeur).filter(Boolean)), rang = (q, a, mot) => `<li>${rangee(tete(q.vendeur), e(q.nom), "", `<span class="mot-releve">${mot}</span>`, `data-a="${a}" data-v="${q.id}"`)}</li>`, pas = Object.keys(suite.pas).map(quete);
  const dit = [r.finies.length && pl(r.finies.length, "quête finie", "quêtes finies"), r.nouvelles.length && pl(r.nouvelles.length, "nouvelle quête", "nouvelles quêtes"), ...r.vendeurs.map(v => `${vendeur(v.id)} niveau ${v.a}`), r.niveau && `toi niveau ${r.niveau}`].filter(Boolean);
  ouvrir(`<header class="releve-tete">${ic("fait")}<div><h2>${dit.length ? "C'est à jour" : "Tout était déjà à jour"}</h2><p>${e(dit.join(", ") || `${pl(r.vues, "quête reconnue", "quêtes reconnues")}, rien n'a changé`)}</p></div><button class="l-fermer" data-a="fermer" aria-label="Fermer">${ic("croix")}</button></header><div class="releve">
  ${objets ? `<p class="l-doux">${e(objets)}</p>` : ""}${soucis.map(x => `<p class="alerte">${ic("condition")}${e(x)}</p>`).join("")}
  ${r.suite ? `<p class="alerte">${ic("condition")}La liste de ${e(vendeur(r.suite))} continue plus bas. Descends en jeu et reprends une photo.</p>` : ""}
  ${r.reste ? `<p class="alerte">${ic("condition")}${r.reste.trou ? "Il manque une ligne entre deux photos. Montre celle du milieu et je finis le reste." : `${r.reste.vues} quêtes vues sur ${r.reste.sur} environ. Fais défiler en jeu et montre la suite.`}</p>` : ""}
  ${r.finies.length || pas.length ? `<h3>Finies<small>Touche celle qui ne l'est pas</small></h3><ul class="lignes-releve">${r.finies.map(q => rang(q, "pas-encore", "Finie")).join("")}${pas.map(q => rang(q, "pas-encore", "Pas encore").replace("<li>", `<li class="non">`)).join("")}</ul>` : ""}
  ${r.nouvelles.length ? `<h3>Nouvelles</h3><ul class="lignes-releve neuves">${r.nouvelles.map(q => rang(q, "voir-quete", "Voir")).join("")}</ul>` : ""}
  ${vus.size ? `<h3>Les vendeurs déjà lus</h3><ul class="lus">${donneurs().map(id => `<li class="${vus.has(id) ? "ok" : ""}">${tete(id)}<b>${e(vendeur(id))}</b>${vus.has(id) ? ic("fait") : ""}</li>`).join("")}</ul>${vus.size < donneurs().length ? `<p class="l-doux">Montre les autres à la suite, ils s'ajoutent. Un vendeur où rien n'a changé peut attendre.</p>` : ""}` : ""}
  </div><footer><button class="l-btn" data-a="fermer">Parfait</button><button class="l-lien" data-a="releve-annuler">Tout annuler</button></footer>`, "feuille-releve");
}
// Le seul bouton : il prend la photo que tu viens de copier. Rien à lire ? Il dit comment faire.
async function mettreAJour() {
  try { for (const x of await navigator.clipboard.read()) { const t = x.types.find(t => t.startsWith("image/")); if (t) return void recevoir([await x.getType(t)]); } } catch { /* le navigateur refuse : le mode d'emploi suffit */ }
  const etape = (n, t) => arret("", n, "", "", { plus: `<p>${t}</p>` });
  ouvrir(`<header><h2>Mets ton coffre ou tes quêtes à jour</h2><button class="l-fermer" data-a="fermer" aria-label="Fermer">${ic("croix")}</button></header><div class="lit-capture">${ligne([etape(1, "En jeu, ouvre ton coffre ou <b>Tasks</b>"), etape(2, "Appuie sur " + combo()), etape(3, "Ici, <kbd>Ctrl</kbd> <kbd>V</kbd> et je trie. Autant de photos que tu veux")], "mode-capture")}<p class="l-doux">Pour tes quêtes, laisse « Show completed » décoché.</p>${window.captures ? `<button class="l-bascule bascule" data-a="captures-seules" role="switch" aria-checked="${seules()}"><i class="l-inter"></i><span><b>Lire mes captures toutes seules</b><small>Rien à coller. L'app regarde seulement les images que tu copies, et ne les garde pas.</small></span></button>` : ""}</div><footer><button class="l-btn" data-a="fermer">D'accord</button><button class="l-lien" data-a="choisir-image">Choisir une image</button></footer>`);
}
export const actions = {
  "finir-vite": finirVite, finie: finirVite, monter, "pas-monte": pasMonte,
  "pas-encore": v => { if (suite.pas[v]) delete suite.pas[v]; else suite.pas[v] = 1; appliquer(); rendre(); montrer(); }, "releve-annuler": () => { const s = suite; suite = null; poserCles(s.avant, s.cles); if (s.coffre) S.etat.coffre = s.coffre; S.route = null; maj(); fermer(); rendre(); },
  "mettre-a-jour": mettreAJour,
  "captures-seules": (v, b) => { S.etat.capturesSeules = !seules(); b.setAttribute("aria-checked", S.etat.capturesSeules); maj(); suivre(); },
};
export const seules = () => S.etat.capturesSeules !== false;
export const suivre = () => window.captures?.suivre(seules(), S.etat.touche).catch(() => dire(`<p><b>Je ne vois pas tes captures</b><span>Touche « Mettre à jour » en attendant</span></p>`));
window.captures?.ecouter((x, plein) => { const b = new Blob([x], { type: "image/png" }); if (!essai(b)) recevoir([b], { plein, discret: !plein }); });
