// resources/js/components/audio/MusicToggle.jsx
//
// Small mute / unmute button for the ambient music. It also boots the music
// engine (listens for the first interaction, which browsers require before
// audio may start).
//
// Mounted once in MainLayout, so it stays alive across page visits.

import { useEffect, useSyncExternalStore } from "react";
import ambientMusic from "@/audio/ambientMusic";

// Inline styles so it works without touching SCSS. To restyle or move it,
// target .music-toggle in your stylesheet (and drop these).
const style = {
  position: "fixed",
  right: "1rem",
  bottom: "1rem",
  zIndex: 1500,
  width: 44,
  height: 44,
  borderRadius: "50%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "1.2rem",
  cursor: "pointer",
  color: "#fff",
  background: "rgba(10, 8, 30, 0.7)",
  border: "1px solid rgba(102, 224, 255, 0.5)",
  boxShadow: "0 0 14px rgba(102, 224, 255, 0.25)",
};

export default function MusicToggle() {
  const { muted, playing } = useSyncExternalStore(
    ambientMusic.subscribe,
    ambientMusic.getSnapshot,
    ambientMusic.getSnapshot
  );

  useEffect(() => {
    ambientMusic.init();
  }, []);

  const label = muted ? "Turn music on" : playing ? "Mute music" : "Start music";

  return (
    <button
      type="button"
      className="music-toggle"
      data-music-toggle
      aria-label={label}
      title={label}
      onClick={ambientMusic.toggle}
      style={style}
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}