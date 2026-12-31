// Affluence des serveurs, par région : l'heure sur place, la réputation de la région, et la fréquentation du jeu sur Steam ces derniers jours.
// Rien ne vient du jeu, et aucun chiffre public n'existe par région : c'est une tendance, jamais un nombre de joueurs.

// base : taille habituelle de la région d'après les joueurs, de 0 à 1. Un avis, pas une mesure : aucune source ne permet de le mettre à jour tout seul.
export const REGIONS = [
  { id: "ng", nom: "Nigeria", au: "au Nigeria", fuseau: "Africa/Lagos", base: .3 },
  { id: "ac", nom: "Asie centrale", au: "en Asie centrale", fuseau: "Asia/Almaty", base: .6 },
  { id: "db", nom: "Dubaï", au: "à Dubaï", fuseau: "Asia/Dubai", base: .68 },
  { id: "ec", nom: "Europe Centrale", au: "en Europe Centrale", fuseau: "Europe/Berlin", base: .9 },
  { id: "eo", nom: "Europe Ouest", au: "en Europe Ouest", fuseau: "Europe/Paris", base: 1 }];

const horloges = Object.fromEntries(REGIONS.map(r => [r.id, new Intl.DateTimeFormat("fr-FR", { timeZone: r.fuseau, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })]));
// L'heure sur place, en heures : 21,5 pour 21 h 30.
export const heureLocale = (region, t) => { const p = Object.fromEntries(horloges[region].formatToParts(t).map(x => [x.type, x.value])); return +p.hour + p.minute / 60; };
// La part des joueurs présents selon l'heure sur place : creux vers 8 h 30, pointe vers 20 h 30.
const presence = h => .12 + .88 * ((1 + Math.cos((h - 20.5) / 12 * Math.PI)) / 2) ** 1.25;

// Les joueurs présents sur Steam, heure par heure ([temps, joueurs]) : la dernière semaine comparée à l'ordinaire du mois, pendant les soirées de chaque région.
// Rend { tous, ng, ac… } où 1 veut dire « comme d'habitude », ou null si le relevé est trop court ou trop vieux.
const JOUR = 864e5;
export function tendance(points, t = Date.now()) {
  if (!points?.length || t - points.at(-1)[0] > 15 * JOUR) return null; const fin = points.at(-1)[0];
  const rapport = l => { const n = l.map(p => p[1]).sort((a, b) => a - b), r = l.filter(p => p[0] > fin - 7 * JOUR); return r.length < 20 || n.length < 2 * r.length ? null : r.reduce((s, p) => s + p[1], 0) / r.length / n[n.length >> 1]; };
  const x = { tous: rapport(points), ...Object.fromEntries(REGIONS.map(r => [r.id, rapport(points.filter(p => heureLocale(r.id, p[0]) >= 18))])) };
  return Object.values(x).every(Number.isFinite) ? x : null;
}
// Deux fois plus de joueurs ne remplissent pas deux fois plus un raid : la racine adoucit, et les bornes évitent qu'un pic décide de tout.
const elan = (region, x) => Math.min(1.4, Math.max(.7, Math.sqrt(x?.[region] ?? 1)));

export const niveauDe = c => c < .35 ? "calme" : c < .65 ? "moyen" : "charge";
// L'affluence d'une région à n'importe quelle heure, de 0 à 1. Elle s'arrondit en approchant du maximum, au lieu de buter dessus.
export const charge = (region, t, x) => { const c = REGIONS.find(r => r.id === region).base * presence(heureLocale(region, t)) * elan(region, x); return c / (1 + c ** 4) ** .25; };
// Les cinq régions à l'instant t, la plus calme en premier.
export const affluence = (t = Date.now(), x = null) => REGIONS.map(r => { const c = charge(r.id, t, x); return { ...r, charge: c, niveau: niveauDe(c), heure: heureLocale(r.id, t) }; }).sort((a, b) => a.charge - b.charge);

// Où jouer de t à fin : la plus calme, puis une autre seulement si elle l'est nettement plus. Chaque étape tient une heure au moins.
// Entre deux régions presque aussi calmes, on prend celle qui a le moins de monde d'habitude : le conseil ne bascule pas pour un rien d'une heure à l'autre.
const ECART = .12, DEMI = 18e5, PAR_TAILLE = [...REGIONS].sort((a, b) => a.base - b.base).map(r => r.id);
export function trajet(t = Date.now(), fin = t + 8 * 36e5, x = null) {
  const mini = h => Math.min(...PAR_TAILLE.map(id => charge(id, h, x))), choix = h => PAR_TAILLE.find(id => charge(id, h, x) - mini(h) < ECART), etapes = [{ t, region: choix(t) }];
  for (let h = Math.ceil(t / DEMI) * DEMI; h < fin; h += DEMI) {
    const ici = etapes.at(-1); if (h - ici.t >= 2 * DEMI && charge(ici.region, h, x) - mini(h) >= ECART) etapes.push({ t: h, region: choix(h) });
  }
  return etapes;
}
// La première demi-heure où une région change de niveau entre t et fin : { t, mieux } dit s'il y aura moins de monde, null si rien ne change.
export function bascule(region, t = Date.now(), fin = t + 8 * 36e5, x = null) {
  const la = charge(region, t, x); for (let h = Math.ceil(t / DEMI) * DEMI; h < fin; h += DEMI) { const c = charge(region, h, x); if (niveauDe(c) !== niveauDe(la)) return { t: h, mieux: c < la }; }
  return null;
}
