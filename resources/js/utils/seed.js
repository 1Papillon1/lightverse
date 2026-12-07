// resources/js/utils/seed.js
//
// PURE LOGIC (no three.js, no React, no Math.random). The single source of
// deterministic randomness for the Lightverse procedural kit.
//
//   const next = rngFor(seedUint32, "habitat", "WING", "B");
//   next() -> float in [0, 1)
//
// Guarantees
//   - Same (seed, keys...) => the exact same sequence, on every machine and
//     every JS engine (only integer maths via Math.imul / >>> is used).
//   - Different key lists => independent streams. Keys are hashed with a
//     separator, so ("ab", "c") and ("a", "bc") do NOT collide.
//   - Number and string keys are interchangeable only when String() matches
//     (1 and "1" are the same key; that is intentional and stable).
//
// Used by generator/prng.js (makeRng) and any future placement / terrain code.
// If you ever change this file, every stored building changes shape: version
// the descriptor first (see the note at the bottom).

const KEY_SEPARATOR = "\u001f";

// 32-bit finalizer from MurmurHash3: spreads entropy across all bits so that
// nearby seeds (1, 2, 3...) give unrelated streams.
function fmix32(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

// FNV-1a continued from an existing hash state.
function fnv1a(h, str) {
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Fold a numeric seed and any number of keys into one unsigned 32-bit state.
 * Exported so placement code can derive stable child seeds:
 *   const cellSeed = mixKeys(userSeed, ["cell", cx, cz]);
 */
export function mixKeys(seed, keys = []) {
  let h = fmix32(((seed >>> 0) ^ 0x9e3779b9) >>> 0);
  for (const key of keys) {
    h = fnv1a(h, String(key) + KEY_SEPARATOR);
    h = fmix32(h);
  }
  return h >>> 0;
}

// mulberry32: tiny, fast, passes the usual statistical smoke tests, and is
// plenty for visual variation (this is not for anything security related).
function mulberry32(state) {
  let a = state >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Independent deterministic stream for (seed, ...keys).
 * @param {number} seed  unsigned 32-bit integer (prng.js hashes strings first)
 * @param {...(string|number)} keys
 * @returns {() => number} next(): float in [0, 1)
 */
export function rngFor(seed, ...keys) {
  return mulberry32(mixKeys(seed, keys));
}

// NOTE on versioning: building descriptors only store { archetype, seed, tier,
// palette, selections }. The mapping descriptor -> geometry lives in this file
// plus generator/*.js. When you change any of them in a way that alters
// output, add `v: 2` to new descriptors and keep the old code path for v1, or
// previously published buildings will silently change in the Gallery. 