import crypto from 'crypto';
import type { Express, NextFunction, Request, Response } from 'express';

export type TrendingGameId =
  | 'baccarat'
  | 'blackjack'
  | 'sic_bo'
  | 'teen_patti'
  | 'keno'
  | 'goal_strike'
  | 'scratch_card'
  | 'royal_poker'
  | 'fortune_54'
  | 'color_prediction'
  | 'balloon_pop'
  | 'vault_heist'
  | 'red_dog'
  | 'olympus_slots';

export type TrendingForcedOutcome = 'auto' | 'win' | 'big_win' | 'loss';

export interface TrendingControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  winChancePercent: number;
  maxMultiplier: number;
  forceNextOutcome: TrendingForcedOutcome;
}

export interface TrendingStats {
  rounds: number;
  totalBets: number;
  totalPayouts: number;
}

export interface TrendingHistoryEntry {
  id: string;
  gameId: TrendingGameId;
  userName: string;
  bet: number;
  multiplier: number;
  winAmount: number;
  won: boolean;
  summary: string;
  createdAt: string;
}

export interface TrendingLobbyDef {
  id: string;
  gameId: TrendingGameId;
  title: string;
  provider: string;
  category: 'Hot' | 'Mini Games' | 'Slot' | 'Cards' | 'Fishing';
  isHot: boolean;
  accentColor: string;
  sortOrder: number;
}

export const TRENDING_GAME_IDS: TrendingGameId[] = [
  'olympus_slots',
  'baccarat',
  'blackjack',
  'sic_bo',
  'teen_patti',
  'goal_strike',
  'color_prediction',
  'balloon_pop',
  'fortune_54',
  'keno',
  'royal_poker',
  'scratch_card',
  'vault_heist',
  'red_dog',
];

export const TRENDING_LOBBY_GAMES: TrendingLobbyDef[] = [
  { id: 'game-olympus-slots-main', gameId: 'olympus_slots', title: 'Slots Olympus', provider: 'VIP SLOTS', category: 'Slot', isHot: true, accentColor: '#F5B942', sortOrder: 21 },
  { id: 'game-baccarat-main', gameId: 'baccarat', title: 'VIP Baccarat', provider: 'LIVE TABLE', category: 'Cards', isHot: true, accentColor: '#10B981', sortOrder: 22 },
  { id: 'game-blackjack-main', gameId: 'blackjack', title: 'Blackjack 21', provider: 'LIVE TABLE', category: 'Cards', isHot: true, accentColor: '#F5B942', sortOrder: 23 },
  { id: 'game-sic-bo-main', gameId: 'sic_bo', title: 'Sic Bo', provider: 'VIP DICE', category: 'Mini Games', isHot: true, accentColor: '#E5092F', sortOrder: 24 },
  { id: 'game-teen-patti-main', gameId: 'teen_patti', title: 'Teen Patti', provider: 'LIVE TABLE', category: 'Cards', isHot: true, accentColor: '#DC2626', sortOrder: 25 },
  { id: 'game-goal-strike-main', gameId: 'goal_strike', title: 'Goal Strike', provider: 'TURBO SPORTS', category: 'Mini Games', isHot: true, accentColor: '#10B981', sortOrder: 26 },
  { id: 'game-color-prediction-main', gameId: 'color_prediction', title: 'Color Trade', provider: 'TRENDING', category: 'Mini Games', isHot: true, accentColor: '#8B5CF6', sortOrder: 27 },
  { id: 'game-balloon-pop-main', gameId: 'balloon_pop', title: 'Crash Balloon', provider: 'TURBO CRASH', category: 'Mini Games', isHot: true, accentColor: '#F59E0B', sortOrder: 28 },
  { id: 'game-fortune-54-main', gameId: 'fortune_54', title: 'Fortune 54', provider: 'GAME SHOW', category: 'Slot', isHot: true, accentColor: '#EAB308', sortOrder: 29 },
  { id: 'game-keno-main', gameId: 'keno', title: 'Keno 40', provider: 'AEROPULSE', category: 'Mini Games', isHot: false, accentColor: '#3B82F6', sortOrder: 30 },
  { id: 'game-royal-poker-main', gameId: 'royal_poker', title: 'Royal Poker', provider: 'VIDEO POKER', category: 'Cards', isHot: false, accentColor: '#F5B942', sortOrder: 31 },
  { id: 'game-scratch-card-main', gameId: 'scratch_card', title: 'Gold Scratch', provider: 'INSTANT WIN', category: 'Slot', isHot: false, accentColor: '#FBBF24', sortOrder: 32 },
  { id: 'game-vault-heist-main', gameId: 'vault_heist', title: 'Vault Heist', provider: 'AEROPULSE', category: 'Mini Games', isHot: false, accentColor: '#10B981', sortOrder: 33 },
  { id: 'game-red-dog-main', gameId: 'red_dog', title: 'Red Dog', provider: 'LIVE TABLE', category: 'Cards', isHot: false, accentColor: '#EF4444', sortOrder: 34 },
];

export const TRENDING_GAME_TITLES: Record<TrendingGameId, string> = TRENDING_LOBBY_GAMES.reduce(
  (acc, g) => ({ ...acc, [g.gameId]: g.title }),
  {} as Record<TrendingGameId, string>
);

export const TRENDING_BUILTIN_IDS = new Set(TRENDING_LOBBY_GAMES.map((g) => g.id));

const DEFAULT_CTRL: TrendingControlConfig = {
  enabled: true,
  minBet: 20,
  maxBet: 50000,
  winChancePercent: 45,
  maxMultiplier: 250,
  forceNextOutcome: 'auto',
};

export function createDefaultTrendingControls(): Record<TrendingGameId, TrendingControlConfig> {
  return {
    olympus_slots: { ...DEFAULT_CTRL, winChancePercent: 42, maxMultiplier: 500 },
    baccarat: { ...DEFAULT_CTRL, winChancePercent: 48, maxMultiplier: 12 },
    blackjack: { ...DEFAULT_CTRL, winChancePercent: 47, maxMultiplier: 5 },
    sic_bo: { ...DEFAULT_CTRL, winChancePercent: 46, maxMultiplier: 150 },
    teen_patti: { ...DEFAULT_CTRL, winChancePercent: 47, maxMultiplier: 50 },
    goal_strike: { ...DEFAULT_CTRL, winChancePercent: 60, maxMultiplier: 32 },
    color_prediction: { ...DEFAULT_CTRL, winChancePercent: 47, maxMultiplier: 9 },
    balloon_pop: { ...DEFAULT_CTRL, winChancePercent: 56, maxMultiplier: 100 },
    fortune_54: { ...DEFAULT_CTRL, winChancePercent: 45, maxMultiplier: 40 },
    keno: { ...DEFAULT_CTRL, winChancePercent: 44, maxMultiplier: 100 },
    royal_poker: { ...DEFAULT_CTRL, winChancePercent: 48, maxMultiplier: 250 },
    scratch_card: { ...DEFAULT_CTRL, winChancePercent: 44, maxMultiplier: 50 },
    vault_heist: { ...DEFAULT_CTRL, winChancePercent: 58, maxMultiplier: 80 },
    red_dog: { ...DEFAULT_CTRL, winChancePercent: 47, maxMultiplier: 12 },
  };
}

export function createDefaultTrendingStats(): Record<TrendingGameId, TrendingStats> {
  return TRENDING_GAME_IDS.reduce(
    (acc, id) => ({ ...acc, [id]: { rounds: 0, totalBets: 0, totalPayouts: 0 } }),
    {} as Record<TrendingGameId, TrendingStats>
  );
}

const r2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;
const clamp = (n: number, min: number, max: number): number => Math.max(min, Math.min(max, n));
const randInt = (max: number): number => crypto.randomInt(0, max);
const randFloat = (): number => crypto.randomBytes(4).readUInt32BE(0) / 0x100000000;

interface Card {
  rank: number; // 2..14 (14=A)
  label: string;
  suit: 'S' | 'H' | 'D' | 'C';
  color: 'red' | 'black';
}

const SUITS: Array<'S' | 'H' | 'D' | 'C'> = ['S', 'H', 'D', 'C'];
const LABELS: Record<number, string> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

function makeDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank += 1) {
      deck.push({
        rank,
        label: LABELS[rank],
        suit,
        color: suit === 'H' || suit === 'D' ? 'red' : 'black',
      });
    }
  }
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = randInt(i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

function baccaratVal(c: Card): number {
  if (c.rank === 14) return 1;
  if (c.rank >= 10) return 0;
  return c.rank;
}

function baccaratTotal(cards: Card[]): number {
  return cards.reduce((sum, c) => sum + baccaratVal(c), 0) % 10;
}

function dealBaccaratHand(): { player: Card[]; banker: Card[]; pTotal: number; bTotal: number; winner: 'player' | 'banker' | 'tie' } {
  const deck = makeDeck();
  const player: Card[] = [deck.pop()!, deck.pop()!];
  const banker: Card[] = [deck.pop()!, deck.pop()!];
  let pTotal = baccaratTotal(player);
  let bTotal = baccaratTotal(banker);

  if (pTotal < 8 && bTotal < 8) {
    let pThird: Card | null = null;
    if (pTotal <= 5) {
      pThird = deck.pop()!;
      player.push(pThird);
      pTotal = baccaratTotal(player);
    }
    if (!pThird) {
      if (bTotal <= 5) {
        banker.push(deck.pop()!);
      }
    } else {
      const tv = baccaratVal(pThird);
      if (
        bTotal <= 2 ||
        (bTotal === 3 && tv !== 8) ||
        (bTotal === 4 && tv >= 2 && tv <= 7) ||
        (bTotal === 5 && tv >= 4 && tv <= 7) ||
        (bTotal === 6 && (tv === 6 || tv === 7))
      ) {
        banker.push(deck.pop()!);
      }
    }
    bTotal = baccaratTotal(banker);
  }

  const winner = pTotal > bTotal ? 'player' : bTotal > pTotal ? 'banker' : 'tie';
  return { player, banker, pTotal, bTotal, winner };
}

function bjTotal(cards: Card[]): number {
  let sum = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 14) {
      aces += 1;
      sum += 11;
    } else if (c.rank >= 10) {
      sum += 10;
    } else {
      sum += c.rank;
    }
  }
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces -= 1;
  }
  return sum;
}

function evalTeenPatti(cards: Card[]): { rank: number; name: string; tieBreak: number[] } {
  const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
  const suits = new Set(cards.map((c) => c.suit));
  const isFlush = suits.size === 1;
  const isTrail = ranks[0] === ranks[1] && ranks[1] === ranks[2];
  const isLowStraight = ranks[0] === 14 && ranks[1] === 3 && ranks[2] === 2;
  const isStraight = (ranks[0] - ranks[1] === 1 && ranks[1] - ranks[2] === 1) || isLowStraight;
  const straightTop = isLowStraight ? 13.5 : ranks[0];

  if (isTrail) return { rank: 6, name: 'Trail (Three of a Kind)', tieBreak: [ranks[0]] };
  if (isStraight && isFlush) return { rank: 5, name: 'Pure Sequence', tieBreak: [straightTop] };
  if (isStraight) return { rank: 4, name: 'Sequence', tieBreak: [straightTop] };
  if (isFlush) return { rank: 3, name: 'Color (Flush)', tieBreak: ranks };
  if (ranks[0] === ranks[1] || ranks[1] === ranks[2]) {
    const pair = ranks[1];
    const kicker = ranks[0] === ranks[1] ? ranks[2] : ranks[0];
    return { rank: 2, name: 'Pair', tieBreak: [pair, kicker] };
  }
  return { rank: 1, name: 'High Card', tieBreak: ranks };
}

function compareHandScore(a: { rank: number; tieBreak: number[] }, b: { rank: number; tieBreak: number[] }): number {
  if (a.rank !== b.rank) return a.rank > b.rank ? 1 : -1;
  for (let i = 0; i < Math.max(a.tieBreak.length, b.tieBreak.length); i += 1) {
    const av = a.tieBreak[i] ?? 0;
    const bv = b.tieBreak[i] ?? 0;
    if (av !== bv) return av > bv ? 1 : -1;
  }
  return 0;
}

function evalVideoPoker(cards: Card[]): { name: string; multiplier: number } {
  const rankCounts = new Map<number, number>();
  const suitCounts = new Map<string, number>();
  for (const c of cards) {
    rankCounts.set(c.rank, (rankCounts.get(c.rank) || 0) + 1);
    suitCounts.set(c.suit, (suitCounts.get(c.suit) || 0) + 1);
  }
  const counts = [...rankCounts.values()].sort((a, b) => b - a);
  const ranks = [...rankCounts.keys()].sort((a, b) => a - b);
  const isFlush = suitCounts.size === 1;
  const isWheel = ranks.length === 5 && ranks[0] === 2 && ranks[1] === 3 && ranks[2] === 4 && ranks[3] === 5 && ranks[4] === 14;
  const isStraight = (ranks.length === 5 && ranks[4] - ranks[0] === 4) || isWheel;

  if (isFlush && isStraight && ranks[0] === 10 && ranks[4] === 14) return { name: 'Royal Flush', multiplier: 250 };
  if (isFlush && isStraight) return { name: 'Straight Flush', multiplier: 50 };
  if (counts[0] === 4) return { name: 'Four of a Kind', multiplier: 25 };
  if (counts[0] === 3 && counts[1] === 2) return { name: 'Full House', multiplier: 9 };
  if (isFlush) return { name: 'Flush', multiplier: 6 };
  if (isStraight) return { name: 'Straight', multiplier: 4 };
  if (counts[0] === 3) return { name: 'Three of a Kind', multiplier: 3 };
  if (counts[0] === 2 && counts[1] === 2) return { name: 'Two Pair', multiplier: 2 };
  if (counts[0] === 2) {
    const pairRank = [...rankCounts.entries()].find(([, v]) => v === 2)?.[0] || 0;
    if (pairRank >= 11) return { name: 'Jacks or Better', multiplier: 1 };
  }
  return { name: 'No Win', multiplier: 0 };
}

const KENO_PAYTABLE: Record<number, Record<number, number>> = {
  1: { 1: 3.4 },
  2: { 1: 1.5, 2: 5 },
  3: { 2: 2.5, 3: 18 },
  4: { 2: 1.6, 3: 7, 4: 45 },
  5: { 2: 1.2, 3: 3.5, 4: 18, 5: 80 },
  6: { 3: 2.5, 4: 9, 5: 35, 6: 100 },
  7: { 3: 1.8, 4: 6, 5: 20, 6: 65, 7: 120 },
  8: { 4: 3.5, 5: 12, 6: 35, 7: 85, 8: 150 },
  9: { 4: 2.5, 5: 8, 6: 22, 7: 55, 8: 120, 9: 200 },
  10: { 4: 2, 5: 5, 6: 15, 7: 35, 8: 80, 9: 150, 10: 250 },
};

const FORTUNE_54_SEGMENTS: number[] = [
  1, 2, 1, 5, 1, 2, 1, 10, 1, 2, 1, 5, 1, 2, 1, 20, 1, 2,
  1, 5, 1, 2, 1, 1, 2, 1, 10, 1, 2, 1, 5, 1, 2, 1, 40, 1,
  2, 1, 5, 1, 2, 1, 10, 1, 2, 1, 5, 1, 2, 1, 20, 1, 2, 5,
];

const OLYMPUS_SYMBOLS = [
  { id: 'crown', label: 'Crown', mult: 12, weight: 8 },
  { id: 'hourglass', label: 'Hourglass', mult: 8, weight: 10 },
  { id: 'ring', label: 'Ring', mult: 5, weight: 12 },
  { id: 'chalice', label: 'Chalice', mult: 3.5, weight: 14 },
  { id: 'ruby', label: 'Ruby', mult: 2.4, weight: 18 },
  { id: 'sapphire', label: 'Sapphire', mult: 1.8, weight: 20 },
  { id: 'emerald', label: 'Emerald', mult: 1.4, weight: 22 },
  { id: 'amethyst', label: 'Amethyst', mult: 1.1, weight: 24 },
  { id: 'zeus', label: 'Zeus Scatter', mult: 20, weight: 5 },
] as const;

function pickOlympusSym(): string {
  const total = OLYMPUS_SYMBOLS.reduce((s, x) => s + x.weight, 0);
  let roll = randFloat() * total;
  for (const s of OLYMPUS_SYMBOLS) {
    roll -= s.weight;
    if (roll <= 0) return s.id;
  }
  return 'amethyst';
}

