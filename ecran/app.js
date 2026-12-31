// Le fil de l'app : où on en est, ce que chaque bouton change, et ce que la carte doit montrer.
import { e, ic, img, pl, u, chargerPictos } from "./outils.js";
import * as C from "./cerveau.js"; import * as Plan from "./plan.js"; import * as V from "./vues.js"; import { Scene } from "./scene.js";
const $ = s => document.querySelector(s), corps = document.body;
const S = { jeu: null, etat: null, an: null, lieu: "raid", phase: "vue", carte: null, tour: null, trajets: [], etape: 0, depart: null, sortie: null, tout: false, sortieVue: null, bilan: null, duree: 120, quete: null, cle: null, boss: null, filtre: { statut: "ouverte", texte: "", carte: "" } };
const memo = f => { let k, v; return () => { const n = S.version + "|" + S.duree; if (k !== n) { k = n; v = f(); } return v; }; };
S.version = 0; S.prog = memo(() => C.programme(S.jeu, S.etat, S.duree)); S.bilanCles = memo(() => C.bilanCles(S.jeu, S.etat, S.an));
let scene, passe = [], ecriture = null;

// ---------- Mémoire ----------
async function ecrireEtat() {
  try { const r = await fetch("/api/etat", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(S.etat) }); if (!r.ok) throw 0; }
  catch { dire("Ta progression n'est pas enregistrée. Je réessaie."); clearTimeout(ecriture); ecriture = setTimeout(ecrireEtat, 5000); }
}
const noter = () => { S.version++; S.an = C.analyser(S.jeu, S.etat); clearTimeout(ecriture); ecriture = setTimeout(ecrireEtat, 250); };
function changer(f, mot) { passe.push(structuredClone(S.etat)); passe = passe.slice(-30); f(S.etat); noter(); if (!S.etat.raid) router(); rendre(); if (mot) dire(mot, true); } // tout changement passe ici, et peut s'annuler
const raid = f => { f(S.etat.raid); noter(); }; // pendant le raid, la route ne bouge pas sous tes yeux
let motFin; function dire(t, retour) { const m = $("#mot"); m.innerHTML = `<span>${e(t)}</span>${retour ? '<button data-a="annuler">Annuler</button>' : ""}`; m.classList.add("la"); clearTimeout(motFin); motFin = setTimeout(() => m.classList.remove("la"), 6000); }

// ---------- Route ----------
function router() { S.tour = C.tournee(S.jeu, S.etat, S.carte, { depart: S.depart, sortie: S.sortie, an: S.an }); tracer(); }
function tracer() { // les chemins arrivent un par un, la carte se complète au fur et à mesure
  const t = S.tour, pts = [S.depart, ...t.arrets, t.sortie], l = pts.slice(1).map(() => null); S.trajets = l;
  pts.slice(1).forEach((b, i) => { const a = pts[i]; if (a && b) Plan.chemin(S.carte, a, b).then(r => { if (S.trajets !== l) return; l[i] = r; clearTimeout(tracer.t); tracer.t = setTimeout(rendre, 30); }); });
}
function choisirCarte(id) { S.carte = S.jeu.cartes.find(c => c.id === id) || S.jeu.cartes[0]; S.depart = S.sortie = S.sortieVue = null; S.tout = false; S.phase = "vue"; router(); }
function avancer(d) {
  const faits = S.etat.raid.faits, n = S.tour.arrets.length, fini = a => a.taches.length && a.taches.every(t => faits[t.o.id]); let i = S.etape + d;
  if (d > 0) while (i < n && fini(S.tour.arrets[i])) i++; // objet déjà trouvé ailleurs : on saute l'arrêt
  S.etape = Math.max(0, Math.min(n, i)); raid(r => { r.etape = S.etape; }); rendre();
}
function finRaid(issue) {
  const perdus = new Set(["findQuestItem", "findItem", "extract"]), taches = [...new Map([...S.tour.arrets.flatMap(a => a.taches), ...S.tour.enRoute].map(t => [t.o.id, t])).values()], coches = {};
  for (const t of taches) if (S.etat.raid.faits[t.o.id] && !(issue === "mort" && perdus.has(t.o.type))) coches[t.o.id] = true;
  S.bilan = { issue, pas: issue === "mort" ? "lieu" : "liste", taches: taches.sort((a, b) => !!coches[b.o.id] - !!coches[a.o.id]), coches, cause: null, ou: null }; S.tout = false; rendre();
}
function valider() {
  const x = S.bilan, avant = new Set(S.jeu.quetes.filter(q => S.an.statut[q.id] === "ouverte").map(q => q.id)), fait = Object.keys(x.coches).filter(k => x.coches[k]); let finies = [];
  S.bilan = null; S.phase = "vue"; S.depart = S.sortie = null;
  changer(t => { fait.forEach(id => { t.objectifs[id] = true; });
    finies = [...new Set(x.taches.map(y => y.q))].filter(q => !t.faites[q.id] && q.objectifs.every(o => o.opt || t.objectifs[o.id])); finies.forEach(q => { t.faites[q.id] = Date.now(); });
    const { faits, etape, ...r } = t.raid; t.raids.push({ ...r, fin: Date.now(), issue: x.issue, fait, mort: x.issue === "mort" ? { cause: x.cause, x: x.ou?.x ?? null, z: x.ou?.z ?? null } : null }); t.raid = null; });
  const neuves = S.jeu.quetes.filter(q => S.an.statut[q.id] === "ouverte" && !avant.has(q.id)).length, rendre_ = S.jeu.quetes.filter(q => V.aRendre(S, q)).length;
  choisirCarte((S.prog()[0]?.carte || S.carte).id); rendre();
  dire(finies.length ? `${pl(finies.length, "quête finie", "quêtes finies")}${neuves ? `, ${pl(neuves, "nouvelle")}` : ""}` : rendre_ ? `Raid noté. ${pl(rendre_, "quête")} à rendre` : "Raid noté", true);
}

