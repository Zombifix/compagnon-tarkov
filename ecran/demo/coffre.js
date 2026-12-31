// Ton coffre, vu sur ta capture : c'est toi qui la prends et qui la colles. Le cercle, le butin et la planque s'en servent.
import { e, pl } from "../outils.js"; import { S, $, obj, objet, maj, rendre, aller, dire } from "./demo.js"; import { lireCaptures } from "./valider.js"; import { ajouter, auCoffre, bouts, debut, duJeu, manque, nommee, placer, rangsLus, soigner, suivre, titrer, FRAIS, LARGE } from "./captures.js";
let vues = new Map();
export const coffre = () => S.etat.coffre ||= { l: {}, doute: [], ex: false, t: 0 }, combien = id => coffre().l[id] || 0;
const compter = () => { const c = coffre(), d = {}; c.l = {}; for (const x of c.cases) if (x.doute) d[x.doute] = (d[x.doute] || 0) + 1; else c.l[x.id] = (c.l[x.id] || 0) + 1; c.doute = Object.entries(d).map(([k, n]) => ({ k, choix: k.split(","), n })); };
// Au démarrage : les fausses caisses d'un ancien relevé s'en vont.
export const reparer = () => { const c = S.etat.coffre; if (c?.relu && !c.serie) { c.relu.d = debut(c.cases, c.relu.d || c.relu.t); c.relu.vues = rangsLus(c.cases, c.relu); } // relecture commencée avant que les premières photos comptent
  const l = c?.cases && soigner(c.cases, c.titres, c.noms); if (!l) return; c.cases = l; for (const p of Object.keys(c.titres)) if (duJeu(c.titres[p])) delete c.titres[p]; compter(); };
