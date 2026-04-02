import { useState, useRef, useCallback, useEffect } from "react";
import { Scene } from "@/components/3d/Scene";
import { HAIR_ZONES, ZoneData } from "@/components/3d/HumanHead";
import { useHandTracking } from "@/hooks/useHandTracking";
import type { HeadPose } from "@/hooks/useFaceTracking";

const VIEW_BUTTONS = [
  { id: "front",         label: "Frontal" },
  { id: "back",          label: "Posterior" },
  { id: "left",          label: "Lateral Esq." },
  { id: "right",         label: "Lateral Dir." },
  { id: "top",           label: "Superior" },
  { id: "three-quarter", label: "3/4" },
];

function Toggle({
  label,
  value,
  onChange,
  accent = "bg-indigo-600",
}: {
  label: string;
  value: boolean;
  onChange: () => void;
  accent?: string;
}) {
  return (
    <label className="flex items-center justify-between cursor-pointer select-none">
      <span className="text-sm text-slate-300">{label}</span>
      <button
        onClick={onChange}
        className={`w-10 h-5 rounded-full transition-colors relative shrink-0 ${value ? accent : "bg-slate-600"}`}
      >
        <span
          className={`block w-4 h-4 rounded-full bg-white shadow absolute top-0.5 transition-transform ${
            value ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
    </label>
  );
}

// ── Camera Preview widget ─────────────────────────────────────────
function CameraPreview({
  videoRef,
  status,
  errorMsg,
  onStop,
}: {
  videoRef: React.RefObject<HTMLVideoElement>;
  status: "idle" | "loading" | "active" | "error";
  errorMsg: string;
  onStop: () => void;
}) {
  if (status === "idle") return null;

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-700 bg-black">
      {/* Video feed */}
      <video
        ref={videoRef}
        className="w-full block scale-x-[-1]"  /* mirror for natural feel */
        autoPlay
        muted
        playsInline
        style={{ maxHeight: 140, objectFit: "cover" }}
      />

      {/* Loading overlay */}
      {status === "loading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-xs text-slate-300 gap-2">
          <svg className="w-5 h-5 animate-spin text-violet-400" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
          </svg>
          Carregando modelo IA...
        </div>
      )}

      {/* Error overlay */}
      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 text-xs text-red-400 p-2 text-center">
          <span className="text-lg mb-1">⚠️</span>
          {errorMsg || "Erro ao acessar câmera"}
        </div>
      )}

      {/* Active badge */}
      {status === "active" && (
        <div className="absolute top-1.5 left-1.5 flex items-center gap-1 bg-black/60 px-1.5 py-0.5 rounded-full">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
          <span className="text-[10px] text-green-300">Mão detectada</span>
        </div>
      )}

      {/* Stop button */}
      <button
        onClick={onStop}
        className="absolute top-1.5 right-1.5 bg-black/60 hover:bg-red-900/70 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs"
      >
        ✕
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
export default function HairTransplantViewer() {
  const [wireframe, setWireframe]     = useState(false);
  const [clayMode, setClayMode]       = useState(false);
  const [showZones, setShowZones]     = useState(true);
  const [showGrid, setShowGrid]       = useState(true);
  const [autoRotate, setAutoRotate]   = useState(false);
  const [handControl, setHandControl] = useState(false);
  const [selectedZone, setSelectedZone]       = useState<string | null>(null);
  const [selectedZoneData, setSelectedZoneData] = useState<ZoneData | null>(null);
  const [viewPreset, setViewPreset]   = useState("three-quarter");

  // Shared rotation ref — updated by hand tracking, consumed by HumanHead via useFrame
  const poseRef = useRef<HeadPose | null>(null);

  // Ref to the visible <video> preview element
  const videoRef = useRef<HTMLVideoElement>(null!);

  const handlePose = useCallback((pose: HeadPose) => {
    poseRef.current = pose;
  }, []);

  const { status, errorMsg, stream } = useHandTracking({
    enabled: handControl,
    onPose: handlePose,
  });

  // Attach the webcam stream to the visible preview <video> whenever it arrives
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [stream]);

  const stopHandControl = () => {
    setHandControl(false);
    poseRef.current = null;
  };

  const handleZoneClick = (zone: ZoneData) => {
    if (selectedZone === zone.id) {
      setSelectedZone(null);
      setSelectedZoneData(null);
    } else {
      setSelectedZone(zone.id);
      setSelectedZoneData(zone);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-white overflow-hidden">
      {/* ── HEADER ── */}
      <header className="flex items-center justify-between px-6 py-3 bg-slate-900 border-b border-slate-700 z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4.5 12a7.5 7.5 0 0015 0m-15 0a7.5 7.5 0 1115 0m-15 0H3m16.5 0H21m-1.5 0H12m-8.457 3.077l1.41-.513m14.095-5.13l1.41-.513M5.106 17.785l1.15-.964m11.49-9.642l1.149-.964M7.501 19.795l.75-1.3m7.5-12.99l.75-1.3m-6.063 16.658l.26-1.477m2.605-14.772l.26-1.477m0 17.726l-.26-1.477M10.698 4.614l-.26-1.477M16.5 19.794l-.75-1.299M7.5 4.205L12 12m6.894 5.785l-1.149-.964M6.256 7.178l-1.15-.964m15.352 8.864l-1.41-.513M4.954 9.435l-1.41-.514M12.002 12l-3.75 6.495" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-bold text-white leading-tight">Visualizador 3D Capilar</h1>
            <p className="text-xs text-slate-400 leading-tight">Planejamento de Transplante Capilar</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {handControl && status === "active" && (
            <span className="text-xs text-violet-300 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
              Controle por mão ativo
            </span>
          )}
          {!handControl && (
            <span className="text-xs text-slate-400 hidden sm:block">Arraste para girar · Scroll para zoom</span>
          )}
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          <span className="text-xs text-emerald-400">Interativo</span>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* ── SIDEBAR ── */}
        <aside className="w-64 bg-slate-900 border-r border-slate-700 flex flex-col p-4 gap-4 shrink-0 overflow-y-auto">

          {/* ── Hand control section ── */}
          <div className="bg-slate-800/60 rounded-xl p-3 border border-violet-900/40">
            <p className="text-xs font-semibold text-violet-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <span>✋</span> Controle por Gesto
            </p>
            <Toggle
              label="Controlar com a mão"
              value={handControl}
              onChange={() => {
                if (handControl) stopHandControl();
                else { setAutoRotate(false); setHandControl(true); }
              }}
              accent="bg-violet-600"
            />
            {handControl && (
              <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                Aponte a mão para a câmera e mova-a para girar o modelo.
              </p>
            )}

            {/* Camera preview */}
            {handControl && (
              <div className="mt-2">
                <CameraPreview
                  videoRef={videoRef}
                  status={status}
                  errorMsg={errorMsg}
                  onStop={stopHandControl}
                />
              </div>
            )}
          </div>

          {/* Visualization controls */}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Visualizacao</p>
            <div className="flex flex-col gap-2.5">
              <Toggle label="Modo Argila"         value={clayMode}    onChange={() => setClayMode(!clayMode)} />
              <Toggle label="Wireframe"            value={wireframe}   onChange={() => setWireframe(!wireframe)} />
              <Toggle label="Zonas Capilares"      value={showZones}   onChange={() => setShowZones(!showZones)} />
              <Toggle label="Grade de Referencia"  value={showGrid}    onChange={() => setShowGrid(!showGrid)} />
              <Toggle
                label="Rotacao Automatica"
                value={autoRotate}
                onChange={() => {
                  if (!autoRotate) setHandControl(false); // mutually exclusive
                  setAutoRotate(!autoRotate);
                }}
              />
            </div>
          </div>

          {/* Quick views */}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Vista Rapida</p>
            <div className="grid grid-cols-2 gap-1.5">
              {VIEW_BUTTONS.map((btn) => (
                <button
                  key={btn.id}
                  onClick={() => setViewPreset(btn.id)}
                  className={`text-xs py-1.5 px-2 rounded-md transition-colors font-medium ${
                    viewPreset === btn.id
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          {/* Zone list */}
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Zonas de Implantacao</p>
            <div className="flex flex-col gap-1.5">
              {HAIR_ZONES.map((zone) => (
                <button
                  key={zone.id}
                  onClick={() => handleZoneClick(zone)}
                  className={`flex items-center gap-2 text-xs py-2 px-2.5 rounded-md text-left transition-colors ${
                    selectedZone === zone.id
                      ? "bg-slate-700 ring-1 ring-indigo-500"
                      : "bg-slate-800 hover:bg-slate-700"
                  }`}
                >
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: zone.color }} />
                  <span className="text-slate-200 leading-tight">{zone.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Zone detail */}
          {selectedZoneData && (
            <div className="bg-slate-800 rounded-lg p-3 border border-slate-700">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: selectedZoneData.color }} />
                <p className="text-xs font-semibold text-white">{selectedZoneData.name}</p>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{selectedZoneData.description}</p>
              <button
                onClick={() => { setSelectedZone(null); setSelectedZoneData(null); }}
                className="mt-2 text-xs text-slate-500 hover:text-slate-300 transition-colors"
              >
                Desmarcar
              </button>
            </div>
          )}
        </aside>

        {/* ── 3D VIEWPORT ── */}
        <main
          className={`flex-1 relative transition-colors duration-500 ${
            clayMode
              ? "bg-[#606060]"
              : "bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950"
          }`}
        >
          <Scene
            wireframe={wireframe}
            showZones={showZones}
            showGrid={showGrid}
            selectedZone={selectedZone}
            onZoneClick={handleZoneClick}
            autoRotate={autoRotate}
            viewPreset={viewPreset}
            clayMode={clayMode}
            poseRef={handControl ? poseRef : undefined}
          />

          {/* Zone legend */}
          {showZones && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-wrap justify-center gap-1.5 max-w-lg px-2">
              {HAIR_ZONES.map((zone) => (
                <div
                  key={zone.id}
                  className="flex items-center gap-1 bg-black/50 backdrop-blur-sm px-2 py-1 rounded-full text-xs text-white border border-white/10"
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: zone.color }} />
                  <span className="hidden md:inline">{zone.name.split(" ").slice(-1)[0]}</span>
                </div>
              ))}
            </div>
          )}

          {/* Controls hint */}
          <div className="absolute top-4 right-4 bg-black/40 backdrop-blur-sm rounded-lg p-3 text-xs text-slate-400 border border-white/10 max-w-[190px]">
            <p className="font-semibold text-slate-200 mb-1">Controles</p>
            {handControl ? (
              <>
                <p className="text-violet-300">✋ Mova a mão para girar</p>
                <p>Esquerda/Direita → Yaw</p>
                <p>Cima/Baixo → Pitch</p>
                <p>Incline a mão → Roll</p>
              </>
            ) : (
              <>
                <p>Clique + arraste: Girar</p>
                <p>Scroll: Zoom</p>
                <p>Botao direito: Mover</p>
                {showZones && (
                  <p className="mt-1 text-indigo-400">Clique nas esferas: info da zona</p>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
