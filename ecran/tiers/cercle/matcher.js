// matcher.ts de Wilsman/cultist-circle (licence MIT, voir LICENSE.md), types retirés.
// Ajout : un second nom, en français (textFr), dessiné à part ; le meilleur des deux compte.
// Ajout : un nom trop long est coupé à droite en jeu, à gauche sur l'image modèle ; on le laisse glisser.
// Icon index and cell matching.


import {
  cellFeatures,
  dot,
  quantise,
  rotateClockwise,
  shiftedTextScore,
  TEMPLATE_SLOT_PX,
  textHeight,
  textWidthFor,


} from "./features.js";


















































const sizeKey = (w        , h        ) => `${w}x${h}`;

function templateFeatures(image          , slotsWide        , slotsHigh        ) {
  return cellFeatures(image, 0, 0, image.width, image.height, slotsWide, slotsHigh);
}

function expectedSize(slots        )         {
  return slots * TEMPLATE_SLOT_PX + 1;
}

/** Right-aligns a text map into a different width (cropping on the left). */
function realignText(
  text              ,
  fromWidth        ,
  toWidth        ,
)               {
  const height = textHeight();
  const out = new Float32Array(toWidth * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < toWidth; x++) {
      const sx = fromWidth - toWidth + x;
      if (sx >= 0 && sx < fromWidth) out[y * toWidth + x] = text[y * fromWidth + sx];
    }
  }
  let norm = 0;
  for (let i = 0; i < out.length; i++) norm += out[i] * out[i];
  norm = Math.sqrt(norm);
  if (norm > 0) for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}

export function createIconIndex()            {
  return { bySize: new Map(), size: 0 };
}

export function addTemplate(
  index           ,
  slotsWide        ,
  slotsHigh        ,
  template              ,
)       {
  const key = sizeKey(slotsWide, slotsHigh);
  const list = index.bySize.get(key) ?? [];
  list.push(template);
  index.bySize.set(key, list);
  index.size++;
}

/**
 * Adds an item's upright template and, for non-square items, its rotated
 * one. Returns false when the grid image does not have the expected size.
 */
export function addCatalogIcon(index           , item             )          {
  const { width: w, height: h } = item;
  if (item.grid.width !== expectedSize(w) || item.grid.height !== expectedSize(h)) {
    return false;
  }

  // Art features skip the short-name band, so the grid image serves both.
  const upright = templateFeatures(item.grid, w, h);
  const fr = item.nomFr ? cellFeatures(item.nomFr, 0, 0, item.nomFr.width, 64, w, 1) : null;
  addTemplate(index, w, h, {
    itemId: item.id,
    shortName: item.shortName,
    rotated: false,
    features: {
      artCoarse: quantise(upright.artCoarse),
      artFine: quantise(upright.artFine),
      textWidth: upright.textWidth,
      text: quantise(upright.text),
      textFr: fr && quantise(fr.text),
    },
  });

  if (w !== h) {
    // In-game, rotated items keep their short name upright in the corner.
    const rotated = templateFeatures(rotateClockwise(item.grid), h, w);
    addTemplate(index, h, w, {
      itemId: item.id,
      shortName: item.shortName,
      rotated: true,
      features: {
        artCoarse: quantise(rotated.artCoarse),
        artFine: quantise(rotated.artFine),
        textWidth: textWidthFor(h),
        text: quantise(realignText(upright.text, upright.textWidth, textWidthFor(h))),
        textFr: fr && quantise(realignText(fr.text, fr.textWidth, textWidthFor(h))),
      },
    });
  }
  return true;
}

export function buildIconIndex(icons                       )            {
  const index = createIconIndex();
  for (const item of icons) addCatalogIcon(index, item);
  return index;
}

/** Le texte touche le bord gauche : le nom est plus long que la case. */
const coupe = ({ values }, w) => { for (let i = 0; i < values.length; i += w) if (values[i] > 25) return true; return false; };

const COARSE_KEEP = 25;
const ART_WEIGHT = 0.35;
const TEXT_WEIGHT = 0.65;

/** Below both of these a cell has no short name and flat art: empty slot. */
const EMPTY_TEXT_INK = 0.01;
const EMPTY_ART_CONTRAST = 12;

export function matchCell(features              , index           )             {
  const templates =
    index.bySize.get(sizeKey(features.slotsWide, features.slotsHigh)) ?? [];

  if (features.textInk < EMPTY_TEXT_INK && features.artContrast < EMPTY_ART_CONTRAST) {
    return { empty: true, matches: [], margin: 0 };
  }

  // Shortlist by art and by text separately: either can be unreliable on its
  // own (a re-rendered icon, a name partly hidden by artwork), and a combined
  // coarse score would drop the right item whenever one of them is.
  const byArt = templates
    .map((template) => ({ template, score: dot(features.artCoarse, template.features.artCoarse) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, COARSE_KEEP);
  // Le nom est parfois un ou deux pixels plus haut que sur l'image modèle : on présélectionne avec ces décalages aussi.
  const bas = [0, 2].map((d) => { const v = new Float32Array(features.text.length); v.set(features.text.subarray(0, v.length - d * features.textWidth), d * features.textWidth); return v; });
  const byText = templates
    .map((template) => ({ template, score: Math.max(...bas.flatMap((t) => [dot(t, template.features.text), template.features.textFr ? dot(t, template.features.textFr) : -1])) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, COARSE_KEEP);
  const coarse = [...new Set([...byArt, ...byText].map((c) => c.template))].map(
    (template) => ({ template }),
  );

  const matches              = coarse
    .map(({ template }) => {
      const artScore = dot(features.artFine, template.features.artFine);
      const noms = [template.features.text, template.features.textFr].filter(Boolean).map((nom) => shiftedTextScore(
        features.text,
        features.textWidth,
        nom,
        template.features.textWidth,
        coupe(nom, template.features.textWidth) ? 9 : 2,
        2,
      ));
      const textScore = Math.max(...noms);
      return {
        itemId: template.itemId,
        shortName: template.shortName,
        rotated: template.rotated,
        artScore,
        textScore,
        score: ART_WEIGHT * artScore + TEXT_WEIGHT * textScore,
      };
    })
    .sort((a, b) => b.score - a.score);

  const best = matches[0];
  const runnerUp = matches.find((m) => best && m.itemId !== best.itemId);
  const margin = best && runnerUp ? best.score - runnerUp.score : best ? best.score : 0;
  return { empty: false, matches: matches.slice(0, 5), margin };
}
