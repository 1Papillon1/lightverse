// resources/js/city/lifeSim.js
//
// PURE LOGIC (no three.js, no React). The "life" of the city: little people
// strolling around each building and vehicles on the streets between lots.
// CityLife.jsx only renders what this produces, so it can be tested in Node.
//
// How it works
//   - Streets are the grid lines BETWEEN lots (cols+1 vertical, rows+1
//     horizontal). Vehicles drive along edges between intersections and pick
//     a random turn at every intersection, preferring streets that touch at
//     least one built lot (so no traffic on empty land).
//   - Every built lot owns a few pedestrians that walk a loop around that
//     building's footprint, plus 1-2 vehicles that spawn on its streets.
//   - Entities fade in (grow 0 -> 1) when a lot appears and fade out when it is
//     removed. An upgrade just raises the lot's quota (more people appear).
//   - Everything is deterministic per lot seed (same city => same crowd), and
//     frame-rate independent.

import { CELL, GRID, FRONT_Z, cellCenter, cellKey } from "./layout.js";
import { generateBuilding } from "./generator/index.js";
import { rngFor } from "../utils/seed.js";

export const LIFE = {
  PEOPLE_BASE: 2,          // people per building = (BASE + PER_TIER * tier) * CROWD[archetype]
  PEOPLE_PER_TIER: 1,
  CROWD: { house: 0.6, biodome: 1.2 },   // a house has fewer people than a tower; a garden dome more
  VEHICLES_LOW: 1,         // vehicles per building
  VEHICLES_HIGH: 2,        // from HIGH_FROM_TIER up
  HIGH_FROM_TIER: 3,
  PED_SPEED: [0.5, 0.9],   // world units / second
  VEH_SPEED: [2.4, 3.8],
  LANE: 0.55,              // lateral offset of a vehicle from the street centre line
  FADE: 0.8,               // seconds to fade in / out
};

// Capacity of the render buffers: 21 lots * up to 8 people, 21 lots * 2 vehicles, with headroom.
export const MAX_PEDS = 192;
export const MAX_VEHICLES = 64;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const pedsFor = (tier, archetype) =>
  Math.max(1, Math.round((LIFE.PEOPLE_BASE + LIFE.PEOPLE_PER_TIER * tier) * (LIFE.CROWD[archetype] ?? 1)));
export const vehiclesFor = (tier, archetype) =>
  (archetype === "house" || tier < LIFE.HIGH_FROM_TIER ? LIFE.VEHICLES_LOW : LIFE.VEHICLES_HIGH);

/* ------------------------------------------------------------------ */
/* Street graph                                                        */
/* ------------------------------------------------------------------ */
// Intersections (i, j): i = 0..cols, j = 0..rows.
//   x(i) = (i - cols/2) * CELL            (boundary between columns i-1 and i)
//   z(j) = FRONT_Z + CELL/2 - j * CELL    (boundary between rows j-1 and j)
// Lot (cx, cz) is the square between intersections (cx, cz) and (cx+1, cz+1).

const nodeX = (i) => (i - GRID.cols / 2) * CELL;
const nodeZ = (j) => FRONT_Z + CELL / 2 - j * CELL;
const inNodeGrid = (i, j) => i >= 0 && i <= GRID.cols && j >= 0 && j <= GRID.rows;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// The two lots an edge borders (cells may be outside the grid).
function edgeCells(a, b) {
  const [ai, aj] = a;
  const [bi, bj] = b;
  if (aj === bj) {                       // horizontal edge on line j
    const i0 = Math.min(ai, bi);
    return [[i0, aj - 1], [i0, aj]];
  }
  const j0 = Math.min(aj, bj);           // vertical edge on line i
  return [[ai - 1, j0], [ai, j0]];
}

function edgeActive(life, a, b) {
  return edgeCells(a, b).some(([cx, cz]) => life.occupied.has(cellKey(cx, cz)));
}

