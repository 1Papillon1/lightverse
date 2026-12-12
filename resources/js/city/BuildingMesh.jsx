// resources/js/city/BuildingMesh.jsx
//
// Renders one building descriptor. Works inside any <Canvas>.
//
//   <BuildingMesh descriptor={{ archetype, seed, tier, palette, selections }}
//                 position={[x, 0, z]} rotationY={0} scale={1} />
//
// Geometry is a pure function of the descriptor, so the same JSON looks the
// same on every machine (builder, gallery, other users' cities).

import React, { useMemo, useEffect } from "react";
import { generateBuilding } from "./generator/index.js";
import { buildGeometries } from "./generator/buildGeometry.js";
import { getMaterials } from "./generator/materials.js";

const BuildingMesh = ({
  descriptor,
  wireframe = false,
  position = [0, 0, 0],
  rotationY = 0,
  scale = 1.3,
  ...groupProps
}) => {
  const key = JSON.stringify(descriptor);

  const gen = useMemo(() => generateBuilding(descriptor), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const geometries = useMemo(() => buildGeometries(gen.part), [gen]);
  const materials = useMemo(
    () => getMaterials(gen.descriptor.palette, wireframe),
    [gen.descriptor.palette, wireframe]
  );

  useEffect(() => () => Object.values(geometries).forEach((g) => g.dispose()), [geometries]);

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale} {...groupProps}>
      {Object.entries(geometries).map(([mat, geometry]) => (
        <mesh
          key={mat}
          geometry={geometry}
          material={materials[mat]}
          renderOrder={mat === "glass" ? 1 : 0}
        />
      ))}
    </group>
  );
};

export default BuildingMesh;
