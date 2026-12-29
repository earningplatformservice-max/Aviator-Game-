import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  ARCADE_BUILTIN_IDS,
  ARCADE_GAME_IDS,
  ARCADE_LOBBY_GAMES,
  createDefaultArcadeControls,
  createDefaultArcadeStats,
  registerArcadeRoutes,
} from './server-arcade.ts';
import type {
  ArcadeControlConfig,
  ArcadeGameId,
  ArcadeHistoryEntry,
  ArcadeStats,
} from './server-arcade.ts';
import {
  TRENDING_BUILTIN_IDS,
  TRENDING_GAME_IDS,
  TRENDING_LOBBY_GAMES,
  createDefaultTrendingControls,
  createDefaultTrendingStats,
  registerTrendingRoutes,
} from './server-trending.ts';
import type {
  TrendingControlConfig,
  TrendingGameId,
  TrendingHistoryEntry,
  TrendingStats,
} from './server-trending.ts';
import {
  ULTRA_BUILTIN_IDS,
  ULTRA_GAME_IDS,
  ULTRA_LOBBY_GAMES,
  createDefaultUltraControls,
  createDefaultUltraStats,
  registerUltraRoutes,
} from './server-ultra.ts';
import type {
  UltraControlConfig,
  UltraGameId,
  UltraHistoryEntry,
  UltraStats,
} from './server-ultra.ts';

dotenv.config();

type AuthProvider = 'google' | 'email' | 'phone' | 'facebook';
type UserRole = 'user' | 'admin';
type TransactionType = 'deposit' | 'withdraw';
type TransactionStatus = 'pending' | 'approved' | 'rejected';
type FlightPhase = 'WAITING' | 'FLYING' | 'CRASHED';
type FlightControlMode = 'auto' | 'manual' | 'free';
type ControlSource = 'auto' | 'manual_target' | 'force_stop' | 'free_stop';

interface StoredUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  passwordHash?: string;
  passwordSalt?: string;
  provider: AuthProvider;
  role: UserRole;
  balance: number;
  totalDeposited?: number;
  hasDeposited?: boolean;
  avatarId?: 'fox' | 'tiger' | 'eagle' | 'robot';
  inviteCode?: string;
  firstDepositBonusClaimed?: boolean;
  firstDepositBonusAmount?: number;
  referredBy?: string; // Inviter userId — ONLY set when registered via invite link (?ref=...)
  referralBonusPaid?: boolean; // True once inviter received bonus for this friend's first deposit
  referralBonusPaidAmount?: number;
  referralQualifiedCount?: number;
  referralBonusEarned?: number;
  paymentPinHash?: string;
  paymentPinSalt?: string;
  blocked?: boolean;
  createdAt: string;
}

type ReceivingMethod = 'JazzCash' | 'EasyPaisa' | 'SadaPay' | 'NayaPay' | 'Bank Transfer' | 'Crypto';

interface ReceivingAccount {
  id: string;
  userId: string;
  method: ReceivingMethod;
  bankName?: string;
  accountName: string;
  accountNumber: string;
  isDefault: boolean;
  createdAt: string;
}

interface SupportMessage {
  id: string;
  userId: string;
  userName: string;
  senderRole: 'user' | 'admin';
  text: string;
  createdAt: string;
}

interface StoredTransaction {
  id: string;
  userId: string;
  userName: string;
  type: TransactionType;
  amount: number;
  method: string;
  accountName: string;
  accountNumber: string;
  reference: string;
  hasProof?: boolean;
  proofFile?: string;
  status: TransactionStatus;
  bonusAmount?: number;
  bonusPercent?: number;
  createdAt: string;
  reviewedAt?: string;
}

interface ActiveBet {
  id: string;
  userId: string;
  userName: string;
  slot: 1 | 2;
  amount: number;
  autoCashout: number | null;
  status: 'active' | 'cashed_out' | 'lost';
  cashoutMultiplier?: number;
  winAmount?: number;
  placedAt: string;
}

interface RoundHistoryItem {
  id: string;
  roundNumber: number;
  crashPoint: number;
  controlSource: ControlSource;
  totalBets: number;
  totalPayouts: number;
  betCount: number;
  endedAt: string;
}

interface AppSettings {
  minLimit: number;
  maxLimit: number;
  autoApproveDeposits: boolean;
  autoApproveWithdrawals: boolean;
  flightMode: FlightControlMode;
  nextCrashTarget: number | null;
  flightSpeed: number;
  waitingSeconds: number;
  jazzCashName: string;
  jazzCashNumber: string;
  jazzCashQrUrl?: string;
  easyPaisaName: string;
  easyPaisaNumber: string;
  easyPaisaQrUrl?: string;
  sadaPayName?: string;
  sadaPayNumber?: string;
  sadaPayQrUrl?: string;
  nayaPayName?: string;
  nayaPayNumber?: string;
  nayaPayQrUrl?: string;
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankQrUrl?: string;
  cryptoNetwork?: string;
  cryptoWalletAddress?: string;
  cryptoQrUrl?: string;
  cryptoUsdRate?: number;
  siteLocked?: boolean;
  siteLockMessage?: string;
  allowRegistrations?: boolean;
}

type GameCategory = 'Hot' | 'Mini Games' | 'Slot' | 'Cards' | 'Fishing';
type GameLaunchType =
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
  | 'url'
  | 'coming_soon';
type CrashGameId = 'aviator_x' | 'rocket';
type MiniGameId =
  | 'aviator_x'
  | 'rocket'
  | 'garuda'
  | 'money_coming'
  | 'super_ace'
  | 'roulette'
  | 'up_down'
  | 'chicken_road'
  | 'fortune_gems'
  | 'live_sports';
type RouletteForcedOutcome = 'auto' | 'house_win' | 'red' | 'black' | 'green' | 'low' | 'high';
type UpDownForcedOutcome = 'auto' | 'house_win' | 'down' | 'seven' | 'up';
type ChickenRoadDifficulty = 'easy' | 'medium' | 'hard' | 'hardcore';
type ChickenRoadForcedOutcome = 'auto' | 'safe_next' | 'crash_next' | 'win_run';
type FortuneGemsSymbol = 'J' | 'Q' | 'K' | 'A' | 'emerald' | 'sapphire' | 'ruby' | 'wild';
type FortuneGemsForcedOutcome = 'auto' | 'win' | 'big_win' | 'high_mult' | 'loss';
type SportId = 'cricket' | 'basketball' | 'snooker' | 'wrestling' | 'foosball';
type SportWinnerSide = 'teamA' | 'draw' | 'teamB';
type SportForcedOutcome = 'auto' | 'teamA' | 'draw' | 'teamB';
interface RouletteHistoryEntry {
  number: number;
  color: 'red' | 'black' | 'green';
  luckyMult?: number;
  createdAt: string;
}
interface UpDownHistoryEntry {
  die1: number;
  die2: number;
  sum: number;
  zone: 'down' | 'seven' | 'up';
  createdAt: string;
}
type GarudaSymbol =
  | 'J'
  | 'Q'
  | 'K'
  | 'A'
  | 'emerald'
  | 'sapphire'
  | 'ruby'
  | 'wild'
  | 'nudge';
type GarudaForcedOutcome = 'auto' | 'win' | 'big_win' | 'nudge' | 'loss';
type MoneyComingDigit = '' | '0' | '00' | '1' | '5' | '10';
type MoneyComingSpecial = 'none' | '2x' | '5x' | '10x' | 'respin' | 'scatter';
type MoneyComingForcedOutcome = 'auto' | 'win' | 'big_win' | 'respin' | 'wheel' | 'loss';
type SuperAceSymbol =
  | 'club'
  | 'diamond'
  | 'heart'
  | 'spade'
  | 'J'
  | 'Q'
  | 'K'
  | 'A'
  | 'wild'
  | 'super_wild'
  | 'scatter';
type SuperAceForcedOutcome =
  | 'auto'
  | 'win'
  | 'big_combo'
  | 'golden_wild'
  | 'free_spins'
  | 'loss';
interface SuperAceCell {
  id: string;
  symbol: SuperAceSymbol;
  golden: boolean;
  flippedFromGold?: boolean;
}
interface SuperAceComboWin {
  symbol: Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'>;
  reelsCount: number;
  ways: number;
  amount: number;
  cells: Array<[number, number]>;
}
interface SuperAceCascadeStep {
  stepIndex: number;
  multiplier: number;
  wins: SuperAceComboWin[];
  eliminatedCells: Array<[number, number]>;
  flippedToWild: Array<[number, number]>;
  superWildSpawned: Array<[number, number]>;
  stepWin: number;
  afterGrid: SuperAceCell[][];
}
interface SuperAceFreeSession {
  remaining: number;
  bet: number;
  totalWin: number;
}

interface LobbyGame {
  id: string;
  title: string;
  provider: string;
  category: GameCategory;
  isHot: boolean;
  launchType: GameLaunchType;
  launchUrl?: string;
  coverUrl?: string;
  accentColor?: string;
  sortOrder: number;
  enabled: boolean;
  createdAt: string;
}

interface SecurityLogItem {
  id: string;
  event: string;
  detail: string;
  actor: string;
  ip?: string;
  createdAt: string;
}

interface ExtraCrashControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  flightMode: FlightControlMode;
  flightSpeed: number;
  waitingSeconds: number;
  maxMultiplier: number;
  nextCrashTarget: number | null;
}

interface GarudaControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  winChancePercent: number;
  nudgeChancePercent: number;
  maxMultiplier: number;
  forceNextOutcome: GarudaForcedOutcome;
}

interface MoneyComingControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  winChancePercent: number;
  specialChancePercent: number;
  maxMultiplier: number;
  forceNextOutcome: MoneyComingForcedOutcome;
}

interface SuperAceControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  winChancePercent: number;
  scatterChancePercent: number;
  goldenCardPercent: number;
  maxMultiplier: number;
  buyBonusEnabled: boolean;
  buyBonusPriceMultiplier: number;
  forceNextOutcome: SuperAceForcedOutcome;
}

interface RouletteControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  maxTotalBet: number;
  forceNextOutcome: RouletteForcedOutcome;
  forceNextNumber: number | null;
}

interface UpDownControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  maxTotalBet: number;
  forceNextOutcome: UpDownForcedOutcome;
  forceNextSum: number | null;
}

interface ChickenRoadControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  maxMultiplier: number;
  houseEdgePercent: number;
  forceNextOutcome: ChickenRoadForcedOutcome;
  forceCrashStep: number | null;
}

interface ChickenRoadActiveSession {
  sessionId: string;
  userId: string;
  bet: number;
  difficulty: ChickenRoadDifficulty;
  lanes: number;
  multipliers: number[];
  currentStep: number;
  crashStep: number; // secret server-side
  startedAt: string;
}

interface ChickenRoadHistoryEntry {
  difficulty: ChickenRoadDifficulty;
  bet: number;
  stepsCleared: number;
  multiplier: number;
  winAmount: number;
  crashed: boolean;
  createdAt: string;
}

interface FortuneGemsControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  winChancePercent: number;
  highMultChancePercent: number;
  maxMultiplier: number;
  forceNextOutcome: FortuneGemsForcedOutcome;
}

interface LiveSportMatchConfig {
  enabled: boolean;
  teamA: string;
  teamB: string;
  oddsA: number;
  oddsDraw: number;
  oddsB: number;
  allowDraw: boolean;
  forceWinner: SportForcedOutcome;
  videoUrl: string;
}

interface LiveSportsControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  matchDurationSec: number;
  sports: Record<SportId, LiveSportMatchConfig>;
}

interface LiveSportBet {
  id: string;
  userId: string;
  userName: string;
  sportId: SportId;
  matchNumber: number;
  pick: SportWinnerSide;
  amount: number;
  odds: number;
  potentialWin: number;
  status: 'active' | 'won' | 'lost';
  payout: number;
  placedAt: string;
}

interface LiveSportResultEntry {
  sportId: SportId;
  matchNumber: number;
  teamA: string;
  teamB: string;
  scoreA: number;
  scoreB: number;
  winner: SportWinnerSide;
  endedAt: string;
}

interface AllGamesControlConfig {
  aviator_x: ExtraCrashControlConfig;
  rocket: ExtraCrashControlConfig;
  garuda: GarudaControlConfig;
  money_coming: MoneyComingControlConfig;
  super_ace: SuperAceControlConfig;
  roulette: RouletteControlConfig;
  up_down: UpDownControlConfig;
  chicken_road: ChickenRoadControlConfig;
  fortune_gems: FortuneGemsControlConfig;
  live_sports: LiveSportsControlConfig;
}

interface MiniGameStatsItem {
  rounds: number;
  totalBets: number;
  totalPayouts: number;
}

interface MiniGameRoundLog {
  id: string;
  gameId: MiniGameId;
  gameTitle: string;
  userId: string;
  userName: string;
  betAmount: number;
  multiplier: number;
  winAmount: number;
  outcome: 'win' | 'loss';
  detail: string;
  createdAt: string;
}

interface StoreData {
  users: StoredUser[];
  sessions: Record<string, string>; // token -> userId
  transactions: StoredTransaction[];
  rounds: RoundHistoryItem[];
  settings: AppSettings;
  nextRoundNumber: number;
  balancesZeroedV1?: boolean;
  supportMessages?: SupportMessage[];
  receivingAccounts?: ReceivingAccount[];
  games?: LobbyGame[];
  deletedGameIds?: string[];
  securityLogs?: SecurityLogItem[];
  gameControls?: AllGamesControlConfig;
  miniGameStats?: Record<MiniGameId, MiniGameStatsItem>;
  miniGameRounds?: MiniGameRoundLog[];
  extraCrashHistory?: Record<CrashGameId, RoundHistoryItem[]>;
  extraCrashRoundNumbers?: Record<CrashGameId, number>;
  superAceSessions?: Record<string, SuperAceFreeSession>;
  rouletteHistory?: RouletteHistoryEntry[];
  upDownHistory?: UpDownHistoryEntry[];
  chickenRoadSessions?: Record<string, ChickenRoadActiveSession>;
  chickenRoadHistory?: ChickenRoadHistoryEntry[];
  liveSportsHistory?: Record<SportId, LiveSportResultEntry[]>;
  arcadeControls?: Record<ArcadeGameId, ArcadeControlConfig>;
  arcadeStats?: Record<ArcadeGameId, ArcadeStats>;
  arcadeHistory?: ArcadeHistoryEntry[];
  trendingControls?: Record<TrendingGameId, TrendingControlConfig>;
  trendingStats?: Record<TrendingGameId, TrendingStats>;
  trendingHistory?: TrendingHistoryEntry[];
  ultraControls?: Record<UltraGameId, UltraControlConfig>;
  ultraStats?: Record<UltraGameId, UltraStats>;
  ultraHistory?: UltraHistoryEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'aeropulse.json');
const QR_UPLOAD_DIR = path.join(DATA_DIR, 'uploads', 'qr');
const PROOF_UPLOAD_DIR = path.join(DATA_DIR, 'uploads', 'proofs');
const GAMES_UPLOAD_DIR = path.join(DATA_DIR, 'uploads', 'games');
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

function ensureUploadDirs() {
  fs.mkdirSync(QR_UPLOAD_DIR, { recursive: true });
  fs.mkdirSync(PROOF_UPLOAD_DIR, { recursive: true });
  fs.mkdirSync(GAMES_UPLOAD_DIR, { recursive: true });
}
ensureUploadDirs();

function detectImageFormat(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: '.png', mime: 'image/png' };
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }
  return null;
}

function saveValidatedImageDataUrl(
  dataUrl: string,
  targetDir: string,
  prefix: string
): { filename: string; mime: string } {
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl.trim());
  if (!match) {
    throw new Error('Only PNG, JPG, or WebP images are allowed.');
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Image size must be under 5 MB.');
  }
  const detected = detectImageFormat(buffer);
  if (!detected) {
    throw new Error('Invalid image file. Please upload a real PNG, JPG, or WebP screenshot.');
  }
  ensureUploadDirs();
  const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, '').slice(0, 16) || 'img';
  const filename = `${safePrefix}-${crypto.randomUUID()}${detected.ext}`;
  const fullPath = path.resolve(targetDir, filename);
  if (!fullPath.startsWith(path.resolve(targetDir) + path.sep)) {
    throw new Error('Invalid upload path.');
  }
  fs.writeFileSync(fullPath, buffer);
  return { filename, mime: detected.mime };
}

function safeResolveInDir(baseDir: string, filename: string): string | null {
  const baseName = path.basename(filename);
  if (!baseName || baseName !== filename || !/^[a-zA-Z0-9._-]+$/.test(baseName)) {
    return null;
  }
  const resolvedBase = path.resolve(baseDir);
  const fullPath = path.resolve(resolvedBase, baseName);
  if (!fullPath.startsWith(resolvedBase + path.sep)) return null;
  return fullPath;
}

function removeQrFileByUrl(url?: string) {
  if (!url || !url.startsWith('/api/media/qr/')) return;
  const filename = url.slice('/api/media/qr/'.length).split('?')[0];
  const fullPath = safeResolveInDir(QR_UPLOAD_DIR, filename);
  if (fullPath && fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // ignore cleanup error
    }
  }
}

function removeGameCoverByUrl(url?: string) {
  if (!url || !url.startsWith('/api/media/games/')) return;
  const filename = url.slice('/api/media/games/'.length).split('?')[0];
  const fullPath = safeResolveInDir(GAMES_UPLOAD_DIR, filename);
  if (fullPath && fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // ignore cleanup error
    }
  }
}

function createDefaultGameControls(): AllGamesControlConfig {
  return {
    aviator_x: {
      enabled: true,
      minBet: 10,
      maxBet: 25000,
      flightMode: 'auto',
      flightSpeed: 1,
      waitingSeconds: 6,
      maxMultiplier: 100,
      nextCrashTarget: null,
    },
    rocket: {
      enabled: true,
      minBet: 10,
      maxBet: 25000,
      flightMode: 'auto',
      flightSpeed: 1,
      waitingSeconds: 6,
      maxMultiplier: 100,
      nextCrashTarget: null,
    },
    garuda: {
      enabled: true,
      minBet: 0.05,
      maxBet: 15000,
      winChancePercent: 38,
      nudgeChancePercent: 18,
      maxMultiplier: 500,
      forceNextOutcome: 'auto',
    },
    money_coming: {
      enabled: true,
      minBet: 5,
      maxBet: 10000,
      winChancePercent: 40,
      specialChancePercent: 28,
      maxMultiplier: 500,
      forceNextOutcome: 'auto',
    },
    super_ace: {
      enabled: true,
      minBet: 5,
      maxBet: 15000,
      winChancePercent: 42,
      scatterChancePercent: 10,
      goldenCardPercent: 22,
      maxMultiplier: 1000,
      buyBonusEnabled: true,
      buyBonusPriceMultiplier: 50,
      forceNextOutcome: 'auto',
    },
    roulette: {
      enabled: true,
      minBet: 5,
      maxBet: 15000,
      maxTotalBet: 50000,
      forceNextOutcome: 'auto',
      forceNextNumber: null,
    },
    up_down: {
      enabled: true,
      minBet: 5,
      maxBet: 15000,
      maxTotalBet: 50000,
      forceNextOutcome: 'auto',
      forceNextSum: null,
    },
    chicken_road: {
      enabled: true,
      minBet: 5,
      maxBet: 15000,
      maxMultiplier: 1000,
      houseEdgePercent: 6,
      forceNextOutcome: 'auto',
      forceCrashStep: null,
    },
    fortune_gems: {
      enabled: true,
      minBet: 5,
      maxBet: 15000,
      winChancePercent: 40,
      highMultChancePercent: 16,
      maxMultiplier: 375,
      forceNextOutcome: 'auto',
    },
    live_sports: {
      enabled: true,
      minBet: 5,
      maxBet: 15000,
      matchDurationSec: 45,
      sports: {
        cricket: {
          enabled: true,
          teamA: 'Pakistan XI',
          teamB: 'India XI',
          oddsA: 1.92,
          oddsDraw: 6.5,
          oddsB: 1.96,
          allowDraw: true,
          forceWinner: 'auto',
          videoUrl: '',
        },
        basketball: {
          enabled: true,
          teamA: 'Lahore Thunder',
          teamB: 'Karachi Falcons',
          oddsA: 1.88,
          oddsDraw: 8.0,
          oddsB: 1.98,
          allowDraw: false,
          forceWinner: 'auto',
          videoUrl: '',
        },
        snooker: {
          enabled: true,
          teamA: 'M. Khan',
          teamB: 'J. Wilson',
          oddsA: 1.9,
          oddsDraw: 5.0,
          oddsB: 1.94,
          allowDraw: false,
          forceWinner: 'auto',
          videoUrl: '',
        },
        wrestling: {
          enabled: true,
          teamA: 'Titan King',
          teamB: 'Viper Blaze',
          oddsA: 1.85,
          oddsDraw: 6.0,
          oddsB: 2.02,
          allowDraw: false,
          forceWinner: 'auto',
          videoUrl: '',
        },
        foosball: {
          enabled: true,
          teamA: 'Red Strikers',
          teamB: 'Blue United',
          oddsA: 1.9,
          oddsDraw: 4.5,
          oddsB: 1.95,
          allowDraw: true,
          forceWinner: 'auto',
          videoUrl: '',
        },
      },
    },
  };
}

function createDefaultMiniGameStats(): Record<MiniGameId, MiniGameStatsItem> {
  return {
    aviator_x: { rounds: 0, totalBets: 0, totalPayouts: 0 },
    rocket: { rounds: 0, totalBets: 0, totalPayouts: 0 },
    garuda: { rounds: 0, totalBets: 0, totalPayouts: 0 },
    money_coming: { rounds: 0, totalBets: 0, totalPayouts: 0 },
    super_ace: { rounds: 0, totalBets: 0, totalPayouts: 0 },
    roulette: { rounds: 0, totalBets: 0, totalPayouts: 0 },
    up_down: { rounds: 0, totalBets: 0, totalPayouts: 0 },
    chicken_road: { rounds: 0, totalBets: 0, totalPayouts: 0 },
    fortune_gems: { rounds: 0, totalBets: 0, totalPayouts: 0 },
    live_sports: { rounds: 0, totalBets: 0, totalPayouts: 0 },
  };
}

function createDefaultGames(): LobbyGame[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'game-aviator-main',
      title: 'Aviator',
      provider: 'AEROPULSE',
      category: 'Hot',
      isHot: true,
      launchType: 'aviator',
      accentColor: '#E5092F',
      sortOrder: 0,
      enabled: true,
      createdAt: now,
    },
    {
      id: 'game-aviator-x-main',
      title: 'Aviator X',
      provider: 'AEROPULSE',
      category: 'Hot',
      isHot: true,
      launchType: 'aviator_x',
      accentColor: '#F5B942',
      sortOrder: 1,
      enabled: true,
      createdAt: now,
    },
    {
      id: 'game-rocket-main',
      title: 'Star Rocket',
      provider: 'AEROPULSE',
      category: 'Hot',
      isHot: true,
      launchType: 'rocket',
      accentColor: '#3B82F6',
      sortOrder: 2,
      enabled: true,
      createdAt: now,
    },
    {
      id: 'game-garuda-main',
      title: 'Fortune Garuda 500',
      provider: 'AEROPULSE',
      category: 'Slot',
      isHot: true,
      launchType: 'garuda',
      accentColor: '#F5B942',
      sortOrder: 3,
      enabled: true,
      createdAt: now,
    },
    {
      id: 'game-money-coming-main',
      title: 'Money Coming',
      provider: 'AEROPULSE',
      category: 'Slot',
      isHot: true,
      launchType: 'money_coming',
      accentColor: '#10B981',
      sortOrder: 4,
      enabled: true,
      createdAt: now,
    },
    {
      id: 'game-super-ace-main',
      title: 'Super Ace',
      provider: 'AEROPULSE',
      category: 'Slot',
      isHot: true,
      launchType: 'super_ace',
      accentColor: '#F5B942',
      sortOrder: 5,
      enabled: true,
      createdAt: now,
    },
    {
      id: 'game-roulette-main',
      title: 'European Roulette',
      provider: 'AEROPULSE',
      category: 'Cards',
      isHot: true,
      launchType: 'roulette',
      accentColor: '#10B981',
      sortOrder: 6,
      enabled: true,
      createdAt: now,
    },
    {
      id: 'game-up-down-main',
      title: '7 Up 7 Down',
      provider: 'AEROPULSE',
      category: 'Cards',
      isHot: true,
      launchType: 'up_down',
      accentColor: '#E5092F',
      sortOrder: 7,
      enabled: true,
      createdAt: now,
    },
    {
      id: 'game-chicken-road-main',
      title: 'Chicken Road',
      provider: 'AEROPULSE',
      category: 'Mini Games',
      isHot: true,
      launchType: 'chicken_road',
      accentColor: '#F5B942',
      sortOrder: 8,
      enabled: true,
      createdAt: now,
    },
    {
      id: 'game-fortune-gems-main',
      title: 'Fortune Gems',
      provider: 'AEROPULSE',
      category: 'Slot',
      isHot: true,
      launchType: 'fortune_gems',
      accentColor: '#F5B942',
      sortOrder: 9,
      enabled: true,
      createdAt: now,
    },
    {
      id: 'game-live-sports-main',
      title: 'Live Sports Arena',
      provider: 'LIVE STREAM',
      category: 'Hot',
      isHot: true,
      launchType: 'live_sports',
      accentColor: '#E5092F',
      sortOrder: 10,
      enabled: true,
      createdAt: now,
    },
    ...ARCADE_LOBBY_GAMES.map((g) => ({
      id: g.id,
      title: g.title,
      provider: g.provider,
      category: g.category,
      isHot: g.isHot,
      launchType: g.gameId as GameLaunchType,
      accentColor: g.accentColor,
      sortOrder: g.sortOrder,
      enabled: true,
      createdAt: now,
    })),
    ...TRENDING_LOBBY_GAMES.map((g) => ({
      id: g.id,
      title: g.title,
      provider: g.provider,
      category: g.category,
      isHot: g.isHot,
      launchType: g.gameId as GameLaunchType,
      accentColor: g.accentColor,
      sortOrder: g.sortOrder,
      enabled: true,
      createdAt: now,
    })),
    ...ULTRA_LOBBY_GAMES.map((g) => ({
      id: g.id,
      title: g.title,
      provider: g.provider,
      category: g.category,
      isHot: g.isHot,
      launchType: g.gameId as GameLaunchType,
      accentColor: g.accentColor,
      sortOrder: g.sortOrder,
      enabled: true,
      createdAt: now,
    })),
  ];
}

function getMimeFromExt(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

function buildPublicSettings(forAdmin = false) {
  return {
    minLimit: store.settings.minLimit,
    maxLimit: store.settings.maxLimit,
    ...(forAdmin ? { flightMode: store.settings.flightMode } : {}),
    flightSpeed: store.settings.flightSpeed,
    waitingSeconds: store.settings.waitingSeconds,
    jazzCashName: store.settings.jazzCashName || '',
    jazzCashNumber: store.settings.jazzCashNumber || '',
    jazzCashQrUrl: store.settings.jazzCashQrUrl || '',
    easyPaisaName: store.settings.easyPaisaName || '',
    easyPaisaNumber: store.settings.easyPaisaNumber || '',
    easyPaisaQrUrl: store.settings.easyPaisaQrUrl || '',
    sadaPayName: store.settings.sadaPayName || '',
    sadaPayNumber: store.settings.sadaPayNumber || '',
    sadaPayQrUrl: store.settings.sadaPayQrUrl || '',
    nayaPayName: store.settings.nayaPayName || '',
    nayaPayNumber: store.settings.nayaPayNumber || '',
    nayaPayQrUrl: store.settings.nayaPayQrUrl || '',
    bankName: store.settings.bankName || '',
    bankAccountName: store.settings.bankAccountName || '',
    bankAccountNumber: store.settings.bankAccountNumber || '',
    bankQrUrl: store.settings.bankQrUrl || '',
    cryptoNetwork: store.settings.cryptoNetwork || 'USDT TRC20',
    cryptoWalletAddress: store.settings.cryptoWalletAddress || '',
    cryptoQrUrl: store.settings.cryptoQrUrl || '',
    cryptoUsdRate: Number(store.settings.cryptoUsdRate) > 0 ? Number(store.settings.cryptoUsdRate) : 280,
    siteLocked: Boolean(store.settings.siteLocked),
    siteLockMessage:
      store.settings.siteLockMessage ||
      'Website is temporarily locked by Admin for security updates. Please check back later.',
    allowRegistrations: store.settings.allowRegistrations !== false,
  };
}

function sanitizeTxForClient(tx: StoredTransaction) {
  return {
    id: tx.id,
    userId: tx.userId,
    userName: tx.userName,
    type: tx.type,
    amount: tx.amount,
    method: tx.method,
    accountName: tx.accountName,
    accountNumber: tx.accountNumber,
    reference: tx.reference,
    hasProof: Boolean(tx.hasProof || tx.proofFile),
    status: tx.status,
    bonusAmount: tx.bonusAmount,
    bonusPercent: tx.bonusPercent,
    createdAt: tx.createdAt,
    reviewedAt: tx.reviewedAt,
  };
}

function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function ensureInviteCode(user: StoredUser): string {
  if (!user.inviteCode) {
    const hash = crypto.createHash('sha1').update(user.id).digest('hex').slice(0, 6).toUpperCase();
    user.inviteCode = `AV-${hash}`;
  }
  return user.inviteCode;
}

function toPublicUser(u: StoredUser) {
  const totalDeposited = Number((u.totalDeposited || 0).toFixed(2));
  const validAvatars = ['fox', 'tiger', 'eagle', 'robot'] as const;
  const avatarId = validAvatars.includes(u.avatarId as typeof validAvatars[number])
    ? (u.avatarId as typeof validAvatars[number])
    : 'fox';
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    provider: u.provider,
    role: u.role,
    balance: Number(u.balance.toFixed(2)),
    totalDeposited,
    hasDeposited: Boolean(u.hasDeposited || totalDeposited > 0),
    avatarId,
    inviteCode: ensureInviteCode(u),
    firstDepositBonusClaimed: Boolean(u.firstDepositBonusClaimed || u.hasDeposited || totalDeposited > 0),
    firstDepositBonusAmount: Number((u.firstDepositBonusAmount || 0).toFixed(2)),
    referredBy: u.referredBy,
    referralQualifiedCount: u.referralQualifiedCount || 0,
    referralBonusEarned: Number((u.referralBonusEarned || 0).toFixed(2)),
    hasPaymentPin: Boolean(u.paymentPinHash && u.paymentPinSalt),
    receivingAccountsCount: (store.receivingAccounts || []).filter((a) => a.userId === u.id).length,
    blocked: Boolean(u.blocked),
    createdAt: u.createdAt,
  };
}

const FIRST_DEPOSIT_BONUS_TIERS_SERVER = [
  { minAmount: 100, bonusAmount: 20 },
  { minAmount: 150, bonusAmount: 35 },
  { minAmount: 500, bonusAmount: 100 },
  { minAmount: 1000, bonusAmount: 180 },
  { minAmount: 3000, bonusAmount: 280 },
  { minAmount: 5000, bonusAmount: 500 },
  { minAmount: 10000, bonusAmount: 1000 },
  { minAmount: 25000, bonusAmount: 1800 },
];

const REFERRAL_MIN_DEPOSIT_PKR = 600;

const REFERRAL_LEVEL_TIERS_SERVER = [
  { level: 1, minFriends: 0, rewardPerFriend: 600 },
  { level: 2, minFriends: 3, rewardPerFriend: 750 },
  { level: 3, minFriends: 6, rewardPerFriend: 900 },
  { level: 4, minFriends: 11, rewardPerFriend: 1100 },
  { level: 5, minFriends: 21, rewardPerFriend: 1500 },
];

function calculateFirstDepositBonusServer(amountPkr: number): { bonusAmount: number } {
  const safe = Number(amountPkr);
  if (!Number.isFinite(safe) || safe < 100) return { bonusAmount: 0 };
  let bonusAmount = 0;
  for (const tier of FIRST_DEPOSIT_BONUS_TIERS_SERVER) {
    if (safe >= tier.minAmount) bonusAmount = tier.bonusAmount;
  }
  return { bonusAmount };
}

function getReferralLevelServer(qualifiedCount: number) {
  let idx = 0;
  for (let i = 0; i < REFERRAL_LEVEL_TIERS_SERVER.length; i++) {
    if (qualifiedCount >= REFERRAL_LEVEL_TIERS_SERVER[i].minFriends) idx = i;
  }
  const current = REFERRAL_LEVEL_TIERS_SERVER[idx];
  const next = idx < REFERRAL_LEVEL_TIERS_SERVER.length - 1 ? REFERRAL_LEVEL_TIERS_SERVER[idx + 1] : null;
  return { current, next };
}

function resolveReferrerByInviteCode(rawCode: unknown, newUserId?: string): StoredUser | null {
  const code = String(rawCode || '').trim().toUpperCase().slice(0, 32);
  if (!code) return null;
  const match = store.users.find((u) => ensureInviteCode(u).toUpperCase() === code);
  if (!match) return null;
  if (newUserId && match.id === newUserId) return null;
  return match;
}

function applyFirstDepositAndReferralBonuses(user: StoredUser, tx: StoredTransaction) {
  const isFirstDeposit = !user.hasDeposited && !user.firstDepositBonusClaimed;

  // 1. Update deposited totals & mark first deposit completed
  user.balance = roundTwo(user.balance + tx.amount);
  user.totalDeposited = roundTwo((user.totalDeposited || 0) + tx.amount);
  user.hasDeposited = true;

  // 2. First-Time Deposit Bonus (strictly one-time per account)
  if (isFirstDeposit) {
    user.firstDepositBonusClaimed = true;
    const { bonusAmount } = calculateFirstDepositBonusServer(tx.amount);
    if (bonusAmount > 0) {
      tx.bonusAmount = bonusAmount;
      tx.bonusPercent = undefined;
      user.firstDepositBonusAmount = bonusAmount;
      user.balance = roundTwo(user.balance + bonusAmount);

      const bonusTx: StoredTransaction = {
        id: `tx-bonus-${crypto.randomUUID()}`,
        userId: user.id,
        userName: user.name,
        type: 'deposit',
        amount: bonusAmount,
        method: 'First Deposit Bonus',
        accountName: user.name,
        accountNumber: ensureInviteCode(user),
        reference: `+Rs ${bonusAmount.toLocaleString('en-PK')} bonus on first deposit of Rs ${tx.amount.toLocaleString('en-PK')}`,
        hasProof: false,
        status: 'approved',
        bonusAmount,
        createdAt: new Date().toISOString(),
        reviewedAt: new Date().toISOString(),
      };
      store.transactions.unshift(bonusTx);
      emitWalletTxUpdated(bonusTx);
    }
  }

  // 3. Link-Based Share Friend Referral Bonus (strictly first-time deposit >= Rs 600)
  if (
    isFirstDeposit &&
    user.referredBy &&
    !user.referralBonusPaid &&
    tx.amount >= REFERRAL_MIN_DEPOSIT_PKR
  ) {
    const inviter = store.users.find((u) => u.id === user.referredBy);
    if (inviter && inviter.id !== user.id && !inviter.blocked) {
      const currentQualified = inviter.referralQualifiedCount || 0;
      const { current: levelInfo } = getReferralLevelServer(currentQualified);
      const reward = levelInfo.rewardPerFriend; // Level 1 starts at Rs 600

      user.referralBonusPaid = true;
      user.referralBonusPaidAmount = reward;

      inviter.referralQualifiedCount = currentQualified + 1;
      inviter.referralBonusEarned = roundTwo((inviter.referralBonusEarned || 0) + reward);
      inviter.balance = roundTwo(inviter.balance + reward);

      const refBonusTx: StoredTransaction = {
        id: `tx-ref-${crypto.randomUUID()}`,
        userId: inviter.id,
        userName: inviter.name,
        type: 'deposit',
        amount: reward,
        method: 'Invite Bonus',
        accountName: user.name,
        accountNumber: ensureInviteCode(user),
        reference: `Level ${levelInfo.level} · Friend ${user.name} first deposit Rs ${tx.amount.toLocaleString('en-PK')}`,
        hasProof: false,
        status: 'approved',
        bonusAmount: reward,
        createdAt: new Date().toISOString(),
        reviewedAt: new Date().toISOString(),
      };
      store.transactions.unshift(refBonusTx);
      emitWalletTxUpdated(refBonusTx);
      notifyUserBalance(inviter.id);
    }
  }

  notifyUserBalance(user.id);
}