// The four streets around lot (cx, cz) as [nodeA, nodeB] pairs.
function lotEdges(cx, cz) {
  return [
    [[cx, cz], [cx + 1, cz]],
    [[cx, cz + 1], [cx + 1, cz + 1]],
    [[cx, cz], [cx, cz + 1]],
    [[cx + 1, cz], [cx + 1, cz + 1]],
  ];
}

/* ------------------------------------------------------------------ */
/* World state                                                         */
/* ------------------------------------------------------------------ */

export function createLife() {
  return {
    peds: [],
    vehicles: [],
    lots: new Map(),      // lotKey -> { cx, cz, x, z, hx, hz, tier, palette, seed }
    occupied: new Set(),  // lotKeys of built lots
    nextId: 1,
  };
}

function describeLot(lot) {
  const gen = generateBuilding(lot.d);
  const odd = lot.rot % 2 === 1;
  const fw = odd ? gen.footprint.d : gen.footprint.w;
  const fd = odd ? gen.footprint.w : gen.footprint.d;
  const limit = CELL / 2 - 0.3; // never walk past the cell edge (the street)
  const [x, , z] = cellCenter(lot.cx, lot.cz);
  return {
    cx: lot.cx,
    cz: lot.cz,
    x,
    z,
    hx: clamp(fw / 2 + 0.5, 0.8, limit),
    hz: clamp(fd / 2 + 0.5, 0.8, limit),
    tier: lot.d.tier,
    archetype: lot.d.archetype,
    palette: lot.d.palette,
    seed: lot.d.seed >>> 0,
  };
}

function spawnPed(life, lotKey, info) {
  const id = life.nextId++;
  const rng = rngFor(info.seed, "ped", id);
  life.peds.push({
    id,
    lotKey,
    u: rng(),                                        // 0..1 along the loop
    dir: rng() < 0.5 ? 1 : -1,
    speed: lerp(LIFE.PED_SPEED[0], LIFE.PED_SPEED[1], rng()),
    lane: (rng() - 0.5) * 0.5,                       // sideways spread so they don't line up
    tint: rng(),
    palette: info.palette,
    grow: 0,
    dying: false,
    x: info.x,
    z: info.z,
  });
}

function spawnVehicle(life, lotKey, info) {
  const id = life.nextId++;
  const rng = rngFor(info.seed, "veh", id);
  const edges = lotEdges(info.cx, info.cz);
  let [a, b] = edges[Math.floor(rng() * edges.length)];
  if (rng() < 0.5) [a, b] = [b, a];
  life.vehicles.push({
    id,
    lotKey,
    a,
    b,
    t: rng(),
    speed: lerp(LIFE.VEH_SPEED[0], LIFE.VEH_SPEED[1], rng()),
    rng,
    palette: info.palette,
    grow: 0,
    dying: false,
    x: info.x,
    z: info.z,
    rotY: 0,
  });
}

/**
 * Reconcile the crowd with the current lots. Call whenever lots change
 * (placed, removed, rerolled, rotated, upgraded). `lots` use the internal
 * shape { cx, cz, rot, d }.
 */
export function syncLife(life, lots) {
  const info = new Map();
  for (const lot of lots) info.set(cellKey(lot.cx, lot.cz), describeLot(lot));
  life.lots = info;
  life.occupied = new Set(info.keys());

  for (const [key, inf] of info) {
    const peds = life.peds.filter((p) => p.lotKey === key && !p.dying);
    const wantPeds = pedsFor(inf.tier, inf.archetype);
    for (let n = peds.length; n < wantPeds && life.peds.length < MAX_PEDS; n += 1) spawnPed(life, key, inf);
    peds.slice(wantPeds).forEach((p) => { p.dying = true; });

    const vehs = life.vehicles.filter((v) => v.lotKey === key && !v.dying);
    const wantVehs = vehiclesFor(inf.tier, inf.archetype);
    for (let n = vehs.length; n < wantVehs && life.vehicles.length < MAX_VEHICLES; n += 1) spawnVehicle(life, key, inf);
    vehs.slice(wantVehs).forEach((v) => { v.dying = true; });
  }

  for (const e of life.peds) {
    const inf = info.get(e.lotKey);
    if (inf) e.palette = inf.palette; else e.dying = true;
  }
  for (const e of life.vehicles) {
    const inf = info.get(e.lotKey);
    if (inf) e.palette = inf.palette; else e.dying = true;
  }
}

