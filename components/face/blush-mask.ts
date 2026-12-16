import { faceBounds, rig } from "./portrait-rig";

// Small, expression-registered masks are prepared once at texture upload, never
// during animation. All coordinates are portrait UVs, so the mesh carries the
// flush with the skin when a cheek is pulled.
export const BLUSH_SIZE = 256;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const gaussian = (u: number, v: number, x: number, y: number, rx: number, ry: number, slope = 0) => {
  const dx = u - x;
  const dy = v - y - slope * dx;
  return Math.exp(-0.5 * ((dx / rx) ** 2 + (dy / ry) ** 2));
};

let distribution: Float32Array | undefined;

function facialDistribution() {
  if (distribution) return distribution;
  distribution = new Float32Array(BLUSH_SIZE * BLUSH_SIZE);
  const { cheeks: [left, right], nose } = rig;
  for (let y = 0; y < BLUSH_SIZE; y++) {
    const v = (y + 0.5) / BLUSH_SIZE;
    const face = faceBounds(v);
    if (!face) continue;
    for (let x = 0; x < BLUSH_SIZE; x++) {
      const u = (x + 0.5) / BLUSH_SIZE;
      const edge = smooth(0, 0.036, Math.min(u - face.left, face.right - u));
      if (!edge) continue;
      const field = gaussian(u, v, left.x, left.y, 0.048, 0.042, 0.18)
        + gaussian(u, v, right.x, right.y, 0.048, 0.042, -0.18)
        + 0.39 * gaussian(u, v, nose.x, nose.y, 0.03, 0.029);
      // Protect the lids and the widest open mouths, including during pulls.
      const bridge = 1 - smooth(0.019, 0.042, Math.abs(u - nose.x));
      const eyes = Math.max(smooth(0.422, 0.49, v), bridge * smooth(0.37, 0.45, v));
      const mouth = 1 - smooth(0.75, 1.4, Math.hypot((u - 0.523) / 0.09, (v - 0.567) / 0.065));
      distribution[y * BLUSH_SIZE + x] = Math.min(1, field) * edge * eyes * (1 - mouth);
    }
  }
  return distribution;
}

export function createBlushMask(pixels: Uint8ClampedArray) {
  const shape = facialDistribution();
  const mask = new Uint8Array(BLUSH_SIZE * BLUSH_SIZE);
  for (let i = 0; i < mask.length; i++) {
    if (!shape[i]) continue;
    const r = pixels[i * 4], g = pixels[i * 4 + 1], b = pixels[i * 4 + 2];
    // Measured warm skin colours: exclude dark hair/brows, neutral eye whites
    // and teeth, and red lips. Soft confidence retains the skin's shading.
    const skin = smooth(80, 155, r) * smooth(6, 18, g - b)
      * smooth(20, 52, r - g) * smooth(0.34, 0.58, g / Math.max(r, 1));
    mask[i] = Math.round(255 * shape[i] * skin * pixels[i * 4 + 3] / 255);
  }
  return mask;
}
