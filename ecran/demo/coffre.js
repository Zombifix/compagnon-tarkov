// Ton coffre, vu sur ta capture : c'est toi qui la prends et qui la colles. Le cercle, le butin et la planque s'en servent.
import { e, pl } from "../outils.js"; import { S, obj, objet, besoins, maj, rendre, dire } from "./demo.js"; import { recevoir } from "./valider.js"; import { dite } from "./touche.js"; import { compte } from "./tri.js"; import { aTroquer } from "./pages.js"; import { ajouter, auCoffre, bouts, debut, decaler, duJeu, manque, nommee, placer, raccorder, rangsLus, soigner, suivre, pareils, titrer, voile, FRAIS, LARGE } from "./captures.js"; import { manquantes } from "./caisses.js";
let vues = new Map();
export const coffre = () => S.etat.coffre ||= { l: {}, doute: [], ex: false, t: 0 }, combien = id => coffre().l[id] || 0;
// Un exemplaire acheté ne vaut rien pour une quête qui le veut trouvé en raid.
export const trouves = id => Math.max(0, combien(id) - (coffre().cases || []).filter(c => c.id === id && c.fir === false).length), ilManque = (n, nFir, ai, aiRaid) => Math.max(0, n - ai, nFir - aiRaid);
const compter = () => { const c = coffre(), d = {}; c.l = {}; for (const x of c.cases) if (x.doute) d[x.doute] = (d[x.doute] || 0) + 1; else c.l[x.id] = (c.l[x.id] || 0) + 1; c.doute = Object.entries(d).map(([k, n]) => ({ k, choix: k.split(","), n })); };
// Au démarrage : les fausses caisses d'un ancien relevé s'en vont, et les questions qui ne changent rien aussi.
export const reparer = () => { const c = S.etat.coffre; if (c?.relu && !c.serie) { c.relu.d = debut(c.cases, c.relu.d || c.relu.t); c.relu.vues = rangsLus(c.cases, c.relu); } // relecture commencée avant que les premières photos comptent
  if (!c?.cases) return; for (const x of c.cases) if (x.doute && sansEnjeu(x.doute.split(","))) delete x.doute;
  const l = soigner(c.cases, c.titres, c.noms); if (l) { c.cases = l; for (const p of Object.keys(c.titres)) if (duJeu(c.titres[p])) delete c.titres[p]; } compter(); };