function generateDefaultRounds(): RoundHistoryItem[] {
  const seeds = [1.42, 2.86, 1.18, 6.45, 1.94, 14.20, 1.07, 3.31, 2.12, 4.78, 1.56, 8.90];
  const now = Date.now();
  return seeds.map((cp, idx) => ({
    id: `seed-${idx + 1}`,
    roundNumber: 1000 + seeds.length - idx,
    crashPoint: cp,
    controlSource: 'auto' as ControlSource,
    totalBets: 0,
    totalPayouts: 0,
    betCount: 0,
    endedAt: new Date(now - (idx + 1) * 28000).toISOString(),
  }));
}

const LOCKED_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'earningplatformservice@gmail.com').trim().toLowerCase();
const INITIAL_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

function createInitialStore(): StoreData {
  const adminPw = hashPassword(INITIAL_ADMIN_PASSWORD);
  return {
    users: [
      {
        id: 'admin-root',
        name: 'Owner Admin',
        email: LOCKED_ADMIN_EMAIL,
        passwordHash: adminPw.hash,
        passwordSalt: adminPw.salt,
        provider: 'email',
        role: 'admin',
        balance: 0,
        totalDeposited: 0,
        hasDeposited: false,
        createdAt: new Date().toISOString(),
      },
    ],
    sessions: {},
    transactions: [],
    rounds: generateDefaultRounds(),
    settings: {
      minLimit: 100,
      maxLimit: 25000,
      autoApproveDeposits: false,
      autoApproveWithdrawals: false,
      flightMode: 'auto',
      nextCrashTarget: null,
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
      siteLockMessage:
        'Website is temporarily locked by Admin for security updates. Please check back later.',
      allowRegistrations: true,
    },
    nextRoundNumber: 1013,
    balancesZeroedV1: true,
    receivingAccounts: [],
    games: createDefaultGames(),
    deletedGameIds: [],
    securityLogs: [],
    gameControls: createDefaultGameControls(),
    miniGameStats: createDefaultMiniGameStats(),
    miniGameRounds: [],
    extraCrashHistory: { aviator_x: [], rocket: [] },
    extraCrashRoundNumbers: { aviator_x: 2001, rocket: 3001 },
    superAceSessions: {},
    rouletteHistory: [],
    upDownHistory: [],
    chickenRoadSessions: {},
    chickenRoadHistory: [],
    liveSportsHistory: { cricket: [], basketball: [], snooker: [], wrestling: [], foosball: [] },
  };
}

function loadStore(): StoreData {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as StoreData;
      // Lock admin strictly to single owner email: LOCKED_ADMIN_EMAIL
      if (!Array.isArray(parsed.users)) parsed.users = [];
      // Demote every non-owner account to 'user'
      parsed.users = parsed.users.map((u) => {
        if (u.id === 'admin-root') {
          return { ...u, email: LOCKED_ADMIN_EMAIL, role: 'admin', provider: 'email', blocked: false };
        }
        return u.email?.toLowerCase() === LOCKED_ADMIN_EMAIL && u.provider === 'email'
          ? { ...u, role: 'admin', blocked: false }
          : { ...u, role: 'user' };
      });
      const hasLockedAdmin = parsed.users.some(
        (u) => u.email?.toLowerCase() === LOCKED_ADMIN_EMAIL && u.provider === 'email' && u.role === 'admin'
      );
      if (!hasLockedAdmin) {
        const init = createInitialStore();
        parsed.users = [init.users[0], ...parsed.users];
      }
      const defaults = createInitialStore().settings;
      if (!parsed.settings) {
        parsed.settings = defaults;
      } else {
        parsed.settings = { ...defaults, ...parsed.settings };
        // Remove previous placeholder numbers if Admin has not replaced them
        if (parsed.settings.jazzCashNumber === '0300-1234567') {
          parsed.settings.jazzCashNumber = '';
          if (parsed.settings.jazzCashName === 'AeroPulse Admin') parsed.settings.jazzCashName = '';
        }
        if (parsed.settings.easyPaisaNumber === '0345-1234567') {
          parsed.settings.easyPaisaNumber = '';
          if (parsed.settings.easyPaisaName === 'AeroPulse Admin') parsed.settings.easyPaisaName = '';
        }
      }
      if (!Array.isArray(parsed.rounds) || parsed.rounds.length === 0) {
        parsed.rounds = generateDefaultRounds();
      } else {
        const seenIds = new Set<string>();
        parsed.rounds = parsed.rounds.filter((r) => {
          if (!r || !r.id || seenIds.has(r.id)) return false;
          seenIds.add(r.id);
          return true;
        });
      }
      if (!parsed.sessions) parsed.sessions = {};
      if (!parsed.transactions) {
        parsed.transactions = [];
      } else {
        parsed.transactions = parsed.transactions.map((t) => ({
          ...t,
          accountName: t.accountName || t.userName || 'N/A',
          accountNumber: t.accountNumber || t.reference || 'N/A',
        }));
      }
      if (!Array.isArray(parsed.supportMessages)) {
        parsed.supportMessages = [];
      }
      if (!Array.isArray(parsed.receivingAccounts)) {
        parsed.receivingAccounts = [];
      }
      if (!Array.isArray(parsed.securityLogs)) {
        parsed.securityLogs = [];
      }
      // If ADMIN_PASSWORD env var is explicitly configured, keep owner hash synced to it
      const envAdminPw = (process.env.ADMIN_PASSWORD || '').trim();
      if (envAdminPw.length >= 6) {
        const owner = parsed.users.find((u) => u.id === 'admin-root' || u.email?.toLowerCase() === LOCKED_ADMIN_EMAIL);
        if (owner && (!owner.passwordHash || !owner.passwordSalt || !verifyPassword(envAdminPw, owner.passwordHash, owner.passwordSalt))) {
          const synced = hashPassword(envAdminPw);
          owner.passwordHash = synced.hash;
          owner.passwordSalt = synced.salt;
        }
      }
      const deletedIds = new Set<string>(
        Array.isArray(parsed.deletedGameIds)
          ? parsed.deletedGameIds.filter((id): id is string => typeof id === 'string')
          : []
      );
      parsed.deletedGameIds = Array.from(deletedIds);
      if (!Array.isArray(parsed.games) || (parsed.games.length === 0 && deletedIds.size === 0)) {
        parsed.games = createDefaultGames().filter((def) => !deletedIds.has(def.id));
      } else {
        // Keep only built-in games (not permanently deleted) and valid external URL games
        const allowedBuiltIns = new Set([
          'game-aviator-main',
          'game-aviator-x-main',
          'game-rocket-main',
          'game-garuda-main',
          'game-money-coming-main',
          'game-super-ace-main',
          'game-roulette-main',
          'game-up-down-main',
          'game-chicken-road-main',
          'game-fortune-gems-main',
          'game-live-sports-main',
          ...ARCADE_BUILTIN_IDS,
          ...TRENDING_BUILTIN_IDS,
          ...ULTRA_BUILTIN_IDS,
        ]);
        parsed.games = parsed.games.filter(
          (g) => !deletedIds.has(g.id) && (allowedBuiltIns.has(g.id) || (g.launchType === 'url' && g.launchUrl))
        );
        const defaults = createDefaultGames();
        for (const def of defaults) {
          if (!deletedIds.has(def.id) && !parsed.games.some((g) => g.id === def.id)) {
            parsed.games.push(def);
          }
        }
      }
      const defControls = createDefaultGameControls();
      const loadedSports = parsed.gameControls?.live_sports?.sports;
      parsed.gameControls = {
        aviator_x: { ...defControls.aviator_x, ...(parsed.gameControls?.aviator_x || {}) },
        rocket: { ...defControls.rocket, ...(parsed.gameControls?.rocket || {}) },
        garuda: { ...defControls.garuda, ...(parsed.gameControls?.garuda || {}) },
        money_coming: { ...defControls.money_coming, ...(parsed.gameControls?.money_coming || {}) },
        super_ace: { ...defControls.super_ace, ...(parsed.gameControls?.super_ace || {}) },
        roulette: { ...defControls.roulette, ...(parsed.gameControls?.roulette || {}) },
        up_down: { ...defControls.up_down, ...(parsed.gameControls?.up_down || {}) },
        chicken_road: { ...defControls.chicken_road, ...(parsed.gameControls?.chicken_road || {}) },
        fortune_gems: { ...defControls.fortune_gems, ...(parsed.gameControls?.fortune_gems || {}) },
        live_sports: {
          ...defControls.live_sports,
          ...(parsed.gameControls?.live_sports || {}),
          sports: {
            cricket: { ...defControls.live_sports.sports.cricket, ...(loadedSports?.cricket || {}) },
            basketball: { ...defControls.live_sports.sports.basketball, ...(loadedSports?.basketball || {}) },
            snooker: { ...defControls.live_sports.sports.snooker, ...(loadedSports?.snooker || {}) },
            wrestling: { ...defControls.live_sports.sports.wrestling, ...(loadedSports?.wrestling || {}) },
            foosball: { ...defControls.live_sports.sports.foosball, ...(loadedSports?.foosball || {}) },
          },
        },
      };
      const defStats = createDefaultMiniGameStats();
      parsed.miniGameStats = {
        aviator_x: { ...defStats.aviator_x, ...(parsed.miniGameStats?.aviator_x || {}) },
        rocket: { ...defStats.rocket, ...(parsed.miniGameStats?.rocket || {}) },
        garuda: { ...defStats.garuda, ...(parsed.miniGameStats?.garuda || {}) },
        money_coming: { ...defStats.money_coming, ...(parsed.miniGameStats?.money_coming || {}) },
        super_ace: { ...defStats.super_ace, ...(parsed.miniGameStats?.super_ace || {}) },
        roulette: { ...defStats.roulette, ...(parsed.miniGameStats?.roulette || {}) },
        up_down: { ...defStats.up_down, ...(parsed.miniGameStats?.up_down || {}) },
        chicken_road: { ...defStats.chicken_road, ...(parsed.miniGameStats?.chicken_road || {}) },
        fortune_gems: { ...defStats.fortune_gems, ...(parsed.miniGameStats?.fortune_gems || {}) },
        live_sports: { ...defStats.live_sports, ...(parsed.miniGameStats?.live_sports || {}) },
      };
      if (!parsed.superAceSessions || typeof parsed.superAceSessions !== 'object') {
        parsed.superAceSessions = {};
      }
      if (!Array.isArray(parsed.rouletteHistory)) {
        parsed.rouletteHistory = [];
      }
      if (!Array.isArray(parsed.upDownHistory)) {
        parsed.upDownHistory = [];
      }
      if (!parsed.chickenRoadSessions || typeof parsed.chickenRoadSessions !== 'object') {
        parsed.chickenRoadSessions = {};
      }
      if (!Array.isArray(parsed.chickenRoadHistory)) {
        parsed.chickenRoadHistory = [];
      }
      if (!parsed.liveSportsHistory || typeof parsed.liveSportsHistory !== 'object') {
        parsed.liveSportsHistory = { cricket: [], basketball: [], snooker: [], wrestling: [], foosball: [] };
      }
      const defArcControls = createDefaultArcadeControls();
      const loadedArcControls = parsed.arcadeControls || ({} as Record<ArcadeGameId, Partial<ArcadeControlConfig>>);
      parsed.arcadeControls = ARCADE_GAME_IDS.reduce((acc, id) => {
        acc[id] = { ...defArcControls[id], ...(loadedArcControls[id] || {}) };
        return acc;
      }, {} as Record<ArcadeGameId, ArcadeControlConfig>);
      const defArcStats = createDefaultArcadeStats();
      const loadedArcStats = parsed.arcadeStats || ({} as Record<ArcadeGameId, Partial<ArcadeStats>>);
      parsed.arcadeStats = ARCADE_GAME_IDS.reduce((acc, id) => {
        acc[id] = { ...defArcStats[id], ...(loadedArcStats[id] || {}) };
        return acc;
      }, {} as Record<ArcadeGameId, ArcadeStats>);
      if (!Array.isArray(parsed.arcadeHistory)) {
        parsed.arcadeHistory = [];
      }
      const defTrdControls = createDefaultTrendingControls();
      const loadedTrdControls = parsed.trendingControls || ({} as Record<TrendingGameId, Partial<TrendingControlConfig>>);
      parsed.trendingControls = TRENDING_GAME_IDS.reduce((acc, id) => {
        acc[id] = { ...defTrdControls[id], ...(loadedTrdControls[id] || {}) };
        return acc;
      }, {} as Record<TrendingGameId, TrendingControlConfig>);
      const defTrdStats = createDefaultTrendingStats();
      const loadedTrdStats = parsed.trendingStats || ({} as Record<TrendingGameId, Partial<TrendingStats>>);
      parsed.trendingStats = TRENDING_GAME_IDS.reduce((acc, id) => {
        acc[id] = { ...defTrdStats[id], ...(loadedTrdStats[id] || {}) };
        return acc;
      }, {} as Record<TrendingGameId, TrendingStats>);
      if (!Array.isArray(parsed.trendingHistory)) {
        parsed.trendingHistory = [];
      }
      const defUltraControls = createDefaultUltraControls();
      const loadedUltraControls = parsed.ultraControls || ({} as Record<UltraGameId, Partial<UltraControlConfig>>);
      parsed.ultraControls = ULTRA_GAME_IDS.reduce((acc, id) => {
        acc[id] = { ...defUltraControls[id], ...(loadedUltraControls[id] || {}) };
        return acc;
      }, {} as Record<UltraGameId, UltraControlConfig>);
      const defUltraStats = createDefaultUltraStats();
      const loadedUltraStats = parsed.ultraStats || ({} as Record<UltraGameId, Partial<UltraStats>>);
      parsed.ultraStats = ULTRA_GAME_IDS.reduce((acc, id) => {
        acc[id] = { ...defUltraStats[id], ...(loadedUltraStats[id] || {}) };
        return acc;
      }, {} as Record<UltraGameId, UltraStats>);
      if (!Array.isArray(parsed.ultraHistory)) {
        parsed.ultraHistory = [];
      }
      if (!Array.isArray(parsed.miniGameRounds)) {
        parsed.miniGameRounds = [];
      } else {
        parsed.miniGameRounds = parsed.miniGameRounds.filter(
          (r) =>
            r.gameId === 'aviator_x' ||
            r.gameId === 'rocket' ||
            r.gameId === 'garuda' ||
            r.gameId === 'money_coming' ||
            r.gameId === 'super_ace' ||
            r.gameId === 'roulette' ||
            r.gameId === 'up_down' ||
            r.gameId === 'chicken_road' ||
            r.gameId === 'fortune_gems' ||
            r.gameId === 'live_sports'
        );
      }
      if (!parsed.extraCrashHistory) {
        parsed.extraCrashHistory = { aviator_x: [], rocket: [] };
      } else {
        if (!Array.isArray(parsed.extraCrashHistory.aviator_x)) parsed.extraCrashHistory.aviator_x = [];
        if (!Array.isArray(parsed.extraCrashHistory.rocket)) parsed.extraCrashHistory.rocket = [];
      }
      if (!parsed.extraCrashRoundNumbers) {
        parsed.extraCrashRoundNumbers = { aviator_x: 2001, rocket: 3001 };
      } else {
        if (!parsed.extraCrashRoundNumbers.aviator_x) parsed.extraCrashRoundNumbers.aviator_x = 2001;
        if (!parsed.extraCrashRoundNumbers.rocket) parsed.extraCrashRoundNumbers.rocket = 3001;
      }
      if (!parsed.nextRoundNumber) parsed.nextRoundNumber = 1013;
      // One-time reset requested: zero all existing user balances so only real approved deposits show
      if (!parsed.balancesZeroedV1) {
        parsed.users = (parsed.users || []).map((u) => ({
          ...u,
          balance: 0,
          totalDeposited: 0,
          hasDeposited: false,
          avatarId: u.avatarId || 'fox',
        }));
        parsed.balancesZeroedV1 = true;
      } else {
        parsed.users = (parsed.users || []).map((u) => ({
          ...u,
          totalDeposited: Number(u.totalDeposited || 0),
          hasDeposited: Boolean(u.hasDeposited || (u.totalDeposited || 0) > 0),
          avatarId: u.avatarId || 'fox',
        }));
      }
      return parsed;
    }
  } catch (err) {
    console.warn('Could not load existing store, initializing fresh:', err);
  }
  return createInitialStore();
}

const store: StoreData = loadStore();
let saveTimer: NodeJS.Timeout | null = null;

function saveStoreSync() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveStoreSync();
  }, 150);
}

interface PendingOtpRecord {
  code: string;
  expiresAt: number;
  sentAt: number;
  attempts: number;
  mode: 'register' | 'login' | 'auto';
}

// In-memory OTP store (normalized 10-digit PK phone -> record)
const pendingOtps = new Map<string, PendingOtpRecord>();

function providerLabel(provider: AuthProvider): string {
  switch (provider) {
    case 'google':
      return 'Google';
    case 'facebook':
      return 'Facebook';
    case 'phone':
      return 'Mobile Number';
    case 'email':
    default:
      return 'Email';
  }
}

function normalizePakistanPhone(raw: unknown): string | null {
  let digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0092')) {
    digits = digits.slice(4);
  } else if (digits.startsWith('92') && digits.length >= 12) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }
  if (digits.length !== 10 || !/^3\d{9}$/.test(digits)) {
    return null;
  }
  return digits;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

function getBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

function getUserByToken(token: string | null): StoredUser | null {
  if (!token) return null;
  const userId = store.sessions[token];
  if (!userId) return null;
  return store.users.find((u) => u.id === userId) || null;
}

interface AuthedRequest extends Request {
  currentUser?: StoredUser;
  authToken?: string;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim().slice(0, 64);
  return String(req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

function addSecurityLog(event: string, detail: string, actor: string, ip?: string) {
  if (!Array.isArray(store.securityLogs)) store.securityLogs = [];
  store.securityLogs.unshift({
    id: `sec-${crypto.randomUUID().slice(0, 12)}`,
    event: event.slice(0, 40),
    detail: detail.slice(0, 180),
    actor: actor.slice(0, 80),
    ip: ip ? ip.slice(0, 64) : undefined,
    createdAt: new Date().toISOString(),
  });
  if (store.securityLogs.length > 150) {
    store.securityLogs = store.securityLogs.slice(0, 150);
  }
  scheduleSave();
}

function revokeUserSessionsAndSockets(userId: string): number {
  let count = 0;
  for (const [tok, uid] of Object.entries(store.sessions)) {
    if (uid === userId) {
      delete store.sessions[tok];
      count += 1;
    }
  }
  if (wss) {
    for (const client of wss.clients) {
      const c = client as WsClient;
      if (c.userId === userId && c.readyState === WebSocket.OPEN) {
        c.close(4003, 'Session revoked by admin');
      }
    }
  }
  return count;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = getBearerToken(req);
  const user = getUserByToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  if (user.blocked && user.role !== 'admin') {
    return res.status(403).json({ error: 'This account has been blocked by Admin.' });
  }
  const exemptWhenLocked = req.path === '/api/auth/me' || req.path === '/api/auth/logout';
  if (store.settings.siteLocked && user.role !== 'admin' && !exemptWhenLocked) {
    return res.status(503).json({
      error:
        store.settings.siteLockMessage ||
        'Website is temporarily locked by Admin for security updates.',
      siteLocked: true,
    });
  }
  req.currentUser = user;
  req.authToken = token!;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (
      req.currentUser?.role !== 'admin' ||
      req.currentUser?.email?.toLowerCase() !== LOCKED_ADMIN_EMAIL
    ) {
      return res.status(403).json({ error: 'Admin access is locked to the owner account.' });
    }
    next();
  });
}

function roundTwo(val: number): number {
  return Math.round(val * 100) / 100;
}

// Weighted crash multiplier generator for Auto mode
function generateAutoCrashPoint(): number {
  const r = Math.random();
  // ~4% instant crash around 1.00 - 1.15
  if (r < 0.04) return roundTwo(1.0 + Math.random() * 0.14);
  // Classic inverse curve clamped nicely for exciting arcade rounds
  const raw = 0.96 / (1 - Math.random() * 0.96);
  const capped = Math.min(Math.max(raw, 1.05), 120.0);
  return roundTwo(capped);
}

// ============================================================
// AUTHORITATIVE REAL-TIME FLIGHT ENGINE
// ============================================================
interface WsClient extends WebSocket {
  userId?: string;
  role?: 'user' | 'admin';
}

let wss: WebSocketServer | null = null;

interface FlightRuntime {
  roundId: string;
  roundNumber: number;
  phase: FlightPhase;
  multiplier: number;
  elapsedMs: number;
  countdownMs: number;
  phaseStartedAt: number;
  targetCrashPoint: number | null; // null means unlimited (free / manual wait)
  controlSource: ControlSource;
  lastControlSource: ControlSource;
  activeBets: ActiveBet[];
}

const flight: FlightRuntime = {
  roundId: `r-${Date.now()}`,
  roundNumber: store.nextRoundNumber,
  phase: 'WAITING',
  multiplier: 1.0,
  elapsedMs: 0,
  countdownMs: store.settings.waitingSeconds * 1000,
  phaseStartedAt: Date.now(),
  targetCrashPoint: null,
  controlSource: 'auto',
  lastControlSource: 'auto',
  activeBets: [],
};

function getConnectedPlayerCount(): number {
  if (!wss) return 1;
  return Math.max(1, wss.clients.size);
}

function buildSnapshot(forAdmin = false) {
  const recentMultipliers = forAdmin
    ? store.rounds.slice(0, 20)
    : store.rounds.slice(0, 20).map(({ controlSource: _cs, ...rest }) => rest);

  return {
    roundId: flight.roundId,
    roundNumber: flight.roundNumber,
    phase: flight.phase,
    multiplier: roundTwo(flight.multiplier),
    elapsedMs: flight.elapsedMs,
    countdownMs: Math.max(0, flight.countdownMs),
    crashPoint: flight.phase === 'CRASHED' ? roundTwo(flight.multiplier) : null,
    ...(forAdmin
      ? {
          lastControlSource: flight.lastControlSource,
          flightMode: store.settings.flightMode,
        }
      : {}),
    activeBets: flight.activeBets,
    recentMultipliers,
    onlinePlayers: getConnectedPlayerCount(),
    flightSpeed: store.settings.flightSpeed,
  };
}

function broadcast(type: string, payload: unknown) {
  if (!wss) return;
  const msg = JSON.stringify({ type, payload });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  }
}

function broadcastSnapshot(type: string) {
  if (!wss) return;
  const adminMsg = JSON.stringify({ type, payload: buildSnapshot(true) });
  const publicMsg = JSON.stringify({ type, payload: buildSnapshot(false) });
  for (const client of wss.clients) {
    const c = client as WsClient;
    if (c.readyState === WebSocket.OPEN) {
      c.send(c.role === 'admin' ? adminMsg : publicMsg);
    }
  }
}

function broadcastSettingsUpdated() {
  if (!wss) return;
  const adminMsg = JSON.stringify({ type: 'settings:updated', payload: buildPublicSettings(true) });
  const publicMsg = JSON.stringify({ type: 'settings:updated', payload: buildPublicSettings(false) });
  for (const client of wss.clients) {
    const c = client as WsClient;
    if (c.readyState === WebSocket.OPEN) {
      c.send(c.role === 'admin' ? adminMsg : publicMsg);
    }
  }
}

function notifyUserBalance(userId: string) {
  const user = store.users.find((u) => u.id === userId);
  if (!user || !wss) return;
  const totalDeposited = roundTwo(user.totalDeposited || 0);
  const msg = JSON.stringify({
    type: 'user:balance',
    payload: {
      balance: roundTwo(user.balance),
      totalDeposited,
      hasDeposited: Boolean(user.hasDeposited || totalDeposited > 0),
    },
  });
  for (const client of wss.clients) {
    const c = client as WsClient;
    if (c.readyState === WebSocket.OPEN && c.userId === userId) {
      c.send(msg);
    }
  }
}

function beginWaitingPhase() {
  flight.roundId = `r-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  flight.roundNumber = store.nextRoundNumber;
  flight.phase = 'WAITING';
  flight.multiplier = 1.0;
  flight.elapsedMs = 0;
  flight.countdownMs = Math.max(3, store.settings.waitingSeconds) * 1000;
  flight.phaseStartedAt = Date.now();
  flight.targetCrashPoint = null;
  flight.controlSource = 'auto';
  flight.activeBets = [];

  broadcastSnapshot('flight:phase');
}

function beginFlyingPhase() {
  // If launching straight from CRASHED (e.g. Admin "Takeoff Now"), start a fresh round identity
  if (flight.phase === 'CRASHED' || store.rounds.some((r) => r.id === flight.roundId)) {
    flight.roundId = `r-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    flight.roundNumber = store.nextRoundNumber;
    flight.activeBets = [];
  }
  flight.phase = 'FLYING';
  flight.multiplier = 1.0;
  flight.elapsedMs = 0;
  flight.countdownMs = 0;
  flight.phaseStartedAt = Date.now();

  if (store.settings.nextCrashTarget && store.settings.nextCrashTarget >= 1.01) {
    flight.targetCrashPoint = roundTwo(store.settings.nextCrashTarget);
    flight.controlSource = 'manual_target';
    // Clear one-shot target if in auto mode; keep if in manual mode so admin sees it
    if (store.settings.flightMode === 'auto') {
      store.settings.nextCrashTarget = null;
      scheduleSave();
      broadcastSettingsUpdated();
    }
  } else if (store.settings.flightMode === 'free' || store.settings.flightMode === 'manual') {
    flight.targetCrashPoint = null; // Unlimited until admin sets target or stops!
    flight.controlSource = 'free_stop';
  } else {
    flight.targetCrashPoint = generateAutoCrashPoint();
    flight.controlSource = 'auto';
  }

  broadcastSnapshot('flight:phase');
}

function triggerCrash(forcedMultiplier?: number, overrideSource?: ControlSource) {
  if (flight.phase !== 'FLYING') return;

  const finalMultiplier = roundTwo(Math.max(1.0, forcedMultiplier ?? flight.multiplier));
  const source: ControlSource = overrideSource ?? flight.controlSource;

  flight.phase = 'CRASHED';
  flight.multiplier = finalMultiplier;
  flight.lastControlSource = source;
  flight.phaseStartedAt = Date.now();

  // Mark remaining active bets as lost
  let totalBets = 0;
  let totalPayouts = 0;
  for (const bet of flight.activeBets) {
    totalBets += bet.amount;
    if (bet.status === 'active') {
      bet.status = 'lost';
    } else if (bet.status === 'cashed_out') {
      totalPayouts += bet.winAmount || 0;
    }
  }

  const uniqueId = store.rounds.some((r) => r.id === flight.roundId)
    ? `r-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`
    : flight.roundId;

  const historyItem: RoundHistoryItem = {
    id: uniqueId,
    roundNumber: flight.roundNumber,
    crashPoint: finalMultiplier,
    controlSource: source,
    totalBets: roundTwo(totalBets),
    totalPayouts: roundTwo(totalPayouts),
    betCount: flight.activeBets.length,
    endedAt: new Date().toISOString(),
  };

  store.rounds.unshift(historyItem);
  if (store.rounds.length > 80) store.rounds = store.rounds.slice(0, 80);
  store.nextRoundNumber += 1;

  // Clear one-shot target in manual mode after round ends so next round doesn't unexpectedly repeat unless set
  if (overrideSource === 'manual_target' || (flight.controlSource === 'manual_target' && store.settings.flightMode === 'manual')) {
    store.settings.nextCrashTarget = null;
  }

  scheduleSave();
  broadcastSnapshot('flight:phase');
}

function processAutoCashouts(currentMult: number) {
  let changed = false;
  for (const bet of flight.activeBets) {
    if (bet.status === 'active' && bet.autoCashout && currentMult >= bet.autoCashout) {
      const cashMult = roundTwo(bet.autoCashout);
      const winAmt = roundTwo(bet.amount * cashMult);
      bet.status = 'cashed_out';
      bet.cashoutMultiplier = cashMult;
      bet.winAmount = winAmt;
      const user = store.users.find((u) => u.id === bet.userId);
      if (user) {
        user.balance = roundTwo(user.balance + winAmt);
        notifyUserBalance(user.id);
      }
      changed = true;
    }
  }
  if (changed) {
    scheduleSave();
    broadcast('flight:bets', { activeBets: flight.activeBets });
  }
}

// Authoritative tick loop (50ms resolution)
setInterval(() => {
  const now = Date.now();
  const elapsed = now - flight.phaseStartedAt;

  if (flight.phase === 'WAITING') {
    const totalWait = Math.max(3, store.settings.waitingSeconds) * 1000;
    flight.countdownMs = Math.max(0, totalWait - elapsed);
    if (flight.countdownMs <= 0) {
      beginFlyingPhase();
    } else if (elapsed % 100 < 55) {
      broadcast('flight:tick', {
        phase: flight.phase,
        multiplier: 1.0,
        elapsedMs: 0,
        countdownMs: flight.countdownMs,
        onlinePlayers: getConnectedPlayerCount(),
      });
    }
  } else if (flight.phase === 'FLYING') {
    flight.elapsedMs = elapsed;
    const seconds = elapsed / 1000;
    // Smooth exponential climb curve scaled by admin flightSpeed
    const speedFactor = Math.max(0.4, Math.min(2.5, store.settings.flightSpeed || 1));
    const computed = Math.exp(0.088 * speedFactor * Math.pow(seconds, 1.06));
    const nextMult = roundTwo(Math.max(1.0, computed));

    // Check target crash point
    if (flight.targetCrashPoint !== null && nextMult >= flight.targetCrashPoint) {
      processAutoCashouts(flight.targetCrashPoint);
      triggerCrash(flight.targetCrashPoint, flight.controlSource);
      return;
    }

    flight.multiplier = nextMult;
    processAutoCashouts(nextMult);

    broadcast('flight:tick', {
      phase: flight.phase,
      multiplier: flight.multiplier,
      elapsedMs: flight.elapsedMs,
      countdownMs: 0,
      onlinePlayers: getConnectedPlayerCount(),
    });
  } else if (flight.phase === 'CRASHED') {
    if (elapsed >= 3400) {
      beginWaitingPhase();
    }
  }
}, 50);

// ============================================================
// EXPRESS APP SETUP
// ============================================================
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Hardened HTTP response headers (iframe-compatible: no X-Frame-Options)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Lightweight sliding-window per-IP rate limiter
function createRateLimiter(maxRequests: number, windowMs: number, message: string) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = getClientIp(req);
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      if (buckets.size > 4000) {
        for (const [k, v] of buckets.entries()) {
          if (v.resetAt <= now) buckets.delete(k);
        }
      }
      return next();
    }
    if (existing.count >= maxRequests) {
      return res.status(429).json({ error: message });
    }
    existing.count += 1;
    next();
  };
}

const loginFailures = new Map<string, { count: number; lockedUntil: number }>();

app.use('/api', createRateLimiter(240, 60_000, 'Too many requests. Please slow down.'));
app.use('/api/auth', createRateLimiter(40, 60_000, 'Too many login attempts. Please wait a minute.'));
app.use('/api/wallet/pin', createRateLimiter(10, 60_000, 'Too many PIN requests. Please wait a minute.'));
app.use('/api/wallet/withdraw', createRateLimiter(12, 60_000, 'Too many withdrawal requests. Please wait a minute.'));

app.use(express.json({ limit: '8mb' }));

function emitWalletTxUpdated(tx: StoredTransaction) {
  if (!wss) return;
  const payload = JSON.stringify({
    type: 'wallet:tx_updated',
    payload: sanitizeTxForClient(tx),
  });
  for (const client of wss.clients) {
    const c = client as WsClient;
    if (c.readyState !== WebSocket.OPEN) continue;
    const recipient = store.users.find((u) => u.id === c.userId);
    if (
      c.userId === tx.userId ||
      (recipient?.role === 'admin' && recipient.email?.toLowerCase() === LOCKED_ADMIN_EMAIL)
    ) {
      c.send(payload);
    }
  }
}

// Public QR image endpoint (uploaded by Admin for payment instructions)
app.get('/api/media/qr/:filename', (req, res) => {
  const fullPath = safeResolveInDir(QR_UPLOAD_DIR, String(req.params.filename || ''));
  if (!fullPath || !fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'QR code image not found.' });
  }
  res.setHeader('Content-Type', getMimeFromExt(fullPath));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(fullPath);
});

// Public game cover image endpoint (uploaded by Admin for Home lobby games)
app.get('/api/media/games/:filename', (req, res) => {
  const fullPath = safeResolveInDir(GAMES_UPLOAD_DIR, String(req.params.filename || ''));
  if (!fullPath || !fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Game cover image not found.' });
  }
  res.setHeader('Content-Type', getMimeFromExt(fullPath));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(fullPath);
});

// Protected payment proof screenshot endpoint (owner user or locked Admin only)
app.get('/api/media/proof/:txId', requireAuth, (req: AuthedRequest, res) => {
  const tx = store.transactions.find((t) => t.id === req.params.txId);
  if (!tx || !tx.proofFile) {
    return res.status(404).json({ error: 'Payment screenshot not found.' });
  }
  const isOwner = tx.userId === req.currentUser!.id;
  const isLockedAdmin =
    req.currentUser!.role === 'admin' &&
    req.currentUser!.email?.toLowerCase() === LOCKED_ADMIN_EMAIL;
  if (!isOwner && !isLockedAdmin) {
    return res.status(403).json({ error: 'Not authorized to view this screenshot.' });
  }
  const fullPath = safeResolveInDir(PROOF_UPLOAD_DIR, tx.proofFile);
  if (!fullPath || !fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Screenshot file missing.' });
  }
  res.setHeader('Content-Type', getMimeFromExt(fullPath));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(fullPath);
});

// Public settings endpoint
app.get('/api/settings/public', (_req, res) => {
  res.json(buildPublicSettings());
});

