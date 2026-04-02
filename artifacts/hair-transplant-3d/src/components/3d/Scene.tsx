import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid, PerspectiveCamera } from "@react-three/drei";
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
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[3, 5, 3]}
        intensity={1.2}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-3, 3, -2]} intensity={0.4} color="#a8d8ff" />
      <pointLight position={[0, 3, 2]} intensity={0.6} color="#ffe4d0" />
      <pointLight position={[0, -2, 2]} intensity={0.3} color="#d0e8ff" />
    </>
  );
}

const VIEW_PRESETS: Record<string, { position: [number, number, number] }> = {
  front: { position: [0, 0, 3.5] },
  back: { position: [0, 0, -3.5] },
  left: { position: [-3.5, 0, 0] },
  right: { position: [3.5, 0, 0] },
  top: { position: [0, 3.5, 0.01] },
  "three-quarter": { position: [2.5, 1.5, 2.5] },
};

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class WebGLErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function WebGLFallback() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-8">
      <div className="w-16 h-16 bg-amber-500/20 rounded-2xl flex items-center justify-center mb-4">
        <svg className="w-8 h-8 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2" />
        </svg>
      </div>
      <h3 className="text-lg font-semibold text-slate-200 mb-2">GPU nao disponivel</h3>
      <p className="text-sm text-slate-400 max-w-sm">
        A renderizacao 3D requer suporte a WebGL/GPU. Tente abrir em um navegador com aceleracao grafica habilitada (Chrome, Firefox, Edge).
      </p>
      <p className="text-xs text-slate-500 mt-3">
        Dica: Verifique se a aceleracao por hardware esta ativa nas configuracoes do navegador.
      </p>
    </div>
  );
}

export function Scene({ wireframe, showZones, showGrid, selectedZone, onZoneClick, autoRotate, viewPreset }: SceneProps) {
  const controlsRef = useRef<any>(null);
  const preset = VIEW_PRESETS[viewPreset] || VIEW_PRESETS["three-quarter"];

  return (
    <WebGLErrorBoundary fallback={<WebGLFallback />}>
      <Canvas
        shadows
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          powerPreference: "low-power",
          failIfMajorPerformanceCaveat: false,
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(new THREE.Color("#0a0f1e"), 1);
        }}
        style={{ background: "transparent" }}
      >
        <PerspectiveCamera makeDefault fov={45} position={preset.position} />
        <Lights />

        <Suspense fallback={null}>
          <HumanHead
            wireframe={wireframe}
            showZones={showZones}
            selectedZone={selectedZone}
            onZoneClick={onZoneClick}
            autoRotate={autoRotate}
          />
        </Suspense>

        {showGrid && (
          <Grid
            position={[0, -1.5, 0]}
            args={[10, 10]}
            cellSize={0.5}
            cellThickness={0.5}
            cellColor="#6366f1"
            sectionSize={2}
            sectionThickness={1}
            sectionColor="#818cf8"
            fadeDistance={8}
            fadeStrength={1}
            followCamera={false}
          />
        )}

        <OrbitControls
          ref={controlsRef}
          target={[0, 0, 0]}
          enablePan={true}
          enableZoom={true}
          enableRotate={true}
          minDistance={1.5}
          maxDistance={8}
          makeDefault
        />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