/* ------------------------------------------------------------------ */
/* Stepping                                                            */
/* ------------------------------------------------------------------ */

function chooseNext(life, v) {
  const [bi, bj] = v.b;
  const back = [v.a[0], v.a[1]];
  const options = DIRS
    .map(([di, dj]) => [bi + di, bj + dj])
    .filter(([ni, nj]) => inNodeGrid(ni, nj) && !(ni === back[0] && nj === back[1]));

  // Prefer streets that touch a built lot; fall back to any street, then to a U-turn.
  const active = options.filter((n) => edgeActive(life, v.b, n));
  const pool = active.length ? active : options.length ? options : [back];
  return pool[Math.floor(v.rng() * pool.length)];
}

function fade(e, dt) {
  e.grow = clamp(e.grow + (e.dying ? -dt : dt) / LIFE.FADE, 0, 1);
}

export function pedPose(info, p) {
  const { hx, hz } = info;
  const perimeter = 4 * (hx + hz);
  const s = (((p.u % 1) + 1) % 1) * perimeter;
  let x;
  let z;
  let nx;
  let nz;
  if (s < 2 * hx) { x = -hx + s; z = -hz; nx = 0; nz = -1; }
  else if (s < 2 * hx + 2 * hz) { x = hx; z = -hz + (s - 2 * hx); nx = 1; nz = 0; }
  else if (s < 4 * hx + 2 * hz) { x = hx - (s - 2 * hx - 2 * hz); z = hz; nx = 0; nz = 1; }
  else { x = -hx; z = hz - (s - 4 * hx - 2 * hz); nx = -1; nz = 0; }
  return { x: info.x + x + nx * p.lane, z: info.z + z + nz * p.lane };
}

export function vehiclePose(v) {
  const ax = nodeX(v.a[0]);
  const az = nodeZ(v.a[1]);
  const dx = nodeX(v.b[0]) - ax;
  const dz = nodeZ(v.b[1]) - az;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  // Lanes close up towards the intersection centre so turns don't snap sideways.
  const lane = LIFE.LANE * Math.min(1, (Math.min(v.t, 1 - v.t) * len) / 1.2);
  return {
    x: ax + dx * v.t - uz * lane,
    z: az + dz * v.t + ux * lane,
    rotY: Math.atan2(-uz, ux),
  };
}

export function stepLife(life, dt) {
  for (let n = life.peds.length - 1; n >= 0; n -= 1) {
    const p = life.peds[n];
    fade(p, dt);
    const info = life.lots.get(p.lotKey);
    if (info) {
      p.u += (p.dir * p.speed * dt) / (4 * (info.hx + info.hz));
      const pose = pedPose(info, p);
      p.x = pose.x;
      p.z = pose.z;
    }
    if (p.dying && p.grow <= 0) life.peds.splice(n, 1);
  }

  for (let n = life.vehicles.length - 1; n >= 0; n -= 1) {
    const v = life.vehicles[n];
    fade(v, dt);
    v.t += (v.speed * dt) / CELL;
    for (let guard = 0; v.t >= 1 && guard < 4; guard += 1) {
      v.t -= 1;
      const next = chooseNext(life, v);
      v.a = v.b;
      v.b = next;
    }
    const pose = vehiclePose(v);
    v.x = pose.x;
    v.z = pose.z;
    v.rotY = pose.rotY;
    if (v.dying && v.grow <= 0) life.vehicles.splice(n, 1);
  }
}

export function lifeStats(life) {
  const alive = (arr) => arr.filter((e) => !e.dying).length;
  return {
    peds: life.peds.length,
    pedsAlive: alive(life.peds),
    vehicles: life.vehicles.length,
    vehiclesAlive: alive(life.vehicles),
  };
}

// Exposed for tests.
export const _internals = { nodeX, nodeZ, edgeCells, edgeActive, lotEdges };