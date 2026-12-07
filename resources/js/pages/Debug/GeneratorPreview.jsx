// resources/js/pages/Debug/GeneratorPreview.jsx
//
// Admin-only test page for the building generator (route: /debug/generator).
// Same controls as the base44 prototype: archetype, seed, tier, palette,
// five component slots (Auto / A-D), plus view toggles and live stats.

import React, { useMemo, useState } from "react";
import { Head } from "@inertiajs/react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import BuildingMesh from "@/city/BuildingMesh";
import {
  generateBuilding,
  getArchetypeList,
  PALETTES,
  PALETTE_IDS,
  SLOTS,
  VARIANTS,
  DEFAULT_SELECTIONS,
} from "@/city/generator";

const ARCHETYPES = getArchetypeList();

const SLOT_HINTS = {
  BASE: "entrance, podium, foundation",
  WING: "side annexes and outriggers",
  TOWER: "secondary structure",
  CROWN: "roof treatment",
  ACCENT: "antennas, holo, pipes",
};

const randomSeed = () => `lv-${Math.random().toString(36).slice(2, 8)}`;

function Spinner({ enabled, children }) {
  const ref = React.useRef();
  useFrame((_, dt) => {
    if (enabled && ref.current) ref.current.rotation.y += dt * 0.4;
  });
  return <group ref={ref}>{children}</group>;
}

export default function GeneratorPreview() {
  const [archetype, setArchetype] = useState("habitat");
  const [seed, setSeed] = useState("lightverse-01");
  const [tier, setTier] = useState(3);
  const [palette, setPalette] = useState("cyan-void");
  const [selections, setSelections] = useState({ ...DEFAULT_SELECTIONS });
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [showFootprint, setShowFootprint] = useState(true);

  const descriptor = useMemo(
    () => ({ archetype, seed, tier, palette, selections }),
    [archetype, seed, tier, palette, selections]
  );
  const gen = useMemo(() => generateBuilding(descriptor), [descriptor]);

  const setSlot = (slot, value) => setSelections((s) => ({ ...s, [slot]: value }));
  const copyJson = () => navigator.clipboard?.writeText(JSON.stringify(gen.descriptor));

  const camTarget = [0, gen.height * 0.45, 0];
  const camDist = Math.max(18, gen.height * 1.5);

  return (
    <div className="gp">
      <Head title="Generator preview" />
      <style>{CSS}</style>

      <div className="gp__view">
        <Canvas camera={{ position: [camDist, gen.height * 0.7, camDist], fov: 45 }}>
          <color attach="background" args={["#05070c"]} />
          <ambientLight intensity={0.7} />
          <hemisphereLight args={["#8fb4ff", "#10131f", 0.8]} />
          <directionalLight position={[15, 25, 10]} intensity={2.2} />
          <pointLight position={[-12, 8, -10]} intensity={60} color="#6c7bff" />

          <gridHelper args={[60, 60, "#15546b", "#0c2433"]} />
          {showFootprint && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
              <planeGeometry args={[gen.footprint.w, gen.footprint.d]} />
              <meshBasicMaterial color="#22e4ff" transparent opacity={0.12} />
            </mesh>
          )}

          <Spinner enabled={autoRotate}>
            <BuildingMesh descriptor={descriptor} wireframe={wireframe} />
          </Spinner>

          <OrbitControls target={camTarget} enablePan={false} maxPolarAngle={Math.PI / 2.02} />
        </Canvas>

        <div className="gp__stats">
          {gen.descriptor.archetype} · T{gen.descriptor.tier} · {gen.height.toFixed(1)}u ·
          footprint {gen.footprint.w.toFixed(1)}×{gen.footprint.d.toFixed(1)} ·
          {" "}{gen.itemCount} parts · {gen.triangles.toLocaleString()} tris
        </div>
      </div>

      <aside className="gp__panel">
        <h2>Generator</h2>

        <label className="gp__label">Archetype</label>
        <div className="gp__row">
          {ARCHETYPES.map((a) => (
            <button
              key={a.id}
              className={`gp__btn ${archetype === a.id ? "is-on" : ""}`}
              onClick={() => setArchetype(a.id)}
              title={a.tagline}
            >
              {a.name}
            </button>
          ))}
        </div>

        <label className="gp__label">Seed</label>
        <div className="gp__row">
          <input className="gp__input" value={seed} onChange={(e) => setSeed(e.target.value)} />
          <button className="gp__btn gp__btn--sq" onClick={() => setSeed(randomSeed())} title="Random seed">🎲</button>
          <button className="gp__btn gp__btn--sq" onClick={copyJson} title="Copy descriptor JSON">⧉</button>
        </div>

        <label className="gp__label">Tier <span>T{tier}</span></label>
        <input
          type="range" min="1" max="5" step="1" value={tier}
          onChange={(e) => setTier(Number(e.target.value))}
          className="gp__range"
        />

        <label className="gp__label">Palette</label>
        <div className="gp__palettes">
          {PALETTE_IDS.map((id) => {
            const p = PALETTES[id];
            return (
              <button
                key={id}
                className={`gp__pal ${palette === id ? "is-on" : ""}`}
                onClick={() => setPalette(id)}
              >
                <i style={{ background: `linear-gradient(90deg, ${p.primary}, ${p.secondary}, ${p.glass})` }} />
                {p.name}
              </button>
            );
          })}
        </div>

        <label className="gp__label">Component slots <span>4 variants each</span></label>
        {SLOTS.map((slot) => (
          <div key={slot} className="gp__slot">
            <div>
              <b>{slot[0] + slot.slice(1).toLowerCase()}</b>
              <small>{SLOT_HINTS[slot]}</small>
            </div>
            <div className="gp__seg">
              {["auto", ...VARIANTS].map((v) => (
                <button
                  key={v}
                  className={selections[slot] === v ? "is-on" : ""}
                  onClick={() => setSlot(slot, v)}
                >
                  {v === "auto" ? "Auto" : v}
                </button>
              ))}
            </div>
          </div>
        ))}
        <small className="gp__resolved">
          resolved: {SLOTS.map((s) => `${s[0]}${gen.selections[s]}`).join(" ")}
        </small>

        <label className="gp__label">View</label>
        {[
          ["Wireframe", wireframe, setWireframe],
          ["Auto-rotate", autoRotate, setAutoRotate],
          ["Footprint overlay", showFootprint, setShowFootprint],
        ].map(([name, val, set]) => (
          <label key={name} className="gp__toggle">
            <span>{name}</span>
            <input type="checkbox" checked={val} onChange={(e) => set(e.target.checked)} />
          </label>
        ))}
      </aside>
    </div>
  );
}

