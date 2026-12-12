// resources/js/components/city/CityHud.jsx
//
// 2D overlay for Verse Forge (DOM, not canvas). The wrapper is pointer-events:
// none so clicks fall through to the 3D scene; only the controls are clickable.
//
// There is no tier picker: every new building is tier 1. Click a building to
// upgrade it one tier at a time (Light unlocks tiers, budget limits the city;
// Light itself is never spent).

import React from "react";
import { observer } from "mobx-react-lite";
import { useRootStore } from "@/stores/RootStore";
import { getArchetypeList, PALETTES, PALETTE_IDS } from "@/city/generator";
import { MAX_LOTS } from "@/city/layout";

const ARCHETYPES = getArchetypeList();

const FONT = "Orbitron, sans-serif";

const label = {
  color: "rgba(255,255,255,0.5)", fontFamily: FONT, fontSize: "10px",
  letterSpacing: "0.18em", textTransform: "uppercase", margin: "12px 0 6px",
};

const chip = (active, disabled) => ({
  padding: "6px 10px",
  borderRadius: "8px",
  border: `1px solid ${active ? "#00f2ff" : "rgba(255,255,255,0.18)"}`,
  background: active ? "rgba(0,242,255,0.16)" : "rgba(0,0,0,0.35)",
  color: disabled ? "rgba(255,255,255,0.25)" : "#fff",
  fontFamily: FONT,
  fontSize: "11px",
  cursor: disabled ? "not-allowed" : "pointer",
});

const action = (danger) => ({
  padding: "8px 14px",
  borderRadius: "8px",
  border: `1px solid ${danger ? "rgba(255,0,136,0.6)" : "rgba(0,255,255,0.5)"}`,
  background: danger ? "rgba(255,0,136,0.15)" : "rgba(0,255,255,0.1)",
  color: danger ? "#ff0088" : "#fff",
  fontFamily: FONT,
  fontSize: "11px",
  textTransform: "uppercase",
  cursor: "pointer",
});

const upgradeButton = (ok) => ({
  ...action(false),
  background: ok ? "linear-gradient(90deg, #00ffff, #8f00ff)" : "rgba(255,255,255,0.05)",
  border: ok ? "none" : "1px solid rgba(255,255,255,0.18)",
  color: ok ? "#fff" : "rgba(255,255,255,0.45)",
  boxShadow: ok ? "0 0 10px #00ffff80" : "none",
  cursor: ok ? "pointer" : "not-allowed",
});

// What to tell the player about the next upgrade.
function upgradeLabel(u, free) {
  if (!u) return "";
  if (u.reason === "max") return "✓ Highest tier";
  if (u.ok) return `▲ Upgrade to T${u.to} · ${u.cost} pts`;
  if (u.reason === "locked") return `🔒 T${u.to} unlocks at ${u.need} Light`;
  return `T${u.to} needs ${u.cost} pts (${Math.max(0, free)} free)`;
}

