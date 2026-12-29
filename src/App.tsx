import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ChevronLeft,
  Gamepad2,
  Headphones,
  Home,
  Lock,
  LogOut,
  OctagonX,
  Play,
  Shield,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { FlightCanvas } from './components/FlightCanvas';
import { BetPanel } from './components/BetPanel';
import { WalletView } from './components/WalletView';
import { ProfileView } from './components/ProfileView';
import { AdminPanel } from './components/AdminPanel';
import { HomeLobby } from './components/HomeLobby';
import { ExtraCrashGame } from './components/ExtraCrashGame';
import { FortuneGarudaGame } from './components/FortuneGarudaGame';
import { MoneyComingGame } from './components/MoneyComingGame';
import { SuperAceGame } from './components/SuperAceGame';
import { EuropeanRouletteGame } from './components/EuropeanRouletteGame';
import { SevenUpDownGame } from './components/SevenUpDownGame';
import { ChickenRoadGame } from './components/ChickenRoadGame';
import { FortuneGemsGame } from './components/FortuneGemsGame';
import { LiveSportsArena } from './components/LiveSportsArena';
import { MinesGame } from './components/arcade/MinesGame';
import { PlinkoGame } from './components/arcade/PlinkoGame';
import { TowerGame } from './components/arcade/TowerGame';
import { AndarBaharGame, DragonTigerGame, HiLoGame } from './components/arcade/CardTableGames';
import { ClassicDiceGame, CoinFlipGame, LimboGame, LuckyWheelGame } from './components/arcade/InstantGames';
import {
  BaccaratGame,
  BlackjackGame,
  RedDogGame,
  RoyalPokerGame,
  TeenPattiGame,
} from './components/trending/TrendingCardTables';
import {
  Fortune54WheelGame,
  GoalStrikeGame,
  OlympusSlotsGame,
  SicBoGame,
} from './components/trending/TrendingStageGames';
import {
  ColorPredictionGame,
  CrashBalloonGame,
  GoldScratchGame,
  KenoGame,
  VaultHeistGame,
} from './components/trending/TrendingInstantGames';
import { GameControlDashboard } from './components/GameControlDashboard';
import { PlaneFlybyIntro } from './components/PlaneFlybyIntro';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ApiError, apiRequest, getStoredToken, setStoredToken } from './lib/api';
import { getAvatarSrc } from './lib/avatars';
import { soundEngine } from './lib/sound';
import { UltraGameRouter } from './components/ultra/UltraGameRouter';
import { ULTRA_GAME_ID_LIST } from './components/ultra/ultraCatalog';
import {
  ArcadeGameId,
  CrashGameId,
  LiveFlightSnapshot,
  LiveSportMatchState,
  LobbyGame,
  PublicSettings,
  PublicUser,
  SupportMessage,
  TrendingGameId,
  UltraGameId,
  WalletTransaction,
} from './types';

type AppView =
  | 'home'
  | 'flight'
  | 'aviator_x'
  | 'rocket'
  | 'garuda'
  | 'money_coming'
  | 'super_ace'
  | 'roulette'
  | 'up_down'
  | 'chicken_road'
  | 'fortune_gems'
  | 'live_sports'
  | ArcadeGameId
  | TrendingGameId
  | UltraGameId
  | 'wallet'
  | 'profile'
  | 'admin'
  | 'game_control';
type BetsTab = 'all' | 'my' | 'top';

const DEFAULT_SETTINGS: PublicSettings = {
  minLimit: 100,
  maxLimit: 25000,
  flightMode: 'auto',
  flightSpeed: 1,
  waitingSeconds: 6,
  jazzCashName: '',
  jazzCashNumber: '',
  jazzCashQrUrl: '',
  easyPaisaName: '',
  easyPaisaNumber: '',
  easyPaisaQrUrl: '',
  sadaPayName: '',
  sadaPayNumber: '',
  sadaPayQrUrl: '',
  nayaPayName: '',
  nayaPayNumber: '',
  nayaPayQrUrl: '',
  bankName: '',
  bankAccountName: '',
  bankAccountNumber: '',
  bankQrUrl: '',
  cryptoNetwork: 'USDT TRC20',
  cryptoWalletAddress: '',
  cryptoQrUrl: '',
  cryptoUsdRate: 280,
  siteLocked: false,
  siteLockMessage: '',
  allowRegistrations: true,
};