// ---------- Ce que montre la carte ----------
const arret = (a, i, plus = {}) => ({ id: "a" + i, type: "arret", signe: i + 1, x: a.x, y: a.y, z: a.z, a: "arret", v: i, ...plus });
const etatSortie = s => s.courte || (s.condition ? "Sous condition" : s.toujours ? "" : "À vérifier"); // jamais une sortie verte sans dire qu'elle se mérite
const fin = (s, plus = {}) => ({ id: "fin", type: "fin", signe: ic("sortie"), nom: V.court(s.nom), sous: etatSortie(s), x: s.x, y: s.y, z: s.z, a: "voir-sortie", v: s.id, ...plus });
function scenario() {
  const t = S.tour, carte = S.carte.id, base = { carte, poses: [], traces: [], gauche: 0 }, panneau = $("#panneau").offsetWidth;
  if (S.lieu === "quetes") {
    const q = S.jeu.quetes.find(q => q.id === S.quete), c = q && V.carteQuete(S, q) || (S.jeu.cartes.some(c => c.id === S.filtre.carte) ? S.filtre.carte : carte), num = q ? V.numeros(S, q) : {}, poses = !q ? [] : q.objectifs.flatMap(o => o.lieux.filter(l => l.carte === c).map((l, i) => ({ id: o.id + i, type: "arret", signe: num[o.id], nom: i ? "" : o.fais, x: l.x, y: l.y, z: l.z, classe: S.etat.objectifs[o.id] ? "fait" : "" })));
    return { ...base, carte: c, poses, vise: poses, plein: !poses.length, gauche: panneau, zoom: 3.2 };
  }
  if (S.lieu === "cles") { const c = S.jeu.cartes.find(c => c.id === S.filtre.carte) || S.carte; S.portes = c.serrures.filter(s => s.cle === S.cle); return { ...base, carte: c.id, poses: S.portes.map((p, i) => ({ id: "s" + i, type: "porte", classe: "ici", signe: ic("cle"), nom: i ? "" : S.jeu.objets[S.cle]?.court, x: p.x, y: p.y, z: p.z })), vise: S.portes, gauche: panneau, zoom: 3.2 }; }
  if (S.lieu === "carnet") {
    const c = S.jeu.cartes.find(c => c.id === S.filtre.carte) || S.carte, cause = Object.fromEntries(V.CAUSES);
    const poses = [...c.boss.filter(b => !b.unite || b.id === S.boss).flatMap(b => b.zones.map((z, i) => ({ id: b.id + i, type: "boss", signe: `<img src="${img(b.portrait)}" alt="">`, nom: i ? "" : b.nom, x: z.x, y: z.y, z: z.z, a: "voir-boss", v: b.id, classe: b.id === S.boss ? "ici" : "" }))), ...C.grappes(C.mortsSur(S.etat, c.id), C.taille(c) * .04).map((g, i) => ({ id: "m" + i, type: "mort", signe: ic("mort"), nom: g.length > 1 ? `${g.length} morts` : g[0].cause ? cause[g[0].cause] : "Ta mort", ...C.milieu(g), y: undefined }))];
    return { ...base, carte: c.id, gauche: panneau, poses, vise: poses, marges: [120, 90], zones: c.mines.map(m => ({ l: m.zone })) };
  }
  if (S.bilan) return S.bilan.pas === "liste" ? { ...base, sombre: .6, gauche: panneau } : { ...base, sombre: 0, poses: S.bilan.ou ? [{ id: "ici", type: "mort", classe: "ici", signe: ic("mort"), nom: "Ici", ...S.bilan.ou }] : [] };
  if (S.tout) return { ...base, sombre: .45, pres: .86, vise: S.carte.sorties, poses: S.carte.sorties.map(s => ({ id: s.id, type: "sortie", classe: `${S.etat.fermees[s.id] ? "fermee" : s.condition || !s.toujours ? "cond" : ""} ${S.sortieVue === s.id ? "ici" : ""}`, signe: ic("sortie"), nom: V.court(s.nom), sous: S.etat.fermees[s.id] ? "Fermée" : etatSortie(s) || "Ouverte", x: s.x, y: s.y, z: s.z, a: "voir-sortie", v: s.id })) };
  if (S.phase === "depart") { const g = []; for (const a of S.carte.apparitions) if (!g.some(b => C.dist(a, b) < C.taille(S.carte) * .025)) g.push(a); return { ...base, sombre: .25, vise: g, poses: g.map((a, i) => ({ id: "d" + i, type: "app", nom: "", ...a, a: "ici", v: `${a.x},${a.y},${a.z}` })) }; }
  const dep = S.depart && { id: "dep", type: "depart", nom: "Départ", ...S.depart };
  if (S.phase === "route") {
    const c = S.etape, a = t.arrets[c], leg = S.trajets[c], avant = c ? t.arrets[c - 1] : S.depart, but = a || t.sortie;
    return { ...base, pres: 1.15, marges: [230, 105], vise: leg ? leg.l : [avant, but].filter(Boolean), traces: leg ? [{ l: leg.l, droit: leg.droit, ton: a ? "pas" : "vert" }] : [],
      poses: [...(c === 0 && dep ? [dep] : []), ...t.arrets.map((x, i) => arret(x, i, i === c ? { classe: "ici", nom: x.nom || V.resume(x, S) } : { classe: i < c ? "fait" : "loin" })), ...(t.sortie ? [fin(t.sortie, a ? { nom: "", classe: "loin" } : { classe: "ici" })] : [])] };
  }
  return { ...base, gauche: panneau, vise: [...(dep ? [dep] : []), ...t.arrets, ...(t.sortie ? [t.sortie] : []), ...S.trajets.flatMap(l => l ? l.l.filter((_, i) => i % 8 === 0) : [])], traces: S.trajets.map((l, i) => l && { l: l.l, droit: l.droit, ton: i === t.arrets.length ? "vert" : "pas" }).filter(Boolean),
    poses: [...(dep ? [dep] : []), ...t.arrets.map((a, i) => arret(a, i, a.nom ? { nom: a.nom, sous: V.resume(a, S) } : { nom: V.resume(a, S) })), ...(t.sortie ? [fin(t.sortie)] : [])] };
}

