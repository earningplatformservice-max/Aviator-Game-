import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flame,
  Gamepad2,
  Mail,
  Play,
  Plus,
  RefreshCw,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import aviatorHeroImg from '../assets/images/aviator_hero_night_sky_1797803439890.jpg';
import aviatorArenaImg from '../assets/images/aviator_arena_bg_1797803438498.jpg';
import aviatorXCoverImg from '../assets/images/game_cover_aviator_x_1797911432361.jpg';
import rocketCoverImg from '../assets/images/game_cover_rocket_1797911431738.jpg';
import garudaCoverImg from '../assets/images/garuda_cover_card_1797969404761.jpg';
import moneyComingCoverImg from '../assets/images/money_coming_cover_1797990414239.jpg';
import superAceCoverImg from '../assets/images/super_ace_cover_1797990959995.jpg';
import rouletteCoverImg from '../assets/images/roulette_cover_1797992558865.jpg';
import upDownCoverImg from '../assets/images/updown_cover_1797992556643.jpg';
import chickenRoadCoverImg from '../assets/images/chicken_road_cover_1797993596336.jpg';
import fortuneGemsCoverImg from '../assets/images/fortune_gems_cover_1797993596555.jpg';
import liveSportsCoverImg from '../assets/images/live_sports_cover_1797993786769.jpg';
import { ARCADE_IMAGE_COVERS, ArcadeVectorCover } from './arcade/ArcadeCovers';
import {
  TRENDING_GAME_ID_LIST,
  TRENDING_IMAGE_COVERS,
  TRENDING_SUBTITLES,
  TrendingVectorCover,
} from './trending/TrendingCovers';
import {
  ULTRA_IMAGE_COVERS,
  UltraPosterCover,
} from './ultra/UltraCovers';
import {
  ULTRA_GAME_ID_LIST,
  ULTRA_SUBTITLES,
} from './ultra/ultraCatalog';
import {
  ArcadeGameId,
  CrashGameId,
  LiveFlightSnapshot,
  LobbyGame,
  PublicSettings,
  PublicUser,
  TrendingGameId,
  UltraGameId,
} from '../types';

const ARCADE_GAME_ID_LIST: ArcadeGameId[] = [
  'mines',
  'plinko',
  'dragon_tiger',
  'andar_bahar',
  'tower',
  'lucky_wheel',
  'hilo',
  'limbo',
  'dice',
  'coin_flip',
];

const ARCADE_SUBTITLES: Record<ArcadeGameId, string> = {
  mines: 'GEMS · UP TO 200×',
  plinko: 'DROP · UP TO 130×',
  dragon_tiger: 'CARDS · TIE 50×',
  andar_bahar: 'CLASSIC · 2.0×',
  tower: 'CLIMB · 8 FLOORS',
  lucky_wheel: 'SPIN · UP TO 25×',
  hilo: 'STREAK · HI / LO',
  limbo: 'TARGET · 500×',
  dice: 'SLIDER · 99× MAX',
  coin_flip: 'FLIP · 1.94× RUN',
};

const DEFAULT_COVERS: Record<string, string> = {
  aviator: aviatorHeroImg,
  aviator_x: aviatorXCoverImg,
  rocket: rocketCoverImg,
  garuda: garudaCoverImg,
  money_coming: moneyComingCoverImg,
  super_ace: superAceCoverImg,
  roulette: rouletteCoverImg,
  up_down: upDownCoverImg,
  chicken_road: chickenRoadCoverImg,
  fortune_gems: fortuneGemsCoverImg,
  live_sports: liveSportsCoverImg,
  ...(ARCADE_IMAGE_COVERS as Record<string, string>),
  ...(TRENDING_IMAGE_COVERS as Record<string, string>),
  ...(ULTRA_IMAGE_COVERS as Record<string, string>),
};

interface HomeLobbyProps {
  user: PublicUser;
  settings: PublicSettings;
  flight: LiveFlightSnapshot;
  extraCrashSnapshots?: Record<CrashGameId, LiveFlightSnapshot>;
  games: LobbyGame[];
  loadingGames: boolean;
  refreshingBalance: boolean;
  onRefreshBalance: () => void;
  onPlayAviator: () => void;
  onLaunchGame?: (
    gameType:
      | 'aviator'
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
  ) => void;
  onOpenDeposit: () => void;
  onOpenInvite: () => void;
  onOpenSupport: () => void;
  onOpenAdminGames?: () => void;
}

