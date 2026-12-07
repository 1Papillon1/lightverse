// resources/js/city/generator/parts.js
//
// PURE LOGIC (no three.js, no React). A Part accumulates primitive
// placements; buildGeometry.js (client only) turns them into ONE merged mesh
// per material. Being pure means the whole generator can be unit-tested in
// Node and validated on the server.
//
// Conventions (same as the base44 prototype):
//   - Y is up. `y0` is the BOTTOM of a primitive.
//   - box() / cyl() snap their position to a 0.5 sub-grid (the "blocky" look).
//     The exact variants (bar, disc, boxC, taper, sphere, torus) do not.
//   - Each item = { g: geometry key, mat: material key, m: 16 numbers }
//     where m is a column-major 4x4 matrix (same layout as THREE.Matrix4).
//
// Geometry keys (resolved to shared unit geometries in buildGeometry.js):
//   ["box"]                 unit cube, centred
//   ["cyl", seg]            r = 0.5, h = 1, centred
//   ["taper", seg, ratio]   top radius = ratio * bottom radius
//   ["sph", seg]            r = 0.5
//   ["tor", radius, tube]   torus lying in the XY plane (axis = Z)

export const snap = (v) => Math.round(v * 2) / 2;
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;

function mul3(A, B) {
  const out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      out[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j];
    }
  }
  return out;
}

// T * R * S, Euler order YXZ (R = Ry * Rx * Rz), column-major.
export function compose(px, py, pz, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const cx = Math.cos(rx), sxn = Math.sin(rx);
  const cy = Math.cos(ry), syn = Math.sin(ry);
  const cz = Math.cos(rz), szn = Math.sin(rz);
  const Rx = [[1, 0, 0], [0, cx, -sxn], [0, sxn, cx]];
  const Ry = [[cy, 0, syn], [0, 1, 0], [-syn, 0, cy]];
  const Rz = [[cz, -szn, 0], [szn, cz, 0], [0, 0, 1]];
  const R = mul3(mul3(Ry, Rx), Rz);
  return [
    R[0][0] * sx, R[1][0] * sx, R[2][0] * sx, 0,
    R[0][1] * sy, R[1][1] * sy, R[2][1] * sy, 0,
    R[0][2] * sz, R[1][2] * sz, R[2][2] * sz, 0,
    px, py, pz, 1,
  ];
}

// Half-extents of each unit geometry, before the item's matrix.
function halfExtents(g) {
  switch (g[0]) {
    case "taper": {
      const k = Math.max(1, g[2]) * 0.5;
      return [k, 0.5, k];
    }
    case "tor":
      return [g[1] + g[2], g[1] + g[2], g[2]];
    default:
      return [0.5, 0.5, 0.5];
  }
}

function itemTriangles(g) {
  switch (g[0]) {
    case "box": return 12;
    case "cyl":
    case "taper": return g[1] * 4;
    case "sph": return g[1] * Math.max(6, Math.round(g[1] * 0.6)) * 2;
    case "tor": return 6 * 26 * 2;
    default: return 0;
  }
}

export class Part {
  constructor() {
    this.items = [];
    this.meta = null; // archetype bodies put their top dimensions here
  }

  add(g, mat, m) {
    this.items.push({ g, mat, m });
    return this;
  }

  /* ---- snapped (blocky) primitives ---- */

  // Box, bottom at y0, position snapped to the 0.5 sub-grid.
  box(mat, w, h, d, x, y0, z, ry = 0) {
    return this.add(["box"], mat, compose(snap(x), snap(y0) + h / 2, snap(z), w, h, d, 0, ry, 0));
  }

  // Cylinder of radius r, bottom at y0, position snapped.
  cyl(mat, r, h, x, y0, z, seg = 14) {
    return this.add(["cyl", seg], mat, compose(snap(x), snap(y0) + h / 2, snap(z), r * 2, h, r * 2, 0, 0, 0));
  }

  /* ---- exact primitives ---- */

  // Box centred on (x, y, z), any rotation.
  boxC(mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
    return this.add(["box"], mat, compose(x, y, z, w, h, d, rx, ry, rz));
  }

  // Box with its bottom at y0, no snapping.
  bar(mat, w, h, d, x, y0, z, ry = 0) {
    return this.add(["box"], mat, compose(x, y0 + h / 2, z, w, h, d, 0, ry, 0));
  }

  // Cylinder with its bottom at y0, no snapping.
  disc(mat, r, h, x, y0, z, seg = 14) {
    return this.add(["cyl", seg], mat, compose(x, y0 + h / 2, z, r * 2, h, r * 2, 0, 0, 0));
  }

  // Frustum: bottom radius r, top radius r * ratio (ratio > 1 = dish shape).
  taper(mat, r, ratio, h, x, y0, z, seg = 14) {
    return this.add(["taper", seg, ratio], mat, compose(x, y0 + h / 2, z, r * 2, h, r * 2, 0, 0, 0));
  }

  sphere(mat, r, x, y, z, seg = 12) {
    return this.add(["sph", seg], mat, compose(x, y, z, r * 2, r * 2, r * 2, 0, 0, 0));
  }

  // Torus centred on (x, y, z). Default rx = PI/2 lays it flat (horizontal ring).
  torus(mat, radius, tube, x, y, z, rx = Math.PI / 2, ry = 0, rz = 0) {
    return this.add(["tor", radius, tube], mat, compose(x, y, z, 1, 1, 1, rx, ry, rz));
  }

  /* ---- composition & measurement ---- */

  // Copy another part's items into this one, optionally translated.
  append(part, ox = 0, oy = 0, oz = 0) {
    for (const it of part.items) {
      const m = it.m.slice();
      m[12] += ox;
      m[13] += oy;
      m[14] += oz;
      this.items.push({ g: it.g, mat: it.mat, m });
    }
    return this;
  }

  // Axis-aligned bounds of every item (corners of its local box, transformed).
  // `filter(item, itemMinY)` lets callers measure a subset (e.g. ground level).
  bounds(filter = null) {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];

    for (const it of this.items) {
      const [hx, hy, hz] = halfExtents(it.g);
      const m = it.m;
      const imin = [Infinity, Infinity, Infinity];
      const imax = [-Infinity, -Infinity, -Infinity];

      for (const sx of [-hx, hx]) {
        for (const sy of [-hy, hy]) {
          for (const sz of [-hz, hz]) {
            const x = m[0] * sx + m[4] * sy + m[8] * sz + m[12];
            const y = m[1] * sx + m[5] * sy + m[9] * sz + m[13];
            const z = m[2] * sx + m[6] * sy + m[10] * sz + m[14];
            if (x < imin[0]) imin[0] = x; if (x > imax[0]) imax[0] = x;
            if (y < imin[1]) imin[1] = y; if (y > imax[1]) imax[1] = y;
            if (z < imin[2]) imin[2] = z; if (z > imax[2]) imax[2] = z;
          }
        }
      }

      if (filter && !filter(it, imin[1])) continue;
      for (let a = 0; a < 3; a += 1) {
        if (imin[a] < min[a]) min[a] = imin[a];
        if (imax[a] > max[a]) max[a] = imax[a];
      }
    }

    if (min[0] === Infinity) return { min: [0, 0, 0], max: [0, 0, 0] };
    return { min, max };
  }

  triangles() {
    return this.items.reduce((sum, it) => sum + itemTriangles(it.g), 0);
  }
}
