import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChatMessage,
  EmoteType,
  GameDefinition,
  MovieProject,
  RO2016Tool,
  ServerInstance,
  SimulatorTheme,
  SwissMarketRole,
  TimeOfDay,
  UserAccount,
} from '../types/rocorp';
import { buildHumanoidAvatar, RiggedAvatar } from '../three/avatarBuilder';
import { buildSwissMarketWarehouse, SwissMarketSceneData } from '../three/swissMarketBuilder';
import { buildRO2016World, CollectibleItem, LadderVolume, RO2016SceneData } from '../three/ro2016Builder';
import { buildLowPolyWorld, LowPolyWorldData } from '../three/worldBuilder';
import {
  buildCinemaTheater,
  CinemaTheaterData,
  renderMovieFrameToContext,
} from '../three/cinemaTheaterBuilder';
import {
  buildIndustryMachineMesh,
  buildMyIndustryEmptyWorld,
  MyIndustryTerrainData,
} from '../three/myIndustryBuilder';
import {
  buildStudioAssetMesh,
  buildStudioTerrain,
  StudioTerrainData,
} from '../three/studioAssets';
import { IndustryMachineDef } from '../data/myIndustryCatalog';
import { IndustrySimState, MyIndustryHUD } from './MyIndustryHUD';
import { createStudTexture } from '../three/textures';
import { BuiltInMusicTrack, soundEngine } from '../audio/soundEngine';
import { speakMovieText, stopMovieSpeech } from '../audio/speechVoices';
import { SERVERS_DIRECTORY } from '../data/games';
import { INITIAL_CINEMA_MOVIES } from '../data/cinemaMovies';
import { getLanguageByCode, ROCORP_53_LANGUAGES } from '../data/languagesAndShorts';
import { moderateChatMessage } from '../utils/chatModeration';
import { GoogleAdModal } from './GoogleAdModal';
import { MovieEditorModal } from './MovieEditorModal';
import { AssistantWidget } from './AssistantWidget';
import {
  Clapperboard,
  CloudRain,
  Coins,
  Film,
  Gamepad2,
  Globe,
  Hammer,
  Menu,
  MessageSquare,
  Moon,
  Music,
  RefreshCw,
  Send,
  Settings,
  Shield,
  Sun,
  Sunrise,
  Sword,
  TrendingUp,
  Tv,
  Upload,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
  Flashlight,
  LogOut,
  Play,
  Briefcase,
  CheckCircle2,
  Image as ImageIcon,
} from 'lucide-react';

interface PlayMode3DProps {
  game: GameDefinition;
  account: UserAccount;
  server: ServerInstance;
  selectedLanguageCode: string;
  onChangeLanguage: (code: string) => void;
  onSelectServer: (srv: ServerInstance) => void;
  onEarnCoins: (amount: number) => void;
  onUnlockManager: () => boolean;
  onExit: () => void;
}

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();

const ROOM_PLAYER_NAMES = ['Lukas_Zurich', 'Clara_2016', 'Sven_Nord', 'Freya_Fjord', 'MateusBR'];

interface PlacedIndustryMachine {
  key: string;
  gx: number;
  gz: number;
  def: IndustryMachineDef;
  mesh: THREE.Group;
  spinners: THREE.Object3D[];
  glowMeshes: THREE.Mesh[];
  colliderIdx: number | null;
}

const INITIAL_INDUSTRY_SIM: IndustrySimState = {
  credits: 250,
  waterRate: 0,
  powerRate: 0,
  oilRate: 0,
  gasolineRate: 0,
  chemicalRate: 0,
  productRate: 0,
  pollutionPct: 0,
  noiseDb: 0,
  machineCount: 0,
  pipeCount: 0,
  hasWaterPlant: false,
  hasPowerPlant: false,
  hasOilOrChem: false,
  hasEcoFilter: false,
};

function createSkyGradientTexture(time: TimeOfDay): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);

  if (time === 'day') {
    grad.addColorStop(0, '#1D4ED8');
    grad.addColorStop(0.45, '#60A5FA');
    grad.addColorStop(0.75, '#BAE6FD');
    grad.addColorStop(1, '#E0F2FE');
  } else if (time === 'dawn') {
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(0.38, '#312E81');
    grad.addColorStop(0.68, '#9D174D');
    grad.addColorStop(0.88, '#F97316');
    grad.addColorStop(1, '#FDE68A');
  } else {
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.55, '#0F172A');
    grad.addColorStop(0.85, '#1E293B');
    grad.addColorStop(1, '#334155');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle stars at night/dawn
  if (time !== 'day') {
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 120; i++) {
      const sx = (i * 97) % 512;
      const sy = (i * 53) % 140;
      const r = i % 5 === 0 ? 1.6 : 0.9;
      ctx.globalAlpha = 0.4 + (i % 4) * 0.15;
      ctx.fillRect(sx, sy, r, r);
    }
    ctx.globalAlpha = 1;
  } else {
    // Crisp clouds
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let c = 0; c < 8; c++) {
      const cx = (c * 71 + 20) % 480;
      const cy = 65 + (c % 3) * 24;
      ctx.fillRect(cx, cy, 54, 14);
      ctx.fillRect(cx + 12, cy - 8, 30, 10);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}