// ---- LOBBY GAMES CATALOG ----
const ALLOWED_GAME_CATEGORIES: GameCategory[] = ['Hot', 'Mini Games', 'Slot', 'Cards', 'Fishing'];
const ALLOWED_GAME_LAUNCH_TYPES: GameLaunchType[] = [
  'aviator',
  'aviator_x',
  'rocket',
  'garuda',
  'money_coming',
  'super_ace',
  'roulette',
  'up_down',
  'chicken_road',
  'fortune_gems',
  'live_sports',
  ...ARCADE_GAME_IDS,
  ...TRENDING_GAME_IDS,
  ...ULTRA_GAME_IDS,
  'url',
  'coming_soon',
];
const PROTECTED_BUILTIN_GAME_IDS = new Set([
  'game-aviator-main',
  'game-aviator-x-main',
  'game-rocket-main',
  'game-garuda-main',
  'game-money-coming-main',
  'game-super-ace-main',
  'game-roulette-main',
  'game-up-down-main',
  'game-chicken-road-main',
  'game-fortune-gems-main',
  'game-live-sports-main',
  ...ARCADE_BUILTIN_IDS,
  ...TRENDING_BUILTIN_IDS,
  ...ULTRA_BUILTIN_IDS,
]);
const ALLOWED_GAME_ACCENTS = ['#E5092F', '#F5B942', '#3B82F6', '#10B981', '#8B5CF6'];

function getSortedPublicGames(): LobbyGame[] {
  return (store.games || [])
    .filter((g) => g.enabled)
    .sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt));
}

function validateSafeGameUrl(raw: unknown): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

app.get('/api/games', (_req, res) => {
  res.json({ games: getSortedPublicGames() });
});

app.get('/api/admin/games', requireAdmin, (_req, res) => {
  const all = (store.games || []).sort(
    (a, b) => a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt)
  );
  res.json({ games: all });
});

app.post('/api/admin/games', requireAdmin, (req, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 40);
  const provider = String(req.body?.provider || 'AEROPULSE').trim().toUpperCase().slice(0, 18) || 'AEROPULSE';
  const rawCategory = String(req.body?.category || 'Hot');
  const rawLaunchType = String(req.body?.launchType || 'aviator');
  const rawAccent = String(req.body?.accentColor || '#E5092F');
  const isHot = Boolean(req.body?.isHot);
  const coverImage = typeof req.body?.coverImage === 'string' ? req.body.coverImage : '';

  if (title.length < 2) {
    return res.status(400).json({ error: 'Enter a game name (at least 2 characters).' });
  }
  if (!ALLOWED_GAME_CATEGORIES.includes(rawCategory as GameCategory)) {
    return res.status(400).json({ error: 'Select a valid category.' });
  }
  if (!ALLOWED_GAME_LAUNCH_TYPES.includes(rawLaunchType as GameLaunchType)) {
    return res.status(400).json({ error: 'Select a valid launch action.' });
  }

  let launchUrl: string | undefined;
  if (rawLaunchType === 'url') {
    const safeUrl = validateSafeGameUrl(req.body?.launchUrl);
    if (!safeUrl) {
      return res.status(400).json({ error: 'Enter a valid http:// or https:// game URL.' });
    }
    launchUrl = safeUrl;
  }

  let coverUrl: string | undefined;
  if (coverImage && coverImage.startsWith('data:image/')) {
    try {
      const saved = saveValidatedImageDataUrl(coverImage, GAMES_UPLOAD_DIR, 'game');
      coverUrl = `/api/media/games/${saved.filename}`;
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid cover image.',
      });
    }
  }

  if (!Array.isArray(store.games)) store.games = createDefaultGames();
  const accentColor = ALLOWED_GAME_ACCENTS.includes(rawAccent) ? rawAccent : '#E5092F';

  const newGame: LobbyGame = {
    id: `game-${crypto.randomUUID()}`,
    title,
    provider,
    category: rawCategory as GameCategory,
    isHot,
    launchType: rawLaunchType as GameLaunchType,
    launchUrl,
    coverUrl,
    accentColor,
    sortOrder: store.games.length,
    enabled: true,
    createdAt: new Date().toISOString(),
  };

  store.games.push(newGame);
  scheduleSave();
  broadcast('games:updated', { games: getSortedPublicGames() });

  res.status(201).json({ game: newGame, games: store.games });
});

app.post('/api/admin/games/:id/toggle', requireAdmin, (req, res) => {
  if (!Array.isArray(store.games)) store.games = createDefaultGames();
  const game = store.games.find((g) => g.id === req.params.id);
  if (!game) return res.status(404).json({ error: 'Game not found.' });

  if (typeof req.body?.enabled === 'boolean') {
    game.enabled = req.body.enabled;
    // Keep server gameControls enabled flag synced for built-in games
    if (
      store.gameControls &&
      (game.launchType === 'aviator_x' ||
        game.launchType === 'rocket' ||
        game.launchType === 'garuda' ||
        game.launchType === 'money_coming' ||
        game.launchType === 'super_ace' ||
        game.launchType === 'roulette' ||
        game.launchType === 'up_down' ||
        game.launchType === 'chicken_road' ||
        game.launchType === 'fortune_gems' ||
        game.launchType === 'live_sports')
    ) {
      store.gameControls[game.launchType].enabled = req.body.enabled;
    } else if (
      store.arcadeControls &&
      (ARCADE_GAME_IDS as string[]).includes(game.launchType)
    ) {
      store.arcadeControls[game.launchType as ArcadeGameId].enabled = req.body.enabled;
    } else if (
      store.trendingControls &&
      (TRENDING_GAME_IDS as string[]).includes(game.launchType)
    ) {
      store.trendingControls[game.launchType as TrendingGameId].enabled = req.body.enabled;
    } else if (
      store.ultraControls &&
      (ULTRA_GAME_IDS as string[]).includes(game.launchType)
    ) {
      store.ultraControls[game.launchType as UltraGameId].enabled = req.body.enabled;
    }
  }
  if (typeof req.body?.isHot === 'boolean') {
    game.isHot = req.body.isHot;
  }

  scheduleSave();
  broadcast('games:updated', { games: getSortedPublicGames() });
  res.json({
    game,
    games: [...store.games].sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt)),
  });
});

app.post('/api/admin/games/reorder', requireAdmin, (req: AuthedRequest, res) => {
  if (!Array.isArray(store.games)) store.games = createDefaultGames();
  const orderedIds = Array.isArray(req.body?.orderedIds)
    ? req.body.orderedIds.map((id: unknown) => String(id))
    : null;
  if (!orderedIds || orderedIds.length === 0) {
    return res.status(400).json({ error: 'orderedIds array is required.' });
  }

  const byId = new Map(store.games.map((g) => [g.id, g]));
  const seen = new Set<string>();
  const reordered: LobbyGame[] = [];

  for (const id of orderedIds) {
    const g = byId.get(id);
    if (g && !seen.has(id)) {
      reordered.push(g);
      seen.add(id);
    }
  }
  const leftovers = [...store.games]
    .filter((g) => !seen.has(g.id))
    .sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt));
  const finalOrder = [...reordered, ...leftovers];

  finalOrder.forEach((g, idx) => {
    g.sortOrder = idx;
  });
  store.games = finalOrder;

  addSecurityLog(
    'GAME_SETTINGS',
    'Reordered Home Lobby game cards',
    req.currentUser!.email || 'admin',
    getClientIp(req)
  );
  scheduleSave();
  broadcast('games:updated', { games: getSortedPublicGames() });
  res.json({ games: finalOrder });
});

app.delete('/api/admin/games/:id', requireAdmin, (req: AuthedRequest, res) => {
  if (!Array.isArray(store.games)) store.games = createDefaultGames();
  const idx = store.games.findIndex((g) => g.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Game not found.' });
  const [removed] = store.games.splice(idx, 1);

  if (PROTECTED_BUILTIN_GAME_IDS.has(removed.id)) {
    if (!Array.isArray(store.deletedGameIds)) store.deletedGameIds = [];
    if (!store.deletedGameIds.includes(removed.id)) {
      store.deletedGameIds.push(removed.id);
    }
  }

  // Also disable matching engine control so direct play routes stop accepting bets
  const lt = removed.launchType;
  if (store.gameControls && lt in store.gameControls) {
    const gc = (store.gameControls as unknown as Record<string, { enabled: boolean }>)[lt];
    if (gc) gc.enabled = false;
  }
  if (store.arcadeControls && lt in store.arcadeControls) {
    const ac = (store.arcadeControls as Record<string, { enabled: boolean }>)[lt];
    if (ac) ac.enabled = false;
  }
  if (store.trendingControls && lt in store.trendingControls) {
    const tc = (store.trendingControls as Record<string, { enabled: boolean }>)[lt];
    if (tc) tc.enabled = false;
  }
  if (store.ultraControls && lt in store.ultraControls) {
    const uc = (store.ultraControls as Record<string, { enabled: boolean }>)[lt];
    if (uc) uc.enabled = false;
  }

  store.games.sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt));
  store.games.forEach((g, i) => {
    g.sortOrder = i;
  });

  removeGameCoverByUrl(removed.coverUrl);
  addSecurityLog(
    'GAME_SETTINGS',
    `Permanently deleted game "${removed.title}" (${removed.id})`,
    req.currentUser?.email || 'admin',
    getClientIp(req)
  );
  scheduleSave();
  broadcast('games:updated', { games: getSortedPublicGames() });
  res.json({ ok: true, deletedId: removed.id, games: store.games });
});

// ============================================================
// SERVER-AUTHORITATIVE EXTRA CRASH GAME CONTROLS & STATS
// ============================================================
function getGameControls(): AllGamesControlConfig {
  if (!store.gameControls) store.gameControls = createDefaultGameControls();
  return store.gameControls;
}

function recordMiniGameRound(
  gameId: MiniGameId,
  gameTitle: string,
  user: StoredUser,
  betAmount: number,
  multiplier: number,
  winAmount: number,
  detail: string
) {
  if (!store.miniGameStats) store.miniGameStats = createDefaultMiniGameStats();
  if (!Array.isArray(store.miniGameRounds)) store.miniGameRounds = [];
  const s = store.miniGameStats[gameId];
  s.rounds += 1;
  s.totalBets = roundTwo(s.totalBets + betAmount);
  s.totalPayouts = roundTwo(s.totalPayouts + winAmount);

  store.miniGameRounds.unshift({
    id: `mg-${crypto.randomUUID().slice(0, 12)}`,
    gameId,
    gameTitle,
    userId: user.id,
    userName: user.name,
    betAmount: roundTwo(betAmount),
    multiplier: roundTwo(multiplier),
    winAmount: roundTwo(winAmount),
    outcome: winAmount > 0 ? 'win' : 'loss',
    detail: detail.slice(0, 80),
    createdAt: new Date().toISOString(),
  });
  if (store.miniGameRounds.length > 120) {
    store.miniGameRounds = store.miniGameRounds.slice(0, 120);
  }
  scheduleSave();
}



// ============================================================
// INDEPENDENT EXTRA CRASH GAMES: AVIATOR X & STAR ROCKET
// ============================================================
interface ExtraCrashRuntime {
  gameId: CrashGameId;
  title: string;
  roundId: string;
  roundNumber: number;
  phase: FlightPhase;
  multiplier: number;
  elapsedMs: number;
  countdownMs: number;
  phaseStartedAt: number;
  targetCrashPoint: number | null;
  controlSource: ControlSource;
  lastControlSource: ControlSource;
  activeBets: ActiveBet[];
}

function getExtraCrashConfig(gid: CrashGameId): ExtraCrashControlConfig {
  return getGameControls()[gid];
}

function ensureExtraCrashStore() {
  if (!store.extraCrashHistory) store.extraCrashHistory = { aviator_x: [], rocket: [] };
  if (!store.extraCrashRoundNumbers) store.extraCrashRoundNumbers = { aviator_x: 2001, rocket: 3001 };
}

function createExtraCrashRuntime(gameId: CrashGameId, title: string, startNum: number): ExtraCrashRuntime {
  return {
    gameId,
    title,
    roundId: `${gameId}-${Date.now()}`,
    roundNumber: startNum,
    phase: 'WAITING',
    multiplier: 1.0,
    elapsedMs: 0,
    countdownMs: 6000,
    phaseStartedAt: Date.now(),
    targetCrashPoint: null,
    controlSource: 'auto',
    lastControlSource: 'auto',
    activeBets: [],
  };
}

const extraCrashEngines: Record<CrashGameId, ExtraCrashRuntime> = {
  aviator_x: createExtraCrashRuntime(
    'aviator_x',
    'Aviator X',
    store.extraCrashRoundNumbers?.aviator_x || 2001
  ),
  rocket: createExtraCrashRuntime(
    'rocket',
    'Star Rocket',
    store.extraCrashRoundNumbers?.rocket || 3001
  ),
};

function buildExtraCrashSnapshot(gid: CrashGameId, forAdmin = false) {
  ensureExtraCrashStore();
  const engine = extraCrashEngines[gid];
  const cfg = getExtraCrashConfig(gid);
  const hist = store.extraCrashHistory![gid] || [];
  const recentMultipliers = forAdmin
    ? hist.slice(0, 20)
    : hist.slice(0, 20).map(({ controlSource: _cs, ...rest }) => rest);

  return {
    roundId: engine.roundId,
    roundNumber: engine.roundNumber,
    phase: engine.phase,
    multiplier: roundTwo(engine.multiplier),
    elapsedMs: engine.elapsedMs,
    countdownMs: Math.max(0, engine.countdownMs),
    crashPoint: engine.phase === 'CRASHED' ? roundTwo(engine.multiplier) : null,
    ...(forAdmin
      ? {
          lastControlSource: engine.lastControlSource,
          flightMode: cfg.flightMode,
        }
      : {}),
    activeBets: engine.activeBets,
    recentMultipliers,
    onlinePlayers: getConnectedPlayerCount(),
    flightSpeed: cfg.flightSpeed,
  };
}

function broadcastExtraCrashSnapshot(gid: CrashGameId, type: 'crash:state' | 'crash:phase') {
  if (!wss) return;
  const adminMsg = JSON.stringify({
    type,
    payload: { gameId: gid, snapshot: buildExtraCrashSnapshot(gid, true) },
  });
  const publicMsg = JSON.stringify({
    type,
    payload: { gameId: gid, snapshot: buildExtraCrashSnapshot(gid, false) },
  });
  for (const client of wss.clients) {
    const c = client as WsClient;
    if (c.readyState === WebSocket.OPEN) {
      c.send(c.role === 'admin' ? adminMsg : publicMsg);
    }
  }
}

function beginExtraWaiting(gid: CrashGameId) {
  ensureExtraCrashStore();
  const engine = extraCrashEngines[gid];
  const cfg = getExtraCrashConfig(gid);
  engine.roundId = `${gid}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
  engine.roundNumber = store.extraCrashRoundNumbers![gid];
  engine.phase = 'WAITING';
  engine.multiplier = 1.0;
  engine.elapsedMs = 0;
  engine.countdownMs = Math.max(3, cfg.waitingSeconds) * 1000;
  engine.phaseStartedAt = Date.now();
  engine.targetCrashPoint = null;
  engine.controlSource = 'auto';
  engine.activeBets = [];
  broadcastExtraCrashSnapshot(gid, 'crash:phase');
}

function beginExtraFlying(gid: CrashGameId) {
  ensureExtraCrashStore();
  const engine = extraCrashEngines[gid];
  const cfg = getExtraCrashConfig(gid);
  const hist = store.extraCrashHistory![gid] || [];
  if (engine.phase === 'CRASHED' || hist.some((r) => r.id === engine.roundId)) {
    engine.roundId = `${gid}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    engine.roundNumber = store.extraCrashRoundNumbers![gid];
    engine.activeBets = [];
  }
  engine.phase = 'FLYING';
  engine.multiplier = 1.0;
  engine.elapsedMs = 0;
  engine.countdownMs = 0;
  engine.phaseStartedAt = Date.now();

  if (cfg.nextCrashTarget && cfg.nextCrashTarget >= 1.01) {
    engine.targetCrashPoint = roundTwo(Math.min(cfg.maxMultiplier, cfg.nextCrashTarget));
    engine.controlSource = 'manual_target';
    if (cfg.flightMode === 'auto') {
      cfg.nextCrashTarget = null;
      scheduleSave();
    }
  } else if (cfg.flightMode === 'free' || cfg.flightMode === 'manual') {
    engine.targetCrashPoint = null;
    engine.controlSource = 'free_stop';
  } else {
    engine.targetCrashPoint = Math.min(cfg.maxMultiplier, generateAutoCrashPoint());
    engine.controlSource = 'auto';
  }
  broadcastExtraCrashSnapshot(gid, 'crash:phase');
}

function processExtraAutoCashouts(gid: CrashGameId, currentMult: number) {
  const engine = extraCrashEngines[gid];
  let changed = false;
  for (const bet of engine.activeBets) {
    if (bet.status === 'active' && bet.autoCashout && currentMult >= bet.autoCashout) {
      const cashMult = roundTwo(bet.autoCashout);
      const winAmount = roundTwo(bet.amount * cashMult);
      bet.status = 'cashed_out';
      bet.cashoutMultiplier = cashMult;
      bet.winAmount = winAmount;
      const user = store.users.find((u) => u.id === bet.userId);
      if (user) {
        user.balance = roundTwo(user.balance + winAmount);
        notifyUserBalance(user.id);
        recordMiniGameRound(
          gid,
          engine.title,
          user,
          bet.amount,
          cashMult,
          winAmount,
          `Auto cashout @ ${cashMult}x`
        );
      }
      changed = true;
    }
  }
  if (changed) {
    scheduleSave();
    broadcast('crash:bets', { gameId: gid, activeBets: engine.activeBets });
  }
}

function triggerExtraCrash(gid: CrashGameId, forcedMultiplier?: number, overrideSource?: ControlSource) {
  ensureExtraCrashStore();
  const engine = extraCrashEngines[gid];
  if (engine.phase !== 'FLYING') return;

  const finalMultiplier = roundTwo(Math.max(1.0, forcedMultiplier ?? engine.multiplier));
  const source: ControlSource = overrideSource ?? engine.controlSource;
  engine.phase = 'CRASHED';
  engine.multiplier = finalMultiplier;
  engine.lastControlSource = source;
  engine.phaseStartedAt = Date.now();

  let totalBets = 0;
  let totalPayouts = 0;
  for (const bet of engine.activeBets) {
    totalBets += bet.amount;
    if (bet.status === 'active') {
      bet.status = 'lost';
      const user = store.users.find((u) => u.id === bet.userId);
      if (user) {
        recordMiniGameRound(
          gid,
          engine.title,
          user,
          bet.amount,
          0,
          0,
          `Crashed @ ${finalMultiplier}x`
        );
      }
    } else if (bet.status === 'cashed_out' && bet.winAmount) {
      totalPayouts += bet.winAmount;
    }
  }

  const record: RoundHistoryItem = {
    id: engine.roundId,
    roundNumber: engine.roundNumber,
    crashPoint: finalMultiplier,
    controlSource: source,
    totalBets: roundTwo(totalBets),
    totalPayouts: roundTwo(totalPayouts),
    betCount: engine.activeBets.length,
    endedAt: new Date().toISOString(),
  };

  store.extraCrashHistory![gid].unshift(record);
  if (store.extraCrashHistory![gid].length > 40) {
    store.extraCrashHistory![gid] = store.extraCrashHistory![gid].slice(0, 40);
  }
  store.extraCrashRoundNumbers![gid] = engine.roundNumber + 1;
  scheduleSave();
  broadcastExtraCrashSnapshot(gid, 'crash:phase');
}

// Independent 50ms tick loop for Aviator X & Star Rocket
setInterval(() => {
  const now = Date.now();
  (['aviator_x', 'rocket'] as CrashGameId[]).forEach((gid) => {
    const engine = extraCrashEngines[gid];
    const cfg = getExtraCrashConfig(gid);
    const elapsed = now - engine.phaseStartedAt;

    if (engine.phase === 'WAITING') {
      const totalWait = Math.max(3, cfg.waitingSeconds) * 1000;
      engine.countdownMs = Math.max(0, totalWait - elapsed);
      if (engine.countdownMs <= 0) {
        beginExtraFlying(gid);
      } else if (elapsed % 100 < 55) {
        broadcast('crash:tick', {
          gameId: gid,
          phase: engine.phase,
          multiplier: 1.0,
          elapsedMs: 0,
          countdownMs: engine.countdownMs,
          onlinePlayers: getConnectedPlayerCount(),
        });
      }
    } else if (engine.phase === 'FLYING') {
      engine.elapsedMs = elapsed;
      const seconds = elapsed / 1000;
      const speedFactor = Math.max(0.4, Math.min(2.5, cfg.flightSpeed || 1));
      // Star Rocket climbs slightly punchier than Aviator X for distinct feel
      const curveBase = gid === 'rocket' ? 0.095 : 0.088;
      const computed = Math.exp(curveBase * speedFactor * Math.pow(seconds, 1.06));
      const nextMult = Math.min(cfg.maxMultiplier, roundTwo(Math.max(1.0, computed)));

      if (engine.targetCrashPoint !== null && nextMult >= engine.targetCrashPoint) {
        processExtraAutoCashouts(gid, engine.targetCrashPoint);
        triggerExtraCrash(gid, engine.targetCrashPoint, engine.controlSource);
        return;
      }

      if (nextMult >= cfg.maxMultiplier) {
        processExtraAutoCashouts(gid, cfg.maxMultiplier);
        triggerExtraCrash(gid, cfg.maxMultiplier, 'auto');
        return;
      }

      engine.multiplier = nextMult;
      processExtraAutoCashouts(gid, nextMult);

      broadcast('crash:tick', {
        gameId: gid,
        phase: engine.phase,
        multiplier: engine.multiplier,
        elapsedMs: engine.elapsedMs,
        countdownMs: 0,
        onlinePlayers: getConnectedPlayerCount(),
      });
    } else if (engine.phase === 'CRASHED') {
      if (elapsed >= 3400) {
        beginExtraWaiting(gid);
      }
    }
  });
}, 50);

function parseCrashGameId(raw: string): CrashGameId | null {
  if (raw === 'aviator_x' || raw === 'rocket') return raw;
  return null;
}

app.get('/api/crash/:gameId/state', (req, res) => {
  const gid = parseCrashGameId(req.params.gameId);
  if (!gid) return res.status(400).json({ error: 'Invalid crash game.' });
  const cfg = getExtraCrashConfig(gid);
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const user = getUserByToken(token);
  res.json({
    snapshot: buildExtraCrashSnapshot(gid, user?.role === 'admin'),
    limits: {
      enabled: cfg.enabled,
      minBet: cfg.minBet,
      maxBet: cfg.maxBet,
      waitingSeconds: cfg.waitingSeconds,
      flightSpeed: cfg.flightSpeed,
    },
  });
});

app.post('/api/crash/:gameId/bet', requireAuth, (req: AuthedRequest, res) => {
  const gid = parseCrashGameId(req.params.gameId);
  if (!gid) return res.status(400).json({ error: 'Invalid crash game.' });
  const engine = extraCrashEngines[gid];
  const cfg = getExtraCrashConfig(gid);
  if (!cfg.enabled) {
    return res.status(403).json({ error: `${engine.title} is currently turned off by Admin.` });
  }
  if (engine.phase !== 'WAITING') {
    return res.status(400).json({ error: 'Betting is closed while the round is in flight.' });
  }
  const user = req.currentUser!;
  const slot: 1 | 2 = req.body?.slot === 2 ? 2 : 1;
  const amount = roundTwo(Number(req.body?.amount));
  const rawAuto = req.body?.autoCashout;
  const autoCashout =
    rawAuto !== null && rawAuto !== undefined && rawAuto !== '' && Number(rawAuto) >= 1.1
      ? roundTwo(Number(rawAuto))
      : null;

  if (!Number.isFinite(amount) || amount < cfg.minBet || amount > cfg.maxBet) {
    return res.status(400).json({ error: `Bet must be between ${cfg.minBet} and ${cfg.maxBet} PKR.` });
  }
  if (engine.activeBets.some((b) => b.userId === user.id && b.slot === slot)) {
    return res.status(400).json({ error: `You already have a bet on Slot ${slot}.` });
  }
  if (user.balance < amount) {
    return res.status(400).json({ error: 'Insufficient balance. Deposit via JazzCash or EasyPaisa.' });
  }

  user.balance = roundTwo(user.balance - amount);
  const bet: ActiveBet = {
    id: `cb-${crypto.randomUUID().slice(0, 10)}`,
    userId: user.id,
    userName: user.name,
    slot,
    amount,
    autoCashout,
    status: 'active',
    placedAt: new Date().toISOString(),
  };
  engine.activeBets.push(bet);
  scheduleSave();
  notifyUserBalance(user.id);
  broadcast('crash:bets', { gameId: gid, activeBets: engine.activeBets });
  res.json({ bet, balance: roundTwo(user.balance) });
});

app.post('/api/crash/:gameId/cancel', requireAuth, (req: AuthedRequest, res) => {
  const gid = parseCrashGameId(req.params.gameId);
  if (!gid) return res.status(400).json({ error: 'Invalid crash game.' });
  const engine = extraCrashEngines[gid];
  if (engine.phase !== 'WAITING') {
    return res.status(400).json({ error: 'Cannot cancel after launch.' });
  }
  const user = req.currentUser!;
  const slot: 1 | 2 = req.body?.slot === 2 ? 2 : 1;
  const idx = engine.activeBets.findIndex((b) => b.userId === user.id && b.slot === slot && b.status === 'active');
  if (idx === -1) return res.status(404).json({ error: 'No active bet found for that slot.' });
  const [removed] = engine.activeBets.splice(idx, 1);
  user.balance = roundTwo(user.balance + removed.amount);
  scheduleSave();
  notifyUserBalance(user.id);
  broadcast('crash:bets', { gameId: gid, activeBets: engine.activeBets });
  res.json({ refunded: removed.amount, balance: roundTwo(user.balance) });
});

app.post('/api/crash/:gameId/cashout', requireAuth, (req: AuthedRequest, res) => {
  const gid = parseCrashGameId(req.params.gameId);
  if (!gid) return res.status(400).json({ error: 'Invalid crash game.' });
  const engine = extraCrashEngines[gid];
  if (engine.phase !== 'FLYING') {
    return res.status(400).json({ error: 'Round is not in flight.' });
  }
  const user = req.currentUser!;
  const slot: 1 | 2 = req.body?.slot === 2 ? 2 : 1;
  const bet = engine.activeBets.find((b) => b.userId === user.id && b.slot === slot && b.status === 'active');
  if (!bet) return res.status(404).json({ error: 'No active bet to cash out.' });

  const mult = roundTwo(engine.multiplier);
  const winAmount = roundTwo(bet.amount * mult);
  bet.status = 'cashed_out';
  bet.cashoutMultiplier = mult;
  bet.winAmount = winAmount;
  user.balance = roundTwo(user.balance + winAmount);
  scheduleSave();
  notifyUserBalance(user.id);
  recordMiniGameRound(gid, engine.title, user, bet.amount, mult, winAmount, `Cashed out @ ${mult}x`);
  broadcast('crash:bets', { gameId: gid, activeBets: engine.activeBets });
  res.json({ multiplier: mult, winAmount, balance: roundTwo(user.balance) });
});

app.post('/api/admin/crash/:gameId/start', requireAdmin, (req, res) => {
  const gid = parseCrashGameId(req.params.gameId);
  if (!gid) return res.status(400).json({ error: 'Invalid crash game.' });
  if (extraCrashEngines[gid].phase !== 'FLYING') {
    beginExtraFlying(gid);
  }
  res.json({ ok: true, snapshot: buildExtraCrashSnapshot(gid, true) });
});

app.post('/api/admin/crash/:gameId/stop', requireAdmin, (req, res) => {
  const gid = parseCrashGameId(req.params.gameId);
  if (!gid) return res.status(400).json({ error: 'Invalid crash game.' });
  const engine = extraCrashEngines[gid];
  if (engine.phase !== 'FLYING') {
    return res.status(400).json({ error: `${engine.title} is not currently flying.` });
  }
  const source: ControlSource = getExtraCrashConfig(gid).flightMode === 'free' ? 'free_stop' : 'force_stop';
  triggerExtraCrash(gid, engine.multiplier, source);
  res.json({ ok: true, crashPoint: engine.multiplier });
});

app.post('/api/admin/crash/:gameId/target', requireAdmin, (req, res) => {
  const gid = parseCrashGameId(req.params.gameId);
  if (!gid) return res.status(400).json({ error: 'Invalid crash game.' });
  const engine = extraCrashEngines[gid];
  const cfg = getExtraCrashConfig(gid);
  const raw = req.body?.target;
  if (raw === null || raw === '' || raw === undefined) {
    cfg.nextCrashTarget = null;
    if (engine.phase === 'FLYING') {
      engine.targetCrashPoint = null;
      engine.controlSource = 'free_stop';
    }
    scheduleSave();
    return res.json({ ok: true, nextCrashTarget: null });
  }
  const target = roundTwo(Number(raw));
  if (!Number.isFinite(target) || target < 1.01 || target > 1000) {
    return res.status(400).json({ error: 'Target must be between 1.01x and 1000x.' });
  }
  cfg.nextCrashTarget = target;
  if (engine.phase === 'FLYING' && target > engine.multiplier) {
    engine.targetCrashPoint = target;
    engine.controlSource = 'manual_target';
  }
  scheduleSave();
  res.json({ ok: true, nextCrashTarget: target });
});

// ============================================================
// FORTUNE GARUDA 500 — SERVER-AUTHORITATIVE 3x3 + NUDGE SLOT
// ============================================================
const GARUDA_PAYLINES: Array<Array<[number, number]>> = [
  [[0, 1], [1, 1], [2, 1]], // middle row
  [[0, 0], [1, 0], [2, 0]], // top row
  [[0, 2], [1, 2], [2, 2]], // bottom row
  [[0, 0], [1, 1], [2, 2]], // diag TL -> BR
  [[0, 2], [1, 1], [2, 0]], // diag BL -> TR
];

const GARUDA_PAYTABLE: Record<Exclude<GarudaSymbol, 'nudge'>, number> = {
  J: 0.6,
  Q: 0.8,
  K: 1.0,
  A: 1.4,
  emerald: 2.4,
  sapphire: 3.2,
  ruby: 4.4,
  wild: 8.0,
};

const GARUDA_REEL_POOL: Exclude<GarudaSymbol, 'nudge'>[] = [
  'J', 'J', 'J', 'J',
  'Q', 'Q', 'Q', 'Q',
  'K', 'K', 'K',
  'A', 'A', 'A',
  'emerald', 'emerald',
  'sapphire', 'sapphire',
  'ruby',
];

const GARUDA_MULT_WHEEL = [1, 2, 3, 5, 10, 15, 20, 25, 50, 100, 500];

function pickRandom<T>(arr: readonly T[]): T {
  return arr[crypto.randomInt(0, arr.length)];
}

function getGarudaConfig(): GarudaControlConfig {
  const controls = getGameControls();
  if (!controls.garuda) {
    controls.garuda = createDefaultGameControls().garuda;
  }
  return controls.garuda;
}

function pickWeightedGarudaMult(maxMult: number, boost = false): number {
  const weights: Array<{ m: number; w: number }> = [
    { m: 1, w: boost ? 16 : 34 },
    { m: 2, w: boost ? 22 : 28 },
    { m: 3, w: boost ? 20 : 18 },
    { m: 5, w: boost ? 16 : 10 },
    { m: 10, w: boost ? 12 : 5 },
    { m: 15, w: boost ? 6 : 2.5 },
    { m: 20, w: boost ? 3.5 : 1.2 },
    { m: 25, w: boost ? 2.5 : 0.7 },
    { m: 50, w: boost ? 1.3 : 0.35 },
    { m: 100, w: boost ? 0.5 : 0.15 },
    { m: 500, w: boost ? 0.2 : 0.05 },
  ].filter((x) => x.m <= maxMult);
  if (weights.length === 0) return 1;
  const totalW = weights.reduce((s, x) => s + x.w, 0);
  let r = (crypto.randomInt(0, 1_000_000) / 1_000_000) * totalW;
  for (const item of weights) {
    r -= item.w;
    if (r <= 0) return item.m;
  }
  return weights[0].m;
}

function buildGarudaReelWindow(centerMult: number, maxMult: number): number[] {
  const allowed = GARUDA_MULT_WHEEL.filter((m) => m <= maxMult);
  const pickNeighbor = () => pickRandom(allowed.length > 0 ? allowed : [1]);
  return [pickNeighbor(), pickNeighbor(), centerMult, pickNeighbor(), pickNeighbor()];
}

function evaluateGarudaLines(grid: GarudaSymbol[][], baseBet: number) {
  const winningLines: Array<{
    lineIndex: number;
    symbol: Exclude<GarudaSymbol, 'nudge'>;
    cells: Array<[number, number]>;
    basePayout: number;
    lineMultiplier: number;
  }> = [];

  GARUDA_PAYLINES.forEach((line, lineIndex) => {
    const syms = line.map(([c, r]) => grid[c][r]);
    if (syms.some((s) => s === 'nudge')) return;
    const nonWild = syms.filter((s) => s !== 'wild') as Exclude<GarudaSymbol, 'nudge' | 'wild'>[];
    let matched: Exclude<GarudaSymbol, 'nudge'> | null = null;
    if (nonWild.length === 0) {
      matched = 'wild';
    } else if (nonWild.every((s) => s === nonWild[0])) {
      matched = nonWild[0];
    }
    if (matched) {
      const lineMultiplier = GARUDA_PAYTABLE[matched];
      winningLines.push({
        lineIndex,
        symbol: matched,
        cells: line,
        basePayout: roundTwo(baseBet * lineMultiplier),
        lineMultiplier,
      });
    }
  });

  return winningLines;
}

function generateGarudaLosingGrid(): GarudaSymbol[][] {
  for (let attempt = 0; attempt < 30; attempt++) {
    const grid: GarudaSymbol[][] = [0, 1, 2].map(() => [
      pickRandom(GARUDA_REEL_POOL),
      pickRandom(GARUDA_REEL_POOL),
      pickRandom(GARUDA_REEL_POOL),
    ]);
    if (evaluateGarudaLines(grid, 1).length === 0) {
      return grid;
    }
  }
  // Guaranteed non-winning fallback pattern
  return [
    ['J', 'Q', 'K'],
    ['A', 'emerald', 'sapphire'],
    ['ruby', 'J', 'Q'],
  ];
}

