import React, { useEffect, useState } from 'react';
import { ROCOrpLogo } from './RBMLLogo';
import { GameDefinition } from '../types/rocorp';
import { GameIconArt } from './GameIconArt';

interface StartupLoadingProps {
  onComplete: () => void;
}

export const StartupLoadingScreen: React.FC<StartupLoadingProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 2200;
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(100, ((now - start) / duration) * 100);
      setProgress(p);
      if (p < 100) {
        raf = requestAnimationFrame(tick);
      } else {
        setTimeout(onComplete, 180);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-50 bg-[#04060B] flex flex-col items-center justify-center overflow-hidden">
      {/* Electric blue flowing harmonic waves matching the ROCOrp splash screenshot */}
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-full h-[52vh] pointer-events-none opacity-85"
      >
        <defs>
          <linearGradient id="rocorpWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="35%" stopColor="#1D4ED8" />
            <stop offset="70%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
        </defs>
        {Array.from({ length: 12 }).map((_, i) => {
          const offset = i * 11;
          return (
            <path
              key={i}
              d={`M 0 ${240 + offset} C 320 ${110 + offset}, 640 ${340 + offset}, 960 ${230 + offset} C 1180 ${155 + offset}, 1340 ${70 + offset * 0.6}, 1440 ${20 + offset * 0.4}`}
              fill="none"
              stroke="url(#rocorpWaveGrad)"
              strokeWidth="1.35"
              opacity={0.22 + i * 0.055}
            />
          );
        })}
      </svg>

      <div className="relative z-10 flex flex-col items-center gap-8 px-6">
        <ROCOrpLogo size="lg" />

        <div className="w-72 sm:w-80 flex flex-col items-center gap-2.5">
          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
            <div
              className="h-full bg-blue-600 transition-transform duration-75 origin-left"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="w-full flex items-center justify-between text-xs text-slate-400 tabular-nums">
            <span>Inicializando plataforma 3D</span>
            <span>{Math.round(progress)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};

interface GameLoadingProps {
  game: GameDefinition;
  serverName: string;
  onReady: () => void;
  onCancel: () => void;
}

export const GameLoadingScreen: React.FC<GameLoadingProps> = ({
  game,
  serverName,
  onReady,
  onCancel,
}) => {
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('Conectando ao servidor 3D...');

  useEffect(() => {
    const start = performance.now();
    const duration = 1650;
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(100, ((now - start) / duration) * 100);
      setProgress(p);
      if (p < 35) setStageLabel('Carregando texturas e geometria low-poly...');
      else if (p < 70) setStageLabel('Sincronizando skybox, vento e áudio...');
      else if (p < 95) setStageLabel('Posicionando avatar humanoide no mapa...');
      else setStageLabel('Entrando no modo de jogo direto...');

      if (p < 100) {
        raf = requestAnimationFrame(tick);
      } else {
        setTimeout(onReady, 140);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [onReady]);

  return (
    <div className="fixed inset-0 z-50 bg-[#07090F] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-lg bg-[#0F1420] border border-slate-800/90 rounded-2xl p-6 sm:p-8 flex flex-col items-center text-center gap-6">
        <div className="w-28 h-28 rounded-xl overflow-hidden border border-slate-700/80 shrink-0">
          <GameIconArt game={game} className="w-full h-full" />
        </div>

        <div className="space-y-2">
          <p className="text-xs text-slate-400">
            {game.creator} · Classificação IRLA {game.irla} · {serverName}
          </p>
          <h2 className="text-2xl font-display font-bold text-white text-balance">{game.title}</h2>
          <p className="text-sm text-slate-300 max-w-md mx-auto">{game.objectiveText}</p>
        </div>

        <div className="w-full space-y-2">
          <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
            <div
              className="h-full bg-blue-600 transition-all duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
            <span>{stageLabel}</span>
            <span>{Math.round(progress)}%</span>
          </div>
        </div>

        <button
          onClick={onCancel}
          className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Cancelar entrada
        </button>
      </div>
    </div>
  );
};
