// resources/js/city/generator/archetypes.js
//
// PURE LOGIC. Data-driven archetype configs (same idea as the base44 file):
//   body(ctx, rng)    -> Part     the main structure (sets part.meta.topW/topD)
//   anchors(ctx, meta)-> object   where each of the 5 slots attaches
// plus 5 slots x 4 variants (BASE, WING, TOWER, CROWN, ACCENT), shared by
// every archetype and adapted through ctx (round or boxy, size, tier).
//
// ctx = { w, d, h, tier, round, r, hx, hz }
//   r  = max(w, d) / 2           hx / hz = half extents of the body at the base
//
// The house and biodome archetypes bring their own slot kits (see the end of
// the file); the three original archetypes use the generic builders unchanged.
//
// Every part is built from its OWN rng stream (see index.js), so changing the
// variant of one slot never changes how another slot looks.

import { Part, clamp } from "./parts.js";

const TAU = Math.PI * 2;
const SIDES = [-1, 1];

/* =====================================================================
 * 1. HABITAT TOWER  (ported from the base44 prototype)
 * ===================================================================== */

function habitatBody(ctx, rng) {
  const b = new Part();
  const { w, d, h, tier } = ctx;
  const bw = w - 0.5;
  const bd = d - 0.5;
  const floors = Math.min(9, Math.max(3, Math.round(h / 2.4) + (tier >= 4 ? 1 : 0)));
  const fh = h / floors;
  const taper = rng.float(0.06, 0.22);

  for (const sx of SIDES) {
    for (const sz of SIDES) {
      b.box("lightMetal", 0.3, h, 0.3, sx * (bw / 2 - 0.15), 0, sz * (bd / 2 - 0.15));
    }
  }
  b.box("panel", bw * 0.44, h, bd * 0.44, 0, 0, 0);

  for (let i = 0; i < floors; i += 1) {
    const y0 = i * fh;
    const k = 1 - taper * (i / Math.max(1, floors - 1));
    const fw = bw * k;
    const fd = bd * k;
    b.box("glass", fw - 0.24, fh - 0.34, fd - 0.24, 0, y0 + 0.12, 0);
    b.box("hull", fw, 0.28, fd, 0, y0 + fh - 0.3, 0);
    b.box("emissiveA", fw * 0.82, 0.09, 0.1, 0, y0 + fh - 0.44, fd / 2 - 0.06);
    b.box("emissiveA", fw * 0.82, 0.09, 0.1, 0, y0 + fh - 0.44, -(fd / 2 - 0.06));

    if (tier >= 2) {
      const cols = Math.max(2, Math.round(fw / 0.75));
      for (let c = 0; c < cols; c += 1) {
        if (!rng.bool(0.55)) continue;
        const px = -fw / 2 + 0.38 + c * ((fw - 0.76) / Math.max(1, cols - 1));
        b.box("emissiveB", 0.24, fh * 0.22, 0.06, px, y0 + fh * 0.36, fd / 2 - 0.02);
      }
    }
    if (tier >= 3) {
      b.box("lightMetal", 0.06, fh * 0.7, 0.06, fw / 2 - 0.06, y0 + 0.25, (bd / 2) * k - 0.06);
    }
  }

  b.box("hull", bw, 0.25, bd, 0, h - 0.25, 0);
  b.meta = { topW: bw, topD: bd };
  return b;
}

/* =====================================================================
 * 2. REACTOR CORE  (octagonal shell around a glowing column)
 * ===================================================================== */

function reactorBody(ctx) {
  const b = new Part();
  const { h, tier, r } = ctx;
  const R = r * 0.86; // pillar radius
  const step = TAU / 8;
  const panelW = 2 * R * Math.sin(Math.PI / 8) - 0.22;

  b.disc("panel", r * 0.78, h, 0, 0, 0, 8); // inner shell
  b.disc("emissiveA", r * 0.34, h * 0.9, 0, 0.5, 0, 12); // the glowing core

  for (let i = 0; i < 8; i += 1) {
    const a = i * step;
    b.boxC("lightMetal", 0.3, h, 0.3, Math.sin(a) * R, h / 2, Math.cos(a) * R, 0, a, 0);
    const m = a + step / 2; // glass between two pillars
    b.boxC("glass", panelW, h * 0.86, 0.1, Math.sin(m) * R * 0.924, h / 2, Math.cos(m) * R * 0.924, 0, m, 0);
  }

  const rings = 2 + Math.floor(tier / 2);
  for (let i = 0; i < rings; i += 1) {
    const y = (h * (i + 1)) / (rings + 1);
    b.disc("hull", r * 0.98, 0.34, 0, y, 0, 8);
    b.disc("emissiveB", r * 0.99, 0.07, 0, y + 0.34, 0, 8);
  }

  b.disc("hull", r * 0.96, 0.4, 0, h - 0.4, 0, 8);
  b.disc("panel", r * 0.5, 0.25, 0, h, 0, 8);
  b.disc("emissiveA", r * 0.34, 0.1, 0, h + 0.25, 0, 12);

  b.meta = { topW: r * 1.1, topD: r * 1.1 };
  return b;
}

/* =====================================================================
 * 3. DATA SPIRE  (slender stepped needle with light strips)
 * ===================================================================== */

function spireBody(ctx, rng) {
  const b = new Part();
  const { w, d, h, tier } = ctx;
  const n = 5 + tier; // sections
  const sh = h / n;
  const shrink = 0.5;

  for (let i = 0; i < n; i += 1) {
    const y0 = i * sh;
    const k = 1 - shrink * (i / (n - 1));
    const sw = w * k;
    const sd = d * k;
    const stripH = sh - 0.55;
    const yMid = y0 + sh / 2 - 0.06;

    b.bar("hull", sw, sh - 0.12, sd, 0, y0, 0);
    b.bar("lightMetal", sw + 0.14, 0.12, sd + 0.14, 0, y0 + sh - 0.12, 0);

    for (const s of SIDES) {
      b.boxC("emissiveB", 0.07, stripH, 0.05, s * sw * 0.28, yMid, sd / 2 + 0.02);
      b.boxC("emissiveB", 0.07, stripH, 0.05, s * sw * 0.28, yMid, -(sd / 2 + 0.02));
      b.boxC("emissiveB", 0.05, stripH, 0.07, sw / 2 + 0.02, yMid, s * sd * 0.28);
      b.boxC("emissiveB", 0.05, stripH, 0.07, -(sw / 2 + 0.02), yMid, s * sd * 0.28);
    }

    if (tier >= 3 && rng.bool(0.5)) {
      b.boxC("glass", sw * 0.7, 0.5, sd + 0.04, 0, y0 + sh * 0.5, 0);
    }
  }

  b.meta = { topW: w * (1 - shrink), topD: d * (1 - shrink) };
  return b;
}

/* =====================================================================
 * 4. HOUSE  (1-2 floors: pitched / flat / shed roof, own slot kit below)
 * ===================================================================== */

const FLOOR_H = 2.3;

// Height of the roof surface at local x (used to seat roof furniture).
function roofY(roof, x) {
  if (roof.type === "gable") return roof.top + roof.rise * Math.max(0, 1 - Math.abs(x) / roof.half) + 0.14;
  if (roof.type === "shed") return roof.top + roof.rise * clamp((x * roof.s + roof.span / 2) / roof.span, 0, 1) + 0.14;
  return roof.top; // flat
}

