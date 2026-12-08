// resources/js/stores/CityStore.js
//
// Client state for the procedural city in Verse Forge (replaces VoxelStore).
// All rules live in @/city/layout (pure); this file only holds state and
// wires actions to it.
//
// Register in RootStore next to the old voxelStore:
//   import CityStore from "./CityStore";
//   this.cityStore = new CityStore(this);

import { makeAutoObservable, observable } from "mobx";
import axios from "axios";
import {
  cellKey,
  inGrid,
  descriptorForCell,
  maxBuildings,
  maxTier,
  sanitizeLayout,
} from "@/city/layout";

// Flip to true once the server endpoints exist (see the persistence section).
const SERVER_ENABLED = false;

// Whatever planet_id the old VoxelStore sent, so Gallery publishing keeps
// finding the right space.
const PLANET_ID = "verse-forge";

const HISTORY_LIMIT = 40;

export default class CityStore {
  // key "cx,cz" -> { cx, cz, rot, variant, d }. Lot records are replaced, never
  // mutated, so the map is shallow-observable.
  lots = observable.map({}, { deep: false });

  citySeed = null;
  brush = { archetype: "auto", tier: 1, palette: "cyan-void" };
  selectedKey = null;
  light = 0;
  notice = "";
  historyDepth = 0;
  loaded = false;
  saving = false;

  constructor(rootStore) {
    this.rootStore = rootStore;
    this._history = [];
    this._noticeTimer = null;
    this._saveTimer = null;
    makeAutoObservable(this, {
      rootStore: false,
      _history: false,
      _noticeTimer: false,
      _saveTimer: false,
    });
    this.ensureSeed();
  }

  /* ---------------- derived ---------------- */

  get count() {
    return this.lots.size;
  }

  get capacity() {
    return maxBuildings(this.light);
  }

  get topTier() {
    return maxTier(this.light);
  }

  get atCapacity() {
    return this.count >= this.capacity;
  }

  get lotList() {
    return Array.from(this.lots.values());
  }

  get selectedLot() {
    return this.selectedKey ? this.lots.get(this.selectedKey) ?? null : null;
  }

  get canUndo() {
    return this.historyDepth > 0;
  }

  /** Tier actually used for new buildings (brush clamped to what is unlocked). */
  get effectiveBrush() {
    return { ...this.brush, tier: Math.min(this.brush.tier, this.topTier) };
  }

  /* ---------------- setup ---------------- */

  ensureSeed() {
    if (this.citySeed === null) {
      // One-off: stored with the layout afterwards, so it never changes again.
      this.citySeed = (Math.random() * 0x100000000) >>> 0;
    }
  }

  setLight(total) {
    this.light = Number.isFinite(total) ? Math.max(0, total) : 0;
  }

  setBrush(partial) {
    this.brush = { ...this.brush, ...partial };
  }

  select(key) {
    this.selectedKey = key && this.lots.has(key) ? key : null;
  }

  flash(text, ms = 2600) {
    this.notice = text;
    clearTimeout(this._noticeTimer);
    this._noticeTimer = setTimeout(() => { this.notice = ""; }, ms);
  }

  /* ---------------- history ---------------- */

  _snapshot() {
    this._history.push(JSON.stringify(this.lotList));
    if (this._history.length > HISTORY_LIMIT) this._history.shift();
    this.historyDepth = this._history.length;
  }

  undo() {
    const prev = this._history.pop();
    this.historyDepth = this._history.length;
    if (prev === undefined) return;
    this.lots.clear();
    for (const lot of JSON.parse(prev)) this.lots.set(cellKey(lot.cx, lot.cz), lot);
    if (this.selectedKey && !this.lots.has(this.selectedKey)) this.selectedKey = null;
    this._scheduleSave();
  }

  /* ---------------- actions ---------------- */

  /** Click on a cell: select the building there, or place a new one. */
  clickCell(cx, cz) {
    const key = cellKey(cx, cz);
    if (this.lots.has(key)) {
      this.select(this.selectedKey === key ? null : key);
    } else {
      this.place(cx, cz);
    }
  }

