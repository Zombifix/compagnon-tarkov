// Un pas de ressort sans rebond : il garde son élan quand la cible change en route, la caméra ne saute donc jamais.
export function ressort(x, cible, elan, w, dt) { const d = x - cible, j = (elan + w * d) * dt, f = Math.exp(-w * dt); return [cible + (d + j) * f, (elan - w * j) * f]; }
