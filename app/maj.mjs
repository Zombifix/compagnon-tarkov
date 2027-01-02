// La mise à jour automatique : au lancement, compare les fichiers de l'app à ceux du dépôt public et ne prend que ce qui a changé.
// Elle ne touche que app/, ecran/ et traductions/ : jamais local/ (la progression du joueur). Elle n'envoie rien, elle télécharge seulement.
// Dans le dossier de travail de Zombifix, c'est git qui fait la même chose, sur la branche main seulement : il avance, et refuse plutôt que d'écraser un fichier modifié.
// shortcut: Electron lui-même n'est pas mis à jour, renvoyer un zip le jour où l'app en demande un plus récent.
// shortcut: un fichier retiré du dépôt reste sur le disque, les effacer le jour où l'un d'eux gêne.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { execFile } from "node:child_process"; import { promisify } from "node:util";

export const journal = local => m => { console.log(m); try { fs.appendFileSync(path.join(local, "journal.txt"), `[${new Date().toISOString()}] ${m}\n`); } catch { /* pas vital */ } };
export const permis = f => /^(app|ecran|traductions)\/./.test(f) && f.split("/").every(s => /^[^\\:*?"<>|\x00-\x1f]*[^\\:*?"<>|\x00-\x1f. ]$/.test(s) && s.toLowerCase() !== "node_modules");
// La même empreinte que git : deux fichiers identiques ont la même.
export const empreinte = b => crypto.createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex");
const empreinteDe = f => fs.promises.readFile(f).then(empreinte, () => null);

async function prendre(url, accept, delai) {
  const r = await fetch(url, { headers: { Accept: accept, "User-Agent": "compagnon" }, signal: AbortSignal.timeout(delai) });
  if (!r.ok) throw new Error(`réponse ${r.status} de ${new URL(url).host}`);
  return Buffer.from(await r.arrayBuffer());
}

// Met de côté tout ce qui a changé. « pret.json » n'est écrit qu'à la fin : une version à moitié reçue n'est jamais posée.
async function telecharger({ racine, attente, depot, date, api, brut }) {
  const { sha: commit, commit: c } = JSON.parse(await prendre(`${api}/repos/${depot}/commits/main`, "application/vnd.github+json", 4e3));
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error("numéro de version illisible");
  if (Date.parse(c.committer.date) < Date.parse(date)) return 0; // un zip plus récent que le dépôt ne revient pas en arrière
  const arbre = JSON.parse(await prendre(`${api}/repos/${depot}/git/trees/${commit}?recursive=1`, "application/vnd.github+json", 15e3));
  if (arbre.truncated || !Array.isArray(arbre.tree)) throw new Error("liste des fichiers incomplète");
  const voulus = arbre.tree.filter(t => t.type === "blob" && /^100/.test(t.mode) && permis(t.path));
  const ici = await Promise.all(voulus.map(t => empreinteDe(path.join(racine, t.path)))), changes = voulus.filter((t, i) => ici[i] !== t.sha);
  if (!changes.length) return 0;
  const file = [...changes];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let t; t = file.pop();) {
      const f = path.join(attente, t.path); if (await empreinteDe(f) === t.sha) continue; // déjà reçu lors d'un essai coupé
      const b = await prendre(`${brut}/${depot}/${commit}/${t.path.split("/").map(encodeURIComponent).join("/")}`, "*/*", 6e4);
      if (empreinte(b) !== t.sha) throw new Error("fichier abîmé en route : " + t.path);
      await fs.promises.mkdir(path.dirname(f), { recursive: true }); await fs.promises.writeFile(f, b);
    }
  }));
  fs.writeFileSync(path.join(attente, "pret.json"), JSON.stringify({ commit, fichiers: changes.map(({ path, sha }) => ({ path, sha })) }));
  return changes.length;
}

