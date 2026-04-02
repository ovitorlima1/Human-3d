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
}

function Lights() {
  return (
    <>
      {/* Soft ambient fill */}
      <ambientLight intensity={0.45} color="#e8d5c0" />
      {/* Main key light — slightly warm, from upper-front-right */}
      <directionalLight
        position={[2.5, 4, 3]}
        intensity={1.8}
        color="#fff5e8"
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
      {/* Fill light from left — cool blue */}
      <directionalLight position={[-3, 2, 1]} intensity={0.55} color="#b8d4f0" />
      {/* Rim light from behind — warm glow to separate head from background */}
      <directionalLight position={[0, 1, -4]} intensity={0.7} color="#ffe4c0" />
      {/* Subtle under-light for chin/neck */}
      <pointLight position={[0, -2, 2]} intensity={0.25} color="#d0c8ff" />
      {/* Top light for scalp */}
      <pointLight position={[0, 4, 0]} intensity={0.4} color="#ffffff" />
    </>
  );
}

const VIEW_PRESETS: Record<string, { position: [number, number, number] }> = {
  front: { position: [0, 0.1, 3.8] },
  back: { position: [0, 0.1, -3.8] },
  left: { position: [-3.8, 0.1, 0] },
  right: { position: [3.8, 0.1, 0] },
  top: { position: [0, 4.0, 0.01] },
  "three-quarter": { position: [2.2, 1.2, 2.8] },
};

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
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
        A renderizacao 3D requer suporte a WebGL/GPU. Tente abrir em um navegador com aceleracao grafica habilitada (Chrome, Firefox, Edge).
      </p>
    </div>
  );
}

export function Scene({
  wireframe,
  showZones,
  showGrid,
  selectedZone,
  onZoneClick,
  autoRotate,
  viewPreset,
}: SceneProps) {
  const controlsRef = useRef<any>(null);
  const preset = VIEW_PRESETS[viewPreset] || VIEW_PRESETS["three-quarter"];

  return (
    <WebGLErrorBoundary fallback={<WebGLFallback />}>
      <Canvas
        shadows="soft"
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
          powerPreference: "low-power",
          failIfMajorPerformanceCaveat: false,
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(new THREE.Color("#0d1117"), 1);
        }}
        style={{ background: "transparent" }}
      >
        <PerspectiveCamera makeDefault fov={42} position={preset.position} near={0.1} far={50} />

        <Lights />

        <Suspense fallback={null}>
          <group position={[0, 0.15, 0]}>
            <HumanHead
              wireframe={wireframe}
              showZones={showZones}
              selectedZone={selectedZone}
              onZoneClick={onZoneClick}
              autoRotate={autoRotate}
            />
          </group>

          {/* Soft contact shadow under the head */}
          <ContactShadows
            position={[0, -1.45, 0]}
            opacity={0.55}
            scale={4}
            blur={2.5}
            far={2}
            color="#000020"
          />
        </Suspense>

        {showGrid && (
          <Grid
            position={[0, -1.45, 0]}
            args={[10, 10]}
            cellSize={0.5}
            cellThickness={0.4}
            cellColor="#334155"
            sectionSize={2}
            sectionThickness={0.8}
            sectionColor="#475569"
            fadeDistance={8}
            fadeStrength={1.5}
            followCamera={false}
          />
        )}

        <OrbitControls
          ref={controlsRef}
          target={[0, 0.15, 0]}
          enablePan
          enableZoom
          enableRotate
          minDistance={1.8}
          maxDistance={9}
          makeDefault
        />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
