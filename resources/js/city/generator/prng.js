// resources/js/city/generator/prng.js
//
// Deterministic randomness for the building generator. Built on the same
// seed.js stream as the rest of the procedural kit (no Math.random anywhere).
//
//   makeRng(seed, 'habitat', 'WING', 'B')  -> an independent stream that
//   depends ONLY on those values, so changing one slot never changes how
//   another slot looks.

import { rngFor } from "../../utils/seed.js";

// FNV-1a, 32-bit
export function hashString(str) {
  let h = 2166136261;
  const s = String(str);
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Seeds can be strings ("lightverse-01") or numbers.
export function seedHash(seed) {
  if (typeof seed === "number" && Number.isFinite(seed)) return seed >>> 0;
  return hashString(seed ?? "");
}

export function makeRng(seed, ...keys) {
  const next = rngFor(seedHash(seed), ...keys);
  return {
    next,
    float: (min = 0, max = 1) => min + next() * (max - min),
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    bool: (p = 0.5) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
  };
}
