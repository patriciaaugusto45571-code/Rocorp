import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChatMessage,
  EmoteType,
  GameDefinition,
  RO2016Tool,
  ServerInstance,
  SwissMarketRole,
  TimeOfDay,
  UserAccount,
} from '../types/rocorp';
import { buildHumanoidAvatar, RiggedAvatar } from '../three/avatarBuilder';
import { buildSwissMarketWarehouse, SwissMarketSceneData } from '../three/swissMarketBuilder';
import { buildRO2016World, CollectibleItem, LadderVolume, RO2016SceneData } from '../three/ro2016Builder';
import { buildLowPolyWorld, LowPolyWorldData } from '../three/worldBuilder';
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
import { SERVERS_DIRECTORY } from '../data/games';
import {
  CloudRain,
  Coins,
  Gamepad2,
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
  onSelectServer,
  onEarnCoins,
  onUnlockManager,
  onExit,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Menu & Drawer states
  const [menuOpen, setMenuOpen] = useState(false);
  const [envDrawerOpen, setEnvDrawerOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(() =>
    game.studioProject ? game.studioProject.chatConfig.enabled : true
  );
  const [joystickEnabled, setJoystickEnabled] = useState(false);
  const [gamepadConnected, setGamepadConnected] = useState(false);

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

  // Chat states
  const studioNpcList = game.studioProject?.chatConfig.npcNames.length
    ? game.studioProject.chatConfig.npcNames
    : ROOM_PLAYER_NAMES;
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'sys-1',
      author: game.studioProject?.chatConfig.channelName || 'ROCOrp',
      text: `Você entrou em ${game.title} (${server.name}).`,
      timestamp: 'Agora',
      isSystem: true,
    },
    {
      id: 'npc-1',
      author: studioNpcList[0],
      text:
        game.studioProject?.chatConfig.welcomeMessage
          ? game.studioProject.chatConfig.welcomeMessage
          : game.ruleType === 'supermarket'
          ? 'Bem-vindo ao Mercado Suíço! Os clientes estão chegando nos caixas.'
          : game.ruleType === 'ro2016'
          ? 'Que nostalgia jogar RO2016! Pegue a espada ou o bloco construtor na barra.'
          : game.ruleType === 'myindustry'
          ? 'Bem-vindo ao MyIndustry! O terreno começa vazio: siga o tutorial e conecte água, energia e tubos!'
          : 'Bem-vindo ao mapa! Vamos completar os objetivos juntos.',
      timestamp: 'Agora',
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
  const menuOpenRef = useRef<boolean>(menuOpen);
  const scoreCountRef = useRef<number>(scoreCount);
  const roCoinsRef = useRef<number>(account.roCoins);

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
    menuOpenRef.current = menuOpen;
  }, [menuOpen]);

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
      soundEngine.setRain(false);
      soundEngine.startMusic('none');
    };
  }, []);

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
      const earned = rolePay[marketRoleRef.current] * (hasDouble ? 2 : 1);
      setSessionSalary((s) => s + earned);
      onEarnCoins(earned);
      soundEngine.playCash();
    }, 12000);
    return () => window.clearInterval(interval);
  }, [game.ruleType, account.ownedPasses, onEarnCoins]);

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

    // Build Specific World (Swiss Market, RO2016, MyIndustry, Rocorp Studio Published Map, or Low-Poly Worlds)
    let marketData: SwissMarketSceneData | null = null;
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

    const startZ = game.biome === 'swiss_market' ? 21 : game.biome === 'ro2016_classic' ? 10 : game.biome === 'studio_custom' ? 12 : 6;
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
      if (keys['ShiftLeft'] || keys['ShiftRight']) moveSpeed *= 1.4;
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

      // Update Swiss Market NPCs & Station Proximity
      if (marketData) {
        marketData.npcs.forEach((npc) => {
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
          if (dTo < 0.4) {
            npc.currentWp = (npc.currentWp + 1) % npc.waypoints.length;
            npc.waitTimer = npc.isCustomer ? 1.5 : 2.5;
          } else {
            npc.avatar.root.position.x += (dx / dTo) * npc.speed * dt;
            npc.avatar.root.position.z += (dz / dTo) * npc.speed * dt;
            npc.avatar.root.rotation.y = Math.atan2(dx, dz);
            npc.avatar.animate(elapsed, dt, {
              speed: npc.speed,
              isGrounded: true,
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

      // RO2016 Tool Action & Smoke & NPCs
      if (ro2016Data) {
        ro2016Data.smokeCubes.forEach((cube, idx) => {
          cube.position.y = 11 + ((elapsed * 1.6 + idx * 1.3) % 5.5);
          cube.rotation.y += dt;
        });

        ro2016Data.npcs.forEach((npc) => {
          npc.angle += dt * 0.45;
          const nx = npc.center.x + Math.cos(npc.angle) * npc.radius;
          const nz = npc.center.z + Math.sin(npc.angle) * npc.radius;
          npc.avatar.root.position.set(nx, 0, nz);
          npc.avatar.root.rotation.y = -npc.angle;
          npc.avatar.animate(elapsed, dt, {
            speed: 3.5,
            isGrounded: true,
            isSwimming: false,
            isClimbing: false,
            emote: 'idle',
          });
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

      // Low-Poly World Wind Grass, Spinning Windmill, Ocean Waves & NPCs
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

        worldData.npcs.forEach((npc) => {
          npc.angle += dt * 0.35;
          const nx = npc.center.x + Math.cos(npc.angle) * npc.radius;
          const nz = npc.center.z + Math.sin(npc.angle) * npc.radius;
          const ny = Math.max(worldData!.waterLevel, worldData!.getHeightAt(nx, nz));
          npc.avatar.root.position.set(nx, ny, nz);
          npc.avatar.root.rotation.y = -npc.angle;
          npc.avatar.animate(elapsed, dt, {
            speed: 3.2,
            isGrounded: ny > worldData!.waterLevel + 0.05,
            isSwimming: ny <= worldData!.waterLevel + 0.05,
            isClimbing: false,
            emote: 'idle',
          });
        });

        if (actionQueuedRef.current) {
          actionQueuedRef.current = false;
          swingFrame = true;
        }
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

      // Rocorp Studio water waves & NPC idle animations
      if (studioTerrainData) {
        if (studioTerrainData.waterMesh) {
          studioTerrainData.waterMesh.position.y =
            studioTerrainData.waterLevel + Math.sin(elapsed * 1.4) * 0.12;
        }
        studioNpcRigs.forEach((rig) => {
          rig.animate(elapsed, dt, {
            speed: 0,
            isGrounded: true,
            isSwimming: false,
            isClimbing: false,
            emote: 'saudacao',
          });
        });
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
      rainPoints.visible = rainEnabledRef.current && game.biome !== 'swiss_market';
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
      if (game.biome === 'swiss_market') {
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
      const text = chatInput.trim();
      if (!text) return;
      setChatInput('');

      const myMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        author: account.username,
        text,
        timestamp: 'Agora',
      };
      setChatMessages((prev) => [...prev.slice(-24), myMsg]);

      if (game.studioProject && !game.studioProject.chatConfig.allowAiReplies) {
        return;
      }

      const activeNames = game.studioProject?.chatConfig.npcNames.length
        ? game.studioProject.chatConfig.npcNames
        : ROOM_PLAYER_NAMES;

      try {
        const res = await fetch('/api/ai/chat-reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gameTitle: game.title,
            biome: game.biome,
            playerMessage: text,
            roomPlayers: activeNames,
            senderName: account.username,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.replies) && data.replies.length > 0) {
            const incoming: ChatMessage[] = data.replies.map((r: { author: string; text: string }, idx: number) => ({
              id: `ai-${Date.now()}-${idx}`,
              author: r.author || activeNames[idx % activeNames.length],
              text: r.text,
              timestamp: 'Agora',
            }));
            setTimeout(() => {
              setChatMessages((prev) => [...prev.slice(-24), ...incoming]);
            }, 650);
            return;
          }
        }
      } catch {
        // Use natural contextual player reply below if API offline
      }

      setTimeout(() => {
        const responder = activeNames[Math.floor(Math.random() * activeNames.length)];
        const lower = text.toLowerCase();
        const fallback =
          game.ruleType === 'supermarket' && lower.includes('gerente')
            ? 'Para virar gerente precisa juntar 150 moedas ou pegar o passe!'
            : game.ruleType === 'ro2016'
            ? 'Concordo! Essa baseplate de pinos de 2016 ficou igualzinha.'
            : game.ruleType === 'myindustry'
            ? 'Dica: coloque bombas no rio à esquerda e use tubos de ferro ou plástico para evitar vazamentos e poluição!'
            : game.ruleType === 'studio_custom'
            ? `Adorei esse mapa criado no Rocorp Studio! Estou jogando em ${game.title}.`
            : 'Boa! Estou indo para o centro do mapa agora.';
        setChatMessages((prev) => [
          ...prev.slice(-24),
          { id: `fb-${Date.now()}`, author: responder, text: fallback, timestamp: 'Agora' },
        ]);
      }, 700);
    },
    [chatInput, account.username, game.title, game.biome, game.ruleType, game.studioProject]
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

      {/* TOP-LEFT HUD: Menu Button + Title + Objective + Chat */}
      <div className="absolute top-3 left-3 z-20 flex flex-col gap-2.5 max-w-[340px] pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#0B101D]/92 hover:bg-[#131C30] border border-slate-700/80 text-white rounded-xl text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Menu className="w-4 h-4 text-blue-400" />
            <span>Menu</span>
          </button>

          {(!game.studioProject || game.studioProject.chatConfig.enabled) && (
            <button
              type="button"
              onClick={() => setChatOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B101D]/92 hover:bg-[#131C30] border border-slate-700/80 text-slate-200 rounded-xl text-xs font-medium transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4 text-blue-400" />
              <span>Chat</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setEnvDrawerOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B101D]/92 hover:bg-[#131C30] border border-slate-700/80 text-slate-200 rounded-xl text-xs font-medium transition-colors whitespace-nowrap"
          >
            <Settings className="w-4 h-4 text-blue-400" />
            <span>Ambiente e Áudio</span>
          </button>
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
          {game.ruleType !== 'supermarket' && game.ruleType !== 'myindustry' && (
            <p className="text-[11px] font-mono tabular-nums text-blue-400">
              Progresso: {scoreCount}/{game.targetCount}
              {completedBanner ? ' · Objetivo concluído!' : ''}
            </p>
          )}
        </div>

        {/* Interactive Multiplayer Chat Window */}
        {chatOpen && (!game.studioProject || game.studioProject.chatConfig.enabled) && (
          <div className="w-80 bg-[#0B101D]/90 border border-slate-800 rounded-xl overflow-hidden pointer-events-auto flex flex-col">
            <div className="max-h-44 overflow-y-auto p-3 space-y-1.5 text-xs">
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
                placeholder="Digite no chat do servidor..."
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
      ) : (
        <div className="absolute top-3 right-3 z-20 px-3.5 py-2 bg-[#0B101D]/90 border border-slate-800 rounded-xl text-xs text-slate-300 flex items-center gap-3">
          <span>{server.name}</span>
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

        {/* Controls & Quick Mute */}
        <div className="flex items-center gap-1 pl-2 border-l border-slate-800">
          <button
            type="button"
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
              onClick={() => {
                actionQueuedRef.current = true;
              }}
              className="w-16 h-12 rounded-xl bg-slate-900/90 border border-slate-600 text-white text-xs font-semibold"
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
                      <span className="text-slate-500">Conectado</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  <span>Servidores</span>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {SERVERS_DIRECTORY.map((srv) => (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => {
                        onSelectServer(srv);
                        setChatMessages((prev) => [
                          ...prev,
                          {
                            id: `srv-${Date.now()}`,
                            author: 'ROCOrp',
                            text: `Conectado ao servidor ${srv.name} (${srv.region}, ${srv.pingMs} ms).`,
                            timestamp: 'Agora',
                            isSystem: true,
                          },
                        ]);
                      }}
                      className={`px-3 py-2 rounded-lg border text-left flex items-center justify-between text-xs transition-colors ${
                        server.id === srv.id
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-[#07090F] border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="font-medium">{srv.name}</span>
                      <span className="font-mono tabular-nums text-slate-400">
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
    </div>
  );
};