function houseBody(ctx, rng) {
  const b = new Part();
  const { w, d, tier } = ctx;
  const floors = tier >= 3 ? 2 : 1;
  const bw = w - 0.4;
  const bd = d - 0.4;
  const y0 = 0.2; // sits on the 0.2 slab that the BASE slot draws
  const wallH = floors * FLOOR_H;
  const top = y0 + wallH;
  const doorSide = rng.bool() ? 1 : -1;
  const doorX = doorSide * bw * 0.22;

  // walls + a trim band at the top of every floor
  b.bar("hull", bw, wallH, bd, 0, y0, 0);
  for (let f = 1; f <= floors; f += 1) {
    b.bar("lightMetal", bw + 0.1, 0.1, bd + 0.1, 0, y0 + f * FLOOR_H - 0.1, 0);
  }

  // windows (front + both sides), a glowing sill from tier 2
  const winH = 0.85;
  const winW = Math.min(0.9, bw * 0.24);
  for (let f = 0; f < floors; f += 1) {
    const yc = y0 + f * FLOOR_H + 1.25;
    const xs = f === 0 ? [-doorSide * bw * 0.25] : [-bw * 0.24, bw * 0.24];
    for (const x of xs) {
      b.boxC("glass", winW, winH, 0.08, x, yc, bd / 2 + 0.01);
      if (tier >= 2) b.boxC("emissiveA", winW + 0.1, 0.05, 0.1, x, yc - winH / 2 - 0.04, bd / 2 + 0.02);
    }
    for (const s of SIDES) b.boxC("glass", 0.08, winH, Math.min(1.0, bd * 0.3), s * (bw / 2 + 0.01), yc, 0);
  }

  // door
  b.bar("emissiveB", 0.6, 1.5, 0.08, doorX, y0, bd / 2 + 0.01);
  b.bar("lightMetal", 0.78, 0.08, 0.12, doorX, y0 + 1.5, bd / 2 + 0.02);

  // tier 4: a balcony off the upper floor; tier 5: glowing corner pillars
  if (tier >= 4 && floors === 2) {
    const bx = -doorSide * bw * 0.22;
    b.bar("panel", bw * 0.5, 0.12, 0.75, bx, y0 + FLOOR_H - 0.06, bd / 2 + 0.375);
    b.boxC("emissiveA", bw * 0.5, 0.05, 0.05, bx, y0 + FLOOR_H + 0.95, bd / 2 + 0.74);
    for (const s of SIDES) b.bar("lightMetal", 0.06, 0.95, 0.06, bx + s * bw * 0.24, y0 + FLOOR_H, bd / 2 + 0.72);
  }
  if (tier >= 5) {
    for (const sx of SIDES) {
      for (const sz of SIDES) {
        b.bar("lightMetal", 0.16, wallH + 0.05, 0.16, sx * (bw / 2 + 0.02), y0, sz * (bd / 2 + 0.02));
        b.boxC("emissiveB", 0.04, wallH * 0.8, 0.04, sx * (bw / 2 + 0.11), y0 + wallH * 0.5, sz * (bd / 2 + 0.11));
      }
    }
  }

  // roof
  const type = rng.pick(["gable", "gable", "flat", "shed"]);
  let roof;
  let topY;
  if (type === "gable") {
    const rise = rng.float(0.8, 1.3);
    const half = bw / 2 + 0.25;
    const len = Math.hypot(half, rise);
    const a = Math.atan2(rise, half);
    for (const s of SIDES) {
      b.boxC("panel", len, 0.14, bd + 0.5, (s * half) / 2, top + rise / 2 + 0.07, 0, 0, 0, -s * a);
    }
    const steps = 4; // stepped (blocky) gable ends
    for (let i = 0; i < steps - 1; i += 1) {
      const sw = bw * (1 - (i + 1) / steps);
      for (const sz of SIDES) b.bar("hull", sw, rise / steps + 0.02, 0.12, 0, top + (i * rise) / steps, sz * (bd / 2 - 0.06));
    }
    if (tier >= 2) b.boxC("emissiveA", 0.38, 0.38, 0.06, 0, top + rise * 0.32, bd / 2 + 0.04);
    b.bar("lightMetal", 0.12, 0.1, bd + 0.5, 0, top + rise + 0.07, 0);
    roof = { type, top, rise, half, a };
    topY = top + rise + 0.17;
  } else if (type === "flat") {
    b.bar("panel", bw + 0.4, 0.22, bd + 0.4, 0, top, 0);
    for (const s of SIDES) {
      b.bar("emissiveA", bw + 0.3, 0.05, 0.06, 0, top + 0.22, s * (bd / 2 + 0.18));
      b.bar("emissiveA", 0.06, 0.05, bd + 0.3, s * (bw / 2 + 0.18), top + 0.22, 0);
    }
    roof = { type, top: top + 0.22 };
    topY = top + 0.27;
  } else {
    const rise = rng.float(0.7, 1.1);
    const s = rng.bool() ? 1 : -1; // high side
    const span = bw + 0.5;
    const len = Math.hypot(span, rise);
    const a = Math.atan2(rise, span);
    b.boxC("panel", len, 0.14, bd + 0.5, 0, top + rise / 2 + 0.07, 0, 0, 0, s * a);
    b.bar("hull", 0.12, rise, bd, s * (bw / 2 - 0.06), top, 0);
    roof = { type, top, rise, s, span, a };
    topY = top + rise + 0.17;
  }

  b.meta = { topW: bw * 0.5, topD: bd * 0.5, topY, roof, doorX, bw, bd, wallTop: top };
  return b;
}

function houseAnchors(ctx, meta) {
  const common = {
    kind: "house", bw: meta.bw, bd: meta.bd, doorX: meta.doorX,
    roof: meta.roof, wallTop: meta.wallTop, topY: meta.topY,
  };
  return {
    BASE: { ...common, pos: [0, 0, 0], w: ctx.w, d: ctx.d },
    WING: { ...common, pos: [0, 0, 0], w: ctx.w, d: ctx.d },
    TOWER: { ...common, pos: [0, 0, 0], w: ctx.w, d: ctx.d },
    CROWN: { ...common, pos: [0, meta.topY, 0], w: meta.topW, d: meta.topD },
    ACCENT: { ...common, pos: [0, meta.topY, 0], w: meta.topW, d: meta.topD },
  };
}

/* =====================================================================
 * 5. BIODOME  (stepped glass dome over a glowing garden)
 * ===================================================================== */

const DOME_DRUM = 0.9;
const DOME_U = 0.985; // the dome stops just short of a point, leaving a small flat cap