function generateGarudaWinningGrid(bigWin: boolean): GarudaSymbol[][] {
  const grid: GarudaSymbol[][] = [
    ['J', 'Q', 'K'],
    ['A', 'emerald', 'sapphire'],
    ['ruby', 'J', 'Q'],
  ];
  const symPool: Exclude<GarudaSymbol, 'nudge'>[] = bigWin
    ? ['emerald', 'sapphire', 'ruby', 'wild']
    : ['J', 'Q', 'K', 'A', 'emerald', 'sapphire'];
  const chosen = pickRandom(symPool);
  const lineCount = bigWin ? (crypto.randomInt(0, 10) < 6 ? 2 : 3) : 1;
  const lineOrder = [...Array(GARUDA_PAYLINES.length).keys()].sort(() => crypto.randomInt(-1, 2));
  const pickedLines = lineOrder.slice(0, lineCount);

  pickedLines.forEach((li) => {
    const line = GARUDA_PAYLINES[li];
    line.forEach(([c, r], idx) => {
      // Occasional Garuda WILD substitution for authentic flair
      if (chosen !== 'wild' && idx === 1 && crypto.randomInt(0, 100) < (bigWin ? 50 : 22)) {
        grid[c][r] = 'wild';
      } else {
        grid[c][r] = chosen;
      }
    });
  });

  // Sprinkle non-breaking random symbols on remaining cells
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 3; r++) {
      const partOfPicked = pickedLines.some((li) =>
        GARUDA_PAYLINES[li].some(([lc, lr]) => lc === c && lr === r)
      );
      if (!partOfPicked) {
        grid[c][r] = pickRandom(GARUDA_REEL_POOL);
      }
    }
  }
  return grid;
}

app.get('/api/games/garuda/state', (_req, res) => {
  const cfg = getGarudaConfig();
  const recentRounds = (store.miniGameRounds || [])
    .filter((r) => r.gameId === 'garuda')
    .slice(0, 15)
    .map(({ userId: _u, ...rest }) => rest);
  // IMPORTANT: Never expose winChancePercent, nudgeChancePercent, or forceNextOutcome to players
  res.json({
    enabled: cfg.enabled,
    minBet: cfg.minBet,
    maxBet: cfg.maxBet,
    maxMultiplier: cfg.maxMultiplier,
    recentRounds,
  });
});

app.post('/api/games/garuda/spin', requireAuth, (req: AuthedRequest, res) => {
  const cfg = getGarudaConfig();
  if (!cfg.enabled) {
    return res.status(403).json({ error: 'Fortune Garuda 500 is currently turned off by Admin.' });
  }
  const user = req.currentUser!;
  const rawBet = Number(req.body?.bet);
  const extraBet = Boolean(req.body?.extraBet);
  const baseBet = roundTwo(rawBet);

  if (!Number.isFinite(baseBet) || baseBet < cfg.minBet || baseBet > cfg.maxBet) {
    return res.status(400).json({
      error: `Bet must be between Rs ${cfg.minBet.toFixed(2)} and Rs ${cfg.maxBet.toLocaleString('en-PK')}.`,
    });
  }

  const totalCharge = extraBet ? roundTwo(baseBet * 1.5) : baseBet;
  if (user.balance < totalCharge) {
    return res.status(400).json({
      error: 'Insufficient balance. Deposit via JazzCash or EasyPaisa.',
    });
  }

  user.balance = roundTwo(user.balance - totalCharge);

  // Consume one-shot Admin forced outcome strictly server-side
  const forced: GarudaForcedOutcome = cfg.forceNextOutcome || 'auto';
  if (forced !== 'auto') {
    cfg.forceNextOutcome = 'auto';
  }

  const effectiveWinChance = Math.min(92, Math.max(5, cfg.winChancePercent + (extraBet ? 6 : 0)));
  const effectiveNudgeChance = Math.min(90, Math.max(0, cfg.nudgeChancePercent + (extraBet ? 18 : 0)));

  let shouldWin = false;
  let shouldBigWin = false;
  let shouldNudge = false;

  if (forced === 'loss') {
    shouldWin = false;
    shouldNudge = false;
  } else if (forced === 'win') {
    shouldWin = true;
    shouldNudge = false;
  } else if (forced === 'big_win') {
    shouldWin = true;
    shouldBigWin = true;
    shouldNudge = true;
  } else if (forced === 'nudge') {
    shouldWin = true;
    shouldNudge = true;
  } else {
    const roll = crypto.randomInt(0, 10000) / 100;
    shouldWin = roll < effectiveWinChance;
    if (shouldWin) {
      const nudgeRoll = crypto.randomInt(0, 10000) / 100;
      shouldNudge = nudgeRoll < effectiveNudgeChance;
      shouldBigWin = shouldNudge && crypto.randomInt(0, 100) < 35;
    }
  }

  let grid: GarudaSymbol[][];
  const nudgeCounts: Array<{ col: number; row: number; count: number }> = [];

  if (!shouldWin) {
    grid = generateGarudaLosingGrid();
    // Occasional teaser EX NUDGE symbol on a losing spin (authentic feel!)
    if (crypto.randomInt(0, 100) < (extraBet ? 22 : 12)) {
      const col = crypto.randomInt(0, 3);
      const row = crypto.randomInt(0, 3);
      grid[col][row] = 'nudge';
      nudgeCounts.push({ col, row, count: pickRandom([3, 5, 10, 50]) });
    }
  } else {
    grid = generateGarudaWinningGrid(shouldBigWin);
  }

  let winningLines = evaluateGarudaLines(grid, baseBet);
  // Guarantee non-zero lines if win was forced
  if (shouldWin && winningLines.length === 0) {
    grid[0][1] = 'emerald';
    grid[1][1] = 'wild';
    grid[2][1] = 'emerald';
    winningLines = evaluateGarudaLines(grid, baseBet);
  }

  const baseWin = roundTwo(winningLines.reduce((sum, l) => sum + l.basePayout, 0));
  const nudgeSteps: Array<{
    step: number;
    addedMultiplier: number;
    runningTotal: number;
    reelWindow: number[];
  }> = [];

  let totalMultiplier = 1;
  let initialCenterMult = 1;

  if (shouldWin && shouldNudge) {
    // Place an EX NUDGE emblem onto a non-winning cell so player sees the trigger clearly
    const occupied = new Set<string>();
    winningLines.forEach((wl) => wl.cells.forEach(([c, r]) => occupied.add(`${c}-${r}`)));
    const freeCells: Array<[number, number]> = [];
    for (let c = 0; c < 3; c++) {
      for (let r = 0; r < 3; r++) {
        if (!occupied.has(`${c}-${r}`)) freeCells.push([c, r]);
      }
    }
    const stepCount = shouldBigWin ? pickRandom([5, 6, 8]) : pickRandom([3, 4, 5]);
    if (freeCells.length > 0) {
      const [nc, nr] = pickRandom(freeCells);
      grid[nc][nr] = 'nudge';
      nudgeCounts.push({ col: nc, row: nr, count: stepCount });
    }

    let running = 0;
    for (let s = 1; s <= stepCount; s++) {
      const added = pickWeightedGarudaMult(cfg.maxMultiplier, shouldBigWin);
      const cappedAdd = running + added > cfg.maxMultiplier ? Math.max(0, cfg.maxMultiplier - running) : added;
      if (cappedAdd <= 0) break;
      running += cappedAdd;
      const winWindow = buildGarudaReelWindow(cappedAdd, cfg.maxMultiplier);
      if (s === 1) initialCenterMult = cappedAdd;
      nudgeSteps.push({
        step: s,
        addedMultiplier: cappedAdd,
        runningTotal: running,
        reelWindow: winWindow,
      });
    }
    totalMultiplier = Math.max(1, Math.min(cfg.maxMultiplier, running));
  } else if (shouldWin) {
    const picked = pickWeightedGarudaMult(Math.min(cfg.maxMultiplier, 15), false);
    initialCenterMult = picked;
    totalMultiplier = picked;
  } else {
    initialCenterMult = pickWeightedGarudaMult(cfg.maxMultiplier, false);
    totalMultiplier = 0;
  }

  const maxAllowedWin = roundTwo(baseBet * cfg.maxMultiplier);
  const rawWin = shouldWin ? roundTwo(baseWin * totalMultiplier) : 0;
  const winAmount = shouldWin ? Math.min(maxAllowedWin, rawWin) : 0;

  if (winAmount > 0) {
    user.balance = roundTwo(user.balance + winAmount);
  }

  const winRatio = baseBet > 0 ? winAmount / baseBet : 0;
  let winTier: 'none' | 'normal' | 'big' | 'mega' | 'grand' = 'none';
  if (winAmount > 0) {
    if (winRatio >= 60) winTier = 'grand';
    else if (winRatio >= 20) winTier = 'mega';
    else if (winRatio >= 8) winTier = 'big';
    else winTier = 'normal';
  }

  const reelWindow =
    nudgeSteps.length > 0
      ? nudgeSteps[nudgeSteps.length - 1].reelWindow
      : buildGarudaReelWindow(initialCenterMult, cfg.maxMultiplier);

  const detail = shouldWin
    ? `${winningLines.length} line(s) · ${totalMultiplier}x${nudgeSteps.length > 0 ? ` · ${nudgeSteps.length} nudges` : ''}`
    : 'No match';

  recordMiniGameRound(
    'garuda',
    'Fortune Garuda 500',
    user,
    totalCharge,
    shouldWin ? totalMultiplier : 0,
    winAmount,
    detail
  );
  notifyUserBalance(user.id);
  scheduleSave();

  res.json({
    spinId: `gd-${crypto.randomUUID().slice(0, 10)}`,
    grid,
    nudgeCounts,
    reelWindow,
    nudgeSteps,
    winningLines,
    baseBet,
    extraBet,
    totalCharge,
    baseWin,
    totalMultiplier: shouldWin ? totalMultiplier : 0,
    winAmount,
    winTier,
    balance: roundTwo(user.balance),
    createdAt: new Date().toISOString(),
  });
});

// ============================================================
// MONEY COMING — SERVER-AUTHORITATIVE DIGIT REELS + WHEEL SLOT
// ============================================================
const MC_WHEEL_SEGMENTS = [5, 10, 20, 50, 10, 100, 15, 200];

const MC_SMALL_WINS: Array<[MoneyComingDigit, MoneyComingDigit, MoneyComingDigit]> = [
  ['', '', '1'],
  ['', '', '5'],
  ['', '1', '0'],
  ['', '5', '0'],
  ['1', '0', ''],
  ['1', '', '5'],
];

const MC_MID_WINS: Array<[MoneyComingDigit, MoneyComingDigit, MoneyComingDigit]> = [
  ['1', '0', '0'],
  ['1', '5', '0'],
  ['5', '0', ''],
  ['1', '0', '5'],
  ['5', '0', '0'],
];

const MC_BIG_WINS: Array<[MoneyComingDigit, MoneyComingDigit, MoneyComingDigit]> = [
  ['5', '0', '5'],
  ['10', '0', '0'],
  ['10', '1', '0'],
  ['5', '5', '0'],
  ['10', '0', '5'],
];

const MC_TIER1_WINS: Array<[MoneyComingDigit, MoneyComingDigit, MoneyComingDigit]> = [
  ['', '', '5'],
  ['', '1', '0'],
  ['', '5', '0'],
  ['', '1', '5'],
  ['', '10', '0'],
];

function getMoneyComingConfig(): MoneyComingControlConfig {
  const controls = getGameControls();
  if (!controls.money_coming) {
    controls.money_coming = createDefaultGameControls().money_coming;
  }
  return controls.money_coming;
}

function parseMoneyComingDigits(reels: [MoneyComingDigit, MoneyComingDigit, MoneyComingDigit]): number {
  const str = `${reels[0]}${reels[1]}${reels[2]}`;
  if (!str) return 0;
  const n = parseInt(str, 10);
  return Number.isFinite(n) ? n : 0;
}

function buildMoneyComingLosingReels(unlockedTier: 1 | 2 | 3): [MoneyComingDigit, MoneyComingDigit, MoneyComingDigit] {
  const patterns: Array<[MoneyComingDigit, MoneyComingDigit, MoneyComingDigit]> =
    unlockedTier === 1
      ? [
          ['', '', '0'],
          ['', '0', '00'],
          ['', '0', ''],
          ['', '', ''],
          ['', '00', '0'],
        ]
      : [
          ['0', '', '0'],
          ['', '00', ''],
          ['0', '0', ''],
          ['', '', '00'],
          ['0', '', ''],
        ];
  return pickRandom(patterns);
}

app.get('/api/games/money-coming/state', (_req, res) => {
  const cfg = getMoneyComingConfig();
  const recentRounds = (store.miniGameRounds || [])
    .filter((r) => r.gameId === 'money_coming')
    .slice(0, 15)
    .map(({ userId: _u, ...rest }) => rest);
  // IMPORTANT: Never expose winChancePercent, specialChancePercent, or forceNextOutcome to players
  res.json({
    enabled: cfg.enabled,
    minBet: cfg.minBet,
    maxBet: cfg.maxBet,
    maxMultiplier: cfg.maxMultiplier,
    wheelSegments: MC_WHEEL_SEGMENTS,
    recentRounds,
  });
});

app.post('/api/games/money-coming/spin', requireAuth, (req: AuthedRequest, res) => {
  const cfg = getMoneyComingConfig();
  if (!cfg.enabled) {
    return res.status(403).json({ error: 'Money Coming is currently turned off by Admin.' });
  }
  const user = req.currentUser!;
  const bet = roundTwo(Number(req.body?.bet));

  if (!Number.isFinite(bet) || bet < cfg.minBet || bet > cfg.maxBet) {
    return res.status(400).json({
      error: `Bet must be between Rs ${cfg.minBet} and Rs ${cfg.maxBet.toLocaleString('en-PK')}.`,
    });
  }
  if (user.balance < bet) {
    return res.status(400).json({
      error: 'Insufficient balance. Deposit via JazzCash or EasyPaisa.',
    });
  }

  user.balance = roundTwo(user.balance - bet);

  // Progressive Lock-Unlock Tiers matching the video & user request
  const unlockedTier: 1 | 2 | 3 = bet >= 50 ? 3 : bet >= 10 ? 2 : 1;

  // Consume one-shot Admin forced outcome strictly server-side
  const forced: MoneyComingForcedOutcome = cfg.forceNextOutcome || 'auto';
  if (forced !== 'auto') {
    cfg.forceNextOutcome = 'auto';
  }

  let shouldWin = false;
  let wantBig = false;
  let wantRespin = false;
  let wantWheel = false;

  if (forced === 'loss') {
    shouldWin = false;
  } else if (forced === 'win') {
    shouldWin = true;
  } else if (forced === 'big_win') {
    shouldWin = true;
    wantBig = true;
  } else if (forced === 'respin') {
    shouldWin = true;
    wantRespin = true;
  } else if (forced === 'wheel') {
    shouldWin = true;
    wantWheel = unlockedTier === 3;
    if (!wantWheel) wantBig = true;
  } else {
    const roll = crypto.randomInt(0, 10000) / 100;
    shouldWin = roll < cfg.winChancePercent;
    if (shouldWin) {
      const sRoll = crypto.randomInt(0, 10000) / 100;
      if (sRoll < cfg.specialChancePercent) {
        const pick = crypto.randomInt(0, 100);
        if (unlockedTier === 3 && pick < 22) wantWheel = true;
        else if (unlockedTier === 3 && pick < 45) wantRespin = true;
        else if (pick < 72) wantBig = true;
      }
    }
  }

  let reels: [MoneyComingDigit, MoneyComingDigit, MoneyComingDigit] = buildMoneyComingLosingReels(unlockedTier);
  let special: MoneyComingSpecial = 'none';
  let specialMultiplier = 1;
  let respinReels: [MoneyComingDigit, MoneyComingDigit, MoneyComingDigit] | null = null;
  let respinBaseWin = 0;
  let wheelTriggered = false;
  let wheelLandedIndex: number | null = null;
  let wheelMultiplier = 0;
  let wheelWin = 0;

  // Convert displayed digits cleanly to PKR scaled to bet (so Rs 100 shows exact face value like 505 -> 505.00 PKR!)
  const betScale = bet / 100;

  if (shouldWin) {
    if (unlockedTier === 1) {
      reels = pickRandom(MC_TIER1_WINS);
    } else if (wantBig) {
      reels = pickRandom(MC_BIG_WINS);
    } else if (crypto.randomInt(0, 100) < 42) {
      reels = pickRandom(MC_MID_WINS);
    } else {
      reels = pickRandom(MC_SMALL_WINS);
    }

    if (wantWheel && unlockedTier === 3) {
      special = 'scatter';
      wheelTriggered = true;
      // Weight wheel segments fairly so huge 100x/200x are rarer unless admin forces wheel
      const wIdx =
        forced === 'wheel'
          ? pickRandom([2, 3, 5, 7])
          : pickRandom([0, 0, 0, 1, 1, 2, 2, 3, 4, 6]);
      wheelLandedIndex = wIdx;
      wheelMultiplier = Math.min(cfg.maxMultiplier, MC_WHEEL_SEGMENTS[wIdx]);
      wheelWin = roundTwo(bet * wheelMultiplier);
    } else if (wantRespin && unlockedTier === 3) {
      special = 'respin';
      respinReels = crypto.randomInt(0, 100) < 40 ? pickRandom(MC_BIG_WINS) : pickRandom(MC_MID_WINS);
      respinBaseWin = roundTwo(parseMoneyComingDigits(respinReels) * betScale);
    } else {
      const mRoll = crypto.randomInt(0, 100);
      if (unlockedTier >= 2 && (wantBig || mRoll < 18)) {
        special = '10x';
        specialMultiplier = 10;
      } else if (mRoll < 48) {
        special = '5x';
        specialMultiplier = 5;
      } else if (mRoll < 86 || wantBig) {
        special = '2x';
        specialMultiplier = 2;
      }
    }
  } else {
    // Teaser special reel on some losing spins
    if (crypto.randomInt(0, 100) < 35) {
      const teaserPool: MoneyComingSpecial[] =
        unlockedTier === 3
          ? ['2x', '5x', '10x', 'scatter', 'respin']
          : unlockedTier === 2
          ? ['2x', '5x', '10x']
          : ['2x', '5x'];
      special = pickRandom(teaserPool);
    }
  }

  const rawDigits = parseMoneyComingDigits(reels);
  const baseWin = shouldWin ? roundTwo(rawDigits * betScale) : 0;
  const rawTotalWin = shouldWin
    ? roundTwo(baseWin * specialMultiplier + respinBaseWin + wheelWin)
    : 0;
  const maxAllowedWin = roundTwo(bet * cfg.maxMultiplier);
  const winAmount = Math.min(maxAllowedWin, rawTotalWin);

  if (winAmount > 0) {
    user.balance = roundTwo(user.balance + winAmount);
  }

  const ratio = bet > 0 ? winAmount / bet : 0;
  let winTier: 'none' | 'normal' | 'big' | 'mega' | 'jackpot' = 'none';
  if (wheelTriggered) winTier = 'jackpot';
  else if (ratio >= 25) winTier = 'mega';
  else if (ratio >= 6) winTier = 'big';
  else if (winAmount > 0) winTier = 'normal';

  const detail = shouldWin
    ? `${reels.join('') || '0'} · ${
        wheelTriggered
          ? `WHEEL ${wheelMultiplier}x`
          : special === 'respin'
          ? 'RESPIN ALL'
          : special !== 'none'
          ? special
          : '1x'
      }`
    : `No match (Tier ${unlockedTier})`;

  recordMiniGameRound(
    'money_coming',
    'Money Coming',
    user,
    bet,
    bet > 0 && winAmount > 0 ? roundTwo(winAmount / bet) : 0,
    winAmount,
    detail
  );
  notifyUserBalance(user.id);
  scheduleSave();

  res.json({
    spinId: `mc-${crypto.randomUUID().slice(0, 10)}`,
    reels,
    special,
    respinReels,
    respinBaseWin,
    wheelTriggered,
    wheelSegments: MC_WHEEL_SEGMENTS,
    wheelLandedIndex,
    wheelMultiplier,
    wheelWin,
    rawDigits,
    baseWin,
    specialMultiplier,
    winAmount,
    bet,
    unlockedTier,
    winTier,
    balance: roundTwo(user.balance),
    createdAt: new Date().toISOString(),
  });
});

// ---- SUPER ACE 5x4 CASCADING CARD SLOT ENGINE ----
const SA_COLS = 5;
const SA_ROWS = 4;
const SA_BASE_SYMBOLS: Array<Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'>> = [
  'club',
  'diamond',
  'heart',
  'spade',
  'J',
  'Q',
  'K',
  'A',
];
const SA_WEIGHTED_POOL: Array<Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'>> = [
  'club', 'club', 'club', 'club',
  'diamond', 'diamond', 'diamond', 'diamond',
  'heart', 'heart', 'heart',
  'spade', 'spade', 'spade',
  'J', 'J', 'J',
  'Q', 'Q',
  'K', 'K',
  'A',
];
// Payout ratio per winning way (multiplied by bet, then elimination multiplier)
const SA_PAYTABLE: Record<
  Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'>,
  Record<3 | 4 | 5, number>
> = {
  club: { 3: 0.05, 4: 0.15, 5: 0.45 },
  diamond: { 3: 0.05, 4: 0.15, 5: 0.45 },
  heart: { 3: 0.1, 4: 0.25, 5: 0.7 },
  spade: { 3: 0.1, 4: 0.25, 5: 0.7 },
  J: { 3: 0.18, 4: 0.55, 5: 1.4 },
  Q: { 3: 0.25, 4: 0.75, 5: 2.0 },
  K: { 3: 0.35, 4: 1.0, 5: 2.6 },
  A: { 3: 0.45, 4: 1.4, 5: 3.5 },
};
const SA_BASE_MULTS = [1, 2, 3, 5];
const SA_FREE_MULTS = [2, 4, 6, 10];

function getSuperAceConfig(): SuperAceControlConfig {
  const controls = getGameControls();
  if (!controls.super_ace) {
    controls.super_ace = createDefaultGameControls().super_ace;
  }
  return controls.super_ace;
}

function getSuperAceSession(userId: string): SuperAceFreeSession {
  if (!store.superAceSessions) store.superAceSessions = {};
  if (!store.superAceSessions[userId]) {
    store.superAceSessions[userId] = { remaining: 0, bet: 100, totalWin: 0 };
  }
  return store.superAceSessions[userId];
}

let saCellSeq = 1;
function makeSaCell(symbol: SuperAceSymbol, golden = false, flippedFromGold = false): SuperAceCell {
  saCellSeq = (saCellSeq + 1) % 1000000;
  return {
    id: `sa-${Date.now().toString(36)}-${saCellSeq}`,
    symbol,
    golden:
      golden &&
      symbol !== 'wild' &&
      symbol !== 'super_wild' &&
      symbol !== 'scatter',
    flippedFromGold: flippedFromGold || undefined,
  };
}

function cloneSaGrid(grid: SuperAceCell[][]): SuperAceCell[][] {
  return grid.map((col) => col.map((cell) => ({ ...cell })));
}

function randomSaNormalSymbol(): Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'> {
  return SA_WEIGHTED_POOL[Math.floor(Math.random() * SA_WEIGHTED_POOL.length)];
}

function buildRandomSaGrid(goldenChance: number, allowScatter: boolean): SuperAceCell[][] {
  const grid: SuperAceCell[][] = [];
  for (let c = 0; c < SA_COLS; c++) {
    const col: SuperAceCell[] = [];
    for (let r = 0; r < SA_ROWS; r++) {
      let sym: SuperAceSymbol = randomSaNormalSymbol();
      if (allowScatter && Math.random() < 0.015) sym = 'scatter';
      const isMidCol = c >= 1 && c <= 3;
      const golden = sym !== 'scatter' && isMidCol && Math.random() * 100 < goldenChance;
      col.push(makeSaCell(sym, golden));
    }
    grid.push(col);
  }
  return grid;
}

function countScatters(grid: SuperAceCell[][]): number {
  let count = 0;
  for (let c = 0; c < SA_COLS; c++) {
    for (let r = 0; r < SA_ROWS; r++) {
      if (grid[c][r].symbol === 'scatter') count++;
    }
  }
  return count;
}

function evaluateSaWins(grid: SuperAceCell[][], bet: number, multiplier: number): SuperAceComboWin[] {
  const wins: SuperAceComboWin[] = [];
  for (const sym of SA_BASE_SYMBOLS) {
    const colMatches: number[][] = [];
    for (let c = 0; c < SA_COLS; c++) {
      const rows: number[] = [];
      for (let r = 0; r < SA_ROWS; r++) {
        const s = grid[c][r].symbol;
        if (s === sym || s === 'wild' || s === 'super_wild') {
          rows.push(r);
        }
      }
      if (rows.length > 0) {
        colMatches.push(rows);
      } else {
        break;
      }
    }
    const reelsCount = colMatches.length;
    if (reelsCount >= 3) {
      const ways = colMatches.reduce((acc, arr) => acc * arr.length, 1);
      const baseRatio = SA_PAYTABLE[sym][reelsCount as 3 | 4 | 5];
      const amount = roundTwo(bet * baseRatio * ways * multiplier);
      const cells: Array<[number, number]> = [];
      colMatches.forEach((rows, c) => rows.forEach((r) => cells.push([c, r])));
      wins.push({ symbol: sym, reelsCount, ways, amount, cells });
    }
  }
  return wins;
}

function forceNoInitialWin(grid: SuperAceCell[][]) {
  // Break column 2 matches against columns 0 and 1 so initial grid has zero 3-of-a-kind wins
  const c0Syms = new Set(grid[0].map((x) => x.symbol));
  const c1Syms = new Set(grid[1].map((x) => x.symbol));
  const blocked = new Set<SuperAceSymbol>();
  for (const s of c0Syms) {
    if (c1Syms.has(s) || s === 'wild' || s === 'super_wild') blocked.add(s);
  }
  for (const s of c1Syms) {
    if (s === 'wild' || s === 'super_wild') {
      c0Syms.forEach((x) => blocked.add(x));
    }
  }
  for (let r = 0; r < SA_ROWS; r++) {
    const cell = grid[2][r];
    if (
      cell.symbol !== 'scatter' &&
      (blocked.has(cell.symbol) || cell.symbol === 'wild' || cell.symbol === 'super_wild')
    ) {
      const alt = SA_BASE_SYMBOLS.find((s) => !blocked.has(s) && !c0Syms.has(s)) || 'club';
      grid[2][r] = makeSaCell(alt, false);
    }
  }
}

function ensureWinningPattern(
  grid: SuperAceCell[][],
  sym: Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'>,
  reelsCount: 3 | 4 | 5,
  withGoldenOnMiddle: boolean,
  stackRows: number
) {
  for (let c = 0; c < reelsCount; c++) {
    const usedRows = new Set<number>();
    const count = c < 3 ? Math.max(1, Math.min(SA_ROWS, stackRows)) : Math.max(1, Math.min(2, stackRows));
    for (let k = 0; k < count; k++) {
      let r = Math.floor(Math.random() * SA_ROWS);
      let tries = 0;
      while (usedRows.has(r) && tries < 10) {
        r = (r + 1) % SA_ROWS;
        tries++;
      }
      usedRows.add(r);
      const isGold = withGoldenOnMiddle && c >= 1 && c <= 3 && k === 0;
      grid[c][r] = makeSaCell(sym, isGold);
    }
  }
}

function placeScatters(grid: SuperAceCell[][], needed: number) {
  let current = countScatters(grid);
  const cols = [0, 1, 2, 3, 4];
  let safety = 0;
  while (current < needed && safety < 40) {
    safety++;
    const c = cols[current % cols.length];
    const r = Math.floor(Math.random() * SA_ROWS);
    if (grid[c][r].symbol !== 'scatter') {
      grid[c][r] = makeSaCell('scatter', false);
      current++;
    }
  }
}

function simulateSuperAceCascades(
  startGrid: SuperAceCell[][],
  bet: number,
  isFreeSpin: boolean,
  goldenChance: number,
  maxWinCap: number,
  allowSuperWildBias: boolean
): { cascades: SuperAceCascadeStep[]; totalWin: number } {
  const multLadder = isFreeSpin ? SA_FREE_MULTS : SA_BASE_MULTS;
  const cascades: SuperAceCascadeStep[] = [];
  let workGrid = cloneSaGrid(startGrid);
  let totalWin = 0;
  const MAX_STEPS = 8;

  for (let step = 0; step < MAX_STEPS; step++) {
    const mult = multLadder[Math.min(step, multLadder.length - 1)];
    const wins = evaluateSaWins(workGrid, bet, mult);
    if (wins.length === 0) break;

    const rawStepWin = roundTwo(wins.reduce((acc, w) => acc + w.amount, 0));
    const allowedRemaining = Math.max(0, roundTwo(maxWinCap - totalWin));
    const stepWin = Math.min(rawStepWin, allowedRemaining);
    totalWin = roundTwo(totalWin + stepWin);

    const winKeySet = new Set<string>();
    for (const w of wins) {
      for (const [c, r] of w.cells) winKeySet.add(`${c}:${r}`);
    }

    const eliminatedCells: Array<[number, number]> = [];
    const flippedToWild: Array<[number, number]> = [];
    const superWildSpawned: Array<[number, number]> = [];

    const nextGrid = cloneSaGrid(workGrid);

    for (const key of winKeySet) {
      const [cStr, rStr] = key.split(':');
      const c = Number(cStr);
      const r = Number(rStr);
      const cell = workGrid[c][r];
      if (cell.golden && cell.symbol !== 'wild' && cell.symbol !== 'super_wild') {
        const makeSuper = allowSuperWildBias
          ? step === 0 && flippedToWild.length === 0
          : Math.random() < 0.22;
        nextGrid[c][r] = makeSaCell(makeSuper ? 'super_wild' : 'wild', false, true);
        flippedToWild.push([c, r]);
        if (makeSuper) superWildSpawned.push([c, r]);
      } else {
        eliminatedCells.push([c, r]);
      }
    }

    // Super Wild duplicates into 1-2 nearby normal cards on nextGrid
    for (const [sc, sr] of superWildSpawned) {
      let extras = 0;
      const offsets: Array<[number, number]> = [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ];
      for (const [dc, dr] of offsets) {
        if (extras >= 2) break;
        const nc = sc + dc;
        const nr = sr + dr;
        if (nc >= 0 && nc < SA_COLS && nr >= 0 && nr < SA_ROWS) {
          const target = nextGrid[nc][nr];
          if (
            target.symbol !== 'scatter' &&
            target.symbol !== 'wild' &&
            target.symbol !== 'super_wild' &&
            !winKeySet.has(`${nc}:${nr}`)
          ) {
            nextGrid[nc][nr] = makeSaCell('wild', false, true);
            flippedToWild.push([nc, nr]);
            extras++;
          }
        }
      }
    }

    const elimSet = new Set(eliminatedCells.map(([c, r]) => `${c}:${r}`));

    // Gravity drop + refill from top per column
    const refilled: SuperAceCell[][] = [];
    for (let c = 0; c < SA_COLS; c++) {
      const survivors: SuperAceCell[] = [];
      for (let r = SA_ROWS - 1; r >= 0; r--) {
        if (!elimSet.has(`${c}:${r}`)) {
          survivors.unshift(nextGrid[c][r]);
        }
      }
      const missing = SA_ROWS - survivors.length;
      const newTop: SuperAceCell[] = [];
      for (let k = 0; k < missing; k++) {
        const sym = randomSaNormalSymbol();
        const isMid = c >= 1 && c <= 3;
        const golden = isMid && Math.random() * 100 < goldenChance * 0.7;
        newTop.push(makeSaCell(sym, golden));
      }
      refilled.push([...newTop, ...survivors]);
    }

    cascades.push({
      stepIndex: step,
      multiplier: mult,
      wins,
      eliminatedCells,
      flippedToWild,
      superWildSpawned,
      stepWin,
      afterGrid: cloneSaGrid(refilled),
    });

    workGrid = refilled;
    if (totalWin >= maxWinCap) break;
  }

  return { cascades, totalWin };
}

app.get('/api/games/super-ace/state', requireAuth, (req: AuthedRequest, res) => {
  const cfg = getSuperAceConfig();
  const sess = getSuperAceSession(req.currentUser!.id);
  const recent = (store.miniGameRounds || [])
    .filter((r) => r.gameId === 'super_ace')
    .slice(0, 12);
  res.json({
    enabled: cfg.enabled,
    minBet: cfg.minBet,
    maxBet: cfg.maxBet,
    maxMultiplier: cfg.maxMultiplier,
    buyBonusEnabled: cfg.buyBonusEnabled,
    buyBonusPriceMultiplier: cfg.buyBonusPriceMultiplier,
    freeSpinsRemaining: sess.remaining,
    freeSpinBet: sess.bet,
    freeGameTotalWin: roundTwo(sess.totalWin),
    recent,
  });
});