const SCRATCH_PRIZES = [
  { id: 'diamond', label: 'Diamond', mult: 50 },
  { id: 'crown', label: 'Crown', mult: 20 },
  { id: 'gold', label: 'Gold Bar', mult: 10 },
  { id: 'ruby', label: 'Ruby', mult: 5 },
  { id: 'emerald', label: 'Emerald', mult: 3 },
  { id: 'coin', label: 'Coin', mult: 2 },
  { id: 'clover', label: 'Clover', mult: 1.5 },
] as const;

const GOAL_MULTS = [1.92, 3.84, 7.68, 15.36, 30.72];
const VAULT_MULTS: Record<'safe' | 'normal' | 'heist', number[]> = {
  safe: [1.28, 1.68, 2.22, 2.94, 3.9, 5.2],
  normal: [1.55, 2.45, 3.9, 6.2, 9.8, 15.5],
  heist: [2.2, 5.0, 11.5, 26, 58, 80],
};

interface BlackjackSession {
  bet: number;
  deck: Card[];
  player: Card[];
  dealer: Card[];
  doubled: boolean;
  createdAt: number;
}

interface GoalSession {
  bet: number;
  round: number; // 0..5 goals scored
  kicks: Array<{ target: number; keeper: number; scored: boolean }>;
  createdAt: number;
}

interface BalloonSession {
  bet: number;
  pumps: number;
  burstAt: number;
  multiplier: number;
  createdAt: number;
}

interface VaultSession {
  bet: number;
  mode: 'safe' | 'normal' | 'heist';
  floor: number;
  opened: Array<{ row: number; pick: number; bombCols: number[] }>;
  createdAt: number;
}

interface PokerSession {
  bet: number;
  deck: Card[];
  hand: Card[];
  createdAt: number;
}

interface RedDogSession {
  bet: number;
  deck: Card[];
  card1: Card;
  card2: Card;
  spread: number;
  payoutMult: number;
  createdAt: number;
}

export interface TrendingUserLike {
  id: string;
  name: string;
  email?: string;
  balance: number;
  blocked?: boolean;
}

export interface TrendingStoreDeps {
  getControls: () => Record<TrendingGameId, TrendingControlConfig>;
  getStats: () => Record<TrendingGameId, TrendingStats>;
  getHistory: (gameId: TrendingGameId) => TrendingHistoryEntry[];
  pushHistory: (entry: TrendingHistoryEntry) => void;
  save: () => void;
  sendBalance: (userId: string, balance: number) => void;
  logSecurity: (event: string, detail: string, actor: string, ip?: string) => void;
  getClientIp: (req: Request) => string;
  requireAuth: (req: Request & { currentUser?: TrendingUserLike }, res: Response, next: NextFunction) => unknown;
  requireAdmin: (req: Request & { currentUser?: TrendingUserLike }, res: Response, next: NextFunction) => unknown;
  syncLobbyEnabled: (gameId: TrendingGameId, enabled: boolean) => void;
}

type AuthedReq = Request & { currentUser?: TrendingUserLike };

function consumeForce(ctrl: TrendingControlConfig): TrendingForcedOutcome {
  const f = ctrl.forceNextOutcome;
  if (f !== 'auto') ctrl.forceNextOutcome = 'auto';
  return f;
}

function isTrendingGameId(raw: string): raw is TrendingGameId {
  return (TRENDING_GAME_IDS as string[]).includes(raw);
}

