import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Film,
  Image as ImageIcon,
  Layers,
  Mic,
  Move,
  Music,
  Palette,
  Pause,
  Play,
  Redo2,
  RotateCw,
  Search,
  Sparkles,
  Sticker,
  Trash2,
  Type as TypeIcon,
  Undo2,
  Upload,
  Volume2,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  MovieAnimationPreset,
  MovieClipItem,
  MovieProject,
  MovieTexturePattern,
  MovieVoiceStyle,
} from '../types/rocorp';
import { SEARCHABLE_MEDIA_CATALOG, STICKER_PRESETS } from '../data/cinemaMovies';
import { renderMovieFrameToContext } from '../three/cinemaTheaterBuilder';
import { soundEngine } from '../audio/soundEngine';
import { MOVIE_VOICE_STYLES, speakMovieText, stopMovieSpeech } from '../audio/speechVoices';

interface MovieEditorModalProps {
  initialMovie: MovieProject;
  username: string;
  onPublishMovie: (movie: MovieProject, projectOnCinemaTv: boolean) => void;
  onClose: () => void;
}

const TEXTURE_OPTIONS: { id: MovieTexturePattern; label: string }[] = [
  { id: 'liso', label: 'Liso' },
  { id: 'grade', label: 'Grade' },
  { id: 'listras', label: 'Listras' },
  { id: 'estrelas', label: 'Estrelas' },
  { id: 'cinema', label: 'Cinema' },
  { id: 'xadrez', label: 'Xadrez' },
];

const ANIMATION_OPTIONS: { id: MovieAnimationPreset; label: string }[] = [
  { id: 'parado', label: 'Parado' },
  { id: 'deslizar', label: 'Deslizar' },
  { id: 'pulsar', label: 'Pulsar' },
  { id: 'girar', label: 'Girar' },
  { id: 'quicar', label: 'Quicar' },
  { id: 'flutuar', label: 'Flutuar' },
];

const AUDIO_PRESETS = [
  { id: 'aplausos', label: 'Aplausos do Cinema' },
  { id: 'vitoria', label: 'Fanfarra de Vitória' },
  { id: 'explosao', label: 'Impacto Dramático' },
  { id: 'trovao', label: 'Trovão de Terror' },
  { id: 'sino', label: 'Sino Clássico' },
];

