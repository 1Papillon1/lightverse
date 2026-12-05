// resources/js/components/visuals/effects/HologramGroup.jsx
//
// Wraps any 3D object and, while `active`, turns it into a faint cyan
// "hologram": low opacity, additive blending, cold tint, slow flicker.
// When `active` becomes false, original material settings are restored.
//
// It works on the materials of whatever it wraps, so SpiralGalaxy needs no
// changes. Limitation: custom ShaderMaterials that ignore `material.opacity`
// won't fade (they'll still get tinted/blended if they expose `color`).

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const HOLO_TINT = new THREE.Color("#66e0ff");

// opacity = fraction of the original material opacity kept while active
// (0.13 = 35% lower than the previous 0.20).
export default function HologramGroup({ active = false, opacity = 0.13, children }) {
  const group = useRef();
  const originals = useRef(new WeakMap()); // material -> original settings
  const materials = useRef([]);
  const frame = useRef(0);

  useFrame(({ clock }) => {
    const root = group.current;
    if (!root) return;

    // Re-scan every 30 frames: children can mount late (Suspense, textures).
    if (frame.current++ % 30 === 0) {
      const found = new Set();
      root.traverse((obj) => {
        const m = obj.material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((x) => found.add(x));
      });
      materials.current = [...found];
    }

    const t = clock.elapsedTime;
    // slow shimmer + rare bright glitch
    const flicker = 1 + 0.25 * Math.sin(t * 3) + (Math.sin(t * 47) > 0.985 ? 0.5 : 0);

    for (const m of materials.current) {
      if (!originals.current.has(m)) {
        originals.current.set(m, {
          opacity: m.opacity,
          transparent: m.transparent,
          depthWrite: m.depthWrite,
          blending: m.blending,
          color: m.color ? m.color.clone() : null,
        });
      }
      const o = originals.current.get(m);

      if (active) {
        if (!m.userData.holo) {
          m.userData.holo = true;
          m.transparent = true;
          m.depthWrite = false;
          m.blending = THREE.AdditiveBlending;
          m.needsUpdate = true;
        }
        m.opacity = Math.min(1, o.opacity * opacity * flicker);
        if (m.color && o.color) m.color.copy(o.color).lerp(HOLO_TINT, 0.65);
      } else if (m.userData.holo) {
        m.userData.holo = false;
        m.opacity = o.opacity;
        m.transparent = o.transparent;
        m.depthWrite = o.depthWrite;
        m.blending = o.blending;
        if (m.color && o.color) m.color.copy(o.color);
        m.needsUpdate = true;
      }
    }
  });

  return <group ref={group}>{children}</group>;
}