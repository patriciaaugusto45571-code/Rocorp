import React, { useEffect, useState } from 'react';
import { Coins, SkipForward, Tv, CheckCircle2 } from 'lucide-react';

interface GoogleAdModalProps {
  onReward: (coins: number) => void;
  onClose: () => void;
}

export const GoogleAdModal: React.FC<GoogleAdModalProps> = ({ onReward, onClose }) => {
  const totalSeconds = 12;
  const [elapsed, setElapsed] = useState(0);
  const [claimed, setClaimed] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev >= totalSeconds) {
          window.clearInterval(timer);
          return totalSeconds;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const canSkipWithoutReward = elapsed >= 4 && elapsed < totalSeconds;
  const finished = elapsed >= totalSeconds;
  const remaining = Math.max(0, totalSeconds - elapsed);

  const handleClaim = () => {
    if (!finished || claimed) return;
    setClaimed(true);
    onReward(50);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#0F1420] border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Tv className="w-4 h-4 text-blue-400" />
            <span>Google Ads · Vídeo Premiado</span>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {finished ? 'Recompensa liberada' : `Restam ${remaining}s`}
          </span>
        </div>

        {/* Simulated interactive ad showcase */}
        <div className="p-6 bg-gradient-to-br from-[#0B1120] via-[#111C35] to-[#091122] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-blue-400">Anúncio Patrocinado</p>
              <h3 className="text-xl font-display font-bold text-white">
                Alpine Gear — Equipamentos 3D para Aventureiros
              </h3>
              <p className="text-sm text-slate-300 max-w-md">
                Assista até o final para receber +50 RoCoins na sua carteira ROCOrp, ou pule após 4 segundos sem recompensa.
              </p>
            </div>
            <div className="shrink-0 px-4 py-3 rounded-xl bg-slate-900/90 border border-slate-700 text-center">
              <div className="flex items-center justify-center gap-1.5 text-amber-400 font-display font-bold text-lg tabular-nums">
                <Coins className="w-5 h-5" />
                <span>+50</span>
              </div>
              <span className="text-xs text-slate-400">RoCoins</span>
            </div>
          </div>

          <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
            <div
              className="h-full bg-blue-500 transition-all duration-500"
              style={{ width: `${(elapsed / totalSeconds) * 100}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={elapsed < 4 && !finished}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                canSkipWithoutReward
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : finished
                  ? 'border-slate-800 text-slate-500'
                  : 'border-slate-800 text-slate-500 opacity-60 cursor-not-allowed'
              }`}
            >
              <SkipForward className="w-4 h-4" />
              {elapsed < 4 ? `Pular disponível em ${4 - elapsed}s` : 'Pular sem recompensa'}
            </button>

            <button
              type="button"
              onClick={handleClaim}
              disabled={!finished}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                finished
                  ? 'bg-blue-600 hover:bg-blue-500 text-white'
                  : 'bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {finished ? 'Resgatar +50 RoCoins' : `Assistindo (${remaining}s)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
