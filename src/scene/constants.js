export const TREE = {
  BASE_Y: -4.3,
  HEIGHT: 9.4,
  get TOP_Y() {
    return this.BASE_Y + this.HEIGHT;
  },
  MAX_RADIUS: 3.25,
  get STAR_Y() {
    return this.TOP_Y + 0.34;
  },
};

/**
 * Smooth outer silhouette radius of the luxury conifer at normalized height h in [0, 1].
 */
export function getTreeEnvelopeRadius(h) {
  const clamped = Math.max(0, Math.min(1, h));
  // Subtle graceful flare near the lower skirt, elegant taper toward the crown
  const taper = Math.pow(1.0 - clamped, 1.06);
  const skirtFlare = 1.0 + 0.1 * Math.pow(1.0 - clamped, 3.0);
  return TREE.MAX_RADIUS * taper * skirtFlare;
}

/**
 * Tiered pine bough modulation so the particle silhouette reads as a sculpted luxury evergreen.
 */
export function getTieredBranchRadius(h, angle) {
  const baseR = getTreeEnvelopeRadius(h);
  // 11 organic overlapping bough tiers from bottom to top
  const tierFreq = 11.0;
  const tierPhase = h * tierFreq;
  const tierFrac = tierPhase - Math.floor(tierPhase);

  // Sawtooth-like organic branch shelf (wider at lower edge of each bough tier, tucked inward above)
  const shelf = 0.78 + 0.28 * Math.pow(1.0 - tierFrac, 0.72);

  // Scalloped radial bough fingers (more branches lower down, fewer near the crown)
  const fingerCount = Math.max(5, Math.round(10 - h * 4));
  const tierTwist = Math.floor(tierPhase) * 1.15;
  const scallop = 0.9 + 0.14 * Math.cos(angle * fingerCount + tierTwist);

  return baseR * shelf * scallop;
}

/**
 * Timeline milestones (in seconds) matching the requested choreography:
 * 0-2s:  Black void with drifting golden stardust
 * 2-5s:  Particles converge into the Christmas tree silhouette
 * 5-7s:  Golden spiral light ribbons unfurl upward around the tree
 * 7-8s:  Top crown star snaps bright ("啪" ignition)
 * 8s+:   Showcase state — slow rotation, breathing glow, rising ribbons, snow, fading copy
 */
export const TIMELINE = {
  DUST_END: 2.0,
  ASSEMBLE_START: 1.9,
  ASSEMBLE_END: 5.1,
  RIBBON_START: 4.95,
  RIBBON_END: 7.05,
  STAR_IGNITE: 7.0,
  SHOWCASE_START: 8.0,
};

export function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}
