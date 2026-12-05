// ReturnToOrbitButton.jsx
import React, { useContext } from "react";
import { observer } from "mobx-react-lite";
import { router } from "@inertiajs/react";
import { RootStoreContext } from "@/stores/RootStore";

const ReturnToOrbitButton = observer(({ type }) => {
  const { universeStore } = useContext(RootStoreContext);

  if (type === "guest") {
    return (
      <button
        className="asidebar__button"
        onClick={() => router.visit("/dashboard")}
      >
        Enter without Identity
      </button>
    );
  }

  const handleReturn = () => {
    if (type === "system") universeStore.returnToSystem();
    else if (type === "galaxy") universeStore.returnToGalaxy();
  };

  const label =
    type === "galaxy"
      ? "🚀 Return to Galactic View"
      : "🪐 Return to System Orbit";

  return (
    <button className="asidebar__button" onClick={handleReturn}>
      {label}
    </button>
  );
});

export default ReturnToOrbitButton;