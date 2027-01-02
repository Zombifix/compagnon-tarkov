// Les quêtes donnent l'ordre. Chaque palier prolonge le précédent, sans changer ses deux extrémités.
import * as C from "./cerveau.js";

const paliers = [["court", 3, .16], ["moyen", 6, .35], ["long", 11, .65]];
function dedans({ x, z }, zone) {
  let oui = false;
  for (let i = 0, j = zone.length - 1; i < zone.length; j = i++) {
    const [a, b] = zone[i], [c, d] = zone[j];
    if ((b > z) !== (d > z) && x < a + (c - a) * (z - b) / (d - b)) oui = !oui;
  }
  return oui;
}
export function tracer(carte, etat, plan, points, { quetes = true, danger = "normal", longueur = "moyen", depart = null, sortie = null } = {}) {
  const D = C.taille(carte), prudent = danger === "prudent", risque = danger === "risque";
  const e = risque ? { ...etat, raids: [], envies: { boss: "" } } : prudent ? { ...etat, envies: { boss: "eviter" } } : etat;
  const zones = prudent ? C.chauds(carte, e, carte.butin) : [], chaud = p => zones.some(z => C.dist(z, p) < z.r);
  function parSegment(calcul) {
    const vus = new Map();
    return (a, b) => {
      if (!a || !b) return 0;
      const connu = vus.get(a)?.get(b) ?? vus.get(b)?.get(a); if (connu != null) return connu;
      const c = calcul(a, b);
      if (!vus.has(a)) vus.set(a, new Map()); vus.get(a).set(b, c); return c;
    };
  }
  const mines = carte.mines.length ? parSegment((a, b) => carte.mines.reduce((n, m) => n + C.croise(a, b, m.zone), 0)) : () => 0;
  const prix = parSegment((a, b) => {
    let c = C.cout(carte, e, a, b);
    for (const z of zones) if (C.distSegment(z, a, b) < z.r) c += D * .25;
    return c;
  });
  const voulues = new Set(quetes ? (plan.enRoute || []).filter(t => t.o.type === "extract" && t.o.sortie).map(t => t.o.sortie) : []);
  const forcee = carte.sorties.find(s => s.id === sortie);
  // Certaines extractions sont elles-mêmes derrière une porte à clé.
  const ouverte = s => {
    if (!/clé|courant \+ carte/i.test(s.courte)) return true;
    const porte = carte.serrures.filter(k => C.dist(k, s) < 16).sort((a, b) => C.dist(a, s) - C.dist(b, s))[0];
    return porte && e.cles[porte.cle];
  };
  const sorties = forcee ? [forcee] : C.sortiesPossibles(carte, e).filter(s => s.camp !== "scav" && ouverte(s));
  const ordre = C.ordonner({ ...carte, sorties }, e, quetes ? plan.arrets : [], { depart, sortie: forcee?.id, voulues });
  const fixes = ordre.arrets.map(a => ({ ...a, bonus: [] })), reste = new Set(), laisses = {}, r = Math.min(14, D * .02);
  const libres = Object.entries(points).flatMap(([type, l]) => {
    const ouverts = l.filter(p => !p.manque && (!p.cle || e.cles[p.cle])), accessibles = ouverts.filter(p => !carte.mines.some(m => dedans(p, m.zone))), surs = accessibles.filter(p => !chaud(p));
    if (l.length) laisses[type] = !ouverts.length ? "clé manquante" : !accessibles.length ? "zone minée" : !surs.length ? "zone dangereuse" : "trop loin";
    return surs.map(p => ({ ...p, type }));
  });
  const compter = a => { for (const p of a.bonus) delete laisses[p.type]; };
  for (const bonus of C.grappes(libres, r)) {
    const m = C.milieu(bonus), proche = (a, b) => C.dist(a, m) - C.dist(b, m), a = [...fixes].sort(proche)[0];
    if (a && C.dist(a, m) < r && !chaud(a) && !bonus.some(p => mines(a, p))) { a.bonus.push(...bonus); compter(a); continue; }
    // Un vrai point du groupe : son étage et son accès sont connus.
    const { x, y, z } = bonus.sort(proche)[0];
    reste.add({ x, y, z, genre: "bonus", bonus, taches: [], quetes: [], valeur: bonus.reduce((s, p) => s + (p.valeur || 1), 0) });
  }

  // Comme pour les cachettes, préférer une traversée utile à une sortie juste à côté.
  const entrees = depart ? [depart] : C.entrees(carte), sures = entrees.filter(p => !chaud(p));
  let debut, fin = forcee || ordre.sortie, meilleur = Infinity, minimum = Infinity;
  for (const a of fixes.length && sures.length ? sures : entrees) {
    if (fixes.length || !sorties.length) {
      const c = prix(a, fixes[0]); if (c < meilleur) { meilleur = c; debut = a; }
    } else for (const s of sorties) {
      const n = mines(a, s);
      if (n > minimum) continue;
      let c = prix(a, s) + C.coutSortie(carte, e, s, a, forcee?.id, voulues) + (chaud(a) ? 100 * D : 0);
      const proches = new Set();
      for (const p of reste) if (C.distSegment(p, a, s) < D * .1) for (const x of p.bonus) proches.add(x.type);
      c -= proches.size * D * .35;
      if (n < minimum || c < meilleur) { minimum = n; meilleur = c; debut = a; fin = s; }
    }
  }
  const l = [debut || null, ...fixes, fin], distance = (a, b) => a && b ? C.dist(a, b) : 0;
  let detour = 0;
  for (const [nom, max, marge] of paliers) {
    while (reste.size && l.length - fixes.length - 2 < max && l.some(Boolean)) {
      let choix;
      for (const p of reste) {
        // Un premier tour pour les cases encore absentes, puis la valeur par détour.
        const manque = p.bonus.some(x => laisses[x.type]);
        if (choix?.manque && !manque) continue;
        for (let i = 1; i < l.length; i++) {
          const a = l[i - 1], b = l[i], d = distance(a, p) + distance(p, b) - distance(a, b);
          if (detour + d > D * marge) continue;
          if (mines(a, p) + mines(p, b) > mines(a, b)) {
            for (const x of p.bonus) if (laisses[x.type]) laisses[x.type] = "zone minée";
            continue;
          }
          const cout = prix(a, p) + prix(p, b) - prix(a, b), note = (D * .012 + Math.max(0, cout)) / p.valeur + Math.min(0, cout);
          if (!choix || manque && !choix.manque || note < choix.note) choix = { i, p, d, note, manque };
        }
      }
      if (!choix) break;
      const { i, p, d } = choix; l.splice(i, 0, p); reste.delete(p); compter(p); detour += d;
    }
    if (nom === longueur) break;
  }
  // 2-opt : retourner un tronçon ne peut pas permuter deux quêtes, ni rallonger la marche.
  for (let i = 1; i < l.length - 2; i++) {
    let n = l[i].genre === "bonus" ? 0 : 1;
    for (let j = i + 1; j < l.length - 1; j++) {
      if (l[j].genre !== "bonus" && ++n > 1) break;
      const a = l[i - 1], b = l[i], c = l[j], d = l[j + 1];
      if (distance(a, c) + distance(b, d) <= distance(a, b) + distance(c, d) && prix(a, c) + prix(b, d) < prix(a, b) + prix(c, d) - .01 && mines(a, c) + mines(b, d) <= mines(a, b) + mines(c, d)) l.splice(i, j - i + 1, ...l.slice(i, j + 1).reverse());
    }
  }
  return { arrets: l.slice(1, -1), sortie: fin, depart: l[0], laisses };
}
