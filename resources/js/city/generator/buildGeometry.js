// resources/js/city/generator/buildGeometry.js   (CLIENT ONLY: imports three)
//
// Turns a Part (plain primitive records) into ONE merged BufferGeometry per
// material: a whole building = at most 6 draw calls, however many primitives.
// Shared unit geometries (box / cyl / taper / sph) are never handed to the GPU
// directly: each item is cloned and baked with its matrix, so disposing a
// building is safe.
//
// CHANGE vs previous version: torus geometries are NOT cached. A torus key is
// ["tor", radius, tube] and radius is a float derived from each building's
// size, so caching it created a new never-freed geometry for almost every
// building (210 distinct keys across 2,250 test buildings, growing forever in
// a city). Tori are cheap, so they are now built per item and disposed right
// after the merge. Everything else still shares one unit geometry.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const UNIT = new Map(); // only for geometries with a small, fixed key space

function createUnit(g) {
  switch (g[0]) {
    case "box": return new THREE.BoxGeometry(1, 1, 1);
    case "cyl": return new THREE.CylinderGeometry(0.5, 0.5, 1, g[1], 1, false);
    case "taper": return new THREE.CylinderGeometry(0.5 * g[2], 0.5, 1, g[1], 1, false);
    case "sph": return new THREE.SphereGeometry(0.5, g[1], Math.max(6, Math.round(g[1] * 0.6)));
    case "tor": return new THREE.TorusGeometry(g[1], g[2], 6, 26);
    default: throw new Error(`Unknown geometry ${g.join("|")}`);
  }
}

// Returns a fresh geometry the caller owns (and must dispose).
function ownedGeometry(g) {
  if (g[0] === "tor") return createUnit(g);

  const key = g.join("|");
  let unit = UNIT.get(key);
  if (!unit) {
    unit = createUnit(g);
    UNIT.set(key, unit);
  }
  return unit.clone();
}

const _m = new THREE.Matrix4();

/** @returns {Record<string, THREE.BufferGeometry>} keyed by material key */
export function buildGeometries(part) {
  const byMat = {};
  for (const it of part.items) (byMat[it.mat] ||= []).push(it);

  const out = {};
  for (const [mat, items] of Object.entries(byMat)) {
    const geos = items.map((it) => {
      const geo = ownedGeometry(it.g);
      geo.applyMatrix4(_m.fromArray(it.m));
      return geo;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());

    // mergeGeometries returns null if attributes don't match; skip rather than
    // hand <mesh> a null geometry.
    if (merged) out[mat] = merged;
  }
  return out;
}