  place(cx, cz) {
    if (!inGrid(cx, cz)) return false;
    const key = cellKey(cx, cz);
    if (this.lots.has(key)) return false;
    if (this.atCapacity) {
      this.flash(`Building limit reached (${this.capacity}). Earn more Light to build more.`);
      return false;
    }
    this._snapshot();
    this.lots.set(key, {
      cx, cz, rot: 0, variant: 0,
      d: descriptorForCell(this.citySeed, cx, cz, this.effectiveBrush, 0),
    });
    this.selectedKey = null;
    this._scheduleSave();
    return true;
  }

  /** Same archetype, palette and tier; new seed. */
  reroll(key = this.selectedKey) {
    const lot = key && this.lots.get(key);
    if (!lot) return;
    this._snapshot();
    const variant = lot.variant + 1;
    this.lots.set(key, {
      ...lot,
      variant,
      d: descriptorForCell(
        this.citySeed, lot.cx, lot.cz,
        { archetype: lot.d.archetype, tier: lot.d.tier, palette: lot.d.palette },
        variant
      ),
    });
    this._scheduleSave();
  }

  rotate(key = this.selectedKey) {
    const lot = key && this.lots.get(key);
    if (!lot) return;
    this._snapshot();
    this.lots.set(key, { ...lot, rot: (lot.rot + 1) % 4 });
    this._scheduleSave();
  }

  remove(key = this.selectedKey) {
    if (!key || !this.lots.has(key)) return;
    this._snapshot();
    this.lots.delete(key);
    if (this.selectedKey === key) this.selectedKey = null;
    this._scheduleSave();
  }

  clearAll() {
    if (this.lots.size === 0) return;
    this._snapshot();
    this.lots.clear();
    this.selectedKey = null;
    this._scheduleSave();
  }

  /* ---------------- (de)serialisation ---------------- */

  serialize() {
    return { v: 1, citySeed: this.citySeed, lots: this.lotList };
  }

  hydrate(raw) {
    const clean = sanitizeLayout(raw);
    if (clean.citySeed !== null) this.citySeed = clean.citySeed;
    this.lots.clear();
    for (const lot of clean.lots) this.lots.set(cellKey(lot.cx, lot.cz), lot);
    this._history = [];
    this.historyDepth = 0;
    this.selectedKey = null;
  }

  /* ---------------- persistence (off until the server side exists) ---- */
  //
  // Planned contract:
  //   GET  /api/city?planet_id=...  -> { layout }
  //   PUT  /api/city                <- { planet_id, layout }
  // Publishing keeps using POST /api/buildings/publish { planet_id, title };
  // the server snapshots the layout it has saved (clients never send the
  // snapshot themselves).

  async load() {
    if (!SERVER_ENABLED) { this.loaded = true; return; }
    try {
      const { data } = await axios.get("/api/city", { params: { planet_id: PLANET_ID } });
      if (data?.layout) this.hydrate(data.layout);
    } catch (err) {
      console.error("City: load failed", err);
    } finally {
      this.loaded = true;
    }
  }

  _scheduleSave() {
    if (!SERVER_ENABLED) return;
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this.save(), 800);
  }

  async save() {
    if (!SERVER_ENABLED) return false;
    this.saving = true;
    try {
      await axios.put("/api/city", { planet_id: PLANET_ID, layout: this.serialize() });
      return true;
    } catch (err) {
      console.error("City: save failed", err);
      this.flash("Could not save your city. Check your connection.");
      return false;
    } finally {
      this.saving = false;
    }
  }

  async publish(title) {
    if (!SERVER_ENABLED) {
      this.flash("Publishing is not connected to the server yet.");
      return false;
    }
    if (!(await this.save())) return false;
    try {
      await axios.post("/api/buildings/publish", { planet_id: PLANET_ID, title });
      return true;
    } catch (err) {
      console.error("City: publish failed", err);
      return false;
    }
  }
}