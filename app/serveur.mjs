// Le petit serveur de l'app, visible de ce PC seulement (127.0.0.1). Il sert l'écran, les données et ta progression.
import { photosAutorisees } from "../ecran/demo/reperes.js";
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
import { charger, ecrire } from "./donnees.mjs"; import { lireTexte } from "./texte.mjs"; import { creerFrequentation } from "./frequentation.mjs";
const ICI = path.dirname(fileURLToPath(import.meta.url)), RACINE = path.join(ICI, "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".json": "application/json" };
const HOTES_IMAGES = new Set(["assets.tarkov.dev", "maps.tarkov.dev", "tarkov.dev", "static.wikia.nocookie.net"]);
const LIEUX_GOONS = { Customs: "customs", Woods: "woods", Shoreline: "shoreline", Lighthouse: "lighthouse" };
// Les signalements des joueurs, en PvP : une ligne du tableau donne une carte et une heure (UTC). Tout ce qui n'a pas cette forme est ignoré.
export const lireGoons = html => [...html.matchAll(/<td>(Customs|Woods|Shoreline|Lighthouse)<\/td><td>(\w{3} \d{1,2}, \d{4} \d{1,2}:\d{2} [AP]M) z<\/td>/g)].map(m => ({ carte: LIEUX_GOONS[m[1]], t: Date.parse(m[2] + " UTC") })).filter(g => g.t && g.t < Date.now() + 36e5).slice(0, 24);
const REGLE = "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";

export function creerServeur({ local = path.join(RACINE, "local"), noter = console.log } = {}) {
  const cache = path.join(local, "cache"), images = path.join(local, "images"), fEtat = path.join(local, "etat.json"), copies = path.join(local, "sauvegardes");
  fs.mkdirSync(images, { recursive: true });
  let jeu = null, enCours = null; const chargent = new Map(), refusees = new Set(); // une image demandée deux fois en même temps n'est chargée qu'une fois : Windows refuse d'écraser un fichier ouvert
  const donnees = () => enCours ||= charger(cache, path.join(RACINE, "traductions")).then(j => { jeu = JSON.stringify(j); j.fraicheur.pannes.forEach(p => noter("Source en panne, copie gardée : " + p)); return jeu; })
    .catch(e => { noter("Données : " + e.message); if (jeu) return jeu; throw e; }).finally(() => { setTimeout(() => { enCours = null; }, 600e3).unref(); });

  let goons = { l: [], lu: 0 }, vaVoir = null; // au plus une visite toutes les 10 minutes, et la dernière réponse reste si le site tombe
  const chercherGoons = () => Date.now() - goons.lu < 600e3 ? Promise.resolve(goons) : vaVoir ||= fetch("https://www.tarkov-goon-tracker.com/", { headers: { "User-Agent": "companion/1.0" }, signal: AbortSignal.timeout(15e3) })
    .then(async r => { const l = r.ok ? lireGoons(await r.text()) : []; if (!l.length) throw new Error("réponse " + r.status + " sans signalement"); return l; }).catch(e => { noter("Goons : " + e.message); return goons.l; }).then(l => goons = { l, lu: Date.now() }).finally(() => { vaVoir = null; });

  const frequentation = creerFrequentation({ cache, noter }); // les joueurs présents sur Steam, pour la page Serveurs

  async function image(u, rep) {
    const url = new URL(u), repere=photosAutorisees.has(url.href);
    if (url.protocol !== "https:" || (!repere && !HOTES_IMAGES.has(url.hostname))) return fin(rep, 403, "hôte refusé");
    const ext = path.extname(url.pathname.split("/revision/")[0]).toLowerCase(), type = TYPES[ext]; if (!type) return fin(rep, 415, "type refusé");
    const f = path.join(images, crypto.createHash("sha1").update(url.href).digest("hex") + ext);
    if (refusees.has(f)) return fin(rep, 404, "absente");
    if (!chargent.has(f) && !fs.existsSync(f)) chargent.set(f, (async () => {
      const r = await fetch(url, { signal: AbortSignal.timeout(repere?8000:20000), redirect:repere?"error":"follow" });
      if (repere && (!r.ok || !r.headers.get("content-type")?.startsWith("image/"))) return false;
      if (r.status === 403 && url.hostname === "static.wikia.nocookie.net") { refusees.add(f); return false; } // le wiki bloque par moments : on redemandera au prochain lancement
      if (!r.ok) { if (r.status === 404 || r.status === 403) await fs.promises.writeFile(f, ""); return false; } // tuile hors carte : on ne la redemande pas
      const tmp = f + "." + crypto.randomUUID(); await fs.promises.writeFile(tmp, Buffer.from(await r.arrayBuffer())); await fs.promises.rename(tmp, f); return true;
    })().finally(() => chargent.delete(f)));
    if (await chargent.get(f) === false) return fin(rep, 404, "absente");
    const corps = await fs.promises.readFile(f); if (!corps.length) return fin(rep, 404, "absente");
    // Le wiki sert souvent du webp sous un nom .png : on annonce le vrai type.
    const vrai = corps.subarray(8, 12).toString() === "WEBP" ? "image/webp" : type;
    rep.writeHead(200, { "Content-Type": vrai, "Cache-Control": "public, max-age=604800", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'", "X-Content-Type-Options": "nosniff" }); rep.end(corps);
  }
  const fin = (rep, code, texte, type = "text/plain; charset=utf-8") => { rep.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }); rep.end(texte); };

  const image1 = async (req, max) => { const l = []; let n = 0; for await (const c of req) { n += c.length; if (n > max) return null; l.push(c); } return Buffer.concat(l); };
  const srv = http.createServer(async (req, rep) => {
    try {
      const port = srv.address().port;
      if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) return fin(rep, 403, "refusé");
      if (["cross-site", "same-site"].includes(req.headers["sec-fetch-site"])) return fin(rep, 403, "refusé"); // un site ouvert dans ton navigateur ne peut rien demander à l'app
      const u = new URL(req.url, "http://x");
      if (u.pathname === "/api/jeu") return fin(rep, 200, await donnees(), "application/json");
      if (u.pathname === "/api/goons") return fin(rep, 200, JSON.stringify(await chercherGoons()), "application/json");
      if (u.pathname === "/api/frequentation") return fin(rep, 200, JSON.stringify(await frequentation()), "application/json");
      if (u.pathname === "/api/empreintes") { const f = path.join(RACINE, "local", "empreintes.bin"); if (!fs.existsSync(f)) return fin(rep, 404, "absent"); rep.writeHead(200, { "Content-Type": "application/octet-stream", "Cache-Control": "no-cache" }); return fs.createReadStream(f).pipe(rep); } // de quoi reconnaître un objet sur ta capture
      if (u.pathname === "/api/etat" && req.method === "GET") return fin(rep, 200, fs.existsSync(fEtat) ? fs.readFileSync(fEtat) : "null", "application/json");
      if (u.pathname === "/api/etat" && req.method === "PUT") {
        if (req.headers["content-type"] !== "application/json") return fin(rep, 415, "refusé");
        let s = ""; for await (const c of req) { s += c; if (s.length > 5e6) return fin(rep, 413, "trop gros"); }
        const e = JSON.parse(s); if (e?.v !== 1 || !Array.isArray(e.raids) || !e.faites || typeof e.faites !== "object" || Array.isArray(e.faites)) return fin(rep, 400, "état illisible");
        const jour = path.join(copies, new Date().toISOString().slice(0, 10) + ".json");
        if (fs.existsSync(fEtat) && !fs.existsSync(jour)) { fs.mkdirSync(copies, { recursive: true }); fs.copyFileSync(fEtat, jour); } // une copie de secours par jour
        ecrire(fEtat, e); return fin(rep, 204, "");
      }
      if (u.pathname === "/api/lire" && req.method === "POST") { // le texte d'une capture que tu as collée ; l'image n'est pas gardée
        if (!/^image\/(png|jpeg|webp|bmp)$/.test(req.headers["content-type"] || "")) return fin(rep, 415, "refusé");
        const c = await image1(req, 40e6); return c ? fin(rep, 200, JSON.stringify(await lireTexte(c)), "application/json") : fin(rep, 413, "trop gros");
      }
      if (u.pathname === "/img") return await image(u.searchParams.get("u") || "", rep);
      if (req.method !== "GET") return fin(rep, 405, "refusé");
      const base = path.join(RACINE, "ecran"), f = path.join(base, decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname));
      if (!f.startsWith(base + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return fin(rep, 404, "absent");
      rep.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-cache", "Content-Security-Policy": REGLE }); fs.createReadStream(f).pipe(rep);
    } catch (e) { noter(`${req.url.slice(0, 120)} : ${e.message}`); if (!rep.headersSent) fin(rep, 502, "Les données n'arrivent pas : " + e.message); else rep.end(); }
  });
  donnees().catch(() => {});
  return srv;
}
export const ecouter = (srv, port) => new Promise((ok, non) => { srv.once("error", non); srv.listen(port, "127.0.0.1", () => ok(srv.address().port)); });
// « node app/serveur.mjs » : l'écran seul, dans un navigateur, sans le logiciel.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) ecouter(creerServeur({ local: process.env.TARKOV_LOCAL }), +(process.env.PORT || 47830)).then(p => console.log(`http://127.0.0.1:${p}/`));
