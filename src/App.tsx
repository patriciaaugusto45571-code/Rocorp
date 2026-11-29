import React, { useEffect, useMemo, useState } from 'react';
import {
  Coins,
  Play,
  Search,
  Sparkles,
  ThumbsUp,
  Tv,
  User,
  UserPlus,
  Users,
  ShieldCheck,
  Heart,
  Globe,
  Calendar,
  Flame,
  Star,
  Trophy,
  Ghost,
  Compass,
} from 'lucide-react';
import {
  AvatarConfig,
  GameCategory,
  GameDefinition,
  GameEventInfo,
  GamePassItem,
  IRLARating,
  ServerInstance,
  ShortVideoItem,
  StudioProjectData,
  UserAccount,
} from './types/rocorp';
import {
  DEFAULT_AVATAR,
  GLOBAL_PASSES,
  INITIAL_FRIENDS,
  INITIAL_GAMES,
  IRLA_RATINGS,
  SERVERS_DIRECTORY,
} from './data/games';
import {
  getLanguageByCode,
  INITIAL_SHORTS,
  ROCORP_53_LANGUAGES,
} from './data/languagesAndShorts';
import { ROCOrpLogo } from './components/RBMLLogo';
import { GameLoadingScreen, StartupLoadingScreen } from './components/LoadingScreen';
import { GameIconArt } from './components/GameIconArt';
import { AccountModal } from './components/AccountModal';
import { GoogleAdModal } from './components/GoogleAdModal';
import { AvatarStudio } from './components/AvatarStudio';
import { GameDetailModal } from './components/GameDetailModal';
import { AIGameCreatorModal } from './components/AIGameCreatorModal';
import { PlayMode3D } from './components/PlayMode3D';
import { RocorpStudio } from './components/RocorpStudio';
import { ShortsFeed } from './components/ShortsFeed';
import { AssistantWidget } from './components/AssistantWidget';
import { soundEngine } from './audio/soundEngine';

type AppTab = 'jogos' | 'videos' | 'studio' | 'avatar' | 'passes' | 'amizades';
type ScreenPhase = 'startup_loading' | 'dashboard' | 'studio' | 'game_loading' | 'playing';

const GUEST_DEFAULT_ACCOUNT: UserAccount = {
  username: 'ExploradorCH',
  password: '',
  birthDate: '2007-04-12',
  gender: 'Masculino',
  roCoins: 200,
  avatar: DEFAULT_AVATAR,
  ownedPasses: [],
  likedGames: [],
  dislikedGames: [],
  favoriteGames: ['myindustry', 'mercado-suico', 'ro2016'],
  friends: INITIAL_FRIENDS,
  managerUnlockedInMarket: false,
};

