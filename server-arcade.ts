import crypto from 'crypto';
import type { Express, NextFunction, Request, Response } from 'express';

export type ArcadeGameId =
  | 'mines'
  | 'plinko'
  | 'dragon_tiger'
  | 'andar_bahar'
  | 'hilo'
  | 'limbo'
  | 'dice'
  | 'coin_flip'
  | 'tower'
  | 'lucky_wheel';

export type ArcadeForcedOutcome = 'auto' | 'win' | 'big_win' | 'loss';

export interface ArcadeControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  winChancePercent: number;
  maxMultiplier: number;
  forceNextOutcome: ArcadeForcedOutcome;
}

export interface ArcadeStats {
  rounds: number;
  totalBets: number;
  totalPayouts: number;
}

export interface ArcadeHistoryEntry {
  id: string;
  gameId: ArcadeGameId;
  userName: string;
  bet: number;
  multiplier: number;
  winAmount: number;
  won: boolean;
  summary: string;
  createdAt: string;
}

export interface ArcadeLobbyDef {
  id: string;
  gameId: ArcadeGameId;
  title: string;
  provider: string;
  category: 'Hot' | 'Mini Games' | 'Slot' | 'Cards' | 'Fishing';
  isHot: boolean;
  accentColor: string;
  sortOrder: number;
}

export const ARCADE_GAME_IDS: ArcadeGameId[] = [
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

export const ARCADE_LOBBY_GAMES: ArcadeLobbyDef[] = [
  { id: 'game-mines-main', gameId: 'mines', title: 'Mines', provider: 'AEROPULSE', category: 'Mini Games', isHot: true, accentColor: '#10B981', sortOrder: 11 },
  { id: 'game-plinko-main', gameId: 'plinko', title: 'Plinko', provider: 'AEROPULSE', category: 'Mini Games', isHot: true, accentColor: '#F5B942', sortOrder: 12 },
  { id: 'game-dragon-tiger-main', gameId: 'dragon_tiger', title: 'Dragon Tiger', provider: 'LIVE TABLE', category: 'Cards', isHot: true, accentColor: '#E5092F', sortOrder: 13 },
  { id: 'game-andar-bahar-main', gameId: 'andar_bahar', title: 'Andar Bahar', provider: 'LIVE TABLE', category: 'Cards', isHot: true, accentColor: '#10B981', sortOrder: 14 },
  { id: 'game-tower-main', gameId: 'tower', title: 'Tower Climb', provider: 'AEROPULSE', category: 'Mini Games', isHot: true, accentColor: '#F5B942', sortOrder: 15 },
  { id: 'game-lucky-wheel-main', gameId: 'lucky_wheel', title: 'Lucky Wheel', provider: 'AEROPULSE', category: 'Slot', isHot: true, accentColor: '#8B5CF6', sortOrder: 16 },
  { id: 'game-hilo-main', gameId: 'hilo', title: 'Hi-Lo Cards', provider: 'AEROPULSE', category: 'Cards', isHot: false, accentColor: '#3B82F6', sortOrder: 17 },
  { id: 'game-limbo-main', gameId: 'limbo', title: 'Limbo', provider: 'AEROPULSE', category: 'Mini Games', isHot: false, accentColor: '#8B5CF6', sortOrder: 18 },
  { id: 'game-dice-main', gameId: 'dice', title: 'Classic Dice', provider: 'AEROPULSE', category: 'Mini Games', isHot: false, accentColor: '#10B981', sortOrder: 19 },
  { id: 'game-coin-flip-main', gameId: 'coin_flip', title: 'Coin Flip', provider: 'AEROPULSE', category: 'Mini Games', isHot: false, accentColor: '#F5B942', sortOrder: 20 },
];

export const ARCADE_GAME_TITLES: Record<ArcadeGameId, string> = ARCADE_LOBBY_GAMES.reduce(
  (acc, g) => ({ ...acc, [g.gameId]: g.title }),
  {} as Record<ArcadeGameId, string>
);

export const ARCADE_BUILTIN_IDS = new Set(ARCADE_LOBBY_GAMES.map((g) => g.id));

const DEFAULT_CONTROL: ArcadeControlConfig = {
  enabled: true,
  minBet: 20,
  maxBet: 25000,
  winChancePercent: 44,
  maxMultiplier: 100,
  forceNextOutcome: 'auto',
};

export function createDefaultArcadeControls(): Record<ArcadeGameId, ArcadeControlConfig> {
  return {
    mines: { ...DEFAULT_CONTROL, winChancePercent: 60, maxMultiplier: 200 },
    plinko: { ...DEFAULT_CONTROL, winChancePercent: 48, maxMultiplier: 130 },
    dragon_tiger: { ...DEFAULT_CONTROL, winChancePercent: 47, maxMultiplier: 50 },
    andar_bahar: { ...DEFAULT_CONTROL, winChancePercent: 48, maxMultiplier: 4 },
    tower: { ...DEFAULT_CONTROL, winChancePercent: 58, maxMultiplier: 150 },
    lucky_wheel: { ...DEFAULT_CONTROL, winChancePercent: 46, maxMultiplier: 50 },
    hilo: { ...DEFAULT_CONTROL, winChancePercent: 56, maxMultiplier: 150 },
    limbo: { ...DEFAULT_CONTROL, winChancePercent: 45, maxMultiplier: 500 },
    dice: { ...DEFAULT_CONTROL, winChancePercent: 47, maxMultiplier: 99 },
    coin_flip: { ...DEFAULT_CONTROL, winChancePercent: 50, maxMultiplier: 250 },
  };
}

export function createDefaultArcadeStats(): Record<ArcadeGameId, ArcadeStats> {
  return ARCADE_GAME_IDS.reduce(
    (acc, id) => ({ ...acc, [id]: { rounds: 0, totalBets: 0, totalPayouts: 0 } }),
    {} as Record<ArcadeGameId, ArcadeStats>
  );
}

const r2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;
const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));
const randFloat = (): number => crypto.randomInt(0, 1_000_000) / 1_000_000;
const randInt = (min: number, max: number): number => crypto.randomInt(min, max + 1);

