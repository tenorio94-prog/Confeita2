import type { PitangaState } from './Pitanga3D';

export interface PitangaSurfacePoint {
  x: number;
  y: number;
  z: number;
  fluteWave: number;
  fluteEnv: number;
  baseR: number;
}

export type PitangaEyeMode = 'normal' | 'happy' | 'sleep';

export const PITANGA_FLUTE_COUNT = 6;

/**
 * Evaluates a point on Pitanga's sculpted plush meringue body.
 * Faithfully matches the reference studio frames (00:03 top-down & 00:25-00:36 front):
 * - Rounded cream bottom cushion clearly visible below the coral band (v: 0..0.18)
 * - Snug plush collar waist (v: 0.18..0.31)
 * - Upright, symmetrical plump scalloped body with 6 distinct swirling flutes (v: 0.31..0.68)
 * - Graceful S-curved meringue swirl crown curling right (+X) only at the upper peak (v: 0.62..1.0)
 */
export function evalPitangaSurface(u: number, v: number): PitangaSurfacePoint {
  const clampedV = Math.max(0, Math.min(1, v));
  const theta = u * Math.PI * 2;

  // Taller upright plush meringue span with soft hooked peak at very top
  const tipDrop = Math.pow(Math.max(0, (clampedV - 0.8) / 0.2), 2.0);
  const y = -0.92 + clampedV * 2.16 - tipDrop * 0.14;

  // Upright plump silhouette matching 00:25-00:36 (full rounded lower-mid lobes + sculpted neck + swirl tip)
  let baseR: number;
  if (clampedV < 0.17) {
    // Soft rounded ivory cushion peeking underneath the vermilion collar
    const t = clampedV / 0.17;
    baseR = Math.pow(Math.sin(t * Math.PI * 0.5), 0.52) * 0.82;
  } else if (clampedV < 0.44) {
    // Plump cheeks swelling symmetrically above the collar band
    const t = (clampedV - 0.17) / 0.27;
    baseR = 0.82 + 0.15 * Math.sin(t * Math.PI * 0.62);
  } else if (clampedV < 0.72) {
    // Full scalloped upper shoulders tapering gracefully into the swirl crown
    const t = (clampedV - 0.44) / 0.28;
    baseR = 0.97 * (1 - 0.44 * Math.pow(t, 1.32)) + 0.045 * Math.sin(t * Math.PI);
  } else if (clampedV < 0.91) {
    // Sculpted swirl peak tapering smoothly into the curved tip
    const t = (clampedV - 0.72) / 0.19;
    baseR = 0.543 * (1 - 0.68 * Math.pow(t, 1.05));
  } else {
    // Soft rounded plush meringue tip cap
    const t = (clampedV - 0.91) / 0.09;
    baseR = 0.174 * Math.cos(t * Math.PI * 0.5);
  }

  // Keep lower 60% upright & balanced; curl gracefully to the right (+X) at the upper swirl crown
  const bendT = Math.max(0, (clampedV - 0.56) / 0.44);
  const bendX = Math.pow(bendT, 1.55) * 0.56;
  const bendZ = -Math.pow(bendT, 1.8) * 0.04;

  // 6 distinct plump scalloped flutes spiraling gently upward (matching overhead 00:03 & front 00:25-00:36)
  const twist = clampedV * 1.25;
  const aboveCollar =
    clampedV < 0.23
      ? 0
      : Math.sin(Math.min(1, (clampedV - 0.23) / 0.18) * Math.PI * 0.5);
  const fluteEnv = Math.sin(Math.PI * Math.pow(clampedV, 0.88)) * aboveCollar;

  // Flatten flutes gently only right behind the two eyes so eyes sit symmetrically
  const frontDist = Math.abs(
    Math.atan2(Math.sin(theta - Math.PI * 0.5), Math.cos(theta - Math.PI * 0.5))
  );
  const frontZone =
    Math.exp(-Math.pow(frontDist / 0.62, 2)) *
    Math.exp(-Math.pow((clampedV - 0.41) / 0.15, 2));

  // Rounded pillowy lobes with crisp valleys that catch directional studio light
  const rawCos = (Math.cos(PITANGA_FLUTE_COUNT * (theta - twist)) + 1) * 0.5;
  const fluteWave = Math.pow(rawCos, 0.62) * 2 - 1;

  const fluteStrength = 0.195 * fluteEnv * (1 - 0.68 * frontZone);
  const r = Math.max(0.0005, baseR * (1 + fluteStrength * fluteWave));

  return {
    x: bendX + Math.cos(theta) * r,
    y,
    z: bendZ + Math.sin(theta) * r,
    fluteWave,
    fluteEnv,
    baseR,
  };
}

/**
 * Finds the exact front-facing surface position (+Z hemisphere) for a given (x, v)
 * so eyes and facial arcs sit cleanly on the plush cheek with zero mesh clipping.
 */
export function sampleFrontFacePoint(targetX: number, v: number): {
  x: number;
  y: number;
  z: number;
} {
  let best = evalPitangaSurface(0.25, v);
  let bestErr = Math.abs(best.x - targetX);
  // Scan front hemisphere u in [0.06, 0.44] (around theta = PI/2 where +Z faces viewer)
  const steps = 96;
  for (let i = 0; i <= steps; i++) {
    const u = 0.06 + (i / steps) * 0.38;
    const pt = evalPitangaSurface(u, v);
    const err = Math.abs(pt.x - targetX);
    if (err < bestErr) {
      bestErr = err;
      best = pt;
    }
  }
  return { x: best.x, y: best.y, z: best.z };
}

/**
 * Computes volume-preserving Pixar squash-and-stretch scale factors.
 * Keeps sx * sy * sz === 1 for organic plush feel.
 */
export function computePitangaSquashScale(syRaw: number): {
  sx: number;
  sy: number;
  sz: number;
} {
  const sy = Math.max(0.76, Math.min(1.26, syRaw));
  const horizontal = 1 / Math.sqrt(sy);
  return { sx: horizontal, sy, sz: horizontal };
}

/**
 * Resolves which eye geometry is visible:
 * - 'happy': adorable thin upward ^ ^ arcs (celebrating or brief happy bounce)
 * - 'sleep': soft downward calm arcs
 * - 'normal': tall glossy obsidian capsules with elongated vertical catchlights
 */
export function resolvePitangaEyeMode(
  state: PitangaState,
  happyFlashActive: boolean
): PitangaEyeMode {
  if (state === 'sleeping') return 'sleep';
  if (state === 'celebrating' || happyFlashActive) return 'happy';
  return 'normal';
}