const INITIAL_FLIGHT: LiveFlightSnapshot = {
  roundId: 'init',
  roundNumber: 1000,
  phase: 'WAITING',
  multiplier: 1.0,
  elapsedMs: 0,
  countdownMs: 6000,
  crashPoint: null,
  lastControlSource: 'auto',
  activeBets: [],
  recentMultipliers: [],
  onlinePlayers: 1,
  flightMode: 'auto',
  flightSpeed: 1,
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [view, setView] = useState<AppView>('home');
  const [walletInitialMode, setWalletInitialMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [profileInitialSection, setProfileInitialSection] = useState<
    'menu' | 'deposits' | 'withdrawals' | 'help' | 'invite'
  >('menu');
  const [adminInitialTab, setAdminInitialTab] = useState<'wallet' | 'games'>('wallet');
  const [games, setGames] = useState<LobbyGame[]>([]);
  const [loadingGames, setLoadingGames] = useState(true);
  const [refreshingBalance, setRefreshingBalance] = useState(false);
  const [incomingSupportMsg, setIncomingSupportMsg] = useState<SupportMessage | null>(null);
  const [incomingTx, setIncomingTx] = useState<WalletTransaction | null>(null);
  const [betsTab, setBetsTab] = useState<BetsTab>('all');
  const [soundOn, setSoundOn] = useState(true);

  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_SETTINGS);
  const [flight, setFlight] = useState<LiveFlightSnapshot>(INITIAL_FLIGHT);
  const [extraCrash, setExtraCrash] = useState<Record<CrashGameId, LiveFlightSnapshot>>({
    aviator_x: { ...INITIAL_FLIGHT, roundId: 'ax-init', roundNumber: 2001 },
    rocket: { ...INITIAL_FLIGHT, roundId: 'rk-init', roundNumber: 3001 },
  });
  const [incomingSportMatch, setIncomingSportMatch] = useState<LiveSportMatchState | null>(null);
  const [cashoutBanner, setCashoutBanner] = useState<{
    slot: number;
    mult: number;
    amount: number;
  } | null>(null);

  const [quickTarget, setQuickTarget] = useState('5.0');
  const [quickMsg, setQuickMsg] = useState('');

  const prevPhaseRef = useRef<string>('WAITING');
  const viewRef = useRef<AppView>(view);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  useEffect(() => {
    try {
      const refCode = new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase();
      if (refCode) {
        sessionStorage.setItem('aeropulse_ref', refCode);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const loadPublicSettings = useCallback(async () => {
    try {
      const s = await apiRequest<PublicSettings>('/api/settings/public');
      setSettings((prev) => ({ ...prev, ...s }));
    } catch {
      // keep defaults
    }
  }, []);

  const loadLobbyGames = useCallback(async () => {
    try {
      const res = await apiRequest<{ games: LobbyGame[] }>('/api/games');
      setGames(res.games || []);
    } catch {
      // keep existing
    } finally {
      setLoadingGames(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.all([loadPublicSettings(), loadLobbyGames()]);
      const token = getStoredToken();
      if (!token) {
        if (active) setAuthReady(true);
        return;
      }
      try {
        const res = await apiRequest<{ user: PublicUser }>('/api/auth/me');
        if (active) setUser(res.user);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setStoredToken(null);
        } else {
          // Transient error / server restarting — retry once instead of logging out Admin
          await new Promise((resolve) => setTimeout(resolve, 1500));
          if (!active) return;
          try {
            const retryRes = await apiRequest<{ user: PublicUser }>('/api/auth/me');
            if (active) setUser(retryRes.user);
          } catch (retryErr) {
            if (retryErr instanceof ApiError && (retryErr.status === 401 || retryErr.status === 403)) {
              setStoredToken(null);
            }
          }
        }
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadPublicSettings]);

  useEffect(() => {
    if (!user) return;
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const token = getStoredToken() || '';
      const ws = new WebSocket(`${proto}://${window.location.host}/ws?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data));
          if (msg.type === 'flight:state' || msg.type === 'flight:phase') {
            const snap = msg.payload as LiveFlightSnapshot;
            if (viewRef.current === 'flight') {
              if (snap.phase === 'FLYING' && prevPhaseRef.current !== 'FLYING') {
                soundEngine.playTakeoff();
              } else if (snap.phase === 'CRASHED' && prevPhaseRef.current === 'FLYING') {
                soundEngine.playCrash();
              }
            }
            prevPhaseRef.current = snap.phase;
            setFlight(snap);
          } else if (msg.type === 'flight:tick') {
            setFlight((prev) => ({
              ...prev,
              phase: msg.payload.phase,
              multiplier: msg.payload.multiplier,
              elapsedMs: msg.payload.elapsedMs,
              countdownMs: msg.payload.countdownMs,
              onlinePlayers: msg.payload.onlinePlayers ?? prev.onlinePlayers,
            }));
          } else if (msg.type === 'flight:bets') {
            setFlight((prev) => ({
              ...prev,
              activeBets: msg.payload.activeBets,
            }));
          } else if (msg.type === 'user:balance' && msg.payload && typeof msg.payload.balance === 'number') {
            setUser((prev) =>
              prev
                ? {
                    ...prev,
                    balance: msg.payload.balance,
                    totalDeposited: msg.payload.totalDeposited ?? prev.totalDeposited,
                    hasDeposited: msg.payload.hasDeposited ?? prev.hasDeposited,
                  }
                : prev
            );
          } else if (msg.type === 'settings:updated') {
            setSettings((prev) => ({ ...prev, ...msg.payload }));
            setFlight((prev) => ({
              ...prev,
              ...(msg.payload.flightMode ? { flightMode: msg.payload.flightMode } : {}),
              flightSpeed: msg.payload.flightSpeed ?? prev.flightSpeed,
            }));
          } else if (msg.type === 'support:message') {
            setIncomingSupportMsg(msg.payload as SupportMessage);
          } else if (msg.type === 'wallet:tx_updated') {
            setIncomingTx(msg.payload as WalletTransaction);
          } else if (msg.type === 'games:updated') {
            if (Array.isArray(msg.payload?.games)) {
              setGames(msg.payload.games as LobbyGame[]);
            }
          } else if (msg.type === 'crash:state' || msg.type === 'crash:phase') {
            const { gameId, snapshot } = msg.payload as {
              gameId: CrashGameId;
              snapshot: LiveFlightSnapshot;
            };
            if (gameId === 'aviator_x' || gameId === 'rocket') {
              setExtraCrash((prev) => ({ ...prev, [gameId]: snapshot }));
            }
          } else if (msg.type === 'crash:tick') {
            const p = msg.payload;
            if (p?.gameId === 'aviator_x' || p?.gameId === 'rocket') {
              const gid = p.gameId as CrashGameId;
              setExtraCrash((prev) => ({
                ...prev,
                [gid]: {
                  ...prev[gid],
                  phase: p.phase,
                  multiplier: p.multiplier,
                  elapsedMs: p.elapsedMs,
                  countdownMs: p.countdownMs,
                  onlinePlayers: p.onlinePlayers ?? prev[gid].onlinePlayers,
                },
              }));
            }
          } else if (msg.type === 'crash:bets') {
            const p = msg.payload;
            if (p?.gameId === 'aviator_x' || p?.gameId === 'rocket') {
              const gid = p.gameId as CrashGameId;
              setExtraCrash((prev) => ({
                ...prev,
                [gid]: { ...prev[gid], activeBets: p.activeBets },
              }));
            }
          } else if (msg.type === 'sports:state' && msg.payload?.match) {
            setIncomingSportMatch(msg.payload.match as LiveSportMatchState);
          }
        } catch {
          // ignore bad frame
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 1800);
        }
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [user?.id]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    soundEngine.enabled = next;
  };

  const handleAuthenticated = (token: string, loggedUser: PublicUser) => {
    setStoredToken(token);
    setUser(loggedUser);
    setView('home');
    setShowIntro(false);
    loadLobbyGames();
  };

  const openHomeLobby = () => {
    setView('home');
  };

  const openGameDashboard = () => {
    const comingFromOtherView = view !== 'flight';
    setView('flight');
    if (comingFromOtherView) {
      setShowIntro(true);
    }
  };

  const handleRefreshBalance = async () => {
    if (refreshingBalance) return;
    setRefreshingBalance(true);
    try {
      const res = await apiRequest<{ user: PublicUser }>('/api/auth/me');
      setUser(res.user);
      await loadLobbyGames();
    } catch {
      // ignore transient error
    } finally {
      setTimeout(() => setRefreshingBalance(false), 350);
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setView('home');
  };

  const handlePlaceBet = async (
    slot: 1 | 2,
    amount: number,
    autoCashout: number | null
  ) => {
    const res = await apiRequest<{ balance: number }>('/api/game/bet', {
      method: 'POST',
      body: JSON.stringify({ slot, amount, autoCashout }),
    });
    soundEngine.playBet();
    setUser((prev) => (prev ? { ...prev, balance: res.balance } : prev));
  };

  const handleCancelBet = async (slot: 1 | 2) => {
    const res = await apiRequest<{ balance: number }>('/api/game/cancel', {
      method: 'POST',
      body: JSON.stringify({ slot }),
    });
    setUser((prev) => (prev ? { ...prev, balance: res.balance } : prev));
  };

  const handleCashout = async (slot: 1 | 2) => {
    const res = await apiRequest<{
      cashoutMultiplier: number;
      winAmount: number;
      balance: number;
    }>('/api/game/cashout', {
      method: 'POST',
      body: JSON.stringify({ slot }),
    });
    soundEngine.playCashout();
    setUser((prev) => (prev ? { ...prev, balance: res.balance } : prev));
    setCashoutBanner({
      slot,
      mult: res.cashoutMultiplier,
      amount: res.winAmount,
    });
    setTimeout(() => setCashoutBanner(null), 3200);
  };

  const adminFlash = (text: string) => {
    setQuickMsg(text);
    setTimeout(() => setQuickMsg((cur) => (cur === text ? '' : cur)), 2600);
  };

  const handleQuickStop = async () => {
    try {
      const res = await apiRequest<{ stoppedAt: number }>('/api/admin/flight/stop', {
        method: 'POST',
      });
      adminFlash(`Stopped at ${res.stoppedAt.toFixed(2)}x`);
    } catch (e) {
      adminFlash(e instanceof Error ? e.message : 'Cannot stop now');
    }
  };

  const handleQuickStart = async () => {
    try {
      await apiRequest('/api/admin/flight/start', { method: 'POST' });
      adminFlash('Launched immediately');
    } catch (e) {
      adminFlash(e instanceof Error ? e.message : 'Cannot start now');
    }
  };

  const handleQuickTarget = async (target: number | null) => {
    try {
      const res = await apiRequest<{ target: number | null }>('/api/admin/flight/target', {
        method: 'POST',
        body: JSON.stringify({ target }),
      });
      if (res.target === null) adminFlash('Unlimited fly enabled');
      else adminFlash(`Target: ${res.target.toFixed(2)}x`);
    } catch (e) {
      adminFlash(e instanceof Error ? e.message : 'Target error');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0E0E10] flex items-center justify-center">
        <span className="font-display italic font-bold text-2xl text-[#E5092F]">
          Aviator
        </span>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        {showIntro && <PlaneFlybyIntro onDone={() => setShowIntro(false)} />}
        <OfflineIndicator />
        {settings.siteLocked && (
          <div className="bg-[#2A1216] border-b border-[#E5092F]/45 px-4 py-2 text-center text-xs text-rose-200 flex items-center justify-center gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {settings.siteLockMessage ||
                'Website is currently locked by Admin. Owner Admin can still sign in below.'}
            </span>
          </div>
        )}
        <AuthGate
          onAuthenticated={handleAuthenticated}
          minLimit={settings.minLimit}
          maxLimit={settings.maxLimit}
        />
      </>
    );
  }

  if (settings.siteLocked && user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#0E0E10] text-white flex items-center justify-center p-5">
        <OfflineIndicator />
        <div className="w-full max-w-sm rounded-2xl bg-[#18191D] border border-[#E5092F]/40 p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#E5092F]/15 border border-[#E5092F]/40 text-rose-300 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-lg font-bold text-white">
            Website Locked
          </h1>
          <p className="text-xs text-neutral-300 leading-relaxed">
            {settings.siteLockMessage ||
              'Website is temporarily locked by Admin for security updates. Please check back later.'}
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full h-10 rounded-xl bg-[#26272D] hover:bg-[#32343C] text-xs font-semibold text-white cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const slot1Bet = flight.activeBets.find((b) => b.userId === user.id && b.slot === 1);
  const slot2Bet = flight.activeBets.find((b) => b.userId === user.id && b.slot === 2);

  const visibleBets =
    betsTab === 'my'
      ? flight.activeBets.filter((b) => b.userId === user.id)
      : betsTab === 'top'
      ? [...flight.activeBets].sort((a, b) => (b.winAmount || b.amount) - (a.winAmount || a.amount))
      : flight.activeBets;

  return (
    <div className="min-h-screen flex flex-col bg-[#09090D] bg-[radial-gradient(ellipse_at_top,rgba(229,9,47,0.09)_0%,rgba(124,58,237,0.05)_30%,rgba(9,9,13,1)_68%)] text-white">
      {showIntro && <PlaneFlybyIntro onDone={() => setShowIntro(false)} />}

      {/* Sticky Top Chrome: Prominent Download Banner above Main Header */}
      <div className="sticky top-0 z-40">
        <PWAInstallButton variant="banner" />
        <header className="h-12 px-2.5 sm:px-5 gaming-header flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={openHomeLobby}
          aria-label="AeroPulse Home Lobby"
          title="Home Lobby"
          className={`group h-8 pl-1.5 pr-2.5 rounded-full inline-flex items-center gap-1.5 border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            view === 'home' || view === 'flight'
              ? 'bg-[#2B121B] border-[#E5092F]/80 shadow-[0_0_16px_rgba(229,9,47,0.4)]'
              : 'bg-[#1D1620] border-[#E5092F]/45 hover:border-[#E5092F] hover:shadow-[0_0_14px_rgba(229,9,47,0.35)]'
          }`}
        >
          <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#FF274D] to-[#B80624] flex items-center justify-center shadow-[0_0_10px_rgba(229,9,47,0.65)] group-hover:scale-110 transition-transform shrink-0">
            <svg
              width="14"
              height="10"
              viewBox="0 0 116 54"
              fill="none"
              className="-rotate-12"
            >
              <path d="M26 24L12 6L36 18L26 24Z" fill="#FFFFFF" />
              <path d="M28 31L18 42L40 34L28 31Z" fill="#FFE4EA" />
              <path
                d="M110 27C94 17 58 14 26 21L22 32C54 39 92 36 110 27Z"
                fill="#FFFFFF"
              />
              <path d="M62 28L38 49L28 45L46 27L62 28Z" fill="#FFD1DC" />
            </svg>
          </span>
          <span className="font-display italic font-black text-sm sm:text-base tracking-tight text-white group-hover:text-[#FF5271] transition-colors">
            AeroPulse
          </span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setProfileInitialSection('menu');
              setView('profile');
            }}
            aria-label="Profile"
            className={`h-8 pl-1 pr-1 sm:pr-2.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              view === 'profile'
                ? 'bg-[#2A1B24] border-[#E5092F]/70 text-white'
                : 'bg-[#1D1C24] border-white/10 text-neutral-200 hover:border-white/25'
            }`}
          >
            <img
              src={getAvatarSrc(user.avatarId)}
              alt=""
              className="w-6 h-6 rounded-full object-cover ring-1 ring-[#E5092F]/60"
            />
            <span className="hidden sm:inline">Profile</span>
          </button>

          {user.role === 'admin' && (
            <>
              <button
                type="button"
                onClick={() => setView('game_control')}
                aria-label="All Games Control"
                title="All Games Control Dashboard"
                className={`h-8 px-2 sm:px-2.5 rounded-full inline-flex items-center gap-1 text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'game_control'
                    ? 'bg-[#F5B942] text-[#111214] border-[#F5B942]'
                    : 'bg-[#F5B942]/15 border-[#F5B942]/45 text-[#F5B942] hover:bg-[#F5B942]/25'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Games Hub</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminInitialTab('wallet');
                  setView('admin');
                }}
                aria-label="Admin"
                className={`h-8 px-2 sm:px-2.5 rounded-full inline-flex items-center gap-1 text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'admin'
                    ? 'bg-amber-500 text-black border-amber-400'
                    : 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setWalletInitialMode('deposit');
              setView('wallet');
            }}
            className="h-8 px-2.5 rounded-full bg-[#1C1C20] border border-[#F5B942]/45 hover:border-[#F5B942] font-mono text-[11px] sm:text-xs font-bold text-[#F5B942] tabular-nums whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1"
            title="Current Balance — Tap to Open Wallet"
          >
            <span>
              Rs{' '}
              {user.balance.toLocaleString('en-PK', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setWalletInitialMode('deposit');
              setView('wallet');
            }}
            className="h-8 px-2.5 sm:px-3 rounded-full bg-gradient-to-r from-[#28B800] to-[#34D300] hover:brightness-110 text-white text-[11px] sm:text-xs font-bold shadow-[0_0_12px_rgba(40,184,0,0.35)] whitespace-nowrap shrink-0 cursor-pointer transition-all"
            title="Deposit via JazzCash or EasyPaisa"
          >
            Deposit
          </button>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#1D1C24] border border-white/10 hover:bg-[#E5092F]/25 flex items-center justify-center text-neutral-300 hover:text-rose-300 cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
        </header>
      </div>

      <main className={`flex-1 ${view === 'wallet' || view === 'admin' ? 'pb-16' : 'pb-2'}`}>
        {view === 'home' && (
          <HomeLobby
            user={user}
            settings={settings}
            flight={flight}
            extraCrashSnapshots={extraCrash}
            games={games}
            loadingGames={loadingGames}
            refreshingBalance={refreshingBalance}
            onRefreshBalance={handleRefreshBalance}
            onPlayAviator={openGameDashboard}
            onLaunchGame={(type) => {
              if (type === 'aviator') openGameDashboard();
              else setView(type);
            }}
            onOpenDeposit={() => {
              setWalletInitialMode('deposit');
              setView('wallet');
            }}
            onOpenInvite={() => {
              setProfileInitialSection('invite');
              setView('profile');
            }}
            onOpenSupport={() => {
              setProfileInitialSection('help');
              setView('profile');
            }}
            onOpenAdminGames={
              user.role === 'admin'
                ? () => setView('game_control')
                : undefined
            }
          />
        )}

        {(view === 'aviator_x' || view === 'rocket') && (
          <ExtraCrashGame
            key={view}
            gameId={view}
            user={user}
            snapshot={extraCrash[view]}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onBalanceUpdate={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, balance: newBalance } : prev))
            }
            onBackHome={openHomeLobby}
          />
        )}

        {view === 'garuda' && (
          <FortuneGarudaGame
            user={user}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onBalanceUpdate={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, balance: newBalance } : prev))
            }
            onBackHome={openHomeLobby}
          />
        )}

        {view === 'money_coming' && (
          <MoneyComingGame
            user={user}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onBalanceUpdate={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, balance: newBalance } : prev))
            }
            onBackHome={openHomeLobby}
          />
        )}

        {view === 'super_ace' && (
          <SuperAceGame
            user={user}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onBalanceUpdate={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, balance: newBalance } : prev))
            }
            onBackHome={openHomeLobby}
          />
        )}

        {view === 'roulette' && (
          <EuropeanRouletteGame
            user={user}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onBalanceUpdate={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, balance: newBalance } : prev))
            }
            onBackHome={openHomeLobby}
          />
        )}

        {view === 'up_down' && (
          <SevenUpDownGame
            user={user}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onBalanceUpdate={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, balance: newBalance } : prev))
            }
            onBackHome={openHomeLobby}
          />
        )}

        {view === 'chicken_road' && (
          <ChickenRoadGame
            user={user}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onBalanceUpdate={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, balance: newBalance } : prev))
            }
            onBackHome={openHomeLobby}
          />
        )}

        {view === 'fortune_gems' && (
          <FortuneGemsGame
            user={user}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onBalanceUpdate={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, balance: newBalance } : prev))
            }
            onBackHome={openHomeLobby}
          />
        )}

        {view === 'live_sports' && (
          <LiveSportsArena
            user={user}
            incomingMatch={incomingSportMatch}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onBalanceUpdate={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, balance: newBalance } : prev))
            }
            onBackHome={openHomeLobby}
          />
        )}

        {view === 'mines' && (
          <MinesGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'plinko' && (
          <PlinkoGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'tower' && (
          <TowerGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'dragon_tiger' && (
          <DragonTigerGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'andar_bahar' && (
          <AndarBaharGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'hilo' && (
          <HiLoGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'limbo' && (
          <LimboGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'dice' && (
          <ClassicDiceGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'coin_flip' && (
          <CoinFlipGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'lucky_wheel' && (
          <LuckyWheelGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'olympus_slots' && (
          <OlympusSlotsGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'baccarat' && (
          <BaccaratGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'blackjack' && (
          <BlackjackGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'sic_bo' && (
          <SicBoGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'teen_patti' && (
          <TeenPattiGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'goal_strike' && (
          <GoalStrikeGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'color_prediction' && (
          <ColorPredictionGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'balloon_pop' && (
          <CrashBalloonGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'fortune_54' && (
          <Fortune54WheelGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'keno' && (
          <KenoGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'royal_poker' && (
          <RoyalPokerGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'scratch_card' && (
          <GoldScratchGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'vault_heist' && (
          <VaultHeistGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {view === 'red_dog' && (
          <RedDogGame
            balance={user.balance}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}
        {(ULTRA_GAME_ID_LIST as string[]).includes(view) && (
          <UltraGameRouter
            gameId={view as UltraGameId}
            onBalanceChange={(b) => setUser((prev) => (prev ? { ...prev, balance: b } : prev))}
            onBack={openHomeLobby}
          />
        )}

        {view === 'game_control' && user.role === 'admin' && (
          <GameControlDashboard
            flight={flight}
            extraCrashSnapshots={extraCrash}
            onSettingsChanged={loadPublicSettings}
            onOpenLobbyManager={() => {
              setAdminInitialTab('games');
              setView('admin');
            }}
            onBackHome={openHomeLobby}
          />
        )}

        {view === 'flight' && (
          <div className="max-w-[1140px] mx-auto px-3 sm:px-4 py-2.5 grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-3 items-start">
            {/* Arena + Dual Bet Cards */}
            <div className="flex flex-col gap-2.5 min-w-0">
              {/* Recent Multipliers Strip + Back to Home + In-Game Sound Toggle */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openHomeLobby}
                  aria-label="Back to Home"
                  className="h-7 pl-1.5 pr-2.5 rounded-full bg-[#1D1C24] border border-white/10 hover:border-[#F5B942]/50 text-neutral-200 hover:text-[#F5B942] inline-flex items-center gap-0.5 text-[11px] font-semibold cursor-pointer shrink-0 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Home</span>
                </button>
                <div className="flex-1 flex items-center gap-1.5 overflow-x-auto pb-0.5 min-w-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {flight.recentMultipliers.slice(0, 18).map((r, idx) => (
                    <span
                      key={`${r.id}-${r.roundNumber}-${idx}`}
                      className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0 border bg-[#16151D] ${
                        r.crashPoint >= 10
                          ? 'text-fuchsia-300 border-fuchsia-500/35 shadow-[0_0_8px_rgba(217,70,239,0.2)]'
                          : r.crashPoint >= 2
                          ? 'text-violet-300 border-violet-500/30'
                          : 'text-sky-300 border-sky-500/25'
                      }`}
                    >
                      {r.crashPoint.toFixed(2)}x
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={soundOn ? 'Mute Aviator sound' : 'Enable Aviator sound'}
                  title={soundOn ? 'Mute sound' : 'Enable sound'}
                  className={`h-7 px-2 rounded-full border inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer shrink-0 transition-colors ${
                    soundOn
                      ? 'bg-[#1D1C24] border-[#F5B942]/40 text-[#F5B942] hover:bg-[#2A2934]'
                      : 'bg-[#16151D] border-white/10 text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{soundOn ? 'Sound' : 'Muted'}</span>
                </button>
              </div>

              {/* Classic Sunburst Flight Arena */}
              <FlightCanvas
                flight={flight}
                waitingSeconds={settings.waitingSeconds}
                lastCashoutBanner={cashoutBanner}
                isAdmin={user.role === 'admin'}
              />

              {/* Admin Inline Quick Control Dock */}
              {user.role === 'admin' && (
                <div className="rounded-xl bg-[#18191C] border border-amber-500/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                    <Shield className="w-4 h-4" />
                    <span>Admin Control</span>
                    {quickMsg && (
                      <>
                        <span aria-hidden="true" className="text-neutral-600">·</span>
                        <span className="text-[#4ADE80] font-normal">{quickMsg}</span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="number"
                      step="0.1"
                      min="1.01"
                      max="1000"
                      value={quickTarget}
                      onChange={(e) => setQuickTarget(e.target.value)}
                      className="w-16 h-8 px-2 rounded-lg bg-[#0E0E10] border border-[#2A2C30] font-mono text-xs font-bold text-white tabular-nums focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => handleQuickTarget(Number(quickTarget))}
                      className="h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Set Target
                    </button>
                    {[2, 5, 10, 50].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => handleQuickTarget(v)}
                        className="h-8 px-2 rounded-lg bg-[#26272B] hover:bg-[#32343A] text-xs font-mono text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {v}x
                      </button>
                    ))}
                    {flight.phase !== 'FLYING' ? (
                      <button
                        type="button"
                        onClick={handleQuickStart}
                        className="h-8 px-3 rounded-lg bg-[#28B800] hover:bg-[#24A600] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Fly
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleQuickStop}
                        className="h-8 px-3.5 rounded-lg bg-[#E5092F] hover:bg-[#C8082A] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <OctagonX className="w-3.5 h-3.5" />
                        Stop Now
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Stacked Dual Bet Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <BetPanel
                  slot={1}
                  phase={flight.phase}
                  multiplier={flight.multiplier}
                  balance={user.balance}
                  maxLimit={settings.maxLimit}
                  activeBet={slot1Bet}
                  onPlaceBet={handlePlaceBet}
                  onCancelBet={handleCancelBet}
                  onCashout={handleCashout}
                />
                <BetPanel
                  slot={2}
                  phase={flight.phase}
                  multiplier={flight.multiplier}
                  balance={user.balance}
                  maxLimit={settings.maxLimit}
                  activeBet={slot2Bet}
                  onPlaceBet={handlePlaceBet}
                  onCancelBet={handleCancelBet}
                  onCashout={handleCashout}
                />
              </div>
            </div>

            {/* Right / Bottom Bets Table */}
            <aside className="rounded-2xl gaming-panel p-2.5 flex flex-col max-h-[540px]">
              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-full bg-[#111214] border border-[#2A2C30] mb-2">
                {(
                  [
                    { id: 'all', label: 'All Bets' },
                    { id: 'my', label: 'My Bets' },
                    { id: 'top', label: 'Top' },
                  ] as { id: BetsTab; label: string }[]
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setBetsTab(t.id)}
                    className={`py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      betsTab === t.id
                        ? 'bg-[#2C2D30] text-white'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-[11px] text-neutral-400 px-1 pb-1.5 border-b border-[#2A2C30] font-mono tabular-nums">
                <span>ALL BETS: {flight.activeBets.length}</span>
                <span>{flight.onlinePlayers} online</span>
              </div>

              <div className="grid grid-cols-[1.2fr_0.8fr_0.6fr_0.9fr] gap-2 px-2 py-1.5 text-[10px] text-neutral-500">
                <span>User</span>
                <span className="text-right">Bet PKR</span>
                <span className="text-center">X</span>
                <span className="text-right">Cash out</span>
              </div>

              {visibleBets.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-500">
                  No bets in this round yet.
                </div>
              ) : (
                <div className="space-y-1 overflow-y-auto pr-0.5">
                  {visibleBets.map((bet) => (
                    <div
                      key={bet.id}
                      className={`grid grid-cols-[1.2fr_0.8fr_0.6fr_0.9fr] gap-2 items-center px-2 py-1.5 rounded-lg text-[11px] ${
                        bet.status === 'cashed_out'
                          ? 'bg-[#123516] border border-[#28B800]/40 text-white'
                          : bet.status === 'lost'
                          ? 'bg-[#261418] text-neutral-400'
                          : 'bg-[#111214] text-neutral-200'
                      }`}
                    >
                      <span className="truncate font-medium">{bet.userName}</span>
                      <span className="text-right font-mono tabular-nums">
                        {bet.amount.toFixed(0)}
                      </span>
                      <span className="text-center font-mono tabular-nums">
                        {bet.status === 'cashed_out' ? (
                          <span className="text-[#4ADE80] font-bold">
                            {bet.cashoutMultiplier?.toFixed(2)}x
                          </span>
                        ) : bet.status === 'lost' ? (
                          <span className="text-rose-400">—</span>
                        ) : (
                          <span className="text-neutral-500">…</span>
                        )}
                      </span>
                      <span className="text-right font-mono tabular-nums font-semibold">
                        {bet.status === 'cashed_out' ? (
                          <span className="text-[#4ADE80]">
                            {(bet.winAmount || 0).toFixed(0)}
                          </span>
                        ) : (
                          <span className="text-neutral-600">—</span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-auto pt-3 border-t border-[#2A2C30] text-[11px] text-neutral-500 flex items-center justify-between">
                <span>JazzCash · EasyPaisa</span>
                <span className="font-mono">
                  {settings.minLimit}–{settings.maxLimit.toLocaleString('en-PK')} PKR
                </span>
              </div>
            </aside>
          </div>
        )}

        {view === 'wallet' && (
          <WalletView
            key={walletInitialMode}
            user={user}
            settings={settings}
            initialMode={walletInitialMode}
            incomingTx={incomingTx}
            onBalanceUpdate={(newBalance, updatedUser) =>
              setUser((prev) =>
                updatedUser ? updatedUser : prev ? { ...prev, balance: newBalance } : prev
              )
            }
            onBackToGame={openHomeLobby}
            onOpenSupport={() => {
              setProfileInitialSection('help');
              setView('profile');
            }}
            onOpenInvite={() => {
              setProfileInitialSection('invite');
              setView('profile');
            }}
          />
        )}

        {view === 'profile' && (
          <ProfileView
            key={profileInitialSection}
            user={user}
            minLimit={settings.minLimit}
            maxLimit={settings.maxLimit}
            initialSection={profileInitialSection}
            incomingSupportMsg={incomingSupportMsg}
            onUserUpdated={(updated) => setUser(updated)}
            onOpenWallet={(mode) => {
              setWalletInitialMode(mode);
              setView('wallet');
            }}
            onBackToGame={openHomeLobby}
            onLogout={handleLogout}
          />
        )}

        {view === 'admin' && user.role === 'admin' && (
          <AdminPanel
            key={adminInitialTab}
            flight={flight}
            initialSubTab={adminInitialTab}
            onSettingsChanged={loadPublicSettings}
            incomingSupportMsg={incomingSupportMsg}
            incomingTx={incomingTx}
          />
        )}
      </main>

      {/* Floating Quick Home Button on Wallet / Admin / Game Control */}
      {view !== 'home' &&
        view !== 'flight' &&
        view !== 'aviator_x' &&
        view !== 'rocket' &&
        view !== 'garuda' &&
        view !== 'money_coming' &&
        view !== 'super_ace' &&
        view !== 'roulette' &&
        view !== 'up_down' &&
        view !== 'chicken_road' &&
        view !== 'fortune_gems' &&
        view !== 'live_sports' &&
        view !== 'mines' &&
        view !== 'plinko' &&
        view !== 'tower' &&
        view !== 'dragon_tiger' &&
        view !== 'andar_bahar' &&
        view !== 'hilo' &&
        view !== 'limbo' &&
        view !== 'dice' &&
        view !== 'coin_flip' &&
        view !== 'lucky_wheel' &&
        view !== 'olympus_slots' &&
        view !== 'baccarat' &&
        view !== 'blackjack' &&
        view !== 'sic_bo' &&
        view !== 'teen_patti' &&
        view !== 'goal_strike' &&
        view !== 'color_prediction' &&
        view !== 'balloon_pop' &&
        view !== 'fortune_54' &&
        view !== 'keno' &&
        view !== 'royal_poker' &&
        view !== 'scratch_card' &&
        view !== 'vault_heist' &&
        view !== 'red_dog' &&
        !(ULTRA_GAME_ID_LIST as string[]).includes(view) &&
        view !== 'profile' && (
          <button
            type="button"
            onClick={openHomeLobby}
            aria-label="Back to Home Lobby"
            className="fixed bottom-4 right-4 z-30 h-11 px-4 rounded-full bg-gradient-to-r from-[#F5B942] to-[#E29B1A] hover:brightness-110 border border-white/25 text-[#111214] font-display font-bold text-xs sm:text-sm inline-flex items-center gap-2 shadow-[0_6px_24px_rgba(0,0,0,0.5)] cursor-pointer transition-transform hover:scale-105 active:scale-95"
          >
            <Home className="w-4 h-4" />
            <span>Home</span>
          </button>
        )}

      {(view === 'home' ||
        view === 'flight' ||
        view === 'aviator_x' ||
        view === 'rocket') && (
        <nav className="fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#18181B]/95 backdrop-blur-md border-t border-[#2A2A32] grid grid-cols-5 items-center">
          <button
            type="button"
            onClick={openHomeLobby}
            className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              view === 'home' ? 'text-[#F5B942]' : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className={`text-[10px] ${view === 'home' ? 'font-bold' : 'font-medium'}`}>Home</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setWalletInitialMode('deposit');
              setView('wallet');
            }}
            className="h-full flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-[#F5B942] cursor-pointer"
          >
            <ArrowDownLeft className="w-5 h-5" />
            <span className="text-[10px] font-medium">Deposit</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setProfileInitialSection('invite');
              setView('profile');
            }}
            className="h-full flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-[#F5B942] cursor-pointer"
          >
            <Users className="w-5 h-5" />
            <span className="text-[10px] font-medium">Invite</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setProfileInitialSection('help');
              setView('profile');
            }}
            className="h-full flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-[#F5B942] cursor-pointer"
          >
            <Headphones className="w-5 h-5" />
            <span className="text-[10px] font-medium">Support</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setProfileInitialSection('menu');
              setView('profile');
            }}
            className="h-full flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-white cursor-pointer"
          >
            <User className="w-5 h-5" />
            <span className="text-[10px] font-medium">Profile</span>
          </button>
        </nav>
      )}

      <OfflineIndicator />
    </div>
  );
}
