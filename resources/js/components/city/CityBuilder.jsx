// resources/js/components/city/CityBuilder.jsx
//
// Lives INSIDE UniverseBackdrop's <Canvas> (as a child), next to Terrain.
// Replaces VoxelBuilder. Click / tap an empty lot to generate a building, click
// a building to select it (upgrade / reroll / rotate / remove). All state is in
// cityStore; all rules in @/city/layout. CityLife adds the walking people and
// traffic.
//
//   <UniverseBackdrop><CityBuilder /></UniverseBackdrop>
//
// Keyboard (desktop): R rotate · G reroll · Delete remove · Esc deselect · Ctrl+Z undo

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useCursor } from "@react-three/drei";
import { observer } from "mobx-react-lite";
import BuildingMesh from "@/city/BuildingMesh";
import CityLife from "@/components/city/CityLife";
import { useRootStore } from "@/stores/RootStore";
import {
  CELL,
  GRID,
  FRONT_Z,
  TERRAIN_POSE,
  CITY_TILT,
  cellCenter,
  cellFromLocal,
  cellKey,
  descriptorForCell,
  gridBounds,
} from "@/city/layout";

const CLICK_DRAG_PX = 6; // ignore "clicks" that were really drags/pans
const LIFT = 0.02;       // keeps bases off the terrain plane (z-fighting)

/* ------------------------------------------------------------------ */
/* Small visual helpers                                                */
/* ------------------------------------------------------------------ */