export default function App() {
  const [phase, setPhase] = useState<ScreenPhase>('startup_loading');
  const [activeTab, setActiveTab] = useState<AppTab>('jogos');

  // Persisted Account State
  const [account, setAccount] = useState<UserAccount>(() => {
    try {
      const saved = localStorage.getItem('rocorp_active_user_v1');
      if (saved) return JSON.parse(saved) as UserAccount;
    } catch {
      // ignore storage errors
    }
    return GUEST_DEFAULT_ACCOUNT;
  });

  // Games Catalog State (preserves user-published Studio & AI games while enriching defaults)
  const [games, setGames] = useState<GameDefinition[]>(() => {
    try {
      const v3 = localStorage.getItem('rocorp_games_v3');
      if (v3) {
        const parsed = JSON.parse(v3) as GameDefinition[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const initMap = new Map(INITIAL_GAMES.map((g) => [g.id, g]));
          const existingIds = new Set(parsed.map((g) => g.id));
          const missingInit = INITIAL_GAMES.filter((g) => !existingIds.has(g.id));
          const syncedParsed = parsed.map((g) => {
            const def = initMap.get(g.id);
            return {
              ...g,
              hasInGameAds: g.hasInGameAds ?? def?.hasInGameAds ?? false,
              category: g.category ?? def?.category,
            };
          });
          return [...missingInit, ...syncedParsed];
        }
      }
      const v2 = localStorage.getItem('rocorp_games_v2');
      if (v2) {
        const parsedV2 = JSON.parse(v2) as GameDefinition[];
        if (Array.isArray(parsedV2)) {
          const customGames = parsedV2.filter((g) => g.isAIGenerated || g.biome === 'studio_custom');
          return [...customGames, ...INITIAL_GAMES];
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_GAMES;
  });

  // 53+ Languages & Short Videos Feed State
  const [selectedLanguageCode, setSelectedLanguageCode] = useState<string>(() => {
    try {
      return localStorage.getItem('rocorp_language_v1') || 'pt-BR';
    } catch {
      return 'pt-BR';
    }
  });
  const [shorts, setShorts] = useState<ShortVideoItem[]>(() => {
    try {
      const saved = localStorage.getItem('rocorp_shorts_v1');
      if (saved) {
        const parsed = JSON.parse(saved) as ShortVideoItem[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_SHORTS;
  });
  const [likedShortIds, setLikedShortIds] = useState<string[]>([]);
  const [savedShortIds, setSavedShortIds] = useState<string[]>([]);

  // Filters & Selections
  const [irlaFilter, setIrlaFilter] = useState<'Todas' | IRLARating>('Todas');
  const [categoryFilter, setCategoryFilter] = useState<'todas' | GameCategory>('todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedServer, setSelectedServer] = useState<ServerInstance>(SERVERS_DIRECTORY[0]);
  const [detailGameId, setDetailGameId] = useState<string | null>(null);
  const [activeGame, setActiveGame] = useState<GameDefinition | null>(null);

  // Modals & Pre-game Fullscreen Ad
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [adModalOpen, setAdModalOpen] = useState(false);
  const [pendingAdGame, setPendingAdGame] = useState<GameDefinition | null>(null);
  const [shownAdGameIds, setShownAdGameIds] = useState<string[]>([]);
  const [aiCreatorOpen, setAiCreatorOpen] = useState(false);

  // Studio Saved Projects
  const [studioProjects, setStudioProjects] = useState<StudioProjectData[]>(() => {
    try {
      const saved = localStorage.getItem('rocorp_studio_projects_v1');
      if (saved) {
        const parsed = JSON.parse(saved) as StudioProjectData[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [editingProject, setEditingProject] = useState<StudioProjectData | undefined>(undefined);
  const [returnToStudioOnExit, setReturnToStudioOnExit] = useState(false);

  // Add Friend input
  const [friendNameInput, setFriendNameInput] = useState('');

  // Persist account & games
  useEffect(() => {
    try {
      localStorage.setItem('rocorp_active_user_v1', JSON.stringify(account));
      if (account.username) {
        const rawStore = localStorage.getItem('rocorp_accounts_v1');
        const store: Record<string, UserAccount> = rawStore ? JSON.parse(rawStore) : {};
        store[account.username.toLowerCase()] = account;
        localStorage.setItem('rocorp_accounts_v1', JSON.stringify(store));
      }
    } catch {
      // ignore
    }
  }, [account]);

  useEffect(() => {
    try {
      localStorage.setItem('rocorp_games_v3', JSON.stringify(games));
    } catch {
      // ignore
    }
  }, [games]);

  useEffect(() => {
    try {
      localStorage.setItem('rocorp_language_v1', selectedLanguageCode);
    } catch {
      // ignore
    }
  }, [selectedLanguageCode]);

  useEffect(() => {
    try {
      localStorage.setItem('rocorp_shorts_v1', JSON.stringify(shorts));
    } catch {
      // ignore
    }
  }, [shorts]);

  useEffect(() => {
    try {
      localStorage.setItem('rocorp_studio_projects_v1', JSON.stringify(studioProjects));
    } catch {
      // ignore
    }
  }, [studioProjects]);

  // Global Button Click Tap Sound across every button in ROCOrp
  useEffect(() => {
    const onGlobalPointerDown = (e: PointerEvent) => {
      if (!(e.target instanceof Element)) return;
      const btn = e.target.closest('button, [role="button"], a[href], label.cursor-pointer');
      if (!btn) return;
      if (btn instanceof HTMLButtonElement && btn.disabled) return;
      const isSecondary =
        Boolean(btn.closest('nav')) ||
        btn.className.includes('bg-[#07090F]') ||
        btn.className.includes('bg-slate-900') ||
        btn.className.includes('bg-slate-800');
      soundEngine.playButtonTap(isSecondary ? 'secondary' : 'primary');
    };
    document.addEventListener('pointerdown', onGlobalPointerDown, true);
    return () => document.removeEventListener('pointerdown', onGlobalPointerDown, true);
  }, []);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return games.filter((g) => {
      if (irlaFilter !== 'Todas' && g.irla !== irlaFilter) return false;
      if (categoryFilter !== 'todas' && g.category !== categoryFilter) return false;
      if (q && !g.title.toLowerCase().includes(q) && !g.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [games, irlaFilter, categoryFilter, searchQuery]);

  const sportsGames = useMemo(
    () => games.filter((g) => g.category === 'esportes'),
    [games]
  );
  const horrorGames = useMemo(
    () => games.filter((g) => g.category === 'terror'),
    [games]
  );
  const adventureGames = useMemo(
    () => games.filter((g) => g.category === 'aventura'),
    [games]
  );

  // Curated Discovery Rows: Em Alta, Recomendados, Mais Favoritados
  const trendingGames = useMemo(
    () => [...games].sort((a, b) => b.activePlayers - a.activePlayers).slice(0, 4),
    [games]
  );

  const recommendedGames = useMemo(
    () =>
      [...games]
        .filter((g) => g.irla === 'Livre' || g.irla === '6+' || g.irla === '8+' || g.isAIGenerated || g.biome === 'studio_custom')
        .sort((a, b) => b.likes - a.likes)
        .slice(0, 4),
    [games]
  );

  const mostFavoritedGames = useMemo(
    () =>
      [...games]
        .sort(
          (a, b) =>
            (b.favoritesCount ?? Math.round(b.likes * 0.72)) -
            (a.favoritesCount ?? Math.round(a.likes * 0.72))
        )
        .slice(0, 4),
    [games]
  );

  const totalActivePlayers = useMemo(
    () => games.reduce((sum, g) => sum + g.activePlayers, 0),
    [games]
  );

  const detailGame = useMemo(
    () => games.find((g) => g.id === detailGameId) ?? null,
    [games, detailGameId]
  );

  // Direct Play Trigger (shows fullscreen pre-game ad on games with hasInGameAds on first entry, NO Studio editor!)
  const launchDirectPlay = (game: GameDefinition) => {
    setDetailGameId(null);
    setActiveGame(game);
    setPhase('game_loading');
  };

  const handlePlayGame = (game: GameDefinition) => {
    setDetailGameId(null);
    if (game.hasInGameAds && !shownAdGameIds.includes(game.id)) {
      setShownAdGameIds((prev) => [...prev, game.id]);
      setPendingAdGame(game);
      return;
    }
    launchDirectPlay(game);
  };

  const handleVote = (gameId: string, type: 'like' | 'dislike') => {
    const alreadyLiked = account.likedGames.includes(gameId);
    const alreadyDisliked = account.dislikedGames.includes(gameId);

    setGames((prev) =>
      prev.map((g) => {
        if (g.id !== gameId) return g;
        let likes = g.likes;
        let dislikes = g.dislikes;
        if (type === 'like') {
          if (alreadyLiked) likes = Math.max(0, likes - 1);
          else {
            likes += 1;
            if (alreadyDisliked) dislikes = Math.max(0, dislikes - 1);
          }
        } else {
          if (alreadyDisliked) dislikes = Math.max(0, dislikes - 1);
          else {
            dislikes += 1;
            if (alreadyLiked) likes = Math.max(0, likes - 1);
          }
        }
        return { ...g, likes, dislikes };
      })
    );

    setAccount((prev) => {
      let likedGames = [...prev.likedGames];
      let dislikedGames = [...prev.dislikedGames];
      if (type === 'like') {
        dislikedGames = dislikedGames.filter((id) => id !== gameId);
        likedGames = alreadyLiked ? likedGames.filter((id) => id !== gameId) : [...likedGames, gameId];
      } else {
        likedGames = likedGames.filter((id) => id !== gameId);
        dislikedGames = alreadyDisliked
          ? dislikedGames.filter((id) => id !== gameId)
          : [...dislikedGames, gameId];
      }
      return { ...prev, likedGames, dislikedGames };
    });
  };

  const handleToggleFavorite = (gameId: string) => {
    setAccount((prev) => {
      const exists = prev.favoriteGames.includes(gameId);
      return {
        ...prev,
        favoriteGames: exists
          ? prev.favoriteGames.filter((id) => id !== gameId)
          : [...prev.favoriteGames, gameId],
      };
    });
  };

  const handleAddComment = (gameId: string, text: string) => {
    setGames((prev) =>
      prev.map((g) =>
        g.id === gameId
          ? {
              ...g,
              comments: [
                {
                  id: `cmt-${Date.now()}`,
                  author: account.username,
                  text,
                  createdAt: 'Agora',
                  likes: 0,
                },
                ...g.comments,
              ],
            }
          : g
      )
    );
  };

  const handleAddEvent = (gameId: string, newEvent: GameEventInfo) => {
    setGames((prev) =>
      prev.map((g) =>
        g.id === gameId
          ? {
              ...g,
              events: [newEvent, ...(g.events ?? [])],
            }
          : g
      )
    );
  };

  const handleBuyPass = (pass: GamePassItem) => {
    if (account.ownedPasses.includes(pass.id) || account.roCoins < pass.price) return;
    setAccount((prev) => ({
      ...prev,
      roCoins: prev.roCoins - pass.price,
      ownedPasses: [...prev.ownedPasses, pass.id],
      managerUnlockedInMarket:
        pass.perkKey === 'manager_unlock' ? true : prev.managerUnlockedInMarket,
    }));
  };

  const handleUnlockManagerInMarket = (): boolean => {
    if (account.managerUnlockedInMarket || account.ownedPasses.includes('pass_manager_market')) {
      return true;
    }
    if (account.roCoins < 150) return false;
    setAccount((prev) => ({
      ...prev,
      roCoins: prev.roCoins - 150,
      managerUnlockedInMarket: true,
    }));
    return true;
  };

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = friendNameInput.trim();
    if (!clean) return;
    if (account.friends.some((f) => f.username.toLowerCase() === clean.toLowerCase())) {
      setFriendNameInput('');
      return;
    }
    setAccount((prev) => ({
      ...prev,
      friends: [
        {
          id: `fr-${Date.now()}`,
          username: clean,
          status: 'online',
          gender: 'Masculino',
          avatarColor: '#2563EB',
        },
        ...prev.friends,
      ],
    }));
    setFriendNameInput('');
  };

  const handleChangeAvatar = (nextAvatar: AvatarConfig) => {
    setAccount((prev) => ({
      ...prev,
      gender: nextAvatar.gender,
      avatar: nextAvatar,
    }));
  };

  const handleSaveStudioProject = (proj: StudioProjectData) => {
    setStudioProjects((prev) => {
      const exists = prev.some((p) => p.projectId === proj.projectId);
      if (exists) return prev.map((p) => (p.projectId === proj.projectId ? proj : p));
      return [proj, ...prev];
    });
  };

  const handlePublishStudioGame = (proj: StudioProjectData): GameDefinition => {
    const gameId = proj.publishedGameId || `studio-${proj.projectId}`;
    const collectibleCount = proj.objects.filter(
      (o) => o.behavior === 'collectible' || o.behavior === 'goal'
    ).length;

    const existing = games.find((g) => g.id === gameId);
    const publishedDef: GameDefinition = {
      id: gameId,
      title: proj.title.trim() || 'Jogo do Rocorp Studio',
      creator: account.username,
      description:
        proj.description.trim() ||
        `Mapa 3D low-poly criado no Rocorp Studio por ${account.username}.`,
      irla: proj.irla,
      biome: 'studio_custom',
      ruleType: 'studio_custom',
      iconPreset: {
        primaryHex: '#2563EB',
        secondaryHex: '#10B981',
        motif: proj.terrainStyle === 'alps' ? 'arctic' : 'village',
      },
      likes: existing ? existing.likes : 1,
      dislikes: existing ? existing.dislikes : 0,
      activePlayers: existing ? existing.activePlayers : 1,
      defaultTime: proj.defaultTime,
      defaultRain: proj.defaultRain,
      defaultSkyboxUrl: proj.defaultSkyboxUrl,
      defaultMusicTrack: proj.defaultMusicTrack,
      objectiveText:
        proj.scriptRules[0]?.name ||
        'Explore o mapa 3D criado no Rocorp Studio e cumpra as regras do jogo.',
      targetCount: Math.max(1, collectibleCount),
      passes: existing ? existing.passes : [],
      comments: existing ? existing.comments : [],
      studioProject: { ...proj, publishedGameId: gameId },
    };

    setGames((prev) => {
      const idx = prev.findIndex((g) => g.id === gameId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = publishedDef;
        return next;
      }
      return [publishedDef, ...prev];
    });

    return publishedDef;
  };

  // Phase 1: Startup Loading Screen
  if (phase === 'startup_loading') {
    return <StartupLoadingScreen onComplete={() => setPhase('dashboard')} />;
  }

  // Rocorp Studio Full-Screen Editor
  if (phase === 'studio') {
    return (
      <RocorpStudio
        creatorName={account.username}
        initialProject={editingProject}
        savedProjects={studioProjects}
        onSaveProject={handleSaveStudioProject}
        onPublishGame={handlePublishStudioGame}
        onPlayTest={(testGame) => {
          setReturnToStudioOnExit(true);
          setActiveGame(testGame);
          setPhase('game_loading');
        }}
        onClose={() => {
          setReturnToStudioOnExit(false);
          setActiveTab('jogos');
          setPhase('dashboard');
        }}
      />
    );
  }

  // Phase 3: Game Loading Screen -> Direct Play Mode
  if (phase === 'game_loading' && activeGame) {
    return (
      <GameLoadingScreen
        game={activeGame}
        serverName={selectedServer.name}
        onReady={() => setPhase('playing')}
        onCancel={() => {
          setActiveGame(null);
          setPhase('dashboard');
        }}
      />
    );
  }

  // Phase 4: Direct 3D Play Mode
  if (phase === 'playing' && activeGame) {
    return (
      <PlayMode3D
        game={activeGame}
        account={account}
        server={selectedServer}
        selectedLanguageCode={selectedLanguageCode}
        onChangeLanguage={setSelectedLanguageCode}
        onSelectServer={(srv) => {
          setSelectedServer(srv);
          setSelectedLanguageCode(srv.languageCode);
        }}
        onEarnCoins={(amount) =>
          setAccount((prev) => ({ ...prev, roCoins: prev.roCoins + amount }))
        }
        onUnlockManager={handleUnlockManagerInMarket}
        onExit={() => {
          if (returnToStudioOnExit) {
            setReturnToStudioOnExit(false);
            setPhase('studio');
          } else {
            setPhase('dashboard');
          }
        }}
      />
    );
  }

  // Pre-game Fullscreen ROCOrp Ad overlay (for games with ads)
  if (pendingAdGame) {
    const targetGame = pendingAdGame;
    return (
      <GoogleAdModal
        contextGameTitle={targetGame.title}
        skipLabel="Pular e entrar no jogo"
        onReward={(coins) => {
          setAccount((prev) => ({ ...prev, roCoins: prev.roCoins + coins }));
          soundEngine.playCash();
        }}
        onClose={() => {
          setPendingAdGame(null);
          launchDirectPlay(targetGame);
        }}
      />
    );
  }

  const featuredCinema = games.find((g) => g.id === 'faca-seu-filme') ?? games[0];
  const featuredIndustry = games.find((g) => g.id === 'myindustry') ?? games[1] ?? games[0];
  const featuredSwiss = games.find((g) => g.id === 'mercado-suico') ?? games[2] ?? games[0];
  const featuredRO2016 = games.find((g) => g.id === 'ro2016') ?? games[3] ?? games[0];
  const activeLangObj = getLanguageByCode(selectedLanguageCode);

  return (
    <div className="min-h-screen bg-[#07090F] text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#07090F]/95 border-b border-slate-800/80">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark only */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('jogos');
            }}
            className="whitespace-nowrap shrink-0"
          >
            <ROCOrpLogo size="md" />
          </a>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="flex items-center gap-4 sm:gap-6 text-sm font-medium overflow-x-auto">
            {(
              [
                { id: 'jogos', label: 'Jogos' },
                { id: 'videos', label: 'Vídeos Curtos' },
                { id: 'studio', label: 'Rocorp Studio' },
                { id: 'avatar', label: 'Avatar 3D' },
                { id: 'passes', label: 'Passes' },
                { id: 'amizades', label: 'Amizades' },
              ] as { id: AppTab; label: string }[]
            ).map((nav) => (
              <button
                key={nav.id}
                type="button"
                data-assistant-id={`nav-${nav.id}`}
                onClick={() => {
                  if (nav.id === 'studio') {
                    setEditingProject(studioProjects[0]);
                    setPhase('studio');
                  } else {
                    setActiveTab(nav.id);
                  }
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  activeTab === nav.id
                    ? 'text-white border-blue-500'
                    : 'text-slate-400 border-transparent hover:text-white'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Near-Menu Assistant + Primary Account Action */}
          <div className="shrink-0 flex items-center gap-2">
            <AssistantWidget
              contextSummary={`Dashboard do ROCOrp, aba ativa: ${activeTab}. Jogos em destaque incluem Faça Seu Filme (Cinema + Editor de Filme), MyIndustry, Jogos de Esportes, Jogos de Terror e Jogos de Aventura.`}
            />
            <button
              type="button"
              data-assistant-id="btn-conta"
              onClick={() => setAccountModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <User className="w-4 h-4" />
              <span className="max-w-[120px] truncate">{account.username}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* Workspace Utility Toolbar (Wallet, 53+ Languages, Google Ads, Active Players, AI Creator) */}
        <section className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
            <span className="text-slate-200 font-semibold">
              {games.length} mundos low-poly
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{totalActivePlayers.toLocaleString('pt-BR')} jogadores ativos</span>
            <span aria-hidden="true">·</span>
            <span>
              Servidor: {selectedServer.name} ({selectedServer.country})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="px-3 py-1.5 bg-[#0F1420] border border-slate-800 rounded-lg flex items-center gap-2 text-xs text-slate-300">
              <Globe className="w-4 h-4 text-blue-400 shrink-0" />
              <select
                aria-label="Selecionar idioma entre mais de 53 idiomas"
                value={selectedLanguageCode}
                onChange={(e) => setSelectedLanguageCode(e.target.value)}
                className="bg-transparent text-white text-xs font-medium outline-none max-w-[165px]"
              >
                {ROCORP_53_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code} className="bg-[#0F1420] text-white">
                    {lang.nativeName} · {lang.country}
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                ({ROCORP_53_LANGUAGES.length} idiomas)
              </span>
            </label>

            <div className="px-3.5 py-2 bg-[#0F1420] border border-slate-800 rounded-lg flex items-center gap-2 text-xs font-semibold">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="font-mono tabular-nums text-white">{account.roCoins}</span>
              <span className="text-slate-400">RoCoins</span>
            </div>

            <button
              type="button"
              data-assistant-id="btn-google-ads"
              onClick={() => setAdModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#0F1420] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Tv className="w-4 h-4 text-amber-400" />
              <span>Assistir Google Ads (+50 RoCoins)</span>
            </button>

            <button
              type="button"
              data-assistant-id="btn-rocorp-studio"
              onClick={() => {
                setEditingProject(studioProjects[0]);
                setPhase('studio');
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>Abrir Rocorp Studio</span>
            </button>

            <button
              type="button"
              data-assistant-id="btn-criar-ia"
              onClick={() => setAiCreatorOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#0F1420] hover:bg-slate-800 border border-blue-500/40 text-blue-300 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>Criar Jogo com IA</span>
            </button>
          </div>
        </section>

        {/* Active Language & Bot Safety Strip */}
        {activeTab === 'jogos' && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              Idioma dos Bots Inteligentes: <strong className="text-slate-200">{activeLangObj.name}</strong> ({activeLangObj.greeting})
            </span>
            <span>Chat moderado automaticamente para segurança de menores no ROCOrp</span>
          </div>
        )}

        {/* TAB: VÍDEOS CURTOS (YouTube Shorts / TikTok style) */}
        {activeTab === 'videos' && (
          <ShortsFeed
            shorts={shorts}
            games={games}
            username={account.username}
            likedShortIds={likedShortIds}
            savedShortIds={savedShortIds}
            onToggleLike={(shortId) => {
              const liked = likedShortIds.includes(shortId);
              setLikedShortIds((prev) =>
                liked ? prev.filter((id) => id !== shortId) : [...prev, shortId]
              );
              setShorts((prev) =>
                prev.map((s) =>
                  s.id === shortId ? { ...s, likes: Math.max(0, s.likes + (liked ? -1 : 1)) } : s
                )
              );
            }}
            onToggleSave={(shortId) => {
              const saved = savedShortIds.includes(shortId);
              setSavedShortIds((prev) =>
                saved ? prev.filter((id) => id !== shortId) : [...prev, shortId]
              );
              setShorts((prev) =>
                prev.map((s) =>
                  s.id === shortId ? { ...s, saves: Math.max(0, s.saves + (saved ? -1 : 1)) } : s
                )
              );
            }}
            onShareShort={(shortId) => {
              setShorts((prev) =>
                prev.map((s) => (s.id === shortId ? { ...s, shares: s.shares + 1 } : s))
              );
            }}
            onAddComment={(shortId, text) => {
              setShorts((prev) =>
                prev.map((s) =>
                  s.id === shortId
                    ? {
                        ...s,
                        comments: [
                          {
                            id: `sc-${Date.now()}`,
                            author: account.username,
                            text,
                            createdAt: 'Agora',
                            likes: 0,
                          },
                          ...s.comments,
                        ],
                      }
                    : s
                )
              );
            }}
            onCreateShort={(item) => setShorts((prev) => [item, ...prev])}
            onPlayGame={handlePlayGame}
          />
        )}

        {/* TAB: JOGOS */}
        {activeTab === 'jogos' && (
          <div className="space-y-8">
            {/* Spotlight Showcase: #1 Faça Seu Filme (Cinema), #1 MyIndustry, Mercado Suíço & RO2016 */}
            <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
              {[featuredCinema, featuredIndustry, featuredSwiss, featuredRO2016].map((spotlight) => {
                const activeEv = spotlight.events?.find((e) => e.active);
                const isCinema = spotlight.id === 'faca-seu-filme';
                const isIndustry = spotlight.id === 'myindustry';
                return (
                  <div
                    key={spotlight.id}
                    className={`bg-[#0F1420] border rounded-2xl p-5 flex flex-col gap-4 items-stretch ${
                      isCinema
                        ? 'border-rose-400/60'
                        : isIndustry
                        ? 'border-amber-500/50'
                        : 'border-slate-800'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-24 sm:w-28 aspect-square rounded-xl overflow-hidden border border-slate-800 shrink-0">
                        <GameIconArt game={spotlight} className="w-full h-full" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <p className={`text-[11px] font-medium ${isCinema ? 'text-rose-300' : 'text-slate-400'}`}>
                          {isCinema
                            ? '#1 Cinema Mais Famoso · Livre'
                            : isIndustry
                            ? '#1 Indústria · Todas as Idades'
                            : `Destaque ROCOrp · IRLA ${spotlight.irla}`}{' '}
                          · {spotlight.activePlayers} jogando
                        </p>
                        <h2 className="text-lg font-display font-bold text-white text-balance">
                          {spotlight.title}
                        </h2>
                        <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">
                          {spotlight.description}
                        </p>
                        {activeEv && (
                          <p className="text-[11px] text-amber-300 font-medium inline-flex items-center gap-1 pt-0.5">
                            <Calendar className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {activeEv.title} · {activeEv.coinMultiplier}x RoCoins
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-auto pt-1">
                      <button
                        type="button"
                        data-assistant-id={isCinema ? 'btn-jogar-faca-seu-filme' : undefined}
                        onClick={() => handlePlayGame(spotlight)}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                          isCinema
                            ? 'bg-rose-400 hover:bg-rose-300 text-zinc-950'
                            : 'bg-blue-600 hover:bg-blue-500 text-white'
                        }`}
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>{isCinema ? 'Entrar no Cinema' : 'Jogar Direto'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailGameId(spotlight.id)}
                        className="px-3 py-2 bg-[#07090F] hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
                      >
                        Detalhes
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Discovery Shelves: Em Alta, Recomendados & Mais Favoritados */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {(
                [
                  { title: 'Jogos em Alta', icon: Flame, color: 'text-orange-400', list: trendingGames },
                  { title: 'Recomendados para Você', icon: Star, color: 'text-blue-400', list: recommendedGames },
                  { title: 'Mais Favoritados', icon: Heart, color: 'text-rose-400', list: mostFavoritedGames },
                ] as const
              ).map((shelf) => {
                const Icon = shelf.icon;
                return (
                  <div
                    key={shelf.title}
                    className="bg-[#0F1420] border border-slate-800 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                      <Icon className={`w-4 h-4 ${shelf.color}`} />
                      <span>{shelf.title}</span>
                    </div>
                    <div className="divide-y divide-slate-800/80">
                      {shelf.list.map((item) => (
                        <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setDetailGameId(item.id)}
                            className="flex items-center gap-2.5 min-w-0 text-left group"
                          >
                            <div className="w-11 h-11 rounded-lg overflow-hidden border border-slate-800 shrink-0">
                              <GameIconArt game={item} className="w-full h-full" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white truncate group-hover:text-blue-400 transition-colors">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-slate-400 tabular-nums truncate">
                                {item.activePlayers} ativos · {item.likes.toLocaleString('pt-BR')} likes
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePlayGame(item)}
                            className="px-2.5 py-1.5 bg-blue-600/20 hover:bg-blue-600 border border-blue-500/40 text-blue-300 hover:text-white text-[11px] font-semibold rounded-lg transition-colors shrink-0"
                          >
                            Jogar
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Dedicated Category Sections: Jogos de Esportes, Jogos de Terror & Jogos de Aventura */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {(
                [
                  {
                    id: 'esportes',
                    title: 'Jogos de Esportes',
                    subtitle: 'Estádios, futebol e slalom alpino',
                    icon: Trophy,
                    accent: 'text-emerald-400',
                    border: 'border-emerald-500/30',
                    list: sportsGames,
                  },
                  {
                    id: 'terror',
                    title: 'Jogos de Terror',
                    subtitle: 'Mistério noturno e fuga com lanterna',
                    icon: Ghost,
                    accent: 'text-rose-400',
                    border: 'border-rose-500/30',
                    list: horrorGames,
                  },
                  {
                    id: 'aventura',
                    title: 'Jogos de Aventura',
                    subtitle: 'Exploração nórdica, vulcões e vilas',
                    icon: Compass,
                    accent: 'text-sky-400',
                    border: 'border-sky-500/30',
                    list: adventureGames,
                  },
                ] as const
              ).map((sec) => {
                const Icon = sec.icon;
                return (
                  <div
                    key={sec.id}
                    data-assistant-id={`secao-${sec.id}`}
                    className={`bg-[#0F1420] border ${sec.border} rounded-2xl p-4 space-y-3`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Icon className={`w-4 h-4 ${sec.accent}`} />
                        <div>
                          <h3 className="text-sm font-display font-bold text-white">{sec.title}</h3>
                          <p className="text-[11px] text-slate-400">{sec.subtitle}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCategoryFilter(sec.id)}
                        className="text-[11px] font-semibold text-blue-400 hover:text-blue-300 whitespace-nowrap"
                      >
                        Ver todos ({sec.list.length})
                      </button>
                    </div>

                    <div className="space-y-2">
                      {sec.list.slice(0, 3).map((item) => (
                        <div
                          key={item.id}
                          className="p-2 rounded-xl bg-[#07090F] border border-slate-800/90 flex items-center justify-between gap-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => setDetailGameId(item.id)}
                            className="flex items-center gap-2.5 min-w-0 text-left group"
                          >
                            <div className="w-11 h-11 rounded-lg overflow-hidden border border-slate-800 shrink-0">
                              <GameIconArt game={item} className="w-full h-full" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white truncate group-hover:text-blue-400">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-slate-400 tabular-nums truncate">
                                IRLA {item.irla} · {item.activePlayers} jogando
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePlayGame(item)}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold rounded-lg shrink-0"
                          >
                            Jogar
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Category Pills + IRLA Classification Filter & Search */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'todas', label: 'Todas Categorias' },
                    { id: 'cinema', label: 'Cinema & Filme' },
                    { id: 'esportes', label: 'Jogos de Esportes' },
                    { id: 'terror', label: 'Jogos de Terror' },
                    { id: 'aventura', label: 'Jogos de Aventura' },
                    { id: 'simulacao', label: 'Simulação & Indústria' },
                    { id: 'classico', label: 'Clássicos' },
                  ] as { id: 'todas' | GameCategory; label: string }[]
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      categoryFilter === cat.id
                        ? 'bg-rose-400 border-rose-300 text-zinc-950'
                        : 'bg-[#0F1420] border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-1 p-1 bg-[#0F1420] border border-slate-800 rounded-xl overflow-x-auto">
                  {IRLA_RATINGS.map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => setIrlaFilter(rating)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        irlaFilter === rating
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {rating === 'Todas'
                        ? 'Todas IRLA'
                        : rating === 'Livre'
                        ? 'Livre (Todas Idades)'
                        : `IRLA ${rating}`}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar jogo ou mapa..."
                    className="w-full pl-9 pr-3.5 py-2 bg-[#0F1420] border border-slate-800 focus:border-blue-500 rounded-xl text-xs text-white placeholder-slate-500 outline-none"
                  />
                </div>
              </div>
            </section>

            {/* Games Grid */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-display font-bold text-white">
                  Catálogo de Jogos 3D Low-Poly ({filteredGames.length})
                </h2>
              </div>

              {filteredGames.length === 0 ? (
                <div className="py-12 text-center bg-[#0F1420] border border-slate-800 rounded-2xl space-y-2">
                  <p className="text-sm font-medium text-slate-300">
                    Nenhum jogo encontrado para este filtro IRLA ou busca.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIrlaFilter('Todas');
                      setCategoryFilter('todas');
                      setSearchQuery('');
                    }}
                    className="px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg"
                  >
                    Mostrar todos os jogos
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                  {filteredGames.map((g) => {
                    const total = Math.max(1, g.likes + g.dislikes);
                    const pct = Math.round((g.likes / total) * 100);
                    const isFav = account.favoriteGames.includes(g.id);

                    return (
                      <article
                        key={g.id}
                        className="bg-[#0F1420] border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden flex flex-col transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => setDetailGameId(g.id)}
                          className="aspect-square w-full overflow-hidden bg-[#07090F] text-left focus:outline-none"
                        >
                          <GameIconArt game={g} className="w-full h-full hover:scale-[1.03] transition-transform duration-200" />
                        </button>

                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailGameId(g.id)}
                              className="text-left w-full"
                            >
                              <h3 className="text-sm font-display font-bold text-white line-clamp-1 hover:text-blue-400 transition-colors">
                                {g.title}
                              </h3>
                            </button>

                            <p className="text-xs text-slate-400 truncate">
                              IRLA {g.irla} · {g.activePlayers} ativos
                            </p>

                            <div className="flex items-center gap-3 text-xs text-slate-300 tabular-nums pt-0.5">
                              <span className="inline-flex items-center gap-1">
                                <ThumbsUp className="w-3.5 h-3.5 text-emerald-400" />
                                {pct}%
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{g.comments.length} comentários</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handlePlayGame(g)}
                              className="flex-1 py-2 px-3 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Jogar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleFavorite(g.id)}
                              aria-label="Favoritar"
                              className={`p-2 rounded-lg border transition-colors ${
                                isFav
                                  ? 'bg-rose-600/20 border-rose-500/60 text-rose-400'
                                  : 'bg-[#07090F] border-slate-800 text-slate-400 hover:text-white'
                              }`}
                            >
                              <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB: AVATAR 3D */}
        {activeTab === 'avatar' && (
          <section className="space-y-4">
            <div className="space-y-1">
              <h1 className="text-2xl font-display font-bold text-white">
                Customização de Avatar Humanoide 3D
              </h1>
              <p className="text-sm text-slate-400">
                Escolha o modelo Masculino ou Feminino, equipe chapéus, roupas e acessórios e teste as 3 poses iniciais.
              </p>
            </div>
            <AvatarStudio avatar={account.avatar} onChangeAvatar={handleChangeAvatar} />
          </section>
        )}

        {/* TAB: GAME PASSES */}
        {activeTab === 'passes' && (
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-2xl font-display font-bold text-white">Loja de Game Passes</h1>
                <p className="text-sm text-slate-400">
                  Desbloqueie habilidades globais e cargos especiais como Gerente do Mercado Suíço com seus RoCoins.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl whitespace-nowrap shrink-0"
              >
                <Tv className="w-4 h-4" />
                <span>Ganhar +50 RoCoins no Google Ads</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {GLOBAL_PASSES.map((pass) => {
                const owned = account.ownedPasses.includes(pass.id);
                const canAfford = account.roCoins >= pass.price;
                return (
                  <div
                    key={pass.id}
                    className="bg-[#0F1420] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>{pass.gameId === 'global' ? 'Passe Global' : 'Mercado Suíço'}</span>
                        <ShieldCheck className="w-4 h-4 text-blue-400" />
                      </div>
                      <h3 className="text-base font-display font-bold text-white">{pass.name}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">{pass.description}</p>
                    </div>

                    <button
                      type="button"
                      disabled={owned || !canAfford}
                      onClick={() => handleBuyPass(pass)}
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                        owned
                          ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-300'
                          : canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Coins className="w-4 h-4" />
                      <span>{owned ? 'Passe Ativo na Conta' : `Comprar por ${pass.price} RoCoins`}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB: AMIZADES & JOGADORES ATIVOS */}
        {activeTab === 'amizades' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-[#0F1420] border border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-display font-bold text-white">
                    Amizades ({account.friends.length})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Adicione amigos e entre diretamente no mapa 3D onde estão jogando.
                  </p>
                </div>
                <Users className="w-5 h-5 text-blue-400" />
              </div>

              <form onSubmit={handleAddFriend} className="flex gap-2">
                <input
                  type="text"
                  value={friendNameInput}
                  onChange={(e) => setFriendNameInput(e.target.value)}
                  placeholder="Nome de usuário do amigo..."
                  className="flex-1 px-3.5 py-2.5 bg-[#07090F] border border-slate-800 focus:border-blue-500 rounded-xl text-sm text-white outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Adicionar</span>
                </button>
              </form>

              <div className="divide-y divide-slate-800/80">
                {account.friends.map((fr) => {
                  const friendGame = games.find((g) => g.id === fr.currentGameId);
                  return (
                    <div
                      key={fr.id}
                      className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-sm text-white shrink-0"
                          style={{ backgroundColor: fr.avatarColor }}
                        >
                          {fr.username.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">{fr.username}</p>
                          <p className="text-xs text-slate-400">
                            {fr.status === 'jogando' && fr.currentGameTitle
                              ? `Jogando: ${fr.currentGameTitle}`
                              : fr.status === 'online'
                              ? 'Online no Dashboard'
                              : 'Ausente'}
                            {' · '}
                            {fr.gender}
                          </p>
                        </div>
                      </div>

                      {friendGame && (
                        <button
                          type="button"
                          onClick={() => handlePlayGame(friendGame)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Entrar no Jogo</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#0F1420] border border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-display font-bold text-white">
                Servidores e Jogadores Ativos
              </h2>
              <p className="text-xs text-slate-400">
                Escolha seu servidor regional preferido para jogar os mapas do ROCOrp.
              </p>

              <div className="max-h-96 overflow-y-auto space-y-2.5 pr-1">
                {SERVERS_DIRECTORY.map((srv) => (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => {
                      setSelectedServer(srv);
                      setSelectedLanguageCode(srv.languageCode);
                    }}
                    className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-colors ${
                      selectedServer.id === srv.id
                        ? 'bg-blue-600/15 border-blue-500 text-white'
                        : 'bg-[#07090F] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold">{srv.name}</p>
                      <p className="text-xs text-slate-400">
                        {srv.country} ({srv.region}) · Idioma: {srv.languageName}
                      </p>
                    </div>
                    <div className="text-right text-xs font-mono tabular-nums">
                      <p className="text-slate-200">
                        {srv.players}/{srv.maxPlayers}
                      </p>
                      <p className="text-slate-400">{srv.pingMs} ms</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Modals */}
      {accountModalOpen && (
        <AccountModal
          currentAccount={account}
          onSaveAccount={(acc) => setAccount(acc)}
          onClose={() => setAccountModalOpen(false)}
        />
      )}

      {adModalOpen && (
        <GoogleAdModal
          onReward={(coins) =>
            setAccount((prev) => ({ ...prev, roCoins: prev.roCoins + coins }))
          }
          onClose={() => setAdModalOpen(false)}
        />
      )}

      {aiCreatorOpen && (
        <AIGameCreatorModal
          creatorName={account.username}
          onCreated={(newGame) => {
            setGames((prev) => [newGame, ...prev]);
            setDetailGameId(newGame.id);
          }}
          onClose={() => setAiCreatorOpen(false)}
        />
      )}

      {detailGame && (
        <GameDetailModal
          game={detailGame}
          account={account}
          selectedServer={selectedServer}
          onSelectServer={(srv) => {
            setSelectedServer(srv);
            setSelectedLanguageCode(srv.languageCode);
          }}
          onPlay={handlePlayGame}
          onVote={handleVote}
          onToggleFavorite={handleToggleFavorite}
          onAddComment={handleAddComment}
          onAddEvent={handleAddEvent}
          onBuyPass={handleBuyPass}
          onEditInStudio={(proj) => {
            setDetailGameId(null);
            setEditingProject(proj);
            setPhase('studio');
          }}
          onClose={() => setDetailGameId(null)}
        />
      )}
    </div>
  );
}
