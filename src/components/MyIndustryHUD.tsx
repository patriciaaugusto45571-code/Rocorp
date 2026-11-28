import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Factory,
  FlaskConical,
  Fuel,
  Hammer,
  RotateCw,
  Search,
  Trash2,
  Volume2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  INDUSTRY_CATEGORIES,
  IndustryCategory,
  IndustryMachineDef,
  MYINDUSTRY_MACHINES,
  MYINDUSTRY_TUTORIAL_STEPS,
} from '../data/myIndustryCatalog';

export interface IndustrySimState {
  credits: number;
  waterRate: number;
  powerRate: number;
  oilRate: number;
  gasolineRate: number;
  chemicalRate: number;
  productRate: number;
  pollutionPct: number;
  noiseDb: number;
  machineCount: number;
  pipeCount: number;
  hasWaterPlant: boolean;
  hasPowerPlant: boolean;
  hasOilOrChem: boolean;
  hasEcoFilter: boolean;
}

interface MyIndustryHUDProps {
  sim: IndustrySimState;
  selectedMachine: IndustryMachineDef | null;
  demolishMode: boolean;
  rotationStep: number;
  onSelectMachine: (m: IndustryMachineDef | null) => void;
  onToggleDemolish: () => void;
  onRotate: () => void;
  onClearAll: () => void;
}

