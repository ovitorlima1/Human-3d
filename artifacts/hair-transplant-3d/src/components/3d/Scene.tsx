import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid, PerspectiveCamera, ContactShadows } from "@react-three/drei";
import { Suspense, useRef, Component, ReactNode } from "react";
import { HumanHead, ZoneData } from "./HumanHead";
import * as THREE from "three";

interface SceneProps {
  wireframe: boolean;
  showZones: boolean;
  showGrid: boolean;
  selectedZone: string | null;
  onZoneClick: (zone: ZoneData) => void;
  autoRotate: boolean;
  viewPreset: string;
  clayMode: boolean;
}

function Lights({ clayMode }: { clayMode: boolean }) {
  return (
    <>
      {/* Soft ambient */}
      <ambientLight intensity={clayMode ? 0.55 : 0.42} color={clayMode ? "#e0e0e0" : "#f0d8c0"} />

      {/* Main key light — upper-front-right */}
      <directionalLight
        position={[2.8, 4.5, 3.2]}
        intensity={clayMode ? 2.2 : 1.9}
        color={clayMode ? "#ffffff" : "#fff6e8"}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
      />

      {/* Fill light — left side, cool */}
      <directionalLight
        position={[-3.5, 1.5, 1.0]}
        intensity={clayMode ? 0.5 : 0.45}
        color={clayMode ? "#c8d8e8" : "#b8d0f0"}
      />

      {/* Rim light from behind — separates head from bg */}
      <directionalLight
        position={[-0.5, 2, -4]}
        intensity={clayMode ? 0.8 : 0.65}
        color={clayMode ? "#d8d8d8" : "#ffd8a0"}
      />

      {/* Under-chin soft fill */}
      <pointLight position={[0, -2.5, 2.5]} intensity={0.22} color={clayMode ? "#b0c0d0" : "#c8d4ff"} />

      {/* Top scalp light */}
      <pointLight position={[0, 5, 0.5]} intensity={0.35} color={clayMode ? "#ffffff" : "#fffae0"} />
    </>
  );
}

const VIEW_PRESETS: Record<string, { position: [number, number, number] }> = {
  front: { position: [0, 0.12, 4.0] },
  back: { position: [0, 0.12, -4.0] },
  left: { position: [-4.0, 0.12, 0] },
  right: { position: [4.0, 0.12, 0] },
  top: { position: [0, 4.2, 0.01] },
  "three-quarter": { position: [2.4, 1.3, 3.0] },
};

// ─── Error boundary ───────────────────────────────────────────────
interface EBProps { children: ReactNode; fallback: ReactNode }
interface EBState { hasError: boolean }
class WebGLErrorBoundary extends Component<EBProps, EBState> {
  constructor(p: EBProps) { super(p); this.state = { hasError: false }; }
  static getDerivedStateFromError(): EBState { return { hasError: true }; }
  render() { return this.state.hasError ? this.props.fallback : this.props.children; }
}

function WebGLFallback() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-8">
      <div className="w-16 h-16 bg-amber-500/20 rounded-2xl flex items-center justify-center mb-4">
        <svg className="w-8 h-8 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2" />
        </svg>
      </div>
      <h3 className="text-lg font-semibold text-slate-200 mb-2">GPU nao disponivel</h3>
      <p className="text-sm text-slate-400 max-w-sm">
        A renderizacao 3D requer suporte a WebGL/GPU. Abra em Chrome, Firefox ou Edge com aceleracao grafica ativada.
      </p>
    </div>
  );
}

// ─── Scene ────────────────────────────────────────────────────────
export function Scene({ wireframe, showZones, showGrid, selectedZone, onZoneClick, autoRotate, viewPreset, clayMode }: SceneProps) {
  const controlsRef = useRef<any>(null);
  const preset = VIEW_PRESETS[viewPreset] || VIEW_PRESETS["three-quarter"];
  const bgColor = clayMode ? "#606060" : "#0d1117";

  return (
    <WebGLErrorBoundary fallback={<WebGLFallback />}>
      <Canvas
        shadows
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: clayMode ? 1.0 : 1.1,
          powerPreference: "low-power",
          failIfMajorPerformanceCaveat: false,
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(new THREE.Color(bgColor), 1);
        }}
        style={{ background: bgColor }}
      >
        <PerspectiveCamera makeDefault fov={40} position={preset.position} near={0.1} far={50} />
        <Lights clayMode={clayMode} />

        <Suspense fallback={null}>
          <group position={[0, 0.2, 0]}>
            <HumanHead
              wireframe={wireframe}
              showZones={showZones}
              selectedZone={selectedZone}
              onZoneClick={onZoneClick}
              autoRotate={autoRotate}
              clayMode={clayMode}
            />
          </group>

          <ContactShadows
            position={[0, -1.45, 0]}
            opacity={clayMode ? 0.4 : 0.55}
            scale={4}
            blur={2.5}
            far={2}
            color={clayMode ? "#404040" : "#000020"}
          />
        </Suspense>

        {showGrid && (
          <Grid
            position={[0, -1.45, 0]}
            args={[12, 12]}
            cellSize={0.5}
            cellThickness={0.4}
            cellColor={clayMode ? "#888888" : "#334155"}
            sectionSize={2}
            sectionThickness={0.8}
            sectionColor={clayMode ? "#aaaaaa" : "#475569"}
            fadeDistance={9}
            fadeStrength={1.5}
            followCamera={false}
          />
        )}

        <OrbitControls
          ref={controlsRef}
          target={[0, 0.2, 0]}
          enablePan
          enableZoom
          enableRotate
          minDistance={2.0}
          maxDistance={10}
          makeDefault
        />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