export function registerTrendingRoutes(app: Express, deps: TrendingStoreDeps) {
  const bjSessions = new Map<string, BlackjackSession>();
  const goalSessions = new Map<string, GoalSession>();
  const balloonSessions = new Map<string, BalloonSession>();
  const vaultSessions = new Map<string, VaultSession>();
  const pokerSessions = new Map<string, PokerSession>();
  const redDogSessions = new Map<string, RedDogSession>();

  const recordOutcome = (
    gameId: TrendingGameId,
    user: TrendingUserLike,
    bet: number,
    multiplier: number,
    winAmount: number,
    summary: string
  ) => {
    const stats = deps.getStats()[gameId];
    stats.rounds += 1;
    stats.totalBets = r2(stats.totalBets + bet);
    stats.totalPayouts = r2(stats.totalPayouts + winAmount);

    deps.pushHistory({
      id: `trd-${crypto.randomUUID().slice(0, 10)}`,
      gameId,
      userName: user.name,
      bet: r2(bet),
      multiplier: r2(multiplier),
      winAmount: r2(winAmount),
      won: winAmount > 0,
      summary: summary.slice(0, 80),
      createdAt: new Date().toISOString(),
    });
    deps.save();
  };

  // ---------- Admin Controls ----------
  app.get('/api/admin/trending/controls', deps.requireAdmin, (_req, res) => {
    res.json({
      controls: deps.getControls(),
      stats: deps.getStats(),
      games: TRENDING_LOBBY_GAMES,
    });
  });

  app.post('/api/admin/trending/:gameId/control', deps.requireAdmin, (req: AuthedReq, res) => {
    const gameId = req.params.gameId;
    if (!isTrendingGameId(gameId)) return res.status(404).json({ error: 'Unknown trending game.' });
    const ctrl = deps.getControls()[gameId];

    if (typeof req.body?.enabled === 'boolean') {
      ctrl.enabled = req.body.enabled;
      deps.syncLobbyEnabled(gameId, ctrl.enabled);
    }
    if (req.body?.minBet !== undefined) {
      const v = Number(req.body.minBet);
      if (Number.isFinite(v) && v >= 5 && v <= 50000) ctrl.minBet = Math.round(v);
    }
    if (req.body?.maxBet !== undefined) {
      const v = Number(req.body.maxBet);
      if (Number.isFinite(v) && v >= ctrl.minBet && v <= 1_000_000) ctrl.maxBet = Math.round(v);
    }
    if (req.body?.winChancePercent !== undefined) {
      const v = Number(req.body.winChancePercent);
      if (Number.isFinite(v)) ctrl.winChancePercent = Math.round(clamp(v, 0, 100));
    }
    if (req.body?.maxMultiplier !== undefined) {
      const v = Number(req.body.maxMultiplier);
      if (Number.isFinite(v)) ctrl.maxMultiplier = Math.round(clamp(v, 1.5, 1000));
    }
    if (
      req.body?.forceNextOutcome === 'auto' ||
      req.body?.forceNextOutcome === 'win' ||
      req.body?.forceNextOutcome === 'big_win' ||
      req.body?.forceNextOutcome === 'loss'
    ) {
      ctrl.forceNextOutcome = req.body.forceNextOutcome;
    }

    deps.logSecurity(
      'GAME_SETTINGS',
      `Updated ${TRENDING_GAME_TITLES[gameId]} controls`,
      req.currentUser?.email || 'admin',
      deps.getClientIp(req)
    );
    deps.save();
    res.json({ gameId, control: ctrl, stats: deps.getStats()[gameId] });
  });

  // ---------- Game State ----------
  app.get('/api/games/trending/:gameId/state', deps.requireAuth, (req: AuthedReq, res) => {
    const gameId = req.params.gameId;
    if (!isTrendingGameId(gameId)) return res.status(404).json({ error: 'Unknown game.' });
    const user = req.currentUser!;
    const ctrl = deps.getControls()[gameId];

    let activeSession: unknown = null;
    if (gameId === 'blackjack') {
      const s = bjSessions.get(user.id);
      if (s) {
        activeSession = {
          bet: s.bet,
          doubled: s.doubled,
          player: s.player,
          playerTotal: bjTotal(s.player),
          dealerUp: s.dealer[0],
        };
      }
    } else if (gameId === 'goal_strike') {
      const s = goalSessions.get(user.id);
      if (s) {
        activeSession = {
          bet: s.bet,
          round: s.round,
          kicks: s.kicks,
          currentMultiplier: s.round > 0 ? GOAL_MULTS[s.round - 1] : 1,
          nextMultiplier: s.round < GOAL_MULTS.length ? GOAL_MULTS[s.round] : GOAL_MULTS[GOAL_MULTS.length - 1],
        };
      }
    } else if (gameId === 'balloon_pop') {
      const s = balloonSessions.get(user.id);
      if (s) {
        activeSession = {
          bet: s.bet,
          pumps: s.pumps,
          multiplier: s.multiplier,
        };
      }
    } else if (gameId === 'vault_heist') {
      const s = vaultSessions.get(user.id);
      if (s) {
        const mults = VAULT_MULTS[s.mode];
        activeSession = {
          bet: s.bet,
          mode: s.mode,
          floor: s.floor,
          opened: s.opened,
          currentMultiplier: s.floor > 0 ? mults[s.floor - 1] : 1,
          nextMultiplier: mults[Math.min(s.floor, mults.length - 1)],
        };
      }
    } else if (gameId === 'royal_poker') {
      const s = pokerSessions.get(user.id);
      if (s) activeSession = { bet: s.bet, hand: s.hand };
    } else if (gameId === 'red_dog') {
      const s = redDogSessions.get(user.id);
      if (s) {
        activeSession = {
          bet: s.bet,
          card1: s.card1,
          card2: s.card2,
          spread: s.spread,
          payoutMult: s.payoutMult,
        };
      }
    }

    res.json({
      gameId,
      enabled: ctrl.enabled,
      minBet: ctrl.minBet,
      maxBet: ctrl.maxBet,
      maxMultiplier: ctrl.maxMultiplier,
      balance: r2(user.balance),
      history: deps.getHistory(gameId),
      activeSession,
    });
  });

  // ---------- Instant Play Games ----------
  app.post('/api/games/trending/:gameId/play', deps.requireAuth, (req: AuthedReq, res) => {
    const gameId = req.params.gameId;
    if (!isTrendingGameId(gameId)) return res.status(404).json({ error: 'Unknown game.' });
    const user = req.currentUser!;
    if (user.blocked) return res.status(403).json({ error: 'Account is suspended.' });
    const ctrl = deps.getControls()[gameId];
    if (!ctrl.enabled) return res.status(400).json({ error: `${TRENDING_GAME_TITLES[gameId]} is paused by admin.` });

    const bet = r2(Number(req.body?.amount));
    if (!Number.isFinite(bet) || bet < ctrl.minBet || bet > ctrl.maxBet) {
      return res.status(400).json({ error: `Bet must be between Rs ${ctrl.minBet} and Rs ${ctrl.maxBet}.` });
    }
    if (user.balance < bet) return res.status(400).json({ error: 'Insufficient balance.' });

    const force = consumeForce(ctrl);
    const shouldBiasWin = force === 'win' || force === 'big_win';
    const shouldBiasLoss = force === 'loss';

    // 1. VIP Baccarat
    if (gameId === 'baccarat') {
      const side = String(req.body?.side || 'player');
      if (!['player', 'banker', 'tie', 'player_pair', 'banker_pair'].includes(side)) {
        return res.status(400).json({ error: 'Invalid bet side.' });
      }
      user.balance = r2(user.balance - bet);
      let hand = dealBaccaratHand();
      const isSideWin = (h: typeof hand) => {
        if (side === 'player') return h.winner === 'player';
        if (side === 'banker') return h.winner === 'banker';
        if (side === 'tie') return h.winner === 'tie';
        if (side === 'player_pair') return h.player[0].rank === h.player[1].rank;
        return h.banker[0].rank === h.banker[1].rank;
      };
      for (let i = 0; i < 60; i += 1) {
        const w = isSideWin(hand);
        if (shouldBiasWin && w) break;
        if (shouldBiasLoss && !w) break;
        if (!shouldBiasWin && !shouldBiasLoss) {
          const wantWin = randFloat() * 100 < ctrl.winChancePercent;
          if (side === 'tie' || side === 'player_pair' || side === 'banker_pair') break;
          if (w === wantWin || i > 20) break;
        }
        hand = dealBaccaratHand();
      }

      let multiplier = 0;
      const won = isSideWin(hand);
      if (won) {
        if (side === 'player') multiplier = 2;
        else if (side === 'banker') multiplier = 1.95;
        else if (side === 'tie') multiplier = 8;
        else multiplier = 11;
      } else if ((side === 'player' || side === 'banker') && hand.winner === 'tie') {
        multiplier = 1; // push refund on Tie!
      }
      multiplier = Math.min(multiplier, ctrl.maxMultiplier);
      const winAmount = r2(bet * multiplier);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(gameId, user, bet, multiplier, winAmount, `P:${hand.pTotal} B:${hand.bTotal} (${hand.winner})`);
      return res.json({
        result: { ...hand, side, won, push: multiplier === 1 && !won, multiplier, winAmount },
        balance: user.balance,
        history: deps.getHistory(gameId),
      });
    }

    // 2. Sic Bo (3 Dice)
    if (gameId === 'sic_bo') {
      const betType = String(req.body?.betType || 'big');
      const targetTotal = Math.round(Number(req.body?.targetTotal) || 10);
      const targetTriple = Math.round(Number(req.body?.targetTriple) || 6);
      const valid = ['small', 'big', 'odd', 'even', 'any_triple', 'specific_triple', 'total'].includes(betType);
      if (!valid) return res.status(400).json({ error: 'Invalid Sic Bo bet.' });
      user.balance = r2(user.balance - bet);

      const roll = (): [number, number, number] => [randInt(6) + 1, randInt(6) + 1, randInt(6) + 1];
      const totalPayoutMap: Record<number, number> = {
        4: 60, 5: 30, 6: 18, 7: 12, 8: 8, 9: 6, 10: 6, 11: 6, 12: 6, 13: 8, 14: 12, 15: 18, 16: 30, 17: 60,
      };
      const evalSicBo = (dice: [number, number, number]): { won: boolean; mult: number; total: number; isTriple: boolean } => {
        const total = dice[0] + dice[1] + dice[2];
        const isTriple = dice[0] === dice[1] && dice[1] === dice[2];
        if (betType === 'small') return { won: !isTriple && total >= 4 && total <= 10, mult: 2, total, isTriple };
        if (betType === 'big') return { won: !isTriple && total >= 11 && total <= 17, mult: 2, total, isTriple };
        if (betType === 'odd') return { won: !isTriple && total % 2 === 1, mult: 2, total, isTriple };
        if (betType === 'even') return { won: !isTriple && total % 2 === 0, mult: 2, total, isTriple };
        if (betType === 'any_triple') return { won: isTriple, mult: 30, total, isTriple };
        if (betType === 'specific_triple') {
          return { won: isTriple && dice[0] === targetTriple, mult: 150, total, isTriple };
        }
        return { won: total === clamp(targetTotal, 4, 17), mult: totalPayoutMap[clamp(targetTotal, 4, 17)] || 6, total, isTriple };
      };

      let dice = roll();
      let outcome = evalSicBo(dice);
      for (let i = 0; i < 40; i += 1) {
        if (shouldBiasWin && outcome.won) break;
        if (shouldBiasLoss && !outcome.won) break;
        if (!shouldBiasWin && !shouldBiasLoss) {
          if (['small', 'big', 'odd', 'even'].includes(betType)) {
            const want = randFloat() * 100 < ctrl.winChancePercent;
            if (outcome.won === want || i > 18) break;
          } else {
            break;
          }
        }
        dice = roll();
        outcome = evalSicBo(dice);
      }
      if (force === 'win' && !outcome.won && betType === 'specific_triple') {
        dice = [targetTriple, targetTriple, targetTriple];
        outcome = evalSicBo(dice);
      }
      const multiplier = outcome.won ? Math.min(outcome.mult, ctrl.maxMultiplier) : 0;
      const winAmount = r2(bet * multiplier);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(gameId, user, bet, multiplier, winAmount, `Dice [${dice.join('-')}] = ${outcome.total}`);
      return res.json({
        result: { dice, total: outcome.total, isTriple: outcome.isTriple, won: outcome.won, multiplier, winAmount },
        balance: user.balance,
        history: deps.getHistory(gameId),
      });
    }

    // 3. Teen Patti Showdown (Player vs Dealer)
    if (gameId === 'teen_patti') {
      const side = String(req.body?.side || 'player'); // 'player' | 'dealer' | 'pair_plus'
      user.balance = r2(user.balance - bet);
      let player: Card[] = [];
      let dealer: Card[] = [];
      let pEval = evalTeenPatti([
        { rank: 2, label: '2', suit: 'S', color: 'black' },
        { rank: 3, label: '3', suit: 'H', color: 'red' },
        { rank: 4, label: '4', suit: 'D', color: 'red' },
      ]);
      let dEval = pEval;
      let cmp = 0;

      for (let i = 0; i < 40; i += 1) {
        const deck = makeDeck();
        player = [deck.pop()!, deck.pop()!, deck.pop()!];
        dealer = [deck.pop()!, deck.pop()!, deck.pop()!];
        pEval = evalTeenPatti(player);
        dEval = evalTeenPatti(dealer);
        cmp = compareHandScore(pEval, dEval);
        const won = side === 'pair_plus' ? pEval.rank >= 2 : side === 'dealer' ? cmp < 0 : cmp > 0;
        if (shouldBiasWin && won) break;
        if (shouldBiasLoss && !won) break;
        if (!shouldBiasWin && !shouldBiasLoss) {
          const want = randFloat() * 100 < ctrl.winChancePercent;
          if (won === want || i > 20) break;
        }
      }

      let multiplier = 0;
      let won = false;
      if (side === 'pair_plus') {
        const pairMults: Record<number, number> = { 6: 40, 5: 30, 4: 6, 3: 4, 2: 2 };
        multiplier = pairMults[pEval.rank] || 0;
        won = multiplier > 0;
      } else if (side === 'player') {
        if (cmp > 0) {
          won = true;
          multiplier = pEval.rank >= 6 ? 10 : pEval.rank >= 5 ? 6 : 2;
        } else if (cmp === 0) {
          multiplier = 1;
        }
      } else {
        if (cmp < 0) {
          won = true;
          multiplier = 2;
        } else if (cmp === 0) {
          multiplier = 1;
        }
      }
      multiplier = Math.min(multiplier, ctrl.maxMultiplier);
      const winAmount = r2(bet * multiplier);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(gameId, user, bet, multiplier, winAmount, `${pEval.name} vs ${dEval.name}`);
      return res.json({
        result: {
          player,
          dealer,
          playerHand: pEval.name,
          dealerHand: dEval.name,
          winner: cmp > 0 ? 'player' : cmp < 0 ? 'dealer' : 'tie',
          side,
          won,
          multiplier,
          winAmount,
        },
        balance: user.balance,
        history: deps.getHistory(gameId),
      });
    }

    // 4. Keno 40
    if (gameId === 'keno') {
      const picksRaw = Array.isArray(req.body?.picks) ? req.body.picks : [];
      const picks = [...new Set(picksRaw.map((n: unknown) => Math.round(Number(n))).filter((n: number) => n >= 1 && n <= 40))].slice(0, 10) as number[];
      if (picks.length < 1) return res.status(400).json({ error: 'Pick 1 to 10 numbers.' });
      user.balance = r2(user.balance - bet);

      const draw = (): number[] => {
        const pool = Array.from({ length: 40 }, (_, i) => i + 1);
        for (let i = pool.length - 1; i > 0; i -= 1) {
          const j = randInt(i + 1);
          const t = pool[i];
          pool[i] = pool[j];
          pool[j] = t;
        }
        return pool.slice(0, 10);
      };

      const payRow = KENO_PAYTABLE[picks.length] || {};
      let drawn = draw();
      let hits = drawn.filter((n) => picks.includes(n));
      let mult = payRow[hits.length] || 0;
      for (let i = 0; i < 45; i += 1) {
        if (force === 'big_win' && mult >= 5) break;
        if (force === 'win' && mult > 0) break;
        if (force === 'loss' && mult === 0) break;
        if (!shouldBiasWin && !shouldBiasLoss) {
          const want = randFloat() * 100 < ctrl.winChancePercent;
          if ((mult > 0) === want || i > 20) break;
        }
        drawn = draw();
        hits = drawn.filter((n) => picks.includes(n));
        mult = payRow[hits.length] || 0;
      }

      const multiplier = Math.min(mult, ctrl.maxMultiplier);
      const winAmount = r2(bet * multiplier);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(gameId, user, bet, multiplier, winAmount, `${hits.length}/${picks.length} hits`);
      return res.json({
        result: { picks, drawn, hits, won: multiplier > 0, multiplier, winAmount },
        balance: user.balance,
        history: deps.getHistory(gameId),
      });
    }

    // 5. Gold Scratch Card (3x3 reveal)
    if (gameId === 'scratch_card') {
      user.balance = r2(user.balance - bet);
      const wantWin =
        force === 'win' || force === 'big_win'
          ? true
          : force === 'loss'
          ? false
          : randFloat() * 100 < ctrl.winChancePercent;

      const grid: string[] = [];
      let winSym: (typeof SCRATCH_PRIZES)[number] | null = null;
      if (wantWin) {
        winSym = force === 'big_win' ? SCRATCH_PRIZES[randInt(3)] : SCRATCH_PRIZES[2 + randInt(SCRATCH_PRIZES.length - 2)];
        const counts = new Map<string, number>();
        counts.set(winSym.id, 3);
        const cells: string[] = [winSym.id, winSym.id, winSym.id];
        while (cells.length < 9) {
          const cand = SCRATCH_PRIZES[randInt(SCRATCH_PRIZES.length)].id;
          const c = counts.get(cand) || 0;
          if (cand !== winSym.id && c < 2) {
            cells.push(cand);
            counts.set(cand, c + 1);
          }
        }
        for (let i = cells.length - 1; i > 0; i -= 1) {
          const j = randInt(i + 1);
          const t = cells[i];
          cells[i] = cells[j];
          cells[j] = t;
        }
        grid.push(...cells);
      } else {
        const counts = new Map<string, number>();
        while (grid.length < 9) {
          const cand = SCRATCH_PRIZES[randInt(SCRATCH_PRIZES.length)].id;
          const c = counts.get(cand) || 0;
          if (c < 2) {
            grid.push(cand);
            counts.set(cand, c + 1);
          }
        }
      }

      const multiplier = winSym ? Math.min(winSym.mult, ctrl.maxMultiplier) : 0;
      const winAmount = r2(bet * multiplier);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(gameId, user, bet, multiplier, winAmount, winSym ? `3× ${winSym.label}` : 'No match');
      return res.json({
        result: { grid, matchedId: winSym?.id || null, matchedLabel: winSym?.label || null, won: multiplier > 0, multiplier, winAmount },
        balance: user.balance,
        history: deps.getHistory(gameId),
      });
    }

    // 6. Fortune 54 Money Wheel
    if (gameId === 'fortune_54') {
      const targetMult = Number(req.body?.target) || 1;
      const allowedTargets = [1, 2, 5, 10, 20, 40];
      if (!allowedTargets.includes(targetMult)) return res.status(400).json({ error: 'Invalid wheel target.' });
      user.balance = r2(user.balance - bet);

      let idx = randInt(FORTUNE_54_SEGMENTS.length);
      for (let i = 0; i < 60; i += 1) {
        const seg = FORTUNE_54_SEGMENTS[idx];
        const won = seg === targetMult;
        if (shouldBiasWin && won) break;
        if (shouldBiasLoss && !won) break;
        if (!shouldBiasWin && !shouldBiasLoss) {
          if (targetMult <= 5) {
            const want = randFloat() * 100 < ctrl.winChancePercent;
            if (won === want || i > 20) break;
          } else break;
        }
        idx = randInt(FORTUNE_54_SEGMENTS.length);
      }

      const landed = FORTUNE_54_SEGMENTS[idx];
      const won = landed === targetMult;
      const multiplier = won ? Math.min(landed + 1, ctrl.maxMultiplier) : 0;
      const winAmount = r2(bet * multiplier);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(gameId, user, bet, multiplier, winAmount, `Wheel ${landed}× (pick ${targetMult}×)`);
      return res.json({
        result: { segmentIndex: idx, totalSegments: FORTUNE_54_SEGMENTS.length, landed, target: targetMult, won, multiplier, winAmount },
        balance: user.balance,
        history: deps.getHistory(gameId),
      });
    }

    // 7. Color Trade / Color Prediction
    if (gameId === 'color_prediction') {
      const betType = String(req.body?.betType || 'green'); // 'green' | 'red' | 'violet' | 'number'
      const pickNumber = clamp(Math.round(Number(req.body?.number) || 0), 0, 9);
      if (!['green', 'red', 'violet', 'number'].includes(betType)) {
        return res.status(400).json({ error: 'Invalid prediction.' });
      }
      user.balance = r2(user.balance - bet);

      const colorsOf = (num: number): string[] => {
        if (num === 0) return ['red', 'violet'];
        if (num === 5) return ['green', 'violet'];
        return num % 2 === 1 ? ['green'] : ['red'];
      };
      const evalColor = (num: number): number => {
        const cols = colorsOf(num);
        if (betType === 'number') return num === pickNumber ? 9 : 0;
        if (betType === 'violet') return cols.includes('violet') ? 4.5 : 0;
        if (betType === 'green') return num === 5 ? 1.5 : cols.includes('green') ? 2 : 0;
        return num === 0 ? 1.5 : cols.includes('red') ? 2 : 0;
      };

      let num = randInt(10);
      for (let i = 0; i < 40; i += 1) {
        const m = evalColor(num);
        if (shouldBiasWin && m > 0) break;
        if (shouldBiasLoss && m === 0) break;
        if (!shouldBiasWin && !shouldBiasLoss) {
          if (betType === 'green' || betType === 'red') {
            const want = randFloat() * 100 < ctrl.winChancePercent;
            if ((m > 0) === want || i > 20) break;
          } else break;
        }
        num = randInt(10);
      }

      const multiplier = Math.min(evalColor(num), ctrl.maxMultiplier);
      const winAmount = r2(bet * multiplier);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      const colors = colorsOf(num);
      recordOutcome(gameId, user, bet, multiplier, winAmount, `#${num} (${colors.join('+')})`);
      return res.json({
        result: { number: num, colors, betType, won: multiplier > 0, multiplier, winAmount },
        balance: user.balance,
        history: deps.getHistory(gameId),
      });
    }

    // 8. Slots Olympus (5x3 + Zeus Lightning Multipliers)
    if (gameId === 'olympus_slots') {
      user.balance = r2(user.balance - bet);
      const wantWin =
        force === 'win' || force === 'big_win'
          ? true
          : force === 'loss'
          ? false
          : randFloat() * 100 < ctrl.winChancePercent;

      // 5 cols x 3 rows grid (flat 15 elements or 3x5)
      const grid: string[][] = Array.from({ length: 3 }, () => Array.from({ length: 5 }, () => pickOlympusSym()));
      let winningLines: Array<{ symbol: string; count: number; payout: number }> = [];
      let lightningMult = 1;

      const evaluateGrid = (g: string[][]) => {
        const lines: Array<{ symbol: string; count: number; payout: number }> = [];
        const counts = new Map<string, number>();
        for (let r = 0; r < 3; r += 1) {
          for (let c = 0; c < 5; c += 1) {
            const id = g[r][c];
            counts.set(id, (counts.get(id) || 0) + 1);
          }
        }
        let baseMult = 0;
        for (const sym of OLYMPUS_SYMBOLS) {
          const cnt = counts.get(sym.id) || 0;
          if (sym.id === 'zeus' && cnt >= 3) {
            const p = cnt >= 5 ? 25 : cnt === 4 ? 10 : 4;
            lines.push({ symbol: sym.id, count: cnt, payout: p });
            baseMult += p;
          } else if (sym.id !== 'zeus' && cnt >= 6) {
            const p = r2(sym.mult * (cnt >= 10 ? 2.5 : cnt >= 8 ? 1.5 : 0.7));
            lines.push({ symbol: sym.id, count: cnt, payout: p });
            baseMult += p;
          }
        }
        return { lines, baseMult };
      };

      if (wantWin) {
        const symPool = force === 'big_win' ? OLYMPUS_SYMBOLS.slice(0, 3) : OLYMPUS_SYMBOLS.slice(3, 8);
        const chosen = symPool[randInt(symPool.length)];
        const targetCount = force === 'big_win' ? 8 + randInt(3) : 6 + randInt(2);
        const coords: Array<[number, number]> = [];
        for (let r = 0; r < 3; r += 1) for (let c = 0; c < 5; c += 1) coords.push([r, c]);
        for (let i = coords.length - 1; i > 0; i -= 1) {
          const j = randInt(i + 1);
          const t = coords[i];
          coords[i] = coords[j];
          coords[j] = t;
        }
        for (let i = 0; i < Math.min(targetCount, 12); i += 1) {
          const [rr, cc] = coords[i];
          grid[rr][cc] = chosen.id;
        }
        if (force === 'big_win' || randFloat() < 0.35) {
          const multPool = force === 'big_win' ? [5, 10, 15, 25] : [2, 3, 5];
          lightningMult = multPool[randInt(multPool.length)];
        }
      } else {
        // Ensure no accidental big wins
        for (let attempt = 0; attempt < 25; attempt += 1) {
          const ev = evaluateGrid(grid);
          if (ev.baseMult === 0) break;
          for (let r = 0; r < 3; r += 1) for (let c = 0; c < 5; c += 1) grid[r][c] = pickOlympusSym();
        }
      }

      const ev = evaluateGrid(grid);
      winningLines = ev.lines;
      const rawMult = ev.baseMult > 0 ? r2(ev.baseMult * lightningMult) : 0;
      const multiplier = Math.min(rawMult, ctrl.maxMultiplier);
      const winAmount = r2(bet * multiplier);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(
        gameId,
        user,
        bet,
        multiplier,
        winAmount,
        winningLines.length > 0 ? `${winningLines[0].symbol.toUpperCase()} ×${lightningMult}` : 'No cluster'
      );
      return res.json({
        result: { grid, winningLines, lightningMult, won: multiplier > 0, multiplier, winAmount },
        balance: user.balance,
        history: deps.getHistory(gameId),
      });
    }

    return res.status(400).json({ error: 'Use /start for this multi-step game.' });
  });

  // ---------- Multi-step Game Start ----------
  app.post('/api/games/trending/:gameId/start', deps.requireAuth, (req: AuthedReq, res) => {
    const gameId = req.params.gameId;
    if (!isTrendingGameId(gameId)) return res.status(404).json({ error: 'Unknown game.' });
    const user = req.currentUser!;
    if (user.blocked) return res.status(403).json({ error: 'Account is suspended.' });
    const ctrl = deps.getControls()[gameId];
    if (!ctrl.enabled) return res.status(400).json({ error: `${TRENDING_GAME_TITLES[gameId]} is paused by admin.` });

    const bet = r2(Number(req.body?.amount));
    if (!Number.isFinite(bet) || bet < ctrl.minBet || bet > ctrl.maxBet) {
      return res.status(400).json({ error: `Bet must be between Rs ${ctrl.minBet} and Rs ${ctrl.maxBet}.` });
    }
    if (user.balance < bet) return res.status(400).json({ error: 'Insufficient balance.' });

    // Blackjack 21
    if (gameId === 'blackjack') {
      if (bjSessions.has(user.id)) return res.status(400).json({ error: 'Finish your active hand first.' });
      user.balance = r2(user.balance - bet);
      const deck = makeDeck();
      const player = [deck.pop()!, deck.pop()!];
      const dealer = [deck.pop()!, deck.pop()!];
      const pTot = bjTotal(player);
      const dTot = bjTotal(dealer);

      if (pTot === 21 || dTot === 21) {
        let multiplier = 0;
        let outcome = 'dealer_bj';
        if (pTot === 21 && dTot === 21) {
          multiplier = 1;
          outcome = 'push';
        } else if (pTot === 21) {
          multiplier = 2.5;
          outcome = 'blackjack';
        }
        const winAmount = r2(bet * multiplier);
        user.balance = r2(user.balance + winAmount);
        deps.sendBalance(user.id, user.balance);
        recordOutcome(gameId, user, bet, multiplier, winAmount, `BJ: P${pTot} D${dTot}`);
        return res.json({
          finished: true,
          result: { player, dealer, playerTotal: pTot, dealerTotal: dTot, outcome, multiplier, winAmount },
          balance: user.balance,
          history: deps.getHistory(gameId),
        });
      }

      bjSessions.set(user.id, { bet, deck, player, dealer, doubled: false, createdAt: Date.now() });
      deps.sendBalance(user.id, user.balance);
      return res.json({
        finished: false,
        session: { bet, doubled: false, player, playerTotal: pTot, dealerUp: dealer[0] },
        balance: user.balance,
      });
    }

    // Goal Strike (Penalty Shootout)
    if (gameId === 'goal_strike') {
      if (goalSessions.has(user.id)) return res.status(400).json({ error: 'Finish your active shootout first.' });
      user.balance = r2(user.balance - bet);
      goalSessions.set(user.id, { bet, round: 0, kicks: [], createdAt: Date.now() });
      deps.sendBalance(user.id, user.balance);
      return res.json({
        session: { bet, round: 0, kicks: [], currentMultiplier: 1, nextMultiplier: GOAL_MULTS[0] },
        balance: user.balance,
      });
    }

    // Crash Balloon
    if (gameId === 'balloon_pop') {
      if (balloonSessions.has(user.id)) return res.status(400).json({ error: 'Balloon already active.' });
      user.balance = r2(user.balance - bet);
      const force = consumeForce(ctrl);
      let burstAt = 1 + randInt(9);
      if (force === 'loss') burstAt = 1;
      else if (force === 'win') burstAt = 4 + randInt(4);
      else if (force === 'big_win') burstAt = 8 + randInt(6);
      else if (randFloat() * 100 > ctrl.winChancePercent) burstAt = 1 + randInt(2);

      balloonSessions.set(user.id, { bet, pumps: 0, burstAt, multiplier: 1, createdAt: Date.now() });
      deps.sendBalance(user.id, user.balance);
      return res.json({
        session: { bet, pumps: 0, multiplier: 1 },
        balance: user.balance,
      });
    }

    // Vault Heist
    if (gameId === 'vault_heist') {
      if (vaultSessions.has(user.id)) return res.status(400).json({ error: 'Finish active heist first.' });
      const modeRaw = String(req.body?.mode || 'normal');
      const mode: 'safe' | 'normal' | 'heist' = modeRaw === 'safe' || modeRaw === 'heist' ? modeRaw : 'normal';
      user.balance = r2(user.balance - bet);
      vaultSessions.set(user.id, { bet, mode, floor: 0, opened: [], createdAt: Date.now() });
      deps.sendBalance(user.id, user.balance);
      return res.json({
        session: { bet, mode, floor: 0, opened: [], currentMultiplier: 1, nextMultiplier: VAULT_MULTS[mode][0] },
        balance: user.balance,
      });
    }

    // Royal Video Poker
    if (gameId === 'royal_poker') {
      if (pokerSessions.has(user.id)) return res.status(400).json({ error: 'Complete current poker draw first.' });
      user.balance = r2(user.balance - bet);
      const deck = makeDeck();
      const hand = [deck.pop()!, deck.pop()!, deck.pop()!, deck.pop()!, deck.pop()!];
      pokerSessions.set(user.id, { bet, deck, hand, createdAt: Date.now() });
      deps.sendBalance(user.id, user.balance);
      return res.json({
        session: { bet, hand },
        balance: user.balance,
      });
    }

    // Red Dog
    if (gameId === 'red_dog') {
      if (redDogSessions.has(user.id)) return res.status(400).json({ error: 'Finish current Red Dog hand.' });
      user.balance = r2(user.balance - bet);
      const deck = makeDeck();
      const card1 = deck.pop()!;
      const card2 = deck.pop()!;
      const low = Math.min(card1.rank, card2.rank);
      const high = Math.max(card1.rank, card2.rank);
      const spread = high === low ? 0 : high - low - 1;
      const payoutMult = spread === 1 ? 6 : spread === 2 ? 5 : spread === 3 ? 3 : spread >= 4 ? 2 : 0;

      // Consecutive -> instant push
      if (spread === 0 && high !== low) {
        user.balance = r2(user.balance + bet);
        deps.sendBalance(user.id, user.balance);
        recordOutcome(gameId, user, bet, 1, bet, `Consecutive ${card1.label}/${card2.label} push`);
        return res.json({
          finished: true,
          result: { card1, card2, spread: 0, outcome: 'push', multiplier: 1, winAmount: bet },
          balance: user.balance,
          history: deps.getHistory(gameId),
        });
      }

      // Pair -> deal 3rd card immediately for 12x if 3-of-a-kind
      if (high === low) {
        const card3 = deck.pop()!;
        const trips = card3.rank === high;
        const multiplier = trips ? 12 : 1;
        const winAmount = r2(bet * multiplier);
        user.balance = r2(user.balance + winAmount);
        deps.sendBalance(user.id, user.balance);
        recordOutcome(gameId, user, bet, multiplier, winAmount, trips ? `Trips ${card3.label}!` : 'Pair Push');
        return res.json({
          finished: true,
          result: { card1, card2, card3, spread: 0, outcome: trips ? 'win' : 'push', multiplier, winAmount },
          balance: user.balance,
          history: deps.getHistory(gameId),
        });
      }

      redDogSessions.set(user.id, { bet, deck, card1, card2, spread, payoutMult, createdAt: Date.now() });
      deps.sendBalance(user.id, user.balance);
      return res.json({
        finished: false,
        session: { bet, card1, card2, spread, payoutMult },
        balance: user.balance,
      });
    }

    return res.status(400).json({ error: 'Use /play for this instant game.' });
  });

  // ---------- Multi-step Action ----------
  app.post('/api/games/trending/:gameId/action', deps.requireAuth, (req: AuthedReq, res) => {
    const gameId = req.params.gameId;
    if (!isTrendingGameId(gameId)) return res.status(404).json({ error: 'Unknown game.' });
    const user = req.currentUser!;
    const ctrl = deps.getControls()[gameId];

    // Blackjack action: hit | stand | double
    if (gameId === 'blackjack') {
      const s = bjSessions.get(user.id);
      if (!s) return res.status(400).json({ error: 'No active Blackjack hand.' });
      const action = String(req.body?.action || 'hit');

      if (action === 'double') {
        if (s.player.length !== 2) return res.status(400).json({ error: 'Can only double on first 2 cards.' });
        if (user.balance < s.bet) return res.status(400).json({ error: 'Insufficient balance to double.' });
        user.balance = r2(user.balance - s.bet);
        s.bet = r2(s.bet * 2);
        s.doubled = true;
        s.player.push(s.deck.pop()!);
      } else if (action === 'hit') {
        s.player.push(s.deck.pop()!);
      }

      const pTot = bjTotal(s.player);
      const shouldFinish = action === 'stand' || action === 'double' || pTot >= 21;

      if (!shouldFinish) {
        deps.sendBalance(user.id, user.balance);
        return res.json({
          finished: false,
          session: { bet: s.bet, doubled: s.doubled, player: s.player, playerTotal: pTot, dealerUp: s.dealer[0] },
          balance: user.balance,
        });
      }

      bjSessions.delete(user.id);
      if (pTot <= 21) {
        while (bjTotal(s.dealer) < 17) {
          s.dealer.push(s.deck.pop()!);
        }
      }
      const dTot = bjTotal(s.dealer);
      let multiplier = 0;
      let outcome: 'win' | 'loss' | 'push' | 'bust' = 'loss';
      if (pTot > 21) {
        outcome = 'bust';
      } else if (dTot > 21 || pTot > dTot) {
        multiplier = 2;
        outcome = 'win';
      } else if (pTot === dTot) {
        multiplier = 1;
        outcome = 'push';
      }
      const winAmount = r2(s.bet * multiplier);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(gameId, user, s.bet, multiplier, winAmount, `P:${pTot} vs D:${dTot} (${outcome})`);
      return res.json({
        finished: true,
        result: { player: s.player, dealer: s.dealer, playerTotal: pTot, dealerTotal: dTot, outcome, multiplier, winAmount },
        balance: user.balance,
        history: deps.getHistory(gameId),
      });
    }

    // Goal Strike kick: target 0..4
    if (gameId === 'goal_strike') {
      const s = goalSessions.get(user.id);
      if (!s) return res.status(400).json({ error: 'No active shootout.' });
      const target = clamp(Math.round(Number(req.body?.target) || 0), 0, 4);
      const force = consumeForce(ctrl);
      let scored = force === 'win' || force === 'big_win' ? true : force === 'loss' ? false : randFloat() * 100 < ctrl.winChancePercent;
      const keeper = scored
        ? [0, 1, 2, 3, 4].filter((z) => z !== target)[randInt(4)]
        : target;
      s.kicks.push({ target, keeper, scored });

      if (!scored) {
        goalSessions.delete(user.id);
        recordOutcome(gameId, user, s.bet, 0, 0, `Saved after ${s.round} goals`);
        return res.json({
          finished: true,
          saved: true,
          kicks: s.kicks,
          multiplier: 0,
          winAmount: 0,
          balance: user.balance,
          history: deps.getHistory(gameId),
        });
      }

      s.round += 1;
      const currentMult = Math.min(GOAL_MULTS[s.round - 1], ctrl.maxMultiplier);
      if (s.round >= GOAL_MULTS.length) {
        goalSessions.delete(user.id);
        const winAmount = r2(s.bet * currentMult);
        user.balance = r2(user.balance + winAmount);
        deps.sendBalance(user.id, user.balance);
        recordOutcome(gameId, user, s.bet, currentMult, winAmount, '5/5 Perfect Goals!');
        return res.json({
          finished: true,
          saved: false,
          kicks: s.kicks,
          multiplier: currentMult,
          winAmount,
          balance: user.balance,
          history: deps.getHistory(gameId),
        });
      }

      return res.json({
        finished: false,
        session: {
          bet: s.bet,
          round: s.round,
          kicks: s.kicks,
          currentMultiplier: currentMult,
          nextMultiplier: GOAL_MULTS[s.round],
        },
        balance: user.balance,
      });
    }

    // Crash Balloon pump
    if (gameId === 'balloon_pop') {
      const s = balloonSessions.get(user.id);
      if (!s) return res.status(400).json({ error: 'Start a balloon first.' });
      s.pumps += 1;
      if (s.pumps >= s.burstAt) {
        balloonSessions.delete(user.id);
        recordOutcome(gameId, user, s.bet, 0, 0, `Popped at pump #${s.pumps}`);
        return res.json({
          popped: true,
          pumps: s.pumps,
          winAmount: 0,
          balance: user.balance,
          history: deps.getHistory(gameId),
        });
      }
      s.multiplier = r2(Math.min(ctrl.maxMultiplier, Math.pow(1.26, s.pumps)));
      return res.json({
        popped: false,
        session: { bet: s.bet, pumps: s.pumps, multiplier: s.multiplier },
        balance: user.balance,
      });
    }

    // Vault Heist pick door 0..3
    if (gameId === 'vault_heist') {
      const s = vaultSessions.get(user.id);
      if (!s) return res.status(400).json({ error: 'No active heist.' });
      const cols = s.mode === 'safe' ? 4 : s.mode === 'normal' ? 3 : 3;
      const pick = clamp(Math.round(Number(req.body?.pick) || 0), 0, cols - 1);
      const bombCount = s.mode === 'heist' ? 2 : 1;
      const force = consumeForce(ctrl);
      const win = force === 'win' || force === 'big_win' ? true : force === 'loss' ? false : randFloat() * 100 < ctrl.winChancePercent;

      let bombCols: number[] = [];
      if (win) {
        const others = Array.from({ length: cols }, (_, i) => i).filter((i) => i !== pick);
        bombCols = others.slice(0, bombCount);
      } else {
        bombCols = [pick];
        const others = Array.from({ length: cols }, (_, i) => i).filter((i) => i !== pick);
        if (bombCount > 1 && others.length > 0) bombCols.push(others[0]);
      }

      s.opened.push({ row: s.floor, pick, bombCols });
      if (!win) {
        vaultSessions.delete(user.id);
        recordOutcome(gameId, user, s.bet, 0, 0, `Alarm on Vault #${s.floor + 1}`);
        return res.json({
          finished: true,
          busted: true,
          opened: s.opened,
          winAmount: 0,
          balance: user.balance,
          history: deps.getHistory(gameId),
        });
      }

      s.floor += 1;
      const mults = VAULT_MULTS[s.mode];
      const currentMultiplier = Math.min(mults[s.floor - 1], ctrl.maxMultiplier);
      if (s.floor >= mults.length) {
        vaultSessions.delete(user.id);
        const winAmount = r2(s.bet * currentMultiplier);
        user.balance = r2(user.balance + winAmount);
        deps.sendBalance(user.id, user.balance);
        recordOutcome(gameId, user, s.bet, currentMultiplier, winAmount, 'All 6 Vaults Cracked!');
        return res.json({
          finished: true,
          busted: false,
          opened: s.opened,
          multiplier: currentMultiplier,
          winAmount,
          balance: user.balance,
          history: deps.getHistory(gameId),
        });
      }

      return res.json({
        finished: false,
        session: {
          bet: s.bet,
          mode: s.mode,
          floor: s.floor,
          opened: s.opened,
          currentMultiplier,
          nextMultiplier: mults[s.floor],
        },
        balance: user.balance,
      });
    }

    // Royal Video Poker draw
    if (gameId === 'royal_poker') {
      const s = pokerSessions.get(user.id);
      if (!s) return res.status(400).json({ error: 'Deal a poker hand first.' });
      pokerSessions.delete(user.id);
      const held = Array.isArray(req.body?.held) ? req.body.held.map(Number) : [];
      const finalHand = s.hand.map((card, i) => (held.includes(i) ? card : s.deck.pop()!));
      const evaluation = evalVideoPoker(finalHand);
      const multiplier = Math.min(evaluation.multiplier, ctrl.maxMultiplier);
      const winAmount = r2(s.bet * multiplier);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(gameId, user, s.bet, multiplier, winAmount, evaluation.name);
      return res.json({
        finished: true,
        result: { hand: finalHand, handName: evaluation.name, won: multiplier > 0, multiplier, winAmount },
        balance: user.balance,
        history: deps.getHistory(gameId),
      });
    }

    // Red Dog call / raise
    if (gameId === 'red_dog') {
      const s = redDogSessions.get(user.id);
      if (!s) return res.status(400).json({ error: 'No active Red Dog hand.' });
      redDogSessions.delete(user.id);
      const raise = Boolean(req.body?.raise);
      let wager = s.bet;
      if (raise && user.balance >= s.bet) {
        user.balance = r2(user.balance - s.bet);
        wager = r2(s.bet * 2);
      }
      const low = Math.min(s.card1.rank, s.card2.rank);
      const high = Math.max(s.card1.rank, s.card2.rank);
      const force = consumeForce(ctrl);
      let card3 = s.deck.pop()!;
      if (force === 'win' || force === 'big_win') {
        const hit = s.deck.find((c) => c.rank > low && c.rank < high);
        if (hit) card3 = hit;
      } else if (force === 'loss') {
        const miss = s.deck.find((c) => c.rank <= low || c.rank >= high);
        if (miss) card3 = miss;
      }
      const won = card3.rank > low && card3.rank < high;
      const multiplier = won ? Math.min(s.payoutMult, ctrl.maxMultiplier) : 0;
      const winAmount = r2(wager * multiplier);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(gameId, user, wager, multiplier, winAmount, `${s.card1.label}-${card3.label}-${s.card2.label}`);
      return res.json({
        finished: true,
        result: { card1: s.card1, card2: s.card2, card3, spread: s.spread, won, multiplier, winAmount, wager },
        balance: user.balance,
        history: deps.getHistory(gameId),
      });
    }

    return res.status(400).json({ error: 'Action not supported.' });
  });

  // ---------- Cashout Endpoint (Goal Strike, Balloon Pop, Vault Heist) ----------
  app.post('/api/games/trending/:gameId/cashout', deps.requireAuth, (req: AuthedReq, res) => {
    const gameId = req.params.gameId;
    if (!isTrendingGameId(gameId)) return res.status(404).json({ error: 'Unknown game.' });
    const user = req.currentUser!;
    const ctrl = deps.getControls()[gameId];

    if (gameId === 'goal_strike') {
      const s = goalSessions.get(user.id);
      if (!s || s.round < 1) return res.status(400).json({ error: 'Score at least 1 goal first.' });
      goalSessions.delete(user.id);
      const mult = Math.min(GOAL_MULTS[s.round - 1], ctrl.maxMultiplier);
      const winAmount = r2(s.bet * mult);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(gameId, user, s.bet, mult, winAmount, `Cashed out after ${s.round} goals`);
      return res.json({ multiplier: mult, winAmount, balance: user.balance, history: deps.getHistory(gameId) });
    }

    if (gameId === 'balloon_pop') {
      const s = balloonSessions.get(user.id);
      if (!s || s.pumps < 1) return res.status(400).json({ error: 'Pump at least once before cashout.' });
      balloonSessions.delete(user.id);
      const mult = Math.min(s.multiplier, ctrl.maxMultiplier);
      const winAmount = r2(s.bet * mult);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(gameId, user, s.bet, mult, winAmount, `Cashed out at ${mult}×`);
      return res.json({ multiplier: mult, winAmount, balance: user.balance, history: deps.getHistory(gameId) });
    }

    if (gameId === 'vault_heist') {
      const s = vaultSessions.get(user.id);
      if (!s || s.floor < 1) return res.status(400).json({ error: 'Crack at least 1 vault first.' });
      vaultSessions.delete(user.id);
      const mult = Math.min(VAULT_MULTS[s.mode][s.floor - 1], ctrl.maxMultiplier);
      const winAmount = r2(s.bet * mult);
      user.balance = r2(user.balance + winAmount);
      deps.sendBalance(user.id, user.balance);
      recordOutcome(gameId, user, s.bet, mult, winAmount, `Escaped Vault #${s.floor} at ${mult}×`);
      return res.json({ multiplier: mult, winAmount, balance: user.balance, history: deps.getHistory(gameId) });
    }

    return res.status(400).json({ error: 'Cashout not supported for this game.' });
  });
}
