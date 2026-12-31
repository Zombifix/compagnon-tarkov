// Le wiki dans l'app : la vraie page, ouverte à droite quand tu cliques. Elle vit à part, ne voit rien de l'app et ne sort pas du wiki.
const WIKI = "escapefromtarkov.fandom.com";
export const permise = u => { try { const x = new URL(u); return x.protocol === "https:" && x.host === WIKI && !x.username; } catch { return false; } };
export const cadre = (r, [L, H]) => { const n = ["x", "y", "width", "height"].map(k => Math.round(Number(r?.[k]))); if (n.some(v => !Number.isFinite(v) || v < 0) || n[2] < 50 || n[3] < 50 || n[0] + n[2] > L + 2 || n[1] + n[3] > H + 2) return null; return { x: n[0], y: n[1], width: n[2], height: n[3] }; };
// Exécuté dans la page du wiki : aller à l'image demandée, en grand, et y rester tant que la page bouge. Un geste de ta part et on te laisse faire.
function viser(image, ancre) {
  const net = s => { try { s = decodeURIComponent(s); } catch { /* nom déjà lisible */ } return s.replace(/ /g, "_").toLowerCase(); }, adresse = i => i.dataset.src || i.src, nom = i => i.dataset.imageKey || adresse(i).split("/revision/")[0].split("/").pop();
  window.__arreter?.(); let fini = false; const vue = image && [...document.images].find(i => net(nom(i)) === net(image)), but = vue || document.getElementById(ancre); if (!but) return false;
  if (vue) { vue.src = adresse(vue).replace(/\/scale-to-width-down\/\d+/, ""); vue.removeAttribute("srcset"); vue.classList.remove("lazyload"); vue.style.cssText = "width:100%;height:auto;max-width:none"; for (let f = vue.parentElement; f && !f.matches("ul,.mw-parser-output,body"); f = f.parentElement) if (f.matches("figure,.thumb,.thumbinner,.gallerybox,.gallerybox *,a.image,a.mw-file-description")) f.style.cssText = "float:none;display:block;width:100%;max-width:none;height:auto;margin:0 0 1em"; }
  const aller = () => fini || but.scrollIntoView({ block: vue ? "center" : "start", behavior: "instant" }), o = new ResizeObserver(aller); o.observe(document.body); if (vue) vue.addEventListener("load", aller, { once: true });
  const stop = window.__arreter = () => { fini = true; o.disconnect(); removeEventListener("scroll", aller); }; for (const t of ["wheel", "pointerdown", "keydown"]) addEventListener(t, stop, { once: true, passive: true }); addEventListener("scroll", aller); setTimeout(stop, 8000); aller(); return true; // le wiki défile de lui-même vers son titre, une demi-seconde après
}
// Exécuté dans la page du wiki : la photo demandée seule, sur toute la place. Les autres se préparent derrière. Rien n'est accepté à ta place sur les cookies.
function isoler(liste) {
  const net = s => { try { s = decodeURIComponent(s); } catch { /* nom déjà lisible */ } return s.replace(/ /g, "_").toLowerCase(); }, trouver = n => { const i = [...document.images].find(i => net(i.dataset.imageKey || (i.dataset.src || i.src).split("/revision/")[0].split("/").pop()) === net(n)); return i && (i.dataset.src || i.src).replace(/\/scale-to-width-down\/\d+/, ""); };
  document.getElementById("__photo")?.remove(); const l = liste.map(trouver); if (!l[0]) return false;
  const f = document.createElement("div"), i = new Image(); f.id = "__photo"; f.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#0d0e0b;cursor:zoom-in"; i.style.cssText = "display:block;width:100%;height:100%;object-fit:contain"; const nu = document.createElement("style"); nu.textContent = "html,body{overflow:hidden!important}"; f.append(i, nu); document.documentElement.append(f); // sans barres de défilement
  return new Promise(ok => { i.onload = () => { const forme = i.naturalWidth / i.naturalHeight, place = innerWidth / innerHeight; if (Math.abs(forme / place - 1) < .2) i.style.objectFit = "cover"; for (const u of l.slice(1)) if (u) new Image().src = u; ok(true); }; i.onerror = () => { f.remove(); ok(false); }; i.src = l[0]; });
}
export function brancherVolet({ WebContentsView, ipcMain, session }, fenetre, base) {
  let ouvert = false, vue = null, page = "", prete = false, rate = false, cible = ["", ""], seules = null; const sans = u => u.split("#")[0], dansPage = c => vue.webContents.executeJavaScript(c).catch(() => false);
  const defiler = () => vue && dansPage(`document.getElementById("__photo")?.remove();(${viser})(${cible.map(x => JSON.stringify(x)).join()})`);
  const montrer = async () => { const v = vue, l = seules; if (!l) { if (ouvert) v.setVisible(true); dire("pret"); return defiler(); } const ok = await dansPage(`(${isoler})(${JSON.stringify(l)})`); if (vue !== v || seules !== l) return; if (ok && ouvert) v.setVisible(true); dire(ok ? "pret" : "sans-photo"); };
  const dire = (etat, titre = "") => { if (!fenetre.isDestroyed()) fenetre.webContents.send("volet:etat", { etat, titre }); }, chezNous = ev => ev.senderFrame === fenetre.webContents.mainFrame && ev.senderFrame.url.startsWith(base);
  const s = session.fromPartition("persist:wiki"); s.setPermissionRequestHandler((_c, _p, repondre) => repondre(false)); s.setPermissionCheckHandler(() => false); s.on("will-download", ev => ev.preventDefault());
  s.setUserAgent(s.getUserAgent().replace(/ (?!Mozilla|Chrome|Electron|Safari|AppleWebKit)[^ ()/]+\/[\w.-]+(?= Chrome\/)/, "")); // le nom de l'app n'a pas à voyager ; Electron, lui, reste annoncé
  const fermer = () => { if (!vue) return; const v = vue; vue = null; page = ""; prete = false; if (!fenetre.isDestroyed()) fenetre.contentView.removeChildView(v); v.webContents.close(); };
  const cacher = () => { ouvert = false; if (vue) { vue.setVisible(false); } }; // la page reste chargée : la rouvrir est immédiat
  function creer() {
    const v = new WebContentsView({ webPreferences: { session: s, sandbox: true, contextIsolation: true, nodeIntegration: false } }), c = v.webContents; v.setBackgroundColor("#12140f");
    const garder = (ev, u) => { if (!permise(u)) ev.preventDefault(); else if (ev.type !== "will-redirect") { page = ""; cible = ["", ""]; } }; // tu as suivi un lien : la page gardée n'est plus celle qu'on croit
    c.on("will-navigate", garder); c.on("will-redirect", (ev, u, _i, principal) => { if (principal) garder(ev, u); });
    c.setWindowOpenHandler(({ url }) => { if (permise(url)) c.loadURL(url).catch(() => {}); return { action: "deny" }; });
    c.on("before-input-event", (ev, i) => { if (i.type === "keyDown" && i.key === "Escape") { ev.preventDefault(); cacher(); dire("ferme"); fenetre.webContents.focus(); } });
    c.on("page-title-updated", (_e, t) => dire("titre", t.replace(/ [-–|] The Official.*$/, ""))); c.on("dom-ready", () => { if (vue === v && !rate) { prete = true; montrer(); } });
    c.on("before-mouse-event", (ev, m) => { if (seules && m.type === "mouseDown") { ev.preventDefault(); dire("agrandir"); } });
    c.on("did-fail-load", (_e, code, _d, _u, principal) => { if (principal && code !== -3 && vue === v) { rate = true; page = ""; v.setVisible(false); dire("panne"); } }); // -3 : une page quittée avant la fin, pas une panne
    return v;
  }
  ipcMain.handle("volet:ouvrir", (ev, url, r, image, liste) => { const b = cadre(r, fenetre.getContentSize()); if (!chezNous(ev) || !permise(url) || !b) return false;
    ouvert = true; cible = [String(image || "").slice(0, 300), url.split("#")[1] || ""]; seules = Array.isArray(liste) && liste.length ? liste.slice(0, 20).map(x => String(x).slice(0, 300)) : null; if (!vue) { vue = creer(); vue.setVisible(false); fenetre.contentView.addChildView(vue); } vue.setBounds(b);
    if (page === sans(url)) { if (prete) montrer(); return true; } // la même page : rien à recharger
    page = sans(url); prete = rate = false; vue.setVisible(false); vue.webContents.loadURL(url).catch(() => {}); return true; });
  ipcMain.handle("volet:placer", (ev, r) => { const b = cadre(r, fenetre.getContentSize()); if (chezNous(ev) && b) vue?.setBounds(b); });
  ipcMain.handle("volet:fermer", ev => { if (chezNous(ev)) cacher(); }); fenetre.webContents.on("did-navigate", fermer); // l'écran rechargé ne laisse pas un volet orphelin
}
