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

export const SLOT_BUILDERS = { BASE, WING, TOWER, CROWN, ACCENT };