app.post('/api/games/super-ace/spin', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const cfg = getSuperAceConfig();
  if (!cfg.enabled) {
    return res.status(400).json({ error: 'Super Ace is temporarily disabled by Admin.' });
  }

  const sess = getSuperAceSession(user.id);
  const wantsBuyBonus = Boolean(req.body?.buyBonus);
  const isFreeSpin = !wantsBuyBonus && sess.remaining > 0;

  let bet = roundTwo(Number(req.body?.bet));
  if (isFreeSpin) {
    bet = sess.bet;
  } else {
    if (!Number.isFinite(bet) || bet < cfg.minBet || bet > cfg.maxBet) {
      return res.status(400).json({
        error: `Bet must be between Rs ${cfg.minBet} and Rs ${cfg.maxBet}.`,
      });
    }
  }

  let charged = 0;
  if (wantsBuyBonus) {
    if (sess.remaining > 0) {
      return res.status(400).json({ error: 'Finish your active Free Spins first.' });
    }
    if (!cfg.buyBonusEnabled) {
      return res.status(400).json({ error: 'Buy Bonus is currently turned off by Admin.' });
    }
    charged = roundTwo(bet * cfg.buyBonusPriceMultiplier);
  } else if (!isFreeSpin) {
    charged = bet;
  }

  if (charged > 0 && user.balance < charged) {
    return res.status(400).json({
      error: wantsBuyBonus
        ? `Insufficient balance. Buy Bonus costs Rs ${charged.toLocaleString('en-PK')}.`
        : 'Insufficient balance. Please deposit to play.',
    });
  }

  if (charged > 0) {
    user.balance = roundTwo(user.balance - charged);
  }
  if (isFreeSpin) {
    sess.remaining = Math.max(0, sess.remaining - 1);
  }

  const forced: SuperAceForcedOutcome = cfg.forceNextOutcome || 'auto';
  if (forced !== 'auto' && !isFreeSpin && !wantsBuyBonus) {
    cfg.forceNextOutcome = 'auto';
  }

  const grid = buildRandomSaGrid(cfg.goldenCardPercent, !wantsBuyBonus);
  let allowSuperWildBias = false;

  if (wantsBuyBonus || forced === 'free_spins') {
    placeScatters(grid, 3);
    // Optional small winning teaser on trigger spin
    if (Math.random() < 0.4) {
      ensureWinningPattern(grid, 'heart', 3, true, 1);
      placeScatters(grid, 3);
    }
  } else if (forced === 'loss') {
    forceNoInitialWin(grid);
  } else if (forced === 'big_combo') {
    const highSym: Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'> =
      Math.random() < 0.5 ? 'A' : 'K';
    ensureWinningPattern(grid, highSym, 5, true, 2);
    allowSuperWildBias = true;
  } else if (forced === 'golden_wild') {
    const midSym: Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'> =
      Math.random() < 0.5 ? 'Q' : 'J';
    ensureWinningPattern(grid, midSym, 4, true, 2);
    allowSuperWildBias = true;
  } else if (forced === 'win') {
    const sym: Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'> =
      SA_BASE_SYMBOLS[Math.floor(Math.random() * SA_BASE_SYMBOLS.length)];
    ensureWinningPattern(grid, sym, 3, Math.random() < 0.6, 1);
  } else {
    // Organic RNG obeying admin win% & scatter%
    const effectiveWinChance = isFreeSpin
      ? Math.min(88, cfg.winChancePercent + 16)
      : cfg.winChancePercent;
    const rollWin = Math.random() * 100 < effectiveWinChance;
    if (!isFreeSpin && Math.random() * 100 < cfg.scatterChancePercent * 0.45) {
      placeScatters(grid, 3);
    } else if (rollWin) {
      const tierRoll = Math.random();
      if (tierRoll < 0.14) {
        const hi: Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'> =
          Math.random() < 0.5 ? 'A' : 'K';
        ensureWinningPattern(grid, hi, Math.random() < 0.4 ? 5 : 4, true, 2);
        allowSuperWildBias = Math.random() < 0.6;
      } else if (tierRoll < 0.45) {
        const mid: Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'> =
          (['spade', 'heart', 'J', 'Q'] as const)[Math.floor(Math.random() * 4)];
        ensureWinningPattern(grid, mid, Math.random() < 0.5 ? 4 : 3, true, Math.random() < 0.5 ? 2 : 1);
      } else {
        const lo: Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'> =
          (['club', 'diamond', 'heart', 'spade'] as const)[Math.floor(Math.random() * 4)];
        ensureWinningPattern(grid, lo, 3, Math.random() < 0.45, 1);
      }
    } else {
      forceNoInitialWin(grid);
    }
  }

  const maxAllowedWin = roundTwo(bet * cfg.maxMultiplier);
  const { cascades, totalWin } = simulateSuperAceCascades(
    grid,
    bet,
    isFreeSpin,
    cfg.goldenCardPercent,
    maxAllowedWin,
    allowSuperWildBias
  );

  // Check Scatters on final or initial grid
  const finalGrid = cascades.length > 0 ? cascades[cascades.length - 1].afterGrid : grid;
  const scatterCount = Math.max(countScatters(grid), countScatters(finalGrid));
  const scattersTriggered = wantsBuyBonus || scatterCount >= 3;
  let freeSpinsAwarded = 0;

  if (scattersTriggered) {
    if (isFreeSpin) {
      freeSpinsAwarded = 5;
      sess.remaining += 5;
    } else {
      freeSpinsAwarded = 10;
      sess.remaining = 10;
      sess.bet = bet;
      sess.totalWin = 0;
    }
  }

  if (totalWin > 0) {
    user.balance = roundTwo(user.balance + totalWin);
    if (isFreeSpin) {
      sess.totalWin = roundTwo(sess.totalWin + totalWin);
    }
  }

  const freeGameTotalWinSnapshot = roundTwo(sess.totalWin);
  const ratio = bet > 0 ? totalWin / bet : 0;
  let winTier: 'none' | 'normal' | 'big' | 'mega' | 'jackpot' = 'none';
  if (ratio >= 80) winTier = 'jackpot';
  else if (ratio >= 25) winTier = 'mega';
  else if (ratio >= 6) winTier = 'big';
  else if (totalWin > 0) winTier = 'normal';

  const detail = wantsBuyBonus
    ? `BUY BONUS · 10 Free Spins`
    : scattersTriggered
    ? `${isFreeSpin ? 'RETRIGGER +5' : 'SCATTER 10 FREE'} · ${cascades.length} combo`
    : cascades.length > 0
    ? `${isFreeSpin ? 'FREE ' : ''}${cascades.length} combo · max x${cascades[cascades.length - 1].multiplier}`
    : isFreeSpin
    ? 'FREE · No match'
    : 'No match';

  recordMiniGameRound(
    'super_ace',
    'Super Ace',
    user,
    charged,
    bet > 0 && totalWin > 0 ? roundTwo(totalWin / bet) : 0,
    totalWin,
    detail
  );
  notifyUserBalance(user.id);
  scheduleSave();

  res.json({
    spinId: `sa-${crypto.randomUUID().slice(0, 10)}`,
    bet,
    charged,
    buyBonus: wantsBuyBonus,
    isFreeSpin,
    initialGrid: grid,
    cascades,
    scatterCount,
    scattersTriggered,
    freeSpinsAwarded,
    freeSpinsRemaining: sess.remaining,
    freeGameTotalWin: freeGameTotalWinSnapshot,
    spinWin: totalWin,
    winTier,
    balance: roundTwo(user.balance),
    createdAt: new Date().toISOString(),
  });
});

// ---- EUROPEAN ROULETTE ENGINE ----
const ROULETTE_REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
function rouletteColor(num: number): 'red' | 'black' | 'green' {
  if (num === 0) return 'green';
  return ROULETTE_REDS.has(num) ? 'red' : 'black';
}
function getRouletteConfig(): RouletteControlConfig {
  const controls = getGameControls();
  if (!controls.roulette) controls.roulette = createDefaultGameControls().roulette;
  return controls.roulette;
}
function ensureRouletteHistory(): RouletteHistoryEntry[] {
  if (!Array.isArray(store.rouletteHistory) || store.rouletteHistory.length === 0) {
    const seed = [9, 21, 8, 7, 9, 33, 14, 21, 29, 10, 8];
    const now = Date.now();
    store.rouletteHistory = seed.map((n, idx) => ({
      number: n,
      color: rouletteColor(n),
      luckyMult: idx === 0 ? 150 : undefined,
      createdAt: new Date(now - (seed.length - idx) * 35000).toISOString(),
    }));
  }
  return store.rouletteHistory;
}
function isRouletteKeyValid(key: string): boolean {
  if (['red', 'black', 'even', 'odd', 'low', 'high', 'dozen:1', 'dozen:2', 'dozen:3', 'col:1', 'col:2', 'col:3'].includes(key)) {
    return true;
  }
  if (key.startsWith('n:')) {
    const n = Number(key.slice(2));
    return Number.isInteger(n) && n >= 0 && n <= 36;
  }
  return false;
}
function evaluateRoulettePayout(
  bets: Record<string, number>,
  landedNum: number,
  luckyNumber: number | null,
  luckyMult: number
): { winAmount: number; winningKeys: string[] } {
  const col = rouletteColor(landedNum);
  let total = 0;
  const winningKeys: string[] = [];

  for (const [key, amt] of Object.entries(bets)) {
    if (!Number.isFinite(amt) || amt <= 0) continue;
    let won = false;
    let mult = 0;

    if (key.startsWith('n:')) {
      if (Number(key.slice(2)) === landedNum) {
        won = true;
        mult = luckyNumber === landedNum && luckyMult > 36 ? luckyMult : 36; // 35:1 + stake
      }
    } else if (key === 'red' && col === 'red') {
      won = true;
      mult = 2;
    } else if (key === 'black' && col === 'black') {
      won = true;
      mult = 2;
    } else if (key === 'even' && landedNum > 0 && landedNum % 2 === 0) {
      won = true;
      mult = 2;
    } else if (key === 'odd' && landedNum > 0 && landedNum % 2 === 1) {
      won = true;
      mult = 2;
    } else if (key === 'low' && landedNum >= 1 && landedNum <= 18) {
      won = true;
      mult = 2;
    } else if (key === 'high' && landedNum >= 19 && landedNum <= 36) {
      won = true;
      mult = 2;
    } else if (key === 'dozen:1' && landedNum >= 1 && landedNum <= 12) {
      won = true;
      mult = 3;
    } else if (key === 'dozen:2' && landedNum >= 13 && landedNum <= 24) {
      won = true;
      mult = 3;
    } else if (key === 'dozen:3' && landedNum >= 25 && landedNum <= 36) {
      won = true;
      mult = 3;
    } else if (key === 'col:1' && landedNum > 0 && landedNum % 3 === 1) {
      won = true;
      mult = 3;
    } else if (key === 'col:2' && landedNum > 0 && landedNum % 3 === 2) {
      won = true;
      mult = 3;
    } else if (key === 'col:3' && landedNum > 0 && landedNum % 3 === 0) {
      won = true;
      mult = 3;
    }

    if (won) {
      winningKeys.push(key);
      total = roundTwo(total + amt * mult);
    }
  }
  return { winAmount: roundTwo(total), winningKeys };
}

app.get('/api/games/roulette/state', requireAuth, (_req, res) => {
  const cfg = getRouletteConfig();
  const history = ensureRouletteHistory().slice(0, 24);
  const recent = (store.miniGameRounds || []).filter((r) => r.gameId === 'roulette').slice(0, 12);
  res.json({
    enabled: cfg.enabled,
    minBet: cfg.minBet,
    maxBet: cfg.maxBet,
    maxTotalBet: cfg.maxTotalBet,
    history,
    recent,
  });
});

app.post('/api/games/roulette/spin', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const cfg = getRouletteConfig();
  if (!cfg.enabled) {
    return res.status(400).json({ error: 'European Roulette is temporarily disabled by Admin.' });
  }

  const rawBets = req.body?.bets;
  if (!rawBets || typeof rawBets !== 'object') {
    return res.status(400).json({ error: 'Place at least one chip on the table first.' });
  }

  const bets: Record<string, number> = {};
  let totalBet = 0;
  for (const [k, v] of Object.entries(rawBets as Record<string, unknown>)) {
    const amt = roundTwo(Number(v));
    if (!Number.isFinite(amt) || amt <= 0) continue;
    if (!isRouletteKeyValid(k)) {
      return res.status(400).json({ error: 'Invalid bet position.' });
    }
    if (amt < cfg.minBet || amt > cfg.maxBet) {
      return res.status(400).json({
        error: `Each spot must be between Rs ${cfg.minBet} and Rs ${cfg.maxBet}.`,
      });
    }
    bets[k] = amt;
    totalBet = roundTwo(totalBet + amt);
  }

  if (totalBet <= 0) {
    return res.status(400).json({ error: 'Place at least one chip on the table first.' });
  }
  if (totalBet > cfg.maxTotalBet) {
    return res.status(400).json({
      error: `Total bet exceeds limit of Rs ${cfg.maxTotalBet.toLocaleString('en-PK')}.`,
    });
  }
  if (user.balance < totalBet) {
    return res.status(400).json({ error: 'Insufficient balance. Please deposit to play.' });
  }

  user.balance = roundTwo(user.balance - totalBet);

  // Pick a lucky bonus number (visual + real bonus only on straight-up hit when not house_win)
  const luckyPool = [50, 100, 150];
  let luckyNumber: number | null = Math.random() < 0.35 ? Math.floor(Math.random() * 37) : null;
  const luckyMult = luckyNumber !== null ? luckyPool[Math.floor(Math.random() * luckyPool.length)] : 36;

  let landedNum: number;
  if (cfg.forceNextNumber !== null && cfg.forceNextNumber >= 0 && cfg.forceNextNumber <= 36) {
    landedNum = Math.floor(cfg.forceNextNumber);
    cfg.forceNextNumber = null;
  } else {
    const forced: RouletteForcedOutcome = cfg.forceNextOutcome || 'auto';
    if (forced !== 'auto') cfg.forceNextOutcome = 'auto';

    if (forced === 'green') {
      landedNum = 0;
    } else if (forced === 'red') {
      const reds = Array.from(ROULETTE_REDS);
      landedNum = reds[Math.floor(Math.random() * reds.length)];
    } else if (forced === 'black') {
      const blacks: number[] = [];
      for (let i = 1; i <= 36; i++) if (!ROULETTE_REDS.has(i)) blacks.push(i);
      landedNum = blacks[Math.floor(Math.random() * blacks.length)];
    } else if (forced === 'low') {
      landedNum = 1 + Math.floor(Math.random() * 18);
    } else if (forced === 'high') {
      landedNum = 19 + Math.floor(Math.random() * 18);
    } else if (forced === 'house_win') {
      luckyNumber = null;
      let bestPayout = Infinity;
      const candidates: number[] = [];
      for (let n = 0; n <= 36; n++) {
        const pay = evaluateRoulettePayout(bets, n, null, 36).winAmount;
        if (pay < bestPayout) {
          bestPayout = pay;
          candidates.length = 0;
          candidates.push(n);
        } else if (pay === bestPayout) {
          candidates.push(n);
        }
      }
      landedNum = candidates[Math.floor(Math.random() * candidates.length)];
    } else {
      landedNum = Math.floor(Math.random() * 37);
    }
  }

  // Keep lucky bonus realistic (never stack forced house_win with accidental bonus)
  const { winAmount, winningKeys } = evaluateRoulettePayout(bets, landedNum, luckyNumber, luckyMult);
  if (winAmount > 0) {
    user.balance = roundTwo(user.balance + winAmount);
  }

  const color = rouletteColor(landedNum);
  const hist = ensureRouletteHistory();
  const entry: RouletteHistoryEntry = {
    number: landedNum,
    color,
    luckyMult: luckyNumber === landedNum ? luckyMult : undefined,
    createdAt: new Date().toISOString(),
  };
  hist.unshift(entry);
  if (hist.length > 40) hist.length = 40;

  recordMiniGameRound(
    'roulette',
    'European Roulette',
    user,
    totalBet,
    totalBet > 0 && winAmount > 0 ? roundTwo(winAmount / totalBet) : 0,
    winAmount,
    `#${landedNum} (${color.toUpperCase()})${luckyNumber === landedNum ? ` · x${luckyMult}` : ''}`
  );
  notifyUserBalance(user.id);
  scheduleSave();

  res.json({
    spinId: `rl-${crypto.randomUUID().slice(0, 10)}`,
    number: landedNum,
    color,
    luckyNumber,
    luckyMult: luckyNumber !== null ? luckyMult : 36,
    bets,
    totalBet,
    winningKeys,
    winAmount,
    balance: roundTwo(user.balance),
    history: hist.slice(0, 24),
    createdAt: entry.createdAt,
  });
});

// ---- 7 UP 7 DOWN GLASS DOME DICE ENGINE ----
const UP_DOWN_EXACT_ODDS: Record<number, number> = {
  2: 26,
  3: 12,
  4: 8,
  5: 6,
  6: 5,
  7: 4,
  8: 5,
  9: 6,
  10: 8,
  11: 12,
  12: 26,
};
function upDownZone(sum: number): 'down' | 'seven' | 'up' {
  if (sum <= 6) return 'down';
  if (sum === 7) return 'seven';
  return 'up';
}
function getUpDownConfig(): UpDownControlConfig {
  const controls = getGameControls();
  if (!controls.up_down) controls.up_down = createDefaultGameControls().up_down;
  return controls.up_down;
}
function ensureUpDownHistory(): UpDownHistoryEntry[] {
  if (!Array.isArray(store.upDownHistory) || store.upDownHistory.length === 0) {
    const seed: Array<[number, number]> = [
      [2, 2], [5, 6], [4, 2], [3, 6], [2, 2], [5, 2], [6, 5], [1, 3], [5, 4], [2, 2], [3, 2], [6, 2],
    ];
    const now = Date.now();
    store.upDownHistory = seed.map(([d1, d2], idx) => {
      const s = d1 + d2;
      return {
        die1: d1,
        die2: d2,
        sum: s,
        zone: upDownZone(s),
        createdAt: new Date(now - (seed.length - idx) * 25000).toISOString(),
      };
    });
  }
  return store.upDownHistory;
}
function computeUpDownStats(hist: UpDownHistoryEntry[]) {
  const sample = hist.slice(0, 100);
  const totalCount = sample.length || 1;
  const downCount = sample.filter((h) => h.zone === 'down').length;
  const sevenCount = sample.filter((h) => h.zone === 'seven').length;
  const upCount = sample.filter((h) => h.zone === 'up').length;
  const downPct = Math.round((downCount / totalCount) * 100);
  const sevenPct = Math.round((sevenCount / totalCount) * 100);
  const upPct = Math.max(0, 100 - downPct - sevenPct);
  return { downPct, sevenPct, upPct, totalCount: sample.length };
}
function dicePairForSum(sum: number): [number, number] {
  const pairs: Array<[number, number]> = [];
  for (let d1 = 1; d1 <= 6; d1++) {
    const d2 = sum - d1;
    if (d2 >= 1 && d2 <= 6) pairs.push([d1, d2]);
  }
  return pairs[Math.floor(Math.random() * pairs.length)] || [3, 4];
}
function isUpDownKeyValid(key: string): boolean {
  if (key === 'down' || key === 'seven' || key === 'up') return true;
  if (key.startsWith('exact:')) {
    const n = Number(key.slice(6));
    return Number.isInteger(n) && n >= 2 && n <= 12;
  }
  return false;
}
function evaluateUpDownPayout(
  bets: Record<string, number>,
  sum: number
): { winAmount: number; winningKeys: string[] } {
  const zone = upDownZone(sum);
  let total = 0;
  const winningKeys: string[] = [];
  for (const [key, amt] of Object.entries(bets)) {
    if (!Number.isFinite(amt) || amt <= 0) continue;
    let won = false;
    let mult = 0;
    if (key === 'down' && zone === 'down') {
      won = true;
      mult = 2; // 1:1 + stake
    } else if (key === 'seven' && zone === 'seven') {
      won = true;
      mult = 5; // 1:4 + stake
    } else if (key === 'up' && zone === 'up') {
      won = true;
      mult = 2; // 1:1 + stake
    } else if (key.startsWith('exact:') && Number(key.slice(6)) === sum) {
      won = true;
      mult = (UP_DOWN_EXACT_ODDS[sum] || 4) + 1;
    }
    if (won) {
      winningKeys.push(key);
      total = roundTwo(total + amt * mult);
    }
  }
  return { winAmount: roundTwo(total), winningKeys };
}

app.get('/api/games/up-down/state', requireAuth, (_req, res) => {
  const cfg = getUpDownConfig();
  const history = ensureUpDownHistory().slice(0, 100);
  const recent = (store.miniGameRounds || []).filter((r) => r.gameId === 'up_down').slice(0, 12);
  res.json({
    enabled: cfg.enabled,
    minBet: cfg.minBet,
    maxBet: cfg.maxBet,
    maxTotalBet: cfg.maxTotalBet,
    history: history.slice(0, 30),
    stats: computeUpDownStats(history),
    recent,
  });
});

app.post('/api/games/up-down/roll', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const cfg = getUpDownConfig();
  if (!cfg.enabled) {
    return res.status(400).json({ error: '7 Up 7 Down is temporarily disabled by Admin.' });
  }

  const rawBets = req.body?.bets;
  if (!rawBets || typeof rawBets !== 'object') {
    return res.status(400).json({ error: 'Place at least one chip on the board first.' });
  }

  const bets: Record<string, number> = {};
  let totalBet = 0;
  for (const [k, v] of Object.entries(rawBets as Record<string, unknown>)) {
    const amt = roundTwo(Number(v));
    if (!Number.isFinite(amt) || amt <= 0) continue;
    if (!isUpDownKeyValid(k)) {
      return res.status(400).json({ error: 'Invalid bet zone.' });
    }
    if (amt < cfg.minBet || amt > cfg.maxBet) {
      return res.status(400).json({
        error: `Each spot must be between Rs ${cfg.minBet} and Rs ${cfg.maxBet}.`,
      });
    }
    bets[k] = amt;
    totalBet = roundTwo(totalBet + amt);
  }

  if (totalBet <= 0) {
    return res.status(400).json({ error: 'Place at least one chip on the board first.' });
  }
  if (totalBet > cfg.maxTotalBet) {
    return res.status(400).json({
      error: `Total bet exceeds limit of Rs ${cfg.maxTotalBet.toLocaleString('en-PK')}.`,
    });
  }
  if (user.balance < totalBet) {
    return res.status(400).json({ error: 'Insufficient balance. Please deposit to play.' });
  }

  user.balance = roundTwo(user.balance - totalBet);

  let die1 = 1 + Math.floor(Math.random() * 6);
  let die2 = 1 + Math.floor(Math.random() * 6);

  if (cfg.forceNextSum !== null && cfg.forceNextSum >= 2 && cfg.forceNextSum <= 12) {
    [die1, die2] = dicePairForSum(Math.floor(cfg.forceNextSum));
    cfg.forceNextSum = null;
  } else {
    const forced: UpDownForcedOutcome = cfg.forceNextOutcome || 'auto';
    if (forced !== 'auto') cfg.forceNextOutcome = 'auto';

    if (forced === 'down') {
      const target = 2 + Math.floor(Math.random() * 5); // 2..6
      [die1, die2] = dicePairForSum(target);
    } else if (forced === 'seven') {
      [die1, die2] = dicePairForSum(7);
    } else if (forced === 'up') {
      const target = 8 + Math.floor(Math.random() * 5); // 8..12
      [die1, die2] = dicePairForSum(target);
    } else if (forced === 'house_win') {
      let bestPayout = Infinity;
      const candidates: number[] = [];
      for (let s = 2; s <= 12; s++) {
        const pay = evaluateUpDownPayout(bets, s).winAmount;
        if (pay < bestPayout) {
          bestPayout = pay;
          candidates.length = 0;
          candidates.push(s);
        } else if (pay === bestPayout) {
          candidates.push(s);
        }
      }
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      [die1, die2] = dicePairForSum(chosen);
    }
  }

  const sum = die1 + die2;
  const zone = upDownZone(sum);
  const { winAmount, winningKeys } = evaluateUpDownPayout(bets, sum);
  if (winAmount > 0) {
    user.balance = roundTwo(user.balance + winAmount);
  }

  const hist = ensureUpDownHistory();
  const entry: UpDownHistoryEntry = {
    die1,
    die2,
    sum,
    zone,
    createdAt: new Date().toISOString(),
  };
  hist.unshift(entry);
  if (hist.length > 100) hist.length = 100;

  recordMiniGameRound(
    'up_down',
    '7 Up 7 Down',
    user,
    totalBet,
    totalBet > 0 && winAmount > 0 ? roundTwo(winAmount / totalBet) : 0,
    winAmount,
    `${die1}+${die2}=${sum} (${zone === 'down' ? '2-6 DOWN' : zone === 'seven' ? '7' : '8-12 UP'})`
  );
  notifyUserBalance(user.id);
  scheduleSave();

  res.json({
    rollId: `ud-${crypto.randomUUID().slice(0, 10)}`,
    die1,
    die2,
    sum,
    zone,
    bets,
    totalBet,
    winningKeys,
    winAmount,
    balance: roundTwo(user.balance),
    history: hist.slice(0, 30),
    stats: computeUpDownStats(hist),
    createdAt: entry.createdAt,
  });
});

// ---- CHICKEN ROAD (LANE-CROSSING CRASH GAME) ----
const CHICKEN_LADDERS: Record<ChickenRoadDifficulty, { lanes: number; baseTrap: number; multipliers: number[] }> = {
  easy: {
    lanes: 16,
    baseTrap: 0.08,
    multipliers: [1.03, 1.07, 1.12, 1.17, 1.23, 1.29, 1.36, 1.44, 1.53, 1.63, 1.75, 1.88, 2.04, 2.22, 2.45, 2.75],
  },
  medium: {
    lanes: 14,
    baseTrap: 0.16,
    multipliers: [1.12, 1.28, 1.47, 1.70, 1.98, 2.33, 2.76, 3.31, 4.03, 4.98, 6.26, 8.05, 10.65, 14.50],
  },
  hard: {
    lanes: 12,
    baseTrap: 0.25,
    multipliers: [1.23, 1.55, 1.98, 2.56, 3.36, 4.49, 6.08, 8.41, 11.92, 17.34, 26.0, 41.2],
  },
  hardcore: {
    lanes: 10,
    baseTrap: 0.36,
    multipliers: [1.63, 2.80, 4.95, 9.08, 17.2, 34.0, 69.5, 148.0, 328.0, 760.0],
  },
};

function getChickenRoadConfig(): ChickenRoadControlConfig {
  const controls = getGameControls();
  if (!controls.chicken_road) controls.chicken_road = createDefaultGameControls().chicken_road;
  return controls.chicken_road;
}

function getChickenRoadSessions(): Record<string, ChickenRoadActiveSession> {
  if (!store.chickenRoadSessions || typeof store.chickenRoadSessions !== 'object') {
    store.chickenRoadSessions = {};
  }
  return store.chickenRoadSessions;
}

function ensureChickenRoadHistory(): ChickenRoadHistoryEntry[] {
  if (!Array.isArray(store.chickenRoadHistory)) store.chickenRoadHistory = [];
  return store.chickenRoadHistory;
}

function toChickenSessionView(s: ChickenRoadActiveSession) {
  const currentMultiplier = s.currentStep > 0 ? s.multipliers[s.currentStep - 1] : 1;
  return {
    sessionId: s.sessionId,
    bet: s.bet,
    difficulty: s.difficulty,
    lanes: s.lanes,
    multipliers: s.multipliers,
    currentStep: s.currentStep,
    currentMultiplier,
    potentialWin: s.currentStep > 0 ? roundTwo(s.bet * currentMultiplier) : 0,
    startedAt: s.startedAt,
  };
}

function rollChickenCrashStep(difficulty: ChickenRoadDifficulty, cfg: ChickenRoadControlConfig): number {
  const ladder = CHICKEN_LADDERS[difficulty];
  if (cfg.forceCrashStep !== null && cfg.forceCrashStep >= 1 && cfg.forceCrashStep <= ladder.lanes) {
    return cfg.forceCrashStep;
  }
  if (cfg.forceNextOutcome === 'crash_next') {
    return 1;
  }
  if (cfg.forceNextOutcome === 'win_run') {
    return ladder.lanes + 1;
  }
  const trapBias = Math.max(0.04, Math.min(0.55, ladder.baseTrap + (cfg.houseEdgePercent - 6) * 0.01));
  for (let step = 1; step <= ladder.lanes; step++) {
    if (Math.random() < trapBias) return step;
  }
  return ladder.lanes + 1;
}

app.get('/api/games/chicken-road/state', requireAuth, (req: AuthedRequest, res) => {
  const cfg = getChickenRoadConfig();
  const sess = getChickenRoadSessions()[req.currentUser!.id] || null;
  res.json({
    enabled: cfg.enabled,
    minBet: cfg.minBet,
    maxBet: cfg.maxBet,
    maxMultiplier: cfg.maxMultiplier,
    ladders: CHICKEN_LADDERS,
    session: sess ? toChickenSessionView(sess) : null,
    history: ensureChickenRoadHistory().slice(0, 18),
  });
});

app.post('/api/games/chicken-road/start', requireAuth, (req: AuthedRequest, res) => {
  const cfg = getChickenRoadConfig();
  if (!cfg.enabled) return res.status(403).json({ error: 'Chicken Road is currently paused by Admin.' });

  const user = store.users.find((u) => u.id === req.currentUser!.id);
  if (!user) return res.status(401).json({ error: 'User not found.' });

  const sessions = getChickenRoadSessions();
  if (sessions[user.id]) {
    return res.status(400).json({ error: 'Finish or cash out your current run first.' });
  }

  const bet = roundTwo(Number(req.body?.bet));
  if (!Number.isFinite(bet) || bet < cfg.minBet || bet > cfg.maxBet) {
    return res.status(400).json({ error: `Bet must be between Rs ${cfg.minBet} and Rs ${cfg.maxBet}.` });
  }
  if (user.balance < bet) {
    return res.status(400).json({ error: 'Insufficient balance. Please deposit first.' });
  }

  const rawDiff = String(req.body?.difficulty || 'easy') as ChickenRoadDifficulty;
  const difficulty: ChickenRoadDifficulty =
    rawDiff === 'medium' || rawDiff === 'hard' || rawDiff === 'hardcore' ? rawDiff : 'easy';
  const ladder = CHICKEN_LADDERS[difficulty];

  const crashStep = rollChickenCrashStep(difficulty, cfg);
  if (cfg.forceNextOutcome !== 'auto') {
    cfg.forceNextOutcome = 'auto';
  }
  if (cfg.forceCrashStep !== null) {
    cfg.forceCrashStep = null;
  }

  user.balance = roundTwo(user.balance - bet);
  const session: ChickenRoadActiveSession = {
    sessionId: `cr-${crypto.randomUUID().slice(0, 10)}`,
    userId: user.id,
    bet,
    difficulty,
    lanes: ladder.lanes,
    multipliers: ladder.multipliers.map((m) => Math.min(m, cfg.maxMultiplier)),
    currentStep: 0,
    crashStep,
    startedAt: new Date().toISOString(),
  };
  sessions[user.id] = session;
  notifyUserBalance(user.id);
  scheduleSave();

  res.json({
    session: toChickenSessionView(session),
    balance: roundTwo(user.balance),
  });
});

app.post('/api/games/chicken-road/step', requireAuth, (req: AuthedRequest, res) => {
  const user = store.users.find((u) => u.id === req.currentUser!.id);
  if (!user) return res.status(401).json({ error: 'User not found.' });

  const cfg = getChickenRoadConfig();
  const sessions = getChickenRoadSessions();
  const session = sessions[user.id];
  if (!session) return res.status(400).json({ error: 'No active Chicken Road run.' });

  const nextStep = session.currentStep + 1;
  const shouldCrash =
    cfg.forceNextOutcome === 'crash_next'
      ? true
      : cfg.forceNextOutcome === 'safe_next'
      ? false
      : nextStep >= session.crashStep;

  if (cfg.forceNextOutcome === 'crash_next' || cfg.forceNextOutcome === 'safe_next') {
    cfg.forceNextOutcome = 'auto';
  }

  if (shouldCrash) {
    delete sessions[user.id];
    const hist = ensureChickenRoadHistory();
    const entry: ChickenRoadHistoryEntry = {
      difficulty: session.difficulty,
      bet: session.bet,
      stepsCleared: session.currentStep,
      multiplier: 0,
      winAmount: 0,
      crashed: true,
      createdAt: new Date().toISOString(),
    };
    hist.unshift(entry);
    if (hist.length > 40) hist.length = 40;

    recordMiniGameRound(
      'chicken_road',
      'Chicken Road',
      user,
      session.bet,
      0,
      0,
      `Crashed at lane ${nextStep} (${session.difficulty})`
    );
    scheduleSave();

    const vehicles = ['truck', 'blue_van', 'red_car', 'taxi'];
    return res.json({
      crashed: true,
      crashStep: nextStep,
      vehicleType: vehicles[Math.floor(Math.random() * vehicles.length)],
      session: null,
      balance: roundTwo(user.balance),
      history: hist.slice(0, 18),
    });
  }

  session.currentStep = nextStep;
  const mult = session.multipliers[nextStep - 1] || 1;
  const reachedFinish = nextStep >= session.lanes;

  if (reachedFinish) {
    const winAmount = roundTwo(session.bet * mult);
    user.balance = roundTwo(user.balance + winAmount);
    delete sessions[user.id];
    const hist = ensureChickenRoadHistory();
    const entry: ChickenRoadHistoryEntry = {
      difficulty: session.difficulty,
      bet: session.bet,
      stepsCleared: nextStep,
      multiplier: mult,
      winAmount,
      crashed: false,
      createdAt: new Date().toISOString(),
    };
    hist.unshift(entry);
    if (hist.length > 40) hist.length = 40;

    recordMiniGameRound(
      'chicken_road',
      'Chicken Road',
      user,
      session.bet,
      mult,
      winAmount,
      `Completed ${nextStep} lanes (${session.difficulty})`
    );
    notifyUserBalance(user.id);
    scheduleSave();

    return res.json({
      crashed: false,
      finished: true,
      step: nextStep,
      multiplier: mult,
      winAmount,
      session: null,
      balance: roundTwo(user.balance),
      history: hist.slice(0, 18),
    });
  }

  scheduleSave();
  return res.json({
    crashed: false,
    finished: false,
    step: nextStep,
    multiplier: mult,
    session: toChickenSessionView(session),
    balance: roundTwo(user.balance),
  });
});

app.post('/api/games/chicken-road/cashout', requireAuth, (req: AuthedRequest, res) => {
  const user = store.users.find((u) => u.id === req.currentUser!.id);
  if (!user) return res.status(401).json({ error: 'User not found.' });

  const sessions = getChickenRoadSessions();
  const session = sessions[user.id];
  if (!session) return res.status(400).json({ error: 'No active Chicken Road run.' });
  if (session.currentStep <= 0) {
    return res.status(400).json({ error: 'Cross at least 1 lane before cashing out.' });
  }

  const mult = session.multipliers[session.currentStep - 1] || 1;
  const winAmount = roundTwo(session.bet * mult);
  user.balance = roundTwo(user.balance + winAmount);
  delete sessions[user.id];

  const hist = ensureChickenRoadHistory();
  const entry: ChickenRoadHistoryEntry = {
    difficulty: session.difficulty,
    bet: session.bet,
    stepsCleared: session.currentStep,
    multiplier: mult,
    winAmount,
    crashed: false,
    createdAt: new Date().toISOString(),
  };
  hist.unshift(entry);
  if (hist.length > 40) hist.length = 40;

  recordMiniGameRound(
    'chicken_road',
    'Chicken Road',
    user,
    session.bet,
    mult,
    winAmount,
    `Cashed out at lane ${session.currentStep} (${session.difficulty})`
  );
  notifyUserBalance(user.id);
  scheduleSave();

  res.json({
    winAmount,
    multiplier: mult,
    stepsCleared: entry.stepsCleared,
    session: null,
    balance: roundTwo(user.balance),
    history: hist.slice(0, 18),
  });
});

// ---- FORTUNE GEMS (3x3 + 4th WIN MULTIPLIER REEL) ----
const FG_SYMBOLS: FortuneGemsSymbol[] = ['J', 'Q', 'K', 'A', 'emerald', 'sapphire', 'ruby', 'wild'];
const FG_PAYS: Record<FortuneGemsSymbol, number> = {
  J: 0.4,
  Q: 0.8,
  K: 1.2,
  A: 1.6,
  emerald: 2.4,
  sapphire: 3.0,
  ruby: 4.0,
  wild: 5.0,
};
// Exact 5 paylines matching Fortune Gems screenshot order (1 center, 2 top, 3 bottom, 4 diag TL->BR, 5 diag BL->TR)
const FG_PAYLINES: Array<Array<[number, number]>> = [
  [[0, 1], [1, 1], [2, 1]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[0, 2], [1, 1], [2, 0]],
];
const FG_MULTS_BASE = [1, 2, 3, 5, 10, 15];
const FG_MULTS_EX = [2, 3, 5, 10, 15];

function getFortuneGemsConfig(): FortuneGemsControlConfig {
  const controls = getGameControls();
  if (!controls.fortune_gems) controls.fortune_gems = createDefaultGameControls().fortune_gems;
  return controls.fortune_gems;
}

function randomFgSym(): FortuneGemsSymbol {
  const r = Math.random();
  if (r < 0.24) return 'J';
  if (r < 0.44) return 'Q';
  if (r < 0.62) return 'K';
  if (r < 0.77) return 'A';
  if (r < 0.86) return 'emerald';
  if (r < 0.93) return 'sapphire';
  if (r < 0.975) return 'ruby';
  return 'wild';
}