const CityHud = observer(({ onPublishClick, publishError }) => {
  const { cityStore: store } = useRootStore();
  const { brush, count, used, budget, selectedLot, selectedUpgrade: up } = store;
  const empty = count === 0;

  return (
    <div className="forge-build__overlay" style={{ pointerEvents: "none" }}>
      {/* ---------- left column: budget + brush ---------- */}
      <div style={{ position: "absolute", top: "10vh", left: "40px", width: "240px", pointerEvents: "none" }}>
        <h2 style={{ color: "white", fontFamily: FONT, fontSize: "18px", margin: 0 }}>CITY BUDGET</h2>
        <div style={{ width: "200px", height: "4px", background: "rgba(255,255,255,0.1)", marginTop: "8px" }}>
          <div
            style={{
              width: `${Math.min(100, (used / Math.max(1, budget)) * 100)}%`,
              height: "100%", background: "#00f2ff", boxShadow: "0 0 10px #00f2ff",
              transition: "width 0.3s ease",
            }}
          />
        </div>
        <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "10px", marginTop: "5px" }}>
          {used} / {budget} POINTS · {count} / {MAX_LOTS} LOTS
        </p>
        {!store.loaded && (
          <p style={{ color: store.loadFailed ? "#ff0088" : "#66e0ff", fontSize: "10px", margin: "2px 0 0" }}>
            {store.loadFailed ? "COULD NOT LOAD YOUR CITY - RELOAD" : "LOADING YOUR CITY..."}
          </p>
        )}

        <div style={{ pointerEvents: "auto" }}>
          <p style={label}>Building</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            <button style={chip(brush.archetype === "auto")} onClick={() => store.setBrush({ archetype: "auto" })}>
              Auto
            </button>
            {ARCHETYPES.map((a) => (
              <button
                key={a.id}
                title={a.tagline}
                style={chip(brush.archetype === a.id)}
                onClick={() => store.setBrush({ archetype: a.id })}
              >
                {a.name}
              </button>
            ))}
          </div>

          <p style={label}>Palette</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px" }}>
            {PALETTE_IDS.map((id) => {
              const p = PALETTES[id];
              return (
                <button
                  key={id}
                  title={p.name}
                  style={{ ...chip(brush.palette === id), padding: "5px" }}
                  onClick={() => store.setBrush({ palette: id })}
                >
                  <i
                    style={{
                      display: "block", height: "8px", borderRadius: "4px",
                      background: `linear-gradient(90deg, ${p.primary}, ${p.secondary}, ${p.glass})`,
                    }}
                  />
                </button>
              );
            })}
          </div>

          <p style={{ ...label, textTransform: "none", letterSpacing: 0, lineHeight: 1.5 }}>
            Click or tap an empty lot to build a Tier 1 building. Click a building to upgrade it.
          </p>
        </div>
      </div>

      {/* ---------- publish ---------- */}
      <div style={{ position: "absolute", top: "10vh", right: "40px", pointerEvents: "auto", textAlign: "right" }}>
        <button
          onClick={onPublishClick}
          disabled={empty}
          style={{
            background: empty ? "rgba(255,255,255,0.05)" : "linear-gradient(90deg, #00ffff, #8f00ff)",
            color: empty ? "rgba(255,255,255,0.3)" : "#fff",
            border: "none", borderRadius: "8px", padding: "10px 20px",
            fontFamily: FONT, fontWeight: "bold", fontSize: "13px", textTransform: "uppercase",
            cursor: empty ? "default" : "pointer",
            boxShadow: empty ? "none" : "0 0 10px #00ffff80",
          }}
        >
          ✦ Publish to Gallery
        </button>
        {publishError && (
          <p style={{ color: "#ff0088", fontSize: "11px", marginTop: "6px" }}>{publishError}</p>
        )}
      </div>

      {/* ---------- notice ---------- */}
      {store.notice && (
        <div
          style={{
            position: "absolute", top: "6vh", left: "50%", transform: "translateX(-50%)",
            padding: "8px 16px", borderRadius: "8px", background: "rgba(10,8,30,0.85)",
            border: "1px solid rgba(255,0,136,0.6)", color: "#fff", fontFamily: FONT, fontSize: "12px",
          }}
        >
          {store.notice}
        </div>
      )}

      {/* ---------- selected building: upgrade + other choices ---------- */}
      {selectedLot && up && (
        <div
          style={{
            position: "absolute", bottom: "40px", left: "50%", transform: "translateX(-50%)",
            display: "flex", flexDirection: "column", gap: "8px", alignItems: "center", pointerEvents: "auto",
            padding: "10px 14px", borderRadius: "12px", background: "rgba(10,8,30,0.8)",
            border: "1px solid rgba(255,213,74,0.5)",
          }}
        >
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <span style={{ color: "#ffd54a", fontFamily: FONT, fontSize: "11px", marginRight: "6px", textTransform: "uppercase" }}>
              {selectedLot.d.archetype} · T{selectedLot.d.tier}
            </span>
            <button
              style={upgradeButton(up.ok)}
              disabled={!up.ok}
              onClick={() => store.upgrade()}
            >
              {upgradeLabel(up, store.free)}
            </button>
          </div>

          {up.reason === "locked" && (
            <span style={{ color: "rgba(255,255,255,0.55)", fontFamily: FONT, fontSize: "10px" }}>
              ✦ {Math.floor(store.light)} / {up.need} Light · Light is never spent, it unlocks tiers
            </span>
          )}

          <div style={{ display: "flex", gap: "8px" }}>
            <button style={action(false)} onClick={() => store.rotate()} title="R">⟳ Rotate</button>
            <button style={action(false)} onClick={() => store.reroll()} title="G">🎲 Reroll</button>
            <button style={action(true)} onClick={() => store.remove()} title="Delete">✕ Remove</button>
            <button style={action(false)} onClick={() => store.select(null)} title="Esc">Done</button>
          </div>
        </div>
      )}

      {/* ---------- undo / life / testing ---------- */}
      <div style={{ position: "absolute", bottom: "40px", left: "40px", display: "flex", gap: "8px", pointerEvents: "auto" }}>
        <button
          style={{ ...action(false), opacity: store.canUndo ? 1 : 0.35 }}
          disabled={!store.canUndo}
          onClick={() => store.undo()}
          title="Ctrl+Z"
        >
          ↶ Undo
        </button>
        <button
          style={action(false)}
          onClick={() => store.setLife(!store.lifeEnabled)}
          title="Animated people and traffic"
        >
          Life: {store.lifeEnabled ? "on" : "off"}
        </button>
        {/* TESTING TOOL: remove once the city flow is stable. */}
        <button
          style={{ ...action(true), opacity: empty ? 0.35 : 1 }}
          disabled={empty}
          onClick={() => {
            if (window.confirm("Remove ALL buildings? You can undo this.")) store.clearAll();
          }}
        >
          🗑 Clear all (testing)
        </button>
      </div>
    </div>
  );
});

export default CityHud;