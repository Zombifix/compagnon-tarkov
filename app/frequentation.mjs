// Combien de joueurs ont Tarkov ouvert sur Steam, heure par heure. Relevé tous les quatre jours, gardé sur ce PC ; si le site tombe, l'ancien relevé reste.
import fs from "node:fs"; import path from "node:path"; import { ecrire } from "./donnees.mjs";
const SOURCE = "https://steamcharts.com/app/3932890/chart-data.json", TOUS_LES = 4 * 864e5, REESSAI = 36e5;
// On ne garde que le dernier mois, et seulement des lignes bien formées. Moins d'une semaine d'heures : ce n'est pas un relevé.
export function lireSteam(l, t = Date.now()) {
  const p = Array.isArray(l) ? l.filter(x => Array.isArray(x) && Number.isFinite(x[0]) && Number.isInteger(x[1]) && x[1] > 0 && x[1] < 1e7 && x[0] > t - 31 * 864e5 && x[0] <= t + 36e5).map(x => [x[0], x[1]]).sort((a, b) => a[0] - b[0]) : [];
  if (p.length < 168) throw new Error("relevé Steam illisible"); return p;
}
export function creerFrequentation({ cache, noter = console.log, aller = fetch, maintenant = Date.now }) {
  const f = path.join(cache, "frequentation.json"); let garde = null, essai = -Infinity, enCours = null;
  try { const x = JSON.parse(fs.readFileSync(f, "utf8")); if (Number.isFinite(x.lu) && Array.isArray(x.points)) garde = x; } catch { /* premier relevé */ }
  return () => {
    const t = maintenant(), age = t - (garde?.lu ?? -Infinity); if (age >= 0 && age < TOUS_LES || t - essai < REESSAI) return enCours || Promise.resolve(garde);
    essai = t; return enCours = (async () => {
      try { const r = await aller(SOURCE, { headers: { "User-Agent": "companion/1.0" }, signal: AbortSignal.timeout(15e3) }); if (!r.ok) throw new Error("réponse " + r.status); garde = { lu: t, points: lireSteam(await r.json(), t) }; fs.mkdirSync(cache, { recursive: true }); ecrire(f, garde); }
      catch (e) { noter("Fréquentation : " + e.message); }
      return garde;
    })().finally(() => { enCours = null; });
  };
}