function evaluateFgGrid(grid: FortuneGemsSymbol[][], baseBet: number) {
  const winningLines: Array<{
    lineIndex: number;
    symbol: FortuneGemsSymbol;
    cells: Array<[number, number]>;
    basePayout: number;
  }> = [];
  let baseWin = 0;

  FG_PAYLINES.forEach((line, lineIndex) => {
    const syms = line.map(([c, r]) => grid[c][r]);
    const nonWild = syms.filter((s) => s !== 'wild');
    let matchSym: FortuneGemsSymbol | null = null;
    if (nonWild.length === 0) {
      matchSym = 'wild';
    } else if (nonWild.every((s) => s === nonWild[0])) {
      matchSym = nonWild[0];
    }
    if (matchSym) {
      const basePayout = roundTwo(baseBet * FG_PAYS[matchSym]);
      baseWin = roundTwo(baseWin + basePayout);
      winningLines.push({ lineIndex, symbol: matchSym, cells: line, basePayout });
    }
  });

  return { winningLines, baseWin };
}

function makeFgLossGrid(): FortuneGemsSymbol[][] {
  for (let tries = 0; tries < 40; tries++) {
    const grid: FortuneGemsSymbol[][] = [
      [randomFgSym(), randomFgSym(), randomFgSym()],
      [randomFgSym(), randomFgSym(), randomFgSym()],
      [randomFgSym(), randomFgSym(), randomFgSym()],
    ];
    if (evaluateFgGrid(grid, 1).baseWin === 0) return grid;
  }
  return [
    ['J', 'Q', 'K'],
    ['K', 'A', 'J'],
    ['Q', 'emerald', 'sapphire'],
  ];
}

app.get('/api/games/fortune-gems/state', requireAuth, (_req, res) => {
  const cfg = getFortuneGemsConfig();
  const recent = (store.miniGameRounds || []).filter((r) => r.gameId === 'fortune_gems').slice(0, 12);
  res.json({
    enabled: cfg.enabled,
    minBet: cfg.minBet,
    maxBet: cfg.maxBet,
    maxMultiplier: cfg.maxMultiplier,
    recent,
  });
});

app.post('/api/games/fortune-gems/spin', requireAuth, (req: AuthedRequest, res) => {
  const cfg = getFortuneGemsConfig();
  if (!cfg.enabled) return res.status(403).json({ error: 'Fortune Gems is currently paused by Admin.' });

  const user = store.users.find((u) => u.id === req.currentUser!.id);
  if (!user) return res.status(401).json({ error: 'User not found.' });

  const baseBet = roundTwo(Number(req.body?.bet));
  const extraBet = Boolean(req.body?.extraBet);
  if (!Number.isFinite(baseBet) || baseBet < cfg.minBet || baseBet > cfg.maxBet) {
    return res.status(400).json({ error: `Bet must be between Rs ${cfg.minBet} and Rs ${cfg.maxBet}.` });
  }
  const totalCharge = roundTwo(baseBet * (extraBet ? 1.5 : 1));
  if (user.balance < totalCharge) {
    return res.status(400).json({ error: 'Insufficient balance. Please deposit first.' });
  }

  user.balance = roundTwo(user.balance - totalCharge);

  const forced = cfg.forceNextOutcome;
  if (forced !== 'auto') cfg.forceNextOutcome = 'auto';

  const wantsWin =
    forced === 'win' ||
    forced === 'big_win' ||
    forced === 'high_mult' ||
    (forced === 'auto' && Math.random() * 100 < cfg.winChancePercent);

  let grid: FortuneGemsSymbol[][];
  if (!wantsWin) {
    grid = makeFgLossGrid();
  } else {
    grid = makeFgLossGrid();
    const symPool: FortuneGemsSymbol[] =
      forced === 'big_win'
        ? ['emerald', 'sapphire', 'ruby', 'wild']
        : ['J', 'Q', 'K', 'A', 'emerald', 'sapphire', 'ruby'];
    const chosenSym = symPool[Math.floor(Math.random() * symPool.length)];
    const chosenLine = FG_PAYLINES[Math.floor(Math.random() * FG_PAYLINES.length)];
    for (const [c, r] of chosenLine) {
      grid[c][r] = Math.random() < 0.14 && forced === 'big_win' ? 'wild' : chosenSym;
    }
    if (forced === 'big_win') {
      const secondLine = FG_PAYLINES[Math.floor(Math.random() * FG_PAYLINES.length)];
      for (const [c, r] of secondLine) grid[c][r] = chosenSym;
    }
  }

  const multPool = extraBet ? FG_MULTS_EX : FG_MULTS_BASE;
  let appliedMultiplier: number;
  if (forced === 'high_mult') {
    appliedMultiplier = Math.random() < 0.5 ? 10 : 15;
  } else if (forced === 'big_win') {
    appliedMultiplier = [5, 10, 15][Math.floor(Math.random() * 3)];
  } else {
    const isHigh = Math.random() * 100 < cfg.highMultChancePercent;
    if (isHigh) {
      appliedMultiplier = [5, 10, 15][Math.floor(Math.random() * 3)];
    } else {
      appliedMultiplier = extraBet
        ? [2, 2, 3, 3, 5][Math.floor(Math.random() * 5)]
        : [1, 1, 1, 2, 2, 3][Math.floor(Math.random() * 6)];
    }
  }

  const topMult = multPool[Math.floor(Math.random() * multPool.length)];
  const botMult = multPool[Math.floor(Math.random() * multPool.length)];
  const multReel = [topMult, appliedMultiplier, botMult];

  const { winningLines, baseWin } = evaluateFgGrid(grid, baseBet);
  const rawWin = roundTwo(baseWin * appliedMultiplier);
  const capWin = roundTwo(baseBet * cfg.maxMultiplier);
  const winAmount = Math.min(rawWin, capWin);

  if (winAmount > 0) {
    user.balance = roundTwo(user.balance + winAmount);
  }

  const ratio = winAmount / totalCharge;
  const winTier: 'none' | 'normal' | 'big' | 'mega' | 'grand' =
    winAmount <= 0
      ? 'none'
      : ratio >= 40
      ? 'grand'
      : ratio >= 18
      ? 'mega'
      : ratio >= 6
      ? 'big'
      : 'normal';

  recordMiniGameRound(
    'fortune_gems',
    'Fortune Gems',
    user,
    totalCharge,
    winAmount > 0 ? roundTwo(winAmount / totalCharge) : 0,
    winAmount,
    winningLines.length > 0 ? `${winningLines.length} line(s) × ${appliedMultiplier}x${extraBet ? ' EX' : ''}` : `No win (${appliedMultiplier}x)`
  );
  notifyUserBalance(user.id);
  scheduleSave();

  res.json({
    spinId: `fg-${crypto.randomUUID().slice(0, 10)}`,
    grid,
    multReel,
    appliedMultiplier,
    winningLines,
    baseBet,
    extraBet,
    totalCharge,
    baseWin,
    winAmount,
    winTier,
    balance: roundTwo(user.balance),
    createdAt: new Date().toISOString(),
  });
});

// ---- LIVE SPORTS ARENA (CRICKET, BASKETBALL, SNOOKER, WRESTLING, FOOSBALL) ----
const SPORT_IDS: SportId[] = ['cricket', 'basketball', 'snooker', 'wrestling', 'foosball'];

interface LiveSportRuntime {
  sportId: SportId;
  matchId: string;
  matchNumber: number;
  phase: 'BETTING' | 'LIVE' | 'ENDED';
  scoreA: number;
  scoreB: number;
  subInfo: string;
  commentary: string;
  timeRemainingSec: number;
  durationSec: number;
  viewers: number;
  winner: SportWinnerSide | null;
  actionEvent: string;
  actionSeq: number;
  bets: LiveSportBet[];
  endedPauseSec: number;
}

function getLiveSportsConfig(): LiveSportsControlConfig {
  const controls = getGameControls();
  if (!controls.live_sports) controls.live_sports = createDefaultGameControls().live_sports;
  return controls.live_sports;
}

function ensureLiveSportsHistory(): Record<SportId, LiveSportResultEntry[]> {
  if (!store.liveSportsHistory || typeof store.liveSportsHistory !== 'object') {
    store.liveSportsHistory = { cricket: [], basketball: [], snooker: [], wrestling: [], foosball: [] };
  }
  for (const sid of SPORT_IDS) {
    if (!Array.isArray(store.liveSportsHistory[sid])) store.liveSportsHistory[sid] = [];
  }
  return store.liveSportsHistory;
}

function getNextSportMatchNumber(sportId: SportId, base: number): number {
  const hist = ensureLiveSportsHistory()[sportId];
  let maxNum = base - 1;
  for (const h of hist) {
    if (typeof h.matchNumber === 'number' && h.matchNumber > maxNum) {
      maxNum = h.matchNumber;
    }
  }
  return maxNum + 1;
}

const liveSportsRuntime: Record<SportId, LiveSportRuntime> = {
  cricket: createSportMatchRuntime('cricket', getNextSportMatchNumber('cricket', 101)),
  basketball: createSportMatchRuntime('basketball', getNextSportMatchNumber('basketball', 201)),
  snooker: createSportMatchRuntime('snooker', getNextSportMatchNumber('snooker', 301)),
  wrestling: createSportMatchRuntime('wrestling', getNextSportMatchNumber('wrestling', 401)),
  foosball: createSportMatchRuntime('foosball', getNextSportMatchNumber('foosball', 501)),
};

function createSportMatchRuntime(sportId: SportId, matchNumber: number): LiveSportRuntime {
  const dur = 45;
  const subBySport: Record<SportId, string> = {
    cricket: 'Over 16.0 · Live T20',
    basketball: 'Q4 · 02:30',
    snooker: 'Deciding Frame 5',
    wrestling: 'Round 1 · Main Event',
    foosball: 'Table 1 · First to 5',
  };
  const commBySport: Record<SportId, string> = {
    cricket: 'Players taking positions at the crease. Place your bets!',
    basketball: 'Tip-off approaching under arena floodlights!',
    snooker: 'Referee racking the reds. Opening break next!',
    wrestling: 'Bell about to ring! Both fighters stare down.',
    foosball: 'Ball dropped into play! Rods spinning fast on Table 1.',
  };
  return {
    sportId,
    matchId: `sp-${sportId}-${matchNumber}`,
    matchNumber,
    phase: 'LIVE',
    scoreA: sportId === 'cricket' ? 124 : sportId === 'basketball' ? 78 : sportId === 'snooker' ? 28 : sportId === 'foosball' ? 2 : 42,
    scoreB: sportId === 'cricket' ? 121 : sportId === 'basketball' ? 76 : sportId === 'snooker' ? 24 : sportId === 'foosball' ? 2 : 38,
    subInfo: subBySport[sportId],
    commentary: commBySport[sportId],
    timeRemainingSec: dur,
    durationSec: dur,
    viewers: 1200 + Math.floor(Math.random() * 2400),
    winner: null,
    actionEvent: 'LIVE',
    actionSeq: 1,
    bets: [],
    endedPauseSec: 0,
  };
}

function buildLiveSportSnapshot(sportId: SportId, forAdmin = false) {
  const rt = liveSportsRuntime[sportId];
  const cfgAll = getLiveSportsConfig();
  const sCfg = cfgAll.sports[sportId];
  const hist = ensureLiveSportsHistory()[sportId];
  let poolA = 0;
  let poolB = 0;
  let poolDraw = 0;
  for (const b of rt.bets) {
    if (b.pick === 'teamA') poolA += b.amount;
    else if (b.pick === 'teamB') poolB += b.amount;
    else poolDraw += b.amount;
  }
  return {
    sportId,
    matchId: rt.matchId,
    matchNumber: rt.matchNumber,
    phase: rt.phase,
    teamA: sCfg.teamA,
    teamB: sCfg.teamB,
    scoreA: rt.scoreA,
    scoreB: rt.scoreB,
    subInfo: rt.subInfo,
    commentary: rt.commentary,
    oddsA: sCfg.oddsA,
    oddsDraw: sCfg.oddsDraw,
    oddsB: sCfg.oddsB,
    allowDraw: sCfg.allowDraw,
    timeRemainingSec: rt.timeRemainingSec,
    durationSec: rt.durationSec,
    viewers: rt.viewers,
    winner: rt.winner,
    videoUrl: sCfg.videoUrl || '',
    actionEvent: rt.actionEvent,
    actionSeq: rt.actionSeq,
    activeBetsCount: rt.bets.length,
    totalPoolA: roundTwo(poolA),
    totalPoolB: roundTwo(poolB),
    totalPoolDraw: roundTwo(poolDraw),
    recentResults: hist.slice(0, 10),
    ...(forAdmin ? { forceWinner: sCfg.forceWinner } : {}),
  };
}

function settleSportMatch(sportId: SportId, forcedOverride?: SportWinnerSide) {
  const rt = liveSportsRuntime[sportId];
  if (rt.phase === 'ENDED') return;
  const sCfg = getLiveSportsConfig().sports[sportId];

  let winner: SportWinnerSide;
  if (forcedOverride) {
    winner = forcedOverride;
  } else if (sCfg.forceWinner !== 'auto') {
    winner = sCfg.forceWinner === 'draw' && !sCfg.allowDraw ? 'teamA' : sCfg.forceWinner;
    sCfg.forceWinner = 'auto';
  } else if (rt.scoreA > rt.scoreB) {
    winner = 'teamA';
  } else if (rt.scoreB > rt.scoreA) {
    winner = 'teamB';
  } else if (sCfg.allowDraw) {
    winner = 'draw';
  } else {
    winner = Math.random() < 0.5 ? 'teamA' : 'teamB';
    if (winner === 'teamA') rt.scoreA += sportId === 'cricket' ? 4 : sportId === 'basketball' ? 2 : sportId === 'snooker' ? 7 : 10;
    else rt.scoreB += sportId === 'cricket' ? 4 : sportId === 'basketball' ? 2 : sportId === 'snooker' ? 7 : 10;
  }

  // Ensure score reflects winner visually
  if (winner === 'teamA' && rt.scoreA <= rt.scoreB) rt.scoreA = rt.scoreB + (sportId === 'cricket' ? 6 : 4);
  if (winner === 'teamB' && rt.scoreB <= rt.scoreA) rt.scoreB = rt.scoreA + (sportId === 'cricket' ? 6 : 4);
  if (winner === 'draw') rt.scoreB = rt.scoreA;

  rt.winner = winner;
  rt.phase = 'ENDED';
  rt.timeRemainingSec = 0;
  rt.endedPauseSec = 8;
  rt.actionEvent = winner === 'teamA' ? `${sCfg.teamA.toUpperCase()} WINS!` : winner === 'teamB' ? `${sCfg.teamB.toUpperCase()} WINS!` : 'MATCH TIED!';
  rt.actionSeq += 1;
  rt.commentary = winner === 'draw' ? 'Thrilling finish — the match ends in a draw!' : `${winner === 'teamA' ? sCfg.teamA : sCfg.teamB} claims victory! Payouts credited.`;

  for (const bet of rt.bets) {
    const user = store.users.find((u) => u.id === bet.userId);
    if (bet.pick === winner) {
      const payout = roundTwo(bet.amount * bet.odds);
      bet.status = 'won';
      bet.payout = payout;
      if (user) {
        user.balance = roundTwo(user.balance + payout);
        notifyUserBalance(user.id);
        recordMiniGameRound(
          'live_sports',
          `Live ${sportId.charAt(0).toUpperCase() + sportId.slice(1)}`,
          user,
          bet.amount,
          bet.odds,
          payout,
          `${sCfg.teamA} vs ${sCfg.teamB} · Won on ${bet.pick === 'teamA' ? sCfg.teamA : bet.pick === 'teamB' ? sCfg.teamB : 'Draw'}`
        );
      }
    } else {
      bet.status = 'lost';
      bet.payout = 0;
      if (user) {
        recordMiniGameRound(
          'live_sports',
          `Live ${sportId.charAt(0).toUpperCase() + sportId.slice(1)}`,
          user,
          bet.amount,
          0,
          0,
          `${sCfg.teamA} vs ${sCfg.teamB} · Lost (${winner === 'teamA' ? sCfg.teamA : winner === 'teamB' ? sCfg.teamB : 'Draw'} won)`
        );
      }
    }
  }

  const hist = ensureLiveSportsHistory()[sportId];
  hist.unshift({
    sportId,
    matchNumber: rt.matchNumber,
    teamA: sCfg.teamA,
    teamB: sCfg.teamB,
    scoreA: rt.scoreA,
    scoreB: rt.scoreB,
    winner,
    endedAt: new Date().toISOString(),
  });
  if (hist.length > 25) hist.length = 25;
  scheduleSave();
  broadcast('sports:state', { sportId, match: buildLiveSportSnapshot(sportId, false) });
}

function advanceLiveSportsTick() {
  const cfgAll = getLiveSportsConfig();
  if (!cfgAll.enabled) return;

  for (const sportId of SPORT_IDS) {
    const rt = liveSportsRuntime[sportId];
    const sCfg = cfgAll.sports[sportId];
    if (!sCfg.enabled) continue;

    if (rt.phase === 'ENDED') {
      rt.endedPauseSec -= 1;
      if (rt.endedPauseSec <= 0) {
        liveSportsRuntime[sportId] = createSportMatchRuntime(sportId, rt.matchNumber + 1);
        liveSportsRuntime[sportId].durationSec = cfgAll.matchDurationSec || 45;
        liveSportsRuntime[sportId].timeRemainingSec = cfgAll.matchDurationSec || 45;
        broadcast('sports:state', { sportId, match: buildLiveSportSnapshot(sportId, false) });
      }
      continue;
    }

    rt.timeRemainingSec = Math.max(0, rt.timeRemainingSec - 1);
    rt.viewers = Math.max(420, rt.viewers + Math.floor(Math.random() * 61) - 30);

    // Every ~4 seconds generate live broadcast action event + score update
    if (rt.timeRemainingSec > 0 && rt.timeRemainingSec % 4 === 0) {
      const favA = sCfg.forceWinner === 'teamA' ? 0.68 : sCfg.forceWinner === 'teamB' ? 0.32 : 0.5;
      const isA = Math.random() < favA;
      const teamName = isA ? sCfg.teamA : sCfg.teamB;

      if (sportId === 'cricket') {
        const outcomes = [
          { pts: 6, label: 'SIX!', line: `${teamName} smashes a towering SIX into the stands!` },
          { pts: 4, label: 'FOUR!', line: `Cracking cover drive by ${teamName} for FOUR!` },
          { pts: 2, label: '2 RUNS', line: `Quick running between wickets by ${teamName}.` },
          { pts: 1, label: '1 RUN', line: `Pushed into the gap for a single by ${teamName}.` },
          { pts: 0, label: 'DOT BALL', line: `Brilliant yorker! No run on that delivery.` },
        ];
        const ev = outcomes[Math.floor(Math.random() * outcomes.length)];
        if (isA) rt.scoreA += ev.pts;
        else rt.scoreB += ev.pts;
        const oversLeft = Math.floor(rt.timeRemainingSec / 4);
        rt.subInfo = `Over ${19 - Math.min(3, Math.floor(oversLeft / 3))}.${(6 - (oversLeft % 6)) % 6} · T20 Live`;
        rt.commentary = ev.line;
        rt.actionEvent = ev.label;
      } else if (sportId === 'basketball') {
        const ev = Math.random() < 0.36 ? { pts: 3, label: '3-POINTER!' } : Math.random() < 0.72 ? { pts: 2, label: 'SLAM DUNK!' } : { pts: 1, label: 'FREE THROW' };
        if (isA) rt.scoreA += ev.pts;
        else rt.scoreB += ev.pts;
        const mins = Math.floor((rt.timeRemainingSec * 3) / 60);
        const secs = (rt.timeRemainingSec * 3) % 60;
        rt.subInfo = `Q4 · ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        rt.commentary = `${teamName} drains a clutch ${ev.label.toLowerCase()}!`;
        rt.actionEvent = ev.label;
      } else if (sportId === 'snooker') {
        const balls = [
          { pts: 1, label: 'RED POT' },
          { pts: 4, label: 'BROWN POT' },
          { pts: 5, label: 'BLUE POT' },
          { pts: 6, label: 'PINK POT' },
          { pts: 7, label: 'BLACK POT!' },
        ];
        const ev = balls[Math.floor(Math.random() * balls.length)];
        if (isA) rt.scoreA += ev.pts;
        else rt.scoreB += ev.pts;
        rt.subInfo = `Frame 5 · Break ${ev.pts * 3}`;
        rt.commentary = `Silky cue action from ${teamName} — ${ev.label}!`;
        rt.actionEvent = ev.label;
      } else if (sportId === 'foosball') {
        const scored = Math.random() < 0.6;
        if (scored) {
          if (isA) rt.scoreA += 1;
          else rt.scoreB += 1;
          rt.actionEvent = 'GOAL!!';
          rt.commentary = `Lightning pull-shot by ${teamName} — straight into the goal!`;
        } else {
          rt.actionEvent = 'GREAT SAVE!';
          rt.commentary = `Incredible reflex goalie block saves ${teamName}'s shot!`;
        }
        rt.subInfo = `Table 1 · ${rt.scoreA}–${rt.scoreB}`;
      } else {
        const moves = [
          { pts: 8, label: 'POWER SLAM!' },
          { pts: 6, label: 'SUPLEX!' },
          { pts: 4, label: 'DROP KICK!' },
          { pts: 10, label: 'FINISHER!' },
        ];
        const ev = moves[Math.floor(Math.random() * moves.length)];
        if (isA) rt.scoreA += ev.pts;
        else rt.scoreB += ev.pts;
        rt.subInfo = `Round ${rt.timeRemainingSec > 22 ? '1' : '2'} · Main Event`;
        rt.commentary = `${teamName} connects with a massive ${ev.label}!`;
        rt.actionEvent = ev.label;
      }
      rt.actionSeq += 1;
    }

    if (rt.timeRemainingSec <= 0) {
      settleSportMatch(sportId);
    } else {
      broadcast('sports:state', { sportId, match: buildLiveSportSnapshot(sportId, false) });
    }
  }
}

setInterval(advanceLiveSportsTick, 1000);

app.get('/api/games/live-sports/state', requireAuth, (req: AuthedRequest, res) => {
  const cfg = getLiveSportsConfig();
  const isAdmin = req.currentUser?.role === 'admin';
  const userId = req.currentUser!.id;
  const matches: Record<SportId, ReturnType<typeof buildLiveSportSnapshot>> = {
    cricket: buildLiveSportSnapshot('cricket', isAdmin),
    basketball: buildLiveSportSnapshot('basketball', isAdmin),
    snooker: buildLiveSportSnapshot('snooker', isAdmin),
    wrestling: buildLiveSportSnapshot('wrestling', isAdmin),
    foosball: buildLiveSportSnapshot('foosball', isAdmin),
  };
  const myBets: LiveSportBet[] = [];
  for (const sid of SPORT_IDS) {
    for (const b of liveSportsRuntime[sid].bets) {
      if (b.userId === userId) myBets.push(b);
    }
  }
  res.json({
    enabled: cfg.enabled,
    minBet: cfg.minBet,
    maxBet: cfg.maxBet,
    matches,
    myBets,
  });
});

app.post('/api/games/live-sports/bet', requireAuth, (req: AuthedRequest, res) => {
  const cfg = getLiveSportsConfig();
  if (!cfg.enabled) return res.status(403).json({ error: 'Live Sports Arena is currently paused by Admin.' });

  const user = store.users.find((u) => u.id === req.currentUser!.id);
  if (!user) return res.status(401).json({ error: 'User not found.' });

  const sportId = String(req.body?.sportId || '') as SportId;
  if (!SPORT_IDS.includes(sportId)) return res.status(400).json({ error: 'Invalid sport.' });

  const sCfg = cfg.sports[sportId];
  const rt = liveSportsRuntime[sportId];
  if (!sCfg.enabled) return res.status(403).json({ error: 'This sport match is currently closed.' });
  if (rt.phase === 'ENDED' || rt.timeRemainingSec <= 3) {
    return res.status(400).json({ error: 'Betting closed for this match. Wait for next match.' });
  }

  const pick = String(req.body?.pick || '') as SportWinnerSide;
  if (pick !== 'teamA' && pick !== 'teamB' && !(pick === 'draw' && sCfg.allowDraw)) {
    return res.status(400).json({ error: 'Invalid betting side.' });
  }

  const amount = roundTwo(Number(req.body?.amount));
  if (!Number.isFinite(amount) || amount < cfg.minBet || amount > cfg.maxBet) {
    return res.status(400).json({ error: `Bet must be between Rs ${cfg.minBet} and Rs ${cfg.maxBet}.` });
  }
  if (user.balance < amount) {
    return res.status(400).json({ error: 'Insufficient balance. Please deposit first.' });
  }

  const odds = pick === 'teamA' ? sCfg.oddsA : pick === 'teamB' ? sCfg.oddsB : sCfg.oddsDraw;
  user.balance = roundTwo(user.balance - amount);

  const bet: LiveSportBet = {
    id: `sb-${crypto.randomUUID().slice(0, 10)}`,
    userId: user.id,
    userName: user.name,
    sportId,
    matchNumber: rt.matchNumber,
    pick,
    amount,
    odds,
    potentialWin: roundTwo(amount * odds),
    status: 'active',
    payout: 0,
    placedAt: new Date().toISOString(),
  };
  rt.bets.push(bet);
  notifyUserBalance(user.id);
  scheduleSave();
  broadcast('sports:state', { sportId, match: buildLiveSportSnapshot(sportId, false) });

  res.json({
    bet,
    balance: roundTwo(user.balance),
    match: buildLiveSportSnapshot(sportId, req.currentUser?.role === 'admin'),
  });
});

app.post('/api/admin/live-sports/:sportId/settle', requireAdmin, (req: AuthedRequest, res) => {
  const sportId = req.params.sportId as SportId;
  if (!SPORT_IDS.includes(sportId)) return res.status(400).json({ error: 'Invalid sport.' });
  const forced = req.body?.winner as SportWinnerSide | undefined;
  if (forced && forced !== 'teamA' && forced !== 'teamB' && forced !== 'draw') {
    return res.status(400).json({ error: 'Invalid winner.' });
  }
  settleSportMatch(sportId, forced);
  addSecurityLog(
    'GAME_SETTINGS',
    `Admin settled ${sportId} match #${liveSportsRuntime[sportId].matchNumber} (winner: ${forced || 'auto'})`,
    req.currentUser!.email || 'admin',
    getClientIp(req)
  );
  res.json({ match: buildLiveSportSnapshot(sportId, true) });
});

// ---- ADMIN DEDICATED GAME CONTROL DASHBOARD ROUTES ----
app.get('/api/admin/game-control', requireAdmin, (_req, res) => {
  res.json({
    flightSettings: store.settings,
    currentTargetActive: flight.phase === 'FLYING' ? flight.targetCrashPoint : null,
    extraTargetsActive: {
      aviator_x: extraCrashEngines.aviator_x.phase === 'FLYING' ? extraCrashEngines.aviator_x.targetCrashPoint : null,
      rocket: extraCrashEngines.rocket.phase === 'FLYING' ? extraCrashEngines.rocket.targetCrashPoint : null,
    },
    gameControls: getGameControls(),
    stats: store.miniGameStats || createDefaultMiniGameStats(),
    recentRounds: (store.miniGameRounds || []).slice(0, 60),
    lobbyGames: (store.games || []).sort(
      (a, b) => a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt)
    ),
  });
});

