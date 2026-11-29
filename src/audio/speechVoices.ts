import { MovieVoiceStyle } from '../types/rocorp';
import { soundEngine } from './soundEngine';

export const MOVIE_VOICE_STYLES: {
  id: MovieVoiceStyle;
  label: string;
  pitch: number;
  rate: number;
  desc: string;
}[] = [
  { id: 'sr_normal', label: 'Sr. Normal', pitch: 1.0, rate: 1.0, desc: 'Voz clássica equilibrada' },
  { id: 'robo', label: 'Robô', pitch: 0.68, rate: 0.9, desc: 'Timbre metálico robótico' },
  { id: 'balao', label: 'Balão', pitch: 1.72, rate: 1.2, desc: 'Voz aguda estilo hélio' },
  { id: 'pessoa', label: 'Pessoa', pitch: 1.15, rate: 1.03, desc: 'Narrador expressivo natural' },
  { id: 'monstro', label: 'Monstro', pitch: 0.38, rate: 0.76, desc: 'Grave profundo assustador' },
  { id: 'crianca', label: 'Criança', pitch: 1.48, rate: 1.12, desc: 'Tom leve e animado' },
];

function playVoiceModulatorCue(style: MovieVoiceStyle) {
  if (soundEngine.isMuted() || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;

    if (style === 'robo') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.setValueAtTime(240, now + 0.08);
      osc.frequency.setValueAtTime(180, now + 0.16);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    } else if (style === 'monstro') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(72, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.28);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    } else if (style === 'balao') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.16);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.12);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
    window.setTimeout(() => ctx.close().catch(() => {}), 400);
  } catch {
    // ignore Web Audio restriction
  }
}

export function speakMovieText(text: string, voiceStyle: MovieVoiceStyle = 'sr_normal') {
  if (soundEngine.isMuted() || typeof window === 'undefined' || !text.trim()) return;
  const preset = MOVIE_VOICE_STYLES.find((v) => v.id === voiceStyle) ?? MOVIE_VOICE_STYLES[0];
  playVoiceModulatorCue(voiceStyle);

  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.trim());
      utter.lang = 'pt-BR';
      utter.pitch = preset.pitch;
      utter.rate = preset.rate;
      const voices = window.speechSynthesis.getVoices();
      const ptVoice = voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
      if (ptVoice) utter.voice = ptVoice;
      window.speechSynthesis.speak(utter);
    } catch {
      // fallback already played via modulator cue
    }
  }
}

export function stopMovieSpeech() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}
