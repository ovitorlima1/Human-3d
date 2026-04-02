import { useState } from "react";
import { Scene } from "@/components/3d/Scene";
import { HAIR_ZONES, ZoneData } from "@/components/3d/HumanHead";

const VIEW_BUTTONS = [
  { id: "front", label: "Frontal" },
  { id: "back", label: "Posterior" },
  { id: "left", label: "Lateral Esq." },
  { id: "right", label: "Lateral Dir." },
  { id: "top", label: "Superior" },
  { id: "three-quarter", label: "3/4" },
];

export default function HairTransplantViewer() {
  const [wireframe, setWireframe] = useState(false);
  const [showZones, setShowZones] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [viewPreset, setViewPreset] = useState("three-quarter");
  const [selectedZoneData, setSelectedZoneData] = useState<ZoneData | null>(null);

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
      <header className="flex items-center justify-between px-6 py-3 bg-slate-900 border-b border-slate-700 z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-bold text-white leading-tight">Visualizador 3D Capilar</h1>
            <p className="text-xs text-slate-400 leading-tight">Planejamento de Transplante</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 hidden sm:block">Arraste para girar · Scroll para zoom</span>
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          <span className="text-xs text-emerald-400">Interativo</span>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 bg-slate-900 border-r border-slate-700 flex flex-col p-4 gap-4 shrink-0 overflow-y-auto">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Visualizacao</p>
            <div className="flex flex-col gap-2">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm text-slate-300">Wireframe</span>
                <button
                  onClick={() => setWireframe(!wireframe)}
                  className={`w-10 h-5 rounded-full transition-colors relative ${wireframe ? "bg-indigo-600" : "bg-slate-600"}`}
                >
                  <span className={`block w-4 h-4 rounded-full bg-white shadow absolute top-0.5 transition-transform ${wireframe ? "translate-x-5" : "translate-x-0.5"}`} />
                </button>
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm text-slate-300">Zonas Capilares</span>
                <button
                  onClick={() => setShowZones(!showZones)}
                  className={`w-10 h-5 rounded-full transition-colors relative ${showZones ? "bg-indigo-600" : "bg-slate-600"}`}
                >
                  <span className={`block w-4 h-4 rounded-full bg-white shadow absolute top-0.5 transition-transform ${showZones ? "translate-x-5" : "translate-x-0.5"}`} />
                </button>
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm text-slate-300">Grade de Referencia</span>
                <button
                  onClick={() => setShowGrid(!showGrid)}
                  className={`w-10 h-5 rounded-full transition-colors relative ${showGrid ? "bg-indigo-600" : "bg-slate-600"}`}
                >
                  <span className={`block w-4 h-4 rounded-full bg-white shadow absolute top-0.5 transition-transform ${showGrid ? "translate-x-5" : "translate-x-0.5"}`} />
                </button>
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm text-slate-300">Rotacao Auto</span>
                <button
                  onClick={() => setAutoRotate(!autoRotate)}
                  className={`w-10 h-5 rounded-full transition-colors relative ${autoRotate ? "bg-indigo-600" : "bg-slate-600"}`}
                >
                  <span className={`block w-4 h-4 rounded-full bg-white shadow absolute top-0.5 transition-transform ${autoRotate ? "translate-x-5" : "translate-x-0.5"}`} />
                </button>
              </label>
            </div>
          </div>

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
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: zone.color }}
                  />
                  <span className="text-slate-200 leading-tight">{zone.name}</span>
                </button>
              ))}
            </div>
          </div>

          {selectedZoneData && (
            <div className="bg-slate-800 rounded-lg p-3 border border-slate-700">
              <div className="flex items-center gap-2 mb-2">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: selectedZoneData.color }}
                />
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

        <main className="flex-1 relative bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
          <Scene
            wireframe={wireframe}
            showZones={showZones}
            showGrid={showGrid}
            selectedZone={selectedZone}
            onZoneClick={handleZoneClick}
            autoRotate={autoRotate}
            viewPreset={viewPreset}
          />

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5">
            {HAIR_ZONES.filter(z => showZones).map(zone => (
              <div
                key={zone.id}
                className="flex items-center gap-1 bg-black/50 backdrop-blur-sm px-2 py-1 rounded-full text-xs text-white border border-white/10"
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: zone.color }} />
                <span className="hidden md:inline">{zone.name.split(" ")[1] || zone.name}</span>
              </div>
            ))}
          </div>

          <div className="absolute top-4 right-4 bg-black/40 backdrop-blur-sm rounded-lg p-3 text-xs text-slate-400 border border-white/10 max-w-[180px]">
            <p className="font-semibold text-slate-200 mb-1">Controles</p>
            <p>Clique e arraste: Girar</p>
            <p>Scroll: Zoom</p>
            <p>Botao direito: Mover</p>
            {showZones && <p className="mt-1 text-indigo-400">Clique nas esferas: info da zona</p>}
          </div>
        </main>
      </div>
    </div>
  );
}
