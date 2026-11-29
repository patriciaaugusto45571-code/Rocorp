export type IRLARating = 'Livre' | '6+' | '8+' | '10+' | '12+' | '14+' | '16+' | '18+';

export type TimeOfDay = 'day' | 'night' | 'dawn';

export type Gender = 'Masculino' | 'Feminino';

export type EmoteType = 'idle' | 'saudacao' | 'vitoria' | 'meditacao';

export type SimulatorTheme = 'green' | 'yellow';

export type GameCategory =
  | 'cinema'
  | 'industria'
  | 'esportes'
  | 'terror'
  | 'aventura'
  | 'simulacao';

export type MapBiome =
  | 'cinema_theater'
  | 'myindustry'
  | 'swiss_market'
  | 'ro2016_classic'
  | 'nordic_village'
  | 'swiss_alps'
  | 'swedish_archipelago'
  | 'norwegian_fjord'
  | 'sky_obby'
  | 'dark_forest'
  | 'colosseum'
  | 'alpine_track'
  | 'bern_farm'
  | 'zurich_station'
  | 'pirate_fort'
  | 'arctic_lab'
  | 'cyber_night'
  | 'volcano_island'
  | 'autumn_mansion'
  | 'fjord_ops'
  | 'studio_custom';

export type GameRuleType =
  | 'cinema'
  | 'myindustry'
  | 'supermarket'
  | 'ro2016'
  | 'collect'
  | 'delivery'
  | 'rescue'
  | 'obby'
  | 'survival_crystals'
  | 'arena'
  | 'race'
  | 'harvest'
  | 'station'
  | 'treasure'
  | 'generators'
  | 'hack'
  | 'volcano'
  | 'mansion'
  | 'tactical'
  | 'studio_custom';

export type StudioAssetCategory = 'natureza' | 'construcoes' | 'objetos' | 'personagens' | 'terreno';
export type StudioObjectBehavior = 'decor' | 'collectible' | 'solid' | 'platform' | 'npc' | 'goal';
export type StudioTerrainStyle = 'island' | 'plains' | 'alps' | 'flat';
export type StudioScriptVariable = 'pontos' | 'moedas' | 'tempo' | 'objetos';
export type StudioScriptBranch = 'Menor' | 'Igual' | 'Maior';
export type StudioScriptAction =
  | 'win'
  | 'lose'
  | 'reward_coins'
  | 'chat_message'
  | 'play_sound'
  | 'set_night'
  | 'set_rain';

export interface StudioPlacedObject {
  id: string;
  assetId: string;
  name: string;
  pos: [number, number, number];
  rot: [number, number, number];
  scale: [number, number, number];
  colorHex: string;
  behavior: StudioObjectBehavior;
}

export interface StudioChatConfig {
  enabled: boolean;
  channelName: string;
  welcomeMessage: string;
  allowAiReplies: boolean;
  npcNames: string[];
}

export interface StudioScriptRule {
  id: string;
  name: string;
  repeat: boolean;
  variable: StudioScriptVariable;
  compareValue: number;
  activeBranch: StudioScriptBranch;
  action: StudioScriptAction;
  actionValue: string;
}

export interface StudioProjectData {
  projectId: string;
  title: string;
  description: string;
  irla: IRLARating;
  terrainStyle: StudioTerrainStyle;
  defaultTime: TimeOfDay;
  defaultRain: boolean;
  defaultSkyboxUrl: string;
  defaultMusicTrack: 'swiss_folk' | 'ro2016_chiptune' | 'nordic_ambient' | 'night_lofi';
  objects: StudioPlacedObject[];
  chatConfig: StudioChatConfig;
  scriptRules: StudioScriptRule[];
  updatedAt: string;
  publishedGameId?: string;
}

export type SwissMarketRole =
  | 'Repositor'
  | 'Padeiro'
  | 'Acougueiro'
  | 'Caixa'
  | 'Empacotador'
  | 'Gerente';

export type RO2016Tool = 'sword' | 'brick' | 'coil' | 'flashlight';

export interface AvatarConfig {
  gender: Gender;
  skinColor: string;
  hairColor: string;
  hairStyle: 'curto' | 'longo' | 'moicano' | 'coque' | 'classico';
  hat: 'none' | 'bone_rocorp' | 'coroa' | 'capacete_nordico' | 'gorro_suico' | 'cartola_2016';
  outfit: 'rocorp_azul' | 'mercado_suico' | 'viking_couro' | 'jaqueta_alpina' | 'classico_2016' | 'terno_gerente';
  accessory: 'none' | 'oculos_escuros' | 'mochila' | 'capa_real' | 'fone_studio' | 'cracha_vip';
  pantsColor: string;
}