export const PlayMode3D: React.FC<PlayMode3DProps> = ({
  game,
  account,
  server,
  selectedLanguageCode,
  onChangeLanguage,
  onSelectServer,
  onEarnCoins,
  onUnlockManager,
  onExit,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activeLanguage = getLanguageByCode(selectedLanguageCode);
  const activeEvent = game.events?.find((ev) => ev.active);
  const eventMultiplier = activeEvent ? activeEvent.coinMultiplier : 1;

  // Menu, Ad & Drawer states
  const [menuOpen, setMenuOpen] = useState(false);
  const [inGameAdOpen, setInGameAdOpen] = useState(false);
  const [envDrawerOpen, setEnvDrawerOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(() =>
    game.studioProject ? game.studioProject.chatConfig.enabled : true
  );
  const [joystickEnabled, setJoystickEnabled] = useState(false);
  const [isSprintingToggle, setIsSprintingToggle] = useState(false);
  const [gamepadConnected, setGamepadConnected] = useState(false);

  // Simulator Money Panel (Green / Yellow Roblox-Simulator Style)
  const [simCash, setSimCash] = useState<number>(120);
  const [simLevel, setSimLevel] = useState<number>(1);
  const [simTheme, setSimTheme] = useState<SimulatorTheme>(
    game.ruleType === 'supermarket' || game.ruleType === 'ro2016' ? 'yellow' : 'green'
  );

  // Environment / Audio states
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(game.defaultTime);
  const [rainEnabled, setRainEnabled] = useState<boolean>(game.defaultRain);
  const [windStrength, setWindStrength] = useState<number>(0.45);
  const [skyboxUrlInput, setSkyboxUrlInput] = useState<string>(game.defaultSkyboxUrl);
  const [skyboxStatus, setSkyboxStatus] = useState<string>('');
  const [musicTrack, setMusicTrack] = useState<BuiltInMusicTrack>(game.defaultMusicTrack);
  const [musicUrlInput, setMusicUrlInput] = useState<string>('');
  const [musicStatus, setMusicStatus] = useState<string>('');
  const [muted, setMuted] = useState<boolean>(false);

  // Gameplay & HUD states
  const [seed, setSeed] = useState<number>(1);
  const [scoreCount, setScoreCount] = useState<number>(0);
  const [completedBanner, setCompletedBanner] = useState<boolean>(false);
  const [scriptOutcomeText, setScriptOutcomeText] = useState<string>('');
  const [emote, setEmote] = useState<EmoteType>('idle');
  const [nearbyPrompt, setNearbyPrompt] = useState<string>('');
  const [contextError, setContextError] = useState<boolean>(false);

  // Swiss Market states
  const [marketRole, setMarketRole] = useState<SwissMarketRole>('Repositor');
  const [sessionSalary, setSessionSalary] = useState<number>(0);
  const [managerPromptMsg, setManagerPromptMsg] = useState<string>('');

  // RO2016 Tool states
  const [roTool, setRoTool] = useState<RO2016Tool>('sword');

  // MyIndustry states (starts with 0 machines placed!)
  const [selectedMachine, setSelectedMachine] = useState<IndustryMachineDef | null>(null);
  const [demolishMode, setDemolishMode] = useState<boolean>(false);
  const [rotationStep, setRotationStep] = useState<number>(0);
  const [industrySim, setIndustrySim] = useState<IndustrySimState>(INITIAL_INDUSTRY_SIM);

  // Faça Seu Filme (Cinema + Movie Editor + 1-Movie-at-a-Time TV) states
  const [cinemaMovies, setCinemaMovies] = useState<MovieProject[]>(() => {
    try {
      const saved = localStorage.getItem('rocorp_cinema_movies_v1');
      if (saved) {
        const parsed = JSON.parse(saved) as MovieProject[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const existingIds = new Set(parsed.map((m) => m.id));
          const missing = INITIAL_CINEMA_MOVIES.filter((m) => !existingIds.has(m.id));
          return [...parsed, ...missing];
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_CINEMA_MOVIES;
  });
  const [activeTvMovieId, setActiveTvMovieId] = useState<string>(
    () => INITIAL_CINEMA_MOVIES[0].id
  );
  const [movieEditorOpen, setMovieEditorOpen] = useState<boolean>(false);
  const [tvSelectorOpen, setTvSelectorOpen] = useState<boolean>(false);
  const [tvSoundEnabled, setTvSoundEnabled] = useState<boolean>(false);
  const [editingMovie, setEditingMovie] = useState<MovieProject | null>(null);

  const createBlankMovie = useCallback(
    (): MovieProject => ({
      id: `mov-${Date.now()}`,
      title: `Filme de ${account.username}`,
      description: 'Produção original criada no cinema do Faça Seu Filme.',
      tags: ['cinema', 'rocorp', 'original'],
      creator: account.username,
      collaborators: [],
      visibility: 'publico',
      durationSec: 12,
      backgroundHex: '#2B2D31',
      backgroundSecondaryHex: '#7F1D1D',
      texturePattern: 'cinema',
      updatedAt: 'Agora',
      clips: [
        {
          id: `clip-t-${Date.now()}`,
          track: 'video',
          kind: 'text',
          label: 'Título Principal',
          text: 'Meu Novo Filme!',
          x: 50,
          y: 44,
          scale: 1.15,
          rotation: 0,
          opacity: 1,
          colorHex: '#FFFFFF',
          animation: 'pulsar',
          startTime: 0,
          endTime: 6,
        },
        {
          id: `clip-s-${Date.now() + 1}`,
          track: 'adesivo',
          kind: 'sticker',
          label: 'Claquete',
          stickerId: 'claquete',
          x: 24,
          y: 26,
          scale: 1,
          rotation: -8,
          opacity: 1,
          colorHex: '#F87171',
          animation: 'flutuar',
          startTime: 0.5,
          endTime: 8,
        },
      ],
    }),
    [account.username]
  );

  // Chat states
  const studioNpcList = game.studioProject?.chatConfig.npcNames.length
    ? game.studioProject.chatConfig.npcNames
    : ROOM_PLAYER_NAMES;
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'sys-1',
      author: game.studioProject?.chatConfig.channelName || 'ROCOrp',
      text: `Você entrou em ${game.title} · Servidor ${server.name} (${server.country} · ${activeLanguage.nativeName}).`,
      timestamp: 'Agora',
      isSystem: true,
    },
    {
      id: 'npc-1',
      author: `${studioNpcList[0]} [Bot]`,
      text:
        game.studioProject?.chatConfig.welcomeMessage
          ? game.studioProject.chatConfig.welcomeMessage
          : `${activeLanguage.greeting} (${activeLanguage.vocab[0]})`,
      timestamp: 'Agora',
      isBot: true,
    },
  ]);

  // Mutable refs for 60fps loop without React re-render stalls
  const keysRef = useRef<Record<string, boolean>>({});
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const jumpQueuedRef = useRef<boolean>(false);
  const actionQueuedRef = useRef<boolean>(false);
  const emoteRef = useRef<EmoteType>('idle');
  const roToolRef = useRef<RO2016Tool>('sword');
  const marketRoleRef = useRef<SwissMarketRole>('Repositor');
  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const rainEnabledRef = useRef<boolean>(rainEnabled);
  const windStrengthRef = useRef<number>(windStrength);
  const menuOpenRef = useRef<boolean>(menuOpen || inGameAdOpen || movieEditorOpen || tvSelectorOpen);
  const sprintToggleRef = useRef<boolean>(isSprintingToggle);
  const scoreCountRef = useRef<number>(scoreCount);
  const roCoinsRef = useRef<number>(account.roCoins);
  const playerActivityRef = useRef<string>('explorando o mapa 3D');
  const selectedLangRef = useRef<string>(selectedLanguageCode);
  const botChatCallbackRef = useRef<((botA: string, botB: string) => void) | null>(null);
  const cinemaMoviesRef = useRef<MovieProject[]>(cinemaMovies);
  const activeTvMovieIdRef = useRef<string>(activeTvMovieId);
  const cinemaImgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const tvSoundEnabledRef = useRef<boolean>(tvSoundEnabled);

  useEffect(() => {
    selectedLangRef.current = selectedLanguageCode;
  }, [selectedLanguageCode]);

  useEffect(() => {
    scoreCountRef.current = scoreCount;
  }, [scoreCount]);

  useEffect(() => {
    roCoinsRef.current = account.roCoins;
  }, [account.roCoins]);

  // MyIndustry mutable refs
  const selectedMachineRef = useRef<IndustryMachineDef | null>(null);
  const demolishModeRef = useRef<boolean>(false);
  const rotationStepRef = useRef<number>(0);
  const placedMachinesRef = useRef<Map<string, PlacedIndustryMachine>>(new Map());
  const industryCreditsRef = useRef<number>(250);
  const industryEffRef = useRef<number>(1);
  const industryPowerOkRef = useRef<boolean>(true);
  const industryPollutionRef = useRef<number>(0);
  const clearIndustryRef = useRef<(() => void) | null>(null);
  const recomputeIndustryRef = useRef<(() => void) | null>(null);

  const skyApplierRef = useRef<((url: string) => void) | null>(null);
  const envUpdaterRef = useRef<(() => void) | null>(null);

  // Sync refs
  useEffect(() => {
    emoteRef.current = emote;
  }, [emote]);

  useEffect(() => {
    roToolRef.current = roTool;
  }, [roTool]);

  useEffect(() => {
    marketRoleRef.current = marketRole;
  }, [marketRole]);

  useEffect(() => {
    menuOpenRef.current = menuOpen || inGameAdOpen || movieEditorOpen || tvSelectorOpen;
  }, [menuOpen, inGameAdOpen, movieEditorOpen, tvSelectorOpen]);

  useEffect(() => {
    cinemaMoviesRef.current = cinemaMovies;
    try {
      localStorage.setItem('rocorp_cinema_movies_v1', JSON.stringify(cinemaMovies));
    } catch {
      // ignore
    }
  }, [cinemaMovies]);

  useEffect(() => {
    activeTvMovieIdRef.current = activeTvMovieId;
  }, [activeTvMovieId]);

  useEffect(() => {
    tvSoundEnabledRef.current = tvSoundEnabled;
    if (!tvSoundEnabled) {
      stopMovieSpeech();
    }
  }, [tvSoundEnabled]);

  useEffect(() => {
    sprintToggleRef.current = isSprintingToggle;
  }, [isSprintingToggle]);

  useEffect(() => {
    selectedMachineRef.current = selectedMachine;
  }, [selectedMachine]);

  useEffect(() => {
    demolishModeRef.current = demolishMode;
  }, [demolishMode]);

  useEffect(() => {
    rotationStepRef.current = rotationStep;
  }, [rotationStep]);

  useEffect(() => {
    timeOfDayRef.current = timeOfDay;
    envUpdaterRef.current?.();
  }, [timeOfDay]);

  useEffect(() => {
    rainEnabledRef.current = rainEnabled;
    soundEngine.setRain(rainEnabled);
    envUpdaterRef.current?.();
  }, [rainEnabled]);

  useEffect(() => {
    windStrengthRef.current = windStrength;
    soundEngine.setWindIntensity(windStrength);
  }, [windStrength]);

  // Start Web Audio music & ambience on enter
  useEffect(() => {
    soundEngine.unlock();
    soundEngine.setWindIntensity(windStrength);
    soundEngine.setRain(rainEnabled);
    soundEngine.startMusic(musicTrack);
    return () => {
      stopMovieSpeech();
      soundEngine.setRain(false);
      soundEngine.startMusic('none');
    };
  }, []);

  // Simulator Money Income + Autonomous Context-Aware Bots Chat Loop
  useEffect(() => {
    const simTimer = window.setInterval(() => {
      if (menuOpenRef.current) return;
      const baseRate =
        game.ruleType === 'myindustry'
          ? Math.max(4, placedMachinesRef.current.size * 5)
          : game.ruleType === 'supermarket'
          ? marketRoleRef.current === 'Gerente'
            ? 24
            : 10
          : 6 + scoreCountRef.current * 3;
      const gained = Math.round(baseRate * eventMultiplier);
      setSimCash((prev) => prev + gained);
    }, 2000);

    const botTimer = window.setInterval(() => {
      if (menuOpenRef.current) return;
      if (game.studioProject && !game.studioProject.chatConfig.allowAiReplies) return;
      const lang = getLanguageByCode(selectedLangRef.current);
      const botNames = game.studioProject?.chatConfig.npcNames.length
        ? game.studioProject.chatConfig.npcNames
        : ROOM_PLAYER_NAMES;
      const botName = botNames[Math.floor(Math.random() * botNames.length)];
      const vocabLine = lang.vocab[Math.floor(Math.random() * lang.vocab.length)];
      const activity = playerActivityRef.current;

      const contextComment =
        selectedLangRef.current === 'pt-BR'
          ? `${vocabLine} Vi que ${account.username} está ${activity}!`
          : `${vocabLine} (${account.username}: ${activity})`;

      setChatMessages((prev) => [
        ...prev.slice(-24),
        {
          id: `bot-auto-${Date.now()}`,
          author: `${botName} [Bot]`,
          text: contextComment,
          timestamp: 'Agora',
          isBot: true,
        },
      ]);
    }, 18000);

    let lastBotPairChatMs = 0;
    botChatCallbackRef.current = (botA: string, botB: string) => {
      if (menuOpenRef.current) return;
      if (game.studioProject && !game.studioProject.chatConfig.allowAiReplies) return;
      const now = Date.now();
      if (now - lastBotPairChatMs < 14000) return;
      lastBotPairChatMs = now;
      const lang = getLanguageByCode(selectedLangRef.current);
      const lineA = lang.vocab[Math.floor(Math.random() * lang.vocab.length)];
      const lineB = lang.vocab[Math.floor(Math.random() * lang.vocab.length)];
      setChatMessages((prev) => [
        ...prev.slice(-22),
        {
          id: `bot-pair-a-${now}`,
          author: `${botA} [Bot]`,
          text: `${botB}, ${lineA}`,
          timestamp: 'Agora',
          isBot: true,
        },
        {
          id: `bot-pair-b-${now + 1}`,
          author: `${botB} [Bot]`,
          text: `${botA}, ${lineB}`,
          timestamp: 'Agora',
          isBot: true,
        },
      ]);
    };

    return () => {
      botChatCallbackRef.current = null;
      window.clearInterval(simTimer);
      window.clearInterval(botTimer);
    };
  }, [account.username, eventMultiplier, game.ruleType, game.studioProject]);

  // Swiss Market Periodic Salary Timer
  useEffect(() => {
    if (game.ruleType !== 'supermarket') return;
    const interval = window.setInterval(() => {
      if (menuOpenRef.current) return;
      const rolePay: Record<SwissMarketRole, number> = {
        Repositor: 8,
        Padeiro: 10,
        Acougueiro: 10,
        Caixa: 12,
        Empacotador: 12,
        Gerente: 24,
      };
      const hasDouble = account.ownedPasses.includes('pass_turbo_salary');
      const earned = Math.round(rolePay[marketRoleRef.current] * (hasDouble ? 2 : 1) * eventMultiplier);
      setSessionSalary((s) => s + earned);
      onEarnCoins(earned);
      soundEngine.playCash();
    }, 12000);
    return () => window.clearInterval(interval);
  }, [game.ruleType, account.ownedPasses, eventMultiplier, onEarnCoins]);

  // MyIndustry 1-Second Resource, Pollution & Noise Simulation Tick
  useEffect(() => {
    if (game.ruleType !== 'myindustry') return;
    let coinCounter = 0;
    let goalAwarded = false;

    const recompute = (advanceCredits: boolean) => {
      let waterRate = 0;
      let powerRate = 0;
      let oilRate = 0;
      let gasolineRate = 0;
      let chemicalRate = 0;
      let productRate = 0;
      let pollutionRaw = 0;
      let noiseRaw = 0;
      let pipeCount = 0;
      let hasWaterPlant = false;
      let hasPowerPlant = false;
      let hasOilOrChem = false;
      let hasEcoFilter = false;

      placedMachinesRef.current.forEach((rec) => {
        const d = rec.def;
        const waterBonus = d.category === 'agua' && rec.gx < -18 ? 1.5 : 1;
        waterRate += Math.round(d.waterDelta * waterBonus);
        powerRate += d.powerDelta;
        oilRate += d.oilDelta;
        gasolineRate += d.gasolineDelta;
        chemicalRate += d.chemicalDelta;
        productRate += d.productDelta;
        pollutionRaw += d.pollutionDelta;
        noiseRaw += d.noiseDbDelta;

        if (d.category === 'tubos') pipeCount++;
        if (d.category === 'agua' && d.waterDelta > 0) hasWaterPlant = true;
        if (d.category === 'energia' && d.powerDelta > 0) hasPowerPlant = true;
        if (d.category === 'petroleo' || d.category === 'quimica' || d.category === 'extracao') {
          hasOilOrChem = true;
        }
        if (d.category === 'ambiental') hasEcoFilter = true;
      });

      const pollutionPct = Math.max(0, Math.min(100, pollutionRaw));
      const noiseDb = Math.max(0, Math.min(120, noiseRaw));
      const envPenalty = pollutionPct >= 75 || noiseDb >= 85 ? 0.65 : 1;
      const powerPenalty = powerRate < 0 ? 0.5 : 1;
      const eff = envPenalty * powerPenalty;

      industryEffRef.current = eff;
      industryPowerOkRef.current = powerRate >= 0;
      const prevPoll = industryPollutionRef.current;
      industryPollutionRef.current = pollutionPct;
      if (Math.abs(prevPoll - pollutionPct) > 8) {
        envUpdaterRef.current?.();
      }

      const machineCount = placedMachinesRef.current.size;
      if (advanceCredits && machineCount > 0 && !menuOpenRef.current) {
        const income = Math.max(1, productRate * eff * 0.55 + (powerRate > 0 ? 1.5 : 0.5));
        industryCreditsRef.current += income;
        coinCounter++;
        if (coinCounter % 10 === 0 && productRate > 0) {
          onEarnCoins(3);
        }
      }

      if (!goalAwarded && productRate >= 10 && pollutionPct < 65 && noiseDb < 80) {
        goalAwarded = true;
        setCompletedBanner(true);
      }

      setScoreCount(Math.max(0, Math.floor(productRate)));
      setIndustrySim({
        credits: industryCreditsRef.current,
        waterRate,
        powerRate,
        oilRate,
        gasolineRate,
        chemicalRate,
        productRate: Math.max(0, Math.round(productRate * eff)),
        pollutionPct,
        noiseDb,
        machineCount,
        pipeCount,
        hasWaterPlant,
        hasPowerPlant,
        hasOilOrChem,
        hasEcoFilter,
      });
    };

    recomputeIndustryRef.current = () => recompute(false);
    const timer = window.setInterval(() => recompute(true), 1000);
    return () => {
      recomputeIndustryRef.current = null;
      window.clearInterval(timer);
    };
  }, [game.ruleType, onEarnCoins]);

  // Rocorp Studio Published Script Rules Execution Loop
  useEffect(() => {
    if (game.ruleType !== 'studio_custom' || !game.studioProject?.scriptRules.length) return;
    let seconds = 0;
    const triggeredOnce = new Set<string>();

    const timer = window.setInterval(() => {
      if (menuOpenRef.current) return;
      seconds++;
      const rules = game.studioProject?.scriptRules ?? [];
      for (const rule of rules) {
        if (triggeredOnce.has(rule.id)) continue;

        let curVal = 0;
        if (rule.variable === 'pontos' || rule.variable === 'objetos') curVal = scoreCountRef.current;
        else if (rule.variable === 'moedas') curVal = roCoinsRef.current;
        else if (rule.variable === 'tempo') curVal = seconds;

        const match =
          rule.activeBranch === 'Menor'
            ? curVal < rule.compareValue
            : rule.activeBranch === 'Igual'
            ? curVal === rule.compareValue
            : curVal > rule.compareValue;

        if (!match) continue;
        triggeredOnce.add(rule.id);

        if (rule.action === 'win' || rule.action === 'lose') {
          setScriptOutcomeText(rule.actionValue || (rule.action === 'win' ? 'Vitória!' : 'Fim de jogo!'));
          setCompletedBanner(true);
          if (rule.action === 'win') soundEngine.playCash();
          else soundEngine.playRetroHit();
        } else if (rule.action === 'reward_coins') {
          const amt = Math.max(1, parseInt(rule.actionValue, 10) || 25);
          onEarnCoins(amt);
          soundEngine.playCash();
        } else if (rule.action === 'chat_message') {
          setChatMessages((prev) => [
            ...prev.slice(-24),
            {
              id: `scr-${Date.now()}`,
              author: 'Script Studio',
              text: rule.actionValue || 'Evento de script ativado!',
              timestamp: 'Agora',
              isSystem: true,
            },
          ]);
        } else if (rule.action === 'play_sound') {
          soundEngine.playCash();
        } else if (rule.action === 'set_night') {
          setTimeOfDay('night');
        } else if (rule.action === 'set_rain') {
          setRainEnabled(true);
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [game.ruleType, game.studioProject, onEarnCoins]);

  // Gamepad connection listeners
  useEffect(() => {
    const onConnect = () => setGamepadConnected(true);
    const onDisconnect = () => setGamepadConnected(false);
    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);
    if (navigator.getGamepads && Array.from(navigator.getGamepads()).some(Boolean)) {
      setGamepadConnected(true);
    }
    return () => {
      window.removeEventListener('gamepadconnected', onConnect);
      window.removeEventListener('gamepaddisconnected', onDisconnect);
    };
  }, []);

  // Keyboard Listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }
      const code = e.code;
      keysRef.current[code] = true;
      if (code === 'Space') {
        e.preventDefault();
        jumpQueuedRef.current = true;
      }
      if (code === 'KeyE') {
        actionQueuedRef.current = true;
      }
      if (code === 'Escape') {
        setMenuOpen((prev) => !prev);
      }
      if (game.ruleType === 'myindustry' && code === 'KeyR') {
        setRotationStep((prev) => (prev + 1) % 4);
      }
      if (game.ruleType === 'ro2016') {
        if (code === 'Digit1') setRoTool('sword');
        if (code === 'Digit2') setRoTool('brick');
        if (code === 'Digit3') setRoTool('coil');
        if (code === 'Digit4') setRoTool('flashlight');
      }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        if (emoteRef.current !== 'idle') setEmote('idle');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [game.ruleType]);

  // MAIN THREE.JS SCENE & GAMEPLAY LOOP
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    setScoreCount(0);
    setCompletedBanner(false);

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    const onCtxLost = (ev: Event) => {
      ev.preventDefault();
      setContextError(true);
    };
    const onCtxRestored = () => setContextError(false);
    canvas.addEventListener('webglcontextlost', onCtxLost);
    canvas.addEventListener('webglcontextrestored', onCtxRestored);

    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      60,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      420
    );

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Sky Dome & Lighting Rig
    const skyGeo = new THREE.SphereGeometry(210, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    const hemiLight = new THREE.HemisphereLight('#93C5FD', '#334155', 0.75);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFFBEB', 1.45);
    sunLight.position.set(45, 70, 35);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 160;
    const d = 48;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    let customSkyActive = false;

    const updateEnvironment = () => {
      const t = timeOfDayRef.current;
      const rain = rainEnabledRef.current;

      if (!customSkyActive) {
        const tex = createSkyGradientTexture(t);
        if (skyMat.map) skyMat.map.dispose();
        skyMat.map = tex;
        skyMat.needsUpdate = true;
        scene.background = tex;
      }

      let fogColor =
        t === 'day'
          ? rain
            ? '#64748B'
            : '#BAE6FD'
          : t === 'dawn'
          ? rain
            ? '#334155'
            : '#7C2D12'
          : '#090E1A';
      let fogDensity = rain ? 0.015 : t === 'day' ? 0.0045 : 0.009;
      if (game.biome === 'myindustry' && industryPollutionRef.current > 55) {
        fogColor = t === 'night' ? '#292524' : '#78716C';
        fogDensity = 0.008 + (industryPollutionRef.current - 55) * 0.00025;
      }
      scene.fog = new THREE.FogExp2(fogColor, fogDensity);

      if (game.biome === 'swiss_market') {
        // Interior warehouse lighting stays bright & crisp regardless of exterior time
        hemiLight.intensity = 0.9;
        sunLight.intensity = 1.15;
        sunLight.color.set('#FFFBEB');
        const interiorPoint = scene.getObjectByName('marketInteriorLight') as THREE.PointLight | undefined;
        if (interiorPoint) interiorPoint.intensity = t === 'night' ? 1.8 : 1.1;
      } else if (game.biome === 'cinema_theater') {
        hemiLight.color.set('#E4E4E7');
        hemiLight.groundColor.set('#27272A');
        hemiLight.intensity = 0.72;
        sunLight.color.set('#FCA5A5');
        sunLight.intensity = 0.85;
        scene.fog = new THREE.FogExp2('#18181B', 0.004);
      } else {
        if (t === 'day') {
          hemiLight.color.set('#93C5FD');
          hemiLight.groundColor.set('#3F6212');
          hemiLight.intensity = rain ? 0.55 : 0.78;
          sunLight.color.set('#FFFBEB');
          sunLight.intensity = rain ? 0.75 : 1.5;
          sunLight.position.set(45, 70, 35);
        } else if (t === 'dawn') {
          hemiLight.color.set('#FDBA74');
          hemiLight.groundColor.set('#1E1B4B');
          hemiLight.intensity = 0.62;
          sunLight.color.set('#FB923C');
          sunLight.intensity = rain ? 0.55 : 1.05;
          sunLight.position.set(-60, 22, 40);
        } else {
          hemiLight.color.set('#38BDF8');
          hemiLight.groundColor.set('#020617');
          hemiLight.intensity = 0.42;
          sunLight.color.set('#93C5FD');
          sunLight.intensity = rain ? 0.4 : 0.65;
          sunLight.position.set(-30, 55, -35);
        }
      }
    };

    envUpdaterRef.current = updateEnvironment;

    skyApplierRef.current = (url: string) => {
      if (!url.trim()) {
        customSkyActive = false;
        setSkyboxStatus('Skybox padrão restaurado.');
        updateEnvironment();
        return;
      }
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(
        url.trim(),
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.mapping = THREE.EquirectangularReflectionMapping;
          customSkyActive = true;
          skyMat.map = tex;
          skyMat.needsUpdate = true;
          scene.background = tex;
          setSkyboxStatus('Skybox por URL aplicado!');
        },
        undefined,
        () => {
          setSkyboxStatus('Não foi possível carregar essa URL (verifique CORS ou link direto da imagem).');
        }
      );
    };

    // Build Specific World (Swiss Market, Cinema Theater, RO2016, MyIndustry, Rocorp Studio Published Map, or Low-Poly Worlds)
    let marketData: SwissMarketSceneData | null = null;
    let cinemaData: CinemaTheaterData | null = null;
    let ro2016Data: RO2016SceneData | null = null;
    let worldData: LowPolyWorldData | null = null;
    let myIndustryData: MyIndustryTerrainData | null = null;
    let studioTerrainData: StudioTerrainData | null = null;
    const studioNpcRigs: RiggedAvatar[] = [];
    const studioColliders: { minX: number; maxX: number; minZ: number; maxZ: number; maxY: number }[] = [];
    let ladders: LadderVolume[] = [];
    let collectibles: CollectibleItem[] = [];

    if (game.biome === 'swiss_market') {
      marketData = buildSwissMarketWarehouse(maxAniso);
      scene.add(marketData.group);
      const interiorLight = new THREE.PointLight('#FEF9C3', 1.2, 85, 0.5);
      interiorLight.name = 'marketInteriorLight';
      interiorLight.position.set(0, 11, 0);
      scene.add(interiorLight);
    } else if (game.biome === 'cinema_theater') {
      cinemaData = buildCinemaTheater(maxAniso);
      scene.add(cinemaData.group);
      const cinemaWarmLight = new THREE.PointLight('#FCA5A5', 1.35, 78, 0.65);
      cinemaWarmLight.position.set(0, 11.5, 8);
      scene.add(cinemaWarmLight);
    } else if (game.biome === 'ro2016_classic') {
      ro2016Data = buildRO2016World(seed, maxAniso);
      scene.add(ro2016Data.group);
      ladders = ro2016Data.ladders;
      collectibles = ro2016Data.collectibles;
    } else if (game.biome === 'myindustry') {
      placedMachinesRef.current.clear();
      industryCreditsRef.current = 250;
      industryPollutionRef.current = 0;
      setIndustrySim(INITIAL_INDUSTRY_SIM);
      myIndustryData = buildMyIndustryEmptyWorld(maxAniso);
      scene.add(myIndustryData.group);
    } else if (game.biome === 'studio_custom' && game.studioProject) {
      studioTerrainData = buildStudioTerrain(game.studioProject.terrainStyle, maxAniso);
      scene.add(studioTerrainData.group);

      for (const obj of game.studioProject.objects) {
        const built = buildStudioAssetMesh(obj, maxAniso);
        scene.add(built.group);

        if (obj.behavior === 'collectible' || obj.behavior === 'goal') {
          collectibles.push({
            id: obj.id,
            label: obj.name,
            mesh: built.group,
            position: new THREE.Vector3(obj.pos[0], obj.pos[1], obj.pos[2]),
            collected: false,
          });
        } else if (obj.behavior === 'solid' || obj.behavior === 'platform') {
          built.group.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(built.group);
          studioColliders.push({
            minX: box.min.x,
            maxX: box.max.x,
            minZ: box.min.z,
            maxZ: box.max.z,
            maxY: box.max.y,
          });
        }
        if (obj.behavior === 'npc' && built.npcRig) {
          studioNpcRigs.push(built.npcRig);
        }
      }
    } else {
      worldData = buildLowPolyWorld(game, seed, maxAniso);
      scene.add(worldData.group);
      ladders = worldData.ladders;
      collectibles = worldData.collectibles;
    }

    // Unified Dynamic AI Bots (walk, run, jump, swim, greet & interact with each other)
    interface DynamicBotActor {
      name: string;
      avatar: RiggedAvatar;
      pos: THREE.Vector3;
      velY: number;
      yaw: number;
      homeX: number;
      homeZ: number;
      targetX: number;
      targetZ: number;
      roamRadius: number;
      baseSpeed: number;
      isSprinting: boolean;
      waitTimer: number;
      sprintTimer: number;
      jumpTimer: number;
      interactTimer: number;
      interactCooldown: number;
      emote: EmoteType;
      isGrounded: boolean;
    }

    const dynamicBots: DynamicBotActor[] = [];
    const activeBotNames = game.studioProject?.chatConfig.npcNames.length
      ? game.studioProject.chatConfig.npcNames
      : ROOM_PLAYER_NAMES;

    const getBotGroundY = (x: number, z: number): number => {
      if (worldData) return worldData.getHeightAt(x, z);
      if (myIndustryData) return Math.max(0, myIndustryData.getHeightAt(x, z));
      if (studioTerrainData) return studioTerrainData.getHeightAt(x, z);
      return 0;
    };

    const registerDynamicBot = (
      avatar: RiggedAvatar,
      idx: number,
      cx: number,
      cz: number,
      roamRadius: number
    ) => {
      const angle = idx * 1.9;
      const sx = cx + Math.cos(angle) * Math.min(4, roamRadius * 0.45);
      const sz = cz + Math.sin(angle) * Math.min(4, roamRadius * 0.45);
      const sy = Math.max(
        worldData ? worldData.waterLevel : studioTerrainData ? studioTerrainData.waterLevel : 0,
        getBotGroundY(sx, sz)
      );
      avatar.root.position.set(sx, sy, sz);
      dynamicBots.push({
        name: activeBotNames[idx % activeBotNames.length],
        avatar,
        pos: new THREE.Vector3(sx, sy, sz),
        velY: 0,
        yaw: angle,
        homeX: cx,
        homeZ: cz,
        targetX: cx + Math.cos(angle + 1.1) * roamRadius,
        targetZ: cz + Math.sin(angle + 1.1) * roamRadius,
        roamRadius,
        baseSpeed: 3.1 + (idx % 3) * 0.35,
        isSprinting: idx % 2 === 0,
        waitTimer: 0.4 + idx * 0.3,
        sprintTimer: 3 + idx * 1.2,
        jumpTimer: 2.2 + idx * 0.9,
        interactTimer: 0,
        interactCooldown: 3 + idx,
        emote: 'idle',
        isGrounded: true,
      });
    };

    if (ro2016Data) {
      ro2016Data.npcs.forEach((npc, idx) => {
        registerDynamicBot(npc.avatar, idx, npc.center.x, npc.center.z, Math.max(12, npc.radius * 1.4));
      });
    }

    if (cinemaData) {
      cinemaData.roamingBots.forEach((rb, idx) => {
        registerDynamicBot(rb.avatar, idx, rb.center.x, rb.center.z, rb.radius);
      });
    }

    if (worldData) {
      worldData.npcs.forEach((npc, idx) => {
        registerDynamicBot(npc.avatar, idx, npc.center.x, npc.center.z, Math.max(16, npc.radius * 1.55));
      });
    }

    if (studioTerrainData && studioNpcRigs.length > 0) {
      studioNpcRigs.forEach((rig, idx) => {
        registerDynamicBot(rig, idx, rig.root.position.x, rig.root.position.z, 12);
      });
    }

    if (myIndustryData || (studioTerrainData && studioNpcRigs.length === 0)) {
      const botColors = ['#2563EB', '#DC2626', '#10B981'];
      for (let b = 0; b < 3; b++) {
        const botRig = buildHumanoidAvatar(
          {
            ...account.avatar,
            gender: b % 2 === 0 ? 'Masculino' : 'Feminino',
            pantsColor: botColors[b],
            hat: b === 0 ? 'bone_rocorp' : b === 1 ? 'gorro_suico' : 'capacete_nordico',
            outfit: b === 0 ? 'rocorp_azul' : b === 1 ? 'jaqueta_alpina' : 'viking_couro',
          },
          false
        );
        scene.add(botRig.root);
        registerDynamicBot(botRig, b, (b - 1) * 9, 8 + b * 4, 14);
      }
    }

    // Placement Ghost Indicator for MyIndustry
    const placementGhost = new THREE.Group();
    if (myIndustryData) {
      const ghostMat = new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.42,
      });
      const ghostPad = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 1.94), ghostMat);
      ghostPad.name = 'ghostPad';
      const ghostArrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.55, 4),
        new THREE.MeshBasicMaterial({ color: '#FACC15' })
      );
      ghostArrow.rotation.x = Math.PI / 2;
      ghostArrow.position.set(0, 0.25, 0.72);
      placementGhost.add(ghostPad, ghostArrow);
      placementGhost.visible = false;
      scene.add(placementGhost);
    }

    updateEnvironment();

    // Player Avatar
    const playerRig: RiggedAvatar = buildHumanoidAvatar(account.avatar, game.biome === 'ro2016_classic');
    scene.add(playerRig.root);

    // Player Lantern light (used in dark/night or RO2016 flashlight tool)
    const playerFlashlight = new THREE.PointLight('#FEF08A', 0, 18, 1.5);
    playerFlashlight.position.set(0, 2.2, 0.8);
    playerRig.root.add(playerFlashlight);

    const startZ =
      game.biome === 'swiss_market'
        ? 21
        : game.biome === 'cinema_theater'
        ? 19
        : game.biome === 'ro2016_classic'
        ? 10
        : game.biome === 'studio_custom'
        ? 12
        : 6;
    const startY = worldData
      ? Math.max(worldData.waterLevel + 0.5, worldData.getHeightAt(0, startZ))
      : myIndustryData
      ? Math.max(0, myIndustryData.getHeightAt(0, startZ))
      : studioTerrainData
      ? Math.max(studioTerrainData.waterLevel + 0.5, studioTerrainData.getHeightAt(0, startZ))
      : 0;
    const playerPos = new THREE.Vector3(0, startY, startZ);
    const playerVel = new THREE.Vector3();
    let playerYaw = Math.PI;
    let isGrounded = true;
    let jumpsRemaining = account.ownedPasses.includes('pass_double_jump') ? 2 : 1;

    // Rain Particle System (1400 streaks)
    const rainCount = 1200;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 80;
      rainPositions[i * 3 + 1] = Math.random() * 32;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 80;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: '#BAE6FD',
      size: 0.22,
      transparent: true,
      opacity: 0.65,
    });
    const rainPoints = new THREE.Points(rainGeo, rainMat);
    scene.add(rainPoints);

    // Camera Orbit Controls + MyIndustry Raycast Placement via Mouse Drag & Click
    let camYaw = 0;
    let camPitch = myIndustryData ? 0.58 : 0.42;
    let camDist = myIndustryData ? 14 : 9.5;
    let dragging = false;
    let downMouseX = 0;
    let downMouseY = 0;
    let lastMouseX = 0;
    let lastMouseY = 0;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const colliders =
      marketData?.colliders ??
      cinemaData?.colliders ??
      ro2016Data?.colliders ??
      worldData?.colliders ??
      (studioTerrainData ? studioColliders : []);

    const getSnappedTileAtPointer = (clientX: number, clientY: number): { gx: number; gz: number } | null => {
      if (!myIndustryData) return null;
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(myIndustryData.groundPlane, false);
      if (hits.length === 0) return null;
      const pt = hits[0].point;
      const gx = THREE.MathUtils.clamp(Math.round(pt.x / myIndustryData.gridSize) * myIndustryData.gridSize, -40, 40);
      const gz = THREE.MathUtils.clamp(Math.round(pt.z / myIndustryData.gridSize) * myIndustryData.gridSize, -40, 40);
      return { gx, gz };
    };

    const updateGhostAtPointer = (clientX: number, clientY: number) => {
      if (!myIndustryData) return;
      const activeTool = demolishModeRef.current || selectedMachineRef.current !== null;
      if (!activeTool || menuOpenRef.current) {
        placementGhost.visible = false;
        return;
      }
      const tile = getSnappedTileAtPointer(clientX, clientY);
      if (!tile) {
        placementGhost.visible = false;
        return;
      }
      const key = `${tile.gx},${tile.gz}`;
      const occupied = placedMachinesRef.current.has(key);
      const padMesh = placementGhost.getObjectByName('ghostPad') as THREE.Mesh | undefined;
      if (padMesh) {
        const mat = padMesh.material as THREE.MeshBasicMaterial;
        if (demolishModeRef.current) {
          mat.color.set(occupied ? '#EF4444' : '#64748B');
        } else {
          const canPlace = !occupied && industryCreditsRef.current >= (selectedMachineRef.current?.cost ?? 0);
          mat.color.set(canPlace ? '#38BDF8' : '#EF4444');
        }
      }
      placementGhost.position.set(tile.gx, Math.max(0.06, myIndustryData.getHeightAt(tile.gx, tile.gz) + 0.06), tile.gz);
      placementGhost.rotation.y = rotationStepRef.current * (Math.PI / 2);
      placementGhost.visible = true;
    };

    clearIndustryRef.current = () => {
      if (!myIndustryData) return;
      placedMachinesRef.current.forEach((rec) => {
        myIndustryData!.placedGroup.remove(rec.mesh);
        if (rec.colliderIdx !== null && colliders[rec.colliderIdx]) {
          colliders[rec.colliderIdx] = { minX: 9999, maxX: 9998, minZ: 9999, maxZ: 9998, maxY: 0 };
        }
      });
      placedMachinesRef.current.clear();
      industryCreditsRef.current = 250;
      recomputeIndustryRef.current?.();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== canvas) return;
      dragging = true;
      downMouseX = e.clientX;
      downMouseY = e.clientY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (myIndustryData && !dragging) {
        updateGhostAtPointer(e.clientX, e.clientY);
      }
      if (!dragging) return;
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      camYaw -= dx * 0.0065;
      camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0055, 0.08, 1.25);
    };
    const onPointerUp = (e: PointerEvent) => {
      const wasClick = dragging && Math.hypot(e.clientX - downMouseX, e.clientY - downMouseY) <= 6;
      dragging = false;
      if (wasClick && myIndustryData && e.target === canvas && !menuOpenRef.current) {
        const tile = getSnappedTileAtPointer(e.clientX, e.clientY);
        if (!tile) return;
        const key = `${tile.gx},${tile.gz}`;
        const existing = placedMachinesRef.current.get(key);

        if (demolishModeRef.current) {
          if (existing) {
            myIndustryData.placedGroup.remove(existing.mesh);
            if (existing.colliderIdx !== null && colliders[existing.colliderIdx]) {
              colliders[existing.colliderIdx] = { minX: 9999, maxX: 9998, minZ: 9999, maxZ: 9998, maxY: 0 };
            }
            industryCreditsRef.current += Math.round(existing.def.cost * 0.5);
            placedMachinesRef.current.delete(key);
            soundEngine.playRetroHit();
            recomputeIndustryRef.current?.();
            updateGhostAtPointer(e.clientX, e.clientY);
          }
          return;
        }

        const def = selectedMachineRef.current;
        if (!def || existing || industryCreditsRef.current < def.cost) return;

        const built = buildIndustryMachineMesh(def, maxAniso);
        const py = Math.max(0, myIndustryData.getHeightAt(tile.gx, tile.gz));
        built.group.position.set(tile.gx, py, tile.gz);
        built.group.rotation.y = rotationStepRef.current * (Math.PI / 2);
        myIndustryData.placedGroup.add(built.group);

        let colliderIdx: number | null = null;
        if (
          def.category !== 'tubos' &&
          def.category !== 'logistica' &&
          Math.hypot(playerPos.x - tile.gx, playerPos.z - tile.gz) > 1.35
        ) {
          colliderIdx = colliders.length;
          colliders.push({
            minX: tile.gx - 0.85,
            maxX: tile.gx + 0.85,
            minZ: tile.gz - 0.85,
            maxZ: tile.gz + 0.85,
            maxY: py + 1.85,
          });
        }

        industryCreditsRef.current -= def.cost;
        placedMachinesRef.current.set(key, {
          key,
          gx: tile.gx,
          gz: tile.gz,
          def,
          mesh: built.group,
          spinners: built.spinners,
          glowMeshes: built.glowMeshes,
          colliderIdx,
        });
        soundEngine.playClimb();
        recomputeIndustryRef.current?.();
        updateGhostAtPointer(e.clientX, e.clientY);
      }
    };
    const onWheel = (e: WheelEvent) => {
      camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.008, 4.5, 24);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Physics helpers
    const playerRadius = 0.55;
    let stepTimer = 0;
    let swimTimer = 0;
    let climbTimer = 0;
    let prevTool: RO2016Tool | null = null;
    let swingFrame = false;

    const getGroundY = (x: number, z: number): number => {
      let base = 0;
      if (worldData) base = worldData.getHeightAt(x, z);
      else if (myIndustryData) base = myIndustryData.getHeightAt(x, z);
      else if (studioTerrainData) base = studioTerrainData.getHeightAt(x, z);
      for (const box of colliders) {
        if (x >= box.minX - playerRadius && x <= box.maxX + playerRadius && z >= box.minZ - playerRadius && z <= box.maxZ + playerRadius) {
          if (playerPos.y >= box.maxY - 0.85) {
            base = Math.max(base, box.maxY);
          }
        }
      }
      return base;
    };

    const resolveHorizontalCollisions = (nx: number, nz: number): [number, number] => {
      let rx = nx;
      let rz = nz;

      // Bounds
      if (marketData) {
        rx = THREE.MathUtils.clamp(rx, marketData.bounds.minX, marketData.bounds.maxX);
        rz = THREE.MathUtils.clamp(rz, marketData.bounds.minZ, marketData.bounds.maxZ);
      } else if (cinemaData) {
        rx = THREE.MathUtils.clamp(rx, cinemaData.bounds.minX, cinemaData.bounds.maxX);
        rz = THREE.MathUtils.clamp(rz, cinemaData.bounds.minZ, cinemaData.bounds.maxZ);
      } else {
        rx = THREE.MathUtils.clamp(rx, -68, 68);
        rz = THREE.MathUtils.clamp(rz, -68, 68);
      }

      // Hill steepness collision (for low-poly hills!)
      if (worldData) {
        const curH = worldData.getHeightAt(playerPos.x, playerPos.z);
        const targetH = worldData.getHeightAt(rx, rz);
        const dist = Math.hypot(rx - playerPos.x, rz - playerPos.z);
        if (dist > 0.001 && targetH - curH > dist * 1.15 && playerPos.y < targetH - 0.5) {
          // Steep cliff slope blocks horizontal entry
          rx = playerPos.x;
          rz = playerPos.z;
        }
      }

      // Solid AABB colliders (buildings, market aisles, counters, watchtower walls)
      for (const box of colliders) {
        if (playerPos.y >= box.maxY - 0.35) continue;
        const cMinX = box.minX - playerRadius;
        const cMaxX = box.maxX + playerRadius;
        const cMinZ = box.minZ - playerRadius;
        const cMaxZ = box.maxZ + playerRadius;

        if (rx > cMinX && rx < cMaxX && rz > cMinZ && rz < cMaxZ) {
          const dLeft = Math.abs(rx - cMinX);
          const dRight = Math.abs(cMaxX - rx);
          const dBack = Math.abs(rz - cMinZ);
          const dFront = Math.abs(cMaxZ - rz);
          const minD = Math.min(dLeft, dRight, dBack, dFront);
          if (minD === dLeft) rx = cMinX;
          else if (minD === dRight) rx = cMaxX;
          else if (minD === dBack) rz = cMinZ;
          else rz = cMaxZ;
        }
      }

      return [rx, rz];
    };

    let lastScreenDrawMs = 0;
    let lastTvClipCheckTime = -1;
    let prevTvMovieId = '';
    const triggeredTvClips = new Set<string>();

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      // Sync RO2016 active tool & flashlight
      if (game.ruleType === 'ro2016') {
        if (prevTool !== roToolRef.current) {
          prevTool = roToolRef.current;
          playerRig.setTool(prevTool);
        }
        playerFlashlight.intensity = prevTool === 'flashlight' ? 2.5 : 0;
      } else {
        playerFlashlight.intensity = timeOfDayRef.current === 'night' ? 1.1 : 0;
      }

      // Poll USB / Wireless Gamepad
      let padX = 0;
      let padY = 0;
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads[0];
      if (pad) {
        if (Math.abs(pad.axes[0] ?? 0) > 0.18) padX = pad.axes[0];
        if (Math.abs(pad.axes[1] ?? 0) > 0.18) padY = pad.axes[1];
        if (Math.abs(pad.axes[2] ?? 0) > 0.2) camYaw -= pad.axes[2] * dt * 2.4;
        if (Math.abs(pad.axes[3] ?? 0) > 0.2) {
          camPitch = THREE.MathUtils.clamp(camPitch + pad.axes[3] * dt * 1.6, 0.08, 1.25);
        }
        if (pad.buttons[0]?.pressed) jumpQueuedRef.current = true;
        if (pad.buttons[2]?.pressed) actionQueuedRef.current = true;
      }

      // Movement Input
      let inX = joyVecRef.current.x + padX;
      let inZ = joyVecRef.current.y + padY;
      const keys = keysRef.current;
      if (keys['KeyW'] || keys['ArrowUp']) inZ -= 1;
      if (keys['KeyS'] || keys['ArrowDown']) inZ += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) inX -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) inX += 1;

      const mag = Math.hypot(inX, inZ);
      if (mag > 1) {
        inX /= mag;
        inZ /= mag;
      }

      let moveSpeed = 7.4;
      if (keys['ShiftLeft'] || keys['ShiftRight'] || sprintToggleRef.current) moveSpeed *= 1.48;
      if (account.ownedPasses.includes('pass_speed')) moveSpeed *= 1.35;
      if (game.ruleType === 'ro2016' && roToolRef.current === 'coil') moveSpeed *= 1.45;

      // Transform input relative to camera yaw
      const sinY = Math.sin(camYaw);
      const cosY = Math.cos(camYaw);
      _moveDir.set(inX * cosY + inZ * sinY, 0, -inX * sinY + inZ * cosY);

      const curSpeed = _moveDir.length() * moveSpeed;

      // Ladder check
      let isClimbing = false;
      for (const lad of ladders) {
        if (
          playerPos.x >= lad.minX &&
          playerPos.x <= lad.maxX &&
          playerPos.z >= lad.minZ &&
          playerPos.z <= lad.maxZ &&
          playerPos.y < lad.maxY
        ) {
          isClimbing = true;
          if (Math.abs(inZ) > 0.1 || keys['Space']) {
            playerVel.y = 5.5;
            climbTimer += dt;
            if (climbTimer > 0.28) {
              climbTimer = 0;
              soundEngine.playClimb();
            }
          } else {
            playerVel.y = 0;
          }
          break;
        }
      }

      // Ocean Swimming check
      const waterY = worldData
        ? worldData.waterLevel
        : studioTerrainData
        ? studioTerrainData.waterLevel
        : -99;
      const isSwimming = playerPos.y <= waterY + 0.08 && !isClimbing;

      if (!menuOpenRef.current) {
        if (curSpeed > 0.1) {
          const nx = playerPos.x + _moveDir.x * moveSpeed * dt;
          const nz = playerPos.z + _moveDir.z * moveSpeed * dt;
          const [rx, rz] = resolveHorizontalCollisions(nx, nz);
          playerPos.x = rx;
          playerPos.z = rz;

          const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
          let diff = targetYaw - playerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerYaw += diff * Math.min(1, dt * 12);

          if (isGrounded && !isSwimming && !isClimbing) {
            stepTimer += dt;
            if (stepTimer > (moveSpeed > 9 ? 0.25 : 0.36)) {
              stepTimer = 0;
              soundEngine.playStep(game.biome === 'swiss_market' ? 'tile' : 'grass');
            }
          }
          if (isSwimming) {
            swimTimer += dt;
            if (swimTimer > 0.45) {
              swimTimer = 0;
              soundEngine.playSwim();
            }
          }
        }

        // Jump & Gravity
        if (jumpQueuedRef.current) {
          jumpQueuedRef.current = false;
          if (isSwimming) {
            playerVel.y = 5.2;
            soundEngine.playSwim();
          } else if (jumpsRemaining > 0) {
            const jumpPower = game.ruleType === 'ro2016' && roToolRef.current === 'coil' ? 14.5 : 10.6;
            playerVel.y = jumpPower;
            isGrounded = false;
            jumpsRemaining--;
            soundEngine.playJump(game.ruleType === 'ro2016');
          }
        }

        if (!isClimbing) {
          playerVel.y -= (isSwimming ? 7 : 25) * dt;
          playerPos.y += playerVel.y * dt;
        }

        const groundY = getGroundY(playerPos.x, playerPos.z);
        if (isSwimming) {
          if (playerPos.y < waterY - 0.35) {
            playerPos.y = waterY - 0.35;
            if (playerVel.y < 0) playerVel.y = 0;
          }
          isGrounded = false;
          jumpsRemaining = account.ownedPasses.includes('pass_double_jump') ? 2 : 1;
        } else if (playerPos.y <= groundY) {
          playerPos.y = groundY;
          playerVel.y = 0;
          isGrounded = true;
          jumpsRemaining = account.ownedPasses.includes('pass_double_jump') ? 2 : 1;
        } else {
          isGrounded = false;
        }
      }

      playerRig.root.position.copy(playerPos);
      playerRig.root.rotation.y = playerYaw;
      playerRig.animate(elapsed, dt, {
        speed: menuOpenRef.current ? 0 : curSpeed,
        isGrounded,
        isSwimming,
        isClimbing,
        emote: emoteRef.current,
        swinging: swingFrame,
      });
      swingFrame = false;

      // Update Swiss Market NPCs (walk, sprint bursts, hops & greetings) & Station Proximity
      if (marketData && !menuOpenRef.current) {
        marketData.npcs.forEach((npc, idx) => {
          const distToPlayer = npc.avatar.root.position.distanceTo(playerPos);
          if (distToPlayer < 3.0) {
            npc.avatar.root.rotation.y = Math.atan2(
              playerPos.x - npc.avatar.root.position.x,
              playerPos.z - npc.avatar.root.position.z
            );
            npc.avatar.animate(elapsed, dt, {
              speed: 0,
              isGrounded: true,
              isSwimming: false,
              isClimbing: false,
              emote: 'saudacao',
            });
            return;
          }
          if (npc.waitTimer > 0) {
            npc.waitTimer -= dt;
            npc.avatar.animate(elapsed, dt, {
              speed: 0,
              isGrounded: true,
              isSwimming: false,
              isClimbing: false,
              emote: 'idle',
            });
            return;
          }
          const target = npc.waypoints[npc.currentWp];
          const dx = target.x - npc.avatar.root.position.x;
          const dz = target.z - npc.avatar.root.position.z;
          const dTo = Math.hypot(dx, dz);
          if (dTo < 0.45) {
            npc.currentWp = (npc.currentWp + 1) % npc.waypoints.length;
            npc.waitTimer = npc.isCustomer ? 1.3 : 2.1;
          } else {
            const sprintBoost = Math.sin(elapsed * 0.45 + idx * 1.7) > 0.35 ? 1.55 : 1.0;
            const spd = npc.speed * sprintBoost;
            npc.avatar.root.position.x += (dx / dTo) * spd * dt;
            npc.avatar.root.position.z += (dz / dTo) * spd * dt;
            const hop = Math.max(0, Math.sin(elapsed * 3.1 + idx * 2.1) - 0.88) * 3.8;
            npc.avatar.root.position.y = hop;
            npc.avatar.root.rotation.y = Math.atan2(dx, dz);
            npc.avatar.animate(elapsed, dt, {
              speed: spd,
              isGrounded: hop < 0.05,
              isSwimming: false,
              isClimbing: false,
              emote: 'idle',
            });
          }
        });

        let foundPrompt = '';
        for (const st of marketData.stations) {
          st.markerMesh.rotation.y += dt * 1.4;
          if (playerPos.distanceTo(st.position) < 3.4) {
            foundPrompt = `${st.label}: ${st.actionText}`;
            if (actionQueuedRef.current) {
              actionQueuedRef.current = false;
              if (st.role === 'Gerente' && marketRoleRef.current !== 'Gerente') {
                setManagerPromptMsg('Desbloqueie o cargo Gerente por 150 RoCoins no painel superior!');
              } else {
                const mult = account.ownedPasses.includes('pass_turbo_salary') ? 2 : 1;
                const bonus = st.rewardCoins * mult;
                setScoreCount((c) => c + 1);
                setSessionSalary((s) => s + bonus);
                onEarnCoins(bonus);
                soundEngine.playCash();
              }
            }
            break;
          }
        }
        setNearbyPrompt(foundPrompt);
      }

      // Faça Seu Filme: Cinema Theater Screen, Seated Audience Bots & Interactive Stations
      if (cinemaData) {
        cinemaData.seatedBots.forEach((sb, idx) => {
          const cheer = Math.sin(elapsed * 0.8 + idx * 2.1) > 0.72;
          sb.avatar.animate(elapsed, dt, {
            speed: 0,
            isGrounded: true,
            isSwimming: false,
            isClimbing: false,
            emote: cheer ? 'vitoria' : 'idle',
          });
        });

        const beamMat = cinemaData.projectorBeam.material as THREE.MeshBasicMaterial;
        beamMat.opacity = 0.08 + Math.sin(elapsed * 3.1) * 0.02;

        const list = cinemaMoviesRef.current;
        const activeMovie =
          list.find((m) => m.id === activeTvMovieIdRef.current) || list[0] || INITIAL_CINEMA_MOVIES[0];

        if (activeMovie) {
          const dur = Math.max(4, activeMovie.durationSec || 12);
          const movieTime = elapsed % dur;

          if (prevTvMovieId !== activeMovie.id || movieTime < lastTvClipCheckTime) {
            triggeredTvClips.clear();
            prevTvMovieId = activeMovie.id;
          }
          lastTvClipCheckTime = movieTime;

          // Preload any media URLs used by the movie
          if (activeMovie.backgroundMediaUrl && !cinemaImgCacheRef.current.has(activeMovie.backgroundMediaUrl)) {
            const bgImg = new Image();
            bgImg.crossOrigin = 'anonymous';
            bgImg.src = activeMovie.backgroundMediaUrl;
            cinemaImgCacheRef.current.set(activeMovie.backgroundMediaUrl, bgImg);
          }
          activeMovie.clips.forEach((clip) => {
            if (clip.mediaUrl && clip.kind === 'media_image' && !cinemaImgCacheRef.current.has(clip.mediaUrl)) {
              const img = new Image();
              img.crossOrigin = 'anonymous';
              img.src = clip.mediaUrl;
              cinemaImgCacheRef.current.set(clip.mediaUrl, img);
            }
          });

          if (tvSoundEnabledRef.current && !menuOpenRef.current) {
            activeMovie.clips.forEach((clip) => {
              if (movieTime >= clip.startTime && movieTime <= clip.endTime && !triggeredTvClips.has(clip.id)) {
                triggeredTvClips.add(clip.id);
                if (clip.kind === 'speech' && clip.text) {
                  speakMovieText(clip.text, clip.voiceStyle || 'sr_normal');
                } else if (clip.kind === 'music_sfx') {
                  soundEngine.playMovieEffect(clip.audioPreset || 'aplausos');
                }
              }
            });
          }

          const nowPerf = performance.now();
          if (nowPerf - lastScreenDrawMs >= 55) {
            lastScreenDrawMs = nowPerf;
            renderMovieFrameToContext(
              cinemaData.screenCtx,
              cinemaData.screenCanvas.width,
              cinemaData.screenCanvas.height,
              activeMovie,
              movieTime,
              cinemaImgCacheRef.current
            );
            cinemaData.screenTexture.needsUpdate = true;
          }
        }

        if (!menuOpenRef.current) {
          let cinemaPrompt = '';
          for (const st of cinemaData.stations) {
            st.markerMesh.rotation.y += dt * 1.7;
            if (playerPos.distanceTo(st.position) < 3.6) {
              cinemaPrompt = `${st.label}: ${st.actionText}`;
              if (actionQueuedRef.current) {
                actionQueuedRef.current = false;
                if (st.id === 'editor') {
                  setEditingMovie(createBlankMovie());
                  setMovieEditorOpen(true);
                } else {
                  setTvSelectorOpen(true);
                }
              }
              break;
            }
          }
          setNearbyPrompt(cinemaPrompt);
        }
      }

      // RO2016 Tool Action & Smoke
      if (ro2016Data) {
        ro2016Data.smokeCubes.forEach((cube, idx) => {
          cube.position.y = 11 + ((elapsed * 1.6 + idx * 1.3) % 5.5);
          cube.rotation.y += dt;
        });

        if (actionQueuedRef.current) {
          actionQueuedRef.current = false;
          swingFrame = true;
          if (roToolRef.current === 'brick') {
            const bx = Math.round(playerPos.x + Math.sin(playerYaw) * 2.8);
            const bz = Math.round(playerPos.z + Math.cos(playerYaw) * 2.8);
            const palette = ['#EF4444', '#2563EB', '#FACC15', '#10B981'];
            const color = palette[Math.floor(Math.random() * palette.length)];
            const brick = new THREE.Mesh(
              new THREE.BoxGeometry(2, 1.2, 2),
              new THREE.MeshStandardMaterial({ map: createStudTexture(color, 1, 1, maxAniso), roughness: 0.4 })
            );
            brick.position.set(bx, Math.max(0.6, Math.round(playerPos.y) + 0.6), bz);
            brick.castShadow = true;
            brick.receiveShadow = true;
            ro2016Data.placedBricksGroup.add(brick);
            soundEngine.playClimb();
          } else {
            soundEngine.playRetroHit();
          }
        }
      }

      // Low-Poly World Wind Grass, Spinning Windmill & Ocean Waves
      if (worldData) {
        if (worldData.grassMesh && windStrengthRef.current > 0.01) {
          const wAmp = 0.08 + windStrengthRef.current * 0.38;
          const count = worldData.grassBaseTransforms.length;
          for (let i = 0; i < count; i++) {
            const t = worldData.grassBaseTransforms[i];
            const sway = Math.sin(elapsed * (2.2 + windStrengthRef.current * 3.5) + t.x * 0.35 + t.z * 0.25) * wAmp;
            _dummyObj.position.set(t.x, t.y, t.z);
            _dummyObj.rotation.set(sway, t.rotY, sway * 0.5);
            _dummyObj.scale.setScalar(t.scale);
            _dummyObj.updateMatrix();
            worldData.grassMesh.setMatrixAt(i, _dummyObj.matrix);
          }
          worldData.grassMesh.instanceMatrix.needsUpdate = true;
        }

        if (worldData.oceanMesh) {
          worldData.oceanMesh.position.y = worldData.waterLevel + Math.sin(elapsed * 1.4) * 0.14;
        }

        worldData.spinningProps.forEach((p) => {
          p.rotation.z += dt * (0.8 + windStrengthRef.current * 2.2);
        });

        if (actionQueuedRef.current) {
          actionQueuedRef.current = false;
          swingFrame = true;
        }
      }

      // Unified Dynamic AI Bots Simulation: Walk, Auto-Run, Jump, Swim & Interact
      if (!menuOpenRef.current && dynamicBots.length > 0) {
        // Pairwise bot-to-bot interaction check
        for (let i = 0; i < dynamicBots.length; i++) {
          const b1 = dynamicBots[i];
          if (b1.interactTimer > 0 || b1.interactCooldown > 0) continue;
          for (let j = i + 1; j < dynamicBots.length; j++) {
            const b2 = dynamicBots[j];
            if (b2.interactTimer > 0 || b2.interactCooldown > 0) continue;
            const dist = b1.pos.distanceTo(b2.pos);
            if (dist < 2.9) {
              b1.interactTimer = 2.0;
              b2.interactTimer = 2.0;
              b1.interactCooldown = 12;
              b2.interactCooldown = 12;
              b1.emote = Math.random() > 0.35 ? 'saudacao' : 'vitoria';
              b2.emote = Math.random() > 0.35 ? 'saudacao' : 'vitoria';
              b1.yaw = Math.atan2(b2.pos.x - b1.pos.x, b2.pos.z - b1.pos.z);
              b2.yaw = Math.atan2(b1.pos.x - b2.pos.x, b1.pos.z - b2.pos.z);
              botChatCallbackRef.current?.(b1.name, b2.name);
              break;
            }
          }
        }

        dynamicBots.forEach((bot) => {
          bot.interactCooldown = Math.max(0, bot.interactCooldown - dt);
          const groundY = getBotGroundY(bot.pos.x, bot.pos.z);
          const inWater = waterY > -50 && bot.pos.y <= waterY + 0.08;

          // If interacting with another bot, greet in place
          if (bot.interactTimer > 0) {
            bot.interactTimer -= dt;
            bot.avatar.root.position.copy(bot.pos);
            bot.avatar.root.rotation.y = bot.yaw;
            bot.avatar.animate(elapsed, dt, {
              speed: 0,
              isGrounded: !inWater,
              isSwimming: inWater,
              isClimbing: false,
              emote: bot.emote,
            });
            return;
          }

          // Greet nearby player briefly
          const distToPlayer = bot.pos.distanceTo(playerPos);
          if (distToPlayer < 3.4) {
            const targetYaw = Math.atan2(playerPos.x - bot.pos.x, playerPos.z - bot.pos.z);
            bot.yaw += (targetYaw - bot.yaw) * Math.min(1, dt * 8);
            bot.avatar.root.position.copy(bot.pos);
            bot.avatar.root.rotation.y = bot.yaw;
            bot.avatar.animate(elapsed, dt, {
              speed: 0,
              isGrounded: !inWater,
              isSwimming: inWater,
              isClimbing: false,
              emote: 'saudacao',
            });
            return;
          }

          // Sprint & jump autonomous timers
          bot.sprintTimer -= dt;
          if (bot.sprintTimer <= 0) {
            bot.isSprinting = Math.random() < 0.55;
            bot.sprintTimer = 2.5 + Math.random() * 4.5;
          }

          bot.jumpTimer -= dt;
          if (bot.jumpTimer <= 0 && bot.isGrounded && !inWater) {
            bot.velY = 9.4;
            bot.isGrounded = false;
            bot.jumpTimer = 2.8 + Math.random() * 5.2;
          }

          let moveSpd = 0;
          if (bot.waitTimer > 0) {
            bot.waitTimer -= dt;
          } else {
            const dx = bot.targetX - bot.pos.x;
            const dz = bot.targetZ - bot.pos.z;
            const distToTarget = Math.hypot(dx, dz);
            if (distToTarget < 1.1) {
              bot.waitTimer = 0.6 + Math.random() * 1.4;
              const angle = Math.random() * Math.PI * 2;
              const dist = 4 + Math.random() * bot.roamRadius;
              bot.targetX = THREE.MathUtils.clamp(bot.homeX + Math.cos(angle) * dist, -58, 58);
              bot.targetZ = THREE.MathUtils.clamp(bot.homeZ + Math.sin(angle) * dist, -58, 58);
            } else {
              const spd = inWater ? 4.2 : bot.baseSpeed * (bot.isSprinting ? 1.85 : 1.0);
              moveSpd = spd;
              let nx = bot.pos.x + (dx / distToTarget) * spd * dt;
              let nz = bot.pos.z + (dz / distToTarget) * spd * dt;

              // Simple solid collider push-out so bots steer cleanly around buildings/machines
              let blocked = false;
              for (const box of colliders) {
                if (bot.pos.y >= box.maxY - 0.35) continue;
                if (nx > box.minX - 0.55 && nx < box.maxX + 0.55 && nz > box.minZ - 0.55 && nz < box.maxZ + 0.55) {
                  blocked = true;
                  break;
                }
              }
              if (blocked) {
                const angle = Math.random() * Math.PI * 2;
                bot.targetX = THREE.MathUtils.clamp(bot.homeX + Math.cos(angle) * bot.roamRadius, -58, 58);
                bot.targetZ = THREE.MathUtils.clamp(bot.homeZ + Math.sin(angle) * bot.roamRadius, -58, 58);
                if (bot.isGrounded && !inWater) {
                  bot.velY = 8.8;
                  bot.isGrounded = false;
                }
              } else {
                bot.pos.x = nx;
                bot.pos.z = nz;
              }

              const targetYaw = Math.atan2(dx, dz);
              let diff = targetYaw - bot.yaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              bot.yaw += diff * Math.min(1, dt * 8);
            }
          }

          // Vertical physics & water swimming buoyancy
          if (inWater) {
            bot.velY = 0;
            bot.pos.y = waterY - 0.24 + Math.sin(elapsed * 2.8 + bot.homeX) * 0.08;
            bot.isGrounded = false;
          } else {
            bot.velY -= 24 * dt;
            bot.pos.y += bot.velY * dt;
            const nextGround = getBotGroundY(bot.pos.x, bot.pos.z);
            if (bot.pos.y <= nextGround) {
              bot.pos.y = nextGround;
              bot.velY = 0;
              bot.isGrounded = true;
            } else {
              bot.isGrounded = false;
            }
          }

          bot.avatar.root.position.copy(bot.pos);
          bot.avatar.root.rotation.y = bot.yaw;
          bot.avatar.animate(elapsed, dt, {
            speed: moveSpd,
            isGrounded: bot.isGrounded,
            isSwimming: inWater,
            isClimbing: false,
            emote: 'idle',
          });
        });
      }

      // Track real-time player activity so AI Bots always know what the player is doing
      if (emoteRef.current !== 'idle') {
        playerActivityRef.current = `fazendo a pose ${emoteRef.current}`;
      } else if (isClimbing) {
        playerActivityRef.current = 'escalando uma escada alta';
      } else if (isSwimming) {
        playerActivityRef.current = 'nadando no oceano';
      } else if (game.ruleType === 'cinema') {
        playerActivityRef.current = movieEditorOpen
          ? 'criando um filme no editor do Faça Seu Filme'
          : 'assistindo ao filme na tela do cinema';
      } else if (game.ruleType === 'myindustry') {
        playerActivityRef.current =
          placedMachinesRef.current.size === 0
            ? 'planejando o terreno vazio do MyIndustry'
            : `operando ${placedMachinesRef.current.size} máquinas industriais`;
      } else if (game.ruleType === 'supermarket') {
        playerActivityRef.current = `trabalhando como ${marketRoleRef.current} no Mercado Suíço`;
      } else if (game.ruleType === 'ro2016') {
        playerActivityRef.current = `usando a ferramenta ${roToolRef.current} no RO2016`;
      } else if (curSpeed > 0.5) {
        playerActivityRef.current = `explorando ${game.title} (${scoreCountRef.current}/${game.targetCount})`;
      } else {
        playerActivityRef.current = `observando a paisagem de ${game.title}`;
      }

      // MyIndustry placed machine spinner animations
      if (myIndustryData) {
        const spinSpeed = dt * (industryPowerOkRef.current ? 2.4 * industryEffRef.current : 0.35);
        placedMachinesRef.current.forEach((rec) => {
          rec.spinners.forEach((sp) => {
            sp.rotation.z += spinSpeed;
            sp.rotation.y += spinSpeed * 0.5;
          });
        });
      }

      // Rocorp Studio water waves
      if (studioTerrainData && studioTerrainData.waterMesh) {
        studioTerrainData.waterMesh.position.y =
          studioTerrainData.waterLevel + Math.sin(elapsed * 1.4) * 0.12;
      }

      // Collectibles check (RO2016 + Low-Poly Worlds)
      if (collectibles.length > 0) {
        for (const item of collectibles) {
          if (item.collected) continue;
          item.mesh.rotation.y += dt * 1.8;
          if (playerPos.distanceTo(item.position) < 2.3) {
            item.collected = true;
            item.mesh.visible = false;
            soundEngine.playCash();
            onEarnCoins(15);
            setScoreCount((prev) => {
              const next = prev + 1;
              if (next >= collectibles.length) {
                setCompletedBanner(true);
              }
              return next;
            });
          }
        }
      }

      // Rain particle animation
      rainPoints.visible =
        rainEnabledRef.current && game.biome !== 'swiss_market' && game.biome !== 'cinema_theater';
      if (rainPoints.visible) {
        const posArr = rainGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < rainCount; i++) {
          posArr[i * 3 + 1] -= dt * 28;
          if (posArr[i * 3 + 1] < 0) {
            posArr[i * 3] = playerPos.x + (Math.random() - 0.5) * 70;
            posArr[i * 3 + 1] = 28 + Math.random() * 6;
            posArr[i * 3 + 2] = playerPos.z + (Math.random() - 0.5) * 70;
          }
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      // Smooth third-person camera follow
      _camTarget.set(playerPos.x, playerPos.y + 1.8, playerPos.z);
      const horizD = Math.cos(camPitch) * camDist;
      const vertD = Math.sin(camPitch) * camDist;
      _camDesired.set(
        playerPos.x + Math.sin(camYaw) * horizD,
        playerPos.y + 1.8 + vertD,
        playerPos.z + Math.cos(camYaw) * horizD
      );
      if (game.biome === 'swiss_market' || game.biome === 'cinema_theater') {
        _camDesired.y = Math.min(_camDesired.y, 12.2);
      }
      camera.position.lerp(_camDesired, Math.min(1, dt * 10));
      camera.lookAt(_camTarget);
      skyDome.position.copy(playerPos);

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      clearIndustryRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      canvas.removeEventListener('webglcontextlost', onCtxLost);
      canvas.removeEventListener('webglcontextrestored', onCtxRestored);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [game, seed]);

  // Handlers
  const handleSelectRole = (role: SwissMarketRole) => {
    setManagerPromptMsg('');
    if (role === 'Gerente' && !account.managerUnlockedInMarket && !account.ownedPasses.includes('pass_manager_market')) {
      const ok = onUnlockManager();
      if (!ok) {
        setManagerPromptMsg('Você precisa de 150 RoCoins para ser Gerente! Ganhe atendendo clientes ou assistindo Google Ads.');
        return;
      }
      soundEngine.playCash();
    }
    setMarketRole(role);
  };

  const handleSendChat = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const rawText = chatInput.trim();
      if (!rawText) return;
      setChatInput('');

      // Minor-safe chat moderation (censors profanity, politics, accidents, spam, toxicity with ***; preserves Jesus, Deus, São Brás, São Bento)
      const mod = moderateChatMessage(rawText);

      const myMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        author: account.username,
        text: mod.sanitized,
        timestamp: 'Agora',
      };
      setChatMessages((prev) => {
        const next = [...prev.slice(-22), myMsg];
        if (mod.flagged && mod.botWarning) {
          next.push({
            id: `mod-${Date.now()}`,
            author: 'Moderador Bot',
            text: mod.botWarning,
            timestamp: 'Agora',
            isSystem: true,
            isBot: true,
          });
        }
        return next;
      });

      if (game.studioProject && !game.studioProject.chatConfig.allowAiReplies) {
        return;
      }

      const activeNames = game.studioProject?.chatConfig.npcNames.length
        ? game.studioProject.chatConfig.npcNames
        : ROOM_PLAYER_NAMES;
      const langObj = getLanguageByCode(selectedLanguageCode);

      try {
        const res = await fetch('/api/ai/chat-reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gameTitle: game.title,
            biome: game.biome,
            playerMessage: mod.sanitized,
            roomPlayers: activeNames,
            senderName: account.username,
            languageName: langObj.name,
            serverCountry: server.country,
            playerActivity: playerActivityRef.current,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.replies) && data.replies.length > 0) {
            const incoming: ChatMessage[] = data.replies.map((r: { author: string; text: string }, idx: number) => ({
              id: `ai-${Date.now()}-${idx}`,
              author: `${r.author || activeNames[idx % activeNames.length]} [Bot]`,
              text: moderateChatMessage(r.text).sanitized,
              timestamp: 'Agora',
              isBot: true,
            }));
            setTimeout(() => {
              setChatMessages((prev) => [...prev.slice(-24), ...incoming]);
            }, 650);
            return;
          }
        }
      } catch {
        // Use context-aware 53-language bot reply below if API offline
      }

      setTimeout(() => {
        const responder = activeNames[Math.floor(Math.random() * activeNames.length)];
        const vocabSample = langObj.vocab[Math.floor(Math.random() * langObj.vocab.length)];
        const lower = mod.sanitized.toLowerCase();
        const fallback =
          game.ruleType === 'supermarket' && lower.includes('gerente')
            ? `${vocabSample} Para virar gerente precisa juntar 150 moedas!`
            : game.ruleType === 'myindustry'
            ? `${vocabSample} Vi você ${playerActivityRef.current}!`
            : `${vocabSample} (${playerActivityRef.current})`;
        setChatMessages((prev) => [
          ...prev.slice(-24),
          { id: `fb-${Date.now()}`, author: `${responder} [Bot]`, text: fallback, timestamp: 'Agora', isBot: true },
        ]);
      }, 700);
    },
    [chatInput, account.username, game.title, game.biome, game.ruleType, game.studioProject, selectedLanguageCode, server.country]
  );

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleTrackChange = (track: BuiltInMusicTrack) => {
    setMusicTrack(track);
    setMusicStatus('');
    soundEngine.unlock();
    soundEngine.startMusic(track);
  };

  const handlePlayCustomMusicUrl = () => {
    if (!musicUrlInput.trim()) return;
    soundEngine.unlock();
    soundEngine
      .playCustomMusicUrl(musicUrlInput.trim())
      .then(() => setMusicStatus('Reproduzindo áudio por URL'))
      .catch(() => setMusicStatus('Falha ao carregar áudio dessa URL'));
  };

  const handleUploadAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    soundEngine.unlock();
    soundEngine
      .playCustomMusicUrl(objUrl)
      .then(() => setMusicStatus(`Tocando: ${file.name}`))
      .catch(() => setMusicStatus('Não foi possível reproduzir este arquivo'));
  };

  // Virtual Joystick Pointer Handling
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  return (
    <div className="fixed inset-0 z-30 bg-[#07090F] overflow-hidden select-none">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {contextError && (
        <div className="absolute inset-0 z-50 bg-slate-950/95 flex flex-col items-center justify-center p-6 text-center gap-4">
          <p className="text-lg font-display font-bold text-white">Contexto 3D interrompido</p>
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold"
          >
            Recarregar Cena 3D
          </button>
        </div>
      )}

      {/* TOP-LEFT HUD: Menu Button + Near-Menu AI Assistant + Cinema Actions + Title + Chat */}
      <div className="absolute top-3 left-3 z-20 flex flex-col gap-2.5 max-w-[380px] pointer-events-none">
        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
          <button
            type="button"
            data-assistant-id="hud-btn-menu"
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#0B101D]/92 hover:bg-[#131C30] border border-slate-700/80 text-white rounded-xl text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Menu className="w-4 h-4 text-blue-400" />
            <span>Menu</span>
          </button>

          <AssistantWidget
            compact
            contextSummary={`Jogando "${game.title}" (${game.ruleType}). ${
              movieEditorOpen
                ? 'O Editor de Filme está aberto agora (Timeline, Texto, Fala em Voz Alta, Adesivo, Mídia URL, Desfazer/Refazer e Publicar).'
                : game.ruleType === 'cinema'
                ? 'Dentro do Cinema 3D Faça Seu Filme, onde há botões Editar Filme e TV do Cinema.'
                : ''
            }`}
          />

          {(!game.studioProject || game.studioProject.chatConfig.enabled) && (
            <button
              type="button"
              data-assistant-id="hud-btn-chat"
              onClick={() => setChatOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B101D]/92 hover:bg-[#131C30] border border-slate-700/80 text-slate-200 rounded-xl text-xs font-medium transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4 text-blue-400" />
              <span>Chat</span>
            </button>
          )}

          <button
            type="button"
            data-assistant-id="hud-btn-ambiente"
            onClick={() => setEnvDrawerOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B101D]/92 hover:bg-[#131C30] border border-slate-700/80 text-slate-200 rounded-xl text-xs font-medium transition-colors whitespace-nowrap"
          >
            <Settings className="w-4 h-4 text-blue-400" />
            <span>Ambiente e Áudio</span>
          </button>

          <button
            type="button"
            data-assistant-id="hud-btn-anuncio"
            onClick={() => setInGameAdOpen(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
              game.hasInGameAds
                ? 'bg-amber-400 hover:bg-amber-300 border-amber-300 text-slate-950'
                : 'bg-[#0B101D]/92 hover:bg-[#131C30] border-amber-500/50 text-amber-300'
            }`}
          >
            <Tv className="w-4 h-4" />
            <span>Anúncio (+50)</span>
          </button>

          {game.ruleType === 'cinema' && (
            <>
              <button
                type="button"
                data-assistant-id="cinema-btn-editar"
                onClick={() => {
                  setEditingMovie(createBlankMovie());
                  setMovieEditorOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-400 hover:bg-rose-300 text-zinc-950 rounded-xl text-xs font-bold transition-colors whitespace-nowrap"
              >
                <Clapperboard className="w-4 h-4" />
                <span>Editar Filme</span>
              </button>

              <button
                type="button"
                data-assistant-id="cinema-btn-tv"
                onClick={() => setTvSelectorOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 border border-rose-400/50 text-white rounded-xl text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Film className="w-4 h-4 text-rose-400" />
                <span>TV do Cinema</span>
              </button>
            </>
          )}
        </div>

        {/* Game Objective HUD Strip */}
        <div className="px-3.5 py-2.5 bg-[#0B101D]/90 border border-slate-800 rounded-xl pointer-events-auto space-y-1">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-display font-bold text-white truncate">{game.title}</span>
            <span className="text-xs font-mono tabular-nums text-amber-400 inline-flex items-center gap-1 shrink-0">
              <Coins className="w-3.5 h-3.5" />
              {account.roCoins}
            </span>
          </div>
          <p className="text-[11px] text-slate-300 leading-snug">{game.objectiveText}</p>
          {game.ruleType !== 'supermarket' && game.ruleType !== 'myindustry' && game.ruleType !== 'cinema' && (
            <p className="text-[11px] font-mono tabular-nums text-blue-400">
              Progresso: {scoreCount}/{game.targetCount}
              {completedBanner ? ' · Objetivo concluído!' : ''}
            </p>
          )}
        </div>

        {/* Interactive Multiplayer Chat Window with 53-Language Bot Selector */}
        {chatOpen && (!game.studioProject || game.studioProject.chatConfig.enabled) && (
          <div className="w-80 bg-[#0B101D]/92 border border-slate-800 rounded-xl overflow-hidden pointer-events-auto flex flex-col">
            <div className="px-3 py-1.5 bg-[#07090F] border-b border-slate-800 flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 text-slate-300 truncate">
                <Globe className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span className="truncate">{server.country}</span>
              </span>
              <select
                aria-label="Idioma dos Bots e Chat"
                value={selectedLanguageCode}
                onChange={(e) => onChangeLanguage(e.target.value)}
                className="bg-[#0F1420] border border-slate-700 rounded px-1.5 py-0.5 text-[11px] text-white outline-none max-w-[140px]"
              >
                {ROCORP_53_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName}
                  </option>
                ))}
              </select>
            </div>
            <div className="max-h-40 overflow-y-auto p-3 space-y-1.5 text-xs">
              {chatMessages.map((msg) => (
                <div key={msg.id} className="leading-relaxed">
                  <span
                    className={`font-semibold mr-1.5 ${
                      msg.isSystem ? 'text-blue-400' : msg.author === account.username ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    {msg.author}:
                  </span>
                  <span className="text-slate-200">{msg.text}</span>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendChat} className="flex border-t border-slate-800">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Chat seguro para menores..."
                className="flex-1 px-3 py-2 bg-transparent text-xs text-white placeholder-slate-500 outline-none"
              />
              <button
                type="submit"
                aria-label="Enviar mensagem"
                className="px-3 text-blue-400 hover:text-white transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* Dynamic Simulator Money / Cash Panel (Yellow or Green Theme) */}
        <div
          className={`pointer-events-auto rounded-xl border p-3 space-y-2 ${
            simTheme === 'yellow'
              ? 'bg-amber-950/92 border-amber-400/70'
              : 'bg-emerald-950/92 border-emerald-500/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-display font-bold text-white inline-flex items-center gap-1.5">
              <TrendingUp
                className={`w-3.5 h-3.5 ${simTheme === 'yellow' ? 'text-amber-300' : 'text-emerald-300'}`}
              />
              <span>Simulador Dinheiro · Nível {simLevel}</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSimTheme('green')}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                  simTheme === 'green' ? 'bg-emerald-500 text-slate-950' : 'bg-black/30 text-slate-300'
                }`}
              >
                Verde
              </button>
              <button
                type="button"
                onClick={() => setSimTheme('yellow')}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                  simTheme === 'yellow' ? 'bg-amber-400 text-slate-950' : 'bg-black/30 text-slate-300'
                }`}
              >
                Amarelo
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p
                className={`text-lg font-display font-bold font-mono tabular-nums leading-none ${
                  simTheme === 'yellow' ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                $ {simCash.toLocaleString('pt-BR')}
              </p>
              <p className="text-[10px] text-slate-300 mt-0.5 tabular-nums">
                Evento {eventMultiplier}x RoCoins ativo
              </p>
            </div>
            <button
              type="button"
              disabled={simCash < 250}
              onClick={() => {
                if (simCash < 250) return;
                const reward = Math.round(12 * eventMultiplier);
                setSimCash((c) => c - 250);
                setSimLevel((l) => l + 1);
                onEarnCoins(reward);
                soundEngine.playCash();
              }}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                simCash >= 250
                  ? simTheme === 'yellow'
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-black/35 text-slate-400 cursor-not-allowed'
              }`}
            >
              {simCash >= 250 ? `Vender (+${Math.round(12 * eventMultiplier)} RoCoins)` : 'Meta $ 250'}
            </button>
          </div>
        </div>
      </div>

      {/* TOP-RIGHT HUD: RO2016 Authentic 2016 Leaderboard OR Swiss Market Role/Salary Panel */}
      {game.ruleType === 'ro2016' ? (
        <div className="absolute top-3 right-3 z-20 w-56 bg-[#111827]/85 border border-slate-600/70 rounded-lg overflow-hidden text-xs">
          <div className="px-3 py-1.5 bg-[#1F2937] border-b border-slate-700 flex items-center justify-between font-bold text-slate-200">
            <span>Jogadores (RO2016)</span>
            <span>Blocos</span>
          </div>
          <div className="divide-y divide-slate-700/60">
            <div className="px-3 py-1.5 flex items-center justify-between text-amber-300 font-semibold">
              <span className="truncate">{account.username}</span>
              <span className="font-mono tabular-nums">{scoreCount}</span>
            </div>
            {ROOM_PLAYER_NAMES.slice(0, 3).map((name, idx) => (
              <div key={name} className="px-3 py-1.5 flex items-center justify-between text-slate-300">
                <span className="truncate">{name}</span>
                <span className="font-mono tabular-nums">{3 - idx}</span>
              </div>
            ))}
          </div>
        </div>
      ) : game.ruleType === 'supermarket' ? (
        <div className="absolute top-3 right-3 z-20 w-72 bg-[#0B101D]/92 border border-slate-700 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <Briefcase className="w-4 h-4 text-red-400" />
              <span>Cargo no Mercado Suíço</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-emerald-400">
              Salário +{sessionSalary}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(['Repositor', 'Padeiro', 'Acougueiro', 'Caixa', 'Empacotador', 'Gerente'] as SwissMarketRole[]).map(
              (r) => {
                const isMgr = r === 'Gerente';
                const mgrUnlocked =
                  account.managerUnlockedInMarket || account.ownedPasses.includes('pass_manager_market');
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleSelectRole(r)}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors truncate ${
                      marketRole === r
                        ? 'bg-red-600 border-red-500 text-white'
                        : 'bg-[#07090F] border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {isMgr && !mgrUnlocked ? 'Gerente 150' : r === 'Acougueiro' ? 'Açougueiro' : r}
                  </button>
                );
              }
            )}
          </div>
          {managerPromptMsg && <p className="text-[11px] text-amber-400">{managerPromptMsg}</p>}
        </div>
      ) : game.ruleType === 'myindustry' ? (
        <MyIndustryHUD
          sim={industrySim}
          selectedMachine={selectedMachine}
          demolishMode={demolishMode}
          rotationStep={rotationStep}
          onSelectMachine={(m) => {
            setDemolishMode(false);
            setSelectedMachine(m);
          }}
          onToggleDemolish={() => setDemolishMode((d) => !d)}
          onRotate={() => setRotationStep((r) => (r + 1) % 4)}
          onClearAll={() => clearIndustryRef.current?.()}
        />
      ) : game.ruleType === 'cinema' ? (
        (() => {
          const activeMovie =
            cinemaMovies.find((m) => m.id === activeTvMovieId) ||
            cinemaMovies[0] ||
            INITIAL_CINEMA_MOVIES[0];
          return (
            <div className="absolute top-3 right-3 z-20 w-72 bg-[#2B2D31]/95 border border-rose-400/50 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Film className="w-4 h-4 text-rose-400" />
                  <span>Em Cartaz na TV (1 por vez)</span>
                </div>
                <span className="text-[10px] font-mono text-rose-300">
                  {activeMovie.durationSec}s
                </span>
              </div>
              <div className="bg-[#1E1F22] border border-zinc-700 rounded-lg p-2.5 space-y-1">
                <p className="text-xs font-bold text-white truncate">{activeMovie.title}</p>
                <p className="text-[11px] text-zinc-300 truncate">
                  Por {activeMovie.creator} ·{' '}
                  {activeMovie.visibility === 'publico' ? 'Público' : 'Privado'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setTvSoundEnabled((v) => !v)}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                    tvSoundEnabled
                      ? 'bg-rose-400 border-rose-300 text-zinc-950'
                      : 'bg-[#1E1F22] border-zinc-700 text-white hover:bg-zinc-800'
                  }`}
                >
                  {tvSoundEnabled ? 'Som da TV: Ligado' : 'Ouvir TV do Cinema'}
                </button>
                <button
                  type="button"
                  onClick={() => setTvSelectorOpen(true)}
                  className="py-1.5 px-2 rounded-lg text-[11px] font-semibold bg-[#1E1F22] hover:bg-zinc-800 border border-zinc-700 text-rose-300 transition-colors"
                >
                  Trocar Filme
                </button>
              </div>
            </div>
          );
        })()
      ) : (
        <div className="absolute top-3 right-3 z-20 px-3.5 py-2 bg-[#0B101D]/90 border border-slate-800 rounded-xl text-xs text-slate-300 flex items-center gap-3">
          <span>{server.name} · {server.country}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{server.pingMs} ms</span>
          {gamepadConnected && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <Gamepad2 className="w-3.5 h-3.5" /> Controle Ativo
              </span>
            </>
          )}
        </div>
      )}

      {/* Nearby Station Interactive Prompt */}
      {nearbyPrompt && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-20 px-4 py-2.5 bg-[#0B101D]/95 border border-blue-500/70 rounded-xl flex items-center gap-3">
          <span className="text-xs font-medium text-white">{nearbyPrompt}</span>
          <button
            type="button"
            onClick={() => {
              actionQueuedRef.current = true;
            }}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
          >
            Executar (E)
          </button>
        </div>
      )}

      {/* BOTTOM HUD: RO2016 Tools Hotbar + Emotes + Joystick Toggle */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 px-3 py-2 bg-[#0B101D]/92 border border-slate-800 rounded-2xl max-w-[95vw]">
        {game.ruleType === 'ro2016' && (
          <div className="flex items-center gap-1 pr-2 border-r border-slate-800">
            {(
              [
                { id: 'sword', key: '1', label: 'Espada', icon: Sword },
                { id: 'brick', key: '2', label: 'Bloco', icon: Hammer },
                { id: 'coil', key: '3', label: 'Mola', icon: Zap },
                { id: 'flashlight', key: '4', label: 'Lanterna', icon: Flashlight },
              ] as const
            ).map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setRoTool(tool.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    roTool === tool.id
                      ? 'bg-blue-600 border-blue-400 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-75">[{tool.key}]</span>
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{tool.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 3 Emotes */}
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'saudacao', label: 'Saudação' },
              { id: 'vitoria', label: 'Vitória' },
              { id: 'meditacao', label: 'Meditação' },
            ] as { id: EmoteType; label: string }[]
          ).map((em) => (
            <button
              key={em.id}
              type="button"
              onClick={() => setEmote((prev) => (prev === em.id ? 'idle' : em.id))}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                emote === em.id
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {em.label}
            </button>
          ))}
        </div>

        {/* Controls, Correr (Run) Button & Quick Mute */}
        <div className="flex items-center gap-1 pl-2 border-l border-slate-800">
          <button
            type="button"
            data-assistant-id="hud-btn-correr"
            onClick={() => setIsSprintingToggle((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
              isSprintingToggle
                ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{isSprintingToggle ? 'Correndo' : 'Correr'}</span>
          </button>

          <button
            type="button"
            data-assistant-id="hud-btn-joystick"
            onClick={() => setJoystickEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              joystickEnabled
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Joystick</span>
          </button>

          <button
            type="button"
            data-assistant-id="hud-btn-som"
            onClick={handleToggleMute}
            aria-label={muted ? 'Ativar som' : 'Silenciar som'}
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-blue-400" />}
          </button>
        </div>
      </div>

      {/* ON-SCREEN VIRTUAL JOYSTICK & ACTION BUTTONS */}
      {joystickEnabled && (
        <>
          <div
            className="absolute bottom-20 left-6 z-20 w-28 h-28 rounded-full bg-slate-900/75 border-2 border-slate-600/70 flex items-center justify-center touch-none"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const rect = e.currentTarget.getBoundingClientRect();
              joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
            }}
            onPointerMove={(e) => {
              if (!joyOriginRef.current) return;
              const dx = e.clientX - joyOriginRef.current.x;
              const dy = e.clientY - joyOriginRef.current.y;
              const maxR = 38;
              const dist = Math.hypot(dx, dy);
              const cl = dist > maxR ? maxR / dist : 1;
              const kx = dx * cl;
              const ky = dy * cl;
              setJoyKnob({ x: kx, y: ky });
              joyVecRef.current = { x: kx / maxR, y: ky / maxR };
            }}
            onPointerUp={() => {
              joyOriginRef.current = null;
              setJoyKnob({ x: 0, y: 0 });
              joyVecRef.current = { x: 0, y: 0 };
            }}
          >
            <div
              className="w-11 h-11 rounded-full bg-blue-600 border-2 border-white/70 pointer-events-none"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>

          <div className="absolute bottom-20 right-6 z-20 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                jumpQueuedRef.current = true;
              }}
              className="w-16 h-16 rounded-full bg-blue-600/90 border border-white/40 text-white text-xs font-bold"
            >
              Pular
            </button>
            <button
              type="button"
              onClick={() => setIsSprintingToggle((v) => !v)}
              className={`w-16 h-11 rounded-xl border text-xs font-bold ${
                isSprintingToggle
                  ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                  : 'bg-slate-900/90 border-slate-600 text-white'
              }`}
            >
              {isSprintingToggle ? 'Correndo' : 'Correr'}
            </button>
            <button
              type="button"
              onClick={() => {
                actionQueuedRef.current = true;
              }}
              className="w-16 h-11 rounded-xl bg-slate-900/90 border border-slate-600 text-white text-xs font-semibold"
            >
              Ação
            </button>
          </div>
        </>
      )}

      {/* ENVIRONMENT, SKYBOX URL, WEATHER (DIA/NOITE/MADRUGADA + CHUVA), WIND & MUSIC URL DRAWER */}
      {envDrawerOpen && (
        <div className="absolute top-14 right-3 z-30 w-80 sm:w-96 max-h-[80vh] overflow-y-auto bg-[#0F1420] border border-slate-700 rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-white">Clima, Skybox e Áudio</h3>
            <button
              type="button"
              onClick={() => setEnvDrawerOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Time of Day */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Período do Dia</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'day', label: 'Dia', icon: Sun },
                  { id: 'dawn', label: 'Madrugada', icon: Sunrise },
                  { id: 'night', label: 'Noite', icon: Moon },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTimeOfDay(item.id)}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      timeOfDay === item.id
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#07090F] border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rain Toggle & Wind Slider */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-medium text-slate-300">
                <CloudRain className="w-4 h-4 text-sky-400" />
                Chuva ({timeOfDay === 'day' ? 'Dia' : timeOfDay === 'dawn' ? 'Madrugada' : 'Noite'})
              </span>
              <button
                type="button"
                onClick={() => setRainEnabled((r) => !r)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                  rainEnabled
                    ? 'bg-sky-600 border-sky-400 text-white'
                    : 'bg-[#07090F] border-slate-800 text-slate-400'
                }`}
              >
                {rainEnabled ? 'Ativada' : 'Desativada'}
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Wind className="w-3.5 h-3.5 text-emerald-400" />
                  Vento nas Gramas e Árvores
                </span>
                <span className="font-mono tabular-nums">{Math.round(windStrength * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={windStrength}
                onChange={(e) => setWindStrength(parseFloat(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>
          </div>

          {/* Skybox by URL */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <ImageIcon className="w-3.5 h-3.5 text-blue-400" />
              Skybox por URL (Panorâmica)
            </label>
            <div className="flex gap-1.5">
              <input
                type="url"
                value={skyboxUrlInput}
                onChange={(e) => setSkyboxUrlInput(e.target.value)}
                placeholder="https://.../skybox.jpg"
                className="flex-1 px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none"
              />
              <button
                type="button"
                onClick={() => skyApplierRef.current?.(skyboxUrlInput)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                Aplicar
              </button>
            </div>
            {skyboxStatus && <p className="text-[11px] text-slate-400">{skyboxStatus}</p>}
          </div>

          {/* Music Built-in + URL / SRC */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Music className="w-3.5 h-3.5 text-blue-400" />
              Trilha Sonora e Música por URL / SRC
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'swiss_folk', label: 'Suíça Alpina' },
                  { id: 'ro2016_chiptune', label: 'Chiptune 2016' },
                  { id: 'nordic_ambient', label: 'Nórdica Ambiente' },
                  { id: 'night_lofi', label: 'Noite Lo-Fi' },
                  { id: 'none', label: 'Sem Música' },
                ] as { id: BuiltInMusicTrack; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleTrackChange(t.id)}
                  className={`py-1.5 px-2.5 rounded-lg text-[11px] font-medium border text-left transition-colors ${
                    musicTrack === t.id
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#07090F] border-slate-800 text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex gap-1.5 pt-1">
              <input
                type="url"
                value={musicUrlInput}
                onChange={(e) => setMusicUrlInput(e.target.value)}
                placeholder="URL de áudio (.mp3 / .ogg)"
                className="flex-1 px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none"
              />
              <button
                type="button"
                onClick={handlePlayCustomMusicUrl}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                Tocar URL
              </button>
            </div>

            <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#07090F] hover:bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-300 cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-blue-400" />
              <span>Carregar Áudio SRC Local</span>
              <input type="file" accept="audio/*" onChange={handleUploadAudioFile} className="hidden" />
            </label>
            {musicStatus && <p className="text-[11px] text-emerald-400">{musicStatus}</p>}
          </div>
        </div>
      )}

      {/* IN-GAME MENU MODAL: Continuar, Regenerar, Sair + Jogadores & Servidores Abaixo do Menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-[#0F1420] border border-slate-700 rounded-2xl p-6 space-y-5 my-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-display font-bold text-white">Menu do Jogo</h2>
                <p className="text-xs text-slate-400">{game.title} · IRLA {game.irla}</p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Primary Menu Actions: Continuar, Regenerar, Sair */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Continuar</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSeed((s) => s + 1);
                  setMenuOpen(false);
                }}
                className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Regenerar</span>
              </button>

              <button
                type="button"
                onClick={onExit}
                className="w-full py-3 px-4 bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sair para o ROCOrp</span>
              </button>
            </div>

            {/* Jogadores & Servidores Abaixo do Menu */}
            <div className="pt-4 border-t border-slate-800 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-blue-400" />
                    Jogadores na Sala ({ROOM_PLAYER_NAMES.length + 1})
                  </span>
                  <span className="text-slate-400">{server.name}</span>
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
                  <div className="px-3 py-2 rounded-lg bg-[#07090F] border border-blue-500/40 flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{account.username} (Você)</span>
                    <span className="text-blue-400">{account.gender}</span>
                  </div>
                  {ROOM_PLAYER_NAMES.map((p) => (
                    <div
                      key={p}
                      className="px-3 py-1.5 rounded-lg bg-[#07090F] border border-slate-800 flex items-center justify-between text-xs text-slate-300"
                    >
                      <span>{p}</span>
                      <span className="text-emerald-400">Bot Inteligente</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  <span>Servidores Internacionais ({SERVERS_DIRECTORY.length})</span>
                </div>
                <div className="max-h-44 overflow-y-auto grid grid-cols-1 gap-1.5 pr-1">
                  {SERVERS_DIRECTORY.map((srv) => (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => {
                        onSelectServer(srv);
                        onChangeLanguage(srv.languageCode);
                        const srvLang = getLanguageByCode(srv.languageCode);
                        setChatMessages((prev) => [
                          ...prev.slice(-22),
                          {
                            id: `srv-${Date.now()}`,
                            author: 'ROCOrp',
                            text: `Conectado a ${srv.name} (${srv.country} · ${srv.languageName}, ${srv.pingMs} ms).`,
                            timestamp: 'Agora',
                            isSystem: true,
                          },
                          {
                            id: `srv-bot-${Date.now()}`,
                            author: `${ROOM_PLAYER_NAMES[0]} [Bot]`,
                            text: srvLang.greeting,
                            timestamp: 'Agora',
                            isBot: true,
                          },
                        ]);
                      }}
                      className={`px-3 py-2 rounded-lg border text-left flex items-center justify-between text-xs transition-colors ${
                        server.id === srv.id
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-[#07090F] border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="font-medium truncate">
                        {srv.name} · {srv.country} ({srv.languageName})
                      </span>
                      <span className="font-mono tabular-nums text-slate-400 shrink-0 ml-2">
                        {srv.players}/{srv.maxPlayers} · {srv.pingMs} ms
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Goal Completed / Script Outcome Banner */}
      {completedBanner && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 px-5 py-3 bg-[#0B101D]/95 border border-emerald-500/70 rounded-xl flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <div className="text-xs">
            <p className="font-semibold text-white">
              {scriptOutcomeText || 'Desafio do mapa concluído!'}
            </p>
            <p className="text-slate-300">Continue explorando ou regenere o mapa no Menu.</p>
          </div>
          <button
            type="button"
            onClick={() => setCompletedBanner(false)}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Fullscreen In-Game Rewarded ROCOrp Ad */}
      {inGameAdOpen && (
        <GoogleAdModal
          contextGameTitle={game.title}
          onReward={(coins) => {
            onEarnCoins(coins);
            soundEngine.playCash();
          }}
          onClose={() => setInGameAdOpen(false)}
        />
      )}

      {/* Faça Seu Filme: Gray + Light Red + White Movie Editor */}
      {movieEditorOpen && editingMovie && (
        <MovieEditorModal
          initialMovie={editingMovie}
          username={account.username}
          onPublishMovie={(published, projectOnCinemaTv) => {
            setCinemaMovies((prev) => {
              const exists = prev.some((m) => m.id === published.id);
              if (exists) return prev.map((m) => (m.id === published.id ? published : m));
              return [published, ...prev];
            });
            if (projectOnCinemaTv) {
              setActiveTvMovieId(published.id);
              setTvSoundEnabled(true);
            }
            setScoreCount((c) => c + 1);
            onEarnCoins(20);
            soundEngine.playCash();
            setMovieEditorOpen(false);
          }}
          onClose={() => {
            stopMovieSpeech();
            setMovieEditorOpen(false);
          }}
        />
      )}

      {/* Faça Seu Filme: TV do Cinema Movie Picker (1 Filme por Vez) */}
      {tvSelectorOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#2B2D31] border border-rose-400/50 rounded-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-5 py-4 bg-[#1E1F22] border-b border-zinc-700 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Film className="w-5 h-5 text-rose-400" />
                <div>
                  <h2 className="text-base font-display font-bold text-white">
                    Tela da TV do Cinema (1 Filme por Vez)
                  </h2>
                  <p className="text-xs text-zinc-300">
                    Escolha qual filme publicado será exibido na tela gigante para todos no cinema.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTvSelectorOpen(false)}
                className="p-2 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3">
              {cinemaMovies
                .filter(
                  (m) =>
                    m.visibility === 'publico' ||
                    m.creator.toLowerCase() === account.username.toLowerCase()
                )
                .map((mov) => {
                  const isPlaying = mov.id === activeTvMovieId;
                  return (
                    <div
                      key={mov.id}
                      className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isPlaying
                          ? 'bg-[#383A40] border-rose-400'
                          : 'bg-[#1E1F22] border-zinc-700'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-white truncate">{mov.title}</h3>
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-700 text-white">
                            {mov.visibility === 'publico' ? 'Público' : 'Privado'}
                          </span>
                          {isPlaying && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-400 text-zinc-950">
                              Passando na TV Agora
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-300 line-clamp-2">{mov.description}</p>
                        <p className="text-[11px] text-zinc-400">
                          Criador: {mov.creator}
                          {mov.collaborators.length > 0
                            ? ` · Colaboradores: ${mov.collaborators.join(', ')}`
                            : ''}{' '}
                          · {mov.durationSec}s · Tags: {mov.tags.join(', ')}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTvMovieId(mov.id);
                            setTvSoundEnabled(true);
                            setTvSelectorOpen(false);
                          }}
                          className="px-3.5 py-2 rounded-lg bg-rose-400 hover:bg-rose-300 text-zinc-950 text-xs font-bold whitespace-nowrap"
                        >
                          Passar na TV
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMovie(mov);
                            setTvSelectorOpen(false);
                            setMovieEditorOpen(true);
                          }}
                          className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 text-white text-xs font-semibold whitespace-nowrap"
                        >
                          Editar
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>

            <div className="px-5 py-3 bg-[#1E1F22] border-t border-zinc-700 flex items-center justify-between">
              <span className="text-xs text-zinc-300">
                A tela do cinema exibe 1 filme por vez.
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingMovie(createBlankMovie());
                  setTvSelectorOpen(false);
                  setMovieEditorOpen(true);
                }}
                className="px-4 py-2 rounded-lg bg-rose-400 hover:bg-rose-300 text-zinc-950 text-xs font-bold"
              >
                Criar Novo Filme
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