app.post('/api/admin/game-control/:gameId', requireAdmin, (req: AuthedRequest, res) => {
  const gid = req.params.gameId as MiniGameId;
  const controls = getGameControls();
  if (
    gid !== 'aviator_x' &&
    gid !== 'rocket' &&
    gid !== 'garuda' &&
    gid !== 'money_coming' &&
    gid !== 'super_ace' &&
    gid !== 'roulette' &&
    gid !== 'up_down' &&
    gid !== 'chicken_road' &&
    gid !== 'fortune_gems' &&
    gid !== 'live_sports'
  ) {
    return res.status(400).json({ error: 'Invalid game id.' });
  }
  const b = req.body || {};

  if (gid === 'chicken_road') {
    const target = getChickenRoadConfig();
    if (typeof b.enabled === 'boolean') {
      target.enabled = b.enabled;
      const lobbyMatch = (store.games || []).find((g) => g.launchType === 'chicken_road');
      if (lobbyMatch) lobbyMatch.enabled = b.enabled;
    }
    if (b.minBet !== undefined) {
      const v = roundTwo(Number(b.minBet));
      if (Number.isFinite(v) && v >= 1 && v <= 15000) target.minBet = v;
    }
    if (b.maxBet !== undefined) {
      const v = roundTwo(Number(b.maxBet));
      if (Number.isFinite(v) && v >= target.minBet && v <= 100000) target.maxBet = v;
    }
    if (b.maxMultiplier !== undefined) {
      const v = Number(b.maxMultiplier);
      if (Number.isFinite(v) && v >= 2 && v <= 10000) target.maxMultiplier = v;
    }
    if (b.houseEdgePercent !== undefined) {
      const v = Number(b.houseEdgePercent);
      if (Number.isFinite(v) && v >= 1 && v <= 40) target.houseEdgePercent = v;
    }
    if (
      b.forceNextOutcome === 'auto' ||
      b.forceNextOutcome === 'safe_next' ||
      b.forceNextOutcome === 'crash_next' ||
      b.forceNextOutcome === 'win_run'
    ) {
      target.forceNextOutcome = b.forceNextOutcome;
    }
    if (b.forceCrashStep === null || b.forceCrashStep === '') {
      target.forceCrashStep = null;
    } else if (b.forceCrashStep !== undefined) {
      const s = Math.floor(Number(b.forceCrashStep));
      if (Number.isInteger(s) && s >= 1 && s <= 16) target.forceCrashStep = s;
    }
    addSecurityLog(
      'GAME_SETTINGS',
      `Updated Chicken Road controls (enabled: ${target.enabled}, outcome: ${target.forceNextOutcome}, step: ${target.forceCrashStep ?? 'auto'})`,
      req.currentUser!.email || 'admin',
      getClientIp(req)
    );
    scheduleSave();
    broadcast('games:updated', { games: getSortedPublicGames() });
    return res.json({ gameControls: controls, lobbyGames: store.games });
  }

  if (gid === 'fortune_gems') {
    const target = getFortuneGemsConfig();
    if (typeof b.enabled === 'boolean') {
      target.enabled = b.enabled;
      const lobbyMatch = (store.games || []).find((g) => g.launchType === 'fortune_gems');
      if (lobbyMatch) lobbyMatch.enabled = b.enabled;
    }
    if (b.minBet !== undefined) {
      const v = roundTwo(Number(b.minBet));
      if (Number.isFinite(v) && v >= 1 && v <= 15000) target.minBet = v;
    }
    if (b.maxBet !== undefined) {
      const v = roundTwo(Number(b.maxBet));
      if (Number.isFinite(v) && v >= target.minBet && v <= 100000) target.maxBet = v;
    }
    if (b.winChancePercent !== undefined) {
      const v = Number(b.winChancePercent);
      if (Number.isFinite(v) && v >= 5 && v <= 95) target.winChancePercent = v;
    }
    if (b.highMultChancePercent !== undefined) {
      const v = Number(b.highMultChancePercent);
      if (Number.isFinite(v) && v >= 0 && v <= 90) target.highMultChancePercent = v;
    }
    if (b.maxMultiplier !== undefined) {
      const v = Number(b.maxMultiplier);
      if (Number.isFinite(v) && v >= 5 && v <= 1000) target.maxMultiplier = v;
    }
    if (
      b.forceNextOutcome === 'auto' ||
      b.forceNextOutcome === 'win' ||
      b.forceNextOutcome === 'big_win' ||
      b.forceNextOutcome === 'high_mult' ||
      b.forceNextOutcome === 'loss'
    ) {
      target.forceNextOutcome = b.forceNextOutcome;
    }
    addSecurityLog(
      'GAME_SETTINGS',
      `Updated Fortune Gems controls (enabled: ${target.enabled}, outcome: ${target.forceNextOutcome})`,
      req.currentUser!.email || 'admin',
      getClientIp(req)
    );
    scheduleSave();
    broadcast('games:updated', { games: getSortedPublicGames() });
    return res.json({ gameControls: controls, lobbyGames: store.games });
  }

  if (gid === 'live_sports') {
    const target = getLiveSportsConfig();
    if (typeof b.enabled === 'boolean') {
      target.enabled = b.enabled;
      const lobbyMatch = (store.games || []).find((g) => g.launchType === 'live_sports');
      if (lobbyMatch) lobbyMatch.enabled = b.enabled;
    }
    if (b.minBet !== undefined) {
      const v = roundTwo(Number(b.minBet));
      if (Number.isFinite(v) && v >= 1 && v <= 15000) target.minBet = v;
    }
    if (b.maxBet !== undefined) {
      const v = roundTwo(Number(b.maxBet));
      if (Number.isFinite(v) && v >= target.minBet && v <= 100000) target.maxBet = v;
    }
    if (b.matchDurationSec !== undefined) {
      const v = Math.floor(Number(b.matchDurationSec));
      if (Number.isInteger(v) && v >= 20 && v <= 300) target.matchDurationSec = v;
    }
    if (b.sports && typeof b.sports === 'object') {
      for (const sid of SPORT_IDS) {
        const incoming = b.sports[sid];
        if (!incoming) continue;
        const cur = target.sports[sid];
        if (typeof incoming.enabled === 'boolean') cur.enabled = incoming.enabled;
        if (typeof incoming.teamA === 'string' && incoming.teamA.trim()) cur.teamA = incoming.teamA.trim().slice(0, 28);
        if (typeof incoming.teamB === 'string' && incoming.teamB.trim()) cur.teamB = incoming.teamB.trim().slice(0, 28);
        if (typeof incoming.allowDraw === 'boolean') cur.allowDraw = incoming.allowDraw;
        if (incoming.oddsA !== undefined) {
          const v = roundTwo(Number(incoming.oddsA));
          if (Number.isFinite(v) && v >= 1.1 && v <= 15) cur.oddsA = v;
        }
        if (incoming.oddsDraw !== undefined) {
          const v = roundTwo(Number(incoming.oddsDraw));
          if (Number.isFinite(v) && v >= 1.5 && v <= 25) cur.oddsDraw = v;
        }
        if (incoming.oddsB !== undefined) {
          const v = roundTwo(Number(incoming.oddsB));
          if (Number.isFinite(v) && v >= 1.1 && v <= 15) cur.oddsB = v;
        }
        if (
          incoming.forceWinner === 'auto' ||
          incoming.forceWinner === 'teamA' ||
          incoming.forceWinner === 'draw' ||
          incoming.forceWinner === 'teamB'
        ) {
          cur.forceWinner = incoming.forceWinner;
        }
        if (typeof incoming.videoUrl === 'string') {
          const trimmed = incoming.videoUrl.trim();
          if (!trimmed) {
            cur.videoUrl = '';
          } else {
            const safe = validateSafeGameUrl(trimmed);
            if (safe) cur.videoUrl = safe;
          }
        }
        broadcast('sports:state', { sportId: sid, match: buildLiveSportSnapshot(sid, false) });
      }
    }
    addSecurityLog(
      'GAME_SETTINGS',
      `Updated Live Sports Arena controls (enabled: ${target.enabled})`,
      req.currentUser!.email || 'admin',
      getClientIp(req)
    );
    scheduleSave();
    broadcast('games:updated', { games: getSortedPublicGames() });
    return res.json({ gameControls: controls, lobbyGames: store.games });
  }

  if (gid === 'roulette') {
    const target = getRouletteConfig();
    if (typeof b.enabled === 'boolean') {
      target.enabled = b.enabled;
      const lobbyMatch = (store.games || []).find((g) => g.launchType === 'roulette');
      if (lobbyMatch) lobbyMatch.enabled = b.enabled;
    }
    if (b.minBet !== undefined) {
      const v = roundTwo(Number(b.minBet));
      if (Number.isFinite(v) && v >= 1 && v <= 15000) target.minBet = v;
    }
    if (b.maxBet !== undefined) {
      const v = roundTwo(Number(b.maxBet));
      if (Number.isFinite(v) && v >= target.minBet && v <= 100000) target.maxBet = v;
    }
    if (b.maxTotalBet !== undefined) {
      const v = roundTwo(Number(b.maxTotalBet));
      if (Number.isFinite(v) && v >= target.maxBet && v <= 500000) target.maxTotalBet = v;
    }
    if (
      b.forceNextOutcome === 'auto' ||
      b.forceNextOutcome === 'house_win' ||
      b.forceNextOutcome === 'red' ||
      b.forceNextOutcome === 'black' ||
      b.forceNextOutcome === 'green' ||
      b.forceNextOutcome === 'low' ||
      b.forceNextOutcome === 'high'
    ) {
      target.forceNextOutcome = b.forceNextOutcome;
    }
    if (b.forceNextNumber === null || b.forceNextNumber === '') {
      target.forceNextNumber = null;
    } else if (b.forceNextNumber !== undefined) {
      const n = Math.floor(Number(b.forceNextNumber));
      if (Number.isInteger(n) && n >= 0 && n <= 36) target.forceNextNumber = n;
    }

    addSecurityLog(
      'GAME_SETTINGS',
      `Updated European Roulette controls (enabled: ${target.enabled}, outcome: ${target.forceNextOutcome}, num: ${target.forceNextNumber ?? 'auto'})`,
      req.currentUser!.email || 'admin',
      getClientIp(req)
    );
    scheduleSave();
    broadcast('games:updated', { games: getSortedPublicGames() });
    return res.json({ gameControls: controls, lobbyGames: store.games });
  }

  if (gid === 'up_down') {
    const target = getUpDownConfig();
    if (typeof b.enabled === 'boolean') {
      target.enabled = b.enabled;
      const lobbyMatch = (store.games || []).find((g) => g.launchType === 'up_down');
      if (lobbyMatch) lobbyMatch.enabled = b.enabled;
    }
    if (b.minBet !== undefined) {
      const v = roundTwo(Number(b.minBet));
      if (Number.isFinite(v) && v >= 1 && v <= 15000) target.minBet = v;
    }
    if (b.maxBet !== undefined) {
      const v = roundTwo(Number(b.maxBet));
      if (Number.isFinite(v) && v >= target.minBet && v <= 100000) target.maxBet = v;
    }
    if (b.maxTotalBet !== undefined) {
      const v = roundTwo(Number(b.maxTotalBet));
      if (Number.isFinite(v) && v >= target.maxBet && v <= 500000) target.maxTotalBet = v;
    }
    if (
      b.forceNextOutcome === 'auto' ||
      b.forceNextOutcome === 'house_win' ||
      b.forceNextOutcome === 'down' ||
      b.forceNextOutcome === 'seven' ||
      b.forceNextOutcome === 'up'
    ) {
      target.forceNextOutcome = b.forceNextOutcome;
    }
    if (b.forceNextSum === null || b.forceNextSum === '') {
      target.forceNextSum = null;
    } else if (b.forceNextSum !== undefined) {
      const s = Math.floor(Number(b.forceNextSum));
      if (Number.isInteger(s) && s >= 2 && s <= 12) target.forceNextSum = s;
    }

    addSecurityLog(
      'GAME_SETTINGS',
      `Updated 7 Up 7 Down controls (enabled: ${target.enabled}, outcome: ${target.forceNextOutcome}, sum: ${target.forceNextSum ?? 'auto'})`,
      req.currentUser!.email || 'admin',
      getClientIp(req)
    );
    scheduleSave();
    broadcast('games:updated', { games: getSortedPublicGames() });
    return res.json({ gameControls: controls, lobbyGames: store.games });
  }

  if (gid === 'super_ace') {
    const target = getSuperAceConfig();
    if (typeof b.enabled === 'boolean') {
      target.enabled = b.enabled;
      const lobbyMatch = (store.games || []).find((g) => g.launchType === 'super_ace');
      if (lobbyMatch) lobbyMatch.enabled = b.enabled;
    }
    if (b.minBet !== undefined) {
      const v = roundTwo(Number(b.minBet));
      if (Number.isFinite(v) && v >= 1 && v <= 15000) target.minBet = v;
    }
    if (b.maxBet !== undefined) {
      const v = roundTwo(Number(b.maxBet));
      if (Number.isFinite(v) && v >= target.minBet && v <= 100000) target.maxBet = v;
    }
    if (b.winChancePercent !== undefined) {
      const v = Math.floor(Number(b.winChancePercent));
      if (Number.isFinite(v) && v >= 5 && v <= 90) target.winChancePercent = v;
    }
    if (b.scatterChancePercent !== undefined) {
      const v = Math.floor(Number(b.scatterChancePercent));
      if (Number.isFinite(v) && v >= 0 && v <= 60) target.scatterChancePercent = v;
    }
    if (b.goldenCardPercent !== undefined) {
      const v = Math.floor(Number(b.goldenCardPercent));
      if (Number.isFinite(v) && v >= 0 && v <= 70) target.goldenCardPercent = v;
    }
    if (b.maxMultiplier !== undefined) {
      const v = Math.floor(Number(b.maxMultiplier));
      if (Number.isFinite(v) && v >= 10 && v <= 2000) target.maxMultiplier = v;
    }
    if (typeof b.buyBonusEnabled === 'boolean') {
      target.buyBonusEnabled = b.buyBonusEnabled;
    }
    if (b.buyBonusPriceMultiplier !== undefined) {
      const v = Math.floor(Number(b.buyBonusPriceMultiplier));
      if (Number.isFinite(v) && v >= 15 && v <= 150) target.buyBonusPriceMultiplier = v;
    }
    if (
      b.forceNextOutcome === 'auto' ||
      b.forceNextOutcome === 'win' ||
      b.forceNextOutcome === 'big_combo' ||
      b.forceNextOutcome === 'golden_wild' ||
      b.forceNextOutcome === 'free_spins' ||
      b.forceNextOutcome === 'loss'
    ) {
      target.forceNextOutcome = b.forceNextOutcome;
    }

    addSecurityLog(
      'GAME_SETTINGS',
      `Updated Super Ace controls (enabled: ${target.enabled}, win%: ${target.winChancePercent}, scatter%: ${target.scatterChancePercent}, next: ${target.forceNextOutcome})`,
      req.currentUser!.email || 'admin',
      getClientIp(req)
    );
    scheduleSave();
    broadcast('games:updated', { games: getSortedPublicGames() });
    return res.json({ gameControls: controls, lobbyGames: store.games });
  }

  if (gid === 'money_coming') {
    const target = getMoneyComingConfig();
    if (typeof b.enabled === 'boolean') {
      target.enabled = b.enabled;
      const lobbyMatch = (store.games || []).find((g) => g.launchType === 'money_coming');
      if (lobbyMatch) lobbyMatch.enabled = b.enabled;
    }
    if (b.minBet !== undefined) {
      const v = roundTwo(Number(b.minBet));
      if (Number.isFinite(v) && v >= 1 && v <= 10000) target.minBet = v;
    }
    if (b.maxBet !== undefined) {
      const v = roundTwo(Number(b.maxBet));
      if (Number.isFinite(v) && v >= target.minBet && v <= 100000) target.maxBet = v;
    }
    if (b.winChancePercent !== undefined) {
      const v = Math.floor(Number(b.winChancePercent));
      if (Number.isFinite(v) && v >= 5 && v <= 90) target.winChancePercent = v;
    }
    if (b.specialChancePercent !== undefined) {
      const v = Math.floor(Number(b.specialChancePercent));
      if (Number.isFinite(v) && v >= 0 && v <= 85) target.specialChancePercent = v;
    }
    if (b.maxMultiplier !== undefined) {
      const v = Math.floor(Number(b.maxMultiplier));
      if (Number.isFinite(v) && v >= 10 && v <= 500) target.maxMultiplier = v;
    }
    if (
      b.forceNextOutcome === 'auto' ||
      b.forceNextOutcome === 'win' ||
      b.forceNextOutcome === 'big_win' ||
      b.forceNextOutcome === 'respin' ||
      b.forceNextOutcome === 'wheel' ||
      b.forceNextOutcome === 'loss'
    ) {
      target.forceNextOutcome = b.forceNextOutcome;
    }

    addSecurityLog(
      'GAME_SETTINGS',
      `Updated Money Coming controls (enabled: ${target.enabled}, win%: ${target.winChancePercent}, next: ${target.forceNextOutcome})`,
      req.currentUser!.email || 'admin',
      getClientIp(req)
    );
    scheduleSave();
    broadcast('games:updated', { games: getSortedPublicGames() });
    return res.json({ gameControls: controls, lobbyGames: store.games });
  }

  if (gid === 'garuda') {
    const target = getGarudaConfig();
    if (typeof b.enabled === 'boolean') {
      target.enabled = b.enabled;
      const lobbyMatch = (store.games || []).find((g) => g.launchType === 'garuda');
      if (lobbyMatch) lobbyMatch.enabled = b.enabled;
    }
    if (b.minBet !== undefined) {
      const v = roundTwo(Number(b.minBet));
      if (Number.isFinite(v) && v >= 0.05 && v <= 15000) target.minBet = v;
    }
    if (b.maxBet !== undefined) {
      const v = roundTwo(Number(b.maxBet));
      if (Number.isFinite(v) && v >= target.minBet && v <= 100000) target.maxBet = v;
    }
    if (b.winChancePercent !== undefined) {
      const v = Math.floor(Number(b.winChancePercent));
      if (Number.isFinite(v) && v >= 5 && v <= 90) target.winChancePercent = v;
    }
    if (b.nudgeChancePercent !== undefined) {
      const v = Math.floor(Number(b.nudgeChancePercent));
      if (Number.isFinite(v) && v >= 0 && v <= 85) target.nudgeChancePercent = v;
    }
    if (b.maxMultiplier !== undefined) {
      const v = Math.floor(Number(b.maxMultiplier));
      if (Number.isFinite(v) && v >= 5 && v <= 500) target.maxMultiplier = v;
    }
    if (
      b.forceNextOutcome === 'auto' ||
      b.forceNextOutcome === 'win' ||
      b.forceNextOutcome === 'big_win' ||
      b.forceNextOutcome === 'nudge' ||
      b.forceNextOutcome === 'loss'
    ) {
      target.forceNextOutcome = b.forceNextOutcome;
    }

    addSecurityLog(
      'GAME_SETTINGS',
      `Updated Fortune Garuda 500 controls (enabled: ${target.enabled}, win%: ${target.winChancePercent}, next: ${target.forceNextOutcome})`,
      req.currentUser!.email || 'admin',
      getClientIp(req)
    );
    scheduleSave();
    broadcast('games:updated', { games: getSortedPublicGames() });
    return res.json({ gameControls: controls, lobbyGames: store.games });
  }

  const target = controls[gid];

  if (typeof b.enabled === 'boolean') {
    target.enabled = b.enabled;
    const lobbyMatch = (store.games || []).find((g) => g.launchType === gid);
    if (lobbyMatch) lobbyMatch.enabled = b.enabled;
  }
  if (b.minBet !== undefined) {
    const v = Math.floor(Number(b.minBet));
    if (Number.isFinite(v) && v >= 1 && v <= 100000) target.minBet = v;
  }
  if (b.maxBet !== undefined) {
    const v = Math.floor(Number(b.maxBet));
    if (Number.isFinite(v) && v >= target.minBet && v <= 1000000) target.maxBet = v;
  }
  if (b.maxMultiplier !== undefined) {
    const v = Number(b.maxMultiplier);
    if (Number.isFinite(v) && v >= 1.5 && v <= 1000) target.maxMultiplier = roundTwo(v);
  }

  if (b.flightMode === 'auto' || b.flightMode === 'manual' || b.flightMode === 'free') {
    target.flightMode = b.flightMode;
    const engine = extraCrashEngines[gid];
    if (engine.phase === 'FLYING') {
      if (b.flightMode === 'free' || b.flightMode === 'manual') {
        if (!target.nextCrashTarget) {
          engine.targetCrashPoint = null;
          engine.controlSource = 'free_stop';
        }
      }
    }
    broadcastExtraCrashSnapshot(gid, 'crash:state');
  }
  if (b.flightSpeed !== undefined) {
    const sp = Number(b.flightSpeed);
    if (Number.isFinite(sp) && sp >= 0.4 && sp <= 2.5) target.flightSpeed = roundTwo(sp);
  }
  if (b.waitingSeconds !== undefined) {
    const w = Math.floor(Number(b.waitingSeconds));
    if (Number.isFinite(w) && w >= 3 && w <= 30) target.waitingSeconds = w;
  }
  if (b.nextCrashTarget === null || b.nextCrashTarget === '') {
    target.nextCrashTarget = null;
  } else if (b.nextCrashTarget !== undefined) {
    const t = roundTwo(Number(b.nextCrashTarget));
    if (Number.isFinite(t) && t >= 1.01 && t <= 1000) target.nextCrashTarget = t;
  }

  addSecurityLog(
    'GAME_SETTINGS',
    `Updated ${gid} controls (enabled: ${target.enabled})`,
    req.currentUser!.email || 'admin',
    getClientIp(req)
  );
  scheduleSave();
  broadcast('games:updated', { games: getSortedPublicGames() });
  res.json({ gameControls: controls, lobbyGames: store.games });
});

app.post('/api/admin/game-control/reset-stats', requireAdmin, (_req, res) => {
  store.miniGameStats = createDefaultMiniGameStats();
  store.miniGameRounds = [];
  scheduleSave();
  res.json({ ok: true, stats: store.miniGameStats, recentRounds: [] });
});

// ---- AUTH ROUTES ----
app.post('/api/auth/email/register', (req, res) => {
  if (store.settings.siteLocked) {
    return res.status(503).json({
      error:
        store.settings.siteLockMessage ||
        'Website is temporarily locked by Admin.',
    });
  }
  if (store.settings.allowRegistrations === false) {
    return res.status(403).json({
      error: 'New user registrations are currently closed by Admin.',
    });
  }
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (email === LOCKED_ADMIN_EMAIL) {
    return res.status(403).json({
      error: 'This email already belongs to an account. Please use Email Log In.',
      suggestedMode: 'login',
      suggestedProvider: 'email',
    });
  }
  const existing = store.users.find((u) => u.email?.toLowerCase() === email);
  if (existing) {
    return res.status(409).json({
      error:
        existing.provider === 'email'
          ? 'An account with this email already exists. Please Log In.'
          : 'This email is already linked to another account. Please use Mobile Number or a different email.',
      suggestedMode: existing.provider === 'email' ? 'login' : 'register',
      suggestedProvider: existing.provider === 'email' ? 'email' : 'phone',
    });
  }

  const { hash, salt } = hashPassword(password);
  const referrer = resolveReferrerByInviteCode(req.body?.inviteCode || req.body?.refCode);
  const user: StoredUser = {
    id: `u-${crypto.randomUUID()}`,
    name,
    email,
    passwordHash: hash,
    passwordSalt: salt,
    provider: 'email',
    role: 'user',
    balance: 0,
    totalDeposited: 0,
    hasDeposited: false,
    firstDepositBonusClaimed: false,
    referredBy: referrer ? referrer.id : undefined,
    createdAt: new Date().toISOString(),
  };

  store.users.push(user);
  ensureInviteCode(user);
  const token = generateToken();
  store.sessions[token] = user.id;
  saveStoreSync();

  res.status(201).json({ token, user: toPublicUser(user), isNewUser: true });
});

app.post('/api/auth/email/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const ip = getClientIp(req);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!password) {
    return res.status(400).json({ error: 'Please enter your password.' });
  }
  if (store.settings.siteLocked && email !== LOCKED_ADMIN_EMAIL) {
    return res.status(503).json({
      error:
        store.settings.siteLockMessage ||
        'Website is temporarily locked by Admin.',
    });
  }

  const failKey = `${email}|${ip}`;
  const failInfo = loginFailures.get(failKey);
  if (failInfo && failInfo.lockedUntil > Date.now()) {
    const mins = Math.max(1, Math.ceil((failInfo.lockedUntil - Date.now()) / 60_000));
    return res.status(429).json({
      error: `Too many failed attempts. Login locked for ${mins} minute(s).`,
    });
  }

  const existingAny = store.users.find((u) => u.email?.toLowerCase() === email);
  if (existingAny && existingAny.provider !== 'email') {
    return res.status(409).json({
      error: 'This email does not have a password login. Please log in with Mobile Number or create a new Email account.',
      suggestedMode: 'login',
      suggestedProvider: 'phone',
    });
  }

  const user = existingAny && existingAny.provider === 'email' ? existingAny : null;
  if (!user || !user.passwordHash || !user.passwordSalt) {
    return res.status(404).json({
      error: 'No email account found for this address. Please Sign Up first.',
      suggestedMode: 'register',
      suggestedProvider: 'email',
    });
  }
  if (user.blocked && user.role !== 'admin') {
    addSecurityLog('BLOCKED_LOGIN', `Blocked user tried to login: ${email}`, email, ip);
    return res.status(403).json({ error: 'This account has been blocked by Admin.' });
  }
  if (!verifyPassword(password, user.passwordHash, user.passwordSalt)) {
    const nextCount = (failInfo && failInfo.lockedUntil <= Date.now() ? 0 : failInfo?.count || 0) + 1;
    if (nextCount >= 5) {
      loginFailures.set(failKey, { count: nextCount, lockedUntil: Date.now() + 10 * 60_000 });
      addSecurityLog('LOGIN_LOCKOUT', `Locked ${email} for 10 min after 5 failed attempts`, email, ip);
      return res.status(429).json({
        error: 'Too many incorrect passwords. Login locked for 10 minutes.',
      });
    }
    loginFailures.set(failKey, { count: nextCount, lockedUntil: 0 });
    addSecurityLog('FAILED_LOGIN', `Incorrect password attempt (${nextCount}/5) for ${email}`, email, ip);
    return res.status(401).json({ error: 'Incorrect password. Please try again.' });
  }

  loginFailures.delete(failKey);
  const token = generateToken();
  store.sessions[token] = user.id;
  saveStoreSync();

  res.json({ token, user: toPublicUser(user), isNewUser: false });
});

app.post('/api/auth/phone/send-otp', (req, res) => {
  if (store.settings.siteLocked) {
    return res.status(503).json({
      error:
        store.settings.siteLockMessage ||
        'Website is temporarily locked by Admin.',
    });
  }
  const phone = normalizePakistanPhone(req.body?.phone);
  if (!phone) {
    return res.status(400).json({
      error: 'Enter a valid Pakistani mobile number (e.g. 03001234567 or 3001234567).',
    });
  }

  const rawMode = req.body?.mode;
  const mode: 'register' | 'login' | 'auto' =
    rawMode === 'register' || rawMode === 'login' ? rawMode : 'auto';
  if (mode === 'register' && store.settings.allowRegistrations === false) {
    return res.status(403).json({
      error: 'New user registrations are currently closed by Admin.',
    });
  }

  const existing = store.users.find((u) => {
    const normalized = normalizePakistanPhone(u.phone);
    return normalized ? normalized === phone : u.phone === phone;
  });

  if (mode === 'register' && existing) {
    return res.status(409).json({
      error: 'This mobile number already has an account. Please Log In instead.',
      suggestedMode: 'login',
      suggestedProvider: 'phone',
    });
  }
  if (mode === 'login' && !existing) {
    return res.status(404).json({
      error: `No account found for +92 ${phone}. Please Sign Up first.`,
      suggestedMode: 'register',
      suggestedProvider: 'phone',
    });
  }

  const prev = pendingOtps.get(phone);
  const now = Date.now();
  if (prev && now - prev.sentAt < 20_000) {
    const waitSec = Math.ceil((20_000 - (now - prev.sentAt)) / 1000);
    return res.status(429).json({
      error: `Please wait ${waitSec}s before requesting a new OTP.`,
    });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  pendingOtps.set(phone, {
    code,
    expiresAt: now + 5 * 60 * 1000,
    sentAt: now,
    attempts: 0,
    mode,
  });

  res.json({
    sent: true,
    phone,
    mode,
    demoOtp: code,
    resendAfterSeconds: 20,
    message: '6-digit verification code generated.',
  });
});

app.post('/api/auth/phone/verify-otp', (req, res) => {
  const phone = normalizePakistanPhone(req.body?.phone);
  if (!phone) {
    return res.status(400).json({ error: 'Enter a valid Pakistani mobile number.' });
  }
  const otp = String(req.body?.otp || '').replace(/\D/g, '').trim();
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const rawMode = req.body?.mode;
  const requestedMode: 'register' | 'login' | 'auto' =
    rawMode === 'register' || rawMode === 'login' ? rawMode : 'auto';

  const record = pendingOtps.get(phone);
  if (!record || record.expiresAt < Date.now()) {
    pendingOtps.delete(phone);
    return res.status(400).json({ error: 'OTP expired or not requested. Please resend OTP.' });
  }
  if (record.attempts >= 5) {
    pendingOtps.delete(phone);
    return res.status(429).json({ error: 'Too many wrong attempts. Please request a new OTP.' });
  }
  if (!otp || otp.length !== 6 || !timingSafeStringEqual(record.code, otp)) {
    record.attempts += 1;
    const left = Math.max(0, 5 - record.attempts);
    if (left === 0) pendingOtps.delete(phone);
    return res.status(400).json({
      error: left > 0 ? `Incorrect OTP code. ${left} attempts remaining.` : 'Too many wrong attempts. Request a new OTP.',
    });
  }

  pendingOtps.delete(phone);

  let user = store.users.find((u) => {
    const normalized = normalizePakistanPhone(u.phone);
    return normalized ? normalized === phone : u.phone === phone;
  });

  const effectiveMode = requestedMode !== 'auto' ? requestedMode : record.mode;
  let isNewUser = false;

  if (effectiveMode === 'login') {
    if (!user) {
      return res.status(404).json({
        error: `No account found for +92 ${phone}. Please Sign Up first.`,
        suggestedMode: 'register',
        suggestedProvider: 'phone',
      });
    }
    if (user.blocked) {
      return res.status(403).json({ error: 'This account has been blocked by Admin.' });
    }
  } else if (effectiveMode === 'register') {
    if (store.settings.allowRegistrations === false) {
      return res.status(403).json({
        error: 'New user registrations are currently closed by Admin.',
      });
    }
    if (user) {
      return res.status(409).json({
        error: 'This mobile number already has an account. Please Log In instead.',
        suggestedMode: 'login',
        suggestedProvider: 'phone',
      });
    }
    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    const phoneReferrer = resolveReferrerByInviteCode(req.body?.inviteCode || req.body?.refCode);
    user = {
      id: `u-${crypto.randomUUID()}`,
      name,
      phone,
      provider: 'phone',
      role: 'user',
      balance: 0,
      totalDeposited: 0,
      hasDeposited: false,
      firstDepositBonusClaimed: false,
      referredBy: phoneReferrer ? phoneReferrer.id : undefined,
      createdAt: new Date().toISOString(),
    };
    store.users.push(user);
    ensureInviteCode(user);
    isNewUser = true;
  } else if (!user) {
    const phoneReferrer = resolveReferrerByInviteCode(req.body?.inviteCode || req.body?.refCode);
    user = {
      id: `u-${crypto.randomUUID()}`,
      name: name || `Pilot ${phone.slice(-4)}`,
      phone,
      provider: 'phone',
      role: 'user',
      balance: 0,
      totalDeposited: 0,
      hasDeposited: false,
      firstDepositBonusClaimed: false,
      referredBy: phoneReferrer ? phoneReferrer.id : undefined,
      createdAt: new Date().toISOString(),
    };
    store.users.push(user);
    ensureInviteCode(user);
    isNewUser = true;
  }

  const token = generateToken();
  store.sessions[token] = user.id;
  saveStoreSync();

  res.json({ token, user: toPublicUser(user), isNewUser });
});

app.post('/api/auth/social', (_req, res) => {
  return res.status(410).json({
    error: 'Google and Facebook login are disabled. Please use Mobile Number or Email.',
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: toPublicUser(req.currentUser!) });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  if (req.authToken) {
    delete store.sessions[req.authToken];
    saveStoreSync();
  }
  res.json({ ok: true });
});

// ---- WALLET ROUTES ----
app.get('/api/wallet/transactions', requireAuth, (req: AuthedRequest, res) => {
  const mine = store.transactions
    .filter((t) => t.userId === req.currentUser!.id)
    .slice(0, 50)
    .map(sanitizeTxForClient);
  res.json({ transactions: mine });
});

app.post('/api/wallet/deposit', requireAuth, (req: AuthedRequest, res) => {
  const amount = roundTwo(Number(req.body?.amount));
  const rawMethod = String(req.body?.method || 'JazzCash').slice(0, 30);
  const allowedDepositMethods = ['JazzCash', 'EasyPaisa', 'SadaPay', 'NayaPay', 'Crypto'];
  const method = allowedDepositMethods.includes(rawMethod) ? rawMethod : '';
  const channelLabel = String(req.body?.channel || '').trim().slice(0, 40);
  const accountName = String(req.body?.accountName || '').trim().slice(0, 80);
  const accountNumber = String(req.body?.accountNumber || '').trim().slice(0, 120);
  const reference = String(req.body?.reference || '').trim().slice(0, 100);
  const isCrypto = method === 'Crypto';
  const usdRate = Number(store.settings.cryptoUsdRate) > 0 ? Number(store.settings.cryptoUsdRate) : 280;
  let finalAmount = amount;
  let finalReference = reference || (channelLabel ? `${channelLabel} · TID-${Date.now().toString().slice(-6)}` : '');

  if (!method) {
    return res.status(400).json({
      error: 'Please use JazzCash, Easypaisa, SadaPay, NayaPay, or Crypto QR deposit.',
    });
  }
  if (isCrypto) {
    const usdAmount = roundTwo(Number(req.body?.usdAmount));
    if (!Number.isFinite(usdAmount) || usdAmount < 1 || usdAmount > 1000) {
      return res.status(400).json({
        error: 'Crypto deposit limit is $1 to $1,000 USD.',
      });
    }
    finalAmount = roundTwo(usdAmount * usdRate);
    finalReference = reference
      ? `$${usdAmount.toFixed(2)} USD · ${reference}`
      : `$${usdAmount.toFixed(2)} USD · ${store.settings.cryptoNetwork || 'USDT TRC20'}`;
    if (!accountNumber || accountNumber.replace(/[^a-zA-Z0-9]/g, '').length < 6) {
      return res.status(400).json({ error: 'Please enter a valid crypto wallet address or Pay ID.' });
    }
  } else {
    if (!Number.isFinite(amount) || amount < store.settings.minLimit || amount > store.settings.maxLimit) {
      return res.status(400).json({
        error: `Deposit limit is ${store.settings.minLimit.toLocaleString('en-PK')} PKR to ${store.settings.maxLimit.toLocaleString('en-PK')} PKR.`,
      });
    }
    if (!accountNumber || accountNumber.replace(/\D/g, '').length < 8) {
      return res.status(400).json({ error: 'Please enter a valid account number.' });
    }
  }
  if (!accountName || accountName.length < 2) {
    return res.status(400).json({ error: isCrypto ? 'Please enter your wallet label or name.' : 'Please enter the account holder name.' });
  }

  const auto = store.settings.autoApproveDeposits;
  const tx: StoredTransaction = {
    id: `tx-${crypto.randomUUID()}`,
    userId: req.currentUser!.id,
    userName: req.currentUser!.name,
    type: 'deposit',
    amount: finalAmount,
    method,
    accountName,
    accountNumber,
    reference: finalReference || `TID-${Date.now().toString().slice(-6)}`,
    hasProof: false,
    status: auto ? 'approved' : 'pending',
    createdAt: new Date().toISOString(),
    reviewedAt: auto ? new Date().toISOString() : undefined,
  };

  store.transactions.unshift(tx);
  if (auto) {
    applyFirstDepositAndReferralBonuses(req.currentUser!, tx);
  }
  scheduleSave();
  emitWalletTxUpdated(tx);

  res.status(201).json({
    transaction: sanitizeTxForClient(tx),
    balance: roundTwo(req.currentUser!.balance),
    user: toPublicUser(req.currentUser!),
  });
});

// ---- RECEIVING ACCOUNTS & PAYMENT PIN ----
const ALLOWED_RECEIVING_METHODS: ReceivingMethod[] = ['JazzCash', 'EasyPaisa', 'SadaPay', 'NayaPay', 'Bank Transfer', 'Crypto'];

app.get('/api/wallet/accounts', requireAuth, (req: AuthedRequest, res) => {
  const list = (store.receivingAccounts || [])
    .filter((a) => a.userId === req.currentUser!.id)
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  res.json({ accounts: list });
});

app.post('/api/wallet/accounts', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.currentUser!.id;
  const rawMethod = String(req.body?.method || '');
  if (!ALLOWED_RECEIVING_METHODS.includes(rawMethod as ReceivingMethod)) {
    return res.status(400).json({ error: 'Select JazzCash, EasyPaisa, SadaPay, NayaPay, Bank Transfer, or Crypto.' });
  }
  const method = rawMethod as ReceivingMethod;
  const bankName = String(req.body?.bankName || '').trim().slice(0, 60);
  const accountName = String(req.body?.accountName || '').trim().slice(0, 80);
  const accountNumber = String(req.body?.accountNumber || '').trim().slice(0, 120);
  const makeDefault = Boolean(req.body?.isDefault);

  if (method === 'Bank Transfer' && bankName.length < 2) {
    return res.status(400).json({ error: 'Please select or enter your bank name.' });
  }
  if (method === 'Crypto' && bankName.length < 2) {
    return res.status(400).json({ error: 'Please select your crypto network (e.g. USDT TRC20).' });
  }
  if (!accountName || accountName.length < 2) {
    return res.status(400).json({ error: 'Please enter the account holder name.' });
  }
  const digitsOnly = accountNumber.replace(/\D/g, '');
  if (method === 'Crypto') {
    const cleanAlphaNum = accountNumber.replace(/[^a-zA-Z0-9]/g, '');
    if (cleanAlphaNum.length < 6) {
      return res.status(400).json({ error: 'Enter a valid crypto wallet address or Pay ID.' });
    }
  } else if (method === 'Bank Transfer') {
    const cleanAlphaNum = accountNumber.replace(/[^a-zA-Z0-9]/g, '');
    if (cleanAlphaNum.length < 8) {
      return res.status(400).json({ error: 'Enter a valid bank account number or IBAN.' });
    }
  } else if (digitsOnly.length < 10 || digitsOnly.length > 13) {
    return res.status(400).json({ error: `Enter a valid ${method} mobile number (e.g. 03001234567).` });
  }

  if (!Array.isArray(store.receivingAccounts)) store.receivingAccounts = [];
  const mine = store.receivingAccounts.filter((a) => a.userId === userId);
  if (mine.length >= 10) {
    return res.status(400).json({ error: 'Maximum 10 receiving accounts allowed. Delete one first.' });
  }
  const duplicate = mine.some(
    (a) =>
      a.method === method &&
      a.accountNumber.replace(/\s+/g, '').toLowerCase() ===
        accountNumber.replace(/\s+/g, '').toLowerCase()
  );
  if (duplicate) {
    return res.status(409).json({ error: 'This receiving account is already saved.' });
  }

  const shouldBeDefault = mine.length === 0 || makeDefault;
  if (shouldBeDefault) {
    for (const acc of store.receivingAccounts) {
      if (acc.userId === userId) acc.isDefault = false;
    }
  }

  const created: ReceivingAccount = {
    id: `ra-${crypto.randomUUID()}`,
    userId,
    method,
    bankName: method === 'Bank Transfer' || method === 'Crypto' ? bankName : undefined,
    accountName,
    accountNumber,
    isDefault: shouldBeDefault,
    createdAt: new Date().toISOString(),
  };

  store.receivingAccounts.unshift(created);
  scheduleSave();

  const updated = store.receivingAccounts
    .filter((a) => a.userId === userId)
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  res.status(201).json({
    account: created,
    accounts: updated,
    user: toPublicUser(req.currentUser!),
  });
});

app.post('/api/wallet/accounts/:id/default', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.currentUser!.id;
  if (!Array.isArray(store.receivingAccounts)) store.receivingAccounts = [];
  const target = store.receivingAccounts.find((a) => a.id === req.params.id && a.userId === userId);
  if (!target) {
    return res.status(404).json({ error: 'Receiving account not found.' });
  }
  for (const acc of store.receivingAccounts) {
    if (acc.userId === userId) acc.isDefault = acc.id === target.id;
  }
  scheduleSave();
  const updated = store.receivingAccounts
    .filter((a) => a.userId === userId)
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  res.json({ accounts: updated, user: toPublicUser(req.currentUser!) });
});

app.delete('/api/wallet/accounts/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.currentUser!.id;
  if (!Array.isArray(store.receivingAccounts)) store.receivingAccounts = [];
  const idx = store.receivingAccounts.findIndex((a) => a.id === req.params.id && a.userId === userId);
  if (idx === -1) {
    return res.status(404).json({ error: 'Receiving account not found.' });
  }
  const [removed] = store.receivingAccounts.splice(idx, 1);
  if (removed.isDefault) {
    const nextDefault = store.receivingAccounts.find((a) => a.userId === userId);
    if (nextDefault) nextDefault.isDefault = true;
  }
  scheduleSave();
  const updated = store.receivingAccounts
    .filter((a) => a.userId === userId)
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  res.json({ accounts: updated, user: toPublicUser(req.currentUser!) });
});

app.post('/api/wallet/pin', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const currentPin = String(req.body?.currentPin || '').trim();
  const newPin = String(req.body?.newPin || '').trim();

  if (!/^\d{4,6}$/.test(newPin)) {
    return res.status(400).json({ error: 'Payment password must be 4 to 6 digits.' });
  }
  if (user.paymentPinHash && user.paymentPinSalt) {
    if (!currentPin || !verifyPassword(currentPin, user.paymentPinHash, user.paymentPinSalt)) {
      return res.status(401).json({ error: 'Current payment password is incorrect.' });
    }
  }
  const { hash, salt } = hashPassword(newPin);
  user.paymentPinHash = hash;
  user.paymentPinSalt = salt;
  scheduleSave();
  res.json({ ok: true, user: toPublicUser(user) });
});

