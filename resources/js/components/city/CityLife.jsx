// resources/js/components/city/CityLife.jsx
//
// Renders the city's little people and vehicles (see @/city/lifeSim for the
// simulation). Mount it INSIDE CityBuilder's tilted group so it shares the
// terrain's local coordinates:
//
//   <CityLife enabled={store.lifeEnabled} />
//
// Cost: 3 draw calls total (people bodies, people heads, vehicles), however
// many there are. None of it is interactive (no pointer handlers), so it never
// steals clicks from the lots.

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { observer } from "mobx-react-lite";
import { useRootStore } from "@/stores/RootStore";
import { PALETTES } from "@/city/generator";
import { createLife, syncLife, stepLife, MAX_PEDS, MAX_VEHICLES } from "@/city/lifeSim";

// "figure" = tiny person (capsule body + head); "mote" = a glowing dot.
// At the Forge camera distance a person is only a few pixels tall, so PED_SCALE
// makes them a bit bigger than true scale (1 = roughly 0.6 world units tall).
const PED_STYLE = "figure";
const PED_SCALE = 1.5;

const BODY_R = 0.1;
const BODY_LEN = 0.4;               // capsule total height = BODY_LEN + 2 * BODY_R = 0.6
const HEAD_R = 0.09;
const HEAD_Y = BODY_LEN + 2 * BODY_R + 0.04;
const VEHICLE_SIZE = [0.6, 0.14, 0.28];
const VEHICLE_Y = 0.2;

const colorCache = new Map();
function colorFor(paletteId, key) {
  const id = `${paletteId}|${key}`;
  let c = colorCache.get(id);
  if (!c) {
    c = new THREE.Color((PALETTES[paletteId] ?? PALETTES["cyan-void"])[key]);
    colorCache.set(id, c);
  }
  return c;
}

const CityLife = observer(({ enabled = true }) => {
  const { cityStore: store } = useRootStore();

  const life = useMemo(() => createLife(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const bodies = useRef();
  const heads = useRef();
  const vehicles = useRef();

  // Reconcile the crowd whenever the lots change (place / remove / upgrade /
  // reroll / rotate / undo).
  const lots = store.lotList;
  useEffect(() => {
    syncLife(life, lots);
  }, [life, lots]);

  useFrame((state, delta) => {
    const b = bodies.current;
    const h = heads.current;
    const v = vehicles.current;
    if (!b || !h || !v) return;

    if (!enabled) {
      b.count = 0;
      h.count = 0;
      v.count = 0;
      return;
    }

    stepLife(life, Math.min(delta, 0.1)); // cap dt so a tab switch doesn't teleport everyone
    const time = state.clock.elapsedTime;

    /* ---- people ---- */
    let n = 0;
    for (const p of life.peds) {
      if (n >= MAX_PEDS) break;
      const s = p.grow * PED_SCALE;
      if (s <= 0.001) continue;
      const bob = Math.abs(Math.sin(time * 6 + p.id)) * 0.04 * s;

      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(s);
      dummy.position.set(p.x, (BODY_LEN / 2 + BODY_R) * s + bob, p.z);
      dummy.updateMatrix();
      b.setMatrixAt(n, dummy.matrix);
      b.setColorAt(n, colorFor(p.palette, "secondary"));

      dummy.position.set(p.x, HEAD_Y * s + bob, p.z);
      dummy.updateMatrix();
      h.setMatrixAt(n, dummy.matrix);
      n += 1;
    }
    b.count = n;
    h.count = PED_STYLE === "figure" ? n : 0;
    b.instanceMatrix.needsUpdate = true;
    if (b.instanceColor) b.instanceColor.needsUpdate = true;
    h.instanceMatrix.needsUpdate = true;

    /* ---- vehicles ---- */
    let m = 0;
    for (const car of life.vehicles) {
      if (m >= MAX_VEHICLES) break;
      if (car.grow <= 0.001) continue;
      dummy.rotation.set(0, car.rotY, 0);
      dummy.scale.setScalar(car.grow);
      dummy.position.set(car.x, VEHICLE_Y, car.z);
      dummy.updateMatrix();
      v.setMatrixAt(m, dummy.matrix);
      v.setColorAt(m, colorFor(car.palette, "primary"));
      m += 1;
    }
    v.count = m;
    v.instanceMatrix.needsUpdate = true;
    if (v.instanceColor) v.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={bodies} args={[undefined, undefined, MAX_PEDS]} count={0} frustumCulled={false}>
        {PED_STYLE === "figure"
          ? <capsuleGeometry args={[BODY_R, BODY_LEN, 2, 6]} />
          : <sphereGeometry args={[0.16, 8, 6]} />}
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      <instancedMesh ref={heads} args={[undefined, undefined, MAX_PEDS]} count={0} frustumCulled={false}>
        <sphereGeometry args={[HEAD_R, 8, 6]} />
        <meshBasicMaterial color="#ffe6d2" toneMapped={false} />
      </instancedMesh>

      <instancedMesh ref={vehicles} args={[undefined, undefined, MAX_VEHICLES]} count={0} frustumCulled={false}>
        <boxGeometry args={VEHICLE_SIZE} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
});

export default CityLife;