function biodomeBody(ctx, rng) {
  const b = new Part();
  const { h, tier, r } = ctx;
  const R = r * 0.94;
  const H = h - DOME_DRUM;
  const n = 4 + Math.floor(tier / 2); // glass rings: 4..6
  const prof = (u) => R * Math.sqrt(Math.max(0, 1 - u * u));

  // drum with a glowing rim, a door and buttress stubs
  b.disc("hull", R + 0.12, DOME_DRUM, 0, 0, 0, 20);
  b.disc("panel", R + 0.17, 0.18, 0, 0.3, 0, 20);
  b.disc("emissiveA", R + 0.14, 0.07, 0, DOME_DRUM - 0.02, 0, 20);
  b.bar("emissiveB", 0.9, 0.7, 0.1, 0, 0, R + 0.1);
  for (let i = 0; i < 8; i += 1) {
    const a = (i * TAU) / 8;
    b.bar("lightMetal", 0.14, 0.55, 0.14, Math.sin(a) * (R - 0.05), DOME_DRUM, Math.cos(a) * (R - 0.05));
  }

  // glass rings, narrowing along an elliptical profile, with a glowing seam between rings
  for (let i = 0; i < n; i += 1) {
    const r0 = prof((DOME_U * i) / n);
    const r1 = prof((DOME_U * (i + 1)) / n);
    const y0 = DOME_DRUM + (H * i) / n;
    b.taper("glass", r0, r1 / r0, H / n, 0, y0, 0, 20);
    if (i > 0) b.disc("emissiveB", r0 + 0.03, 0.07, 0, y0 - 0.035, 0, 20);
  }

  // the garden inside: glowing trees, and a tall light-tree from tier 3
  const trees = 3 + tier;
  for (let i = 0; i < trees; i += 1) {
    const a = rng.float(0, TAU);
    const rr = R * rng.float(0.25, 0.65);
    const th = rng.float(0.5, 1.1) + Math.min(0.5, H * 0.08);
    const x = Math.sin(a) * rr;
    const z = Math.cos(a) * rr;
    b.disc("lightMetal", 0.06, th, x, DOME_DRUM, z, 6);
    b.sphere(i % 2 ? "emissiveB" : "emissiveA", rng.float(0.28, 0.45), x, DOME_DRUM + th + 0.15, z, 8);
  }
  if (tier >= 3) b.taper("emissiveA", 0.28, 0.25, H * 0.5, 0, DOME_DRUM, 0, 10);

  b.meta = { topW: 2 * prof(DOME_U) + 0.2, topD: 2 * prof(DOME_U) + 0.2 };
  return b;
}

function biodomeAnchors(ctx, meta) {
  const common = { kind: "biodome" };
  return {
    BASE: { ...common, pos: [0, 0, 0], w: ctx.w, d: ctx.d },
    WING: { ...common, pos: [0, 0, 0], w: ctx.w, d: ctx.d },
    TOWER: { ...common, pos: [0, 0, 0], w: ctx.w, d: ctx.d },
    CROWN: { ...common, pos: [0, ctx.h, 0], w: meta.topW, d: meta.topD },
    ACCENT: { ...common, pos: [0, ctx.h, 0], w: meta.topW, d: meta.topD },
  };
}

/* =====================================================================
 * Anchors (default: slots attach at ground / roof, sized to the body)
 * ===================================================================== */

function defaultAnchors(ctx, meta) {
  const top = meta || { topW: ctx.w, topD: ctx.d };
  return {
    BASE: { pos: [0, 0, 0], w: ctx.w, d: ctx.d },
    WING: { pos: [0, 0, 0], w: ctx.w, d: ctx.d },
    TOWER: { pos: [0, 0, 0], w: ctx.w, d: ctx.d },
    CROWN: { pos: [0, ctx.h, 0], w: top.topW, d: top.topD },
    ACCENT: { pos: [0, ctx.h, 0], w: top.topW, d: top.topD },
  };
}

/* =====================================================================
 * Archetype table
 * ===================================================================== */

export const ARCHETYPES = {
  habitat: {
    id: "habitat",
    name: "Habitat Tower",
    tagline: "Stacked living decks with glowing floors",
    icon: "building",
    round: false,
    square: false,
    footprint: { w: [3.5, 5], d: [3.5, 5] },
    height: [9, 17],
    body: habitatBody,
    anchors: defaultAnchors,
  },
  reactor: {
    id: "reactor",
    name: "Reactor Core",
    tagline: "Octagonal shell around a glowing core",
    icon: "atom",
    round: true,
    square: true,
    footprint: { w: [4, 5.5], d: [4, 5.5] },
    height: [8, 14],
    body: reactorBody,
    anchors: defaultAnchors,
  },
  spire: {
    id: "spire",
    name: "Data Spire",
    tagline: "A slender needle ringed with light",
    icon: "radio",
    round: false,
    square: false,
    footprint: { w: [2.5, 3.5], d: [2.5, 3.5] },
    height: [16, 30],
    body: spireBody,
    anchors: defaultAnchors,
  },
  house: {
    id: "house",
    name: "House",
    tagline: "A glowing home of one or two floors, with its own yard and gadgets",
    icon: "home",
    round: false,
    square: false,
    footprint: { w: [3.5, 4.5], d: [3.5, 4] },
    height: [3, 3.6], // informational: the house body sets its own height (1 floor, 2 from tier 3)
    body: houseBody,
    anchors: houseAnchors,
  },
  biodome: {
    id: "biodome",
    name: "Biodome",
    tagline: "A stepped glass dome sheltering a glowing garden",
    icon: "leaf",
    round: true,
    square: true,
    footprint: { w: [4.5, 5.5], d: [4.5, 5.5] },
    height: [3.8, 5.8],
    body: biodomeBody,
    anchors: biodomeAnchors,
  },
};

export const ARCHETYPE_IDS = Object.keys(ARCHETYPES);

/* =====================================================================
 * SLOTS: 5 slots x 4 variants. Each: (ctx, a, rng) -> Part
 * `a` is the slot anchor ({ pos, w, d }).
 * ===================================================================== */

/* ---------- BASE: podium under the building ---------- */

const BASE = {
  // A: podium with glowing edge
  A(ctx) {
    const b = new Part();
    const W = ctx.hx * 2 + 1.6;
    const D = ctx.hz * 2 + 1.6;
    const rr = ctx.r + 0.9;
    if (ctx.round) {
      b.disc("hull", rr, 0.5, 0, 0, 0, 16);
      b.disc("panel", rr - 0.5, 0.35, 0, 0.5, 0, 16);
      b.torus("emissiveA", rr - 0.05, 0.04, 0, 0.52, 0);
    } else {
      b.bar("hull", W, 0.5, D, 0, 0, 0);
      b.bar("panel", W - 0.9, 0.35, D - 0.9, 0, 0.5, 0);
      b.boxC("emissiveA", W * 0.92, 0.07, 0.07, 0, 0.42, D / 2 + 0.02);
      b.boxC("emissiveA", W * 0.92, 0.07, 0.07, 0, 0.42, -(D / 2 + 0.02));
    }
    return b;
  },

  // B: stepped plinth with an entrance glow
  B(ctx) {
    const b = new Part();
    const W = ctx.hx * 2 + 1.8;
    const D = ctx.hz * 2 + 1.8;
    const rr = ctx.r + 1.0;
    for (let i = 0; i < 3; i += 1) {
      const y0 = i * 0.28;
      if (ctx.round) b.disc(i === 1 ? "panel" : "hull", rr - i * 0.5, 0.28, 0, y0, 0, 16);
      else b.bar(i === 1 ? "panel" : "hull", W - i * 0.9, 0.28, D - i * 0.9, 0, y0, 0);
    }
    const zf = ctx.round ? rr : D / 2;
    b.boxC("emissiveA", 1.2, 0.5, 0.06, 0, 0.26, zf + 0.02);
    return b;
  },

  // C: low slab on four glowing pylons
  C(ctx) {
    const b = new Part();
    const W = ctx.hx * 2 + 1.6;
    const D = ctx.hz * 2 + 1.6;
    const rr = ctx.r + 0.9;
    if (ctx.round) b.disc("panel", rr, 0.3, 0, 0, 0, 16);
    else b.bar("panel", W, 0.3, D, 0, 0, 0);

    const spots = ctx.round
      ? [0, 1, 2, 3].map((i) => [Math.sin((i * TAU) / 4 + Math.PI / 4) * (rr - 0.3), Math.cos((i * TAU) / 4 + Math.PI / 4) * (rr - 0.3)])
      : SIDES.flatMap((sx) => SIDES.map((sz) => [sx * (W / 2 - 0.25), sz * (D / 2 - 0.25)]));
    for (const [x, z] of spots) {
      b.bar("lightMetal", 0.35, 1.1, 0.35, x, 0, z);
      b.boxC("emissiveB", 0.42, 0.08, 0.42, x, 1.14, z);
    }
    return b;
  },

  // D: wide ring platform
  D(ctx) {
    const b = new Part();
    const rr = ctx.r + 1.2;
    b.disc("hull", rr + 0.1, 0.35, 0, 0, 0, 20);
    b.torus("emissiveA", rr, 0.05, 0, 0.37, 0);
    b.disc("panel", rr - 0.5, 0.2, 0, 0.35, 0, 20);
    return b;
  },
};

