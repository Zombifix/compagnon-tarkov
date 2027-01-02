// L'app est écrite en français. En anglais, chaque texte est remplacé quand il arrive à l'écran, d'après en.json : le reste du code ne change pas.
// en.json est fait par outils/langue/assembler.mjs. Dans une phrase, « {} » est une valeur : elle est traduite à son tour. Un bloc translate="no" reste tel quel.
const ATTRIBUTS = ["title", "aria-label", "placeholder", "alt", "aria-valuetext", "data-t"];
const FR = /[éèêàçùîôœâ«’]|(^|[\s'(])((l|d|n|s|j|qu)'(?=\p{L})|(le|la|les|des|du|un|une|dans|sur|pas|avec|pour|ton|ta|tes|mes|au|aux|en|et|ou|de|par|chez|très|tu|il|elle|que|qui|puis|ensuite|aucun|aucune|tous|toutes|tout|avant|vers|sans|depuis|prends|sors|trouve|tue|magasin)(?![\p{L}'-])|\d+re\b)/iu, francais = t => FR.test(t.replace(/\b\p{Lu}{2,}\b/gu, "X"));
const net = s => s.replace(/\s+/g, " ").replace(/’/g, "'").trim(), casse = s => s[0] === s[0].toUpperCase() ? s[0].toLowerCase() + s.slice(1) : s[0].toUpperCase() + s.slice(1);
const nombres = s => s.replace(/(\d) h (?=\d\d(?!\d))/g, "$1:").replace(/(\d),(?=\d)/g, "$1.").replace(/(\d)[\s\u00a0\u202f](?=\d{3}(?!\d))/g, "$1,").replace(/(\d)[\s\u00a0\u202f]%/g, "$1%"); // 1 250 000 devient 1,250,000 ; 2,5 devient 2.5
const LIENS = [[". ", ". "], [" : ", ": "], [", ", ", "], [" · ", " · "], [" et ", " and "], [" ou ", " or "], [" + ", " + "], [" / ", " / "], [" ×", " ×"]];
export function dictionnaire(table) {
  const exact = new Map(), motifs = [], bouts = new Map(), vus = new Map();
  for (const [fr, en] of Object.entries(table)) {
    const a = net(fr).split("{}"); if (a.length === 1) { exact.set(net(fr), en); continue; }
    const rangs = [...en.matchAll(/\{(\d?)\}/g)].map((m, i) => m[1] ? m[1] - 1 : i), b = en.split(/\{\d?\}/), suite = rangs.every((r, i) => r === i);
    const ajouter = (x, y, r, rang) => { const lettres = x.join("").replace(/[^\p{L}\d]/gu, "").length; if (lettres > (rang ? 2 : 0)) motifs.push({ cle: x.reduce((m, s) => s.length > m.length ? s : m, ""), re: new RegExp("^" + x.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.*?)") + "$", "s"), y, r, poids: x.join("").length - rang }); };
    ajouter(a, b, rangs, 0);
    if (suite) for (let i = 0; i < a.length; i++) for (let j = i; j < a.length; j++) { // une icône ou un mot en gras coupe la phrase à l'écran : ses morceaux comptent aussi
      if (j - i === a.length - 1) continue; const x = a.slice(i, j + 1), y = b.slice(i, j + 1); x[0] = x[0].trimStart(); y[0] = y[0].trimStart(); x[x.length - 1] = x.at(-1).trimEnd(); y[y.length - 1] = y.at(-1).trimEnd();
      if (x.length === 1) { if (/\p{L}{2}/u.test(x[0]) && y[0] && !bouts.has(x[0])) bouts.set(x[0], y[0]); } else ajouter(x, y, x.slice(1).map((_, k) => k), 1000);
    }
  }
  motifs.sort((a, b) => b.poids - a.poids);
  const mot = s => exact.get(s) ?? bouts.get(s), direct = s => { const r = mot(s); if (r !== undefined) return r; const t = mot(casse(s)); return t && casse(t); };
  // Rend la traduction, ou null si du français reste. « sûr » : trouvé dans le dictionnaire.
  function chercher(s, n = 0) {
    if (!/\p{L}{2}/u.test(s) && !francais(s)) return { t: nombres(s), sur: true }; if (vus.has(s)) return vus.get(s); const fin = r => (n > 3 || vus.set(s, r), r);
    const d = direct(s); if (d !== undefined) return fin({ t: d, sur: true }); if (n > 5 || s.length > 700) return francais(s) ? null : { t: nombres(s) };
    for (const m of motifs) { if (!s.includes(m.cle)) continue; const x = m.re.exec(s); if (!x) continue;
      const v = x.slice(1).map(c => { const k = net(c); if (!k) return c; const r = chercher(k, n + 1); return r && c.match(/^\s*/)[0] + r.t + c.match(/\s*$/)[0]; }); if (v.includes(null)) continue;
      return fin({ t: m.y.reduce((t, l, i) => t + (i ? v[m.r[i - 1]] : "") + l, ""), sur: true }); }
    for (const [sep, en] of LIENS) { const l = s.split(sep); if (l.length < 2) continue; const r = l.map(x => x.trim() ? chercher(net(x), n + 1) : { t: x }); if (r.every(Boolean) && (en.trim() !== sep.trim() || r.some(x => x.sur))) return fin({ t: r.map(x => x.t).join(en), sur: true }); }
    const compte = /^(\d[\d\s]*) (\p{L}.*)$/su.exec(s), quoi = compte && direct(compte[2]); if (quoi) return fin({ t: nombres(compte[1]) + " " + quoi, sur: true }); // « 12 tiroirs »
    const nu = /^([^\p{L}\d«"(]*)(.*?)([\s.,:;…?!›↗]*)$/su.exec(s); if (nu[1] || nu[3]) { const r = chercher(nu[2], n + 1); if (r?.sur) return fin({ t: nu[1] + r.t + nu[3].replace(/ (?=[:;?!])/g, ""), sur: true }); }
    return fin(francais(s) ? null : { t: nombres(s) });
  }
  return { ajouter: (fr, en) => { if (fr && en && fr !== en && !exact.has(net(fr))) { exact.set(net(fr), en); vus.clear(); } }, chercher, traduire: s => { const k = net(s); return k ? s.match(/^\s*/)[0] + (chercher(k)?.t ?? nombres(k)) + s.match(/\s*$/)[0] : s; } };
}
let dico = null, langue = "fr"; const faits = new Map(), vus = new Map(); // ce qui est passé à l'écran, pour outils/langue/parcourir.cjs
const dire = s => { const k = net(s), r = dico.traduire(s); if (/\p{L}{2}/u.test(k) && !vus.has(k)) vus.set(k, [net(r), !!dico.chercher(k)?.sur]); return r; };
const fixe = n => !!n?.closest?.("[translate=no],script,style");
function poser(n, a) { // a : le nom d'un attribut, ou rien pour un texte
  const fr = a ? n.getAttribute(a) : n.data; if (!fr?.trim()) return; const m = faits.get(n) || {}, k = a || "texte"; if (m[k]?.en === fr) return; if (a === "data-t" && !n.closest("#haut nav,#pages")) return; // ailleurs, data-t est un nom interne
  const en = dire(fr); if (en === fr) return; m[k] = { fr, en }; faits.set(n, m); if (a) n.setAttribute(a, en); else n.data = en;
}
function parcourir(n) {
  if (n.nodeType === 3) return fixe(n.parentElement) || poser(n); if (n.nodeType !== 1 || fixe(n)) return;
  const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, x => x.nodeType === 1 && x.matches("[translate=no],script,style") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
  for (let x = n; x; x = w.nextNode()) if (x.nodeType === 3) poser(x); else for (const a of ATTRIBUTS) if (x.hasAttribute(a)) poser(x, a);
}
const guet = globalThis.MutationObserver && new MutationObserver(l => { for (const r of l) if (r.type === "childList") { r.addedNodes.forEach(parcourir); r.removedNodes.forEach(oublier); } else if (!fixe(r.target.nodeType === 3 ? r.target.parentElement : r.target)) poser(r.target, r.attributeName); });
const oublier = n => { if (n.isConnected) return; faits.delete(n); if (n.nodeType === 1) for (const w = document.createTreeWalker(n); w.nextNode();) faits.delete(w.currentNode); };
export const parle = () => langue, releve = () => [...vus];
// La langue de l'app. Les objets, les boss et les consignes sans traduction à nous prennent les mots anglais du jeu.
export async function parler(l, { jeu, C } = {}) {
  if (l === langue) return;
  if (l === "en") {
    if (!dico) { const r = await fetch("en.json"); if (!r.ok) throw new Error("en.json " + r.status); dico = dictionnaire(await r.json()); for (const [fr, court, en, c] of Object.values(C?.objets || {})) { dico.ajouter(fr, en); dico.ajouter(court, c); } for (const b of jeu?.cartes.flatMap(c => c.boss) || []) dico.ajouter(b.nom, b.en); } for (const o of jeu?.quetes.flatMap(q => q.objectifs) || []) if (o.en) { dico.ajouter(o.texte, o.en); if (!/^(Livre|Trouve) : /.test(o.fais)) dico.ajouter(o.fais, o.en); }
    langue = l; parcourir(document.body); guet.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTS });
  } else { guet.disconnect(); langue = l; for (const [n, m] of faits) for (const k in m) if (k === "texte") { if (n.data === m[k].en) n.data = m[k].fr; } else if (n.getAttribute(k) === m[k].en) n.setAttribute(k, m[k].fr); faits.clear(); }
  document.documentElement.lang = l;
}