// ---------- Cards Helpers ----------
export type CardSuit = 'S' | 'H' | 'D' | 'C';
export interface CardObj {
  rank: number; // 1 (A) .. 13 (K)
  label: string;
  suit: CardSuit;
  color: 'red' | 'black';
}

const SUITS: CardSuit[] = ['S', 'H', 'D', 'C'];
const RANK_LABELS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function makeCard(rank: number, suit?: CardSuit): CardObj {
  const s = suit || SUITS[randInt(0, 3)];
  return {
    rank,
    label: RANK_LABELS[rank],
    suit: s,
    color: s === 'H' || s === 'D' ? 'red' : 'black',
  };
}

function drawCard(): CardObj {
  return makeCard(randInt(1, 13), SUITS[randInt(0, 3)]);
}

// ---------- Mines Math ----------
function calcMinesMultiplier(revealed: number, mines: number, houseEdge = 0.96): number {
  if (revealed <= 0) return 1;
  const total = 25;
  const safe = total - mines;
  let prob = 1;
  for (let i = 0; i < revealed; i++) {
    prob *= (safe - i) / (total - i);
  }
  return r2(Math.max(1.01, (houseEdge / Math.max(0.0001, prob))));
}

// ---------- Plinko Tables ----------
const PLINKO_MULTIPLIERS: Record<8 | 12 | 16, Record<'low' | 'medium' | 'high', number[]>> = {
  8: {
    low: [5.6, 2.1, 1.1, 1.0, 0.5, 1.0, 1.1, 2.1, 5.6],
    medium: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
    high: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
  },
  12: {
    low: [10, 3, 1.6, 1.4, 1.1, 1.0, 0.5, 1.0, 1.1, 1.4, 1.6, 3, 10],
    medium: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
    high: [120, 24, 8, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8, 24, 120],
  },
  16: {
    low: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1.0, 0.5, 1.0, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
    medium: [110, 41, 10, 5, 3, 1.5, 1.0, 0.5, 0.3, 0.5, 1.0, 1.5, 3, 5, 10, 41, 110],
    high: [130, 55, 22, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 22, 55, 130],
  },
};

// ---------- Lucky Wheel Tables ----------
export const WHEEL_SEGMENTS: Record<'low' | 'medium' | 'high', number[]> = {
  low: [1.5, 0, 1.2, 1.2, 0, 1.5, 1.2, 0, 2, 1.2, 0, 1.5],
  medium: [0, 3, 0, 1.5, 0, 2, 0, 4, 0, 1.5, 0, 2.5, 0, 1.5, 0, 5],
  high: [0, 0, 0, 10, 0, 0, 2, 0, 0, 5, 0, 0, 0, 25, 0, 0, 0, 3, 0, 0],
};

// ---------- Tower Difficulty ----------
const TOWER_CONFIG: Record<'easy' | 'medium' | 'hard', { doors: number; traps: number; floors: number }> = {
  easy: { doors: 4, traps: 1, floors: 8 },
  medium: { doors: 3, traps: 1, floors: 8 },
  hard: { doors: 3, traps: 2, floors: 8 },
};

function calcTowerMultiplier(floorCleared: number, difficulty: 'easy' | 'medium' | 'hard'): number {
  if (floorCleared <= 0) return 1;
  const cfg = TOWER_CONFIG[difficulty];
  const safeRatio = (cfg.doors - cfg.traps) / cfg.doors;
  return r2(0.95 / Math.pow(safeRatio, floorCleared));
}

// ---------- In-Memory Active Multi-Step Sessions ----------
interface MinesSession {
  id: string;
  userId: string;
  bet: number;
  minesCount: number;
  minePositions: number[]; // 0..24
  revealed: number[];
  multiplier: number;
  startedAt: string;
}

interface TowerSession {
  id: string;
  userId: string;
  bet: number;
  difficulty: 'easy' | 'medium' | 'hard';
  currentFloor: number; // 0..8
  revealedPath: Array<{ floor: number; picked: number; traps: number[] }>;
  multiplier: number;
  startedAt: string;
}

interface HiLoSession {
  id: string;
  userId: string;
  bet: number;
  currentCard: CardObj;
  history: CardObj[];
  streak: number;
  multiplier: number;
  startedAt: string;
}

interface CoinFlipSession {
  id: string;
  userId: string;
  bet: number;
  streak: number;
  multiplier: number;
  lastResults: Array<'heads' | 'tails'>;
  startedAt: string;
}

export interface ArcadeUserLike {
  id: string;
  name: string;
  email?: string;
  balance: number;
  blocked?: boolean;
}

export interface ArcadeStoreDeps {
  getControls: () => Record<ArcadeGameId, ArcadeControlConfig>;
  getStats: () => Record<ArcadeGameId, ArcadeStats>;
  getHistory: (gameId: ArcadeGameId) => ArcadeHistoryEntry[];
  pushHistory: (entry: ArcadeHistoryEntry) => void;
  save: () => void;
  sendBalance: (userId: string, balance: number) => void;
  logSecurity: (event: string, detail: string, actor: string, ip?: string) => void;
  getClientIp: (req: Request) => string;
  requireAuth: (req: Request & { currentUser?: ArcadeUserLike }, res: Response, next: NextFunction) => unknown;
  requireAdmin: (req: Request & { currentUser?: ArcadeUserLike }, res: Response, next: NextFunction) => unknown;
  syncLobbyEnabled: (gameId: ArcadeGameId, enabled: boolean) => void;
}

type AuthedReq = Request & { currentUser?: ArcadeUserLike };

function consumeForce(ctrl: ArcadeControlConfig): ArcadeForcedOutcome {
  const f = ctrl.forceNextOutcome;
  if (f !== 'auto') {
    ctrl.forceNextOutcome = 'auto';
  }
  return f;
}

function isArcadeGameId(raw: string): raw is ArcadeGameId {
  return (ARCADE_GAME_IDS as string[]).includes(raw);
}