// ---------- Dessin ----------
const LIEUX = [["raid", "Raid"], ["quetes", "Quêtes"], ["cles", "Clés"], ["carnet", "Carnet"]];
function rendre() {
  const garde = garder(), enRaid = !!S.etat.raid, ou = S.lieu === "raid" && S.phase === "ou";
  corps.className = `lieu-${S.lieu} phase-${S.bilan ? "bilan" : S.tout ? "sorties" : S.phase}${enRaid ? " en-raid" : ""}`;
  $("#nav").innerHTML = LIEUX.map(([id, n]) => `<button data-a="lieu" data-v="${id}" ${S.lieu === id ? 'aria-current="page"' : ""}>${n}</button>`).join("") + '<button data-a="moi" class="moi">Réglages</button>';
  const raidVue = () => S.bilan ? [V.panneauBilan, V.barreBilan] : S.tout ? [null, V.barreSorties] : { prepa: [V.panneauPrepa, V.barrePrepa], depart: [null, V.barreDepart], route: [null, V.barreRoute], ou: [null, V.barreOu] }[S.phase] || [null, V.barreVue];
  const [pan, bar] = { quetes: [V.panneauQuetes, V.barreQuete], cles: [V.panneauCles, V.barreCle], carnet: [V.panneauCarnet, V.barreCarnet] }[S.lieu] || raidVue();
  $("#panneau").innerHTML = pan ? pan(S) : ""; const vue = scenario(); $("#bas").innerHTML = bar(S);
  if (!$("#dessus").querySelector(".reglages,.loupe")) $("#dessus").innerHTML = ou ? V.ecranOu(S) : "";
  const v = Plan.cadre(vue.carte).version; $("#credit").textContent = vue.carte === "the-lab" ? "Carte : monkimonkimonk" : `Carte : re3mr, ${v}`; garde(); scene.montrer(vue);
}
function garder() { // ne pas perdre la position de lecture ni le curseur quand l'écran se redessine
  const pos = [...document.querySelectorAll("[data-defile]")].map(n => [n.dataset.defile, n.scrollTop]), f = document.activeElement, id = f?.id, sel = id === "cherche" ? f.selectionStart : null, cle = f?.dataset?.a && `[data-a="${CSS.escape(f.dataset.a)}"]${f.dataset.v ? `[data-v="${CSS.escape(f.dataset.v)}"]` : ""}`;
  return () => { pos.forEach(([k, y]) => { const n = document.querySelector(`[data-defile="${CSS.escape(k)}"]`); if (n) n.scrollTop = y; }); const n = (id && document.getElementById(id)) || (cle && document.querySelector(cle)); if (n && n !== document.activeElement) { n.focus({ preventScroll: true }); if (sel != null) n.setSelectionRange(sel, sel); } };
}
const montrer = sel => document.querySelector(sel)?.scrollIntoView({ block: "nearest" });

