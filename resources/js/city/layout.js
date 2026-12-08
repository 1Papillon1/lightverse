// resources/js/city/layout.js
//
// PURE LOGIC (no three.js, no React, no MobX). Everything that decides WHERE a
// building may stand and WHAT a click produces. Because it is pure it runs in
// Node, so the same rules can be unit-tested and mirrored 1:1 in PHP.
//
// A city is stored as small JSON:
//   { v: 1, citySeed: 123456, lots: [
//       { cx, cz, rot, variant, d: { archetype, seed, tier, palette, selections } }
//   ] }
//
// Coordinates: "local" space = the Terrain plane. The CityBuilder group sits on
// the terrain with the same tilt, so local x/z is what you see on the ground.
//   cx 0..cols-1  left -> right
//   cz 0..rows-1  front (nearest the camera) -> back

import { mixKeys } from "../utils/seed.js";
import {
  ARCHETYPE_IDS,
  PALETTE_IDS,
  SLOTS,
  VARIANTS,
  DEFAULT_SELECTIONS,
} from "./generator/index.js";

/* ------------------------------------------------------------------ */
/* Scene constants                                                     */
/* ------------------------------------------------------------------ */

// Measured over 2,250 generated buildings: the widest footprint incl. wings,
// rings and solar arrays is 11.8 units. 13 leaves a road gap and stays safe
// when a building is rotated by 90 degrees.
export const CELL = 13;
export const GRID = { cols: 9, rows: 5 };

// Local z of the front row's centre. With the Forge camera (z ~ 25, y ~ 5,
// fov 75) the nearest visible ground is ~40 units ahead, so -2 (world z -22)
// keeps the front row's bases on screen.
export const FRONT_Z = -2;

// Must match Terrain.jsx on the Verse Forge route. If you change the mesh pose
// there, change it here (or import this from Terrain.jsx).
export const TERRAIN_POSE = {
  position: [0, -25, -20],
  rotationX: -Math.PI / 1.95,
};

// Rotation (about X) that makes a group's local XZ plane coincide with the
// tilted terrain: terrain rotation + 90 degrees.
export const CITY_TILT = TERRAIN_POSE.rotationX + Math.PI / 2;

/* ------------------------------------------------------------------ */
/* Limits (PLACEHOLDERS - tune to your Light economy)                  */
/* ------------------------------------------------------------------ */

export const LIMITS = {
  baseBuildings: 8,
  lightPerExtraBuilding: 20,
  // minimum Light needed to place each tier
  tierUnlock: { 1: 0, 2: 25, 3: 60, 4: 120, 5: 250 },
};

export const MAX_LOTS = GRID.cols * GRID.rows;

export function maxBuildings(light = 0) {
  const extra = Math.floor(Math.max(0, light) / LIMITS.lightPerExtraBuilding);
  return Math.min(MAX_LOTS, LIMITS.baseBuildings + extra);
}