/* ---------- WING: annexes / outriggers on both sides ---------- */

const WING = {
  // A: annex blocks
  A(ctx) {
    const b = new Part();
    const sx = ctx.hx;
    const dp = ctx.round ? ctx.r * 1.1 : ctx.hz * 1.2;
    const wh = clamp(ctx.h * 0.32, 2.5, 7);
    for (const s of SIDES) {
      const x = s * (sx + 0.5);
      b.bar("panel", 1.2, wh, dp, x, 0, 0);
      b.boxC("glass", 0.08, wh * 0.7, dp * 0.7, s * (sx + 1.12), wh * 0.5, 0);
      b.bar("hull", 1.3, 0.22, dp + 0.1, x, wh, 0);
      b.boxC("emissiveB", 1.0, 0.07, 0.07, x, wh + 0.26, dp / 2);
      if (ctx.tier >= 3) {
        b.bar("panel", 0.9, wh * 0.5, dp * 0.8, s * (sx + 0.35), wh + 0.22, 0);
        b.boxC("emissiveA", 0.07, wh * 0.3, 0.07, s * (sx + 0.82), wh + 0.22 + wh * 0.25, dp * 0.4);
      }
    }
    return b;
  },

  // B: outriggers (beams with glowing tips)
  B(ctx) {
    const b = new Part();
    const sx = ctx.hx;
    const levels = ctx.tier >= 3 ? [0.3, 0.55, 0.8] : [0.4, 0.7];
    for (const s of SIDES) {
      for (const f of levels) {
        const y = ctx.h * f;
        b.boxC("lightMetal", 1.9, 0.12, 0.12, s * (sx + 0.95), y, 0);
        b.boxC("emissiveB", 0.16, 0.16, 0.16, s * (sx + 1.9), y, 0);
        b.boxC("lightMetal", 0.08, 0.9, 0.08, s * (sx + 1.6), y - 0.45, 0);
      }
    }
    return b;
  },

  // C: tall tilted fins
  C(ctx) {
    const b = new Part();
    const sx = ctx.hx;
    const dp = ctx.round ? ctx.r * 1.1 : ctx.hz * 1.4;
    const fh = ctx.h * 0.55;
    for (const s of SIDES) {
      b.boxC("hull", 0.2, fh, dp, s * (sx + 0.35), fh / 2, 0, 0, 0, -s * 0.1);
      b.boxC("emissiveA", 0.05, fh * 0.92, 0.07, s * (sx + 0.4), fh / 2, dp / 2 + 0.02, 0, 0, -s * 0.1);
      b.boxC("emissiveA", 0.05, fh * 0.92, 0.07, s * (sx + 0.4), fh / 2, -(dp / 2 + 0.02), 0, 0, -s * 0.1);
    }
    return b;
  },

  // D: solar arrays on arms
  D(ctx) {
    const b = new Part();
    const sx = ctx.hx;
    const y = ctx.h * 0.5;
    for (const s of SIDES) {
      b.boxC("lightMetal", 1.6, 0.08, 0.08, s * (sx + 0.8), y, 0);
      b.boxC("glass", 1.8, 0.05, 1.4, s * (sx + 2.0), y + 0.08, 0, 0, 0, s * 0.12);
      b.boxC("emissiveB", 1.9, 0.03, 0.05, s * (sx + 2.0), y + 0.1, 0.72, 0, 0, s * 0.12);
      b.boxC("emissiveB", 1.9, 0.03, 0.05, s * (sx + 2.0), y + 0.1, -0.72, 0, 0, s * 0.12);
    }
    return b;
  },
};

/* ---------- TOWER: secondary structure behind the main body ---------- */

function towerSize(ctx, rng, gap = 0.15) {
  // capped so it stays a SECONDARY structure even next to a 30-unit spire
  const th = clamp(ctx.h * rng.float(0.5, 0.75), 4, Math.min(ctx.h * 0.85, 14));
  const tw = rng.float(1.2, 1.8);
  const tx = rng.float(-0.6, 0.6);
  const tz = -(ctx.hz + tw / 2 + gap);
  return { th, tw, tx, tz };
}

const TOWER = {
  // A: slim twin tower with glass bands
  A(ctx, a, rng) {
    const b = new Part();
    const { th, tw, tx, tz } = towerSize(ctx, rng);
    b.bar("hull", tw, th, tw, tx, 0, tz);
    for (const f of [0.25, 0.5, 0.75]) {
      b.boxC("glass", tw - 0.2, 0.5, tw + 0.04, tx, th * f, tz);
    }
    b.boxC("emissiveA", tw + 0.1, 0.08, tw + 0.1, tx, th, tz);
    b.bar("panel", tw * 0.6, 0.35, tw * 0.6, tx, th, tz);
    return b;
  },

  // B: cylindrical silo with glowing bands
  B(ctx, a, rng) {
    const b = new Part();
    const { th, tw, tx, tz } = towerSize(ctx, rng);
    const tr = tw / 2 + 0.1;
    b.disc("panel", tr, th, tx, 0, tz, 10);
    for (const f of [0.25, 0.5, 0.75]) {
      b.torus("emissiveB", tr + 0.02, 0.05, tx, th * f, tz);
    }
    b.disc("hull", tr + 0.08, 0.3, tx, th, tz, 10);
    return b;
  },

  // C: stepped tower with a beacon
  C(ctx, a, rng) {
    const b = new Part();
    const { th, tw, tx, tz } = towerSize(ctx, rng);
    b.bar("hull", tw, th, tw, tx, 0, tz);
    b.bar("panel", tw * 0.7, th * 0.35, tw * 0.7, tx, th, tz);
    b.boxC("emissiveB", tw + 0.06, 0.07, tw + 0.06, tx, th * 0.6, tz);
    b.sphere("emissiveA", 0.16, tx, th * 1.35 + 0.2, tz);
    return b;
  },

  // D: pylon connected to the body by a skybridge
  D(ctx, a, rng) {
    const b = new Part();
    const gap = 1.4;
    const { th, tw, tx, tz } = towerSize(ctx, rng, gap);
    b.taper("lightMetal", tw * 0.55, 0.45, th, tx, 0, tz, 8);
    b.disc("emissiveA", tw * 0.16, th * 0.9, tx, 0.2, tz, 8);
    const y = th * 0.55;
    const zc = -(ctx.hz + gap / 2);
    b.boxC("lightMetal", 0.55, 0.2, gap + 0.5, tx, y, zc);
    b.boxC("emissiveB", 0.3, 0.05, gap + 0.3, tx, y - 0.13, zc);
    return b;
  },
};

/* ---------- CROWN: roof treatment ---------- */

