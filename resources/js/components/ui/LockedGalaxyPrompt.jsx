// resources/js/components/ui/LockedGalaxyPrompt.jsx
//
// Shown when a visitor tries to enter a locked galaxy / system / node.
//  requires === "auth"    -> guest: offer Register / Login
//  requires === "light:N" -> logged in but not enough Light: just explain
//
// Inline styles so it works without touching your SCSS; move them to
// app.scss if you prefer.

import { useEffect } from "react";
import { createPortal } from "react-dom";

const styles = {
  backdrop: {
    position: "fixed",
    inset: 0,
    zIndex: 2147483647,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(5, 2, 20, 0.7)",
  },
  card: {
    maxWidth: 420,
    width: "90%",
    padding: "2rem",
    textAlign: "center",
    color: "#fff",
    fontFamily: "Orbitron, sans-serif",
    background: "rgba(10, 8, 30, 0.85)",
    border: "1px solid rgba(102, 224, 255, 0.5)",
    borderRadius: 16,
    boxShadow: "0 0 40px rgba(102, 224, 255, 0.25)",
  },
  title: {
    fontSize: "1.4rem",
    color: "#66e0ff",
    textShadow: "0 0 14px rgba(102, 224, 255, 0.8)",
    marginBottom: "0.75rem",
  },
  text: { opacity: 0.8, fontSize: "0.95rem", marginBottom: "1.5rem", lineHeight: 1.5 },
  primary: {
    display: "inline-block",
    padding: "0.7rem 1.4rem",
    margin: "0.25rem",
    borderRadius: 999,
    fontWeight: 600,
    textDecoration: "none",
    color: "#000",
    background: "linear-gradient(135deg, #00ffff, #0088ff)",
  },
  secondary: {
    display: "inline-block",
    padding: "0.7rem 1.4rem",
    margin: "0.25rem",
    borderRadius: 999,
    fontWeight: 600,
    textDecoration: "none",
    color: "#00ffff",
    border: "2px solid #00ffff",
    background: "transparent",
  },
  close: {
    marginTop: "1rem",
    background: "none",
    border: "none",
    color: "#fff",
    opacity: 0.6,
    cursor: "pointer",
    fontFamily: "inherit",
  },
};

// onClose: plain dismiss (Escape). onBack: used by the button and backdrop click
// (the parent can use it to also reset the camera). Falls back to onClose.
export default function LockedGalaxyPrompt({ label, requires, onClose, onBack }) {
  const dismiss = onBack ?? onClose;
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const needsLight = requires?.startsWith("light:");
  const amount = needsLight ? requires.split(":")[1] : null;

  if (typeof document === "undefined") return null;

  // Rendered into <body> so no ancestor CSS (transform, filter, contain,
  // overflow, stacking context) can clip or cover it.
  return createPortal(
    <div style={styles.backdrop} onClick={dismiss}>
      <div style={styles.card} onClick={(e) => e.stopPropagation()}>
        <div style={styles.title}>🔒 {label}</div>

        {needsLight ? (
          <p style={styles.text}>
            This area opens at <strong>{amount} Light</strong>. Keep exploring and
            contributing to grow your Light.
          </p>
        ) : (
          <>
            <p style={styles.text}>
              This part of the universe holds your personal Light data. Forge your
              identity to enter.
            </p>
            <a href="/register" style={styles.primary}>Forge your Identity</a>
            <a href="/login" style={styles.secondary}>Restore your Light</a>
          </>
        )}

        <div>
          <button type="button" style={styles.close} onClick={dismiss}>
            Back to the universe
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}