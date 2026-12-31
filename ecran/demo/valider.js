// Mettre tes quêtes à jour sans les cocher : une capture de la page « Tasks » d'un vendeur suffit. À la main : un geste, et un autre pour revenir.
import { e, pl, ic } from "../outils.js"; import * as C from "../cerveau.js"; import { comparer, estRouge, lireNiveaux } from "../releve.js";
import { S, $, obj, objet, tete, vendeur, quete, maj, rendre, ouvrir, fermer, dire } from "./demo.js"; import { coffre, lire as lireCoffre, enAttente } from "./coffre.js"; import { tenue, PIECES } from "./pages.js"; import { nouveautes } from "./pourquoi.js";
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
  const suite = passe.length ? passe.map(id => `${e(vendeur(id))} passe niveau ${nv(id)}`).join(", ") : ouvre.length ? `Ouvre ${ouvre.slice(0, 2).map(x => e(x.nom)).join(" et ")}${ouvre.length > 2 ? ` et ${pl(ouvre.length - 2, "autre")}` : ""}` : seule ? "Elle quitte ta liste" : "Elles quittent ta liste";
  dire(`${l.length ? tete(passe[0] || l[0].vendeur) : ""}<p><b>${seule ? `${e(l[0].nom)}, c'est fini` : `${titre || pl(l.length, "quête")}, c'est rendu`}</b><span>${suite}</span></p>${objets(n.slice(0, 4))}`, () => { annule?.(); remettre(avant); });
}
export function monter(id) {
  const n = nv(id); if (n >= 4) return dire(`${tete(id)}<p><b>${e(vendeur(id))} est au maximum</b><span>Rien de plus à débloquer chez lui</span></p>`); const avant = structuredClone(S.etat);
  const l = suivreTenue(() => { C.passer(S.jeu, S.etat, id, n + 1); S.route = null; maj(); }), vend = nouveautes(id, n + 1, 4); rendre();
  dire(`${tete(id)}<p><b>${e(vendeur(id))} niveau ${n + 1}</b><span>${l.length ? "Ta tenue change" : vend.length ? "Il te vend maintenant" : "Ses quêtes de ce niveau sont ouvertes"}</span></p>${objets(l.length ? l.slice(0, 4) : vend)}`, () => remettre(avant));
}
// ---------- Par capture ----------
let suite = null; // les captures d'une même série s'ajoutent : la comparaison repart toujours de l'état d'avant
const signe = x => JSON.stringify([x.faites, x.vendeurs, x.niveau, x.camp]);
async function lignes(f) {
  const r = await fetch("/api/lire", { method: "POST", headers: { "content-type": f.type }, body: f }); if (!r.ok) throw new Error(await r.text()); const l = await r.json(), b = await createImageBitmap(f), c = new OffscreenCanvas(b.width, b.height).getContext("2d", { willReadFrequently: true }); c.drawImage(b, 0, 0);
  const px = c.getImageData(0, 0, b.width, b.height).data; return { l: l.map(x => ({ ...x, rouge: estRouge(x, px, b.width, b.height) })), haut: b.height, niveaux: lireNiveaux(S.jeu, l, px, b.width) };
}
const utile = p => p.l.some(x => /LOYALTY LEVEL|Show (completed|locked)/i.test(x.t)) || Object.keys(p.niveaux).length >= 5 || p.l.filter(x => /^active/i.test(x.t)).length > 1;
let file = Promise.resolve(); export const lireCaptures = (l, muet = false, plein = false) => file = file.then(() => traiter([...l], muet, plein)).catch(err => { console.warn("Capture :", err); if (plein) rate(); if (!muet) echec("La lecture n'a pas marché. Réessaie."); });
const rate = () => dire(`<p><b>Je n'ai rien reconnu</b><span>Ouvre ton coffre ou tes quêtes en jeu, puis rappuie</span></p>`); // tout l'écran a été pris : c'était sûrement pour l'app
async function traiter(l, muet, plein) {
  if (!muet) ouvrir(`<div class="lit-capture"><i></i><h2>Je lis ta capture</h2><p class="lis">Une ou deux secondes</p></div>`); const pages = []; let dernier;
  for (const f of l) { const p = await lignes(f); dernier = p.l; if (utile(p)) pages.push(p); } if (!pages.length) return muet ? void lireCoffre(l[0], () => (plein || Date.now() - coffre().t < 6e5) && rate(), { seule: true, plein, mots: dernier }) : echec("Je ne reconnais pas la page des quêtes.", l[0]);
  if (!suite || suite.signe !== signe(S.etat) || Date.now() - suite.t > 18e5) suite = { avant: structuredClone(S.etat), pages: [], pas: {} }; suite.pages.push(...pages); appliquer(); if (S.etat.arrivee) { rendre(); return dire(`<p><b>${pl(suite.r.vues, "quête lue", "quêtes lues")}</b><span>Fais défiler en jeu et rappuie, jusqu'en bas</span></p>`); } montrer();
}
function appliquer() {
  const r = comparer(S.jeu, suite.avant, suite.pages, suite.pas); S.etat = structuredClone(suite.avant); S.an = C.analyser(S.jeu, S.etat); suivreTenue(() => { const n = S.etat.neuves; S.etat = r.etat; if (n) S.etat.neuves = n; S.route = null; maj(); }); Object.assign(suite, { r, signe: signe(S.etat), t: Date.now() });
}
const echec = (t, f) => { ouvrir(`<div class="lit-capture"><h2>${e(t)}</h2>${mode()}<div class="gestes">${f ? `<button class="doux" data-a="capture-coffre">C'est mon coffre</button>` : ""}<button class="grand" data-a="fermer">D'accord</button></div></div>`); S.derniere = f; };
export const vuesEnPhoto = () => suite ? suite.r.pages.flatMap(p => [...p.vues].filter(([, rouge]) => !rouge).map(([id]) => id)) : [];
export const mode = () => `<ol class="mode-capture"><li><b>1</b><p>En jeu, ouvre <b>Tasks</b>, sur ton personnage ou chez un vendeur</p></li><li><b>2</b><p>Laisse « Show completed » <b>décoché</b></p></li><li><b>3</b><p><kbd>Impr. écran</kbd> puis ici <kbd>Ctrl</kbd> <kbd>V</kbd>. Garde une quête en commun d'une page à l'autre</p></li></ol>`;
function montrer() {
  const { r } = suite, vus = new Set(r.pages.map(p => p.vendeur).filter(Boolean)), rang = (q, a, mot) => `<li><button data-a="${a}" data-v="${q.id}">${tete(q.vendeur)}<b>${e(q.nom)}</b><span>${mot}</span></button></li>`, pas = Object.keys(suite.pas).map(quete);
  const dit = [r.finies.length && pl(r.finies.length, "quête finie", "quêtes finies"), r.nouvelles.length && pl(r.nouvelles.length, "nouvelle quête", "nouvelles quêtes"), ...r.vendeurs.map(v => `${vendeur(v.id)} niveau ${v.a}`), r.niveau && `toi niveau ${r.niveau}`].filter(Boolean);
  ouvrir(`<div class="releve"><header>${ic("fait")}<div><h2>${dit.length ? "C'est à jour" : "Tout était déjà à jour"}</h2><p>${e(dit.join(", ") || `${pl(r.vues, "quête reconnue", "quêtes reconnues")}, rien n'a changé`)}</p></div></header>
  ${r.suite ? `<p class="alerte">${ic("condition")}La liste de ${e(vendeur(r.suite))} continue plus bas. Descends en jeu et colle une deuxième capture.</p>` : ""}
  ${r.reste ? `<p class="alerte">${ic("condition")}${r.reste.trou ? "Il manque une ligne entre deux captures. Colle celle du milieu et je finis le reste." : `${r.reste.vues} quêtes vues sur ${r.reste.sur} environ. Fais défiler en jeu et colle la suite.`}</p>` : ""}
  ${r.finies.length || pas.length ? `<h3>Finies<small>Touche celle qui ne l'est pas</small></h3><ul class="lignes-releve">${r.finies.map(q => rang(q, "pas-encore", "Finie")).join("")}${pas.map(q => rang(q, "pas-encore", "Pas encore").replace("<li>", `<li class="non">`)).join("")}</ul>` : ""}
  ${r.nouvelles.length ? `<h3>Nouvelles</h3><ul class="lignes-releve neuves">${r.nouvelles.map(q => rang(q, "voir-quete", "Voir")).join("")}</ul>` : ""}
  ${vus.size ? `<h3>Les vendeurs déjà lus</h3><ul class="lus">${donneurs().map(id => `<li class="${vus.has(id) ? "ok" : ""}">${tete(id)}<b>${e(vendeur(id))}</b>${vus.has(id) ? ic("fait") : ""}</li>`).join("")}</ul>${vus.size < donneurs().length ? `<p class="lis">Colle les autres à la suite, ils s'ajoutent. Un vendeur où rien n'a changé peut attendre.</p>` : ""}` : ""}
  <div class="gestes"><button class="grand" data-a="fermer">Parfait</button><button class="lien" data-a="releve-annuler">Tout annuler</button></div></div>`);
}
export const actions = {
  "finir-vite": finirVite, finie: finirVite, monter, "capture-coffre": () => { const f = S.derniere; fermer(); if (f) lireCoffre(f); },
  "pas-encore": v => { if (suite.pas[v]) delete suite.pas[v]; else suite.pas[v] = 1; appliquer(); rendre(); montrer(); }, "releve-annuler": () => { const a = suite.avant; suite = null; remettre(a); },
  "coller-quetes": async () => { try { for (const x of await navigator.clipboard.read()) { const t = x.types.find(t => t.startsWith("image/")); if (t) return lireCaptures([await x.getType(t)]); } } catch { /* le navigateur refuse : le mode d'emploi suffit */ } ouvrir(`<div class="lit-capture"><h2>Mets tes quêtes à jour</h2>${mode()}${window.captures ? `<button class="bascule" data-a="captures-seules" role="switch" aria-checked="${seules()}"><i></i><p><b>Lire mes captures toutes seules</b><span>Tes quêtes ou ton coffre : tu prends la capture en jeu, l'app la lit sans que tu colles rien. Elle regarde seulement les images que tu copies, et ne les garde pas.</span></p></button>` : ""}<div class="gestes"><button class="grand" data-a="fermer">D'accord</button></div></div>`); },
  "captures-seules": (v, b) => { S.etat.capturesSeules = !seules(); b.setAttribute("aria-checked", S.etat.capturesSeules); maj(); suivre(); },
};
const seules = () => S.etat.capturesSeules !== false;
export const suivre = () => window.captures?.suivre(seules()).catch(() => dire(`<p><b>Je ne vois pas tes captures</b><span>Colle-les avec Ctrl + V en attendant</span></p>`));
let recues = 0; // tu vois tout de suite que ta photo est prise, même si trois autres attendent
window.captures?.ecouter((x, plein) => { recues++; const n = recues + enAttente(); if (plein) dire(`<p><b>Photo reçue</b><span>${n > 1 ? `${n} à lire` : "Je la lis"}</span></p>`); lireCaptures([new Blob([x], { type: "image/png" })], true, plein).finally(() => recues--); });
