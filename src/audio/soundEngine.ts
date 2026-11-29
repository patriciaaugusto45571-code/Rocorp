export type BuiltInMusicTrack = 'swiss_folk' | 'ro2016_chiptune' | 'nordic_ambient' | 'night_lofi' | 'none';

const BUTTON_TAP_PRIMARY_URL =
  '/assets/aistudio/vadim_makes_sound-soft-app-button-tap-sound-3-547874_9152fe2f.mp3';
const BUTTON_TAP_SECONDARY_URL =
  '/assets/aistudio/vadim_makes_sound-soft-app-button-tap-sound-5-547873_f9ba4c73.mp3';

class ROCOrpSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private customAudioEl: HTMLAudioElement | null = null;
  private tapBuffers: { primary: AudioBuffer | null; secondary: AudioBuffer | null } = {
    primary: null,
    secondary: null,
  };
  private tapBuffersLoading = false;
  private lastTapMs = 0;

  private muted = false;
  private windLevel = 0.35;
  private rainEnabled = false;
  private currentTrack: BuiltInMusicTrack = 'nordic_ambient';
  private musicStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);
      this.setupAmbienceNodes();
      this.preloadTapBuffers();
    } else if (!this.tapBuffers.primary && !this.tapBuffersLoading) {
      this.preloadTapBuffers();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Pink-ish smoothing for organic wind and rain
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.5;
    }
    return buffer;
  }

  private setupAmbienceNodes() {
    if (!this.ctx || !this.masterGain) return;
    const noiseBuffer = this.createNoiseBuffer(this.ctx, 3);

    // Wind & rustling trees node
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 1.6;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = this.windLevel * 0.14;

    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    windSrc.start();

    // Rain node
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuffer;
    rainSrc.loop = true;

    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1200;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = this.rainEnabled ? 0.18 : 0;

    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();
  }

  public unlock() {
    this.ensureContext();
  }

  private preloadTapBuffers() {
    if (!this.ctx || this.tapBuffersLoading || typeof fetch === 'undefined') return;
    this.tapBuffersLoading = true;
    const loadOne = async (url: string): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        if (!this.ctx) return null;
        return await this.ctx.decodeAudioData(arr);
      } catch {
        return null;
      }
    };
    Promise.all([loadOne(BUTTON_TAP_PRIMARY_URL), loadOne(BUTTON_TAP_SECONDARY_URL)])
      .then(([p, s]) => {
        this.tapBuffers.primary = p;
        this.tapBuffers.secondary = s;
      })
      .catch(() => {})
      .finally(() => {
        this.tapBuffersLoading = false;
      });
  }

  public playButtonTap(variant: 'primary' | 'secondary' = 'primary') {
    if (this.muted || typeof window === 'undefined') return;
    const nowMs = performance.now();
    if (nowMs - this.lastTapMs < 45) return;
    this.lastTapMs = nowMs;

    const ctx = this.ensureContext();
    const buf = variant === 'secondary' ? this.tapBuffers.secondary : this.tapBuffers.primary;
    if (ctx && this.masterGain && buf && ctx.state === 'running') {
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const gain = ctx.createGain();
        gain.gain.value = 0.55;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(0);
        return;
      } catch {
        // fallback to HTMLAudioElement below
      }
    }

    try {
      const el = new Audio(variant === 'secondary' ? BUTTON_TAP_SECONDARY_URL : BUTTON_TAP_PRIMARY_URL);
      el.volume = 0.42;
      el.play().catch(() => {});
    } catch {
      // ignore autoplay blocks
    }
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.65, this.ctx.currentTime, 0.05);
    }
    if (this.customAudioEl) {
      this.customAudioEl.muted = mute;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setWindIntensity(level: number) {
    this.windLevel = Math.max(0, Math.min(1, level));
    if (this.ctx && this.windGain && this.windFilter) {
      const now = this.ctx.currentTime;
      this.windGain.gain.setTargetAtTime(this.windLevel * 0.18, now, 0.15);
      this.windFilter.frequency.setTargetAtTime(240 + this.windLevel * 480, now, 0.2);
    }
  }

  public setRain(enabled: boolean) {
    this.rainEnabled = enabled;
    if (this.ctx && this.rainGain) {
      this.rainGain.gain.setTargetAtTime(enabled ? 0.22 : 0, this.ctx.currentTime, 0.2);
    }
  }

  public playStep(surface: 'grass' | 'stone' | 'wood' | 'tile' = 'grass') {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const baseFreq =
      surface === 'tile' ? 210 : surface === 'wood' ? 145 : surface === 'stone' ? 175 : 110;
    osc.type = surface === 'grass' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.065);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playJump(retro = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = retro ? 'square' : 'sine';
    osc.frequency.setValueAtTime(retro ? 240 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(retro ? 620 : 420, now + 0.14);
    gain.gain.setValueAtTime(retro ? 0.1 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playSwim() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.18);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.18);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playClimb() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.06);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playCash() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    [880, 1174.66, 1567.98].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playRetroHit() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.22);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public startMusic(track: BuiltInMusicTrack) {
    this.stopCustomMusic();
    this.currentTrack = track;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (track === 'none') return;

    const tempoMs =
      track === 'ro2016_chiptune' ? 220 : track === 'swiss_folk' ? 320 : track === 'night_lofi' ? 460 : 540;

    const scales: Record<Exclude<BuiltInMusicTrack, 'none'>, number[]> = {
      swiss_folk: [261.63, 329.63, 392.0, 523.25, 392.0, 349.23, 329.63, 293.66],
      ro2016_chiptune: [392.0, 493.88, 587.33, 783.99, 659.25, 587.33, 493.88, 440.0],
      nordic_ambient: [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66],
      night_lofi: [196.0, 233.08, 293.66, 349.23, 311.13, 293.66, 233.08, 174.61],
    };

    this.musicStep = 0;
    this.musicTimer = window.setInterval(() => {
      const ctx = this.ctx;
      if (!ctx || !this.masterGain || this.muted || ctx.state !== 'running') return;
      const notes = scales[track];
      const freq = notes[this.musicStep % notes.length];
      this.musicStep++;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = track === 'ro2016_chiptune' ? 'square' : track === 'swiss_folk' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const vol = track === 'ro2016_chiptune' ? 0.038 : 0.055;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (tempoMs / 1000) * 0.9);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + (tempoMs / 1000) * 0.95);
    }, tempoMs);
  }

  public playCustomMusicUrl(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      this.stopCustomMusic();
      const audio = new Audio(url);
      audio.loop = true;
      audio.crossOrigin = 'anonymous';
      audio.volume = 0.45;
      audio.muted = this.muted;
      this.customAudioEl = audio;
      audio.play().then(() => resolve()).catch((err) => reject(err));
    });
  }

  public stopCustomMusic() {
    if (this.customAudioEl) {
      this.customAudioEl.pause();
      this.customAudioEl.src = '';
      this.customAudioEl = null;
    }
  }

  public stopAll() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.stopCustomMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.windGain = null;
      this.windFilter = null;
      this.rainGain = null;
    }
  }

  public playEditorSfx(
    action: 'move' | 'scale' | 'rotate' | 'duplicate' | 'undo' | 'redo' | 'add' | 'delete'
  ) {
    // Pair tactile MP3 tap with distinct crisp editor feedback tone
    this.playButtonTap(action === 'undo' || action === 'redo' || action === 'move' ? 'secondary' : 'primary');
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (action === 'move') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.06);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    } else if (action === 'scale') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    } else if (action === 'rotate') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(460, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.075);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    } else if (action === 'duplicate') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(780, now + 0.05);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    } else if (action === 'undo') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.11);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else if (action === 'redo') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.11);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else if (action === 'delete') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.1);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.09);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    }

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playMovieEffect(preset: string) {
    if (preset === 'vitoria' || preset === 'aplausos') {
      this.playCash();
    } else if (preset === 'explosao' || preset === 'trovao') {
      this.playRetroHit();
    } else if (preset === 'sino') {
      this.playEditorSfx('duplicate');
    } else {
      this.playJump(false);
    }
  }

  public getCurrentTrack(): BuiltInMusicTrack {
    return this.currentTrack;
  }
}

export const soundEngine = new ROCOrpSoundEngine();