const enVente = l => l.find(id => objet(id).p) || l[0]; // deux objets identiques à l'œil : celui qui se ramasse vraiment
// On ne te demande « c'est lequel ? » que si la réponse change ce que tu fais : une clé, un objet qu'une quête, ta planque ou un échange attend, un vrai écart de prix.
const SANS_ENJEU = ["armes", "munitions", "pieces", "protection"], attendu = id => besoins(id).tous.some(b => compte(id, b)) || aTroquer(id).length;
const sansEnjeu = l => l.every(id => SANS_ENJEU.includes(objet(id).f)) || !l.some(id => objet(id).f === "cles" || attendu(id)) && Math.max(...l.map(id => objet(id).p)) - Math.min(...l.map(id => objet(id).p)) < 1e4;
// Les boîtes rangées dans ton coffre, avec l'étiquette que tu leur as donnée, face à celles que tu as ouvertes.
// Sous douze cases, une petite boîte vide ne se reconnaît pas ouverte : la réclamer n'aurait pas de fin.
export const estCaisse = id => S.K.caisses.some(([k, places]) => k === id && places >= 12);
export const boites = () => (coffre().cases || []).filter(x => x.coffre && !x.doute && estCaisse(x.id)).map(x => ({ id: x.id, c: objet(x.id).c, tag: x.tag }));
export const absentes = () => { const c = coffre(), T = c.titres || {}, N = c.noms || {}; return c.ex ? [] : manquantes(boites(), [...new Set((c.cases || []).filter(x => !x.coffre).map(x => x.p || 0))].map(p => [N[p], T[p]].filter(Boolean)).filter(l => l.length).concat((c.ouvertes || []).map(n => [n]))); };
export const nomAbsente = x => x.tags.length === x.n ? x.tags : [x.sur > 1 ? `${x.n} ${x.c} sur ${x.sur}` : x.c];
// « lu » : ce que l'image montre (coffre, petites grilles, cases vides ou cachées) et ses mots. Rend le nom des caisses reconnues, le nombre de grilles laissées de côté et ce qu'une fenêtre cache.
export function ranger(l, vu, lu = {}) { const t = Date.now();
  for (const x of l) if (!x.sur && sansEnjeu(x.choix)) Object.assign(x, { sur: true, pareils: [x.choix[0]] });
  const vues1 = [], caches = [], c = coffre(), place = x => `${x.col}|${x.rang}|${x.id}`, avant = new Map((c.cases || []).filter(x => x.tag).map(x => [place(x), x.tag])), tags = [...new Set([...l.filter(x => x.tag).map(x => x.tag), ...avant.values()])], genres = [...new Set(S.K.caisses.map(([id]) => objet(id).c))], T = c.titres ||= {}, mots = (lu.mots || []).map(m => m.map(([s, x, y, w, h]) => [s, x * lu.z, y * lu.z, w * lu.z, h * lu.z])); let perdues = 0, n = 0; if (c.ex || !c.cases) { c.cases = []; vues = new Map(); }
  // Une barre qui annonce un coffre bien plus petit que le tien n'est pas la sienne : c'est le bord d'une fenêtre. Ses objets redeviennent une caisse.
  const faux = vu && c.relu && vu.rangs < c.relu.sur * .6, V = new Map((lu.vus || []).map(v => [v.grille, v])); if (faux) { const g = l.filter(x => x.coffre), dc = -Math.min(...g.map(x => x.col)), dr = -Math.min(...g.map(x => x.rang)); vu = null; for (const x of g) { delete x.coffre; x.col += dc; x.rang += dr; } if (g.length) V.set(g[0].grille, decaler(V.get(g[0].grille), dc, dr)); }
  const nom = g => g.length && !g[0].coffre && lu.pas ? titrer(g, mots, lu.pas, [...l, ...lu.petites || []], lu.petites?.includes(g[0]) || g.nue ? 3 : 20, tags, genres) : null, G = [...Map.groupBy(l, x => x.grille || 0).values(), ...[...Map.groupBy(lu.petites || [], x => x.grille).values()].filter(nom), ...(lu.nues || []).map(o => Object.assign([o], { nue: o })).filter(nom)]; if (vu && !G.some(g => g[0].coffre)) G.push([]); // un bout de coffre vide compte aussi
  for (const g0 of G) { const N = nom(g0), g = g0.nue ? g0.nue.l : g0, page = g.map(x => { const k = x.sur ? undefined : x.choix.join(); if (x.vue) vues.set(k, URL.createObjectURL(x.vue)); return { id: x.sur ? enVente(x.pareils) : x.choix[0], doute: k, col: x.col + (N?.dc || 0), rang: x.rang + (N?.dr || 0), w: x.sw, h: x.sh, fir: x.fir, quete: x.quete || undefined, lu: t }; }).map((p, i) => { const tag = g[i].tag ?? avant.get(place(p)); return tag ? { ...p, tag } : p; }), v = g.length ? g[0].coffre : g0.nue ? null : vu;
    const brut = V.get((g0[0] || {}).grille ?? 0) || null, vus = N ? decaler(brut, N.dc, N.dr) : brut;
    if (!v && !N && Math.max(...page.map(x => x.col + x.w)) > LARGE) { perdues++; continue; }
    // Où une fenêtre cache la caisse « p », une fois la photo rangée : la page a pu glisser de quelques cases.
    const masque = (p, T0) => { if (!vus) return; const P = c.cases.filter(x => (x.p || 0) === p), a = P.find(x => x.lu === t), d = a && page.length ? [a.col - page[0].col, a.rang - page[0].rang] : [0, 0], w = decaler(vus, ...d), dans = w.vides.filter(([x, y]) => x >= 0 && y >= 0 && x < LARGE), L = Math.max(...P.map(x => x.col + x.w), ...dans.map(x => x[0] + 1)), H = Math.max(...P.map(x => x.rang + x.h), ...dans.map(x => x[1] + 1)), m = voile(P.filter(x => x.lu === t), { ...w, bas: w.bas + d[1] }, [L, 0, H]); if (m) caches.push({ nom: T0, ou: m.ou }); };
    const la = !v && page.length && auCoffre(c.cases, N ? page.map(x => ({ ...x, col: x.col - N.dc, rang: x.rang - N.dr })) : page, brut); if (la) { c.cases = la; if (c.relu) c.relu.vues = rangsLus(la, c.relu); n += g.length; vues1.push("Coffre"); continue; }
    if (N) { const B = boites(), genre = N.genre || B.find(b => b.tag && pareils(b.tag, N.titre))?.c || "", siens = B.filter(b => b.c === genre), noms = siens.flatMap(b => b.tag || []), pages = f => Object.keys(T).filter(p => f(T[p])).length, su = !relecture() && c.relu, montre = pages(n => noms.some(x => pareils(n, x))); // « montre » : la fenêtre du jeu affiche bien tes étiquettes
      const max = N.tag ? Math.max(1, noms.filter(x => pareils(x, N.titre)).length) : su ? siens.length - (montre ? noms.length : 0) : 0, r = nommee(c.cases, page.filter(x => x.col + x.w <= LARGE), N.titre, T, t, vus, max, N.tag ? genre : "", su && siens.length && pages(n => pareils(n, genre)) + montre >= siens.length); if (!r) { caches.push({ nom: N.titre, dit: `Deux caisses s'appellent ${N.titre} et celle-ci est vide. Montre d'abord l'autre, puis celle-ci.` }); vues1.push(N.titre); continue; } c.cases = r.cases; T[r.p] = N.titre; c.ouvertes = (c.ouvertes || []).filter(x => !pareils(x, N.titre)).concat(r.cases.some(x => (x.p || 0) === r.p) ? [] : N.titre); vues1.push(N.titre); /* ouverte et vide : vue quand même */ n += g.length; masque(r.p, N.titre); continue; }
    if (!v) { const connue = raccorder(c.cases, page, vus, x => T[x.p || 0] && !x.coffre && !c.cases.some(y => y.p === x.p && y.lu === t)); if (connue) { c.cases = connue; const p = connue.at(-1).p; vues1.push(T[p]); n += g.length; masque(p, T[p]); continue; }
      const large = Math.max(...page.map(x => x.col + x.w)), bout = page.some(x => !x.doute && objet(x.id).t.includes("common-container")) || mots.length && large > 6 && large < 11 && Math.max(...page.map(x => x.rang + x.h)) > 7; // sans nom ni barre, si grand : un bout du coffre
      if (bout) for (const x of page) x.bout = 1; const r = ajouter(c.cases, page, !lu.plein, true, vus); if (r) { c.cases = r; n += g.length; if (bout) vues1.push("Coffre"); } else perdues++; continue; } // tout l'écran, et pas de nom : c'est ton sac, ou le coffre sans sa barre
    const m = vus && voile(page, vus, [10, v.luDe, v.luA]); if (m) { caches.push({ nom: "", ou: m.ou }); v.cachees = [...Map.groupBy(m.cases, x => x[1])].filter(([, x]) => x.length > 3).map(([y]) => y); }
    vues1.push("Coffre"); n += g.length; const r = placer(c.cases, page, { ...v, vu: vus }, t, T); c.cases = r.cases; if (c.relu && t - c.relu.t > FRAIS) delete c.relu; c.serie = suivre(c.serie, v, t); if (r.pareil && !c.relu) continue; // rien n'a bougé : pas besoin de tout relire
    c.relu = { t, d: c.relu?.d || c.serie.d, sur: v.rangs, vues: [...c.relu?.vues || [], ...c.serie.vues] }; c.relu.vues = rangsLus(c.cases, c.relu); if (!relecture()) { const k = new Set(bouts(c.cases, T).map(([p]) => p)); c.cases = c.cases.filter(x => !k.has(x.p || 0)); } // tout est relu : les morceaux à part feraient double
  }
  Object.assign(c, { ex: false, t: Date.now() }); delete c.derniere; const la = new Set(c.cases.map(x => String(x.p || 0))); for (const o of [T, c.noms || {}]) for (const k of Object.keys(o)) if (/^\d+$/.test(k) && !la.has(k)) delete o[k]; compter(); return { n, noms: [...new Set(vues1)], perdues, caches };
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
const reponses = new Map(); let numero = 0;
const ouvriers = []; // deux photos lues à la fois, pas plus : le jeu tourne à côté
function ouvrir() {
  const o = { w: new Worker("lecture.js", { type: "module" }), n: 0 }; ouvriers.push(o);
  o.w.onmessage = ({ data }) => { o.n--; reponses.get(data.n)?.ok(data); reponses.delete(data.n); };
  o.w.onerror = () => { ouvriers.splice(ouvriers.indexOf(o), 1); for (const [n, r] of reponses) if (r.o === o) { r.ok({ erreur: "elle n'a pas démarré, réessaie" }); reponses.delete(n); } };
  return o;
}
export const analyser = f => new Promise(ok => { const n = ++numero, libre = ouvriers.find(o => !o.n), o = libre || (ouvriers.length < 2 ? ouvrir() : ouvriers.reduce((a, b) => b.n < a.n ? b : a)); o.n++; reponses.set(n, { ok, o }); o.w.postMessage({ f, n }); });
// Une photo lue : ses objets rejoignent ton coffre. Rend ce qu'elle a montré, ou l'erreur à dire.
export function poser(data, mots, plein) {
  const r = ranger(data.l, data.coffre, { ...data, plein, mots }); S.caseCoffre = null; maj();
  return r.n || r.noms.length ? r : { ...r, erreur: "Je ne vois ni le nom de la caisse, ni la barre du coffre. Écarte ce qui les cache et reprends la photo." };
}
// Le bandeau commun : coller, déposer ou choisir une image.
export function bandeau(cercle) {
  const c = coffre(), n = Object.values(c.l).reduce((s, x) => s + x, 0), L = S.lecture || {};
  return `<div class="depot ${c.ex || !n ? "vide" : ""}"><div class="depot-dit">${L.cours ? `<b>Je lis ta capture</b><span>Quelques secondes</span>` : c.ex || !n ? `<b>${c.ex && !cercle ? "Ceci est un coffre d'exemple" : "Montre-moi ton coffre"}</b><span>En jeu, ouvre ton coffre et appuie sur ${dite()}. Puis touche « Mettre à jour ».</span>` : `<b>${pl(n, "objet", "objets")}</b><span>Une autre caisse ? Prends-la en photo.</span>`}</div>
  <div class="l-actes"><button class="${!cercle && (c.ex || !n) ? "l-btn" : "l-btn l-second"}" data-a="mettre-a-jour" ${L.cours ? "disabled" : ""}>Mettre à jour</button><button class="l-lien" data-a="choisir-image">Choisir une image</button>${!c.ex && n ? `<button class="l-lien" data-a="coffre-vide">Tout effacer</button>` : ""}</div></div>`;
}
export function doutes() { // ce dont je ne suis pas sûr : tu touches le bon
  const l = coffre().doute; if (!l.length || coffre().ex) return ""; const d = l[0], v = vues.get(d.k);
  return `<div class="doute"><p><b>C'est lequel ?</b><span>${l.length > 1 ? `Encore ${l.length}` : "Le dernier"}</span></p>${v ? `<img src="${v}" alt="Ta capture">` : ""}<ul>${d.choix.map(id => `<li><button data-a="doute" data-v="${id}">${obj(id)}<b>${e(objet(id).c)}</b></button></li>`).join("")}</ul><button class="l-lien" data-a="doute" data-v="">Aucun</button></div>`;
}
export const actions = {
  "choisir-image": () => Object.assign(document.createElement("input"), { type: "file", accept: "image/*", multiple: true, onchange() { recevoir(this.files); } }).click(), "coffre-vide": () => { const avant = S.etat.coffre; S.etat.coffre = { l: {}, doute: [], cases: [], ex: false, t: 0 }; S.lecture = null; S.caseCoffre = null; vues = new Map(); maj(); rendre(); dire("Coffre effacé", () => { S.etat.coffre = avant; maj(); rendre(); }); },
  doute: v => { repondre(coffre().doute[0].k, v); maj(); rendre(); }, "doute-case": v => { const [k, id] = v.split("|"); repondre(k, id); S.caseCoffre = null; maj(); rendre(); }, "coffre-moins": v => { const l = coffre().l; if (--l[v] <= 0) delete l[v]; const c = coffre(), i = (c.cases || []).findIndex(x => x.id === v && !x.doute); if (i >= 0) c.cases.splice(i, 1); maj(); rendre(); },
};
export function ecouter() { // une image collée ou déposée, où que tu sois : l'app voit seule si c'est tes quêtes ou ton coffre
  document.addEventListener("paste", ev => { const l = [...ev.clipboardData?.files || []].filter(f => f.type.startsWith("image/")); if (l.length) { ev.preventDefault(); recevoir(l); } });
  document.addEventListener("dragover", ev => ev.preventDefault()); document.addEventListener("drop", ev => { ev.preventDefault(); if (ev.dataTransfer?.files.length) recevoir(ev.dataTransfer.files); });
}