const CROWN = {
  // A: ring crown
  A(ctx, a) {
    const b = new Part();
    const y = a.pos[1];
    const rt = Math.max(a.w, a.d) / 2;
    b.bar("hull", a.w + 0.3, 0.3, a.d + 0.3, 0, y, 0);
    b.torus("emissiveA", rt * 1.1 + 0.1, 0.06, 0, y + 0.55, 0);
    for (const sx of SIDES) {
      for (const sz of SIDES) {
        b.bar("lightMetal", 0.08, 0.55, 0.08, sx * rt * 0.78, y + 0.3, sz * rt * 0.78);
      }
    }
    if (ctx.tier >= 4) b.torus("emissiveB", rt * 0.8, 0.045, 0, y + 0.9, 0);
    return b;
  },

  // B: tiered cap with a beacon
  B(ctx, a) {
    const b = new Part();
    const y = a.pos[1];
    b.bar("panel", a.w * 0.7, 0.55, a.d * 0.7, 0, y, 0);
    b.bar("hull", a.w * 0.4, 0.5, a.d * 0.4, 0, y + 0.55, 0);
    b.sphere("emissiveA", 0.2, 0, y + 1.3, 0);
    return b;
  },

  // C: dish array
  C(ctx, a, rng) {
    const b = new Part();
    const y = a.pos[1];
    const rt = Math.max(a.w, a.d) / 2;
    const n = 1 + (ctx.tier >= 3 ? 1 : 0) + (ctx.tier >= 5 ? 1 : 0);
    const off = rng.float(0, TAU);
    for (let i = 0; i < n; i += 1) {
      const ang = off + (i * TAU) / n;
      const x = n === 1 ? 0 : Math.sin(ang) * rt * 0.5;
      const z = n === 1 ? 0 : Math.cos(ang) * rt * 0.5;
      b.disc("lightMetal", 0.07, 0.5, x, y, z, 6);
      b.taper("lightMetal", 0.18, 2.6, 0.28, x, y + 0.5, z, 10);
      b.sphere("emissiveA", 0.08, x, y + 0.82, z);
    }
    return b;
  },

  // D: crown of spikes
  D(ctx, a, rng) {
    const b = new Part();
    const y = a.pos[1];
    const rt = Math.max(a.w, a.d) / 2;
    const n = ctx.tier >= 3 ? 6 : 4;
    for (let i = 0; i < n; i += 1) {
      const ang = (i * TAU) / n;
      const sh = rng.float(1.2, 2.2);
      const x = Math.sin(ang) * rt * 0.8;
      const z = Math.cos(ang) * rt * 0.8;
      b.taper("lightMetal", 0.14, 0.12, sh, x, y, z, 6);
      b.sphere("emissiveA", 0.07, x, y + sh, z, 8);
    }
    b.taper("hull", 0.25, 0.2, 2.4, 0, y, 0, 6);
    b.sphere("emissiveB", 0.1, 0, y + 2.4, 0, 8);
    return b;
  },
};

/* ---------- ACCENT: antennas, holo rings, pipes, beacons ---------- */

const ACCENT = {
  // A: antenna mast
  A(ctx, a) {
    const b = new Part();
    const y = a.pos[1] + 0.6;
    const mh = 2.5 + ctx.tier * 0.9;
    b.disc("lightMetal", 0.05, mh, 0, y, 0, 6);
    b.boxC("lightMetal", 0.7, 0.05, 0.05, 0, y + mh * 0.55, 0);
    b.boxC("lightMetal", 0.45, 0.05, 0.05, 0, y + mh * 0.78, 0, 0, Math.PI / 2, 0);
    b.sphere("emissiveA", 0.1, 0, y + mh + 0.05, 0, 8);
    return b;
  },

  // B: floating holo rings around the building
  B(ctx) {
    const b = new Part();
    const n = 1 + (ctx.tier >= 3 ? 1 : 0) + (ctx.tier >= 5 ? 1 : 0);
    for (let i = 0; i < n; i += 1) {
      const y = Math.min(ctx.h * 0.95, ctx.h * (0.5 + 0.17 * i));
      const radius = ctx.r * 1.5 + 0.5 + i * 0.2;
      b.torus("emissiveA", radius, 0.05, 0, y, 0);
      b.torus("emissiveB", radius + 0.12, 0.025, 0, y + 0.08, 0, Math.PI / 2 + 0.08);
    }
    return b;
  },

  // C: pipes with glowing bands
  C(ctx) {
    const b = new Part();
    const px = ctx.round ? ctx.r * 0.7 : ctx.hx + 0.2;
    const pz = ctx.round ? ctx.r * 0.7 : ctx.hz + 0.2;
    for (let k = 0; k < 2; k += 1) {
      const ph = ctx.h * (0.85 - 0.15 * k);
      b.disc("lightMetal", 0.11, ph, px + 0.3 * k, 0, pz, 8);
      for (const f of [0.25, 0.5, 0.75]) {
        b.disc("emissiveB", 0.13, 0.1, px + 0.3 * k, ph * f, pz, 8);
      }
    }
    return b;
  },

  // D: beacon array along an edge
  D(ctx) {
    const b = new Part();
    const px = ctx.round ? ctx.r * 0.7 : ctx.hx + 0.1;
    const pz = ctx.round ? ctx.r * 0.7 : ctx.hz + 0.1;
    const n = 3 + ctx.tier;
    b.disc("lightMetal", 0.03, ctx.h, px, 0, pz, 6);
    for (let i = 0; i < n; i += 1) {
      b.sphere(i % 2 ? "emissiveB" : "emissiveA", 0.1, px, (ctx.h * (i + 1)) / (n + 1), pz, 8);
    }
    b.sphere("emissiveA", 0.18, px, ctx.h + 0.3, pz, 8);
    return b;
  },
};

/* =====================================================================
 * Slot kits for the new archetypes.
 *
 * The five slots are shared by every archetype, so a builder is picked by the
 * anchor's `kind`: anchors of the house / biodome carry kind: "house" |
 * "biodome", and `withOverrides` swaps in that kit's builder for the slot.
 * Anchors without a kind (habitat, reactor, spire) keep using the generic
 * builders above, byte for byte.
 * ===================================================================== */

const VARIANT_IDS = ["A", "B", "C", "D"];

/* ------------------------------ HOUSE ------------------------------ */

// Ground slab under the house; returns its size.
function houseSlab(b, ctx, extraW, extraD, zOff = 0) {
  const W = ctx.w + extraW;
  const D = ctx.d + extraD;
  b.bar("panel", W, 0.2, D, 0, 0, zOff);
  b.boxC("emissiveA", W * 0.94, 0.05, 0.05, 0, 0.17, zOff + D / 2 - 0.02);
  b.boxC("emissiveA", W * 0.94, 0.05, 0.05, 0, 0.17, zOff - D / 2 + 0.02);
  return { W, D };
}

