import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Heart,
  MessageSquare,
  MoreVertical,
  Pause,
  Play,
  Plus,
  Send,
  Share2,
  ThumbsUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameDefinition, ShortVideoItem } from '../types/rocorp';
import { moderateChatMessage } from '../utils/chatModeration';

interface ShortsFeedProps {
  shorts: ShortVideoItem[];
  games: GameDefinition[];
  username: string;
  likedShortIds: string[];
  savedShortIds: string[];
  onToggleLike: (shortId: string) => void;
  onToggleSave: (shortId: string) => void;
  onShareShort: (shortId: string) => void;
  onAddComment: (shortId: string, text: string) => void;
  onCreateShort: (item: ShortVideoItem) => void;
  onPlayGame: (game: GameDefinition) => void;
}

export const ShortsFeed: React.FC<ShortsFeedProps> = ({
  shorts,
  games,
  username,
  likedShortIds,
  savedShortIds,
  onToggleLike,
  onToggleSave,
  onShareShort,
  onAddComment,
  onCreateShort,
  onPlayGame,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 1.5>(1);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [modNotice, setModNotice] = useState('');
  const [shareToast, setShareToast] = useState('');

  // New Short form state
  const [newGameId, setNewGameId] = useState(games[0]?.id ?? 'myindustry');
  const [newCaption, setNewCaption] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef<number>(0);
  const [progressPct, setProgressPct] = useState(0);

  const safeIdx = Math.max(0, Math.min(activeIdx, Math.max(0, shorts.length - 1)));
  const current = shorts[safeIdx];
  const matchedGame = games.find((g) => g.id === current?.gameId) ?? games[0];

  useEffect(() => {
    progressRef.current = 0;
    setProgressPct(0);
    setMoreMenuOpen(false);
  }, [safeIdx]);

  // Keyboard navigation Up/Down
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }
      if (e.code === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(shorts.length - 1, i + 1));
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.code === 'Space') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shorts.length]);

  // Real-time procedural 9:16 low-poly gameplay reel canvas
  useEffect(() => {
    if (!current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let time = 0;
    let last = performance.now();

    const drawReel = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!paused) {
        time += dt * playbackSpeed;
        progressRef.current = (progressRef.current + (dt * playbackSpeed) / current.durationSec) % 1;
        setProgressPct(Math.round(progressRef.current * 100));
      }

      const w = canvas.width;
      const h = canvas.height;

      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, current.biome === 'cyber_night' || current.biome === 'dark_forest' ? '#090E1A' : '#1E3A8A');
      sky.addColorStop(0.55, current.secondaryHex);
      sky.addColorStop(1, '#0F172A');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Sun or Moon
      ctx.fillStyle = current.biome === 'cyber_night' ? '#E2E8F0' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(w * 0.78, h * 0.16, 26, 0, Math.PI * 2);
      ctx.fill();

      // Parallax Low-poly Mountains
      ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
      for (let m = 0; m < 5; m++) {
        const mx = ((m * 130 - time * 24) % (w + 160)) - 80;
        const mh = 110 + (m % 3) * 38;
        ctx.beginPath();
        ctx.moveTo(mx, h * 0.64);
        ctx.lineTo(mx + 85, h * 0.64 - mh);
        ctx.lineTo(mx + 170, h * 0.64);
        ctx.closePath();
        ctx.fill();
      }

      // Ground terrain band
      ctx.fillStyle = current.biome === 'swiss_market' ? '#CBD5E1' : '#15803D';
      ctx.fillRect(0, h * 0.64, w, h * 0.36);

      // Scrolling voxel grid / market tiles / conveyor lines
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      const step = 44;
      const offset = (time * 90) % step;
      for (let gx = -step; gx < w + step; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx - offset, h * 0.64);
        ctx.lineTo(gx - offset - 35, h);
        ctx.stroke();
      }

      // Biome-specific Low-Poly props moving smoothly
      for (let p = 0; p < 4; p++) {
        const px = ((p * 125 - time * 85) % (w + 100)) + (p * 125 - time * 85 < -60 ? w + 100 : 0);
        const py = h * 0.66 + (p % 2) * 28;
        ctx.fillStyle = p % 2 === 0 ? current.accentHex : '#FACC15';
        ctx.fillRect(px, py - 42, 34, 42);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(px + 4, py - 38, 26, 10);
      }

      // Animated Block Humanoid Runner + Buddy Bot
      const drawBlockRunner = (rx: number, ry: number, shirtColor: string, phase: number) => {
        const bob = Math.abs(Math.sin(phase * 6)) * 6;
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(rx, ry + 6, 18, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Legs
        const legSwing = Math.sin(phase * 6) * 8;
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(rx - 10, ry - 26 + legSwing * 0.3, 8, 26);
        ctx.fillRect(rx + 2, ry - 26 - legSwing * 0.3, 8, 26);
        // Torso
        ctx.fillStyle = shirtColor;
        ctx.fillRect(rx - 13, ry - 58 - bob, 26, 32);
        // Head
        ctx.fillStyle = '#F3C6A5';
        ctx.fillRect(rx - 10, ry - 80 - bob, 20, 20);
        // Cap
        ctx.fillStyle = current.accentHex;
        ctx.fillRect(rx - 11, ry - 84 - bob, 22, 6);
      };

      drawBlockRunner(w * 0.36, h * 0.78, '#2563EB', time);
      drawBlockRunner(w * 0.62, h * 0.74, '#10B981', time + 1.4);

      // Floating collectible coins
      for (let c = 0; c < 3; c++) {
        const cx = ((w * 0.25 + c * 90 - time * 60) % w + w) % w;
        const cy = h * 0.56 + Math.sin(time * 4 + c) * 8;
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      raf = requestAnimationFrame(drawReel);
    };

    raf = requestAnimationFrame(drawReel);
    return () => cancelAnimationFrame(raf);
  }, [current, paused, playbackSpeed]);

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = commentInput.trim();
    if (!raw || !current) return;
    const mod = moderateChatMessage(raw);
    onAddComment(current.id, mod.sanitized);
    setCommentInput('');
    if (mod.flagged && mod.botWarning) {
      setModNotice(mod.botWarning);
    } else {
      setModNotice('');
    }
  };

  const handlePublishShort = (e: React.FormEvent) => {
    e.preventDefault();
    const targetGame = games.find((g) => g.id === newGameId) ?? games[0];
    if (!targetGame) return;
    const cleanCaption = moderateChatMessage(
      newCaption.trim() || `Gameplay incrível em ${targetGame.title} no ROCOrp!`
    ).sanitized;

    const item: ShortVideoItem = {
      id: `short-${Date.now()}`,
      gameId: targetGame.id,
      gameTitle: targetGame.title,
      creator: username,
      caption: cleanCaption,
      biome: targetGame.biome,
      accentHex: targetGame.iconPreset.primaryHex,
      secondaryHex: targetGame.iconPreset.secondaryHex,
      likes: 1,
      saves: 0,
      shares: 0,
      views: 1,
      durationSec: 15,
      comments: [],
    };
    onCreateShort(item);
    setNewCaption('');
    setCreateOpen(false);
    setActiveIdx(0);
  };

  if (!current) return null;
  const isLiked = likedShortIds.includes(current.id);
  const isSaved = savedShortIds.includes(current.id);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-white">Vídeos Curtos ROCOrp</h1>
          <p className="text-xs text-slate-400">
            Clipes verticais dos mundos 3D com curtidas, comentários moderados, compartilhamento e acesso direto ao jogo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Publicar Vídeo Curto</span>
        </button>
      </div>

      {/* Centered YouTube Shorts / TikTok Desktop Layout */}
      <div className="flex flex-col lg:flex-row items-center justify-center gap-6 py-2">
        {/* Main 9:16 Vertical Reel Player */}
        <div
          className="relative w-full max-w-[360px] aspect-[9/16] bg-black rounded-2xl overflow-hidden border border-slate-800 shadow-2xl select-none"
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > 25) {
              if (e.deltaY > 0) setActiveIdx((i) => Math.min(shorts.length - 1, i + 1));
              else setActiveIdx((i) => Math.max(0, i - 1));
            }
          }}
        >
          <canvas
            ref={canvasRef}
            width={360}
            height={640}
            onClick={() => setPaused((p) => !p)}
            className="w-full h-full block cursor-pointer"
          />

          {/* Bottom contrast gradient scrim */}
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none" />

          {/* Top Controls inside Reel */}
          <div className="absolute top-3 inset-x-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Reproduzir' : 'Pausar'}
                className="p-2 rounded-full bg-black/55 text-white hover:bg-black/80"
              >
                {paused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Ativar áudio' : 'Silenciar'}
                className="p-2 rounded-full bg-black/55 text-white hover:bg-black/80"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>

            <span className="px-2.5 py-1 rounded-md bg-black/55 text-[11px] font-mono tabular-nums text-slate-200">
              {safeIdx + 1}/{shorts.length} · {playbackSpeed}x
            </span>
          </div>

          {/* Center pause indicator */}
          {paused && (
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="absolute inset-0 flex items-center justify-center bg-black/25"
            >
              <span className="w-14 h-14 rounded-full bg-black/70 text-white flex items-center justify-center">
                <Play className="w-6 h-6 fill-current ml-0.5" />
              </span>
            </button>
          )}

          {/* Bottom-left Creator, Caption & Direct Play CTA */}
          <div className="absolute bottom-4 left-3.5 right-16 space-y-2.5">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-white">
                @{current.creator} · <span className="text-slate-300 font-normal">{current.views.toLocaleString('pt-BR')} visualizações</span>
              </p>
              <p className="text-xs text-slate-100 leading-snug line-clamp-3">{current.caption}</p>
            </div>

            {matchedGame && (
              <button
                type="button"
                onClick={() => onPlayGame(matchedGame)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Jogar {matchedGame.title}</span>
              </button>
            )}
          </div>

          {/* Right Vertical Action Bar (Curtir, Comentar, Compartilhar, Salvar, Mais Opções) */}
          <div className="absolute right-2.5 bottom-5 flex flex-col items-center gap-3.5">
            <button
              type="button"
              onClick={() => onToggleLike(current.id)}
              className="flex flex-col items-center gap-1 text-white group"
            >
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                  isLiked ? 'bg-rose-600 text-white' : 'bg-black/60 hover:bg-black/80 text-white'
                }`}
              >
                <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
              </span>
              <span className="text-[11px] font-mono tabular-nums">{current.likes.toLocaleString('pt-BR')}</span>
            </button>

            <button
              type="button"
              onClick={() => setCommentsOpen((o) => !o)}
              className="flex flex-col items-center gap-1 text-white"
            >
              <span className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center">
                <MessageSquare className="w-5 h-5" />
              </span>
              <span className="text-[11px] font-mono tabular-nums">{current.comments.length}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(current.id)}
              className="flex flex-col items-center gap-1 text-white"
            >
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                  isSaved ? 'bg-amber-500 text-slate-950' : 'bg-black/60 hover:bg-black/80 text-white'
                }`}
              >
                <Bookmark className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} />
              </span>
              <span className="text-[11px] font-mono tabular-nums">{current.saves}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onShareShort(current.id);
                setShareToast(`Link de "${current.gameTitle}" copiado para compartilhar!`);
                setTimeout(() => setShareToast(''), 2500);
              }}
              className="flex flex-col items-center gap-1 text-white"
            >
              <span className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center">
                <Share2 className="w-5 h-5" />
              </span>
              <span className="text-[11px] font-mono tabular-nums">{current.shares}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((m) => !m)}
                aria-label="Mais opções"
                className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center"
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              {moreMenuOpen && (
                <div className="absolute bottom-12 right-0 w-44 bg-[#0F1420] border border-slate-700 rounded-xl p-1.5 shadow-xl text-xs space-y-1 z-20">
                  <button
                    type="button"
                    onClick={() => {
                      setPlaybackSpeed((s) => (s === 1 ? 1.5 : 1));
                      setMoreMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800"
                  >
                    Velocidade: {playbackSpeed === 1 ? 'Mudar para 1.5x' : 'Voltar para 1.0x'}
                  </button>
                  {matchedGame && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onPlayGame(matchedGame);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800"
                    >
                      Abrir mapa 3D agora
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShareToast('Clipe verificado e seguro para menores no ROCOrp.');
                      setMoreMenuOpen(false);
                      setTimeout(() => setShareToast(''), 2500);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800"
                  >
                    Segurança IRLA ({matchedGame?.irla ?? 'Livre'})
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Progress Scrubber */}
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
            <div className="h-full bg-rose-500 transition-all duration-150" style={{ width: `${progressPct}%` }} />
          </div>

          {shareToast && (
            <div className="absolute top-14 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-slate-900/95 border border-slate-700 text-[11px] text-white whitespace-nowrap z-20">
              {shareToast}
            </div>
          )}
        </div>

        {/* Up / Down Feed Controls + Live Comments Drawer Side Panel on Desktop */}
        <div className="flex flex-col gap-4 w-full max-w-sm">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
              className="flex-1 py-2.5 px-4 bg-[#0F1420] hover:bg-slate-800 disabled:opacity-40 border border-slate-800 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-2"
            >
              <ChevronUp className="w-4 h-4" />
              <span>Vídeo Anterior</span>
            </button>
            <button
              type="button"
              disabled={safeIdx >= shorts.length - 1}
              onClick={() => setActiveIdx((i) => Math.min(shorts.length - 1, i + 1))}
              className="flex-1 py-2.5 px-4 bg-[#0F1420] hover:bg-slate-800 disabled:opacity-40 border border-slate-800 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-2"
            >
              <ChevronDown className="w-4 h-4" />
              <span>Próximo Vídeo</span>
            </button>
          </div>

          {/* Comments & Reel Playlist Panel */}
          <div className="bg-[#0F1420] border border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-white">
                Comentários do Clipe ({current.comments.length})
              </h2>
              <button
                type="button"
                onClick={() => setCommentsOpen((o) => !o)}
                className="text-xs text-blue-400 hover:underline"
              >
                {commentsOpen ? 'Recolher' : 'Expandir'}
              </button>
            </div>

            <form onSubmit={handlePostComment} className="flex gap-2">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Comentar no vídeo curto..."
                className="flex-1 px-3 py-2 bg-[#07090F] border border-slate-800 focus:border-blue-500 rounded-xl text-xs text-white outline-none"
              />
              <button
                type="submit"
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Enviar</span>
              </button>
            </form>

            {modNotice && (
              <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                {modNotice}
              </p>
            )}

            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {current.comments.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">
                  Seja o primeiro a comentar neste vídeo curto.
                </p>
              ) : (
                current.comments.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-[#07090F] border border-slate-800/80 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-semibold text-slate-200">{c.author}</span>
                      <span>{c.createdAt}</span>
                    </div>
                    <p className="text-xs text-slate-300">{c.text}</p>
                  </div>
                ))
              )}
            </div>

            {/* Quick Short Selector List */}
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <p className="text-xs font-semibold text-slate-300">Fila de Vídeos Curtos</p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {shorts.map((sh, idx) => (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between text-xs transition-colors ${
                      idx === safeIdx
                        ? 'bg-blue-600/20 border-blue-500 text-white'
                        : 'bg-[#07090F] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span className="truncate font-medium">{sh.gameTitle}</span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 shrink-0 ml-2 tabular-nums">
                      <ThumbsUp className="w-3 h-3" />
                      {sh.likes}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Create Short Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#0F1420] border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-bold text-white">Publicar Vídeo Curto</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handlePublishShort} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Jogo Gravado</label>
                <select
                  value={newGameId}
                  onChange={(e) => setNewGameId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#07090F] border border-slate-800 rounded-xl text-xs text-white outline-none"
                >
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} (IRLA {g.irla})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Descrição do Clipe</label>
                <textarea
                  rows={3}
                  value={newCaption}
                  onChange={(e) => setNewCaption(e.target.value)}
                  placeholder="Ex: Construí toda a fábrica no MyIndustry em 2 minutos!"
                  className="w-full px-3 py-2 bg-[#07090F] border border-slate-800 rounded-xl text-xs text-white outline-none resize-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl"
              >
                Publicar no Feed de Vídeos Curtos
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
