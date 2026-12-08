// resources/js/city/cityGrid.js
//
// PURE LOGIC (no three.js, no React). The lot grid of the Verse Forge city and
// the "what building does a tap create?" rule.
//
// Lots: the city is a grid of square lots. A lot is addressed by integer
//   (i, k):  i = column (left/right),  k = row (k grows AWAY from the camera).
// One building per lot, so buildings can never overlap.
//
// KEEP IN SYNC with the constants at the top of
// app/Http/Controllers/Api/CityController.php (bounds, costs, enums).

import { makeRng } from "./generator/prng.js";
import { PALETTE_IDS } from "./generator/index.js";

export const CITY = {
  PLANET_ID: "verse-forge",
  LOT: 18,            // world size of one lot (builder grid units)
  SCALE: 1.4,         // generator units -> world units (tune to taste)
  I_MIN: -3, I_MAX: 3,  // 7 columns
  K_MIN: 0,  K_MAX: 2,  // 3 rows
  GROUND: 0.6,        // grid-space height of the terrain surface
};

// Budget cost per tier (index = tier - 1). Server sends the real values.
export const DEFAULT_COSTS = [4, 8, 12, 16, 20];

export const lotKey = (i, k) => `${i}|${k}`;

export const inBounds = (i, k) =>
  Number.isInteger(i) && Number.isInteger(k) &&
  i >= CITY.I_MIN && i <= CITY.I_MAX && k >= CITY.K_MIN && k <= CITY.K_MAX;

// Centre of a lot in builder grid space (x = left/right, z = depth).
export const lotToGrid = (i, k) => ({ x: i * CITY.LOT, z: k * CITY.LOT });

export const worldToLot = (x, z) => ({
  i: Math.round(x / CITY.LOT),
  k: Math.round(z / CITY.LOT),
});

const ARCH_WEIGHTS = [["habitat", 0.45], ["reactor", 0.25], ["spire", 0.3]];

function pickArchetype(r) {
  let acc = 0;
  for (const [id, w] of ARCH_WEIGHTS) {
    acc += w;
    if (r < acc) return id;
  }
  return ARCH_WEIGHTS[0][0];
}

/**
 * The building a tap on lot (i, k) creates. Deterministic: the same user,
 * lot, variant and settings always give the same building.
 *
 *   archetype / palette: "auto" or an explicit id
 *   variant: 0 for a fresh build; "re-roll" increments it
 *
 * Every random roll is drawn in a FIXED order even when overridden, so
 * choosing an archetype never changes the building's seed (and vice versa).
 *
 * "auto" palette = the user's own city palette (derived from their seed), with
 * a 25% chance of another one, so a city has a coherent identity.
 */
export function rollBuilding({ userSeed, i, k, variant = 0, archetype = "auto", tier = 2, palette = "auto" }) {
  const rng = makeRng(userSeed, "city", i, k, variant);
  const rArch = rng.next();
  const rPalette = rng.next();
  const rPaletteAlt = rng.next();
  const seed = Math.floor(rng.next() * 4294967296) >>> 0;

  const userPalette = PALETTE_IDS[(userSeed >>> 0) % PALETTE_IDS.length];
  const autoPalette = rPalette < 0.75
    ? userPalette
    : PALETTE_IDS[Math.floor(rPaletteAlt * PALETTE_IDS.length)];

  return {
    i, k,
    rot: 0,
    variant,
    archetype: archetype === "auto" ? pickArchetype(rArch) : archetype,
    seed,
    tier,
    palette: palette === "auto" ? autoPalette : palette,
    selections: {},   // all slots "auto"
  };
}

// The generator only needs these five fields.
export const toDescriptor = (b) => ({
  archetype: b.archetype,
  seed: b.seed,
  tier: b.tier,
  palette: b.palette,
  selections: b.selections ?? {},
}); 