const HOUSE_BASE = {
  // A: garden slab with glowing bio-orbs
  A(ctx, a) {
    const b = new Part();
    const { W, D } = houseSlab(b, ctx, 1.6, 1.6);
    const corners = ctx.tier >= 3 ? SIDES.flatMap((sx) => SIDES.map((sz) => [sx, sz])) : SIDES.map((sx) => [sx, 1]);
    for (const [sx, sz] of corners) {
      const x = sx * (W / 2 - 0.4);
      const z = sz * (D / 2 - 0.4);
      b.sphere("glass", 0.3, x, 0.5, z, 8);
      b.sphere("emissiveB", 0.12, x, 0.5, z, 6);
    }
    return b;
  },

  // B: porch with steps and a glowing canopy
  B(ctx, a) {
    const b = new Part();
    houseSlab(b, ctx, 1.4, 2.0, 0.5);
    const fz = a.bd / 2; // front wall
    for (const s of SIDES) b.bar("lightMetal", 0.1, 1.9, 0.1, a.doorX + s * 0.85, 0.2, fz + 0.95);
    b.bar("hull", 2.2, 0.12, 1.3, a.doorX, 2.1, fz + 0.5);
    b.boxC("emissiveB", 1.8, 0.04, 0.04, a.doorX, 2.05, fz + 1.1);
    b.bar("hull", 1.4, 0.1, 0.35, a.doorX, 0.2, fz + 0.45);
    return b;
  },

  // C: landing-pad slab with lit corner posts
  C(ctx) {
    const b = new Part();
    const { W, D } = houseSlab(b, ctx, 1.4, 1.4);
    for (const sx of SIDES) {
      for (const sz of SIDES) {
        const x = sx * (W / 2 - 0.2);
        const z = sz * (D / 2 - 0.2);
        b.bar("lightMetal", 0.22, 0.7, 0.22, x, 0.2, z);
        b.sphere("emissiveB", 0.1, x, 0.95, z, 8);
      }
    }
    return b;
  },

  // D: fenced yard with a gate
  D(ctx, a) {
    const b = new Part();
    const { W, D } = houseSlab(b, ctx, 2.0, 2.0);
    const fx = W / 2 - 0.15;
    const fz = D / 2 - 0.15;
    const nx = Math.max(2, Math.round((fx * 2) / 0.9));
    const nz = Math.max(2, Math.round((fz * 2) / 0.9));
    const gate = (x) => Math.abs(x - a.doorX) < 0.6;
    for (let i = 0; i <= nx; i += 1) {
      const x = -fx + (i * 2 * fx) / nx;
      b.bar("lightMetal", 0.07, 0.6, 0.07, x, 0.2, -fz);
      if (!gate(x)) b.bar("lightMetal", 0.07, 0.6, 0.07, x, 0.2, fz);
    }
    for (let j = 1; j < nz; j += 1) {
      const z = -fz + (j * 2 * fz) / nz;
      for (const sx of SIDES) b.bar("lightMetal", 0.07, 0.6, 0.07, sx * fx, 0.2, z);
    }
    b.bar("lightMetal", fx * 2, 0.04, 0.04, 0, 0.8, -fz);
    for (const sx of SIDES) b.bar("lightMetal", 0.04, 0.04, fz * 2, sx * fx, 0.8, 0);
    b.bar("lightMetal", Math.max(0.1, a.doorX - 0.6 + fx), 0.04, 0.04, (-fx + a.doorX - 0.6) / 2, 0.8, fz);
    b.bar("lightMetal", Math.max(0.1, fx - a.doorX - 0.6), 0.04, 0.04, (fx + a.doorX + 0.6) / 2, 0.8, fz);
    b.sphere("emissiveA", 0.09, a.doorX - 0.6, 0.95, fz, 8);
    b.sphere("emissiveA", 0.09, a.doorX + 0.6, 0.95, fz, 8);
    return b;
  },
};

// Wing helpers: an annex on one side, flush with the front wall.
function wingFrame(a, rng, gw, gdFactor = 0.85) {
  const s = rng.bool() ? 1 : -1;
  const gd = a.bd * gdFactor;
  return { s, gd, x: s * (a.bw / 2 + gw / 2), zc: a.bd / 2 - gd / 2 };
}

const HOUSE_WING = {
  // A: garage with a glowing roller door
  A(ctx, a, rng) {
    const b = new Part();
    const gw = 2.0;
    const gh = 1.7;
    const { gd, x, zc } = wingFrame(a, rng, gw);
    b.bar("hull", gw, gh, gd, x, 0.2, zc);
    b.bar("panel", gw + 0.2, 0.14, gd + 0.2, x, 0.2 + gh, zc);
    b.bar("emissiveA", gw * 0.72, gh * 0.72, 0.06, x, 0.2, zc + gd / 2 + 0.01);
    if (ctx.tier >= 3) b.boxC("glass", gw * 0.8, 0.04, gd * 0.7, x, 0.2 + gh + 0.2, zc, 0.12, 0, 0);
    return b;
  },

  // B: glass-fronted flat annex
  B(ctx, a, rng) {
    const b = new Part();
    const gw = 1.8;
    const gh = 1.6;
    const { gd, x, zc } = wingFrame(a, rng, gw);
    b.bar("panel", gw, gh, gd, x, 0.2, zc);
    b.boxC("glass", gw * 0.8, gh * 0.6, 0.06, x, 0.2 + gh * 0.5, zc + gd / 2 + 0.01);
    b.bar("hull", gw + 0.2, 0.14, gd + 0.2, x, 0.2 + gh, zc);
    b.boxC("emissiveB", gw, 0.05, 0.05, x, 0.2 + gh + 0.16, zc + gd / 2);
    return b;
  },

  // C: greenhouse with a pitched glass roof and glowing plants
  C(ctx, a, rng) {
    const b = new Part();
    const gw = 2.0;
    const gh = 1.4;
    const { s, gd, x, zc } = wingFrame(a, rng, gw, 0.8);
    for (const sx of SIDES) {
      for (const sz of SIDES) b.bar("lightMetal", 0.08, gh, 0.08, x + sx * (gw / 2 - 0.04), 0.2, zc + sz * (gd / 2 - 0.04));
    }
    b.boxC("glass", gw - 0.1, gh, gd - 0.1, x, 0.2 + gh / 2, zc);
    for (const sx of SIDES) b.boxC("glass", gw * 0.55, 0.05, gd, x + sx * gw * 0.22, 0.2 + gh + 0.2, zc, 0, 0, -sx * 0.5);
    for (let i = 0; i < 3; i += 1) b.sphere("emissiveB", 0.2, x + (i - 1) * 0.55 * s, 0.45, zc + (i % 2 ? 0.2 : -0.2), 8);
    return b;
  },

  // D: solar carport with a parked hover-car
  D(ctx, a, rng) {
    const b = new Part();
    const gw = 2.0;
    const { s, gd, x, zc } = wingFrame(a, rng, gw);
    for (const sx of SIDES) {
      for (const sz of SIDES) b.bar("lightMetal", 0.1, 1.7, 0.1, x + sx * (gw / 2 - 0.05), 0.2, zc + sz * (gd / 2 - 0.05));
    }
    b.boxC("glass", gw, 0.06, gd, x, 0.2 + 1.75, zc, 0, 0, -s * 0.12);
    b.boxC("emissiveB", gw, 0.03, 0.05, x, 0.2 + 1.8, zc + gd * 0.25, 0, 0, -s * 0.12);
    b.boxC("emissiveB", gw, 0.03, 0.05, x, 0.2 + 1.8, zc - gd * 0.25, 0, 0, -s * 0.12);
    b.bar("hull", gw * 0.6, 0.3, gd * 0.35, x, 0.4, zc);
    b.boxC("emissiveA", gw * 0.55, 0.04, gd * 0.3, x, 0.37, zc);
    b.boxC("glass", gw * 0.35, 0.18, gd * 0.3, x, 0.78, zc);
    return b;
  },
};