// ---------- Actions ----------
const quete = id => S.jeu.quetes.find(q => q.id === id);
const bascule = (o, k) => { if (o[k]) delete o[k]; else o[k] = true; };
const reglages = () => { const y = $(".reglages")?.scrollTop || 0; $("#dessus").innerHTML = V.reglages(S); $(".reglages").scrollTop = y; };
const A = {
  annuler: () => { const p = passe.pop(); if (!p) return; S.etat = p; noter(); $("#mot").classList.remove("la"); if (p.raid) reprendre(); else { if (S.phase === "route" || S.phase === "depart") S.phase = "vue"; router(); } rendre(); },
  lieu: v => { S.lieu = v; S.filtre.texte = ""; if (v !== "raid") S.filtre.carte = S.carte.id; S.tout = false; if (v === "raid") S.phase = "vue"; rendre(); },
  ou: () => { S.phase = "ou"; rendre(); }, retour: () => { S.phase = "vue"; rendre(); }, duree: v => { S.duree = +v; rendre(); }, carte: v => { choisirCarte(v); rendre(); },
  prepa: () => { S.phase = "prepa"; rendre(); }, "envie-cles": v => changer(t => { t.envies.cles = !!v; }), boss: v => changer(t => { t.envies.boss = v; }),
  partir: () => { S.phase = "depart"; changer(t => { t.raid = { carte: S.carte.id, debut: Date.now(), depart: null, sortie: S.sortie, etape: -1, faits: {} }; }); },
  "annuler-raid": () => { S.phase = "vue"; changer(t => { t.raid = null; }); },
  ici: v => { const [x, y, z] = v.split(",").map(Number); S.depart = { x, y, z }; A["sans-depart"](); },
  "sans-depart": () => { S.etape = 0; S.phase = "route"; router(); raid(r => { r.depart = S.depart; r.etape = 0; }); rendre(); },
  fait: () => { const a = S.tour.arrets[S.etape]; if (!a) return finRaid("sorti"); raid(r => { a.taches.forEach(t => { r.faits[t.o.id] = true; }); }); avancer(1); },
  "fait-un": v => { raid(r => bascule(r.faits, v)); rendre(); }, pas: v => avancer(+v),
  arret: v => { if (S.phase === "route") { S.etape = +v; raid(r => { r.etape = +v; }); rendre(); } else { const q = S.tour.arrets[+v].quetes[0]; if (q) A.quete(q.id); } },
  sorties: () => { S.tout = !S.tout; S.sortieVue = null; rendre(); }, "voir-sortie": v => { S.tout = true; S.sortieVue = v; rendre(); },
  "sortir-ici": v => { S.sortie = v; if (S.etat.raid) { S.tour = { ...S.tour, sortie: S.carte.sorties.find(s => s.id === v) }; tracer(); raid(r => { r.sortie = v; }); } else router(); S.tout = false; rendre(); },
  fermee: v => { const etait = S.etat.fermees[v]; if (S.sortie === v) S.sortie = null; changer(t => { bascule(t.fermees, v); if (t.raid && t.raid.sortie === v) t.raid.sortie = null; });
    if (S.etat.raid && !etait && S.tour.sortie?.id === v) { S.tour = { ...S.tour, sortie: C.sortieDepuis(S.carte, S.etat, S.tour.arrets.at(-1) || S.depart || S.carte.apparitions[0], { depart: S.depart })?.s || null }; tracer(); rendre(); }
    dire(etait ? "Notée ouverte" : `Notée fermée${S.tour.sortie ? `. Tu sors par ${V.court(S.tour.sortie.nom)}` : ""}`); },
  fin: finRaid, valider, "retour-raid": () => { S.bilan = null; rendre(); }, "bilan-pas": v => { S.bilan.pas = v; rendre(); }, cause: v => { S.bilan.cause = v; S.bilan.pas = "liste"; rendre(); }, bilan: v => { S.bilan.coches[v] = !S.bilan.coches[v]; rendre(); },
  "filtre-carte": v => { S.filtre.carte = v; S.quete = S.cle = S.boss = null; rendre(); $(".liste")?.scrollTo(0, 0); }, statut: v => { S.filtre.statut = v; S.filtre.texte = ""; S.quete = null; rendre(); $(".liste")?.scrollTo(0, 0); },
  quete: v => { const q = quete(v), c = V.cartesDe(q); if (S.lieu !== "quetes" || !document.querySelector(`.liste [data-v="${v}"].ligne`)) S.filtre = { statut: S.an.statut[v], texte: "", carte: c.length && c.length < 4 ? (c.includes(S.filtre.carte) ? S.filtre.carte : c.includes(S.carte.id) ? S.carte.id : c[0]) : "partout" }; S.lieu = "quetes"; S.quete = v; rendre(); montrer(".liste .ouvert"); },
  "a-rendre": () => A.quete(S.jeu.quetes.find(q => V.aRendre(S, q)).id),
  objectif: v => { const q = S.jeu.quetes.find(q => q.objectifs.some(o => o.id === v)), fait = S.etat.objectifs[v]; changer(t => { if (fait) { delete t.objectifs[v]; delete t.faites[q.id]; } else { t.objectifs[v] = true; if (q.objectifs.every(x => x.opt || t.objectifs[x.id])) t.faites[q.id] = Date.now(); } }); if (!fait && S.etat.faites[q.id]) dire(`${q.nom} : finie`, true); },
  finie: v => { const q = quete(v), f = S.etat.faites[v], avant = f ? [] : C.avantElle(S.jeu, S.etat, q); changer(t => { if (f) { delete t.faites[v]; q.objectifs.forEach(o => delete t.objectifs[o.id]); } else for (const x of [q, ...avant]) { t.faites[x.id] = Date.now(); x.objectifs.forEach(o => { t.objectifs[o.id] = true; }); } }, f ? "Quête rouverte" : `${q.nom} : finie${avant.length ? `, avec ${pl(avant.length, "quête")} d'avant` : ""}`); },
  epingler: v => changer(t => { bascule(t.epingles, v); delete t.plusTard[v]; }), tard: v => changer(t => { bascule(t.plusTard, v); delete t.epingles[v]; }),
  "y-aller": v => { S.lieu = "raid"; choisirCarte(v); rendre(); },
  cle: v => { S.cle = v; rendre(); }, "avoir-cle": v => { S.cle = v; changer(t => bascule(t.cles, v)); }, "voir-cle": v => { S.lieu = "cles"; S.cle = v; S.filtre = { ...S.filtre, texte: "", carte: Object.keys(S.bilanCles().find(k => k.id === v)?.cartes || {})[0] || S.carte.id }; rendre(); montrer(".liste .ouvert"); }, "voir-boss": v => { S.boss = v; rendre(); },
  moi: reglages, "fermer-moi": () => { $("#dessus").innerHTML = ""; rendre(); }, niveau: v => { changer(t => { t.niveau = Math.max(1, Math.min(S.jeu.niveaux.length, t.niveau + +v)); }); reglages(); }, camp: v => { changer(t => { t.camp = v; }); reglages(); }, fidelite: v => { const [id, n] = v.split(":"); changer(t => { t.vendeurs[id] = +n; }); reglages(); },
  loupe: () => { const a = S.tout ? S.carte.sorties.find(s => s.id === S.sortieVue) : S.lieu === "cles" ? S.portes[0] : S.tour.arrets[S.etape]?.taches[0]?.lieux[0] || S.tour.arrets[S.etape] || S.tour.sortie, c = S.lieu === "cles" ? S.filtre.carte : S.carte.id, w = innerWidth * .78, h = innerHeight * .8; $("#dessus").innerHTML = `<div class="fond" data-a="fermer-moi"></div><button class="loupe" data-a="fermer-moi" aria-label="Fermer" style="width:${w}px;height:${h}px">${Plan.grosPlan(c, a, w, h, 110)}</button>`; },
};
document.addEventListener("click", ev => { const b = ev.target.closest("[data-a]"); if (b) A[b.dataset.a]?.(b.dataset.v); });
document.addEventListener("input", ev => { if (ev.target.id === "cherche") { S.filtre.texte = ev.target.value; rendre(); } if (ev.target.id === "niveau") { const n = +ev.target.value; if (n >= 1 && n <= S.jeu.niveaux.length) changer(t => { t.niveau = n | 0; }); } });
document.addEventListener("keydown", ev => {
  if (ev.target.matches("input") && ev.key !== "Escape") return;
  if (ev.key === "Escape") { if ($("#dessus").querySelector(".reglages,.loupe")) A["fermer-moi"](); else if (S.tout) A.sorties(); else if (S.lieu === "raid" && !S.etat.raid && S.phase !== "vue") A.retour(); return; }
  if (S.lieu !== "raid" || S.phase !== "route" || S.bilan || S.tout) return;
  if (ev.key === "ArrowRight") A.fait(); else if (ev.key === "ArrowLeft") A.pas(-1);
});
let taille; addEventListener("resize", () => { clearTimeout(taille); taille = setTimeout(() => S.tour && rendre(), 80); });
function clicCarte(p) { // un clic sur la carte nue
  if (S.bilan?.pas === "lieu") { S.bilan.ou = p; S.bilan.pas = "cause"; rendre(); }
  else if (S.phase === "depart" && S.lieu === "raid" && !S.tout) { const s = S.carte.apparitions.map(a => ({ a, d: C.dist(a, p) })).sort((a, b) => a.d - b.d)[0].a; A.ici([s.x, s.y, s.z].join()); }
}
function reprendre() { const r = S.etat.raid; S.carte = S.jeu.cartes.find(c => c.id === r.carte); S.lieu = "raid"; S.depart = r.depart; S.sortie = r.sortie; S.etape = Math.max(0, r.etape ?? 0); r.faits ||= {}; S.phase = r.etape >= 0 ? "route" : "depart"; router(); S.etape = Math.min(S.etape, S.tour.arrets.length); }

try {
  const [j, t] = await Promise.all([...["/api/jeu", "/api/etat"].map(x => fetch(x).then(async r => { if (!r.ok) throw new Error(await r.text()); return r.json(); })), Plan.charger(), chargerPictos()]);
  S.jeu = j; const vide = C.etatVide(); S.etat = { ...vide, ...t, envies: { ...vide.envies, ...t?.envies } }; S.an = C.analyser(j, S.etat); await document.fonts.ready;
  scene = new Scene($("#scene"), clicCarte); window.S = S;
  if (S.etat.raid) reprendre(); else choisirCarte((S.prog()[0]?.carte || j.cartes[0]).id);
  rendre(); $("#depart-charge").remove(); if (!t) reglages(); corps.dataset.pret = 1;
  if (j.fraicheur.pannes.length) dire("Une source ne répond pas : je garde la dernière copie.");
} catch (err) { console.error(err); const p = $("#depart-charge"); if (p) p.textContent = "Les données n'arrivent pas. Vérifie ta connexion, puis relance l'app."; }