export const MyIndustryHUD: React.FC<MyIndustryHUDProps> = ({
  sim,
  selectedMachine,
  demolishMode,
  rotationStep,
  onSelectMachine,
  onToggleDemolish,
  onRotate,
  onClearAll,
}) => {
  const [category, setCategory] = useState<IndustryCategory | 'todas'>('todas');
  const [search, setSearch] = useState('');
  const [catalogOpen, setCatalogOpen] = useState(true);
  const [tutorialOpen, setTutorialOpen] = useState(true);
  const [tutorialIdx, setTutorialIdx] = useState(0);

  const filteredMachines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MYINDUSTRY_MACHINES.filter((m) => {
      if (category !== 'todas' && m.category !== category) return false;
      if (
        q &&
        !m.name.toLowerCase().includes(q) &&
        !m.description.toLowerCase().includes(q) &&
        !(m.pipeMaterial && m.pipeMaterial.includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [category, search]);

  const highPollution = sim.pollutionPct >= 75;
  const highNoise = sim.noiseDb >= 85;
  const currentTut = MYINDUSTRY_TUTORIAL_STEPS[tutorialIdx];

  const stepDone = [
    sim.hasWaterPlant,
    sim.hasPowerPlant && sim.pipeCount > 0,
    sim.hasOilOrChem,
    sim.productRate > 0 && sim.hasEcoFilter,
  ];

  return (
    <>
      {/* TOP-RIGHT RESOURCE, POLLUTION & NOISE TELEMETRY PANEL */}
      <div className="absolute top-3 right-3 z-20 w-[340px] sm:w-[400px] bg-[#0B101D]/92 border border-slate-700/80 rounded-2xl p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Factory className="w-4 h-4 text-blue-400" />
            <span className="text-xs font-display font-bold text-white">
              MyIndustry · {sim.machineCount} máquinas
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTutorialOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 hover:text-white text-[11px] font-semibold"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Tutorial</span>
            </button>
            <span className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono tabular-nums text-amber-300">
              {Math.floor(sim.credits)} Cr
            </span>
          </div>
        </div>

        {/* Resource Rates Grid */}
        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          <div className="px-2 py-1.5 rounded-lg bg-[#07090F] border border-slate-800 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-sky-400">
              <Droplets className="w-3 h-3" /> Água
            </span>
            <span className="font-mono tabular-nums text-white">{sim.waterRate}/s</span>
          </div>
          <div className="px-2 py-1.5 rounded-lg bg-[#07090F] border border-slate-800 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-amber-400">
              <Zap className="w-3 h-3" /> Energia
            </span>
            <span className="font-mono tabular-nums text-white">{sim.powerRate}MW</span>
          </div>
          <div className="px-2 py-1.5 rounded-lg bg-[#07090F] border border-slate-800 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-orange-400">
              <Fuel className="w-3 h-3" /> Óleo/Gas
            </span>
            <span className="font-mono tabular-nums text-white">
              {sim.oilRate}/{sim.gasolineRate}
            </span>
          </div>
          <div className="px-2 py-1.5 rounded-lg bg-[#07090F] border border-slate-800 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-violet-400">
              <FlaskConical className="w-3 h-3" /> Química
            </span>
            <span className="font-mono tabular-nums text-white">{sim.chemicalRate}/s</span>
          </div>
          <div className="px-2 py-1.5 rounded-lg bg-[#07090F] border border-slate-800 flex items-center justify-between col-span-2">
            <span className="text-emerald-400 font-medium">Produtos Fabricados</span>
            <span className="font-mono tabular-nums text-white">{sim.productRate} un/s</span>
          </div>
        </div>

        {/* Pollution & Noise Gauges */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 text-slate-300">
                <Wind className="w-3 h-3 text-slate-400" /> Poluição
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  highPollution ? 'text-red-400' : sim.pollutionPct > 45 ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {Math.round(sim.pollutionPct)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  highPollution ? 'bg-red-500' : sim.pollutionPct > 45 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, sim.pollutionPct)}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 text-slate-300">
                <Volume2 className="w-3 h-3 text-slate-400" /> Barulho
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  highNoise ? 'text-red-400' : sim.noiseDb > 65 ? 'text-amber-400' : 'text-sky-400'
                }`}
              >
                {Math.round(sim.noiseDb)} dB
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  highNoise ? 'bg-red-500' : sim.noiseDb > 65 ? 'bg-amber-500' : 'bg-sky-500'
                }`}
                style={{ width: `${Math.min(100, (sim.noiseDb / 110) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {(highPollution || highNoise) && (
          <div className="px-2.5 py-1.5 rounded-lg bg-red-950/80 border border-red-500/60 flex items-center gap-2 text-[11px] text-red-200">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>
              Alerta Ambiental! Construa Filtros de Fumaça ou Barreiras Acústicas para evitar queda de produção.
            </span>
          </div>
        )}
      </div>

      {/* INTERACTIVE STEP-BY-STEP TUTORIAL CARD */}
      {tutorialOpen && (
        <div className="absolute top-[205px] right-3 z-20 w-[340px] sm:w-[400px] bg-[#0F1420]/95 border border-blue-500/50 rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-display font-bold text-blue-400">
                Tutorial · Passo {currentTut.step}/4
              </span>
              {stepDone[tutorialIdx] && (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Concluído
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setTutorialOpen(false)}
              className="p-1 text-slate-400 hover:text-white"
              aria-label="Fechar tutorial"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h4 className="text-sm font-display font-bold text-white">{currentTut.title}</h4>
          <p className="text-xs text-slate-300 leading-relaxed">{currentTut.body}</p>
          <p className="text-[11px] text-blue-300 bg-blue-950/50 border border-blue-800/50 rounded-lg px-2.5 py-1.5">
            {currentTut.hint}
          </p>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              disabled={tutorialIdx === 0}
              onClick={() => setTutorialIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Anterior
            </button>
            <button
              type="button"
              onClick={() =>
                tutorialIdx < MYINDUSTRY_TUTORIAL_STEPS.length - 1
                  ? setTutorialIdx((i) => i + 1)
                  : setTutorialOpen(false)
              }
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white"
            >
              {tutorialIdx < MYINDUSTRY_TUTORIAL_STEPS.length - 1 ? (
                <>
                  Próximo <ChevronRight className="w-3.5 h-3.5" />
                </>
              ) : (
                'Entendi'
              )}
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM BUILD DOCK (300+ MACHINES + PIPES IN FERRUJO/FERRO/PLÁSTICO) */}
      <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-20 w-[96vw] max-w-5xl bg-[#0B101D]/95 border border-slate-700/80 rounded-2xl overflow-hidden">
        <div className="px-3.5 py-2 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCatalogOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>{catalogOpen ? 'Recolher Catálogo (300)' : 'Abrir Catálogo (300 Máquinas)'}</span>
            </button>

            <button
              type="button"
              onClick={onRotate}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 hover:text-white text-xs font-medium whitespace-nowrap"
            >
              <RotateCw className="w-3.5 h-3.5 text-blue-400" />
              <span>Girar (R) · {rotationStep * 90}°</span>
            </button>

            <button
              type="button"
              onClick={onToggleDemolish}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap ${
                demolishMode
                  ? 'bg-red-600 border-red-400 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Demolir</span>
            </button>

            {sim.machineCount > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-red-300 text-xs whitespace-nowrap"
              >
                Limpar Tudo
              </button>
            )}
          </div>

          <div className="text-xs text-slate-300 truncate max-w-xs sm:max-w-md">
            {demolishMode
              ? 'Modo Demolir: clique em uma máquina 3D para remover'
              : selectedMachine
              ? `Construindo: #${selectedMachine.code} ${selectedMachine.name} (${selectedMachine.cost} Cr) — Clique no terreno`
              : 'Selecione uma máquina ou tubo abaixo para construir no terreno vazio'}
          </div>
        </div>

        {catalogOpen && (
          <div className="p-3 space-y-2.5">
            {/* Categories + Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto pb-1">
                {INDUSTRY_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      category === cat.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-56 shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar tubo, ferrujo, ferro..."
                  className="w-full pl-8 pr-2.5 py-1.5 bg-[#07090F] border border-slate-800 focus:border-blue-500 rounded-lg text-xs text-white outline-none"
                />
              </div>
            </div>

            {/* Horizontal Scrollable Machine Cards (300 items) */}
            <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
              {filteredMachines.map((m) => {
                const isSelected = !demolishMode && selectedMachine?.id === m.id;
                const canAfford = sim.credits >= m.cost;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMachine(isSelected ? null : m)}
                    className={`w-44 shrink-0 p-2.5 rounded-xl border text-left flex flex-col justify-between gap-1.5 transition-colors ${
                      isSelected
                        ? 'bg-blue-600/20 border-blue-500 text-white'
                        : 'bg-[#07090F] border-slate-800 hover:border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: m.accentHex }}
                      />
                      <span className="text-[10px] font-mono tabular-nums text-slate-400">
                        #{m.code} · {m.cost} Cr
                      </span>
                    </div>
                    <p className="text-xs font-semibold leading-tight line-clamp-2">{m.name}</p>
                    <div className="text-[10px] text-slate-400 font-mono tabular-nums truncate">
                      {m.waterDelta !== 0 ? `Ag:${m.waterDelta > 0 ? '+' : ''}${m.waterDelta} ` : ''}
                      {m.powerDelta !== 0 ? `En:${m.powerDelta > 0 ? '+' : ''}${m.powerDelta} ` : ''}
                      {m.oilDelta !== 0 ? `Ol:${m.oilDelta > 0 ? '+' : ''}${m.oilDelta} ` : ''}
                      {m.gasolineDelta !== 0 ? `Ga:${m.gasolineDelta > 0 ? '+' : ''}${m.gasolineDelta} ` : ''}
                      {m.chemicalDelta !== 0 ? `Qu:${m.chemicalDelta > 0 ? '+' : ''}${m.chemicalDelta} ` : ''}
                      {m.productDelta > 0 ? `Pr:+${m.productDelta}` : ''}
                    </div>
                    {!canAfford && (
                      <span className="text-[10px] text-red-400">Créditos insuficientes</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </>
  );
};