export function registerArcadeRoutes(app: Express, deps: ArcadeStoreDeps) {
  const minesSessions = new Map<string, MinesSession>();
  const towerSessions = new Map<string, TowerSession>();
  const hiloSessions = new Map<string, HiLoSession>();
  const coinFlipSessions = new Map<string, CoinFlipSession>();

  const recordOutcome = (
    gameId: ArcadeGameId,
    user: ArcadeUserLike,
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
      id: `arc-${crypto.randomUUID().slice(0, 10)}`,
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

  // ---------- Admin Control Endpoints ----------
  app.get('/api/admin/arcade/controls', deps.requireAdmin, (_req, res) => {
    res.json({
      controls: deps.getControls(),
      stats: deps.getStats(),
      games: ARCADE_LOBBY_GAMES,
    });
  });

  app.post('/api/admin/arcade/:gameId/control', deps.requireAdmin, (req: AuthedReq, res) => {
    const gameId = req.params.gameId;
    if (!isArcadeGameId(gameId)) {
      return res.status(404).json({ error: 'Unknown arcade game.' });
    }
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
      `Updated ${ARCADE_GAME_TITLES[gameId]} controls`,
      req.currentUser?.email || 'admin',
      deps.getClientIp(req)
    );
    deps.save();
    res.json({ gameId, control: ctrl, stats: deps.getStats()[gameId] });
  });

  // ---------- Game State Endpoint (All 10 Games) ----------
  app.get('/api/games/arcade/:gameId/state', deps.requireAuth, (req: AuthedReq, res) => {
    const gameId = req.params.gameId;
    if (!isArcadeGameId(gameId)) return res.status(404).json({ error: 'Unknown game.' });
    const user = req.currentUser!;
    const ctrl = deps.getControls()[gameId];
    let session: unknown = null;

    if (gameId === 'mines') {
      const s = minesSessions.get(user.id);
      if (s) {
        session = {
          id: s.id,
          bet: s.bet,
          minesCount: s.minesCount,
          revealed: s.revealed,
          multiplier: s.multiplier,
          potentialWin: r2(s.bet * s.multiplier),
          nextMultiplier: calcMinesMultiplier(s.revealed.length + 1, s.minesCount),
        };
      }
    } else if (gameId === 'tower') {
      const s = towerSessions.get(user.id);
      if (s) {
        session = {
          id: s.id,
          bet: s.bet,
          difficulty: s.difficulty,
          currentFloor: s.currentFloor,
          revealedPath: s.revealedPath,
          multiplier: s.multiplier,
          potentialWin: r2(s.bet * s.multiplier),
          nextMultiplier: calcTowerMultiplier(s.currentFloor + 1, s.difficulty),
        };
      }
    } else if (gameId === 'hilo') {
      const s = hiloSessions.get(user.id);
      if (s) {
        session = {
          id: s.id,
          bet: s.bet,
          currentCard: s.currentCard,
          history: s.history.slice(-8),
          streak: s.streak,
          multiplier: s.multiplier,
          potentialWin: r2(s.bet * s.multiplier),
        };
      }
    } else if (gameId === 'coin_flip') {
      const s = coinFlipSessions.get(user.id);
      if (s) {
        session = {
          id: s.id,
          bet: s.bet,
          streak: s.streak,
          multiplier: s.multiplier,
          potentialWin: r2(s.bet * s.multiplier),
          nextMultiplier: r2(Math.pow(1.94, s.streak + 1)),
          lastResults: s.lastResults.slice(-8),
        };
      }
    }

    res.json({
      enabled: ctrl.enabled,
      minBet: ctrl.minBet,
      maxBet: ctrl.maxBet,
      balance: user.balance,
      history: deps.getHistory(gameId).slice(0, 18),
      session,
    });
  });

  // ================================================================
  // INSTANT PLAY ENDPOINT: plinko, dragon_tiger, andar_bahar, limbo, dice, lucky_wheel
  // ================================================================
  app.post('/api/games/arcade/:gameId/play', deps.requireAuth, (req: AuthedReq, res) => {
    const gameId = req.params.gameId;
    if (!isArcadeGameId(gameId)) return res.status(404).json({ error: 'Unknown game.' });
    const user = req.currentUser!;
    if (user.blocked) return res.status(403).json({ error: 'Your account is restricted.' });

    const ctrl = deps.getControls()[gameId];
    if (!ctrl.enabled) return res.status(403).json({ error: `${ARCADE_GAME_TITLES[gameId]} is temporarily paused.` });

    const bet = r2(Number(req.body?.bet));
    if (!Number.isFinite(bet) || bet < ctrl.minBet || bet > ctrl.maxBet) {
      return res.status(400).json({ error: `Bet must be between PKR ${ctrl.minBet} and PKR ${ctrl.maxBet}.` });
    }
    if (user.balance < bet) {
      return res.status(400).json({ error: 'Insufficient wallet balance.' });
    }

    user.balance = r2(user.balance - bet);
    const forced = consumeForce(ctrl);
    const winProb = clamp(ctrl.winChancePercent / 100, 0.02, 0.98);

    // ----- PLINKO -----
    if (gameId === 'plinko') {
      const rawRows = Number(req.body?.rows);
      const rows: 8 | 12 | 16 = rawRows === 8 || rawRows === 16 ? rawRows : 12;
      const risk: 'low' | 'medium' | 'high' =
        req.body?.risk === 'low' || req.body?.risk === 'high' ? req.body.risk : 'medium';
      const buckets = PLINKO_MULTIPLIERS[rows][risk];

      let targetBucket: number;
      if (forced === 'big_win') {
        targetBucket = randFloat() < 0.5 ? 0 : buckets.length - 1;
      } else if (forced === 'win') {
        const winIdx = buckets.map((m, i) => ({ m, i })).filter((x) => x.m >= 1.2);
        targetBucket = winIdx[randInt(0, winIdx.length - 1)].i;
      } else if (forced === 'loss') {
        const loseIdx = buckets.map((m, i) => ({ m, i })).filter((x) => x.m < 1);
        targetBucket = loseIdx[randInt(0, loseIdx.length - 1)].i;
      } else {
        // Binomial-like bell curve biased slightly by house edge / winChance
        let rights = 0;
        for (let i = 0; i < rows; i++) rights += randFloat() < 0.5 ? 1 : 0;
        targetBucket = rights;
        if (buckets[targetBucket] >= 1.1 && randFloat() > winProb * 1.15) {
          targetBucket = Math.floor(rows / 2) + (randFloat() < 0.5 ? -1 : 0);
          targetBucket = clamp(targetBucket, 0, buckets.length - 1);
        }
      }

      // Build exact path array of 0 (left) / 1 (right) summing to targetBucket
      const path: number[] = Array(rows).fill(0);
      for (let i = 0; i < targetBucket; i++) path[i] = 1;
      for (let i = path.length - 1; i > 0; i--) {
        const j = randInt(0, i);
        const tmp = path[i];
        path[i] = path[j];
        path[j] = tmp;
      }

      const rawMult = buckets[targetBucket];
      const mult = Math.min(rawMult, ctrl.maxMultiplier);
      const winAmount = r2(bet * mult);
      user.balance = r2(user.balance + winAmount);
      recordOutcome('plinko', user, bet, mult, winAmount, `${rows}r ${risk} -> ${mult}x`);
      deps.sendBalance(user.id, user.balance);

      return res.json({
        gameId: 'plinko',
        rows,
        risk,
        bucketIndex: targetBucket,
        buckets,
        path,
        multiplier: mult,
        winAmount,
        balance: user.balance,
        history: deps.getHistory('plinko').slice(0, 18),
      });
    }

    // ----- DRAGON TIGER -----
    if (gameId === 'dragon_tiger') {
      const pick: 'dragon' | 'tiger' | 'tie' | 'suited_tie' =
        req.body?.pick === 'tiger' || req.body?.pick === 'tie' || req.body?.pick === 'suited_tie'
          ? req.body.pick
          : 'dragon';

      let dragonCard = drawCard();
      let tigerCard = drawCard();

      const resolveWinner = (d: CardObj, t: CardObj) =>
        d.rank > t.rank ? 'dragon' : t.rank > d.rank ? 'tiger' : d.suit === t.suit ? 'suited_tie' : 'tie';

      const wantWin =
        forced === 'win' || forced === 'big_win'
          ? true
          : forced === 'loss'
          ? false
          : pick === 'dragon' || pick === 'tiger'
          ? randFloat() < winProb
          : pick === 'tie'
          ? randFloat() < 0.08
          : randFloat() < 0.02;

      for (let tries = 0; tries < 40; tries++) {
        const w = resolveWinner(dragonCard, tigerCard);
        const wonPick = w === pick || (pick === 'tie' && w === 'suited_tie');
        if (wantWin && wonPick) break;
        if (!wantWin && !wonPick) break;
        if (wantWin && (pick === 'tie' || pick === 'suited_tie')) {
          const r = randInt(2, 13);
          const s = SUITS[randInt(0, 3)];
          dragonCard = makeCard(r, s);
          tigerCard = makeCard(r, pick === 'suited_tie' ? s : SUITS[(SUITS.indexOf(s) + 1) % 4]);
          break;
        }
        dragonCard = drawCard();
        tigerCard = drawCard();
      }

      const winner = resolveWinner(dragonCard, tigerCard);
      let mult = 0;
      if (pick === 'dragon' && winner === 'dragon') mult = 2;
      else if (pick === 'tiger' && winner === 'tiger') mult = 2;
      else if (pick === 'tie' && (winner === 'tie' || winner === 'suited_tie')) mult = 8;
      else if (pick === 'suited_tie' && winner === 'suited_tie') mult = 50;
      else if ((pick === 'dragon' || pick === 'tiger') && (winner === 'tie' || winner === 'suited_tie')) {
        mult = 0.5; // Classic casino half-bet return on tie
      }

      mult = Math.min(mult, ctrl.maxMultiplier);
      const winAmount = r2(bet * mult);
      user.balance = r2(user.balance + winAmount);
      recordOutcome(
        'dragon_tiger',
        user,
        bet,
        mult,
        winAmount,
        `${dragonCard.label}${dragonCard.suit} vs ${tigerCard.label}${tigerCard.suit} (${winner.toUpperCase()})`
      );
      deps.sendBalance(user.id, user.balance);

      return res.json({
        gameId: 'dragon_tiger',
        pick,
        dragonCard,
        tigerCard,
        winner,
        multiplier: mult,
        winAmount,
        balance: user.balance,
        history: deps.getHistory('dragon_tiger').slice(0, 18),
      });
    }

    // ----- ANDAR BAHAR -----
    if (gameId === 'andar_bahar') {
      const pick: 'andar' | 'bahar' = req.body?.pick === 'bahar' ? 'bahar' : 'andar';
      const joker = drawCard();
      const targetWinSide: 'andar' | 'bahar' =
        forced === 'win' || forced === 'big_win'
          ? pick
          : forced === 'loss'
          ? pick === 'andar'
            ? 'bahar'
            : 'andar'
          : randFloat() < winProb
          ? pick
          : pick === 'andar'
          ? 'bahar'
          : 'andar';

      // Deal alternating cards: index 0 -> andar, 1 -> bahar, ... until match on targetWinSide
      const targetIsAndar = targetWinSide === 'andar';
      const dealCountBase = randInt(2, 9);
      const totalCards = targetIsAndar
        ? dealCountBase % 2 === 1
          ? dealCountBase
          : dealCountBase + 1
        : dealCountBase % 2 === 0
        ? dealCountBase
        : dealCountBase + 1;

      const dealt: Array<{ side: 'andar' | 'bahar'; card: CardObj; match: boolean }> = [];
      for (let i = 0; i < totalCards; i++) {
        const side: 'andar' | 'bahar' = i % 2 === 0 ? 'andar' : 'bahar';
        const isLast = i === totalCards - 1;
        let c = drawCard();
        if (isLast) {
          c = makeCard(joker.rank, SUITS[(SUITS.indexOf(joker.suit) + randInt(1, 3)) % 4]);
        } else {
          while (c.rank === joker.rank) c = drawCard();
        }
        dealt.push({ side, card: c, match: isLast });
      }

      const won = targetWinSide === pick;
      const mult = won ? Math.min(pick === 'andar' ? 1.9 : 2.0, ctrl.maxMultiplier) : 0;
      const winAmount = r2(bet * mult);
      user.balance = r2(user.balance + winAmount);
      recordOutcome('andar_bahar', user, bet, mult, winAmount, `Joker ${joker.label} -> ${targetWinSide.toUpperCase()} (${totalCards} cards)`);
      deps.sendBalance(user.id, user.balance);

      return res.json({
        gameId: 'andar_bahar',
        pick,
        joker,
        dealt,
        winner: targetWinSide,
        multiplier: mult,
        winAmount,
        balance: user.balance,
        history: deps.getHistory('andar_bahar').slice(0, 18),
      });
    }

    // ----- LIMBO -----
    if (gameId === 'limbo') {
      const targetMult = r2(clamp(Number(req.body?.target) || 2.0, 1.01, Math.min(500, ctrl.maxMultiplier)));
      const fairWinProb = clamp((0.96 / targetMult) * (winProb / 0.48), 0.002, 0.96);

      let resultMult: number;
      if (forced === 'big_win') {
        resultMult = r2(Math.min(ctrl.maxMultiplier, Math.max(targetMult * 2.5, 10 + randFloat() * 40)));
      } else if (forced === 'win') {
        resultMult = r2(Math.max(targetMult, targetMult * (1.05 + randFloat() * 0.8)));
      } else if (forced === 'loss') {
        resultMult = r2(Math.max(1.0, targetMult * (0.2 + randFloat() * 0.72)));
      } else {
        const wonRoll = randFloat() < fairWinProb;
        if (wonRoll) {
          resultMult = r2(Math.min(500, targetMult * (1.0 + randFloat() * (1.2 + randFloat() * 2.5))));
        } else {
          resultMult = r2(Math.max(1.0, 1.0 + randFloat() * Math.max(0.01, targetMult - 1.02)));
        }
      }

      const won = resultMult >= targetMult;
      const mult = won ? targetMult : 0;
      const winAmount = r2(bet * mult);
      user.balance = r2(user.balance + winAmount);
      recordOutcome('limbo', user, bet, mult, winAmount, `Target ${targetMult.toFixed(2)}x -> ${resultMult.toFixed(2)}x`);
      deps.sendBalance(user.id, user.balance);

      return res.json({
        gameId: 'limbo',
        target: targetMult,
        result: resultMult,
        won,
        multiplier: mult,
        winAmount,
        balance: user.balance,
        history: deps.getHistory('limbo').slice(0, 18),
      });
    }

    // ----- CLASSIC DICE -----
    if (gameId === 'dice') {
      const mode: 'under' | 'over' = req.body?.mode === 'over' ? 'over' : 'under';
      const target = Math.round(clamp(Number(req.body?.target) || 50, 2, 98));
      const chancePct = mode === 'under' ? target : 100 - target;
      const payoutMult = r2(Math.min(ctrl.maxMultiplier, 96 / Math.max(1, chancePct)));
      const effectiveProb = clamp((chancePct / 100) * (winProb / 0.48), 0.01, 0.98);

      let roll: number;
      if (forced === 'win' || forced === 'big_win') {
        roll =
          mode === 'under'
            ? r2(randFloat() * Math.max(0.1, target - 0.5))
            : r2(target + 0.5 + randFloat() * Math.max(0.1, 99.4 - target));
      } else if (forced === 'loss') {
        roll =
          mode === 'under'
            ? r2(target + 0.5 + randFloat() * Math.max(0.1, 99.4 - target))
            : r2(randFloat() * Math.max(0.1, target - 0.5));
      } else {
        const shouldWin = randFloat() < effectiveProb;
        if (shouldWin) {
          roll =
            mode === 'under'
              ? r2(randFloat() * Math.max(0.1, target - 0.05))
              : r2(target + 0.05 + randFloat() * Math.max(0.1, 99.9 - target));
        } else {
          roll =
            mode === 'under'
              ? r2(target + 0.05 + randFloat() * Math.max(0.1, 99.9 - target))
              : r2(randFloat() * Math.max(0.1, target - 0.05));
        }
      }
      roll = clamp(roll, 0, 100);

      const won = mode === 'under' ? roll < target : roll > target;
      const mult = won ? payoutMult : 0;
      const winAmount = r2(bet * mult);
      user.balance = r2(user.balance + winAmount);
      recordOutcome('dice', user, bet, mult, winAmount, `${mode.toUpperCase()} ${target} -> ${roll.toFixed(2)}`);
      deps.sendBalance(user.id, user.balance);

      return res.json({
        gameId: 'dice',
        mode,
        target,
        roll,
        chancePct,
        won,
        multiplier: mult,
        winAmount,
        balance: user.balance,
        history: deps.getHistory('dice').slice(0, 18),
      });
    }

    // ----- LUCKY WHEEL -----
    if (gameId === 'lucky_wheel') {
      const risk: 'low' | 'medium' | 'high' =
        req.body?.risk === 'low' || req.body?.risk === 'high' ? req.body.risk : 'medium';
      const segments = WHEEL_SEGMENTS[risk];

      let index = randInt(0, segments.length - 1);
      if (forced === 'big_win') {
        const maxVal = Math.max(...segments);
        const highs = segments.map((v, i) => ({ v, i })).filter((x) => x.v === maxVal);
        index = highs[randInt(0, highs.length - 1)].i;
      } else if (forced === 'win') {
        const wins = segments.map((v, i) => ({ v, i })).filter((x) => x.v > 0);
        index = wins[randInt(0, wins.length - 1)].i;
      } else if (forced === 'loss') {
        const zeros = segments.map((v, i) => ({ v, i })).filter((x) => x.v === 0);
        index = zeros[randInt(0, zeros.length - 1)].i;
      } else {
        const shouldWin = randFloat() < winProb;
        const pool = segments
          .map((v, i) => ({ v, i }))
          .filter((x) => (shouldWin ? x.v > 0 : x.v === 0));
        if (pool.length > 0) index = pool[randInt(0, pool.length - 1)].i;
      }

      const mult = Math.min(segments[index], ctrl.maxMultiplier);
      const winAmount = r2(bet * mult);
      user.balance = r2(user.balance + winAmount);
      recordOutcome('lucky_wheel', user, bet, mult, winAmount, `${risk} wheel -> ${mult}x`);
      deps.sendBalance(user.id, user.balance);

      return res.json({
        gameId: 'lucky_wheel',
        risk,
        segments,
        landedIndex: index,
        multiplier: mult,
        winAmount,
        balance: user.balance,
        history: deps.getHistory('lucky_wheel').slice(0, 18),
      });
    }

    // Refund if invalid instant endpoint hit for multi-step game
    user.balance = r2(user.balance + bet);
    return res.status(400).json({ error: 'Use start/pick/cashout endpoints for this game.' });
  });

  // ================================================================
  // MULTI-STEP GAMES: mines, tower, hilo, coin_flip
  // ================================================================
  app.post('/api/games/arcade/:gameId/start', deps.requireAuth, (req: AuthedReq, res) => {
    const gameId = req.params.gameId;
    const user = req.currentUser!;
    if (user.blocked) return res.status(403).json({ error: 'Your account is restricted.' });
    if (gameId !== 'mines' && gameId !== 'tower' && gameId !== 'hilo' && gameId !== 'coin_flip') {
      return res.status(400).json({ error: 'This game uses instant play.' });
    }
    const ctrl = deps.getControls()[gameId];
    if (!ctrl.enabled) return res.status(403).json({ error: `${ARCADE_GAME_TITLES[gameId]} is temporarily paused.` });

    const bet = r2(Number(req.body?.bet));
    if (!Number.isFinite(bet) || bet < ctrl.minBet || bet > ctrl.maxBet) {
      return res.status(400).json({ error: `Bet must be between PKR ${ctrl.minBet} and PKR ${ctrl.maxBet}.` });
    }
    if (user.balance < bet) {
      return res.status(400).json({ error: 'Insufficient wallet balance.' });
    }

    user.balance = r2(user.balance - bet);
    deps.sendBalance(user.id, user.balance);

    if (gameId === 'mines') {
      const minesCount = Math.round(clamp(Number(req.body?.minesCount) || 3, 1, 20));
      const pool = Array.from({ length: 25 }, (_, i) => i);
      const minePositions: number[] = [];
      for (let i = 0; i < minesCount; i++) {
        const idx = randInt(0, pool.length - 1);
        minePositions.push(pool[idx]);
        pool.splice(idx, 1);
      }
      const s: MinesSession = {
        id: crypto.randomUUID(),
        userId: user.id,
        bet,
        minesCount,
        minePositions,
        revealed: [],
        multiplier: 1,
        startedAt: new Date().toISOString(),
      };
      minesSessions.set(user.id, s);
      return res.json({
        session: {
          id: s.id,
          bet: s.bet,
          minesCount: s.minesCount,
          revealed: [],
          multiplier: 1,
          potentialWin: bet,
          nextMultiplier: calcMinesMultiplier(1, minesCount),
        },
        balance: user.balance,
      });
    }

    if (gameId === 'tower') {
      const difficulty: 'easy' | 'medium' | 'hard' =
        req.body?.difficulty === 'easy' || req.body?.difficulty === 'hard' ? req.body.difficulty : 'medium';
      const s: TowerSession = {
        id: crypto.randomUUID(),
        userId: user.id,
        bet,
        difficulty,
        currentFloor: 0,
        revealedPath: [],
        multiplier: 1,
        startedAt: new Date().toISOString(),
      };
      towerSessions.set(user.id, s);
      return res.json({
        session: {
          id: s.id,
          bet: s.bet,
          difficulty,
          currentFloor: 0,
          revealedPath: [],
          multiplier: 1,
          potentialWin: bet,
          nextMultiplier: calcTowerMultiplier(1, difficulty),
        },
        balance: user.balance,
      });
    }

    if (gameId === 'hilo') {
      const card = drawCard();
      const s: HiLoSession = {
        id: crypto.randomUUID(),
        userId: user.id,
        bet,
        currentCard: card,
        history: [card],
        streak: 0,
        multiplier: 1,
        startedAt: new Date().toISOString(),
      };
      hiloSessions.set(user.id, s);
      return res.json({
        session: {
          id: s.id,
          bet: s.bet,
          currentCard: card,
          history: [card],
          streak: 0,
          multiplier: 1,
          potentialWin: bet,
        },
        balance: user.balance,
      });
    }

    // coin_flip
    const s: CoinFlipSession = {
      id: crypto.randomUUID(),
      userId: user.id,
      bet,
      streak: 0,
      multiplier: 1,
      lastResults: [],
      startedAt: new Date().toISOString(),
    };
    coinFlipSessions.set(user.id, s);
    return res.json({
      session: {
        id: s.id,
        bet: s.bet,
        streak: 0,
        multiplier: 1,
        potentialWin: bet,
        nextMultiplier: 1.94,
        lastResults: [],
      },
      balance: user.balance,
    });
  });

  app.post('/api/games/arcade/:gameId/pick', deps.requireAuth, (req: AuthedReq, res) => {
    const gameId = req.params.gameId;
    const user = req.currentUser!;

    // ----- MINES PICK -----
    if (gameId === 'mines') {
      const s = minesSessions.get(user.id);
      if (!s) return res.status(400).json({ error: 'No active Mines game.' });
      const tile = Number(req.body?.tile);
      if (!Number.isInteger(tile) || tile < 0 || tile > 24) {
        return res.status(400).json({ error: 'Invalid tile.' });
      }
      if (s.revealed.includes(tile)) return res.status(400).json({ error: 'Tile already revealed.' });

      const ctrl = deps.getControls().mines;
      const forced = consumeForce(ctrl);
      const isMineNaturally = s.minePositions.includes(tile);

      if (forced === 'loss' && !isMineNaturally) {
        s.minePositions[0] = tile;
      } else if ((forced === 'win' || forced === 'big_win') && isMineNaturally) {
        const safeSlot = Array.from({ length: 25 }, (_, i) => i).find(
          (i) => !s.minePositions.includes(i) && !s.revealed.includes(i) && i !== tile
        );
        if (safeSlot !== undefined) {
          s.minePositions = s.minePositions.map((p) => (p === tile ? safeSlot : p));
        }
      }

      if (s.minePositions.includes(tile)) {
        minesSessions.delete(user.id);
        recordOutcome('mines', user, s.bet, 0, 0, `${s.minesCount} mines · boom at #${s.revealed.length + 1}`);
        return res.json({
          crashed: true,
          tile,
          minePositions: s.minePositions,
          revealed: s.revealed,
          balance: user.balance,
          history: deps.getHistory('mines').slice(0, 18),
        });
      }

      s.revealed.push(tile);
      s.multiplier = Math.min(ctrl.maxMultiplier, calcMinesMultiplier(s.revealed.length, s.minesCount));
      const allSafeCleared = s.revealed.length >= 25 - s.minesCount;

      if (allSafeCleared) {
        const winAmount = r2(s.bet * s.multiplier);
        user.balance = r2(user.balance + winAmount);
        minesSessions.delete(user.id);
        recordOutcome('mines', user, s.bet, s.multiplier, winAmount, `Full clear! ${s.multiplier}x`);
        deps.sendBalance(user.id, user.balance);
        return res.json({
          crashed: false,
          clearedAll: true,
          tile,
          minePositions: s.minePositions,
          revealed: s.revealed,
          multiplier: s.multiplier,
          winAmount,
          balance: user.balance,
          history: deps.getHistory('mines').slice(0, 18),
        });
      }

      return res.json({
        crashed: false,
        tile,
        session: {
          id: s.id,
          bet: s.bet,
          minesCount: s.minesCount,
          revealed: s.revealed,
          multiplier: s.multiplier,
          potentialWin: r2(s.bet * s.multiplier),
          nextMultiplier: Math.min(ctrl.maxMultiplier, calcMinesMultiplier(s.revealed.length + 1, s.minesCount)),
        },
        balance: user.balance,
      });
    }

    // ----- TOWER PICK -----
    if (gameId === 'tower') {
      const s = towerSessions.get(user.id);
      if (!s) return res.status(400).json({ error: 'No active Tower run.' });
      const cfg = TOWER_CONFIG[s.difficulty];
      const door = Number(req.body?.door);
      if (!Number.isInteger(door) || door < 0 || door >= cfg.doors) {
        return res.status(400).json({ error: 'Invalid door.' });
      }
      const ctrl = deps.getControls().tower;
      const forced = consumeForce(ctrl);
      const safeProb =
        forced === 'win' || forced === 'big_win'
          ? 1
          : forced === 'loss'
          ? 0
          : clamp((cfg.doors - cfg.traps) / cfg.doors * (ctrl.winChancePercent / 58), 0.15, 0.92);

      const safe = randFloat() < safeProb;
      const traps: number[] = [];
      if (!safe) {
        traps.push(door);
      }
      while (traps.length < cfg.traps) {
        const d = randInt(0, cfg.doors - 1);
        if (!traps.includes(d) && (safe ? d !== door : true)) traps.push(d);
      }

      s.revealedPath.push({ floor: s.currentFloor, picked: door, traps });

      if (!safe) {
        towerSessions.delete(user.id);
        recordOutcome('tower', user, s.bet, 0, 0, `${s.difficulty} · trap floor ${s.currentFloor + 1}`);
        return res.json({
          crashed: true,
          revealedPath: s.revealedPath,
          balance: user.balance,
          history: deps.getHistory('tower').slice(0, 18),
        });
      }

      s.currentFloor += 1;
      s.multiplier = Math.min(ctrl.maxMultiplier, calcTowerMultiplier(s.currentFloor, s.difficulty));

      if (s.currentFloor >= cfg.floors) {
        const winAmount = r2(s.bet * s.multiplier);
        user.balance = r2(user.balance + winAmount);
        towerSessions.delete(user.id);
        recordOutcome('tower', user, s.bet, s.multiplier, winAmount, `${s.difficulty} summit! ${s.multiplier}x`);
        deps.sendBalance(user.id, user.balance);
        return res.json({
          crashed: false,
          clearedAll: true,
          revealedPath: s.revealedPath,
          multiplier: s.multiplier,
          winAmount,
          balance: user.balance,
          history: deps.getHistory('tower').slice(0, 18),
        });
      }

      return res.json({
        crashed: false,
        session: {
          id: s.id,
          bet: s.bet,
          difficulty: s.difficulty,
          currentFloor: s.currentFloor,
          revealedPath: s.revealedPath,
          multiplier: s.multiplier,
          potentialWin: r2(s.bet * s.multiplier),
          nextMultiplier: Math.min(ctrl.maxMultiplier, calcTowerMultiplier(s.currentFloor + 1, s.difficulty)),
        },
        balance: user.balance,
      });
    }

    // ----- HI-LO PICK -----
    if (gameId === 'hilo') {
      const s = hiloSessions.get(user.id);
      if (!s) return res.status(400).json({ error: 'No active Hi-Lo run.' });
      const guess: 'higher' | 'lower' | 'red' | 'black' =
        req.body?.guess === 'lower' || req.body?.guess === 'red' || req.body?.guess === 'black'
          ? req.body.guess
          : 'higher';

      const ctrl = deps.getControls().hilo;
      const forced = consumeForce(ctrl);
      const cur = s.currentCard;

      let stepMult = 1.9;
      if (guess === 'higher') {
        const ways = Math.max(1, 14 - cur.rank);
        stepMult = r2(clamp((13 / ways) * 0.94, 1.08, 12));
      } else if (guess === 'lower') {
        const ways = Math.max(1, cur.rank);
        stepMult = r2(clamp((13 / ways) * 0.94, 1.08, 12));
      }

      const evalGuess = (next: CardObj) => {
        if (guess === 'higher') return next.rank >= cur.rank;
        if (guess === 'lower') return next.rank <= cur.rank;
        return next.color === guess;
      };

      let nextCard = drawCard();
      const wantWin =
        forced === 'win' || forced === 'big_win'
          ? true
          : forced === 'loss'
          ? false
          : null;

      if (wantWin !== null) {
        for (let t = 0; t < 40; t++) {
          if (evalGuess(nextCard) === wantWin) break;
          nextCard = drawCard();
        }
      }

      const won = evalGuess(nextCard);
      s.history.push(nextCard);
      s.currentCard = nextCard;

      if (!won) {
        hiloSessions.delete(user.id);
        recordOutcome('hilo', user, s.bet, 0, 0, `Streak ${s.streak} ended on ${nextCard.label}`);
        return res.json({
          crashed: true,
          nextCard,
          history: deps.getHistory('hilo').slice(0, 18),
          balance: user.balance,
        });
      }

      s.streak += 1;
      s.multiplier = r2(Math.min(ctrl.maxMultiplier, s.multiplier * stepMult));
      return res.json({
        crashed: false,
        nextCard,
        session: {
          id: s.id,
          bet: s.bet,
          currentCard: s.currentCard,
          history: s.history.slice(-8),
          streak: s.streak,
          multiplier: s.multiplier,
          potentialWin: r2(s.bet * s.multiplier),
        },
        balance: user.balance,
      });
    }

    // ----- COIN FLIP PICK -----
    if (gameId === 'coin_flip') {
      const s = coinFlipSessions.get(user.id);
      if (!s) return res.status(400).json({ error: 'No active Coin Flip run.' });
      const side: 'heads' | 'tails' = req.body?.side === 'tails' ? 'tails' : 'heads';
      const ctrl = deps.getControls().coin_flip;
      const forced = consumeForce(ctrl);

      const won =
        forced === 'win' || forced === 'big_win'
          ? true
          : forced === 'loss'
          ? false
          : randFloat() < clamp(ctrl.winChancePercent / 100, 0.1, 0.9);

      const result: 'heads' | 'tails' = won ? side : side === 'heads' ? 'tails' : 'heads';
      s.lastResults.push(result);

      if (!won) {
        coinFlipSessions.delete(user.id);
        recordOutcome('coin_flip', user, s.bet, 0, 0, `Picked ${side}, got ${result} (streak ${s.streak})`);
        return res.json({
          crashed: true,
          result,
          balance: user.balance,
          history: deps.getHistory('coin_flip').slice(0, 18),
        });
      }

      s.streak += 1;
      s.multiplier = r2(Math.min(ctrl.maxMultiplier, Math.pow(1.94, s.streak)));
      return res.json({
        crashed: false,
        result,
        session: {
          id: s.id,
          bet: s.bet,
          streak: s.streak,
          multiplier: s.multiplier,
          potentialWin: r2(s.bet * s.multiplier),
          nextMultiplier: r2(Math.min(ctrl.maxMultiplier, Math.pow(1.94, s.streak + 1))),
          lastResults: s.lastResults.slice(-8),
        },
        balance: user.balance,
      });
    }

    return res.status(400).json({ error: 'Unsupported action.' });
  });

  app.post('/api/games/arcade/:gameId/cashout', deps.requireAuth, (req: AuthedReq, res) => {
    const gameId = req.params.gameId;
    const user = req.currentUser!;

    if (gameId === 'mines') {
      const s = minesSessions.get(user.id);
      if (!s || s.revealed.length === 0) return res.status(400).json({ error: 'Reveal at least 1 tile first.' });
      const winAmount = r2(s.bet * s.multiplier);
      user.balance = r2(user.balance + winAmount);
      minesSessions.delete(user.id);
      recordOutcome('mines', user, s.bet, s.multiplier, winAmount, `${s.revealed.length} gems · ${s.multiplier}x`);
      deps.sendBalance(user.id, user.balance);
      return res.json({
        cashedOut: true,
        minePositions: s.minePositions,
        multiplier: s.multiplier,
        winAmount,
        balance: user.balance,
        history: deps.getHistory('mines').slice(0, 18),
      });
    }

    if (gameId === 'tower') {
      const s = towerSessions.get(user.id);
      if (!s || s.currentFloor === 0) return res.status(400).json({ error: 'Clear at least 1 floor first.' });
      const winAmount = r2(s.bet * s.multiplier);
      user.balance = r2(user.balance + winAmount);
      towerSessions.delete(user.id);
      recordOutcome('tower', user, s.bet, s.multiplier, winAmount, `${s.difficulty} floor ${s.currentFloor} · ${s.multiplier}x`);
      deps.sendBalance(user.id, user.balance);
      return res.json({
        cashedOut: true,
        multiplier: s.multiplier,
        winAmount,
        balance: user.balance,
        history: deps.getHistory('tower').slice(0, 18),
      });
    }

    if (gameId === 'hilo') {
      const s = hiloSessions.get(user.id);
      if (!s || s.streak === 0) return res.status(400).json({ error: 'Win at least 1 guess first.' });
      const winAmount = r2(s.bet * s.multiplier);
      user.balance = r2(user.balance + winAmount);
      hiloSessions.delete(user.id);
      recordOutcome('hilo', user, s.bet, s.multiplier, winAmount, `Streak ${s.streak} · ${s.multiplier}x`);
      deps.sendBalance(user.id, user.balance);
      return res.json({
        cashedOut: true,
        multiplier: s.multiplier,
        winAmount,
        balance: user.balance,
        history: deps.getHistory('hilo').slice(0, 18),
      });
    }

    if (gameId === 'coin_flip') {
      const s = coinFlipSessions.get(user.id);
      if (!s || s.streak === 0) return res.status(400).json({ error: 'Win at least 1 flip first.' });
      const winAmount = r2(s.bet * s.multiplier);
      user.balance = r2(user.balance + winAmount);
      coinFlipSessions.delete(user.id);
      recordOutcome('coin_flip', user, s.bet, s.multiplier, winAmount, `Streak ${s.streak} · ${s.multiplier}x`);
      deps.sendBalance(user.id, user.balance);
      return res.json({
        cashedOut: true,
        multiplier: s.multiplier,
        winAmount,
        balance: user.balance,
        history: deps.getHistory('coin_flip').slice(0, 18),
      });
    }

    return res.status(400).json({ error: 'No active session to cash out.' });
  });
}