// Faint lot grid so the player can see where buildings will stand.
function GridLines() {
  const geometry = useMemo(() => {
    const pts = [];
    const x0 = -(GRID.cols * CELL) / 2;
    const x1 = -x0;
    const zFront = FRONT_Z + CELL / 2;
    const zBack = FRONT_Z - (GRID.rows - 1) * CELL - CELL / 2;
    for (let i = 0; i <= GRID.cols; i += 1) {
      const x = x0 + i * CELL;
      pts.push(x, 0.03, zFront, x, 0.03, zBack);
    }
    for (let j = 0; j <= GRID.rows; j += 1) {
      const z = zFront - j * CELL;
      pts.push(x0, 0.03, z, x1, 0.03, z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color="#22e4ff" transparent opacity={0.22} />
    </lineSegments>
  );
}

const MARKER_SIZE = CELL - 0.8;

// Translucent tile + border on one lot (hover / selection / blocked).
function CellMarker({ cx, cz, color, opacity = 0.16 }) {
  const [x, , z] = cellCenter(cx, cz);
  const edges = useMemo(() => {
    const plane = new THREE.PlaneGeometry(MARKER_SIZE, MARKER_SIZE);
    const e = new THREE.EdgesGeometry(plane);
    plane.dispose();
    return e;
  }, []);
  useEffect(() => () => edges.dispose(), [edges]);

  return (
    <group position={[x, 0.06, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <planeGeometry args={[MARKER_SIZE, MARKER_SIZE]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={color} />
      </lineSegments>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* One placed building                                                 */
/* ------------------------------------------------------------------ */

const Lot = observer(({ lot, selected, store, onHover, onHoverEnd }) => {
  const key = cellKey(lot.cx, lot.cz);
  return (
    <>
      <BuildingMesh
        descriptor={lot.d}
        position={cellCenter(lot.cx, lot.cz)}
        rotationY={(lot.rot * Math.PI) / 2}
        onClick={(e) => {
          if (e.delta > CLICK_DRAG_PX) return;
          e.stopPropagation();
          store.select(store.selectedKey === key ? null : key);
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          onHover(lot.cx, lot.cz, "lot");
        }}
        onPointerOut={() => onHoverEnd("lot")}
      />
      {selected && <CellMarker cx={lot.cx} cz={lot.cz} color="#ffd54a" opacity={0.2} />}
    </>
  );
});

/* ------------------------------------------------------------------ */
/* The builder                                                         */
/* ------------------------------------------------------------------ */

const CityBuilder = observer(() => {
  const { cityStore: store } = useRootStore();
  const gl = useThree((s) => s.gl);

  const groupRef = useRef();
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const [hover, setHover] = useState(null); // { cx, cz, source: "ground" | "lot" }

  useCursor(!!hover);

  /* ---- hover bookkeeping (see notes: ground and lots both report) ---- */

  const onHover = useCallback((cx, cz, source) => {
    setHover((h) => (h && h.cx === cx && h.cz === cz && h.source === source ? h : { cx, cz, source }));
  }, []);

  // Each source only clears hover it set itself, so event order between the
  // ground plane and a building in front of it can't wipe the other's state.
  const onHoverEnd = useCallback((source) => {
    setHover((h) => (h && h.source === source ? null : h));
  }, []);

  useEffect(() => {
    const el = gl.domElement;
    const leave = () => setHover(null);
    el.addEventListener("pointerleave", leave);
    return () => el.removeEventListener("pointerleave", leave);
  }, [gl]);

  /* ---- keyboard shortcuts ---- */

  useEffect(() => {
    const onKey = (e) => {
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;

      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === "z") {
          e.preventDefault();
          store.undo();
        }
        return;
      }
      switch (e.key.toLowerCase()) {
        case "r": store.rotate(); break;
        case "g": store.reroll(); break;
        case "delete":
        case "backspace": store.remove(); break;
        case "escape": store.select(null); break;
        default: break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [store]);

  /* ---- ground plane picking ---- */

  const pointToCell = (worldPoint) => {
    const group = groupRef.current;
    if (!group) return null;
    tmp.copy(worldPoint);
    group.worldToLocal(tmp);
    return cellFromLocal(tmp.x, tmp.z);
  };

  const handleGroundMove = (e) => {
    const c = pointToCell(e.point);
    if (c) onHover(c.cx, c.cz, "ground");
    else onHoverEnd("ground");
  };

  const handleGroundClick = (e) => {
    if (e.delta > CLICK_DRAG_PX) return;
    const c = pointToCell(e.point);
    if (!c) return;
    onHover(c.cx, c.cz, "ground"); // touch: no hover happened before the tap
    store.clickCell(c.cx, c.cz);
  };

  /* ---- ghost preview of exactly what a click would place ---- */

  const brush = store.effectiveBrush;
  const occupied = hover ? store.lots.has(cellKey(hover.cx, hover.cz)) : false;
  const canPlace = !!hover && !occupied && !store.atCapacity;

  const ghost = useMemo(
    () => (canPlace ? descriptorForCell(store.citySeed, hover.cx, hover.cz, brush, 0) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canPlace, hover?.cx, hover?.cz, store.citySeed, brush]
  );

  const { width, depth, centerZ } = gridBounds();
  const [px, py, pz] = TERRAIN_POSE.position;

  return (
    <group ref={groupRef} position={[px, py + LIFT, pz]} rotation={[CITY_TILT, 0, 0]}>
      {/* Invisible pick surface. Opacity 0 (not visible=false) so it still
          receives pointer events. */}
      <mesh
        position={[0, 0.01, centerZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerMove={handleGroundMove}
        onPointerOut={() => onHoverEnd("ground")}
        onClick={handleGroundClick}
      >
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <GridLines />

      {/* Walking people + vehicles. Not interactive, so it never steals clicks. */}
      <CityLife enabled={store.lifeEnabled} />

      {store.lotList.map((lot) => (
        <Lot
          key={cellKey(lot.cx, lot.cz)}
          lot={lot}
          selected={store.selectedKey === cellKey(lot.cx, lot.cz)}
          store={store}
          onHover={onHover}
          onHoverEnd={onHoverEnd}
        />
      ))}

      {hover && (
        <CellMarker
          cx={hover.cx}
          cz={hover.cz}
          color={occupied ? "#ffd54a" : canPlace ? "#22e4ff" : "#ff3366"}
          opacity={occupied ? 0.08 : 0.16}
        />
      )}

      {ghost && (
        <BuildingMesh
          descriptor={ghost}
          wireframe
          position={cellCenter(hover.cx, hover.cz)}
        />
      )}
    </group>
  );
});

export default CityBuilder;