// resources/js/components/visuals/core/UniverseScene.jsx

import {
  useEffect,
  useRef,
  useState,
  useContext,
  Suspense,
} from "react";

import { observer } from "mobx-react-lite";
import { Canvas } from "@react-three/fiber";
import { Stars, OrbitControls } from "@react-three/drei";
import { usePage } from "@inertiajs/react";
import gsap from "gsap";

import { RootStoreContext } from "@/stores/RootStore";
import { universeConfig } from "@/config/universe";
import { Inertia } from "@inertiajs/inertia";

// Components
import NebulaBackdrop from "@/components/visuals/core/NebulaBackdrop";
import SparkleFieldGroup from "@/components/visuals/effects/SparkleFieldGroup";
import AsteroidField from "@/components/visuals/effects/AsteroidField";
import TutorialZoomTracker from "@/components/trackers/TutorialZoomTracker";
import RisingStarGrid from "@/components/layout/RisingStarGrid";
import FloatingNodeGrid from "@/components/visuals/nodes/FloatingNodeGrid";
import SpiralGalaxy from "@/components/visuals/galaxies/SpiralGalaxy";
import LightCore from "@/components/visuals/core/LightCore";
import GalaxyLabelsOverlay from "@/components/ui/GalaxyLabelsOverlay";
import HologramGroup from "@/components/visuals/effects/HologramGroup";


/*
|--------------------------------------------------------------------------
| RESPONSIVE UNIVERSE CAMERA
|--------------------------------------------------------------------------
|
| The vertical field of view is fixed, so on a small screen the same framing
| makes every galaxy physically smaller. The universe camera distance is
| therefore multiplied by a scale that shrinks with the viewport's SHORTER
| side (works for portrait, landscape, tablets, desktop alike).
|
|   scale = clamp( (shortSide / REF_SHORT_SIDE) ^ EXPONENT, MIN_SCALE, 1 )
|
|   >= 800px short side (desktop, big tablets)  -> 1.00  (unchanged)
|      ~390px (phones)                           -> ~0.70 (galaxies ~1.4x larger)
|
| Tuning knobs: lower MIN_SCALE / REF_SHORT_SIDE or raise EXPONENT toward 1
| for bigger galaxies on small screens; do the opposite for smaller.
|
| Before this change the camera was effectively pinned at distance 200
| (OrbitControls maxDistance clamped the (0,150,500) start position), so
| 200 / 100 / 200 below are the existing base distance / min / max.
*/

const CAMERA_SCALE = {
  REF_SHORT_SIDE: 800,
  EXPONENT: 0.5,
  MIN_SCALE: 0.55,
  STEP: 0.05, // quantised so mobile address-bar resizes don't nudge the camera
};

const UNIVERSE_CAMERA_DIRECTION = [0, 150, 500]; // direction only; length comes from the distance below
const UNIVERSE_BASE_DISTANCE = 200;
const UNIVERSE_MIN_DISTANCE = 100;
const UNIVERSE_MAX_DISTANCE = 200;

function computeCameraScale(width, height) {
  const shortSide = Math.max(1, Math.min(width, height));
  const raw = Math.pow(shortSide / CAMERA_SCALE.REF_SHORT_SIDE, CAMERA_SCALE.EXPONENT);
  const clamped = Math.min(1, Math.max(CAMERA_SCALE.MIN_SCALE, raw));
  return Math.round(clamped / CAMERA_SCALE.STEP) * CAMERA_SCALE.STEP;
}

function universeCameraPosition(scale) {
  const [x, y, z] = UNIVERSE_CAMERA_DIRECTION;
  const length = Math.hypot(x, y, z);
  const distance = UNIVERSE_BASE_DISTANCE * scale;
  return [(x / length) * distance, (y / length) * distance, (z / length) * distance];
}

function useCameraScale() {
  const [scale, setScale] = useState(() =>
    typeof window === "undefined"
      ? 1
      : computeCameraScale(window.innerWidth, window.innerHeight)
  );

  useEffect(() => {
    let frame = 0;

    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // innerWidth/innerHeight (layout viewport) - NOT visualViewport, so
        // pinch-zooming the page never moves the camera.
        setScale(computeCameraScale(window.innerWidth, window.innerHeight));
      });
    };

    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    update();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return scale;
}