const CSS = `
.gp{display:flex;height:100vh;background:#05070c;color:#dfe9ff;font:13px/1.4 system-ui,sans-serif}
.gp__view{position:relative;flex:1;min-width:0}
.gp__stats{position:absolute;left:12px;bottom:12px;padding:6px 10px;border-radius:8px;background:rgba(10,8,30,.7);border:1px solid rgba(102,224,255,.3);font-size:12px}
.gp__panel{width:340px;overflow-y:auto;padding:16px;background:#0e0b24;border-left:1px solid rgba(102,224,255,.2)}
.gp__panel h2{margin:0 0 8px;font-size:14px;letter-spacing:.2em;text-transform:uppercase;color:#66e0ff}
.gp__label{display:flex;justify-content:space-between;margin:14px 0 6px;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:#8fa0c8}
.gp__label span{color:#dfe9ff;letter-spacing:0}
.gp__row{display:flex;gap:6px}
.gp__btn{flex:1;padding:8px 6px;border-radius:8px;border:1px solid #2a2a55;background:#17143a;color:#dfe9ff;cursor:pointer;font-size:12px}
.gp__btn--sq{flex:0 0 36px}
.gp__btn.is-on,.gp__seg .is-on{border-color:#66e0ff;background:#1d2d5a;color:#fff}
.gp__input{flex:1;min-width:0;padding:8px;border-radius:8px;border:1px solid #2a2a55;background:#17143a;color:#fff}
.gp__range{width:100%}
.gp__palettes{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}
.gp__pal{padding:6px;border-radius:8px;border:1px solid #2a2a55;background:#17143a;color:#dfe9ff;cursor:pointer;font-size:10px;text-align:left}
.gp__pal i{display:block;height:8px;border-radius:4px;margin-bottom:5px}
.gp__pal.is-on{border-color:#66e0ff}
.gp__slot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.gp__slot b{display:block}
.gp__slot small,.gp__resolved{color:#8fa0c8;font-size:10px}
.gp__seg{display:flex;gap:3px}
.gp__seg button{padding:5px 7px;border-radius:6px;border:1px solid #2a2a55;background:#17143a;color:#dfe9ff;cursor:pointer;font-size:11px}
.gp__toggle{display:flex;justify-content:space-between;align-items:center;padding:5px 0}
`;
