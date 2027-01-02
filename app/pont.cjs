// Le seul lien entre l'écran et le logiciel : le volet du wiki, les captures que tu prends, si tu l'as demandé, et la version de l'app.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("volet", { ouvrir: (url, r, image, seules) => ipcRenderer.invoke("volet:ouvrir", url, r, image, seules), placer: r => ipcRenderer.invoke("volet:placer", r), fermer: () => ipcRenderer.invoke("volet:fermer"), ecouter: f => ipcRenderer.on("volet:etat", (_e, x) => f(x)) });
contextBridge.exposeInMainWorld("captures", { suivre: (oui, touche) => ipcRenderer.invoke("captures:suivre", !!oui, touche || ""), ecouter: f => ipcRenderer.on("captures:neuve", (_e, x, plein) => f(x, plein)) });
contextBridge.exposeInMainWorld("version", { lire: () => ipcRenderer.invoke("version:lire"), relancer: () => ipcRenderer.invoke("version:relancer"), ecouter: f => ipcRenderer.on("version:change", () => f()) });
