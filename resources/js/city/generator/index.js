// resources/js/city/generator/index.js
//
// PURE LOGIC (no three.js). The one entry point you need:
//
//   const gen = generateBuilding({
//     archetype: "habitat",        // "habitat" | "reactor" | "spire"
//     seed: "lightverse-01",       // string or number
//     tier: 3,                     // 1..5
//     palette: "cyan-void",        // see palettes.js (render concern only)
//     selections: { BASE: "auto", WING: "B", ... }   // "auto" | "A".."D"
//   });
//   gen.part       -> Part (primitives; buildGeometry.js merges them)
//   gen.footprint  -> { w, d } ground-level size (use for lot placement)
//   gen.extent     -> { w, d } full horizontal size incl. floating rings/wings
//   gen.height     -> number
//
// A building is fully described by that small JSON descriptor, so it can be
// stored in the database, shared in the gallery and regenerated identically
// on every machine.

import { Part, clamp, lerp, snap } from "./parts.js";
import { makeRng } from "./prng.js";
import { ARCHETYPES, ARCHETYPE_IDS, SLOT_BUILDERS } from "./archetypes.js";
import { PALETTES, PALETTE_IDS, getPalette } from "./palettes.js";

export { ARCHETYPES, ARCHETYPE_IDS, PALETTES, PALETTE_IDS, getPalette };

export const SLOTS = ["BASE", "WING", "TOWER", "CROWN", "ACCENT"];
export const VARIANTS = ["A", "B", "C", "D"];
export const TIERS = [1, 2, 3, 4, 5];
export const DEFAULT_SELECTIONS = { BASE: "auto", WING: "auto", TOWER: "auto", CROWN: "auto", ACCENT: "auto" };
export const MATERIAL_KEYS = ["hull", "panel", "glass", "emissiveA", "emissiveB", "lightMetal"];

export function getArchetype(id) {
  return ARCHETYPES[id] || ARCHETYPES[ARCHETYPE_IDS[0]];
}

export function getArchetypeList() {
  return ARCHETYPE_IDS.map((id) => {
    const def = ARCHETYPES[id];
    return { id, name: def.name, tagline: def.tagline, icon: def.icon, footprint: def.footprint, height: def.height };
  });
}

// "Auto" picks a deterministic variant per slot from its OWN stream, so
// changing one slot's selection never perturbs another slot.
export function resolveSelections({ archetype, seed, selections = {} }) {
  const def = getArchetype(archetype);
  const out = {};
  for (const slot of SLOTS) {
    const chosen = selections?.[slot];
    if (chosen && VARIANTS.includes(chosen)) {
      out[slot] = chosen;
    } else {
      const rng = makeRng(seed, def.id, "auto", slot);
      out[slot] = VARIANTS[Math.floor(rng.next() * VARIANTS.length)];
    }
  }
  return out;
}

// Clean, validated descriptor (unknown values fall back to defaults).
export function normalizeDescriptor(d = {}) {
  const def = getArchetype(d.archetype);
  const selections = {};
  for (const slot of SLOTS) {
    const v = d.selections?.[slot];
    selections[slot] = VARIANTS.includes(v) ? v : "auto";
  }
  return {
    archetype: def.id,
    seed: typeof d.seed === "number" || typeof d.seed === "string" ? d.seed : "",
    tier: clamp(Math.round(d.tier || 1), 1, 5),
    palette: PALETTES[d.palette] ? d.palette : PALETTE_IDS[0],
    selections,
  };
}

function formContext(def, seed, tier) {
  const rng = makeRng(seed, def.id, "form");
  const w = snap(rng.float(def.footprint.w[0], def.footprint.w[1]));
  const d = def.square ? w : snap(rng.float(def.footprint.d[0], def.footprint.d[1]));
  const t = (tier - 1) / 4;
  const h = Math.max(
    def.height[0],
    snap(lerp(def.height[0], def.height[1], t) + rng.float(-0.8, 0.8))
  );
  const r = Math.max(w, d) / 2;
  return {
    w, d, h, tier,
    round: def.round,
    r,
    hx: def.round ? r : w / 2,
    hz: def.round ? r : d / 2,
  };
}

const CACHE = new Map();
const CACHE_MAX = 96;

export function generateBuilding(input) {
  const descriptor = normalizeDescriptor(input);
  const key = JSON.stringify(descriptor);
  const hit = CACHE.get(key);
  if (hit) return hit;

  const def = getArchetype(descriptor.archetype);
  const { seed, tier } = descriptor;
  const ctx = formContext(def, seed, tier);
  const selections = resolveSelections({ archetype: def.id, seed, selections: descriptor.selections });

  const root = new Part();
  const body = def.body(ctx, makeRng(seed, def.id, "body"));
  root.append(body);

  const anchors = def.anchors(ctx, body.meta);
  const slotCounts = { BODY: body.items.length };
  for (const slot of SLOTS) {
    const variant = selections[slot];
    const rng = makeRng(seed, def.id, slot, variant);
    const part = SLOT_BUILDERS[slot][variant](ctx, anchors[slot], rng);
    slotCounts[slot] = part.items.length;
    root.append(part);
  }

  // Footprint = what touches the ground; extent = everything.
  const ground = root.bounds((_, minY) => minY <= 1.0);
  const all = root.bounds();
  const span = (b) => ({
    w: 2 * Math.max(Math.abs(b.min[0]), Math.abs(b.max[0])),
    d: 2 * Math.max(Math.abs(b.min[2]), Math.abs(b.max[2])),
  });

  const result = {
    descriptor,
    selections,
    ctx,
    part: root,
    bounds: all,
    footprint: span(ground),
    extent: span(all),
    height: all.max[1],
    triangles: root.triangles(),
    itemCount: root.items.length,
    slotCounts,
  };

  if (CACHE.size >= CACHE_MAX) CACHE.delete(CACHE.keys().next().value);
  CACHE.set(key, result);
  return result;
}
