import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Maximize2,
  Pause,
  Play,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface GoogleAdModalProps {
  onReward: (coins: number) => void;
  onClose: () => void;
  contextGameTitle?: string;
  rewardCoins?: number;
  skipLabel?: string;
}

const ROCORP_AD_VIDEO_URL = '/assets/aistudio/An_ncio_do_jogo_Rocorp_996dddf1.mp4';

export const GoogleAdModal: React.FC<GoogleAdModalProps> = ({
  onReward,
  onClose,
  contextGameTitle,
  rewardCoins = 50,
  skipLabel,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [duration, setDuration] = useState<number>(10);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [paused, setPaused] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [finished, setFinished] = useState<boolean>(false);
  const [claimed, setClaimed] = useState<boolean>(false);
  const [videoReady, setVideoReady] = useState<boolean>(false);

  const skipUnlockSecond = 4;

  // Attempt immediate playback when modal opens; retry muted if browser blocks unmuted autoplay
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    video.muted = false;
    video
      .play()
      .then(() => {
        setMuted(false);
        setPaused(false);
      })
      .catch(() => {
        video.muted = true;
        setMuted(true);
        video.play().catch(() => {
          setPaused(true);
        });
      });
  }, []);

  // Fallback progression timer if video metadata/playback is stalled in headless environments
  useEffect(() => {
    if (paused || finished) return;
    const timer = window.setInterval(() => {
      const v = videoRef.current;
      if (v && !v.paused && v.duration && !Number.isNaN(v.duration)) {
        setDuration(v.duration);
        setCurrentTime(v.currentTime);
        if (v.currentTime >= v.duration - 0.1) {
          setFinished(true);
        }
      } else {
        setCurrentTime((prev) => {
          const next = prev + 0.25;
          if (next >= duration) {
            setFinished(true);
            return duration;
          }
          return next;
        });
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [paused, finished, duration]);

  const canSkipWithoutReward = currentTime >= skipUnlockSecond && !finished;
  const remaining = Math.max(0, Math.ceil(duration - currentTime));
  const progressPct = finished ? 100 : Math.min(100, (currentTime / Math.max(1, duration)) * 100);

  const handleTogglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      if (finished) {
        v.currentTime = 0;
        setFinished(false);
      }
      v.play().catch(() => {});
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

  const handleToggleMute = () => {
    const v = videoRef.current;
    const next = !muted;
    setMuted(next);
    if (v) v.muted = next;
  };

  const handleClaim = () => {
    if (!finished || claimed) return;
    setClaimed(true);
    onReward(rewardCoins);
    onClose();
  };

  const handleWatchAllFocus = () => {
    const v = videoRef.current;
    if (v && v.paused && !finished) {
      v.play().catch(() => {});
      setPaused(false);
    }
    if (v && muted) {
      v.muted = false;
      setMuted(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col select-none">
      {/* Fullscreen Video Layer */}
      <div className="relative flex-1 w-full h-full overflow-hidden bg-black flex items-center justify-center">
        <video
          ref={videoRef}
          src={ROCORP_AD_VIDEO_URL}
          playsInline
          preload="auto"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            if (v.duration && !Number.isNaN(v.duration)) {
              setDuration(v.duration);
            }
            setVideoReady(true);
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            setCurrentTime(v.currentTime);
            if (v.duration && !Number.isNaN(v.duration)) {
              setDuration(v.duration);
            }
          }}
          onEnded={() => {
            setCurrentTime(duration);
            setFinished(true);
            setPaused(true);
          }}
          className="w-full h-full object-contain bg-black"
        />

        {/* Top & Bottom subtle readability scrims */}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/85 via-black/45 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/90 via-black/55 to-transparent pointer-events-none" />

        {/* Top Fullscreen Ad Header */}
        <div className="absolute top-0 inset-x-0 px-5 py-4 flex flex-wrap items-center justify-between gap-3 z-10">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-md bg-[#FACC15] text-slate-950 font-bold text-xs tracking-wide">
              Google Ads · ROCOrp
            </span>
            <div>
              <p className="text-sm font-display font-bold text-white">
                {contextGameTitle
                  ? `Anúncio Patrocinado · ${contextGameTitle}`
                  : 'Anúncio Oficial ROCOrp em Tela Cheia'}
              </p>
              <p className="text-xs text-slate-300">
                Assista ao vídeo completo para ganhar +{rewardCoins} RoCoins ou pule sem recompensa.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/65 border border-white/15 text-xs text-amber-300 font-semibold">
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Tela Cheia</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar anúncio"
              className="p-2 rounded-lg bg-black/70 hover:bg-slate-800 border border-white/20 text-slate-200 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Play overlay when paused before finishing */}
        {paused && !finished && (
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label="Reproduzir anúncio"
            className="absolute z-10 w-20 h-20 rounded-full bg-blue-600/90 hover:bg-blue-500 text-white flex items-center justify-center shadow-2xl border border-white/30 transition-transform hover:scale-105"
          >
            <Play className="w-9 h-9 fill-current ml-1" />
          </button>
        )}

        {/* Right-side Floating YouTube-style Action Pill (Pular / Assistir Todo / Resgatar) */}
        <div className="absolute right-5 bottom-24 z-10 flex flex-col sm:flex-row items-end sm:items-center gap-2.5">
          {!finished && (
            <button
              type="button"
              onClick={handleWatchAllFocus}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400/95 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-lg transition-colors"
            >
              <Coins className="w-4 h-4" />
              <span>
                {muted
                  ? 'Assistir todo com som (+50 RoCoins)'
                  : `Assistindo para ganhar +${rewardCoins} RoCoins (${remaining}s)`}
              </span>
            </button>
          )}

          {finished ? (
            <button
              type="button"
              onClick={handleClaim}
              className="inline-flex items-center gap-2 px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm rounded-xl shadow-xl transition-colors"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>
                {contextGameTitle
                  ? `Resgatar +${rewardCoins} RoCoins e Jogar`
                  : `Resgatar +${rewardCoins} RoCoins`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!canSkipWithoutReward}
              onClick={onClose}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold border rounded-xl transition-colors ${
                canSkipWithoutReward
                  ? 'bg-black/85 hover:bg-slate-900 text-white border-white/50 cursor-pointer'
                  : 'bg-black/75 text-slate-300 border-white/20 cursor-not-allowed'
              }`}
            >
              <span>
                {canSkipWithoutReward
                  ? skipLabel || 'Pular anúncio (sem RoCoins)'
                  : `Pular em ${Math.max(1, Math.ceil(skipUnlockSecond - currentTime))}s`}
              </span>
              <SkipForward className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Bottom Scrubber & Video Controls */}
        <div className="absolute inset-x-0 bottom-0 px-5 pb-4 pt-3 z-10 space-y-3">
          <div className="w-full h-1.5 bg-white/25 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#FACC15] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={paused ? 'Continuar anúncio' : 'Pausar anúncio'}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
              >
                {paused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Ativar áudio' : 'Silenciar anúncio'}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
              >
                {muted ? <VolumeX className="w-4 h-4 text-amber-300" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <span className="font-mono tabular-nums text-xs text-slate-200">
                <span className="text-[#FACC15] font-bold">Anúncio ROCOrp</span> ·{' '}
                {videoReady ? `${Math.floor(currentTime)}s / ${Math.ceil(duration)}s` : `${remaining}s restantes`}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-200">
              <Coins className="w-4 h-4 text-[#FACC15]" />
              <span>
                {finished
                  ? `Anúncio completo! Clique para resgatar +${rewardCoins} RoCoins.`
                  : `Assista até o final para receber +${rewardCoins} RoCoins`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
