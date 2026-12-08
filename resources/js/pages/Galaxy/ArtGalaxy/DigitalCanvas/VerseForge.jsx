// resources/js/Pages/Galaxy/ArtGalaxy/DigitalCanvas/VerseForge.jsx
//
// Verse Forge: click / tap the terrain to generate a sci-fi city, building by
// building. The 3D scene is UniverseBackdrop (+ Terrain); CityBuilder renders
// inside its <Canvas>, CityHud is a plain DOM overlay.

import React, { useEffect, useState } from "react";
import { Head, usePage } from "@inertiajs/react";
import { observer } from "mobx-react-lite";
import MainLayout from "@/MainLayout";
import UniverseBackdrop from "@/components/visuals/UniverseBackdrop";
import CityBuilder from "@/components/city/CityBuilder";
import CityHud from "@/components/city/CityHud";
import { useRootStore } from "@/stores/RootStore";

// ─────────────────────────────────────────────────────────────
// PUBLISH MODAL - unchanged (reuses the existing .overlay classes)
// ─────────────────────────────────────────────────────────────

const PublishModal = ({ onClose, onPublish, busy }) => {
  const [title, setTitle] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    onPublish(title.trim());
  };

  return (
    <div className="overlay overlay--centered overlay--blurred" data-interactive="false">
      <div className="overlay__content">
        <h2 className="overlay__title">PUBLISH</h2>
        <p className="overlay__text">
          Give your city a name. Once published, it appears in the public
          Gallery exactly as it is right now - a permanent snapshot.
        </p>

        <form onSubmit={handleSubmit}>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={100}
            placeholder="Name your city..."
            style={{
              width: "100%",
              padding: "10px 14px",
              borderRadius: "8px",
              border: "1px solid rgba(0,255,255,0.4)",
              background: "rgba(0,0,0,0.3)",
              color: "#fff",
              fontFamily: "Orbitron, sans-serif",
              fontSize: "14px",
              textAlign: "center",
              marginBottom: "1.5rem",
            }}
          />

          <div className="overlay__buttons-bar" style={{ position: "static", transform: "none" }}>
            <button
              type="button"
              className="overlay__button overlay__button--skip"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </button>
            <button type="submit" className="overlay__button" disabled={!title.trim() || busy}>
              {busy ? "..." : "Publish"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────

// ASSUMPTION: Inertia shares Light as props.light.user = { core, stable, active, total }
// (what LightBadge reads). Adjust here if the shape differs.
function useTotalLight() {
  const l = usePage().props?.light?.user;
  if (!l) return 0;
  return Number.isFinite(l.total) ? l.total : (l.core || 0) + (l.stable || 0) + (l.active || 0);
}

const VerseForge = observer(() => {
  const { cityStore } = useRootStore();
  const totalLight = useTotalLight();

  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState(null);

  useEffect(() => {
    cityStore.setLight(totalLight);
  }, [cityStore, totalLight]);

  useEffect(() => {
    cityStore.load();
  }, [cityStore]);

  const handlePublish = async (title) => {
    setPublishing(true);
    setPublishError(null);

    const ok = await cityStore.publish(title);

    setPublishing(false);

    if (ok) {
      setShowPublishModal(false);
      // Hook a "Published!" toast / NotificationController here if you want one.
    } else {
      setShowPublishModal(false);
      setPublishError("Could not publish right now. Please try again.");
    }
  };

  return (
    <div onContextMenu={(e) => e.preventDefault()} style={{ width: "100vw", height: "100vh" }}>
      <Head>
        <title>Verse Forge</title>
      </Head>

      <UniverseBackdrop>
        {/* Inside the backdrop because the backdrop owns the <Canvas> */}
        <CityBuilder />
      </UniverseBackdrop>

      <CityHud onPublishClick={() => setShowPublishModal(true)} publishError={publishError} />

      {showPublishModal && (
        <PublishModal
          busy={publishing}
          onClose={() => setShowPublishModal(false)}
          onPublish={handlePublish}
        />
      )}
    </div>
  );
});

VerseForge.layout = (page) => <MainLayout children={page} />;
export default VerseForge;