// resources/js/city/generator/materials.js   (CLIENT ONLY: imports three)
//
// Small shared material set per palette: hull, panel, lightMetal, glass and
// two emissive materials. Same look as the base44 prototype. Materials are
// cached per palette so a city of 40 buildings creates 6 materials per
// palette in use, not 240.

import * as THREE from "three";
import { getPalette } from "./palettes.js";

function createMaterials(palette, wireframe) {
  const mats = {
    hull: new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.hull), roughness: 0.48, metalness: 0.62,
    }),
    panel: new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.panel), roughness: 0.72, metalness: 0.45,
    }),
    lightMetal: new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.metal), roughness: 0.3, metalness: 0.9,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.glass), roughness: 0.08, metalness: 0.25,
      transparent: true, opacity: 0.32, depthWrite: false,
      emissive: new THREE.Color(palette.glass), emissiveIntensity: 0.22,
    }),
    emissiveA: new THREE.MeshStandardMaterial({
      color: new THREE.Color("#05070c"), emissive: new THREE.Color(palette.primary),
      emissiveIntensity: 2.6, roughness: 0.4, metalness: 0.1,
    }),
    emissiveB: new THREE.MeshStandardMaterial({
      color: new THREE.Color("#05070c"), emissive: new THREE.Color(palette.secondary),
      emissiveIntensity: 2, roughness: 0.4, metalness: 0.1,
    }),
  };
  Object.values(mats).forEach((m) => { m.wireframe = wireframe; });
  return mats;
}

const CACHE = new Map();

export function getMaterials(paletteId, wireframe = false) {
  const key = `${paletteId}|${wireframe ? 1 : 0}`;
  let set = CACHE.get(key);
  if (!set) {
    set = createMaterials(getPalette(paletteId), wireframe);
    CACHE.set(key, set);
  }
  return set;
}