app.post('/api/wallet/withdraw', requireAuth, (req: AuthedRequest, res) => {
  const amount = roundTwo(Number(req.body?.amount));
  const receivingAccountId =
    typeof req.body?.receivingAccountId === 'string' ? req.body.receivingAccountId.trim() : '';
  const paymentPin = String(req.body?.paymentPin || '').trim();

  let method = String(req.body?.method || 'JazzCash').slice(0, 30);
  let accountName = String(req.body?.accountName || '').trim().slice(0, 80);
  let accountNumber = String(req.body?.accountNumber || '').trim().slice(0, 40);
  let reference = String(req.body?.reference || '').trim().slice(0, 80);

  if (receivingAccountId) {
    const saved = (store.receivingAccounts || []).find(
      (a) => a.id === receivingAccountId && a.userId === req.currentUser!.id
    );
    if (!saved) {
      return res.status(404).json({ error: 'Selected receiving account was not found.' });
    }
    method = saved.method;
    accountName = saved.accountName;
    accountNumber = saved.accountNumber;
    if (!reference) {
      reference = saved.bankName ? `${saved.bankName} Payout` : `${saved.method} Payout`;
    }
  }

  if (req.currentUser!.paymentPinHash && req.currentUser!.paymentPinSalt) {
    if (!paymentPin || !verifyPassword(paymentPin, req.currentUser!.paymentPinHash, req.currentUser!.paymentPinSalt)) {
      return res.status(401).json({ error: 'Invalid payment password. Please enter your withdrawal PIN.' });
    }
  }

  const isCryptoWithdraw = method === 'Crypto';
  const usdRate = Number(store.settings.cryptoUsdRate) > 0 ? Number(store.settings.cryptoUsdRate) : 280;
  let finalAmount = amount;
  let finalRef = reference;

  if (isCryptoWithdraw) {
    const usdAmount = roundTwo(Number(req.body?.usdAmount));
    if (!Number.isFinite(usdAmount) || usdAmount < 1 || usdAmount > 1000) {
      return res.status(400).json({
        error: 'Crypto withdrawal limit is $1 to $1,000 USD.',
      });
    }
    finalAmount = roundTwo(usdAmount * usdRate);
    finalRef = `$${usdAmount.toFixed(2)} USD · ${reference || 'Crypto Payout'}`;
  } else {
    if (!Number.isFinite(amount) || amount < store.settings.minLimit || amount > store.settings.maxLimit) {
      return res.status(400).json({
        error: `Withdrawal limit is ${store.settings.minLimit.toLocaleString('en-PK')} PKR to ${store.settings.maxLimit.toLocaleString('en-PK')} PKR.`,
      });
    }
  }
  if (!accountName || accountName.length < 2) {
    return res.status(400).json({ error: 'Please add or select a receiving account first.' });
  }
  if (isCryptoWithdraw) {
    if (!accountNumber || accountNumber.replace(/[^a-zA-Z0-9]/g, '').length < 6) {
      return res.status(400).json({ error: 'Please enter a valid crypto wallet address or Pay ID.' });
    }
  } else if (!accountNumber || accountNumber.replace(/\D/g, '').length < 8) {
    return res.status(400).json({ error: 'Please enter a valid JazzCash / EasyPaisa / Bank account number.' });
  }
  if (!req.currentUser!.hasDeposited || (req.currentUser!.totalDeposited || 0) <= 0) {
    return res.status(400).json({
      error: 'Deposit at least once before withdrawing. Only deposited and earned balance can be withdrawn.',
    });
  }
  if (req.currentUser!.balance < finalAmount) {
    return res.status(400).json({ error: 'Insufficient balance for this withdrawal.' });
  }

  req.currentUser!.balance = roundTwo(req.currentUser!.balance - finalAmount);
  const auto = store.settings.autoApproveWithdrawals;

  const tx: StoredTransaction = {
    id: `tx-${crypto.randomUUID()}`,
    userId: req.currentUser!.id,
    userName: req.currentUser!.name,
    type: 'withdraw',
    amount: finalAmount,
    method,
    accountName,
    accountNumber,
    reference: finalRef || `${method} Payout`,
    status: auto ? 'approved' : 'pending',
    createdAt: new Date().toISOString(),
    reviewedAt: auto ? new Date().toISOString() : undefined,
  };

  store.transactions.unshift(tx);
  notifyUserBalance(req.currentUser!.id);
  scheduleSave();
  emitWalletTxUpdated(tx);

  res.status(201).json({
    transaction: sanitizeTxForClient(tx),
    balance: roundTwo(req.currentUser!.balance),
    user: toPublicUser(req.currentUser!),
  });
});

// ---- GAME ROUTES ----
app.get('/api/game/state', requireAuth, (req: AuthedRequest, res) => {
  res.json(buildSnapshot(req.currentUser?.role === 'admin'));
});

app.post('/api/game/bet', requireAuth, (req: AuthedRequest, res) => {
  if (flight.phase !== 'WAITING') {
    return res.status(400).json({ error: 'Round already in flight. Wait for next takeoff.' });
  }
  const slot: 1 | 2 = req.body?.slot === 2 ? 2 : 1;
  const amount = roundTwo(Number(req.body?.amount));
  const rawAuto = req.body?.autoCashout;
  const autoCashout =
    rawAuto !== null && rawAuto !== undefined && rawAuto !== '' && Number(rawAuto) >= 1.05
      ? roundTwo(Math.min(Number(rawAuto), 1000))
      : null;

  if (!Number.isFinite(amount) || amount < 10 || amount > store.settings.maxLimit) {
    return res.status(400).json({
      error: `Bet must be between 10 PKR and ${store.settings.maxLimit.toLocaleString('en-PK')} PKR.`,
    });
  }
  const existing = flight.activeBets.find(
    (b) => b.userId === req.currentUser!.id && b.slot === slot && b.status === 'active'
  );
  if (existing) {
    return res.status(400).json({ error: `Slot ${slot} already has an active bet.` });
  }
  if (req.currentUser!.balance < amount) {
    return res.status(400).json({ error: 'Insufficient balance. Deposit credits in Wallet.' });
  }

  req.currentUser!.balance = roundTwo(req.currentUser!.balance - amount);
  const bet: ActiveBet = {
    id: `b-${crypto.randomUUID()}`,
    userId: req.currentUser!.id,
    userName: req.currentUser!.name,
    slot,
    amount,
    autoCashout,
    status: 'active',
    placedAt: new Date().toISOString(),
  };

  flight.activeBets.push(bet);
  scheduleSave();
  notifyUserBalance(req.currentUser!.id);
  broadcast('flight:bets', { activeBets: flight.activeBets });

  res.status(201).json({ bet, balance: roundTwo(req.currentUser!.balance) });
});

app.post('/api/game/cancel', requireAuth, (req: AuthedRequest, res) => {
  if (flight.phase !== 'WAITING') {
    return res.status(400).json({ error: 'Cannot cancel once the plane has taken off.' });
  }
  const slot: 1 | 2 = req.body?.slot === 2 ? 2 : 1;
  const idx = flight.activeBets.findIndex(
    (b) => b.userId === req.currentUser!.id && b.slot === slot && b.status === 'active'
  );
  if (idx === -1) {
    return res.status(404).json({ error: 'No active bet found in this slot.' });
  }
  const [removed] = flight.activeBets.splice(idx, 1);
  req.currentUser!.balance = roundTwo(req.currentUser!.balance + removed.amount);
  scheduleSave();
  notifyUserBalance(req.currentUser!.id);
  broadcast('flight:bets', { activeBets: flight.activeBets });

  res.json({ refunded: removed.amount, balance: roundTwo(req.currentUser!.balance) });
});

app.post('/api/game/cashout', requireAuth, (req: AuthedRequest, res) => {
  if (flight.phase !== 'FLYING') {
    return res.status(400).json({ error: 'Plane is not currently in flight.' });
  }
  const slot: 1 | 2 = req.body?.slot === 2 ? 2 : 1;
  const bet = flight.activeBets.find(
    (b) => b.userId === req.currentUser!.id && b.slot === slot && b.status === 'active'
  );
  if (!bet) {
    return res.status(404).json({ error: 'No active bet to cash out.' });
  }

  const mult = roundTwo(flight.multiplier);
  const winAmount = roundTwo(bet.amount * mult);
  bet.status = 'cashed_out';
  bet.cashoutMultiplier = mult;
  bet.winAmount = winAmount;

  req.currentUser!.balance = roundTwo(req.currentUser!.balance + winAmount);
  scheduleSave();
  notifyUserBalance(req.currentUser!.id);
  broadcast('flight:bets', { activeBets: flight.activeBets });

  res.json({
    cashoutMultiplier: mult,
    winAmount,
    balance: roundTwo(req.currentUser!.balance),
  });
});

// ---- ADMIN ROUTES ----
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  res.json({
    settings: store.settings,
    users: store.users.map(toPublicUser),
    transactions: store.transactions.slice(0, 100).map(sanitizeTxForClient),
    rounds: store.rounds.slice(0, 50),
    currentTargetActive: flight.phase === 'FLYING' ? flight.targetCrashPoint : null,
    securityLogs: (store.securityLogs || []).slice(0, 60),
  });
});

app.post('/api/admin/flight/stop', requireAdmin, (_req, res) => {
  if (flight.phase !== 'FLYING') {
    return res.status(400).json({ error: 'No plane is flying right now.' });
  }
  const stoppedAt = roundTwo(flight.multiplier);
  triggerCrash(stoppedAt, 'force_stop');
  res.json({ stoppedAt, roundNumber: flight.roundNumber });
});

app.post('/api/admin/flight/start', requireAdmin, (_req, res) => {
  if (flight.phase === 'FLYING') {
    return res.status(400).json({ error: 'Flight is already active.' });
  }
  beginFlyingPhase();
  res.json({ started: true, roundNumber: flight.roundNumber });
});

app.post('/api/admin/flight/target', requireAdmin, (req, res) => {
  const raw = req.body?.target;
  if (raw === null || raw === undefined || raw === '') {
    store.settings.nextCrashTarget = null;
    if (flight.phase === 'FLYING') {
      flight.targetCrashPoint = null;
      flight.controlSource = 'free_stop';
    }
    scheduleSave();
    return res.json({ target: null, appliedLive: flight.phase === 'FLYING' });
  }

  const parsed = roundTwo(Number(raw));
  if (!Number.isFinite(parsed) || parsed < 1.01 || parsed > 1000) {
    return res.status(400).json({ error: 'Target multiplier must be between 1.01× and 1000×.' });
  }

  store.settings.nextCrashTarget = parsed;
  let appliedLive = false;
  if (flight.phase === 'FLYING' && parsed > flight.multiplier) {
    flight.targetCrashPoint = parsed;
    flight.controlSource = 'manual_target';
    appliedLive = true;
  }
  scheduleSave();

  res.json({ target: parsed, appliedLive });
});

app.post('/api/admin/settings', requireAdmin, (req, res) => {
  const body = req.body || {};
  if (body.minLimit !== undefined) {
    const min = Math.floor(Number(body.minLimit));
    if (Number.isFinite(min) && min >= 1 && min <= 100000) {
      store.settings.minLimit = min;
    }
  }
  if (body.maxLimit !== undefined) {
    const max = Math.floor(Number(body.maxLimit));
    if (Number.isFinite(max) && max >= store.settings.minLimit && max <= 1000000) {
      store.settings.maxLimit = max;
    }
  }
  if (typeof body.autoApproveDeposits === 'boolean') {
    store.settings.autoApproveDeposits = body.autoApproveDeposits;
  }
  if (typeof body.autoApproveWithdrawals === 'boolean') {
    store.settings.autoApproveWithdrawals = body.autoApproveWithdrawals;
  }
  if (typeof body.siteLocked === 'boolean') {
    const changed = Boolean(store.settings.siteLocked) !== body.siteLocked;
    store.settings.siteLocked = body.siteLocked;
    if (changed) {
      addSecurityLog(
        body.siteLocked ? 'SITE_LOCKED' : 'SITE_UNLOCKED',
        body.siteLocked
          ? 'Website locked to Owner Admin only.'
          : 'Website unlocked for all players.',
        LOCKED_ADMIN_EMAIL,
        getClientIp(req)
      );
      if (body.siteLocked) {
        // Kick non-admin active WebSocket sessions immediately
        if (wss) {
          for (const client of wss.clients) {
            const c = client as WsClient;
            if (c.readyState === WebSocket.OPEN && c.role !== 'admin') {
              c.send(
                JSON.stringify({
                  type: 'settings:updated',
                  payload: buildPublicSettings(false),
                })
              );
            }
          }
        }
      }
    }
  }
  if (typeof body.siteLockMessage === 'string') {
    store.settings.siteLockMessage = body.siteLockMessage.trim().slice(0, 220);
  }
  if (typeof body.allowRegistrations === 'boolean') {
    const changed = (store.settings.allowRegistrations !== false) !== body.allowRegistrations;
    store.settings.allowRegistrations = body.allowRegistrations;
    if (changed) {
      addSecurityLog(
        body.allowRegistrations ? 'SIGNUPS_OPENED' : 'SIGNUPS_PAUSED',
        body.allowRegistrations ? 'New user signups enabled.' : 'New user signups paused.',
        LOCKED_ADMIN_EMAIL,
        getClientIp(req)
      );
    }
  }
  if (body.flightMode === 'auto' || body.flightMode === 'manual' || body.flightMode === 'free') {
    store.settings.flightMode = body.flightMode;
    if (flight.phase === 'FLYING' && body.flightMode === 'free') {
      flight.targetCrashPoint = null;
      flight.controlSource = 'free_stop';
    }
  }
  if (body.flightSpeed !== undefined) {
    const sp = Number(body.flightSpeed);
    if (Number.isFinite(sp) && sp >= 0.4 && sp <= 2.5) {
      store.settings.flightSpeed = sp;
    }
  }
  if (body.waitingSeconds !== undefined) {
    const ws = Math.floor(Number(body.waitingSeconds));
    if (Number.isFinite(ws) && ws >= 3 && ws <= 30) {
      store.settings.waitingSeconds = ws;
    }
  }
  if (typeof body.jazzCashName === 'string') {
    store.settings.jazzCashName = body.jazzCashName.trim().slice(0, 60);
  }
  if (typeof body.jazzCashNumber === 'string') {
    store.settings.jazzCashNumber = body.jazzCashNumber.trim().slice(0, 30);
  }
  if (typeof body.easyPaisaName === 'string') {
    store.settings.easyPaisaName = body.easyPaisaName.trim().slice(0, 60);
  }
  if (typeof body.easyPaisaNumber === 'string') {
    store.settings.easyPaisaNumber = body.easyPaisaNumber.trim().slice(0, 30);
  }
  if (typeof body.sadaPayName === 'string') {
    store.settings.sadaPayName = body.sadaPayName.trim().slice(0, 60);
  }
  if (typeof body.sadaPayNumber === 'string') {
    store.settings.sadaPayNumber = body.sadaPayNumber.trim().slice(0, 30);
  }
  if (typeof body.nayaPayName === 'string') {
    store.settings.nayaPayName = body.nayaPayName.trim().slice(0, 60);
  }
  if (typeof body.nayaPayNumber === 'string') {
    store.settings.nayaPayNumber = body.nayaPayNumber.trim().slice(0, 30);
  }
  if (typeof body.cryptoNetwork === 'string') {
    store.settings.cryptoNetwork = body.cryptoNetwork.trim().slice(0, 30) || 'USDT TRC20';
  }
  if (typeof body.cryptoWalletAddress === 'string') {
    store.settings.cryptoWalletAddress = body.cryptoWalletAddress.trim().slice(0, 120);
  }
  if (body.cryptoUsdRate !== undefined) {
    const rate = Number(body.cryptoUsdRate);
    if (Number.isFinite(rate) && rate >= 1 && rate <= 2000) {
      store.settings.cryptoUsdRate = roundTwo(rate);
    }
  }
  if (typeof body.bankName === 'string') {
    store.settings.bankName = body.bankName.trim().slice(0, 60);
  }
  if (typeof body.bankAccountName === 'string') {
    store.settings.bankAccountName = body.bankAccountName.trim().slice(0, 60);
  }
  if (typeof body.bankAccountNumber === 'string') {
    store.settings.bankAccountNumber = body.bankAccountNumber.trim().slice(0, 40);
  }

  // Handle QR code uploads/removals safely
  const qrSlots: {
    bodyKey: 'jazzCashQrImage' | 'easyPaisaQrImage' | 'sadaPayQrImage' | 'nayaPayQrImage' | 'bankQrImage' | 'cryptoQrImage';
    settingKey: 'jazzCashQrUrl' | 'easyPaisaQrUrl' | 'sadaPayQrUrl' | 'nayaPayQrUrl' | 'bankQrUrl' | 'cryptoQrUrl';
    prefix: string;
  }[] = [
    { bodyKey: 'jazzCashQrImage', settingKey: 'jazzCashQrUrl', prefix: 'qr-jc' },
    { bodyKey: 'easyPaisaQrImage', settingKey: 'easyPaisaQrUrl', prefix: 'qr-ep' },
    { bodyKey: 'sadaPayQrImage', settingKey: 'sadaPayQrUrl', prefix: 'qr-sp' },
    { bodyKey: 'nayaPayQrImage', settingKey: 'nayaPayQrUrl', prefix: 'qr-np' },
    { bodyKey: 'bankQrImage', settingKey: 'bankQrUrl', prefix: 'qr-bank' },
    { bodyKey: 'cryptoQrImage', settingKey: 'cryptoQrUrl', prefix: 'qr-cr' },
  ];

  for (const slot of qrSlots) {
    if (body[slot.bodyKey] === null) {
      removeQrFileByUrl(store.settings[slot.settingKey]);
      store.settings[slot.settingKey] = '';
    } else if (typeof body[slot.bodyKey] === 'string' && body[slot.bodyKey].startsWith('data:image/')) {
      try {
        const saved = saveValidatedImageDataUrl(body[slot.bodyKey], QR_UPLOAD_DIR, slot.prefix);
        removeQrFileByUrl(store.settings[slot.settingKey]);
        store.settings[slot.settingKey] = `/api/media/qr/${saved.filename}`;
      } catch (err) {
        return res.status(400).json({
          error: err instanceof Error ? err.message : 'Invalid QR code image.',
        });
      }
    }
  }

  scheduleSave();
  broadcastSettingsUpdated();

  res.json({ settings: store.settings });
});

app.post('/api/admin/transactions/:id/review', requireAdmin, (req, res) => {
  const { id } = req.params;
  const action = req.body?.action;
  if (action !== 'approve' && action !== 'reject') {
    return res.status(400).json({ error: 'Action must be approve or reject.' });
  }
  const tx = store.transactions.find((t) => t.id === id);
  if (!tx) return res.status(404).json({ error: 'Transaction not found.' });
  if (tx.status !== 'pending') {
    return res.status(400).json({ error: 'Transaction already reviewed.' });
  }

  const user = store.users.find((u) => u.id === tx.userId);
  tx.status = action === 'approve' ? 'approved' : 'rejected';
  tx.reviewedAt = new Date().toISOString();

  if (user) {
    if (tx.type === 'deposit' && action === 'approve') {
      applyFirstDepositAndReferralBonuses(user, tx);
    } else if (tx.type === 'withdraw' && action === 'reject') {
      // Refund withheld withdrawal
      user.balance = roundTwo(user.balance + tx.amount);
      notifyUserBalance(user.id);
    }
  }

  scheduleSave();
  emitWalletTxUpdated(tx);
  res.json({ transaction: sanitizeTxForClient(tx), user: user ? toPublicUser(user) : null });
});

app.post('/api/admin/users/:id/balance', requireAdmin, (req, res) => {
  const user = store.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const mode = req.body?.mode;
  const amount = roundTwo(Number(req.body?.amount));
  if (!Number.isFinite(amount) || amount < 0 || amount > 10000000) {
    return res.status(400).json({ error: 'Enter a valid amount.' });
  }

  if (mode === 'add') {
    user.balance = roundTwo(user.balance + amount);
    if (amount > 0) {
      user.totalDeposited = roundTwo((user.totalDeposited || 0) + amount);
      user.hasDeposited = true;
    }
  } else if (mode === 'subtract') {
    user.balance = roundTwo(Math.max(0, user.balance - amount));
  } else if (mode === 'set') {
    user.balance = amount;
    if (amount === 0) {
      user.totalDeposited = 0;
      user.hasDeposited = false;
    } else if (!user.hasDeposited) {
      user.totalDeposited = amount;
      user.hasDeposited = true;
    }
  } else return res.status(400).json({ error: 'Invalid balance mode.' });

  scheduleSave();
  notifyUserBalance(user.id);
  res.json({ user: toPublicUser(user) });
});

app.post('/api/admin/users/:id/role', requireAdmin, (_req, res) => {
  return res.status(403).json({
    error: 'Admin access is permanently locked to the single owner email.',
  });
});

app.post('/api/admin/users/:id/block', requireAdmin, (req: AuthedRequest, res) => {
  const user = store.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  if (user.role === 'admin' || user.email?.toLowerCase() === LOCKED_ADMIN_EMAIL) {
    return res.status(403).json({ error: 'Cannot block the owner admin account.' });
  }
  user.blocked = Boolean(req.body?.blocked);
  if (user.blocked) {
    revokeUserSessionsAndSockets(user.id);
  }
  addSecurityLog(
    user.blocked ? 'USER_BLOCKED' : 'USER_UNBLOCKED',
    `${user.blocked ? 'Blocked' : 'Unblocked'} player ${user.name} (${user.email || user.phone || user.id})`,
    req.currentUser!.email || 'admin',
    getClientIp(req)
  );
  scheduleSave();
  res.json({ user: toPublicUser(user) });
});

app.post('/api/admin/security/logout-all', requireAdmin, (req: AuthedRequest, res) => {
  const adminId = req.currentUser!.id;
  let revokedCount = 0;
  for (const [tok, uid] of Object.entries(store.sessions)) {
    if (uid !== adminId || tok !== req.authToken) {
      delete store.sessions[tok];
      revokedCount += 1;
    }
  }
  if (wss) {
    for (const client of wss.clients) {
      const c = client as WsClient;
      if (c.readyState === WebSocket.OPEN && c.role !== 'admin') {
        c.close(4003, 'Signed out by admin');
      }
    }
  }
  addSecurityLog(
    'GLOBAL_LOGOUT',
    `Revoked ${revokedCount} active session(s) across other devices.`,
    req.currentUser!.email || 'admin',
    getClientIp(req)
  );
  scheduleSave();
  res.json({ ok: true, revokedCount });
});

app.post('/api/admin/change-password', requireAdmin, (req: AuthedRequest, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  const admin = req.currentUser!;

  if (!admin.passwordHash || !admin.passwordSalt || !verifyPassword(currentPassword, admin.passwordHash, admin.passwordSalt)) {
    addSecurityLog('ADMIN_PW_FAIL', 'Incorrect current password on admin password change.', admin.email || 'admin', getClientIp(req));
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }

  const { hash, salt } = hashPassword(newPassword);
  admin.passwordHash = hash;
  admin.passwordSalt = salt;

  // Revoke other sessions for this admin account so only current device stays logged in
  for (const [tok, uid] of Object.entries(store.sessions)) {
    if (uid === admin.id && tok !== req.authToken) {
      delete store.sessions[tok];
    }
  }

  addSecurityLog('ADMIN_PW_CHANGED', 'Owner admin password updated and other sessions revoked.', admin.email || 'admin', getClientIp(req));
  saveStoreSync();
  res.json({ ok: true, message: 'Admin password updated successfully.' });
});

// ---- PROFILE & SUPPORT CHAT ROUTES ----
app.get('/api/referral/summary', requireAuth, (req: AuthedRequest, res) => {
  const me = req.currentUser!;
  const myCode = ensureInviteCode(me);
  const invitedUsers = store.users
    .filter((u) => u.referredBy === me.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const qualifiedCount = me.referralQualifiedCount || invitedUsers.filter((u) => u.referralBonusPaid).length;
  const totalBonusEarned = roundTwo(
    me.referralBonusEarned ||
      invitedUsers.reduce((sum, u) => sum + (u.referralBonusPaidAmount || 0), 0)
  );
  const { current, next } = getReferralLevelServer(qualifiedCount);

  res.json({
    inviteCode: myCode,
    minDepositPkr: REFERRAL_MIN_DEPOSIT_PKR,
    totalInvited: invitedUsers.length,
    qualifiedCount,
    totalBonusEarned,
    currentLevel: current.level,
    currentRewardPerFriend: current.rewardPerFriend,
    nextLevel: next ? next.level : null,
    nextLevelTarget: next ? next.minFriends : current.minFriends,
    nextLevelReward: next ? next.rewardPerFriend : null,
    friends: invitedUsers.slice(0, 50).map((f) => ({
      id: f.id,
      name: f.name,
      joinedAt: f.createdAt,
      hasDeposited: Boolean(f.hasDeposited || (f.totalDeposited || 0) > 0),
      totalDeposited: roundTwo(f.totalDeposited || 0),
      bonusPaid: Boolean(f.referralBonusPaid),
      bonusAmount: roundTwo(f.referralBonusPaidAmount || 0),
    })),
  });
});

app.post('/api/profile/update', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  if (typeof req.body?.name === 'string') {
    const clean = req.body.name.trim().slice(0, 60);
    if (clean.length < 2) {
      return res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    }
    user.name = clean;
  }
  if (typeof req.body?.avatarId === 'string') {
    const allowed = ['fox', 'tiger', 'eagle', 'robot'];
    if (!allowed.includes(req.body.avatarId)) {
      return res.status(400).json({ error: 'Invalid avatar choice.' });
    }
    user.avatarId = req.body.avatarId as 'fox' | 'tiger' | 'eagle' | 'robot';
  }
  scheduleSave();
  res.json({ user: toPublicUser(user) });
});

function emitSupportMessage(msgObj: SupportMessage) {
  if (!wss) return;
  const payload = JSON.stringify({ type: 'support:message', payload: msgObj });
  for (const client of wss.clients) {
    const c = client as WsClient;
    if (c.readyState !== WebSocket.OPEN) continue;
    const recipient = store.users.find((u) => u.id === c.userId);
    if (
      c.userId === msgObj.userId ||
      (recipient?.role === 'admin' && recipient.email?.toLowerCase() === LOCKED_ADMIN_EMAIL)
    ) {
      c.send(payload);
    }
  }
}

app.get('/api/support/messages', requireAuth, (req: AuthedRequest, res) => {
  const all = store.supportMessages || [];
  const mine = all.filter((m) => m.userId === req.currentUser!.id).slice(-100);
  res.json({ messages: mine });
});

app.post('/api/support/messages', requireAuth, (req: AuthedRequest, res) => {
  const text = String(req.body?.text || '').trim().slice(0, 600);
  if (!text) {
    return res.status(400).json({ error: 'Please write a message first.' });
  }
  if (!store.supportMessages) store.supportMessages = [];
  const msgObj: SupportMessage = {
    id: `sm-${crypto.randomUUID()}`,
    userId: req.currentUser!.id,
    userName: req.currentUser!.name,
    senderRole: 'user',
    text,
    createdAt: new Date().toISOString(),
  };
  store.supportMessages.push(msgObj);
  if (store.supportMessages.length > 500) {
    store.supportMessages = store.supportMessages.slice(-500);
  }
  scheduleSave();
  emitSupportMessage(msgObj);
  res.status(201).json({ message: msgObj });
});

app.get('/api/admin/support', requireAdmin, (_req, res) => {
  const all = store.supportMessages || [];
  res.json({ messages: all.slice(-300) });
});

app.post('/api/admin/support/:userId/reply', requireAdmin, (req, res) => {
  const targetUser = store.users.find((u) => u.id === req.params.userId);
  if (!targetUser) return res.status(404).json({ error: 'Player not found.' });
  const text = String(req.body?.text || '').trim().slice(0, 600);
  if (!text) {
    return res.status(400).json({ error: 'Reply cannot be empty.' });
  }
  if (!store.supportMessages) store.supportMessages = [];
  const msgObj: SupportMessage = {
    id: `sm-${crypto.randomUUID()}`,
    userId: targetUser.id,
    userName: targetUser.name,
    senderRole: 'admin',
    text,
    createdAt: new Date().toISOString(),
  };
  store.supportMessages.push(msgObj);
  if (store.supportMessages.length > 500) {
    store.supportMessages = store.supportMessages.slice(-500);
  }
  scheduleSave();
  emitSupportMessage(msgObj);
  res.status(201).json({ message: msgObj });
});

registerArcadeRoutes(app, {
  getControls: () => {
    if (!store.arcadeControls) store.arcadeControls = createDefaultArcadeControls();
    return store.arcadeControls;
  },
  getStats: () => {
    if (!store.arcadeStats) store.arcadeStats = createDefaultArcadeStats();
    return store.arcadeStats;
  },
  getHistory: (gameId) => {
    if (!Array.isArray(store.arcadeHistory)) store.arcadeHistory = [];
    return store.arcadeHistory.filter((h) => h.gameId === gameId).slice(0, 20);
  },
  pushHistory: (entry) => {
    if (!Array.isArray(store.arcadeHistory)) store.arcadeHistory = [];
    store.arcadeHistory.unshift(entry);
    if (store.arcadeHistory.length > 250) {
      store.arcadeHistory = store.arcadeHistory.slice(0, 250);
    }
  },
  save: () => scheduleSave(),
  sendBalance: (userId) => notifyUserBalance(userId),
  logSecurity: (event, detail, actor, ip) => addSecurityLog(event, detail, actor, ip),
  getClientIp: (req) => getClientIp(req),
  requireAuth: (req, res, next) => requireAuth(req as AuthedRequest, res, next),
  requireAdmin: (req, res, next) => requireAdmin(req as AuthedRequest, res, next),
  syncLobbyEnabled: (gameId, enabled) => {
    const lobby = (store.games || []).find((g) => g.launchType === gameId);
    if (lobby) {
      lobby.enabled = enabled;
      broadcast('games:updated', { games: getSortedPublicGames() });
    }
  },
});

registerTrendingRoutes(app, {
  getControls: () => {
    if (!store.trendingControls) store.trendingControls = createDefaultTrendingControls();
    return store.trendingControls;
  },
  getStats: () => {
    if (!store.trendingStats) store.trendingStats = createDefaultTrendingStats();
    return store.trendingStats;
  },
  getHistory: (gameId) => {
    if (!Array.isArray(store.trendingHistory)) store.trendingHistory = [];
    return store.trendingHistory.filter((h) => h.gameId === gameId).slice(0, 20);
  },
  pushHistory: (entry) => {
    if (!Array.isArray(store.trendingHistory)) store.trendingHistory = [];
    store.trendingHistory.unshift(entry);
    if (store.trendingHistory.length > 300) {
      store.trendingHistory = store.trendingHistory.slice(0, 300);
    }
  },
  save: () => scheduleSave(),
  sendBalance: (userId) => notifyUserBalance(userId),
  logSecurity: (event, detail, actor, ip) => addSecurityLog(event, detail, actor, ip),
  getClientIp: (req) => getClientIp(req),
  requireAuth: (req, res, next) => requireAuth(req as AuthedRequest, res, next),
  requireAdmin: (req, res, next) => requireAdmin(req as AuthedRequest, res, next),
  syncLobbyEnabled: (gameId, enabled) => {
    const lobby = (store.games || []).find((g) => g.launchType === gameId);
    if (lobby) {
      lobby.enabled = enabled;
      broadcast('games:updated', { games: getSortedPublicGames() });
    }
  },
});

registerUltraRoutes(app, {
  getControls: () => {
    if (!store.ultraControls) store.ultraControls = createDefaultUltraControls();
    return store.ultraControls;
  },
  getStats: () => {
    if (!store.ultraStats) store.ultraStats = createDefaultUltraStats();
    return store.ultraStats;
  },
  getHistory: (gameId) => {
    if (!Array.isArray(store.ultraHistory)) store.ultraHistory = [];
    return store.ultraHistory.filter((h) => h.gameId === gameId).slice(0, 20);
  },
  pushHistory: (entry) => {
    if (!Array.isArray(store.ultraHistory)) store.ultraHistory = [];
    store.ultraHistory.unshift(entry);
    if (store.ultraHistory.length > 500) {
      store.ultraHistory = store.ultraHistory.slice(0, 500);
    }
  },
  save: () => scheduleSave(),
  sendBalance: (userId) => notifyUserBalance(userId),
  logSecurity: (event, detail, actor, ip) => addSecurityLog(event, detail, actor, ip),
  getClientIp: (req) => getClientIp(req),
  requireAuth: (req, res, next) => requireAuth(req as AuthedRequest, res, next),
  requireAdmin: (req, res, next) => requireAdmin(req as AuthedRequest, res, next),
  syncLobbyEnabled: (gameId, enabled) => {
    const lobby = (store.games || []).find((g) => g.launchType === gameId);
    if (lobby) {
      lobby.enabled = enabled;
      broadcast('games:updated', { games: getSortedPublicGames() });
    }
  },
});

// ============================================================
// SERVER STARTUP (VITE MIDDLEWARE IN DEV, STATIC IN PROD)
// ============================================================
async function start() {
  const server = http.createServer(app);
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WsClient, req) => {
    try {
      const url = new URL(req.url || '/ws', 'http://localhost');
      const token = url.searchParams.get('token');
      const user = getUserByToken(token);
      if (user) {
        ws.userId = user.id;
        ws.role = user.role;
      }
    } catch {
      // anonymous viewer ok for initial handshake, auth enforced on mutations
    }

    ws.send(JSON.stringify({ type: 'flight:state', payload: buildSnapshot(ws.role === 'admin') }));
    (['aviator_x', 'rocket'] as CrashGameId[]).forEach((gid) => {
      ws.send(
        JSON.stringify({
          type: 'crash:state',
          payload: { gameId: gid, snapshot: buildExtraCrashSnapshot(gid, ws.role === 'admin') },
        })
      );
    });

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(String(raw));
        if (parsed.type === 'auth' && typeof parsed.token === 'string') {
          const user = getUserByToken(parsed.token);
          if (user) {
            ws.userId = user.id;
            ws.role = user.role;
            ws.send(JSON.stringify({ type: 'flight:state', payload: buildSnapshot(user.role === 'admin') }));
            (['aviator_x', 'rocket'] as CrashGameId[]).forEach((gid) => {
              ws.send(
                JSON.stringify({
                  type: 'crash:state',
                  payload: { gameId: gid, snapshot: buildExtraCrashSnapshot(gid, user.role === 'admin') },
                })
              );
            });
          }
        }
      } catch {
        // ignore malformed packets
      }
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // Prevent Vite's client script from opening a dead HMR WebSocket when HMR is disabled.
    // All @vite/client exports (updateStyle, createHotContext, etc.) stay intact, and our
    // real game WebSocket (/ws) remains unaffected.
    app.use(async (req, res, next) => {
      if (req.url && req.url.startsWith('/@vite/client')) {
        try {
          const result = await vite.transformRequest(req.url);
          if (result?.code) {
            const patched = result.code
              .replace(
                'transport.connect(createHMRHandler(handleMessage));',
                '/* HMR WebSocket disabled */'
              )
              .replace(
                /this\.transport\.send\(payload\)\.catch\([\s\S]*?\}\);/,
                '/* HMR send disabled */'
              );
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.status(200).send(patched);
            return;
          }
        } catch {
          // fall through to vite.middlewares
        }
      }
      next();
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`AeroPulse Aviator server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