export function HomeLobby({
  user,
  settings,
  flight,
  extraCrashSnapshots,
  games,
  loadingGames,
  refreshingBalance,
  onRefreshBalance,
  onPlayAviator,
  onLaunchGame,
  onOpenDeposit,
  onOpenInvite,
  onOpenSupport,
  onOpenAdminGames,
}: HomeLobbyProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<'Hot' | 'All'>('All');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('aeropulse_fav_games');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [toast, setToast] = useState('');
  const [externalGameModal, setExternalGameModal] = useState<LobbyGame | null>(null);

  // Auto-advance hero banner carousel
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % 3);
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  const flashToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2800);
  };

  const toggleFavorite = (e: React.MouseEvent, gameId: string) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const next = prev.includes(gameId)
        ? prev.filter((id) => id !== gameId)
        : [...prev, gameId];
      try {
        localStorage.setItem('aeropulse_fav_games', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const filteredGames = useMemo(() => {
    if (selectedCategory === 'All') return games;
    return games.filter((g) => g.isHot || g.category === 'Hot');
  }, [games, selectedCategory]);

  const handleCycleCategory = () => {
    setSelectedCategory((cur) => (cur === 'All' ? 'Hot' : 'All'));
  };

  const handleGameClick = (game: LobbyGame) => {
    if (game.launchType === 'aviator') {
      if (onLaunchGame) onLaunchGame('aviator');
      else onPlayAviator();
      return;
    }
    if (
      game.launchType === 'aviator_x' ||
      game.launchType === 'rocket' ||
      game.launchType === 'garuda' ||
      game.launchType === 'money_coming' ||
      game.launchType === 'super_ace' ||
      game.launchType === 'roulette' ||
      game.launchType === 'up_down' ||
      game.launchType === 'chicken_road' ||
      game.launchType === 'fortune_gems' ||
      game.launchType === 'live_sports' ||
      (ARCADE_GAME_ID_LIST as string[]).includes(game.launchType) ||
      (TRENDING_GAME_ID_LIST as string[]).includes(game.launchType) ||
      (ULTRA_GAME_ID_LIST as string[]).includes(game.launchType)
    ) {
      if (onLaunchGame) {
        onLaunchGame(game.launchType as Parameters<NonNullable<HomeLobbyProps['onLaunchGame']>>[0]);
        return;
      }
    }
    if (game.launchType === 'url' && game.launchUrl) {
      setExternalGameModal(game);
      return;
    }
    flashToast(`${game.title} is coming soon.`);
  };

  const liveBadgeText =
    flight.phase === 'FLYING'
      ? `LIVE ${flight.multiplier.toFixed(2)}×`
      : flight.phase === 'CRASHED'
      ? `CRASHED ${(flight.crashPoint ?? flight.multiplier).toFixed(2)}×`
      : `NEXT ROUND ${(flight.countdownMs / 1000).toFixed(0)}s`;

  const bannerSlides = [
    {
      id: 'aviator',
      image: aviatorHeroImg,
      eyebrow: liveBadgeText,
      title: 'Aviator',
      subtitle: 'Live crash flight · Instant PKR cashout',
      cta: 'Play Now',
      gradient: 'from-[#47040E]/95 via-[#7A0A1B]/70 to-black/30',
      action: onPlayAviator,
    },
    {
      id: 'wallet',
      image: aviatorArenaImg,
      eyebrow: 'JazzCash · Easypaisa · Bank',
      title: 'Fast PKR Wallet',
      subtitle: `Deposit Rs ${settings.minLimit.toLocaleString('en-PK')}–${settings.maxLimit.toLocaleString('en-PK')} with live QR & proof`,
      cta: 'Deposit Now',
      gradient: 'from-[#2A1D06]/95 via-[#4E350B]/70 to-black/30',
      action: onOpenDeposit,
    },
    {
      id: 'invite',
      image: aviatorHeroImg,
      eyebrow: `Invite Code · ${user.inviteCode}`,
      title: 'Invite Friends',
      subtitle: 'Share your personal link directly on WhatsApp',
      cta: 'Share Code',
      gradient: 'from-[#18181E]/95 via-[#2E220E]/75 to-black/35',
      action: onOpenInvite,
    },
  ];

  const activeSlide = bannerSlides[slideIdx];

  return (
    <div className="min-h-[calc(100vh-3rem)] bg-[#121214] text-white pb-20">
      <div className="max-w-5xl mx-auto px-3 sm:px-5 pt-3 space-y-3.5">
        {/* Live Round & Balance Action Strip (faithful to dark/gold home header bar) */}
        <div className="rounded-xl bg-[#1A1A1E] border border-[#2B2B32] px-3 py-2 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onPlayAviator}
            className="min-w-0 flex items-center gap-2 text-left cursor-pointer"
          >
            <span className="font-mono text-xs font-bold text-[#F5B942] tabular-nums shrink-0">
              {liveBadgeText}
            </span>
            <span className="text-[11px] text-neutral-400 truncate hidden sm:inline">
              · {flight.onlinePlayers} online · Round #{flight.roundNumber}
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefreshBalance}
              aria-label="Refresh balance"
              className="w-8 h-8 rounded-lg bg-[#26262D] hover:bg-[#32323B] flex items-center justify-center text-neutral-200 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingBalance ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onPlayAviator}
              className="h-8 px-3 rounded-lg bg-[#E5092F] hover:bg-[#C8082A] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-3 h-3 fill-current" />
              Play
            </button>
          </div>
        </div>

        {/* Hero Aviator Banner Carousel */}
        <div className="relative rounded-2xl overflow-hidden border border-[#2E2E35] bg-[#1A1A1E] aspect-[16/7.4] sm:aspect-[16/6.2] lg:aspect-[16/5.2]">
          <img
            src={activeSlide.image}
            alt={activeSlide.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-opacity duration-300"
          />
          <div className={`absolute inset-0 bg-gradient-to-r ${activeSlide.gradient}`} />

          <div className="absolute inset-0 p-4 sm:p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#F5B942] bg-black/50 backdrop-blur-sm px-2.5 py-1 rounded-md border border-[#F5B942]/35">
                {activeSlide.eyebrow}
              </span>
              {activeSlide.id === 'aviator' && (
                <span className="font-mono text-2xl sm:text-4xl font-black text-white drop-shadow-[0_2px_10px_rgba(229,9,47,0.7)] tabular-nums">
                  {flight.phase === 'FLYING'
                    ? `${flight.multiplier.toFixed(2)}×`
                    : flight.phase === 'CRASHED'
                    ? `${(flight.crashPoint ?? flight.multiplier).toFixed(2)}×`
                    : '1.00×'}
                </span>
              )}
            </div>

            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-display italic text-2xl sm:text-4xl font-black text-white tracking-tight drop-shadow leading-none">
                  {activeSlide.title}
                </h1>
                <p className="text-xs sm:text-sm text-neutral-100/90 mt-1 max-w-md truncate">
                  {activeSlide.subtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={activeSlide.action}
                className="h-9 sm:h-10 px-4 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] hover:brightness-110 text-[#111214] font-display font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
              >
                {activeSlide.cta}
              </button>
            </div>
          </div>

          {/* Slide Dots */}
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
            {bannerSlides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Show slide ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === slideIdx ? 'w-5 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Announcement Bar + Support Shortcut */}
        <div className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg bg-[#18181C] border border-[#26262C]">
          <div className="flex items-center gap-2 min-w-0 text-xs text-neutral-300">
            <Volume2 className="w-4 h-4 text-[#F5B942] shrink-0" />
            <span className="truncate">
              AeroPulse Official · JazzCash, Easypaisa &amp; Bank · Limits Rs{' '}
              {settings.minLimit.toLocaleString('en-PK')}–{settings.maxLimit.toLocaleString('en-PK')}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenSupport}
            aria-label="Live Support"
            title="Live Support Chat"
            className="w-8 h-8 rounded-lg bg-[#26262D] hover:bg-[#32323B] flex items-center justify-center text-[#F5B942] shrink-0 cursor-pointer"
          >
            <Mail className="w-4 h-4" />
          </button>
        </div>

        {/* Section Header: Active Category + Arrow Controls + All */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-2 min-w-0">
            {selectedCategory === 'Hot' ? (
              <Flame className="w-5 h-5 text-[#FF5C28] shrink-0" />
            ) : (
              <Gamepad2 className="w-5 h-5 text-[#F5B942] shrink-0" />
            )}
            <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
              {selectedCategory === 'All' ? 'All Games' : selectedCategory}
            </h2>
            <span className="text-xs font-mono text-neutral-400 tabular-nums">
              {filteredGames.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {user.role === 'admin' && onOpenAdminGames && (
              <button
                type="button"
                onClick={onOpenAdminGames}
                className="h-8 px-2.5 rounded-lg bg-[#F5B942]/15 border border-[#F5B942]/45 hover:bg-[#F5B942]/25 text-[#F5B942] text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Game
              </button>
            )}

            <div className="inline-flex items-center rounded-lg bg-[#1A1A1E] border border-[#2C2C32] overflow-hidden">
              <button
                type="button"
                onClick={handleCycleCategory}
                aria-label="Toggle filter"
                className="w-8 h-8 hover:bg-white/5 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className={`h-8 px-2.5 text-xs font-bold border-x border-[#2C2C32] cursor-pointer whitespace-nowrap ${
                  selectedCategory === 'All'
                    ? 'text-[#F5B942] bg-white/5'
                    : 'text-neutral-200 hover:bg-white/5'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={handleCycleCategory}
                aria-label="Toggle filter"
                className="w-8 h-8 hover:bg-white/5 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Toast Feedback */}
        {toast && (
          <div className="px-3.5 py-2.5 rounded-lg bg-[#241E11] border border-[#6E5622] text-xs text-[#F5B942]">
            {toast}
          </div>
        )}

        {/* 3-Column Mobile / 4-to-5 Column Desktop Game Cards Grid */}
        {loadingGames ? (
          <div className="py-12 text-center text-xs text-neutral-400">
            Loading games...
          </div>
        ) : filteredGames.length === 0 ? (
          <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-8 text-center space-y-3">
            <Gamepad2 className="w-8 h-8 text-neutral-500 mx-auto" />
            <div className="text-sm font-semibold text-white">
              No games in {selectedCategory} yet
            </div>
            <p className="text-xs text-neutral-400">
              {user.role === 'admin'
                ? 'Tap Add Game to publish a new game card here for all players.'
                : 'Check back soon or tap Hot to play Live Aviator.'}
            </p>
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('Hot')}
                className="h-9 px-4 rounded-lg bg-[#282830] hover:bg-[#34343E] text-xs font-bold text-white cursor-pointer"
              >
                Show Hot Games
              </button>
              {user.role === 'admin' && onOpenAdminGames && (
                <button
                  type="button"
                  onClick={onOpenAdminGames}
                  className="h-9 px-4 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] text-[#111214] text-xs font-bold cursor-pointer"
                >
                  Add Game
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 sm:gap-3.5">
            {filteredGames.map((game) => {
              const isFav = favorites.includes(game.id);
              const accent = game.accentColor || '#E5092F';
              const coverSrc =
                game.coverUrl || DEFAULT_COVERS[game.launchType] || '';

              return (
                <div
                  key={game.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleGameClick(game)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleGameClick(game);
                    }
                  }}
                  className="group relative aspect-[3/4] rounded-xl overflow-hidden bg-[#1A1A1E] border border-[#2C2C32] hover:border-[#F5B942] transition-all cursor-pointer select-none"
                >
                  {coverSrc ? (
                    <img
                      src={coverSrc}
                      alt={game.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : game.launchType === 'hilo' ||
                    game.launchType === 'limbo' ||
                    game.launchType === 'dice' ||
                    game.launchType === 'coin_flip' ? (
                    <ArcadeVectorCover gameId={game.launchType} />
                  ) : game.launchType === 'color_prediction' ||
                    game.launchType === 'balloon_pop' ||
                    game.launchType === 'fortune_54' ||
                    game.launchType === 'keno' ||
                    game.launchType === 'royal_poker' ||
                    game.launchType === 'scratch_card' ||
                    game.launchType === 'vault_heist' ||
                    game.launchType === 'red_dog' ? (
                    <TrendingVectorCover gameId={game.launchType} />
                  ) : (ULTRA_GAME_ID_LIST as string[]).includes(game.launchType) ? (
                    <UltraPosterCover gameId={game.launchType as UltraGameId} />
                  ) : (
                    <div
                      className="w-full h-full flex flex-col items-center justify-center p-3 text-center"
                      style={{
                        background: `radial-gradient(circle at 50% 25%, ${accent}66, #141418 75%)`,
                      }}
                    >
                      <Gamepad2 className="w-8 h-8 text-white/90 mb-2" />
                      <span className="font-display italic font-black text-xs text-white/80 line-clamp-2">
                        {game.title}
                      </span>
                    </div>
                  )}

                  {/* Scrim for crisp legibility */}
                  <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/85" />

                  {/* Top Row: HOT + Provider + Favorite Star */}
                  <div className="absolute top-1.5 left-1.5 right-1.5 flex items-start justify-between gap-1">
                    {game.isHot ? (
                      <span className="px-1.5 py-0.5 rounded bg-[#E5092F] text-white text-[9px] font-black tracking-wide leading-none">
                        HOT
                      </span>
                    ) : (
                      <span className="text-[9px] font-mono text-white/75 truncate">
                        {game.provider}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => toggleFavorite(e, game.id)}
                      aria-label={isFav ? 'Remove favorite' : 'Favorite game'}
                      className="w-6 h-6 rounded-full bg-black/55 hover:bg-black/80 flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          isFav ? 'fill-[#F5B942] text-[#F5B942]' : 'text-white/80'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Bottom Game Title + Action Hint */}
                  <div className="absolute bottom-2 left-2 right-2 text-center">
                    <div className="font-display text-xs sm:text-sm font-bold text-white truncate drop-shadow">
                      {game.title}
                    </div>
                    <div
                      className={`text-[10px] font-mono mt-0.5 truncate ${
                        game.launchType === 'aviator' ||
                        game.launchType === 'aviator_x' ||
                        game.launchType === 'rocket' ||
                        game.launchType === 'garuda' ||
                        game.launchType === 'money_coming' ||
                        game.launchType === 'super_ace' ||
                        game.launchType === 'roulette' ||
                        game.launchType === 'up_down' ||
                        game.launchType === 'chicken_road' ||
                        game.launchType === 'fortune_gems' ||
                        game.launchType === 'live_sports'
                          ? game.launchType === 'rocket'
                            ? 'text-sky-300 font-bold'
                            : game.launchType === 'money_coming' || game.launchType === 'roulette'
                            ? 'text-[#4ADE80] font-bold'
                            : game.launchType === 'up_down' || game.launchType === 'live_sports'
                            ? 'text-rose-300 font-bold'
                            : 'text-[#F5B942] font-bold'
                          : game.launchType === 'url'
                          ? 'text-[#4ADE80]'
                          : 'text-neutral-300'
                      }`}
                    >
                      {game.launchType === 'aviator'
                        ? flight.phase === 'FLYING'
                          ? `LIVE ${flight.multiplier.toFixed(2)}×`
                          : 'PLAY LIVE'
                        : game.launchType === 'aviator_x'
                        ? extraCrashSnapshots?.aviator_x.phase === 'FLYING'
                          ? `LIVE ${extraCrashSnapshots.aviator_x.multiplier.toFixed(2)}×`
                          : 'PLAY LIVE'
                        : game.launchType === 'rocket'
                        ? extraCrashSnapshots?.rocket.phase === 'FLYING'
                          ? `LIVE ${extraCrashSnapshots.rocket.multiplier.toFixed(2)}×`
                          : 'LAUNCH LIVE'
                        : game.launchType === 'garuda'
                        ? 'SPIN · 0.05–15K'
                        : game.launchType === 'money_coming'
                        ? 'SPIN · 5–10K'
                        : game.launchType === 'super_ace'
                        ? '1024 WAYS · FREE'
                        : game.launchType === 'roulette'
                        ? 'WHEEL · 35:1'
                        : game.launchType === 'up_down'
                        ? 'DICE · 1:26 MAX'
                        : game.launchType === 'chicken_road'
                        ? 'CROSS · UP TO 760×'
                        : game.launchType === 'fortune_gems'
                        ? 'GEMS · 15× EX'
                        : game.launchType === 'live_sports'
                        ? 'LIVE STREAM BET'
                        : (ARCADE_GAME_ID_LIST as string[]).includes(game.launchType)
                        ? ARCADE_SUBTITLES[game.launchType as ArcadeGameId]
                        : (TRENDING_GAME_ID_LIST as string[]).includes(game.launchType)
                        ? TRENDING_SUBTITLES[game.launchType as TrendingGameId]
                        : (ULTRA_GAME_ID_LIST as string[]).includes(game.launchType)
                        ? ULTRA_SUBTITLES[game.launchType as UltraGameId]
                        : game.launchType === 'url'
                        ? game.provider
                        : 'SOON'}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Admin Quick Add Tile right inside the grid */}
            {user.role === 'admin' && onOpenAdminGames && (
              <button
                type="button"
                onClick={onOpenAdminGames}
                className="aspect-[3/4] rounded-xl border border-dashed border-[#F5B942]/50 hover:border-[#F5B942] bg-[#1A1A1E]/70 flex flex-col items-center justify-center gap-2 p-2 text-center cursor-pointer transition-colors"
              >
                <span className="w-9 h-9 rounded-full bg-[#F5B942]/15 text-[#F5B942] flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-bold text-[#F5B942]">
                  Add Game
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Safe External Game Launch Modal (no blocked window.open popups) */}
      {externalGameModal && externalGameModal.launchUrl && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#1A1A1E] border border-[#2E2E35] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">
                {externalGameModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setExternalGameModal(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              This game ({externalGameModal.provider}) opens in a new browser tab.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setExternalGameModal(null)}
                className="h-10 rounded-lg bg-[#282830] text-xs font-semibold text-white cursor-pointer"
              >
                Cancel
              </button>
              <a
                href={externalGameModal.launchUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setExternalGameModal(null)}
                className="h-10 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] text-[#111214] text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <span>Open Game</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