export interface GamePassItem {
  id: string;
  gameId: string;
  name: string;
  description: string;
  price: number;
  perkKey: 'speed' | 'double_jump' | 'vip_aura' | 'manager_unlock' | 'turbo_salary';
}

export interface GameComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
  likes: number;
}

export interface GameEventInfo {
  id: string;
  title: string;
  type: 'Evento' | 'Atualização';
  description: string;
  startDate: string;
  endDate: string;
  coinMultiplier: number;
  estimatedProfit: number;
  active: boolean;
}

export interface GameDefinition {
  id: string;
  title: string;
  creator: string;
  description: string;
  irla: IRLARating;
  category?: GameCategory;
  biome: MapBiome;
  ruleType: GameRuleType;
  thumbnailUrl?: string;
  iconPreset: {
    primaryHex: string;
    secondaryHex: string;
    motif: string;
  };
  likes: number;
  dislikes: number;
  favoritesCount?: number;
  activePlayers: number;
  defaultTime: TimeOfDay;
  defaultRain: boolean;
  defaultSkyboxUrl: string;
  defaultMusicTrack: 'swiss_folk' | 'ro2016_chiptune' | 'nordic_ambient' | 'night_lofi';
  objectiveText: string;
  rules?: string[];
  events?: GameEventInfo[];
  targetCount: number;
  passes: GamePassItem[];
  comments: GameComment[];
  isAIGenerated?: boolean;
  hasInGameAds?: boolean;
  studioProject?: StudioProjectData;
}

export interface FriendProfile {
  id: string;
  username: string;
  status: 'online' | 'jogando' | 'ausente';
  currentGameId?: string;
  currentGameTitle?: string;
  gender: Gender;
  avatarColor: string;
}

export interface UserAccount {
  username: string;
  password: string;
  birthDate: string;
  gender: Gender;
  roCoins: number;
  avatar: AvatarConfig;
  ownedPasses: string[];
  likedGames: string[];
  dislikedGames: string[];
  favoriteGames: string[];
  friends: FriendProfile[];
  managerUnlockedInMarket: boolean;
}

export interface ServerInstance {
  id: string;
  name: string;
  country: string;
  region: string;
  languageCode: string;
  languageName: string;
  players: number;
  maxPlayers: number;
  pingMs: number;
}

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  country: string;
  greeting: string;
  vocab: string[];
}

export interface ShortVideoItem {
  id: string;
  gameId: string;
  gameTitle: string;
  creator: string;
  caption: string;
  biome: MapBiome;
  accentHex: string;
  secondaryHex: string;
  likes: number;
  saves: number;
  shares: number;
  views: number;
  durationSec: number;
  comments: GameComment[];
}

export interface ChatMessage {
  id: string;
  author: string;
  text: string;
  timestamp: string;
  isSystem?: boolean;
  isBot?: boolean;
}

export type MovieVoiceStyle =
  | 'sr_normal'
  | 'robo'
  | 'balao'
  | 'pessoa'
  | 'monstro'
  | 'crianca';

export type MovieLayerTrack = 'video' | 'adesivo' | 'audio';
export type MovieLayerKind = 'text' | 'sticker' | 'media_image' | 'media_video' | 'speech' | 'music_sfx';
export type MovieTexturePattern = 'liso' | 'grade' | 'listras' | 'estrelas' | 'cinema' | 'xadrez';
export type MovieAnimationPreset = 'parado' | 'deslizar' | 'pulsar' | 'girar' | 'quicar' | 'flutuar';

export interface MovieClipItem {
  id: string;
  track: MovieLayerTrack;
  kind: MovieLayerKind;
  label: string;
  startTime: number;
  endTime: number;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  scale: number; // 0.3..3
  rotation: number; // degrees -180..180
  opacity: number; // 0.1..1
  colorHex: string;
  text?: string;
  stickerId?: string;
  mediaUrl?: string;
  voiceStyle?: MovieVoiceStyle;
  audioPreset?: string;
  animation: MovieAnimationPreset;
}

export interface MovieProject {
  id: string;
  title: string;
  description: string;
  tags: string[];
  collaborators: string[];
  visibility: 'publico' | 'privado';
  durationSec: number;
  backgroundHex: string;
  backgroundSecondaryHex: string;
  texturePattern: MovieTexturePattern;
  backgroundMediaUrl?: string;
  clips: MovieClipItem[];
  creator: string;
  updatedAt: string;
}

