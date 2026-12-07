// resources/js/city/generator/palettes.js
//
// Six palettes (same names as the base44 prototype). Plain data, no three.js.
//   hull / panel / metal : structure
//   glass                : window tint
//   primary / secondary  : the two emissive (glow) colours

export const PALETTES = {
  "cyan-void": {
    id: "cyan-void", name: "Cyan Void",
    hull: "#16233a", panel: "#0d1526", metal: "#8fa9c7", glass: "#4fd8ff",
    primary: "#22e4ff", secondary: "#8a5cff",
  },
  "magenta-nebula": {
    id: "magenta-nebula", name: "Magenta Nebula",
    hull: "#2a1634", panel: "#170c20", metal: "#b69bc9", glass: "#ff6bd6",
    primary: "#ff3fc2", secondary: "#6c7bff",
  },
  "solar-amber": {
    id: "solar-amber", name: "Solar Amber",
    hull: "#33220f", panel: "#1d1308", metal: "#cfb58a", glass: "#ffb347",
    primary: "#ff9d1c", secondary: "#ff4d2e",
  },
  "ice-white": {
    id: "ice-white", name: "Ice White",
    hull: "#cfd9e6", panel: "#8fa0b5", metal: "#f2f6fb", glass: "#bfe6ff",
    primary: "#7fd3ff", secondary: "#b9a8ff",
  },
  "toxic-green": {
    id: "toxic-green", name: "Toxic Green",
    hull: "#13281c", panel: "#0a1710", metal: "#9ab8a2", glass: "#7dff9a",
    primary: "#39ff7a", secondary: "#c8ff3d",
  },
  "violet-dusk": {
    id: "violet-dusk", name: "Violet Dusk",
    hull: "#231a3d", panel: "#140f26", metal: "#b4a8d6", glass: "#a78bff",
    primary: "#9d6bff", secondary: "#ff6fa8",
  },
};

export const PALETTE_IDS = Object.keys(PALETTES);

export function getPalette(id) {
  return PALETTES[id] || PALETTES[PALETTE_IDS[0]];
}