const HOUSE_TOWER = {
  // A: chimney through the roof
  A(ctx, a, rng) {
    const b = new Part();
    const x = rng.float(-0.4, 0.4) * a.bw;
    const z = -a.bd * 0.22;
    const topH = a.topY + 0.7;
    b.bar("lightMetal", 0.42, topH - a.wallTop, 0.42, x, a.wallTop, z);
    b.bar("hull", 0.52, 0.1, 0.52, x, topH - 0.1, z);
    b.bar("emissiveB", 0.3, 0.05, 0.3, x, topH, z);
    return b;
  },

  // B: water tank on stilts in the back yard
  B(ctx, a, rng) {
    const b = new Part();
    const x = rng.float(-0.4, 0.4) * a.bw;
    const z = -(a.bd / 2 + 0.9);
    for (const sx of SIDES) for (const sz of SIDES) b.bar("lightMetal", 0.07, 1.4, 0.07, x + sx * 0.35, 0.2, z + sz * 0.35);
    b.disc("panel", 0.55, 0.9, x, 1.6, z, 10);
    b.torus("emissiveB", 0.56, 0.04, x, 2.05, z);
    b.disc("hull", 0.6, 0.1, x, 2.5, z, 10);
    return b;
  },

  // C: small wind turbine
  C(ctx, a, rng) {
    const b = new Part();
    const s = rng.bool() ? 1 : -1;
    const x = s * (a.bw / 2 - 0.1);
    const z = -(a.bd / 2 + 0.8);
    const mh = 3.0 + ctx.tier * 0.25;
    const off = rng.float(0, TAU);
    b.disc("lightMetal", 0.06, mh, x, 0.2, z, 6);
    b.sphere("emissiveA", 0.1, x, mh + 0.2, z + 0.1, 8);
    for (let i = 0; i < 3; i += 1) {
      const t = off + (i * TAU) / 3;
      b.boxC("glass", 0.09, 1.0, 0.02, x + Math.sin(t) * 0.5, mh + 0.2 + Math.cos(t) * 0.5, z + 0.12, 0, 0, -t);
    }
    return b;
  },

  // D: storage silo
  D(ctx, a, rng) {
    const b = new Part();
    const x = rng.float(-0.4, 0.4) * a.bw;
    const z = -(a.bd / 2 + 0.85);
    b.disc("panel", 0.55, 1.5, x, 0.2, z, 10);
    b.taper("hull", 0.6, 0.35, 0.5, x, 1.7, z, 10);
    b.torus("emissiveB", 0.56, 0.04, x, 1.0, z);
    b.sphere("emissiveA", 0.1, x, 2.35, z, 8);
    return b;
  },
};

const HOUSE_CROWN = {
  // A: solar panels on the roof
  A(ctx, a, rng) {
    const b = new Part();
    const r = a.roof;
    if (r.type === "flat") {
      for (const s of SIDES) {
        b.boxC("glass", a.bw * 0.35, 0.05, 0.9, s * a.bw * 0.22, r.top + 0.45, 0, -0.45, 0, 0);
        b.bar("lightMetal", 0.06, 0.3, 0.06, s * a.bw * 0.22, r.top, 0);
      }
      return b;
    }
    // pitched: lay the array on one slope
    const s = r.type === "gable" ? (rng.bool() ? 1 : -1) : r.s;
    const rz = r.type === "gable" ? -s * r.a : s * r.a;
    const len = r.type === "gable" ? Math.hypot(r.half, r.rise) : Math.hypot(r.span, r.rise);
    const cx = r.type === "gable" ? (s * r.half) / 2 : 0;
    const cy = r.top + r.rise / 2 + 0.07;
    const nx = -Math.sin(rz);
    const ny = Math.cos(rz);
    b.boxC("glass", len * 0.8, 0.05, a.bd * 0.72, cx + nx * 0.1, cy + ny * 0.1, 0, 0, 0, rz);
    for (const z of [-a.bd * 0.2, a.bd * 0.2]) {
      b.boxC("emissiveB", len * 0.8, 0.02, 0.04, cx + nx * 0.135, cy + ny * 0.135, z, 0, 0, rz);
    }
    return b;
  },

  // B: skylight dome
  B(ctx, a) {
    const b = new Part();
    const y = roofY(a.roof, 0);
    b.taper("glass", 0.5, 0.45, 0.55, 0, y, 0, 10);
    b.torus("emissiveA", 0.5, 0.04, 0, y + 0.02, 0);
    b.sphere("emissiveB", 0.12, 0, y + 0.6, 0, 8);
    return b;
  },

  // C: dish and a vent
  C(ctx, a, rng) {
    const b = new Part();
    const x = rng.float(-0.25, 0.25) * a.bw;
    const z = -a.bd * 0.15;
    const y = roofY(a.roof, x);
    b.disc("lightMetal", 0.04, 0.5, x, y, z, 6);
    b.taper("lightMetal", 0.28, 2.4, 0.22, x, y + 0.5, z, 10);
    b.sphere("emissiveA", 0.07, x, y + 0.78, z, 8);
    const vx = -x * 0.8 + (x >= 0 ? -0.4 : 0.4);
    b.bar("panel", 0.45, 0.25, 0.45, vx, roofY(a.roof, vx) - 0.04, a.bd * 0.12);
    return b;
  },

  // D: roof lights at the corners
  D(ctx, a) {
    const b = new Part();
    for (const sx of SIDES) {
      for (const sz of SIDES) {
        const x = sx * (a.bw / 2 - 0.1);
        b.disc("lightMetal", 0.03, 0.35, x, roofY(a.roof, x), sz * (a.bd / 2 - 0.1), 6);
        b.sphere("emissiveA", 0.08, x, roofY(a.roof, x) + 0.4, sz * (a.bd / 2 - 0.1), 8);
      }
    }
    return b;
  },
};

const HOUSE_ACCENT = {
  // A: street lamp
  A(ctx, a, rng) {
    const b = new Part();
    const x = (rng.bool() ? 1 : -1) * (a.bw / 2 + 0.5);
    const z = a.bd / 2 + 0.6;
    b.disc("lightMetal", 0.04, 1.7, x, 0.2, z, 6);
    b.bar("lightMetal", 0.4, 0.04, 0.04, x - Math.sign(x) * 0.2, 1.88, z);
    b.sphere("emissiveA", 0.14, x - Math.sign(x) * 0.4, 1.85, z, 8);
    return b;
  },

  // B: path lights leading to the door
  B(ctx, a) {
    const b = new Part();
    for (let i = 0; i < 3; i += 1) {
      for (const s of SIDES) {
        const x = a.doorX + s * 0.55;
        const z = a.bd / 2 + 0.45 + i * 0.4;
        b.disc("lightMetal", 0.03, 0.35, x, 0.2, z, 6);
        b.sphere("emissiveA", 0.07, x, 0.6, z, 6);
      }
    }
    return b;
  },

  // C: mailbox and a drone pad
  C(ctx, a, rng) {
    const b = new Part();
    const s = rng.bool() ? 1 : -1;
    b.bar("lightMetal", 0.06, 0.7, 0.06, s * (a.bw / 2 + 0.55), 0.2, a.bd / 2 + 0.6);
    b.bar("emissiveB", 0.3, 0.22, 0.2, s * (a.bw / 2 + 0.55), 0.9, a.bd / 2 + 0.6);
    const px = -s * (a.bw / 2 + 0.6);
    const pz = a.bd / 2 + 0.55;
    b.disc("hull", 0.5, 0.05, px, 0.2, pz, 14);
    b.torus("emissiveA", 0.45, 0.025, px, 0.27, pz);
    if (ctx.tier >= 3) {
      b.boxC("lightMetal", 0.3, 0.05, 0.3, px, 1.0, pz);
      for (const sx of SIDES) for (const sz of SIDES) b.sphere("emissiveA", 0.04, px + sx * 0.14, 1.04, pz + sz * 0.14, 6);
    }
    return b;
  },

  // D: parked hover-car
  D(ctx, a, rng) {
    const b = new Part();
    const s = rng.bool() ? 1 : -1;
    const x = s * (a.bw / 2 + 0.2);
    const z = a.bd / 2 + 0.6;
    b.bar("hull", 1.2, 0.3, 0.55, x, 0.5, z);
    b.boxC("glass", 0.55, 0.18, 0.45, x, 0.9, z);
    b.boxC("emissiveB", 1.1, 0.04, 0.45, x, 0.45, z);
    return b;
  },
};