// onLocked({ label, requires }) is called when the visitor tries to enter a
// locked galaxy/system/node. The parent (Dashboard) decides how to show it.
// resetToken: when this number changes, the camera flies back to the default
// universe overview (same as pressing Escape) and any centered galaxy is cleared.
const UniverseScene = observer(({ onSceneSelect, onLocked, resetToken = 0, locked = false }) => {

  /*
  |--------------------------------------------------------------------------
  | INERTIA PAGE STATE
  |--------------------------------------------------------------------------
  |
  | URL više NIJE izveden iz UniverseStorea.
  | Inertia je source of truth.
  |
  */

  const { props } = usePage();

  const {
    galaxy: pageGalaxy,
    system: pageSystem,
    node: pageNode,
    light,
    universeAccess,
  } = props;


  /*
  |--------------------------------------------------------------------------
  | STORES
  |--------------------------------------------------------------------------
  |
  | UniverseStore više nije potreban.
  | Ostavljamo samo storeove koji nisu odgovorni za navigaciju.
  |
  */

  const {
    marketStore,
    visualLoadStore,
  } = useContext(RootStoreContext);


  /*
  |--------------------------------------------------------------------------
  | ROUTE → VIEW
  |--------------------------------------------------------------------------
  */

  const getId = (value) => {
    if (!value) return null;

    if (typeof value === "string") {
      return value;
    }

    if (typeof value === "object") {
      return (
        value.id ??
        value.slug ??
        value.symbol ??
        value.name ??
        null
      );
    }

    return null;
  };


  const galaxyIdFromPage = getId(pageGalaxy);
  const systemIdFromPage = getId(pageSystem);
  const nodeIdFromPage = getId(pageNode);


  /*
  |--------------------------------------------------------------------------
  | FIND DATA FROM UNIVERSE CONFIG
  |--------------------------------------------------------------------------
  */

  let activeGalaxy = null;
  let activeSystem = null;
  let activeNode = null;


  // First try galaxy directly from Inertia props
  if (galaxyIdFromPage) {
    activeGalaxy = universeConfig.galaxies.find(
      (g) => g.id === galaxyIdFromPage
    );
  }


  // Find system
  if (systemIdFromPage) {

    for (const galaxy of universeConfig.galaxies) {

      const system = galaxy.starSystems?.find(
        (s) => s.id === systemIdFromPage
      );

      if (system) {
        activeSystem = system;

        // If backend did not provide galaxy,
        // derive it from the system.
        if (!activeGalaxy) {
          activeGalaxy = galaxy;
        }

        break;
      }
    }
  }


  // Find node
  if (nodeIdFromPage) {

    for (const galaxy of universeConfig.galaxies) {

      for (const system of galaxy.starSystems ?? []) {

        const node = system.nodes?.find(
          (n) => n.id === nodeIdFromPage
        );

        if (node) {

          activeNode = node;

          // Derive system if necessary
          if (!activeSystem) {
            activeSystem = system;
          }

          // Derive galaxy if necessary
          if (!activeGalaxy) {
            activeGalaxy = galaxy;
          }

          break;
        }
      }

      if (activeNode) break;
    }
  }


  /*
  |--------------------------------------------------------------------------
  | CURRENT VIEW
  |--------------------------------------------------------------------------
  |
  | Priority:
  |
  | node
  | ↓
  | system
  | ↓
  | galaxy
  | ↓
  | universe
  |
  */

  const view =
    activeNode
      ? "node"
      : activeSystem
        ? "system"
        : activeGalaxy
          ? "galaxy"
          : "universe";


  /*
  |--------------------------------------------------------------------------
  | DEBUG
  |--------------------------------------------------------------------------
  */

 


  /*
  |--------------------------------------------------------------------------
  | REFS / LOCAL UI STATE
  |--------------------------------------------------------------------------
  */

  const orbitRef = useRef(null);

  // Responsive universe camera (see RESPONSIVE UNIVERSE CAMERA above).
  // scaleRef lets long-lived handlers (Escape key, gsap callbacks) always
  // read the CURRENT scale instead of the one from the render they closed over.
  const cameraScale = useCameraScale();
  const scaleRef = useRef(cameraScale);
  scaleRef.current = cameraScale;
  const prevScaleRef = useRef(cameraScale);

  // Canvas only reads its `camera` prop on creation - freeze it so later
  // scale changes can never snap the camera back to the default.
  const [initialCamera] = useState(() => ({
    position: universeCameraPosition(cameraScale),
    fov: 80,
  }));

  const [sceneReady, setSceneReady] = useState(false);

  // UI only:
  // first click = center
  // second click = enter
  const [centeredGalaxyId, setCenteredGalaxyId] = useState(null);

  // UI only
  const [hoveredGalaxy, setHoveredGalaxy] = useState(null);

  /*
  |--------------------------------------------------------------------------
  | ACCESS LOCKS (from UniverseAccess on the backend, keyed by URL segment)
  |--------------------------------------------------------------------------
  | Presentation only. The server still enforces access (redirects to login).
  */

  const lockOf = (galaxyId, systemId, nodeSegment) => {
    const g = universeAccess?.[galaxyId];
    const s = systemId ? g?.systems?.[systemId] : null;
    const n = nodeSegment ? s?.nodes?.[nodeSegment] : null;
    const found = n ?? s ?? g;
    return found?.locked ? found : null;
  };

  const labelFor = (galaxyId, systemId, nodeSegment) => {
    const gal = universeConfig.galaxies.find((x) => x.id === galaxyId);
    const sys = gal?.starSystems?.find((x) => x.id === systemId);
    const node = sys?.nodes?.find((x) => x.route.split("/").pop() === nodeSegment);
    return (node ?? sys ?? gal)?.label ?? "this area";
  };

  // returns true when blocked (and opens the prompt)
  const openGateIfLocked = (galaxyId, systemId, nodeSegment) => {
    const lock = lockOf(galaxyId, systemId, nodeSegment);
    if (!lock) return false;
    onLocked?.({
      label: labelFor(galaxyId, systemId, nodeSegment),
      requires: lock.requires,
    });
    return true;
  };

  const lockHint = (requires) =>
    requires?.startsWith("light:")
      ? `Requires ${requires.split(":")[1]} Light`
      : "Sign in to enter";

  // Labels for the 2D overlay: locked galaxies get a lock + hint
  const labelGalaxies = universeConfig.galaxies.map((g) =>
    universeAccess?.[g.id]?.locked
      ? {
          ...g,
          label: `🔒 ${g.label}`,
          description: lockHint(universeAccess[g.id].requires),
        }
      : g
  );


  /*
  |--------------------------------------------------------------------------
  | SYSTEM LIGHT
  |--------------------------------------------------------------------------
  */

  const systemLight = light?.system?.total || 0;


  /*
  |--------------------------------------------------------------------------
  | SCENE READY
  |--------------------------------------------------------------------------
  */

  useEffect(() => {

    marketStore.setSceneReady(true);

    setSceneReady(true);

    visualLoadStore.markUniverseReady();

  }, [
    marketStore,
    visualLoadStore,
  ]);


  /*
  |--------------------------------------------------------------------------
  | RESET LOCAL GALAXY CENTER WHEN LEAVING UNIVERSE
  |--------------------------------------------------------------------------
  */

  useEffect(() => {

    if (view !== "universe") {
      setCenteredGalaxyId(null);
      setHoveredGalaxy(null);
    }

  }, [view]);


  /*
  |--------------------------------------------------------------------------
  | CAMERA POSITIONING
  |--------------------------------------------------------------------------
  */

  const positionCameraForView = () => {

    const controls = orbitRef.current;

    
    const camera = controls?.object;

    if (!camera) return;

  

    /*
    |--------------------------------------------------------------------------
    | UNIVERSE
    |--------------------------------------------------------------------------
    */

    if (view === "universe") {

      const [ux, uy, uz] = universeCameraPosition(scaleRef.current);

      camera.position.set(
        ux,
        uy,
        uz
      );

      controls.target.set(
        0,
        0,
        0
      );

      controls.update();

      console.log("📷 Camera → UNIVERSE");

      return;
    }


    /*
    |--------------------------------------------------------------------------
    | GALAXY
    |--------------------------------------------------------------------------
    */

    if (view === "galaxy" && activeGalaxy) {

      const [x, y, z] = activeGalaxy.position;

      camera.position.set(
        x,
        y + 60,
        z + 200
      );

      controls.target.set(
        x,
        y,
        z
      );

      controls.update();

      console.log("📷 Camera → GALAXY", {
        galaxy: activeGalaxy.id,
        position: activeGalaxy.position,
      });

      return;
    }


    /*
    |--------------------------------------------------------------------------
    | SYSTEM
    |--------------------------------------------------------------------------
    */

    if (view === "system" && activeSystem) {

      const [x, y, z] = activeSystem.position;

      camera.position.set(
        x,
        y + 12,
        z + 18
      );

      controls.target.set(
        x,
        y,
        z
      );

      controls.update();

      console.log("📷 Camera → SYSTEM", {
        system: activeSystem.id,
        position: activeSystem.position,
      });

      return;
    }


    /*
    |--------------------------------------------------------------------------
    | NODE
    |--------------------------------------------------------------------------
    |
    | Node page itself does not render the 3D scene through Dashboard,
    | but if UniverseScene is ever kept mounted, we preserve system camera.
    |
    */

    if (view === "node" && activeSystem) {

      const [x, y, z] = activeSystem.position;

      camera.position.set(
        x,
        y + 12,
        z + 18
      );

      controls.target.set(
        x,
        y,
        z
      );

      controls.update();

      console.log("📷 Camera → NODE / SYSTEM CONTEXT", {
        node: activeNode?.id,
        system: activeSystem.id,
      });

    }

  };


  /*
  |--------------------------------------------------------------------------
  | POSITION CAMERA WHEN ROUTE / VIEW CHANGES
  |--------------------------------------------------------------------------
  */

  useEffect(() => {

    if (!sceneReady) return;

    /*
     * OrbitControls ref may not exist during the first effect pass.
     * Give React/R3F one frame to attach it.
     */

    const frame = requestAnimationFrame(() => {

      positionCameraForView();

    });

    return () => cancelAnimationFrame(frame);

  }, [
    sceneReady,
    view,
    activeGalaxy?.id,
    activeSystem?.id,
    activeNode?.id,
  ]);


  /*
  |--------------------------------------------------------------------------
  | RESCALE CAMERA WHEN THE SCREEN CHANGES (rotate phone, resize window)
  |--------------------------------------------------------------------------
  |
  | Scales the camera's distance from its target by the change in scale, so
  | the visitor keeps their angle and relative zoom. Only the universe view
  | is affected.
  |
  */

  useEffect(() => {

    const previous = prevScaleRef.current;
    prevScaleRef.current = cameraScale;

    if (previous === cameraScale || view !== "universe") return;

    const controls = orbitRef.current;
    if (!controls) return;

    const camera = controls.object;
    const target = controls.target;
    const ratio = cameraScale / previous;

    camera.position.set(
      target.x + (camera.position.x - target.x) * ratio,
      target.y + (camera.position.y - target.y) * ratio,
      target.z + (camera.position.z - target.z) * ratio
    );

    controls.update();

  }, [cameraScale, view]);


  /*
  |--------------------------------------------------------------------------
  | RETURN TO UNIVERSE
  |--------------------------------------------------------------------------
  */

  const returnToUniverseCenter = () => {

    const controls = orbitRef.current;

    if (!controls) return;

    const camera = controls.object;

    setCenteredGalaxyId(null);

    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(controls.target);


    const [homeX, homeY, homeZ] = universeCameraPosition(scaleRef.current);

    gsap.to(camera.position, {

      x: homeX,
      y: homeY,
      z: homeZ,

      duration: 1.2,

      ease: "power2.inOut",

    });


    gsap.to(controls.target, {

      x: 0,
      y: 0,
      z: 0,

      duration: 1.2,

      ease: "power2.inOut",

      onUpdate: () => controls.update(),

      onComplete: () => {

        controls.update();

      },

    });


    /*
     * IMPORTANT:
     *
     * No UniverseStore mutation.
     *
     * URL becomes the state.
     */

    if (window.location.pathname !== "/dashboard") {

      Inertia.visit("/dashboard", {
        preserveState: true,
        preserveScroll: true,
      });

    }

  };


  /*
  |--------------------------------------------------------------------------
  | EXTERNAL RESET (e.g. "Back to the universe" in the locked prompt)
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    if (resetToken) returnToUniverseCenter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetToken]);


  /*
  |--------------------------------------------------------------------------
  | CENTER GALAXY
  |--------------------------------------------------------------------------
  */

  const centerGalaxy = (galaxyId, position) => {

    const controls = orbitRef.current;

    if (!controls) return;

    const camera = controls.object;

    const galaxy = universeConfig.galaxies.find(
      (g) => g.id === galaxyId
    );

    if (!galaxy) return;


    console.log(
      "🎯 Centering galaxy:",
      galaxyId
    );


    setCenteredGalaxyId(galaxyId);


    const targetPosition = {

      x: position[0],
      y: position[1],
      z: position[2],

    };


    const isVertical =
      Math.abs(position[1]) > Math.abs(position[0]) &&
      Math.abs(position[1]) > Math.abs(position[2]);


    let cameraOffset;


    if (isVertical) {

      cameraOffset = {

        x: position[0] + 150 * scaleRef.current,
        y: position[1],
        z: position[2] + 100 * scaleRef.current,

      };

    } else {

      cameraOffset = {

        x: position[0],
        y: position[1] + 60 * scaleRef.current,
        z: position[2] + 200 * scaleRef.current,

      };

    }


    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(controls.target);


    gsap.to(camera.position, {

      x: cameraOffset.x,
      y: cameraOffset.y,
      z: cameraOffset.z,

      duration: 1.5,

      ease: "power2.inOut",

    });


    gsap.to(controls.target, {

      x: targetPosition.x,
      y: targetPosition.y,
      z: targetPosition.z,

      duration: 1.5,

      ease: "power2.inOut",

      onUpdate: () => controls.update(),

    });

  };


  /*
  |--------------------------------------------------------------------------
  | ENTER GALAXY
  |--------------------------------------------------------------------------
  */

  const enterGalaxy = (galaxyId) => {

    if (openGateIfLocked(galaxyId)) return;

    const galaxy = universeConfig.galaxies.find(
      (g) => g.id === galaxyId
    );

    if (!galaxy) return;


    console.log(
      "🚪 ENTER GALAXY:",
      galaxyId
    );


    /*
     * URL changes.
     *
     * Backend returns new Inertia props.
     * usePage() updates.
     * view becomes "galaxy".
     */

    Inertia.visit(galaxy.route, {

      preserveState: false,
      preserveScroll: true,

    });

  };


  /*
  |--------------------------------------------------------------------------
  | GALAXY CLICK
  |--------------------------------------------------------------------------
  */

  const handleGalaxyClick = (
    galaxyId,
    position
  ) => {

    if (centeredGalaxyId === galaxyId) {

      // Second click
      enterGalaxy(galaxyId);

    } else {

      // First click
      centerGalaxy(
        galaxyId,
        position
      );

    }

  };


  /*
  |--------------------------------------------------------------------------
  | DOUBLE CLICK GALAXY
  |--------------------------------------------------------------------------
  */

  const fastZoomIntoGalaxy = (galaxyId) => {

    if (openGateIfLocked(galaxyId)) return;

    const galaxy = universeConfig.galaxies.find(
      (g) => g.id === galaxyId
    );

    if (!galaxy) return;


    console.log(
      "⚡ FAST ENTER GALAXY:",
      galaxyId
    );


    setCenteredGalaxyId(galaxyId);


    Inertia.visit(galaxy.route, {

      preserveState: false,
      preserveScroll: true,

    });

  };


  /*
  |--------------------------------------------------------------------------
  | ENTER SYSTEM
  |--------------------------------------------------------------------------
  */

  const zoomIntoSystem = (
    systemId
  ) => {

    if (openGateIfLocked(activeGalaxy?.id, systemId)) return;

    const galaxy = universeConfig.galaxies.find(
      (g) =>
        g.starSystems?.some(
          (s) => s.id === systemId
        )
    );


    const system = galaxy?.starSystems?.find(
      (s) => s.id === systemId
    );


    if (!system) {

      console.error(
        "❌ Cannot find system:",
        systemId
      );

      return;

    }


    console.log(
      "⭐ ENTER SYSTEM:",
      systemId
    );


    /*
     * Again:
     *
     * NO STORE MUTATION.
     *
     * URL is the state.
     */

    Inertia.visit(system.route, {

      preserveState: false,
      preserveScroll: true,

    });


    onSceneSelect?.(
      systemId
    );

  };


  /*
  |--------------------------------------------------------------------------
  | KEYBOARD NAVIGATION
  |--------------------------------------------------------------------------
  */

  useEffect(() => {

    const handleKeyPress = (event) => {

      if (event.key !== "Escape") {
        return;
      }


      /*
      |--------------------------------------------------------------------------
      | SYSTEM → GALAXY
      |--------------------------------------------------------------------------
      */

      if (view === "system" && activeGalaxy) {

        const controls = orbitRef.current;

        if (!controls) return;

        const camera = controls.object;

        const [
          x,
          y,
          z
        ] = activeGalaxy.position;


        gsap.killTweensOf(camera.position);
        gsap.killTweensOf(controls.target);


        gsap.to(camera.position, {

          x,
          y: y + 60,
          z: z + 200,

          duration: 1.2,

          ease: "power2.inOut",

        });


        gsap.to(controls.target, {

          x,
          y,
          z,

          duration: 1.2,

          ease: "power2.inOut",

          onUpdate: () =>
            controls.update(),

          onComplete: () => {

            Inertia.visit(
              activeGalaxy.route,
              {
                preserveState: false,
                preserveScroll: true,
              }
            );

          },

        });


        return;

      }


      /*
      |--------------------------------------------------------------------------
      | GALAXY → UNIVERSE
      |--------------------------------------------------------------------------
      */

      if (view === "galaxy") {

        returnToUniverseCenter();

        return;

      }


      /*
      |--------------------------------------------------------------------------
      | CENTERED GALAXY → UNIVERSE
      |--------------------------------------------------------------------------
      */

      if (
        view === "universe" &&
        centeredGalaxyId !== null
      ) {

        returnToUniverseCenter();

      }

    };


    window.addEventListener(
      "keydown",
      handleKeyPress
    );


    return () => {

      window.removeEventListener(
        "keydown",
        handleKeyPress
      );

    };

  }, [
    view,
    activeGalaxy?.id,
    activeSystem?.id,
    centeredGalaxyId,
  ]);


  /*
  |--------------------------------------------------------------------------
  | RENDER
  |--------------------------------------------------------------------------
  */

  return (

    <>

      <Canvas

        camera={initialCamera}

        gl={{
          outputColorSpace: "srgb",
          antialias: true,
          powerPreference: "high-performance",
        }}

        style={{
          pointerEvents:
            locked
              ? "none"
              : "auto",
        }}

      >

        <TutorialZoomTracker />


        <ambientLight
          intensity={0.5}
        />

        <directionalLight
          position={[10, 10, 15]}
          intensity={0.8}
        />

        <pointLight
          position={[0, 0, 20]}
          intensity={2}
          color="#00ffff"
        />


        <NebulaBackdrop />

        <Stars
          radius={400}
          depth={50}
          count={3000}
          factor={6}
          fade
        />

        <SparkleFieldGroup />


        {/* ==================================================
            SYSTEM EFFECTS
        ================================================== */}

        {view === "system" && (

          <AsteroidField
            count={20}
            radius={40}
            repulsionRadius={5}
          />

        )}


        {/* ==================================================
            CONTROLS
        ================================================== */}

        <OrbitControls

          ref={orbitRef}

          enablePan={false}

          enableZoom={!locked}

          enabled={!locked}

          autoRotate={locked}

          minDistance={
            view === "system"
              ? 10
              : view === "universe"
                ? UNIVERSE_MIN_DISTANCE * cameraScale
                : 100
          }

          maxDistance={
            view === "system"
              ? 50
              : view === "universe"
                ? (UNIVERSE_MAX_DISTANCE * cameraScale) * 2
                : 200
          }

        />


        {/* ==================================================
            🌌 UNIVERSE VIEW
        ================================================== */}

        {view === "universe" && (

          <Suspense fallback={null}>

            <LightCore
              systemLight={systemLight}
            />


            {universeConfig.galaxies.map(
              (galaxy) => (

                <HologramGroup
                  key={galaxy.id}
                  active={!!universeAccess?.[galaxy.id]?.locked}
                >
                <SpiralGalaxy

                  key={galaxy.id}

                  position={
                    galaxy.position
                  }

                  color={
                    galaxy.color
                  }

                  label={
                    galaxy.label
                  }

                  description={
                    galaxy.description
                  }

                  size={20}

                  isCentered={
                    centeredGalaxyId ===
                    galaxy.id
                  }

                  onClick={() =>
                    handleGalaxyClick(
                      galaxy.id,
                      galaxy.position
                    )
                  }

                  onDoubleClick={() =>
                    fastZoomIntoGalaxy(
                      galaxy.id
                    )
                  }

                  onPointerOver={(e) => {

                    document.body.style.cursor =
                      "pointer";

                    setHoveredGalaxy(
                      galaxy
                    );

                    e.stopPropagation();

                  }}

                  onPointerOut={() => {

                    document.body.style.cursor =
                      "auto";

                    setHoveredGalaxy(
                      null
                    );

                  }}

                />
                </HologramGroup>

              )
            )}

          </Suspense>

        )}


        {/* ==================================================
            ⭐ GALAXY VIEW
        ================================================== */}

        {view === "galaxy" &&
          activeGalaxy && (

            <Suspense fallback={null}>

              <RisingStarGrid

                galaxyId={
                  activeGalaxy.id
                }

                onSelect={
                  zoomIntoSystem
                }

              />

            </Suspense>

          )
        }


        {/* ==================================================
            🪐 SYSTEM VIEW
        ================================================== */}

        {view === "system" &&
          activeSystem && (

            <Suspense fallback={null}>

              <group
                position={
                  activeSystem.position
                }
              >

                <FloatingNodeGrid

                  activeSystem={
                    activeSystem.id
                  }

                  nodes={
                    activeSystem.nodes
                  }

                  orbitRadius={
                    activeSystem.orbitRadius
                  }

                  onSelect={(nodeId) => {

                    const node =
                      activeSystem.nodes?.find(
                        (n) =>
                          n.id === nodeId
                      );


                    if (!node) {
                      return;
                    }


                    if (
                      openGateIfLocked(
                        activeGalaxy?.id,
                        activeSystem.id,
                        node.route.split("/").pop()
                      )
                    ) {
                      return;
                    }


                    console.log(
                      "🪐 ENTER NODE:",
                      node.id
                    );


                    Inertia.visit(
                      node.route,
                      {
                        preserveState: false,
                        preserveScroll: true,
                      }
                    );

                  }}

                />

              </group>

            </Suspense>

          )
        }


      </Canvas>


      {/* ==================================================
          GALAXY LABELS
      ================================================== */}

      {view === "universe" &&
        sceneReady && (

          <GalaxyLabelsOverlay

            galaxies={labelGalaxies}

            camera={
              orbitRef.current?.object
            }

            centeredGalaxyId={
              centeredGalaxyId
            }

            hoveredGalaxyId={
              hoveredGalaxy?.id
            }

          />

        )
      }


    </>

  );

});


export default UniverseScene;