export const expressions = {
  base: "neutral",
  l_left: "looking left",
  l_right: "looking right",
  x_cross: "cross-eyed",
  x_shock: "startled",
  g_grimace: "being squeezed",
  g_ouch: "ouch!",
  g_squish: "pinched",
  x_tongue: "playful",
  x_laugh: "laughing",
  x_skeptic: "skeptical",
  x_whistle: "whistling",
  x_smug: "smug",
  x_dizzy: "dizzy",
} as const;

export type Expression = keyof typeof expressions;
export const faceSource = (key: Expression) => `/faces/${key}.webp`;
export const releaseExpressions: Expression[] = ["x_tongue", "x_laugh", "x_skeptic", "x_whistle", "x_smug", "x_cross"];

export const rig = {
  portrait: { x: 0.006, y: 0.008, scale: 0.97 },
  backdrop: { x: 0.5, y: 0.55, r: 0.395 },
  nose: { x: 0.514, y: 0.487, r: 0.048 },
  cheeks: [{ x: 0.409, y: 0.501 }, { x: 0.628, y: 0.489 }],
  cheekRadius: { x: 0.062, y: 0.057 },
  pullRadius: 0.071,
  // [v, left u, right u] along the hairline, temples, inner ears and jaw.
  face: [
    [0.19, 0.44, 0.55], [0.225, 0.397, 0.6], [0.30, 0.339, 0.675],
    [0.355, 0.326, 0.697], [0.43, 0.33, 0.705], [0.52, 0.35, 0.696],
    [0.575, 0.373, 0.673], [0.625, 0.416, 0.628],
    [0.66, 0.469, 0.572], [0.678, 0.505, 0.54],
  ],
  neck: { left: 0.417, right: 0.635, top: 0.625, collar: 0.824 },
  // Taper upward pulls to zero just above the straight hem, below the disc.
  shirtEdge: 0.978,
  shoulder: { left: 0.195, right: 0.832, bottom: 0.895 },
} as const;

export function faceBounds(v: number) {
  const rows = rig.face;
  if (v < rows[0][0] || v > rows[rows.length - 1][0]) return null;
  let i = 1;
  while (v > rows[i][0]) i++;
  const [y, l, r] = rows[i - 1], [next, left, right] = rows[i];
  const t = (v - y) / (next - y);
  return { left: l + (left - l) * t, right: r + (right - r) * t };
}

export function backdropPath(units = 1000) {
  const { x, y, r } = rig.backdrop;
  const arc = `A${r * units},${r * units} 0 0 1`;
  return `M${(x - r) * units},${y * units} ${arc} ${(x + r) * units},${y * units} ${arc} ${(x - r) * units},${y * units}Z`;
}

// Leave the full head free to stretch sideways. Starting the clip at the
// disc equator would slice across a pulled cheek.
export const clipStart = rig.portrait.y + rig.face[rig.face.length - 1][0] * rig.portrait.scale;

export function portraitMaskPath(units = 1000) {
  return `M${-2 * units},${-2 * units}H${3 * units}V${clipStart * units}H${-2 * units}Z ` + backdropPath(units);
}

export function insidePortraitMask(x: number, y: number) {
  const disc = rig.backdrop;
  return y <= clipStart || Math.hypot(x - disc.x, y - disc.y) <= disc.r;
}

// Integer shifts in the 1024px WebPs, fitted to base using a clipped
// colour/alpha difference over outer hair and shoulders. Keep authored poses.
export const registration: Record<Expression, readonly [number, number]> = {
  base: [0, 0], l_left: [-2, 0], l_right: [-4, 0], x_cross: [-6, 0],
  g_grimace: [-6, 4], g_ouch: [-1, 5], g_squish: [-3, 5],
  x_shock: [-2, 2], x_dizzy: [-8, 6], x_laugh: [-10, 1],
  x_skeptic: [-6, 1], x_smug: [-2, 3], x_tongue: [0, 2], x_whistle: [0, 3],
};

export function grabExpression(u: number, v: number): Expression {
  const bounds = faceBounds(v);
  const { neck, shoulder, cheekRadius } = rig;
  if (bounds && u >= bounds.left && u <= bounds.right) {
    const cheek = rig.cheeks.some((p) => Math.hypot((u - p.x) / cheekRadius.x, (v - p.y) / cheekRadius.y) <= 1);
    return cheek ? "g_squish" : "g_grimace";
  }
  if (v < neck.top) return "g_ouch";
  if (u >= neck.left && u <= neck.right) return "g_grimace";
  const overShoulder = u >= shoulder.left && u <= shoulder.right && v < shoulder.bottom;
  return v < neck.collar || overShoulder ? "g_ouch" : "g_grimace";
}