/* ----------------------------- BIODOME ----------------------------- */

const BIODOME_WING = {
  // A: airlock annexes on both sides
  A(ctx) {
    const b = new Part();
    const R = ctx.r * 0.94;
    for (const s of SIDES) {
      const x = s * (R + 0.7);
      b.bar("hull", 1.5, 1.3, 1.4, x, 0, 0);
      b.bar("panel", 1.7, 0.14, 1.6, x, 1.3, 0);
      b.boxC("glass", 0.08, 0.9, 0.9, s * (R + 1.46), 0.7, 0);
      b.boxC("emissiveA", 0.06, 0.06, 1.1, s * (R + 1.46), 1.25, 0);
    }
    return b;
  },

  // B: ring of solar petals around the base
  B(ctx, a, rng) {
    const b = new Part();
    const R = ctx.r * 0.94;
    const n = ctx.tier >= 3 ? 8 : 6;
    const off = rng.float(0, TAU);
    for (let i = 0; i < n; i += 1) {
      const ang = off + (i * TAU) / n;
      const x = Math.sin(ang) * (R + 1.5);
      const z = Math.cos(ang) * (R + 1.5);
      b.bar("lightMetal", 0.08, 0.5, 0.08, x, 0, z);
      b.boxC("glass", 1.4, 0.05, 1.0, x, 0.65, z, -0.45, ang, 0);
    }
    return b;
  },

  // C: bio-pods (small domes)
  C(ctx, a, rng) {
    const b = new Part();
    const R = ctx.r * 0.94;
    const off = rng.float(0, TAU);
    // Always two pods, so an upgrade never changes the building's outline;
    // higher tiers fill them with more light instead.
    for (let i = 0; i < 2; i += 1) {
      const ang = off + i * Math.PI;
      const x = Math.sin(ang) * (R + 1.4);
      const z = Math.cos(ang) * (R + 1.4);
      b.disc("hull", 1.0, 0.25, x, 0, z, 12);
      b.taper("glass", 0.9, 0.55, 0.9, x, 0.25, z, 12);
      b.taper("glass", 0.5, 0.4, 0.4, x, 1.15, z, 12);
      b.sphere("emissiveB", 0.3, x, 0.6, z, 8);
      if (ctx.tier >= 2) b.sphere("emissiveA", 0.16, x + 0.3, 0.45, z - 0.2, 8);
      if (ctx.tier >= 3) b.sphere("emissiveA", 0.12, x - 0.3, 0.85, z + 0.25, 8);
      if (ctx.tier >= 4) {
        b.disc("lightMetal", 0.03, 0.5, x, 1.55, z, 6);
        b.sphere("emissiveA", 0.07, x, 2.1, z, 8);
      }
    }
    return b;
  },

  // D: vent stacks
  D(ctx, a, rng) {
    const b = new Part();
    const R = ctx.r * 0.94;
    const off = rng.float(0, TAU);
    for (let i = 0; i < 3; i += 1) {
      const ang = off + (i - 1) * 0.5;
      const x = Math.sin(ang) * (R + 1.0);
      const z = Math.cos(ang) * (R + 1.0);
      const sh = 1.4 + i * 0.3;
      b.disc("lightMetal", 0.2, sh, x, 0, z, 8);
      b.disc("emissiveB", 0.22, 0.06, x, sh, z, 8);
      b.torus("emissiveA", 0.21, 0.03, x, sh * 0.5, z);
    }
    return b;
  },
};


const BIODOME_ACCENT = {
  // A: short beacon mast on the apex
  A(ctx, a) {
    const b = new Part();
    const y = a.pos[1];
    const mh = 1.0 + ctx.tier * 0.25;
    b.disc("lightMetal", 0.04, mh, 0, y, 0, 6);
    b.boxC("lightMetal", 0.5, 0.04, 0.04, 0, y + mh * 0.6, 0);
    b.sphere("emissiveA", 0.09, 0, y + mh + 0.05, 0, 8);
    return b;
  },

  // B: holo rings hugging the dome
  B(ctx) {
    const b = new Part();
    const R = ctx.r * 0.94;
    const n = 1 + (ctx.tier >= 3 ? 1 : 0);
    for (let i = 0; i < n; i += 1) {
      const radius = R * 1.25 + 0.3 + i * 0.3;
      const y = ctx.h * (0.38 + 0.2 * i);
      b.torus("emissiveA", radius, 0.05, 0, y, 0);
      b.torus("emissiveB", radius + 0.1, 0.025, 0, y + 0.08, 0, Math.PI / 2 + 0.08);
    }
    return b;
  },

  // C: ring of garden lamps around the base
  C(ctx) {
    const b = new Part();
    const R = ctx.r * 0.94;
    const n = 6;
    for (let i = 0; i < n; i += 1) {
      const ang = (i * TAU) / n + 0.3;
      const x = Math.sin(ang) * (R + 0.55);
      const z = Math.cos(ang) * (R + 0.55);
      b.disc("lightMetal", 0.03, 0.9, x, 0, z, 6);
      b.sphere(i % 2 ? "emissiveB" : "emissiveA", 0.1, x, 0.95, z, 8);
    }
    return b;
  },

  // D: floating pollen orbs drifting around the dome
  D(ctx, a, rng) {
    const b = new Part();
    const R = ctx.r * 0.94;
    const n = 4 + ctx.tier;
    for (let i = 0; i < n; i += 1) {
      const ang = rng.float(0, TAU);
      const rr = R * rng.float(1.05, 1.45);
      b.sphere(i % 2 ? "emissiveB" : "emissiveA", rng.float(0.07, 0.14), Math.sin(ang) * rr, rng.float(0.8, ctx.h * 0.9), Math.cos(ang) * rr, 8);
    }
    return b;
  },
};

/* ----------------------- dispatch by anchor kind ----------------------- */

const OVERRIDES = {
  house: { BASE: HOUSE_BASE, WING: HOUSE_WING, TOWER: HOUSE_TOWER, CROWN: HOUSE_CROWN, ACCENT: HOUSE_ACCENT },
  biodome: { WING: BIODOME_WING, ACCENT: BIODOME_ACCENT },
};

function withOverrides(slot, base) {
  const out = {};
  for (const v of VARIANT_IDS) {
    out[v] = (ctx, a, rng) => (OVERRIDES[a?.kind]?.[slot]?.[v] ?? base[v])(ctx, a, rng);
  }
  return out;
}

export const SLOT_BUILDERS = {
  BASE: withOverrides("BASE", BASE),
  WING: withOverrides("WING", WING),
  TOWER: withOverrides("TOWER", TOWER),
  CROWN: withOverrides("CROWN", CROWN),
  ACCENT: withOverrides("ACCENT", ACCENT),
};