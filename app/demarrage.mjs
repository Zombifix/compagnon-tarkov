// Le point d'entrée : une seule app à la fois, la mise à jour, puis le logiciel. Ce fichier reste minuscule : s'il casse, plus aucune mise à jour ne peut réparer l'app.
import { app, dialog } from "electron"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { journal, mettreAJour } from "./maj.mjs";
const ICI = path.dirname(fileURLToPath(import.meta.url)), RACINE = path.join(ICI, ".."), LOCAL = process.env.TARKOV_LOCAL || path.join(RACINE, "local"), noter = journal(LOCAL);
fs.mkdirSync(LOCAL, { recursive: true });
app.setPath("userData", path.join(LOCAL, "navigateur"));
if (!app.requestSingleInstanceLock()) app.exit(0);
else try {
  const { depot, date } = JSON.parse(fs.readFileSync(path.join(ICI, "package.json"), "utf8"));
  await mettreAJour({ racine: RACINE, local: LOCAL, noter, depot, date });
  await import("./principal.mjs"); // après la mise à jour : tout se charge déjà neuf
} catch (e) {
  noter("Démarrage impossible : " + e.stack);
  dialog.showErrorBox("Compagnon Tarkov", "L'app n'a pas pu démarrer. Relance-la dans un moment : elle prendra la version suivante.\n\n" + e.message);
  app.exit(1);
}