export function maxTier(light = 0) {
  let best = 1;
  for (const [tier, need] of Object.entries(LIMITS.tierUnlock)) {
    if (light >= need) best = Math.max(best, Number(tier));
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Grid maths                                                          */
/* ------------------------------------------------------------------ */

export const cellKey = (cx, cz) => `${cx},${cz}`;

export function parseKey(key) {
  const [cx, cz] = String(key).split(",").map(Number);
  return { cx, cz };
}

export function inGrid(cx, cz) {
  return Number.isInteger(cx) && Number.isInteger(cz)
    && cx >= 0 && cx < GRID.cols && cz >= 0 && cz < GRID.rows;
}

/** Centre of a cell in local space: [x, 0, z]. */
export function cellCenter(cx, cz) {
  return [(cx - (GRID.cols - 1) / 2) * CELL, 0, FRONT_Z - cz * CELL];
}

/** Local point -> cell, or null when outside the grid. */
export function cellFromLocal(x, z) {
  const cx = Math.round(x / CELL + (GRID.cols - 1) / 2);
  const cz = Math.round((FRONT_Z - z) / CELL);
  return inGrid(cx, cz) ? { cx, cz } : null;
}

/** Centre and size of the whole pickable area, local space. */
export function gridBounds() {
  return {
    width: GRID.cols * CELL,
    depth: GRID.rows * CELL,
    centerZ: FRONT_Z - ((GRID.rows - 1) * CELL) / 2,
  };
}

/* ------------------------------------------------------------------ */
/* Descriptors                                                         */
/* ------------------------------------------------------------------ */

/**
 * What a click on cell (cx, cz) produces. Deterministic: the same city seed,
 * cell and variant always give the same building (undo + re-place = same
 * building; "reroll" just bumps `variant`).
 *
 * brush: { archetype: "auto" | id, tier: 1..5, palette: id }
 */
export function descriptorForCell(citySeed, cx, cz, brush, variant = 0) {
  const seed = mixKeys(citySeed, ["lot", cx, cz, variant]);
  const archetype = brush.archetype === "auto" || !ARCHETYPE_IDS.includes(brush.archetype)
    ? ARCHETYPE_IDS[mixKeys(seed, ["archetype"]) % ARCHETYPE_IDS.length]
    : brush.archetype;

  return {
    archetype,
    seed,
    tier: brush.tier,
    palette: PALETTE_IDS.includes(brush.palette) ? brush.palette : PALETTE_IDS[0],
    selections: { ...DEFAULT_SELECTIONS },
  };
}

/* ------------------------------------------------------------------ */
/* Validation (mirror these rules in PHP)                              */
/* ------------------------------------------------------------------ */

const isUint32 = (n) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;

function descriptorErrors(d) {
  const errors = [];
  if (!d || typeof d !== "object") return ["descriptor missing"];
  if (!ARCHETYPE_IDS.includes(d.archetype)) errors.push("unknown archetype");
  if (!(isUint32(d.seed) || (typeof d.seed === "string" && d.seed.length > 0 && d.seed.length <= 64))) {
    errors.push("bad seed");
  }
  if (!Number.isInteger(d.tier) || d.tier < 1 || d.tier > 5) errors.push("bad tier");
  if (!PALETTE_IDS.includes(d.palette)) errors.push("unknown palette");
  for (const slot of SLOTS) {
    const v = d.selections?.[slot];
    if (v !== "auto" && !VARIANTS.includes(v)) errors.push(`bad selection ${slot}`);
  }
  return errors;
}

/**
 * Strict check. `light` enables the Light-based rules; pass null to skip them
 * (e.g. when loading something that was valid when it was saved).
 */
export function validateLayout(layout, { light = null } = {}) {
  const errors = [];
  if (!layout || layout.v !== 1) return { ok: false, errors: ["unsupported layout version"] };
  if (!isUint32(layout.citySeed)) errors.push("bad citySeed");
  if (!Array.isArray(layout.lots)) return { ok: false, errors: [...errors, "lots must be an array"] };
  if (layout.lots.length > MAX_LOTS) errors.push("too many lots");

  const seen = new Set();
  layout.lots.forEach((lot, i) => {
    const at = `lot ${i}`;
    if (!inGrid(lot?.cx, lot?.cz)) { errors.push(`${at}: outside grid`); return; }
    const key = cellKey(lot.cx, lot.cz);
    if (seen.has(key)) errors.push(`${at}: cell ${key} used twice`);
    seen.add(key);
    if (![0, 1, 2, 3].includes(lot.rot)) errors.push(`${at}: bad rotation`);
    if (!Number.isInteger(lot.variant) || lot.variant < 0 || lot.variant > 9999) errors.push(`${at}: bad variant`);
    descriptorErrors(lot.d).forEach((e) => errors.push(`${at}: ${e}`));
    if (light !== null && lot.d && lot.d.tier > maxTier(light)) errors.push(`${at}: tier ${lot.d.tier} locked`);
  });

  if (light !== null && layout.lots.length > maxBuildings(light)) errors.push("over the building limit");
  return { ok: errors.length === 0, errors };
}

/**
 * Lenient clean-up for data coming from the server or a draft: drops anything
 * invalid instead of failing, so a bad lot can never crash the scene.
 */
export function sanitizeLayout(raw) {
  const out = { v: 1, citySeed: isUint32(raw?.citySeed) ? raw.citySeed : null, lots: [] };
  const seen = new Set();
  for (const lot of Array.isArray(raw?.lots) ? raw.lots : []) {
    if (!inGrid(lot?.cx, lot?.cz)) continue;
    const key = cellKey(lot.cx, lot.cz);
    if (seen.has(key) || descriptorErrors(lot.d).length) continue;
    seen.add(key);
    out.lots.push({
      cx: lot.cx,
      cz: lot.cz,
      rot: [0, 1, 2, 3].includes(lot.rot) ? lot.rot : 0,
      variant: Number.isInteger(lot.variant) && lot.variant >= 0 ? lot.variant : 0,
      d: {
        archetype: lot.d.archetype,
        seed: lot.d.seed,
        tier: lot.d.tier,
        palette: lot.d.palette,
        selections: Object.fromEntries(SLOTS.map((s) => [s, lot.d.selections?.[s] ?? "auto"])),
      },
    });
  }
  return out;
}