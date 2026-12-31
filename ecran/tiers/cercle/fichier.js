// Le fichier des empreintes : une entête JSON, puis les vecteurs bout à bout. Repris de index-file.ts de Wilsman/cultist-circle (MIT), pour le navigateur.
import { FEATURE_VERSION } from "./features.js"; import { addTemplate, createIconIndex } from "./matcher.js";
export function encoder(index) {
  const l = [], v = []; for (const [cle, liste] of index.bySize) { const [w, h] = cle.split("x").map(Number); for (const t of liste) { const f = t.features; l.push([t.itemId, t.rotated ? 1 : 0, w, h, f.textWidth, ...[f.artCoarse, f.artFine, f.text, f.textFr].flatMap(q => q ? [+q.scale.toPrecision(5), q.values.length] : [0, 0])]); v.push(f.artCoarse.values, f.artFine.values, f.text.values, ...(f.textFr ? [f.textFr.values] : [])); } }
  const tete = new TextEncoder().encode(JSON.stringify({ v: FEATURE_VERSION, l })), out = new Uint8Array(4 + tete.length + v.reduce((s, x) => s + x.length, 0)); new DataView(out.buffer).setUint32(0, tete.length, true); out.set(tete, 4); let p = 4 + tete.length; for (const x of v) { out.set(new Uint8Array(x.buffer, x.byteOffset, x.length), p); p += x.length; } return out;
}
export function decoder(buf) {
  const n = new DataView(buf).getUint32(0, true), { v, l } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); if (v !== FEATURE_VERSION) throw new Error("empreintes d'une autre version"); const index = createIconIndex(); let p = 4 + n; const q = (scale, k) => { const values = new Int8Array(buf, p, k); p += k; return { values, scale }; };
  for (const [itemId, r, w, h, textWidth, a, an, b, bn, c, cn, d, dn] of l) addTemplate(index, w, h, { itemId, shortName: "", rotated: !!r, features: { artCoarse: q(a, an), artFine: q(b, bn), textWidth, text: q(c, cn), textFr: dn ? q(d, dn) : null } }); return index;
}
