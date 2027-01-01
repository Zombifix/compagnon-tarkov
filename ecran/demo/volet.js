// Le wiki, à droite dans l'app. Dans un simple navigateur, le lien s'ouvre comme d'habitude.
import { e, ic } from "../outils.js"; import { fermer, rendre } from "./demo.js"; const pont = window.volet; let el = null, dedans = false, photo = null, vu = false, prevue = "", enCours = null; export const present = !!pont;
const place = () => { const r = el.querySelector(".page-wiki").getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
const etat = t => { const n = el?.querySelector(".page-wiki p"); if (n) n.textContent = t; };
const oter = () => { if (!dedans) el?.remove(); el = null; dedans = false; photo = null; };
const charger = async (u, image, noms) => { const la = el; enCours = noms ? { u, image } : null; if (!await pont.ouvrir(u, place(), image || "", noms) && el === la) etat("Cette page ne s'ouvre pas ici. Essaie dans ton navigateur."); };
// Dans une fiche : la page du wiki prend la place prévue, et s'en va avec la fiche.
export const integrer = (boite, u, image, noms) => { if (!dedans) oter(); const deja = el === boite; el = boite; dedans = true; etat("J'ouvre la page du wiki"); setTimeout(() => { if (el === boite && boite.isConnected) charger(u, image, noms); }, deja ? 0 : 220); }; // le temps que la fiche soit en place
export const quitter = () => { if (dedans) { oter(); pont.fermer(); } };
// Une photo du wiki dans une page : la vraie page, réduite à cette image. Elle passe devant tout le reste, donc elle s'efface dès que sa place n'est plus entièrement libre.
export const poserPhoto = (boite, u, noms, agrandir) => { if (!pont) return; if (!dedans) oter(); el = boite; dedans = true; vu = false; photo = { u, noms, agrandir }; suivre(); };
export const preparer = (u, noms) => { if (!pont || el || prevue === u || !noms.length) return; prevue = u; pont.ouvrir(u, { x: 0, y: 0, width: 480, height: 270 }, "", noms); pont.fermer(); };
function suivre() {
  if (!photo || !el?.isConnected) return; const r = place(), d = el.closest("[data-defile]").getBoundingClientRect(), libre = !el.closest("[inert]") && r.y >= d.y - 1 && r.y + r.height <= d.bottom + 1 && !document.querySelector(".autre[open]");
  if (!libre) { if (vu) pont.fermer(); vu = false; } else if (vu) pont.placer(r); else { vu = true; prevue = photo.u; pont.ouvrir(photo.u, r, "", photo.noms); }
}
function montrer(u, titre) {
  if (dedans) { quitter(); fermer(); quitter(); }
  if (!el) { el = document.createElement("section"); el.id = "volet"; el.setAttribute("aria-label", "Le wiki"); document.body.append(el); }
  el.innerHTML = `<header><b>${e(titre)}</b><a class="l-lien" href="${e(u)}" target="_blank" rel="noopener" data-dehors>Ouvrir dans ton navigateur</a><button class="l-btn l-second" data-a="volet-fermer" aria-label="Fermer le wiki">${ic("croix")}Fermer</button></header><div class="page-wiki"><p>J'ouvre la page du wiki</p></div>`;
  charger(u);
}
if (pont) {
  for (const t of ["scroll", "toggle", "resize", "transitionend"]) addEventListener(t, suivre, true);
  pont.ecouter(x => { if (x.etat === "agrandir") photo?.agrandir(); else if (x.etat === "sans-photo" && enCours && el && !photo) charger(enCours.u, enCours.image); else if (photo && (x.etat === "sans-photo" || x.etat === "panne")) { prevue = ""; el.classList.add("rate"); etat("La photo du wiki ne répond pas."); } else if (x.etat === "ferme" && photo) { vu = false; suivre(); } else if (x.etat === "ferme") dedans ? fermer() : (oter(), rendre()); else if (x.etat === "panne") etat("La page du wiki ne répond pas. Essaie dans ton navigateur."); else if (x.etat === "titre" && x.titre && el && !dedans) el.querySelector("header b").textContent = x.titre; });
  document.addEventListener("click", ev => { const a = ev.target.closest('a[href^="https://escapefromtarkov.fandom.com/"]'); if (!a || "dehors" in a.dataset) return; ev.preventDefault(); ev.stopPropagation(); montrer(a.href, a.dataset.titre || "Le wiki"); }, true);
  addEventListener("resize", () => { if (el && !photo) pont.placer(place()); }); document.addEventListener("keydown", ev => { if (ev.key === "Escape" && el && !dedans) { ev.stopPropagation(); actions["volet-fermer"](); } }, true);
}
export const actions = { "volet-fermer": () => { if (!el) return; const cote = !dedans; oter(); pont.fermer(); if (cote) rendre(); } };