const enVente = l => l.find(id => objet(id).p) || l[0]; // deux objets identiques à l'œil : celui qui se ramasse vraiment
const SANS_ENJEU = ["armes", "munitions", "pieces", "protection"]; // une couleur de casque ou un calibre ne change pas la réponse : on ne te demande rien
// « lu » : ce que l'image montre (coffre, petites grilles) et ses mots. Rend le nom des caisses reconnues et le nombre de grilles laissées de côté.
export function ranger(l, vu, lu = {}) { const t = Date.now();
  for (const x of l) if (!x.sur && x.choix.every(id => SANS_ENJEU.includes(objet(id).f))) Object.assign(x, { sur: true, pareils: [x.choix[0]] });
  const vues1 = [], c = coffre(), T = c.titres ||= {}, mots = (lu.mots || []).map(m => m.map(([s, x, y, w, h]) => [s, x * lu.z, y * lu.z, w * lu.z, h * lu.z])); let perdues = 0, n = 0; if (c.ex || !c.cases) { c.cases = []; vues = new Map(); }
  const nom = g => g.length && !g[0].coffre && lu.pas ? titrer(g, mots, lu.pas, [...l, ...lu.petites || []], lu.petites?.includes(g[0]) ? 3 : 20) : null, G = [...Map.groupBy(l, x => x.grille || 0).values(), ...[...Map.groupBy(lu.petites || [], x => x.grille).values()].filter(nom)]; if (vu && !G.some(g => g[0].coffre)) G.push([]); // un bout de coffre vide compte aussi
  for (const g of G) { const N = nom(g), page = g.map(x => { const k = x.sur ? undefined : x.choix.join(); if (x.vue) vues.set(k, URL.createObjectURL(x.vue)); return { id: x.sur ? enVente(x.pareils) : x.choix[0], doute: k, col: x.col + (N?.dc || 0), rang: x.rang + (N?.dr || 0), w: x.sw, h: x.sh, fir: x.fir, quete: x.quete || undefined, lu: t }; }), v = g.length ? g[0].coffre : vu;
    if (!v && !N && Math.max(...page.map(x => x.col + x.w)) > LARGE) { perdues++; continue; }
    const la = !v && auCoffre(c.cases, N ? page.map(x => ({ ...x, col: x.col - N.dc, rang: x.rang - N.dr })) : page); if (la) { c.cases = la; if (c.relu) c.relu.vues = rangsLus(la, c.relu); n += g.length; vues1.push("Coffre"); continue; }
    if (N) { const bas = Math.floor((lu.haut - g[0].y) / lu.pas + .1) + page[0].rang, r = nommee(c.cases, page.filter(x => x.col + x.w <= LARGE), N.titre, T, t, bas); c.cases = r.cases; T[r.p] = N.titre; vues1.push(N.titre); n += g.length; continue; }
    if (!v) { const large = Math.max(...page.map(x => x.col + x.w)), bout = page.some(x => !x.doute && objet(x.id).t.includes("common-container")) || mots.length && large > 6 && large < 11 && Math.max(...page.map(x => x.rang + x.h)) > 7; // sans nom ni barre, si grand : un bout du coffre
      if (bout) for (const x of page) x.bout = 1; const r = ajouter(c.cases, page, !lu.plein); if (r) { c.cases = r; n += g.length; if (bout) vues1.push("Coffre"); } else perdues++; continue; } // tout l'écran, et pas de nom : c'est ton sac, ou le coffre sans sa barre
    vues1.push("Coffre"); n += g.length; const r = placer(c.cases, page, v, t, T); c.cases = r.cases; if (c.relu && t - c.relu.t > FRAIS) delete c.relu; c.serie = suivre(c.serie, v, t); if (r.pareil && !c.relu) continue; // rien n'a bougé : pas besoin de tout relire
    c.relu = { t, d: c.relu?.d || c.serie.d, sur: v.rangs, vues: [...c.relu?.vues || [], ...c.serie.vues] }; c.relu.vues = rangsLus(c.cases, c.relu); if (!relecture()) { const k = new Set(bouts(c.cases, T).map(([p]) => p)); c.cases = c.cases.filter(x => !k.has(x.p || 0)); } // tout est relu : les morceaux à part feraient double
  }
  Object.assign(c, { ex: false, t: Date.now() }); delete c.derniere; const la = new Set(c.cases.map(x => String(x.p || 0))); for (const o of [T, c.noms || {}]) for (const k of Object.keys(o)) if (/^\d+$/.test(k) && !la.has(k)) delete o[k]; compter(); return { n, noms: [...new Set(vues1)], perdues };
}
export function retirer(l) { const c = coffre(); c.cases = c.cases.filter(x => !l.some(y => y.id === x.id && y.col === x.col && y.rang === x.rang && (y.p || 0) === (x.p || 0))); compter(); }
export const replacer = l => { coffre().cases.push(...l); compter(); };
export const vueDoute = k => vues.get(k);
const repondre = (k, id) => { const c = coffre(); c.cases = c.cases.filter(x => x.doute !== k || id).map(x => x.doute === k ? { ...x, id, doute: undefined } : x); compter(); };
// Vert ou orange : ce morceau du coffre ou cette caisse vient-il d'être relu ? Une soirée, pas plus : après, tu as sûrement bougé des choses.
const SOIREE = 144e5; export const frais = c => c.lu > Date.now() - SOIREE && !(c.coffre && relecture() && c.lu < (coffre().relu.d || coffre().relu.t - FRAIS));
// Tu as trié ou vendu : l'app relit tout le coffre, et dit s'il en reste.
export const relecture = () => { const r = coffre().relu; return !r || !manque(r) ? "" : `${Math.round(r.vues.length / r.sur * 100)} %`; };
export const morceau = () => manque(coffre().relu);
const suite = () => relecture() ? `Coffre relu à ${relecture()}. Montre ${morceau()} et rappuie.` : "Ton coffre est à jour";
// Les photos attendent leur tour : tu peux aller plus vite que la lecture. « sinon » : ce n'était pas un coffre. « seule » : prise en jeu, l'app reste sur la page où tu es.
let tour = Promise.resolve(), attend = 0, numero = 0; const reponses = new Map();
const ouvriers = []; // deux photos lues à la fois, pas plus : le jeu tourne à côté
function ouvrir() {
  const o = { w: new Worker("lecture.js", { type: "module" }), n: 0 }; ouvriers.push(o);
  o.w.onmessage = ({ data }) => { o.n--; reponses.get(data.n)?.ok(data); reponses.delete(data.n); };
  o.w.onerror = () => { ouvriers.splice(ouvriers.indexOf(o), 1); for (const [n, r] of reponses) if (r.o === o) { r.ok({ erreur: "elle n'a pas démarré, réessaie" }); reponses.delete(n); } };
  return o;
}
const analyser = f => new Promise(ok => { const n = ++numero, libre = ouvriers.find(o => !o.n), o = libre || (ouvriers.length < 2 ? ouvrir() : ouvriers.reduce((a, b) => b.n < a.n ? b : a)); o.n++; reponses.set(n, { ok, o }); o.w.postMessage({ f, n }); });
const lesMots = async f => { try { const r = await fetch("/api/lire", { method: "POST", headers: { "content-type": f.type }, body: f }); return r.ok ? await r.json() : []; } catch { return []; } }; // sans les mots, la caisse n'a pas de nom mais se lit quand même
export function lire(f, sinon, { seule, mots, plein } = {}) {
  if (!f?.type?.startsWith("image/")) { S.lecture = { erreur: "Ce n'est pas une image." }; rendre(); return Promise.resolve(false); }
  attend++; S.lecture = { cours: true }; rendre(); const pret = Promise.all([analyser(f), mots || lesMots(f)]);
  return tour = tour.then(async () => {
    const [data, lignes] = await pret, reste = --attend; S.lecture = reste ? { cours: true } : null;
    if (sinon && (data.erreur || data.l.length < 6 && !data.coffre && !data.petites.length)) { rendre(); sinon(); return false; }
    const avant = structuredClone(S.etat.coffre), r = data.erreur ? null : ranger(data.l, data.coffre, { ...data, plein, mots: lignes.map(x => x.m || []) }), rien = r && !r.n && !r.noms.length;
    if (!r || rien) S.lecture = { cours: !!reste, erreur: r ? r.perdues ? "Je ne vois ni le nom de la caisse, ni la barre du coffre. Écarte ce qui les cache et reprends la photo." : "Je ne vois pas de grille d'objets. Prends tout l'écran, coffre ouvert." : `Lecture impossible : ${data.erreur}.` }; else S.lecture = { ...S.lecture, n: r.n };
    S.caseCoffre = null; maj();
    if (seule) { rendre(); dire(rien || !r ? `<p><b>Photo pas comptée</b><span>${e(S.lecture.erreur)}</span></p>` : `<p><b>${e(r.noms.join(", ") || "Caisse")} : ${pl(r.n, "objet lu", "objets lus")}</b><span>${reste ? `Encore ${pl(reste, "photo")} à lire` : suite()}</span></p>`, rien || !r ? undefined : () => { S.etat.coffre = avant; S.lecture = null; maj(); rendre(); }); }
    else if (!reste && r && sinon) aller("butin", { tri: "coffre" }); else rendre();
    return true;
  }).catch(err => { console.warn("Coffre :", err); S.lecture = { erreur: "La lecture n'a pas marché. Réessaie." }; rendre(); return false; });
}
export const enAttente = () => attend;
// Le bandeau commun : coller, déposer ou choisir une image.
export function bandeau(cercle) {
  const c = coffre(), n = Object.values(c.l).reduce((s, x) => s + x, 0), L = S.lecture || {};
  return `<div class="depot ${c.ex || !n ? "vide" : ""}"><div class="depot-dit">${L.cours ? `<b>Je lis ta capture</b><span>Quelques secondes</span>` : L.erreur ? `<b class="rouge">${e(L.erreur)}</b><span>Ouvre ton coffre en jeu, puis Win + Maj + S</span>` : c.ex || !n ? `<b>${c.ex && !cercle ? "Ceci est un coffre d'exemple" : "Montre-moi ton coffre"}</b><span>En jeu, ouvre ton coffre et fais Win + Maj + S. Puis colle ici.</span>` : `<b>${pl(n, "objet", "objets")}</b><span>Une autre caisse ? Colle-la.</span>`}</div>
  <button class="${c.ex || !n || cercle ? "grand" : "doux"}" data-a="coller" ${L.cours ? "disabled" : ""}>${c.ex || !n ? "Coller ma capture" : "Coller une capture"}</button><button class="doux" data-a="choisir-image">Choisir une image</button>${!c.ex && n ? `<button class="lien" data-a="coffre-vide">Tout effacer</button>` : ""}<input type="file" id="image-coffre" accept="image/*" multiple hidden></div>`;
}
export function doutes() { // ce dont je ne suis pas sûr : tu touches le bon
  const l = coffre().doute; if (!l.length || coffre().ex) return ""; const d = l[0], v = vues.get(d.k);
  return `<div class="doute"><p><b>C'est lequel ?</b><span>${l.length > 1 ? `Encore ${l.length}` : "Le dernier"}</span></p>${v ? `<img src="${v}" alt="Ta capture">` : ""}<ul>${d.choix.map(id => `<li><button data-a="doute" data-v="${id}">${obj(id)}<b>${e(objet(id).c)}</b></button></li>`).join("")}</ul><button class="doux" data-a="doute" data-v="">Aucun</button></div>`;
}
export const actions = {
  coller: async () => { try { for (const x of await navigator.clipboard.read()) { const t = x.types.find(t => t.startsWith("image/")); if (t) return lire(await x.getType(t)); } S.lecture = { erreur: "Pas d'image à coller." }; } catch { S.lecture = { erreur: "Appuie sur Ctrl + V pour coller." }; } rendre(); },
  "choisir-image": () => $("#image-coffre")?.click(), "coffre-vide": () => { const avant = S.etat.coffre; S.etat.coffre = { l: {}, doute: [], cases: [], ex: false, t: 0 }; S.lecture = null; S.caseCoffre = null; vues = new Map(); maj(); rendre(); dire("Coffre effacé", () => { S.etat.coffre = avant; maj(); rendre(); }); },
  doute: v => { repondre(coffre().doute[0].k, v); maj(); rendre(); }, "doute-case": v => { const [k, id] = v.split("|"); repondre(k, id); S.caseCoffre = null; maj(); rendre(); }, "coffre-moins": v => { const l = coffre().l; if (--l[v] <= 0) delete l[v]; const c = coffre(), i = (c.cases || []).findIndex(x => x.id === v && !x.doute); if (i >= 0) c.cases.splice(i, 1); maj(); rendre(); },
};
export function ecouter() { // sur les quêtes, une image est ta page de quêtes. Partout ailleurs j'y cherche d'abord un coffre.
  const ici = (l, coffreSur) => { if (S.page === "quetes" && !coffreSur) return lireCaptures(l); const la = coffreSur || S.page === "butin" || S.page === "planque"; lire(l[0], la ? null : () => lireCaptures(l)).then(oui => oui && l.slice(1).forEach(f => lire(f))); };
  document.addEventListener("paste", ev => { const l = [...ev.clipboardData?.files || []].filter(f => f.type.startsWith("image/")); if (l.length) { ev.preventDefault(); ici(l); } });
  document.addEventListener("dragover", ev => ev.preventDefault()); document.addEventListener("drop", ev => { ev.preventDefault(); const l = [...ev.dataTransfer?.files || []].filter(f => f.type.startsWith("image/")); if (l.length) ici(l); });
  document.addEventListener("change", ev => { if (ev.target.id === "image-coffre" && ev.target.files[0]) ici([...ev.target.files], true); });
}