export const MovieEditorModal: React.FC<MovieEditorModalProps> = ({
  initialMovie,
  username,
  onPublishMovie,
  onClose,
}) => {
  const [movie, setMovie] = useState<MovieProject>(() => ({
    ...initialMovie,
    creator: initialMovie.creator || username,
  }));
  const [past, setPast] = useState<MovieProject[]>([]);
  const [future, setFuture] = useState<MovieProject[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(
    initialMovie.clips[0]?.id ?? null
  );

  // Playback
  const [playTime, setPlayTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const triggeredAudioRef = useRef<Set<string>>(new Set());

  // Sub-panels
  const [mediaSearchOpen, setMediaSearchOpen] = useState<boolean>(false);
  const [mediaQuery, setMediaQuery] = useState<string>('');
  const [customUrlInput, setCustomUrlInput] = useState<string>('');
  const [publishOpen, setPublishOpen] = useState<boolean>(false);

  // Publish form fields
  const [pubTitle, setPubTitle] = useState<string>(initialMovie.title);
  const [pubDesc, setPubDesc] = useState<string>(initialMovie.description);
  const [pubTags, setPubTags] = useState<string>(initialMovie.tags.join(', '));
  const [pubCollabs, setPubCollabs] = useState<string>(initialMovie.collaborators.join(', '));
  const [pubVisibility, setPubVisibility] = useState<'publico' | 'privado'>(initialMovie.visibility);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const draggingClipRef = useRef<boolean>(false);

  const commitChange = useCallback((updater: (prev: MovieProject) => MovieProject) => {
    setMovie((prev) => {
      const next = updater(prev);
      setPast((p) => [...p.slice(-24), prev]);
      setFuture([]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setFuture((f) => [movie, ...f]);
      setMovie(previous);
      soundEngine.playEditorSfx('undo');
      return p.slice(0, -1);
    });
  }, [movie]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const nextState = f[0];
      setPast((p) => [...p, movie]);
      setMovie(nextState);
      soundEngine.playEditorSfx('redo');
      return f.slice(1);
    });
  }, [movie]);

  // Keyboard Undo / Redo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo]);

  // Preload external image URLs used in movie clips
  useEffect(() => {
    const urls: string[] = [];
    if (movie.backgroundMediaUrl) urls.push(movie.backgroundMediaUrl);
    movie.clips.forEach((c) => {
      if (c.mediaUrl && !c.mediaUrl.startsWith('rocorp://') && !c.mediaUrl.endsWith('.mp4')) {
        urls.push(c.mediaUrl);
      }
    });
    urls.forEach((url) => {
      if (!imageCacheRef.current.has(url)) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = url;
        imageCacheRef.current.set(url, img);
      }
    });
  }, [movie.backgroundMediaUrl, movie.clips]);

  // Timeline Playback Loop + Timed Speech & Audio Effects
  useEffect(() => {
    if (!isPlaying) {
      triggeredAudioRef.current.clear();
      stopMovieSpeech();
      return;
    }
    const timer = window.setInterval(() => {
      setPlayTime((prev) => {
        const next = prev + 0.08;
        movie.clips.forEach((clip) => {
          if (
            next >= clip.startTime &&
            next <= clip.endTime &&
            !triggeredAudioRef.current.has(clip.id)
          ) {
            triggeredAudioRef.current.add(clip.id);
            if (clip.kind === 'speech' && clip.text) {
              speakMovieText(clip.text, clip.voiceStyle || 'sr_normal');
            } else if (clip.kind === 'music_sfx' && clip.audioPreset) {
              soundEngine.playMovieEffect(clip.audioPreset);
            }
          }
        });
        if (next >= movie.durationSec) {
          triggeredAudioRef.current.clear();
          return 0;
        }
        return next;
      });
    }, 80);
    return () => window.clearInterval(timer);
  }, [isPlaying, movie.clips, movie.durationSec]);

  // Render Live Preview Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderMovieFrameToContext(
      ctx,
      canvas.width,
      canvas.height,
      movie,
      playTime,
      imageCacheRef.current,
      selectedClipId
    );
  }, [movie, playTime, selectedClipId]);

  const selectedClip = useMemo(
    () => movie.clips.find((c) => c.id === selectedClipId) ?? null,
    [movie.clips, selectedClipId]
  );

  const filteredMedia = useMemo(() => {
    const q = mediaQuery.trim().toLowerCase();
    if (!q) return SEARCHABLE_MEDIA_CATALOG;
    return SEARCHABLE_MEDIA_CATALOG.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.includes(q))
    );
  }, [mediaQuery]);

  const updateSelectedClip = (
    patch: Partial<MovieClipItem>,
    sfx?: 'move' | 'scale' | 'rotate'
  ) => {
    if (!selectedClipId) return;
    if (sfx) soundEngine.playEditorSfx(sfx);
    commitChange((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === selectedClipId ? { ...c, ...patch } : c)),
    }));
  };

  const addClip = (clip: MovieClipItem) => {
    soundEngine.playEditorSfx('add');
    commitChange((prev) => ({
      ...prev,
      clips: [...prev.clips, clip],
    }));
    setSelectedClipId(clip.id);
    if (playTime < clip.startTime || playTime > clip.endTime) {
      setPlayTime(clip.startTime);
    }
  };

  const handleAddText = () => {
    addClip({
      id: `txt-${Date.now()}`,
      track: 'video',
      kind: 'text',
      label: 'Novo Texto',
      startTime: Math.max(0, Math.floor(playTime)),
      endTime: Math.min(movie.durationSec, Math.floor(playTime) + 5),
      x: 50,
      y: 45,
      scale: 1,
      rotation: 0,
      opacity: 1,
      colorHex: '#FFFFFF',
      text: 'CENA DO MEU FILME',
      animation: 'pulsar',
    });
  };

  const handleAddSticker = (stickerId = 'estrela', colorHex = '#FACC15', label = 'Adesivo') => {
    addClip({
      id: `stk-${Date.now()}`,
      track: 'adesivo',
      kind: 'sticker',
      label,
      startTime: Math.max(0, Math.floor(playTime)),
      endTime: Math.min(movie.durationSec, Math.floor(playTime) + 6),
      x: 32 + Math.round(Math.random() * 36),
      y: 35 + Math.round(Math.random() * 30),
      scale: 1.1,
      rotation: 0,
      opacity: 1,
      colorHex,
      stickerId,
      animation: 'flutuar',
    });
  };

  const handleAddSpeech = (voiceStyle: MovieVoiceStyle = 'robo') => {
    const start = Math.max(0, Math.floor(playTime));
    const end = Math.min(movie.durationSec, start + 5);
    const defaultText = 'Olá cinema do ROCOrp! Este filme ficou incrível!';
    addClip({
      id: `spk-${Date.now()}`,
      track: 'audio',
      kind: 'speech',
      label: 'Fala pelo Texto',
      startTime: start,
      endTime: end,
      x: 50,
      y: 82,
      scale: 1,
      rotation: 0,
      opacity: 1,
      colorHex: '#FCA5A5',
      text: defaultText,
      voiceStyle,
      animation: 'deslizar',
    });
    speakMovieText(defaultText, voiceStyle);
  };

  const handleAddAudioEffect = (presetId = 'aplausos', label = 'Aplausos do Cinema') => {
    const start = Math.max(0, Math.floor(playTime));
    addClip({
      id: `sfx-${Date.now()}`,
      track: 'audio',
      kind: 'music_sfx',
      label,
      startTime: start,
      endTime: Math.min(movie.durationSec, start + 3),
      x: 50,
      y: 50,
      scale: 1,
      rotation: 0,
      opacity: 1,
      colorHex: '#F87171',
      audioPreset: presetId,
      animation: 'parado',
    });
    soundEngine.playMovieEffect(presetId);
  };

  const handleDuplicateSelected = () => {
    if (!selectedClip) return;
    soundEngine.playEditorSfx('duplicate');
    const copy: MovieClipItem = {
      ...selectedClip,
      id: `dup-${Date.now()}`,
      label: `${selectedClip.label} (Cópia)`,
      x: Math.min(90, selectedClip.x + 6),
      y: Math.min(90, selectedClip.y + 6),
    };
    commitChange((prev) => ({
      ...prev,
      clips: [...prev.clips, copy],
    }));
    setSelectedClipId(copy.id);
  };

  const handleDeleteSelected = () => {
    if (!selectedClipId) return;
    soundEngine.playEditorSfx('delete');
    commitChange((prev) => ({
      ...prev,
      clips: prev.clips.filter((c) => c.id !== selectedClipId),
    }));
    setSelectedClipId(null);
  };

  // Drag selected clip on preview stage
  const updatePosFromCanvasPointer = (clientX: number, clientY: number) => {
    if (!canvasRef.current || !selectedClipId) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const px = Math.round(Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100)));
    const py = Math.round(Math.max(8, Math.min(92, ((clientY - rect.top) / rect.height) * 100)));
    setMovie((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === selectedClipId ? { ...c, x: px, y: py } : c)),
    }));
  };

  const handleConfirmPublish = (projectOnTv: boolean) => {
    const finalMovie: MovieProject = {
      ...movie,
      id: movie.id.startsWith('mov-user-') ? movie.id : `mov-user-${Date.now()}`,
      title: pubTitle.trim() || 'Filme Sem Título',
      description: pubDesc.trim() || 'Filme criado no cinema Faça Seu Filme do ROCOrp.',
      tags: pubTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      collaborators: pubCollabs
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      visibility: pubVisibility,
      creator: username,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    soundEngine.playCash();
    onPublishMovie(finalMovie, projectOnTv);
    setPublishOpen(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1E1F22] text-white flex flex-col select-none">
      {/* GRAY + LIGHT RED + WHITE TOP EDITOR TOOLBAR */}
      <header className="px-4 py-2.5 bg-[#2B2D31] border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-rose-400/20 border border-rose-400 flex items-center justify-center">
            <Film className="w-4 h-4 text-rose-300" />
          </div>
          <div>
            <h2 className="text-sm font-display font-bold text-white">
              Editor de Filme · {movie.title}
            </h2>
            <p className="text-[11px] text-rose-300">
              Cinza Profissional · Detalhes Vermelho Claro & Branco
            </p>
          </div>
        </div>

        {/* Creation & Undo/Redo Tool Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-assistant-id="editor-btn-texto"
            onClick={handleAddText}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#383A40] hover:bg-rose-400 hover:text-zinc-950 border border-white/15 text-xs font-semibold text-white transition-colors"
          >
            <TypeIcon className="w-3.5 h-3.5 text-rose-300" />
            <span>Texto</span>
          </button>

          <button
            type="button"
            data-assistant-id="editor-btn-adesivo"
            onClick={() => handleAddSticker('estrela', '#FACC15', 'Estrela Dourada')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#383A40] hover:bg-rose-400 hover:text-zinc-950 border border-white/15 text-xs font-semibold text-white transition-colors"
          >
            <Sticker className="w-3.5 h-3.5 text-rose-300" />
            <span>Adesivo</span>
          </button>

          <button
            type="button"
            data-assistant-id="editor-btn-fala"
            onClick={() => handleAddSpeech('robo')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#383A40] hover:bg-rose-400 hover:text-zinc-950 border border-white/15 text-xs font-semibold text-white transition-colors"
          >
            <Mic className="w-3.5 h-3.5 text-rose-300" />
            <span>Fala (Voz)</span>
          </button>

          <button
            type="button"
            data-assistant-id="editor-btn-musica"
            onClick={() => handleAddAudioEffect('aplausos', 'Aplausos do Cinema')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#383A40] hover:bg-rose-400 hover:text-zinc-950 border border-white/15 text-xs font-semibold text-white transition-colors"
          >
            <Music className="w-3.5 h-3.5 text-rose-300" />
            <span>Música / SFX</span>
          </button>

          <button
            type="button"
            data-assistant-id="editor-btn-pesquisar"
            onClick={() => setMediaSearchOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#383A40] hover:bg-rose-400 hover:text-zinc-950 border border-rose-400/60 text-xs font-semibold text-white transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-rose-300" />
            <span>Pesquisar URL</span>
          </button>

          <div className="h-5 w-px bg-white/15 mx-0.5" />

          <button
            type="button"
            data-assistant-id="editor-btn-desfazer"
            disabled={past.length === 0}
            onClick={handleUndo}
            title="Desfazer (Ctrl+Z)"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#383A40] hover:bg-[#4A4D55] disabled:opacity-40 border border-white/15 text-xs text-white"
          >
            <Undo2 className="w-3.5 h-3.5 text-rose-300" />
            <span>Desfazer</span>
          </button>

          <button
            type="button"
            data-assistant-id="editor-btn-refazer"
            disabled={future.length === 0}
            onClick={handleRedo}
            title="Refazer (Ctrl+Y)"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#383A40] hover:bg-[#4A4D55] disabled:opacity-40 border border-white/15 text-xs text-white"
          >
            <Redo2 className="w-3.5 h-3.5 text-rose-300" />
            <span>Refazer</span>
          </button>

          <button
            type="button"
            data-assistant-id="editor-btn-publicar"
            onClick={() => {
              setPubTitle(movie.title);
              setPubDesc(movie.description);
              setPublishOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-400 hover:bg-rose-300 text-zinc-950 font-bold text-xs transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Publicar Filme</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopMovieSpeech();
              onClose();
            }}
            aria-label="Fechar Editor de Filme"
            className="p-1.5 rounded-lg bg-[#383A40] hover:bg-rose-500/30 border border-white/15 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE: Stage + Properties */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Quick Stickers & Effects Rail */}
        <aside className="lg:col-span-2 bg-[#2B2D31] border-r border-white/10 p-3 overflow-y-auto space-y-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
              Adesivos Rápidos
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {STICKER_PRESETS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleAddSticker(st.id, st.color, st.label)}
                  className="px-2 py-1.5 rounded-lg bg-[#383A40] hover:bg-rose-400/25 border border-white/10 hover:border-rose-300 text-[11px] text-white text-left truncate"
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-white/10">
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
              Vozes de Texto
            </p>
            <div className="space-y-1">
              {MOVIE_VOICE_STYLES.map((vs) => (
                <button
                  key={vs.id}
                  type="button"
                  onClick={() => handleAddSpeech(vs.id)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#383A40] hover:bg-rose-400/25 border border-white/10 text-[11px] text-white flex items-center justify-between"
                >
                  <span>{vs.label}</span>
                  <Volume2 className="w-3 h-3 text-rose-300" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-white/10">
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
              Efeitos Sonoros
            </p>
            <div className="space-y-1">
              {AUDIO_PRESETS.map((ap) => (
                <button
                  key={ap.id}
                  type="button"
                  onClick={() => handleAddAudioEffect(ap.id, ap.label)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#383A40] hover:bg-rose-400/25 border border-white/10 text-[11px] text-white text-left truncate"
                >
                  {ap.label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Center Preview Stage */}
        <section className="lg:col-span-6 bg-[#1E1F22] p-4 flex flex-col items-center justify-center gap-3 overflow-hidden">
          <div className="w-full max-w-2xl aspect-video rounded-xl overflow-hidden border-2 border-rose-400/70 bg-zinc-900 shadow-2xl relative">
            <canvas
              ref={canvasRef}
              width={640}
              height={360}
              onPointerDown={(e) => {
                if (!selectedClipId) return;
                draggingClipRef.current = true;
                soundEngine.playEditorSfx('move');
                updatePosFromCanvasPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!draggingClipRef.current) return;
                updatePosFromCanvasPointer(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                if (draggingClipRef.current) {
                  draggingClipRef.current = false;
                }
              }}
              className="w-full h-full block cursor-crosshair"
            />
          </div>

          {/* Playback & Transform Quick Action Strip */}
          <div className="w-full max-w-2xl flex flex-wrap items-center justify-between gap-2 bg-[#2B2D31] border border-white/15 rounded-xl px-3 py-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-400 hover:bg-rose-300 text-zinc-950 font-bold text-xs"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                <span>{isPlaying ? 'Pausar' : 'Reproduzir'}</span>
              </button>
              <span className="font-mono tabular-nums text-xs text-white">
                {playTime.toFixed(1)}s / {movie.durationSec}s
              </span>
            </div>

            {selectedClip && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateSelectedClip({ x: Math.min(90, selectedClip.x + 4) }, 'move')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#383A40] hover:bg-rose-400/30 border border-white/15 text-[11px] text-white"
                >
                  <Move className="w-3 h-3 text-rose-300" />
                  <span>Posicionar</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedClip(
                      { scale: Number(Math.min(2.6, selectedClip.scale + 0.15).toFixed(2)) },
                      'scale'
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#383A40] hover:bg-rose-400/30 border border-white/15 text-[11px] text-white"
                >
                  <ZoomIn className="w-3 h-3 text-rose-300" />
                  <span>Escalar</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedClip({ rotation: (selectedClip.rotation + 15) % 360 }, 'rotate')
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#383A40] hover:bg-rose-400/30 border border-white/15 text-[11px] text-white"
                >
                  <RotateCw className="w-3 h-3 text-rose-300" />
                  <span>Girar</span>
                </button>
                <button
                  type="button"
                  onClick={handleDuplicateSelected}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#383A40] hover:bg-rose-400/30 border border-white/15 text-[11px] text-white"
                >
                  <Copy className="w-3 h-3 text-rose-300" />
                  <span>Duplicar</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-500/25 hover:bg-rose-500 border border-rose-400/60 text-[11px] text-white"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Right Properties Inspector (Propriedades) */}
        <aside className="lg:col-span-4 bg-[#2B2D31] border-l border-white/10 p-4 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-300">
              <Layers className="w-4 h-4" />
              <span>Propriedades</span>
            </span>
            {selectedClip && (
              <button
                type="button"
                onClick={() => setSelectedClipId(null)}
                className="text-[11px] text-white/70 hover:text-white underline"
              >
                Editar Fundo
              </button>
            )}
          </div>

          {selectedClip ? (
            <div className="space-y-3 text-xs">
              <div className="p-2.5 rounded-lg bg-[#383A40] border border-rose-400/50">
                <p className="font-bold text-white">{selectedClip.label}</p>
                <p className="text-[11px] text-rose-300">
                  Faixa: {selectedClip.track.toUpperCase()} · Tipo: {selectedClip.kind}
                </p>
              </div>

              {(selectedClip.kind === 'text' || selectedClip.kind === 'speech') && (
                <div className="space-y-1.5">
                  <label className="text-white/80 font-medium">Texto / Legenda</label>
                  <input
                    type="text"
                    value={selectedClip.text || ''}
                    onChange={(e) => updateSelectedClip({ text: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] border border-white/20 text-white text-xs outline-none focus:border-rose-400"
                  />
                </div>
              )}

              {selectedClip.kind === 'speech' && (
                <div className="space-y-2 p-3 rounded-xl bg-[#383A40] border border-white/15">
                  <label className="text-rose-300 font-semibold block">
                    Estilo da Voz (Ler Texto em Voz Alta)
                  </label>
                  <select
                    value={selectedClip.voiceStyle || 'sr_normal'}
                    onChange={(e) => {
                      const nextVoice = e.target.value as MovieVoiceStyle;
                      updateSelectedClip({ voiceStyle: nextVoice });
                      speakMovieText(selectedClip.text || 'Teste de voz no cinema!', nextVoice);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#1E1F22] border border-white/20 text-white text-xs outline-none"
                  >
                    {MOVIE_VOICE_STYLES.map((vs) => (
                      <option key={vs.id} value={vs.id}>
                        {vs.label} — {vs.desc}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      speakMovieText(
                        selectedClip.text || 'Olá cinema!',
                        selectedClip.voiceStyle || 'sr_normal'
                      )
                    }
                    className="w-full py-2 px-3 rounded-lg bg-rose-400 hover:bg-rose-300 text-zinc-950 font-bold text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Ouvir Fala em Voz Alta</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-white/80">Posição X ({selectedClip.x}%)</span>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={selectedClip.x}
                    onChange={(e) => updateSelectedClip({ x: Number(e.target.value) }, 'move')}
                    className="w-full accent-rose-400"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-white/80">Posição Y ({selectedClip.y}%)</span>
                  <input
                    type="range"
                    min={8}
                    max={92}
                    value={selectedClip.y}
                    onChange={(e) => updateSelectedClip({ y: Number(e.target.value) }, 'move')}
                    className="w-full accent-rose-400"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-white/80">Escala ({selectedClip.scale.toFixed(1)}x)</span>
                  <input
                    type="range"
                    min={0.4}
                    max={2.6}
                    step={0.1}
                    value={selectedClip.scale}
                    onChange={(e) =>
                      updateSelectedClip({ scale: Number(e.target.value) }, 'scale')
                    }
                    className="w-full accent-rose-400"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-white/80">Rotação ({selectedClip.rotation}°)</span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={5}
                    value={selectedClip.rotation}
                    onChange={(e) =>
                      updateSelectedClip({ rotation: Number(e.target.value) }, 'rotate')
                    }
                    className="w-full accent-rose-400"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-white/80">Início (s)</span>
                  <input
                    type="number"
                    min={0}
                    max={movie.durationSec - 1}
                    step={0.5}
                    value={selectedClip.startTime}
                    onChange={(e) =>
                      updateSelectedClip({ startTime: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-[#1E1F22] border border-white/20 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-white/80">Fim (s)</span>
                  <input
                    type="number"
                    min={1}
                    max={movie.durationSec}
                    step={0.5}
                    value={selectedClip.endTime}
                    onChange={(e) =>
                      updateSelectedClip({
                        endTime: Math.min(movie.durationSec, Number(e.target.value)),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-[#1E1F22] border border-white/20 text-white"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-white/80">Animação</span>
                  <select
                    value={selectedClip.animation}
                    onChange={(e) =>
                      updateSelectedClip({ animation: e.target.value as MovieAnimationPreset })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-[#1E1F22] border border-white/20 text-white"
                  >
                    {ANIMATION_OPTIONS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-white/80">Cor</span>
                  <input
                    type="color"
                    value={selectedClip.colorHex}
                    onChange={(e) => updateSelectedClip({ colorHex: e.target.value })}
                    className="w-full h-8 rounded bg-[#1E1F22] border border-white/20 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="p-2.5 rounded-lg bg-[#383A40] border border-white/15 flex items-center gap-2">
                <Palette className="w-4 h-4 text-rose-300" />
                <span className="font-semibold text-white">Fundo, Textura e Duração do Filme</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-white/80">Cor Fundo 1</span>
                  <input
                    type="color"
                    value={movie.backgroundHex}
                    onChange={(e) =>
                      commitChange((p) => ({ ...p, backgroundHex: e.target.value }))
                    }
                    className="w-full h-9 rounded bg-[#1E1F22] border border-white/20 cursor-pointer"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-white/80">Cor Fundo 2</span>
                  <input
                    type="color"
                    value={movie.backgroundSecondaryHex}
                    onChange={(e) =>
                      commitChange((p) => ({ ...p, backgroundSecondaryHex: e.target.value }))
                    }
                    className="w-full h-9 rounded bg-[#1E1F22] border border-white/20 cursor-pointer"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-white/80 font-medium">Textura da Tela</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {TEXTURE_OPTIONS.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playEditorSfx('add');
                        commitChange((p) => ({ ...p, texturePattern: tx.id }));
                      }}
                      className={`py-1.5 rounded-lg border text-[11px] font-semibold ${
                        movie.texturePattern === tx.id
                          ? 'bg-rose-400 border-rose-300 text-zinc-950'
                          : 'bg-[#383A40] border-white/15 text-white'
                      }`}
                    >
                      {tx.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="space-y-1 block">
                <span className="text-white/80">Duração Total ({movie.durationSec}s)</span>
                <input
                  type="range"
                  min={6}
                  max={30}
                  step={1}
                  value={movie.durationSec}
                  onChange={(e) =>
                    commitChange((p) => ({ ...p, durationSec: Number(e.target.value) }))
                  }
                  className="w-full accent-rose-400"
                />
              </label>
            </div>
          )}
        </aside>
      </div>

      {/* BOTTOM MULTI-TRACK TIMELINE: VIDEO, ADESIVO & AUDIO */}
      <footer className="h-44 bg-[#2B2D31] border-t border-white/15 px-4 py-2.5 flex flex-col gap-1.5 overflow-y-auto">
        <div className="flex items-center justify-between text-[11px] text-white/80">
          <span className="font-bold text-rose-300 inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Timeline (Vídeo · Adesivo · Áudio & Fala)</span>
          </span>
          <input
            type="range"
            min={0}
            max={movie.durationSec}
            step={0.1}
            value={playTime}
            onChange={(e) => setPlayTime(Number(e.target.value))}
            className="w-64 accent-rose-400"
          />
        </div>

        {(
          [
            { id: 'video', label: 'Vídeo / Texto' },
            { id: 'adesivo', label: 'Adesivo / Mídia' },
            { id: 'audio', label: 'Áudio / Fala' },
          ] as const
        ).map((lane) => {
          const laneClips = movie.clips.filter((c) => c.track === lane.id);
          return (
            <div key={lane.id} className="flex items-center gap-2">
              <span className="w-28 shrink-0 text-[11px] font-semibold text-white/90 truncate">
                {lane.label}
              </span>
              <div className="relative flex-1 h-8 rounded-lg bg-[#1E1F22] border border-white/10 overflow-hidden">
                {/* Playhead line */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-rose-400 z-10 pointer-events-none"
                  style={{ left: `${(playTime / Math.max(1, movie.durationSec)) * 100}%` }}
                />
                {laneClips.map((c) => {
                  const leftPct = (c.startTime / Math.max(1, movie.durationSec)) * 100;
                  const widthPct = Math.max(
                    6,
                    ((c.endTime - c.startTime) / Math.max(1, movie.durationSec)) * 100
                  );
                  const isSel = c.id === selectedClipId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedClipId(c.id);
                        setPlayTime(c.startTime);
                      }}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      className={`absolute top-1 bottom-1 px-2 rounded text-[10px] font-semibold truncate text-left transition-colors ${
                        isSel
                          ? 'bg-rose-400 text-zinc-950 border border-white'
                          : 'bg-[#383A40] hover:bg-[#4A4D55] text-white border border-white/20'
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </footer>

      {/* SEARCH IMAGE / GIF / STICKER / VIDEO BY URL MODAL */}
      {mediaSearchOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#2B2D31] border border-rose-400/60 rounded-2xl p-5 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-white inline-flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-rose-300" />
                <span>Pesquisar Imagens, GIFs, Adesivos e Vídeos por URL</span>
              </h3>
              <button
                type="button"
                onClick={() => setMediaSearchOpen(false)}
                className="p-1.5 rounded-lg bg-[#383A40] text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={mediaQuery}
                onChange={(e) => setMediaQuery(e.target.value)}
                placeholder="Buscar: terror, esporte, gif, adesivo, video..."
                className="px-3 py-2 rounded-lg bg-[#1E1F22] border border-white/20 text-xs text-white outline-none focus:border-rose-400"
              />
              <div className="flex gap-1.5">
                <input
                  type="url"
                  value={customUrlInput}
                  onChange={(e) => setCustomUrlInput(e.target.value)}
                  placeholder="Colar URL direta (.png, .gif, .mp4)"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#1E1F22] border border-white/20 text-xs text-white outline-none focus:border-rose-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    const url = customUrlInput.trim();
                    if (!url) return;
                    const isVid = /\.mp4|\.webm/i.test(url);
                    addClip({
                      id: `url-${Date.now()}`,
                      track: isVid ? 'video' : 'adesivo',
                      kind: isVid ? 'media_video' : 'media_image',
                      label: 'Mídia por URL',
                      startTime: Math.max(0, Math.floor(playTime)),
                      endTime: Math.min(movie.durationSec, Math.floor(playTime) + 6),
                      x: 50,
                      y: 50,
                      scale: 1,
                      rotation: 0,
                      opacity: 1,
                      colorHex: '#FFFFFF',
                      mediaUrl: url,
                      animation: 'parado',
                    });
                    setCustomUrlInput('');
                    setMediaSearchOpen(false);
                  }}
                  className="px-3 py-2 rounded-lg bg-rose-400 hover:bg-rose-300 text-zinc-950 font-bold text-xs whitespace-nowrap"
                >
                  Inserir URL
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 overflow-y-auto pr-1">
              {filteredMedia.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    addClip({
                      id: `med-${Date.now()}`,
                      track: item.kind === 'video' ? 'video' : 'adesivo',
                      kind:
                        item.kind === 'video'
                          ? 'media_video'
                          : item.kind === 'adesivo'
                          ? 'sticker'
                          : 'media_image',
                      label: item.title,
                      startTime: Math.max(0, Math.floor(playTime)),
                      endTime: Math.min(movie.durationSec, Math.floor(playTime) + 6),
                      x: 50,
                      y: 50,
                      scale: 1,
                      rotation: 0,
                      opacity: 1,
                      colorHex: item.previewColor,
                      mediaUrl: item.url,
                      stickerId: item.stickerId,
                      animation: item.kind === 'gif' ? 'flutuar' : 'parado',
                    });
                    setMediaSearchOpen(false);
                  }}
                  className="p-2.5 rounded-xl bg-[#383A40] hover:bg-rose-400/20 border border-white/15 hover:border-rose-300 text-left space-y-1.5 transition-colors"
                >
                  <div className="flex items-center justify-between text-[10px] uppercase font-bold text-rose-300">
                    <span>{item.kind}</span>
                    <span>Adicionar</span>
                  </div>
                  <p className="text-xs font-semibold text-white line-clamp-2">{item.title}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PUBLISH MOVIE MODAL (Nome, Descrição, Tags, Colaboradores, Público/Privado) */}
      {publishOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#2B2D31] border border-rose-400 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-white">
                Publicar Filme na TV do Cinema
              </h3>
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="p-1.5 rounded-lg bg-[#383A40] text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-white/80 font-medium">Nome do Filme</span>
                <input
                  type="text"
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] border border-white/20 text-white outline-none focus:border-rose-400"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-white/80 font-medium">Descrição</span>
                <textarea
                  rows={2}
                  value={pubDesc}
                  onChange={(e) => setPubDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] border border-white/20 text-white outline-none focus:border-rose-400"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-white/80 font-medium">Tags (separadas por vírgula)</span>
                  <input
                    type="text"
                    value={pubTags}
                    onChange={(e) => setPubTags(e.target.value)}
                    placeholder="cinema, aventura, rocorp"
                    className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] border border-white/20 text-white outline-none focus:border-rose-400"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-white/80 font-medium">Colaboradores</span>
                  <input
                    type="text"
                    value={pubCollabs}
                    onChange={(e) => setPubCollabs(e.target.value)}
                    placeholder="Lukas_Zurich, Clara_2016"
                    className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] border border-white/20 text-white outline-none focus:border-rose-400"
                  />
                </label>
              </div>

              <div className="space-y-1">
                <span className="text-white/80 font-medium block">Visibilidade</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPubVisibility('publico')}
                    className={`py-2 rounded-lg font-bold border ${
                      pubVisibility === 'publico'
                        ? 'bg-rose-400 border-rose-300 text-zinc-950'
                        : 'bg-[#1E1F22] border-white/20 text-white'
                    }`}
                  >
                    Público (Todos no Cinema)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPubVisibility('privado')}
                    className={`py-2 rounded-lg font-bold border ${
                      pubVisibility === 'privado'
                        ? 'bg-rose-400 border-rose-300 text-zinc-950'
                        : 'bg-[#1E1F22] border-white/20 text-white'
                    }`}
                  >
                    Privado (Somente Você)
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => handleConfirmPublish(false)}
                className="px-4 py-2 rounded-lg bg-[#383A40] hover:bg-[#4A4D55] border border-white/20 text-white text-xs font-semibold"
              >
                Salvar na Biblioteca
              </button>
              <button
                type="button"
                onClick={() => handleConfirmPublish(true)}
                className="px-4 py-2 rounded-lg bg-rose-400 hover:bg-rose-300 text-zinc-950 text-xs font-bold"
              >
                Publicar e Exibir na TV do Cinema
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
