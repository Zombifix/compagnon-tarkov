// Le logiciel, lancé par demarrage.mjs : une fenêtre sur le second écran. Il ne touche jamais au jeu : ni ses fichiers, ni ses touches. Il ne photographie l'écran que si tu as choisi ta propre touche, et seulement quand tu appuies dessus.
// Il demande seulement à Windows si le programme du jeu tourne, pour s'ouvrir et se fermer avec lui.
import { app, BrowserWindow, WebContentsView, ipcMain, session, shell, screen, dialog, clipboard, globalShortcut, desktopCapturer } from "electron";
import fs from "node:fs"; import path from "node:path"; import { execFile, spawn } from "node:child_process"; import { fileURLToPath } from "node:url";
import { creerServeur, ecouter } from "./serveur.mjs"; import { brancherVolet } from "./volet.mjs"; import * as Maj from "./maj.mjs";
const ICI = path.dirname(fileURLToPath(import.meta.url)), LOCAL = process.env.TARKOV_LOCAL || path.join(ICI, "..", "local"), DEPUIS_JEU = process.argv.includes("--depuis-jeu"), CLASSIQUE = process.argv.includes("--classique");
const noter = Maj.journal(LOCAL);
let fenetre = null;
app.on("second-instance", (_e, argv) => { if (!fenetre || argv.includes("--depuis-jeu")) return; if (fenetre.isMinimized()) fenetre.restore(); fenetre.show(); fenetre.focus(); });