// Pose une version complète. Tout est d'abord copié à côté (disque plein, dossier protégé : rien n'a bougé), puis renommé.
async function poser({ racine, attente, noter }) {
  const fiche = path.join(attente, "pret.json"); if (!fs.existsSync(fiche)) return false;
  let version; try { version = JSON.parse(fs.readFileSync(fiche, "utf8")); } catch { version = null; }
  const l = version?.fichiers, sains = l && (await Promise.all(l.map(async t => permis(t.path) && await empreinteDe(path.join(attente, t.path)) === t.sha))).every(Boolean);
  if (!sains) { fs.rmSync(attente, { recursive: true, force: true }); throw new Error("version mise de côté abîmée, à reprendre"); }
  for (const t of l) { const f = path.join(racine, t.path); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(path.join(attente, t.path), f + ".neuf"); }
  for (const t of l) { const f = path.join(racine, t.path); fs.renameSync(f + ".neuf", f); }
  fs.rmSync(attente, { recursive: true, force: true });
  noter(`Mise à jour posée : ${l.length} fichier(s), version ${version.commit.slice(0, 7)}`);
  return true;
}

const git = async (racine, ...a) => (await promisify(execFile)("git", ["-C", racine, ...a], { windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" } })).stdout.trim();
const retard = async o => +await git(o.racine, "rev-list", "--count", "HEAD..origin/main");
const parGit = {
  chercher: async o => { await git(o.racine, "fetch", "--quiet", "origin", "main"); return retard(o); },
  poser: async o => { const n = await retard(o); if (!n) return false; await git(o.racine, "merge", "--ff-only", "--quiet", "origin/main"); o.noter(`Mise à jour posée par git : ${n} changement(s)`); return true; },
};
const voie = async ({ racine, depot }) => !fs.existsSync(path.join(racine, ".git")) ? depot ? { chercher: telecharger, poser } : null : await git(racine, "branch", "--show-current").catch(() => "") === "main" ? parGit : null;

// Ce que l'écran affiche : « à jour », « prête » (reçue, posée au prochain lancement), « panne », « en fond » ou « coupée ».
let dernier = "", enCours = null;
const chercher = (v, o) => enCours ||= v.chercher(o).then(n => { dernier = n ? "prête" : "à jour"; return n; }).finally(() => { enCours = null; });
const options = ({ local, api = "https://api.github.com", brut = "https://raw.githubusercontent.com", ...o }) => ({ ...o, api, brut, attente: path.join(local, "maj") });
// Pendant que l'app tourne : reçoit la suite sans rien changer à ce qui est ouvert.
export async function verifier(p) {
  const o = options(p), v = await voie(o); if (!v) return dernier = "coupée";
  try { await chercher(v, o); } catch (e) { o.noter("Mise à jour pas vérifiée : " + (e.cause?.code || e.message)); if (dernier !== "prête") dernier = "panne"; }
  return dernier;
}
export const version = async ({ racine, date }) => ({ etat: dernier, date: date || await git(racine, "log", "-1", "--format=%cI").catch(() => "") });

// Ne lève jamais d'erreur : sans réseau ou en cas de panne, l'app démarre comme elle est. Au-delà de `patience`, le reste arrive en fond, pour le lancement suivant.
export const mettreAJour = async p => dernier = await lancer(p);
async function lancer({ patience = 8e3, ...p }) {
  const o = options(p), { noter } = o, v = await voie(o); if (!v) return "coupée";
  const rate = e => { noter("Mise à jour remise au prochain lancement : " + (e.cause?.code || e.message)); return "panne"; };
  try {
    const dejaPosee = await v.poser(o).catch(rate) === true;
    let minuteur; const tard = new Promise(r => { minuteur = setTimeout(r, patience, "en fond"); });
    const fin = await Promise.race([chercher(v, o).catch(rate), tard]); clearTimeout(minuteur);
    if (typeof fin === "string") return fin;
    return fin && await v.poser(o) || dejaPosee ? "posée" : "à jour";
  } catch (e) { return rate(e); }
}