app.whenReady().then(async () => {
  const srv = creerServeur({ local: LOCAL, noter }); let port;
  try { port = await ecouter(srv, 47830); } catch { try { port = await ecouter(srv, 0); } catch (e) { dialog.showErrorBox("Compagnon Tarkov", e.message); return app.quit(); } }
  const base = `http://127.0.0.1:${port}/`;
  fenetre = new BrowserWindow({ width: 1600, height: 900, minWidth: 1100, minHeight: 640, title: "Compagnon Tarkov", backgroundColor: "#0c0e0f", autoHideMenuBar: true, show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(ICI, "pont.cjs") } });
  if (process.platform === "win32") fenetre.setAppDetails({ appId: "Compagnon.Tarkov", relaunchCommand: app.isPackaged ? `"${process.execPath}"` : `wscript.exe "${path.join(ICI, "lancer.vbs")}"`, relaunchDisplayName: "Compagnon Tarkov" });
  const second = screen.getAllDisplays().find(e => e.id !== screen.getPrimaryDisplay().id);
  if (second) fenetre.setBounds(second.workArea);
  fenetre.once("ready-to-show", () => { if (second) fenetre.maximize(); if (DEPUIS_JEU && !second) fenetre.minimize(); else if (DEPUIS_JEU || (!CLASSIQUE && second)) fenetre.showInactive(); else fenetre.show(); });
  fenetre.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: "deny" }; });
  fenetre.webContents.on("will-navigate", (e, url) => { if (!url.startsWith(base)) e.preventDefault(); });
  suivreCaptures(base); suivreVersion(base);
  brancherVolet({ WebContentsView, ipcMain, session }, fenetre, base);
  fenetre.on("closed", () => { fenetre = null; });
  fenetre.loadURL(CLASSIQUE ? base : base + "demo/index.html");
  suivreLeJeu();
});
// Le numéro de version, et la suite quand elle sort. Au lancement d'une mise à jour, maj.mjs est encore l'ancien en mémoire : ce qui vient d'y être ajouté peut manquer jusqu'au lancement suivant, donc « Maj.x?. », jamais un import nommé.
function suivreVersion(base) {
  const o = { racine: path.join(ICI, ".."), local: LOCAL, noter, ...JSON.parse(fs.readFileSync(path.join(ICI, "package.json"), "utf8")) };
  const moi = f => e => e.senderFrame?.url.startsWith(base) ? f() : null;
  ipcMain.handle("version:lire", moi(() => Maj.version?.(o)));
  ipcMain.handle("version:relancer", moi(() => { app.relaunch({ args: process.argv.slice(1).filter(a => a !== "--depuis-jeu") }); app.quit(); }));
  setInterval(async () => { await Maj.verifier?.(o); fenetre?.webContents.send("version:change"); }, 18e5);
}
// Sauf si tu l'as coupé dans l'app : une capture que tu viens de prendre (Impr. écran, Win + Maj + S) est lue sans que tu aies à la coller.
// L'app regarde le presse-papiers de Windows, jamais le jeu, et ne garde pas l'image. Ce qui y était avant n'est pas lu.
function suivreCaptures(base) {
  let minuteur = null, vue = null, occupe = false, encore = false, guet = null;
  const lire = async () => { if (!await clipboard.has("image/png")) return null; const x = (await clipboard.read()).find(x => x.types.includes("image/png")); return x ? Buffer.from(await (await x.getType("image/png")).arrayBuffer()) : null; };
  ipcMain.handle("captures:suivre", async (e, oui, touche) => {
    if (!e.senderFrame?.url.startsWith(base)) return false; globalShortcut.unregisterAll(); clearInterval(minuteur); minuteur = null; guet?.kill(); guet = null; if (!oui) return true;
    try { vue = await lire(); } catch (err) { noter("Captures : " + err.message); throw err; }
    clearInterval(minuteur); const regarder = async () => {
      if (!fenetre) return; if (occupe) { encore = true; return; } occupe = true;
      try {
        const i = await lire(); if (!i || vue?.equals(i)) return; vue = i; const l = i.readUInt32BE(16), h = i.readUInt32BE(20); if (l < 300) return; // la taille est écrite au début de tout PNG ; un recadrage du coffre fait 800 pixels de large, une petite caisse 350
        fenetre?.webContents.send("captures:neuve", i, screen.getAllDisplays().some(d => Math.abs(d.size.width * d.scaleFactor - l) < 3 && Math.abs(d.size.height * d.scaleFactor - h) < 3));
      } catch (err) { noter("Captures : " + err.message); } finally { occupe = false; if (encore) { encore = false; regarder(); } }
    };
    // Windows numérote chaque copie : on lit l'image dès que le numéro change, donc deux photos rapprochées comptent toutes les deux. Si ce guetteur s'arrête, on regarde toutes les 2 secondes comme avant.
    const moi = guet = guetter(regarder, () => { if (guet === moi) { guet = null; minuteur = setInterval(regarder, 2000); } }); return !touche || poserTouche(String(touche)) || "prise";
  });
}
// Ta propre touche : Windows la réserve à l'app, qui photographie l'écran où est ta souris, comme Discord. Aucune touche n'est envoyée au jeu.
function poserTouche(touche) { try { return globalShortcut.register(touche, () => photographier().catch(err => noter("Captures : " + err.message))); } catch { return false; } }
async function photographier() {
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), cote = n => Math.round(n * d.scaleFactor);
  const s = (await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: cote(d.size.width), height: cote(d.size.height) } })).find(x => x.display_id === String(d.id)); if (!s || s.thumbnail.isEmpty()) throw new Error("l'écran n'a pas pu être photographié");
  fenetre?.webContents.send("captures:neuve", s.thumbnail.toPNG(), true);
}
const GUET = `Add-Type -Namespace W -Name C -MemberDefinition '[DllImport("user32.dll")]public static extern uint GetClipboardSequenceNumber();';$p=[Diagnostics.Process]::GetProcessById([int]$env:COMPAGNON_PID);$a=[W.C]::GetClipboardSequenceNumber();while(!$p.HasExited){$n=[W.C]::GetClipboardSequenceNumber();if($n -ne $a){$a=$n;[Console]::Out.WriteLine($n)};Start-Sleep -Milliseconds 120}`;
function guetter(change, fini) {
  const g = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(GUET, "utf16le").toString("base64")], { env: { ...process.env, COMPAGNON_PID: String(process.pid) }, windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
  g.stdout.on("data", change); g.on("error", fini); g.on("exit", fini); return g;
}
// Il se ferme avec le jeu, même ouvert à la main. Tant que le jeu n'a pas été vu, il reste.
function suivreLeJeu() {
  let vu = false, absent = 0;
  setInterval(() => execFile("tasklist", ["/FI", "IMAGENAME eq EscapeFromTarkov.exe", "/NH", "/FO", "CSV"], { windowsHide: true }, (e, s) => {
    if (e) return; if (/EscapeFromTarkov/i.test(s)) { vu = true; absent = 0; } else if (vu && ++absent >= 2) app.quit();
  }), 10000);
}
app.on("window-all-closed", () => app.quit());
