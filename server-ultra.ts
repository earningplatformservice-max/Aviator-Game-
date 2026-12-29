import crypto from 'crypto';
import type { Express, NextFunction, Request, Response } from 'express';

export type UltraEngineType = 'slot' | 'crash' | 'grid' | 'table' | 'wheel' | 'action';

export type UltraGameId =
  // 12 Video Slots
  | 'gates_anubis'
  | 'sugar_rush_vip'
  | 'sweet_bonanza_x'
  | 'big_bass_king'
  | 'wolf_gold_pro'
  | 'book_of_pharaoh'
  | 'aztec_sun'
  | 'dragon_pearl'
  | 'starlight_crown'
  | 'wild_west_bounty'
  | 'buffalo_stampede'
  | 'mega_joker_vip'
  // 8 Live Crash Multiplier Games
  | 'jet_x_pro'
  | 'spaceman_nova'
  | 'cricket_x'
  | 'balloon_blitz'
  | 'speed_racer_x'
  | 'helicopter_vip'
  | 'stock_pulse'
  | 'meteor_drop'
  // 8 Interactive Grid & Risk Games
  | 'diamonds_pro'
  | 'squid_glass'
  | 'jungle_temple'
  | 'gold_digger'
  | 'pirate_treasure'
  | 'laser_heist'
  | 'rooftop_run'
  | 'bomb_defuse'
  // 8 Luxury Card Table Games
  | 'teen_patti_royal'
  | 'texas_holdem_duel'
  | 'caribbean_stud'
  | 'three_card_brag'
  | 'casino_war'
  | 'pontoon_21'
  | 'fan_tan_live'
  | 'poker_hi_lo_pro'
  // 7 Physics Wheels & Dice Games
  | 'crazy_wheel'
  | 'lightning_dice'
  | 'craps_express'
  | 'chuck_a_luck'
  | 'money_drop_wheel'
  | 'monopoly_roll'
  | 'lucky_spin_pro'
  // 7 Sports & Arcade Action Games
  | 'penalty_duel'
  | 'cricket_super_over'
  | 'plinko_x1000'
  | 'free_kick_pro'
  | 'boxing_ko'
  | 'horse_derby'
  | 'greyhound_sprint';

export type UltraForcedOutcome = 'auto' | 'win' | 'big_win' | 'loss';

export interface UltraControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  winChancePercent: number;
  maxMultiplier: number;
  forceNextOutcome: UltraForcedOutcome;
}

export interface UltraStats {
  rounds: number;
  totalBets: number;
  totalPayouts: number;
}

export interface UltraHistoryEntry {
  id: string;
  gameId: UltraGameId;
  userName: string;
  bet: number;
  multiplier: number;
  winAmount: number;
  won: boolean;
  summary: string;
  createdAt: string;
}

export interface UltraLobbyDef {
  id: string;
  gameId: UltraGameId;
  title: string;
  provider: string;
  category: 'Hot' | 'Mini Games' | 'Slot' | 'Cards' | 'Fishing';
  engine: UltraEngineType;
  isHot: boolean;
  accentColor: string;
  sortOrder: number;
  subtitle: string;
}

export const ULTRA_LOBBY_GAMES: UltraLobbyDef[] = [
  // Flagship 6 first (with AI photoreal covers)
  { id: 'ultra-gates-anubis', gameId: 'gates_anubis', title: 'Gates of Anubis', provider: 'VIP SLOTS', category: 'Slot', engine: 'slot', isHot: true, accentColor: '#F5B942', sortOrder: 35, subtitle: 'EGYPT · 500×' },
  { id: 'ultra-jet-x-pro', gameId: 'jet_x_pro', title: 'JetX Turbo', provider: 'TURBO CRASH', category: 'Hot', engine: 'crash', isHot: true, accentColor: '#F97316', sortOrder: 36, subtitle: 'CRASH · 1000×' },
  { id: 'ultra-cricket-super-over', gameId: 'cricket_super_over', title: 'Super Over', provider: 'CRICKET LIVE', category: 'Hot', engine: 'action', isHot: true, accentColor: '#10B981', sortOrder: 37, subtitle: 'SIXER · 12×' },
  { id: 'ultra-horse-derby', gameId: 'horse_derby', title: 'Royal Derby', provider: 'LIVE RACING', category: 'Mini Games', engine: 'action', isHot: true, accentColor: '#D97706', sortOrder: 38, subtitle: 'TURF · 14×' },
  { id: 'ultra-diamonds-pro', gameId: 'diamonds_pro', title: 'Diamond Mines', provider: 'VAULT PRO', category: 'Hot', engine: 'grid', isHot: true, accentColor: '#3B82F6', sortOrder: 39, subtitle: '5×5 · 240×' },
  { id: 'ultra-crazy-wheel', gameId: 'crazy_wheel', title: 'Mega Wheel', provider: 'GAME SHOW', category: 'Hot', engine: 'wheel', isHot: true, accentColor: '#EAB308', sortOrder: 40, subtitle: 'SHOW · 50×' },

  // Remaining 11 Video Slots
  { id: 'ultra-sugar-rush-vip', gameId: 'sugar_rush_vip', title: 'Sugar Blitz', provider: 'VIP SLOTS', category: 'Slot', engine: 'slot', isHot: true, accentColor: '#EC4899', sortOrder: 41, subtitle: 'CASCADE · 400×' },
  { id: 'ultra-sweet-bonanza-x', gameId: 'sweet_bonanza_x', title: 'Berry Bonanza', provider: 'VIP SLOTS', category: 'Slot', engine: 'slot', isHot: true, accentColor: '#F43F5E', sortOrder: 42, subtitle: 'TUMBLE · 500×' },
  { id: 'ultra-big-bass-king', gameId: 'big_bass_king', title: 'Golden Angler', provider: 'FISHING', category: 'Fishing', engine: 'slot', isHot: true, accentColor: '#0EA5E9', sortOrder: 43, subtitle: 'REEL · 350×' },
  { id: 'ultra-wolf-gold-pro', gameId: 'wolf_gold_pro', title: 'Midnight Wolf', provider: 'VIP SLOTS', category: 'Slot', engine: 'slot', isHot: false, accentColor: '#6366F1', sortOrder: 44, subtitle: 'JACKPOT · 300×' },
  { id: 'ultra-book-of-pharaoh', gameId: 'book_of_pharaoh', title: 'Book of Pharaoh', provider: 'VIP SLOTS', category: 'Slot', engine: 'slot', isHot: false, accentColor: '#D97706', sortOrder: 45, subtitle: 'TOMB · 500×' },
  { id: 'ultra-aztec-sun', gameId: 'aztec_sun', title: 'Aztec Empire', provider: 'VIP SLOTS', category: 'Slot', engine: 'slot', isHot: false, accentColor: '#CA8A04', sortOrder: 46, subtitle: 'HOLD · 250×' },
  { id: 'ultra-dragon-pearl', gameId: 'dragon_pearl', title: 'Jade Dragon', provider: 'ROYAL SLOTS', category: 'Slot', engine: 'slot', isHot: true, accentColor: '#10B981', sortOrder: 47, subtitle: 'PEARL · 400×' },
  { id: 'ultra-starlight-crown', gameId: 'starlight_crown', title: 'Starlight Crown', provider: 'ROYAL SLOTS', category: 'Slot', engine: 'slot', isHot: false, accentColor: '#A855F7', sortOrder: 48, subtitle: 'GEMS · 500×' },
  { id: 'ultra-wild-west-bounty', gameId: 'wild_west_bounty', title: 'Outlaw Gold', provider: 'VIP SLOTS', category: 'Slot', engine: 'slot', isHot: false, accentColor: '#B45309', sortOrder: 49, subtitle: 'DUEL · 450×' },
  { id: 'ultra-buffalo-stampede', gameId: 'buffalo_stampede', title: 'Canyon Buffalo', provider: 'VIP SLOTS', category: 'Slot', engine: 'slot', isHot: false, accentColor: '#EA580C', sortOrder: 50, subtitle: 'PLAINS · 300×' },
  { id: 'ultra-mega-joker-vip', gameId: 'mega_joker_vip', title: 'Classic 777 VIP', provider: 'VEGAS CLUB', category: 'Slot', engine: 'slot', isHot: true, accentColor: '#DC2626', sortOrder: 51, subtitle: '777 · 200×' },

  // Remaining 7 Crash Games
  { id: 'ultra-spaceman-nova', gameId: 'spaceman_nova', title: 'Cosmonaut X', provider: 'TURBO CRASH', category: 'Hot', engine: 'crash', isHot: true, accentColor: '#38BDF8', sortOrder: 52, subtitle: 'ORBIT · 1000×' },
  { id: 'ultra-cricket-x', gameId: 'cricket_x', title: 'Sixer Crash', provider: 'CRICKET LIVE', category: 'Hot', engine: 'crash', isHot: true, accentColor: '#22C55E', sortOrder: 53, subtitle: 'CRASH · 500×' },
  { id: 'ultra-balloon-blitz', gameId: 'balloon_blitz', title: 'Hot Air Blitz', provider: 'TURBO CRASH', category: 'Mini Games', engine: 'crash', isHot: false, accentColor: '#F59E0B', sortOrder: 54, subtitle: 'CLIMB · 500×' },
  { id: 'ultra-speed-racer-x', gameId: 'speed_racer_x', title: 'Nitro Drift X', provider: 'TURBO CRASH', category: 'Mini Games', engine: 'crash', isHot: true, accentColor: '#EF4444', sortOrder: 55, subtitle: 'TURBO · 500×' },
  { id: 'ultra-helicopter-vip', gameId: 'helicopter_vip', title: 'Chopper Escape', provider: 'TURBO CRASH', category: 'Mini Games', engine: 'crash', isHot: false, accentColor: '#14B8A6', sortOrder: 56, subtitle: 'SKY · 500×' },
  { id: 'ultra-stock-pulse', gameId: 'stock_pulse', title: 'Crypto Pulse', provider: 'LIVE MARKET', category: 'Mini Games', engine: 'crash', isHot: true, accentColor: '#10B981', sortOrder: 57, subtitle: 'BULL · 1000×' },
  { id: 'ultra-meteor-drop', gameId: 'meteor_drop', title: 'Comet Surge', provider: 'TURBO CRASH', category: 'Mini Games', engine: 'crash', isHot: false, accentColor: '#8B5CF6', sortOrder: 58, subtitle: 'COMET · 500×' },

  // Remaining 7 Interactive Grid & Risk Games
  { id: 'ultra-squid-glass', gameId: 'squid_glass', title: 'Glass Bridge', provider: 'ARENA PRO', category: 'Hot', engine: 'grid', isHot: true, accentColor: '#EC4899', sortOrder: 59, subtitle: '10 STEPS · 90×' },
  { id: 'ultra-jungle-temple', gameId: 'jungle_temple', title: 'Temple Steps', provider: 'ARENA PRO', category: 'Mini Games', engine: 'grid', isHot: false, accentColor: '#D97706', sortOrder: 60, subtitle: 'CLIMB · 120×' },
  { id: 'ultra-gold-digger', gameId: 'gold_digger', title: 'Gold Rush Dig', provider: 'VAULT PRO', category: 'Mini Games', engine: 'grid', isHot: false, accentColor: '#EAB308', sortOrder: 61, subtitle: 'SHAFT · 180×' },
  { id: 'ultra-pirate-treasure', gameId: 'pirate_treasure', title: 'Pirate Chest', provider: 'VAULT PRO', category: 'Mini Games', engine: 'grid', isHot: false, accentColor: '#B45309', sortOrder: 62, subtitle: 'MAP · 200×' },
  { id: 'ultra-laser-heist', gameId: 'laser_heist', title: 'Laser Vault', provider: 'VAULT PRO', category: 'Mini Games', engine: 'grid', isHot: false, accentColor: '#EF4444', sortOrder: 63, subtitle: 'STEALTH · 150×' },
  { id: 'ultra-rooftop-run', gameId: 'rooftop_run', title: 'Sky Jump', provider: 'ARENA PRO', category: 'Mini Games', engine: 'grid', isHot: false, accentColor: '#0EA5E9', sortOrder: 64, subtitle: 'ROOF · 120×' },
  { id: 'ultra-bomb-defuse', gameId: 'bomb_defuse', title: 'Wire Cut Pro', provider: 'VAULT PRO', category: 'Mini Games', engine: 'grid', isHot: true, accentColor: '#F97316', sortOrder: 65, subtitle: 'DEFUSE · 160×' },

  // 8 Luxury Card Tables
  { id: 'ultra-teen-patti-royal', gameId: 'teen_patti_royal', title: 'Teen Patti VIP', provider: 'LIVE TABLE', category: 'Cards', engine: 'table', isHot: true, accentColor: '#DC2626', sortOrder: 66, subtitle: '3 CARD · 40×' },
  { id: 'ultra-texas-holdem-duel', gameId: 'texas_holdem_duel', title: "Hold'em Duel", provider: 'LIVE TABLE', category: 'Cards', engine: 'table', isHot: true, accentColor: '#10B981', sortOrder: 67, subtitle: 'POKER · 20×' },
  { id: 'ultra-caribbean-stud', gameId: 'caribbean_stud', title: 'Caribbean Stud', provider: 'LIVE TABLE', category: 'Cards', engine: 'table', isHot: false, accentColor: '#0284C7', sortOrder: 68, subtitle: '5 CARD · 100×' },
  { id: 'ultra-three-card-brag', gameId: 'three_card_brag', title: 'Three Card Pro', provider: 'LIVE TABLE', category: 'Cards', engine: 'table', isHot: false, accentColor: '#D97706', sortOrder: 69, subtitle: 'ANTE · 40×' },
  { id: 'ultra-casino-war', gameId: 'casino_war', title: 'Casino War', provider: 'LIVE TABLE', category: 'Cards', engine: 'table', isHot: false, accentColor: '#E5092F', sortOrder: 70, subtitle: 'WAR · 10×' },
  { id: 'ultra-pontoon-21', gameId: 'pontoon_21', title: 'Pontoon 21', provider: 'LIVE TABLE', category: 'Cards', engine: 'table', isHot: false, accentColor: '#059669', sortOrder: 71, subtitle: 'ROYAL · 2.5×' },
  { id: 'ultra-fan-tan-live', gameId: 'fan_tan_live', title: 'Fan Tan Gold', provider: 'ASIAN TABLE', category: 'Cards', engine: 'table', isHot: false, accentColor: '#CA8A04', sortOrder: 72, subtitle: 'BEADS · 3.8×' },
  { id: 'ultra-poker-hi-lo-pro', gameId: 'poker_hi_lo_pro', title: 'Card Streak', provider: 'LIVE TABLE', category: 'Cards', engine: 'table', isHot: false, accentColor: '#6366F1', sortOrder: 73, subtitle: 'HI-LO · 25×' },

  // Remaining 6 Wheels & Dice Games
  { id: 'ultra-lightning-dice', gameId: 'lightning_dice', title: 'Lightning Dice', provider: 'GAME SHOW', category: 'Hot', engine: 'wheel', isHot: true, accentColor: '#FACC15', sortOrder: 74, subtitle: '3 DICE · 150×' },
  { id: 'ultra-craps-express', gameId: 'craps_express', title: 'Street Craps', provider: 'LIVE TABLE', category: 'Mini Games', engine: 'wheel', isHot: false, accentColor: '#10B981', sortOrder: 75, subtitle: 'PASS · 12×' },
  { id: 'ultra-chuck-a-luck', gameId: 'chuck_a_luck', title: 'Golden Cage', provider: 'ASIAN TABLE', category: 'Mini Games', engine: 'wheel', isHot: false, accentColor: '#F59E0B', sortOrder: 76, subtitle: 'TRIPLE · 18×' },
  { id: 'ultra-money-drop-wheel', gameId: 'money_drop_wheel', title: 'Bonus Spin', provider: 'GAME SHOW', category: 'Mini Games', engine: 'wheel', isHot: true, accentColor: '#EF4444', sortOrder: 77, subtitle: 'DUAL · 80×' },
  { id: 'ultra-monopoly-roll', gameId: 'monopoly_roll', title: 'City Board', provider: 'GAME SHOW', category: 'Mini Games', engine: 'wheel', isHot: true, accentColor: '#0EA5E9', sortOrder: 78, subtitle: 'ROLL · 45×' },
  { id: 'ultra-lucky-spin-pro', gameId: 'lucky_spin_pro', title: 'Crown Roulette', provider: 'LIVE TABLE', category: 'Mini Games', engine: 'wheel', isHot: false, accentColor: '#DC2626', sortOrder: 79, subtitle: '37 · 35×' },

  // Remaining 5 Sports & Arcade Action Games
  { id: 'ultra-penalty-duel', gameId: 'penalty_duel', title: 'World Penalty', provider: 'SPORTS LIVE', category: 'Hot', engine: 'action', isHot: true, accentColor: '#16A34A', sortOrder: 80, subtitle: 'SHOOT · 30×' },
  { id: 'ultra-plinko-x1000', gameId: 'plinko_x1000', title: 'Plinko Gold', provider: 'ARENA PRO', category: 'Hot', engine: 'action', isHot: true, accentColor: '#F5B942', sortOrder: 81, subtitle: 'DROP · 1000×' },
  { id: 'ultra-free-kick-pro', gameId: 'free_kick_pro', title: 'Free Kick VIP', provider: 'SPORTS LIVE', category: 'Mini Games', engine: 'action', isHot: false, accentColor: '#22C55E', sortOrder: 82, subtitle: 'CURL · 16×' },
  { id: 'ultra-boxing-ko', gameId: 'boxing_ko', title: 'KO Punch', provider: 'SPORTS LIVE', category: 'Mini Games', engine: 'action', isHot: true, accentColor: '#DC2626', sortOrder: 83, subtitle: 'RING · 18×' },
  { id: 'ultra-greyhound-sprint', gameId: 'greyhound_sprint', title: 'Night Sprint', provider: 'LIVE RACING', category: 'Mini Games', engine: 'action', isHot: false, accentColor: '#3B82F6', sortOrder: 84, subtitle: 'RACE · 12×' },
];

export const ULTRA_GAME_IDS: UltraGameId[] = ULTRA_LOBBY_GAMES.map((g) => g.gameId);
export const ULTRA_BUILTIN_IDS = new Set(ULTRA_LOBBY_GAMES.map((g) => g.id));
export const ULTRA_GAME_META_MAP: Record<UltraGameId, UltraLobbyDef> = ULTRA_LOBBY_GAMES.reduce(
  (acc, g) => ({ ...acc, [g.gameId]: g }),
  {} as Record<UltraGameId, UltraLobbyDef>
);

export function createDefaultUltraControls(): Record<UltraGameId, UltraControlConfig> {
  return ULTRA_LOBBY_GAMES.reduce((acc, g) => {
    const baseWin =
      g.engine === 'crash' ? 56 :
      g.engine === 'grid' ? 62 :
      g.engine === 'table' ? 47 :
      g.engine === 'wheel' ? 46 :
      g.engine === 'action' ? 50 :
      43;
    const baseMax =
      g.engine === 'crash' ? 1000 :
      g.engine === 'slot' ? 500 :
      g.engine === 'grid' ? 240 :
      g.engine === 'table' ? 100 :
      g.gameId === 'plinko_x1000' ? 1000 :
      g.engine === 'wheel' ? 150 :
      50;
    acc[g.gameId] = {
      enabled: true,
      minBet: 20,
      maxBet: 50000,
      winChancePercent: baseWin,
      maxMultiplier: baseMax,
      forceNextOutcome: 'auto',
    };
    return acc;
  }, {} as Record<UltraGameId, UltraControlConfig>);
}

export function createDefaultUltraStats(): Record<UltraGameId, UltraStats> {
  return ULTRA_GAME_IDS.reduce((acc, id) => {
    acc[id] = { rounds: 0, totalBets: 0, totalPayouts: 0 };
    return acc;
  }, {} as Record<UltraGameId, UltraStats>);
}

interface AuthedUser {
  id: string;
  name: string;
  balance: number;
  role: 'user' | 'admin';
  banned?: boolean;
}

interface AuthedReq extends Request {
  currentUser?: AuthedUser;
}

interface UltraRoutesDeps {
  getControls: () => Record<UltraGameId, UltraControlConfig>;
  getStats: () => Record<UltraGameId, UltraStats>;
  getHistory: (gameId: UltraGameId) => UltraHistoryEntry[];
  pushHistory: (entry: UltraHistoryEntry) => void;
  save: () => void;
  sendBalance: (userId: string) => void;
  logSecurity: (event: string, detail: string, actor: string, ip: string) => void;
  getClientIp: (req: Request) => string;
  requireAuth: (req: Request, res: Response, next: NextFunction) => void;
  requireAdmin: (req: Request, res: Response, next: NextFunction) => void;
  syncLobbyEnabled: (gameId: UltraGameId, enabled: boolean) => void;
}

interface ActiveCrashSession {
  token: string;
  userId: string;
  gameId: UltraGameId;
  bet: number;
  bustMultiplier: number;
  startedAt: number;
  cashedOut: boolean;
}

interface ActiveGridSession {
  token: string;
  userId: string;
  gameId: UltraGameId;
  bet: number;
  trapsCount: number;
  totalTiles: number;
  revealed: number[];
  traps: number[];
  multiplier: number;
  active: boolean;
  forcedOutcome: UltraForcedOutcome;
  maxMultiplier: number;
  winChancePercent: number;
}

const r2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;
const clamp = (n: number, min: number, max: number): number => Math.max(min, Math.min(max, n));
const randInt = (max: number): number => crypto.randomInt(0, Math.max(1, max));
const randFloat = (): number => crypto.randomBytes(4).readUInt32BE(0) / 0x100000000;

interface Card {
  rank: number;
  label: string;
  suit: 'S' | 'H' | 'D' | 'C';
  color: 'red' | 'black';
}

const SUITS: Array<'S' | 'H' | 'D' | 'C'> = ['S', 'H', 'D', 'C'];
const RANK_LABELS: Record<number, string> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

function makeShuffledDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank += 1) {
      deck.push({
        rank,
        label: RANK_LABELS[rank],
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

function consumeOutcome(ctrl: UltraControlConfig): { force: UltraForcedOutcome; shouldWin: boolean; bigWin: boolean } {
  const force = ctrl.forceNextOutcome;
  if (force !== 'auto') {
    ctrl.forceNextOutcome = 'auto';
  }
  if (force === 'loss') return { force, shouldWin: false, bigWin: false };
  if (force === 'big_win') return { force, shouldWin: true, bigWin: true };
  if (force === 'win') return { force, shouldWin: true, bigWin: false };
  const roll = randFloat() * 100;
  const shouldWin = roll < clamp(ctrl.winChancePercent, 0, 100);
  const bigWin = shouldWin && randFloat() < 0.14;
  return { force: 'auto', shouldWin, bigWin };
}

function computeGridMult(safeSteps: number, totalTiles: number, trapsCount: number, maxMult: number): number {
  if (safeSteps <= 0) return 1;
  let prob = 1;
  for (let i = 0; i < safeSteps; i += 1) {
    const remaining = totalTiles - i;
    const safeRemaining = remaining - trapsCount;
    if (safeRemaining <= 0) return maxMult;
    prob *= safeRemaining / remaining;
  }
  return clamp(r2(0.96 / prob), 1.05, maxMult);
}

function handRank3(cards: Card[]): { score: number; name: string } {
  const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
  const flush = cards[0].suit === cards[1].suit && cards[1].suit === cards[2].suit;
  const isSeq =
    (ranks[0] - ranks[1] === 1 && ranks[1] - ranks[2] === 1) ||
    (ranks[0] === 14 && ranks[1] === 3 && ranks[2] === 2);
  if (ranks[0] === ranks[1] && ranks[1] === ranks[2]) return { score: 600 + ranks[0], name: 'Trail (Three of a Kind)' };
  if (flush && isSeq) return { score: 500 + ranks[0], name: 'Pure Sequence' };
  if (isSeq) return { score: 400 + ranks[0], name: 'Sequence' };
  if (flush) return { score: 300 + ranks[0], name: 'Flush' };
  if (ranks[0] === ranks[1] || ranks[1] === ranks[2]) {
    const pair = ranks[0] === ranks[1] ? ranks[0] : ranks[1];
    return { score: 200 + pair, name: 'Pair' };
  }
  return { score: 100 + ranks[0], name: `High Card ${RANK_LABELS[ranks[0]]}` };
}

function recordRound(
  deps: UltraRoutesDeps,
  gameId: UltraGameId,
  user: AuthedUser,
  bet: number,
  winAmount: number,
  multiplier: number,
  summary: string
): UltraHistoryEntry {
  const statsMap = deps.getStats();
  if (!statsMap[gameId]) statsMap[gameId] = { rounds: 0, totalBets: 0, totalPayouts: 0 };
  statsMap[gameId].rounds += 1;
  statsMap[gameId].totalBets = r2(statsMap[gameId].totalBets + bet);
  statsMap[gameId].totalPayouts = r2(statsMap[gameId].totalPayouts + winAmount);

  const entry: UltraHistoryEntry = {
    id: `ult-${crypto.randomBytes(5).toString('hex')}`,
    gameId,
    userName: user.name,
    bet: r2(bet),
    multiplier: r2(multiplier),
    winAmount: r2(winAmount),
    won: winAmount > 0,
    summary,
    createdAt: new Date().toISOString(),
  };
  deps.pushHistory(entry);
  deps.save();
  deps.sendBalance(user.id);
  return entry;
}

export function registerUltraRoutes(app: Express, deps: UltraRoutesDeps): void {
  const activeCrash = new Map<string, ActiveCrashSession>();
  const activeGrid = new Map<string, ActiveGridSession>();

  const validateGame = (rawId: string): UltraGameId | null => {
    if ((ULTRA_GAME_IDS as string[]).includes(rawId)) return rawId as UltraGameId;
    return null;
  };

  // Player state endpoint
  app.get('/api/ultra/:gameId/state', deps.requireAuth, (req: Request, res: Response) => {
    const gameId = validateGame(String(req.params.gameId));
    if (!gameId) {
      res.status(404).json({ error: 'Unknown game.' });
      return;
    }
    const user = (req as AuthedReq).currentUser!;
    const controls = deps.getControls();
    const ctrl = controls[gameId] || createDefaultUltraControls()[gameId];
    res.json({
      game: ULTRA_GAME_META_MAP[gameId],
      config: {
        enabled: ctrl.enabled,
        minBet: ctrl.minBet,
        maxBet: ctrl.maxBet,
        maxMultiplier: ctrl.maxMultiplier,
      },
      balance: r2(user.balance),
      history: deps.getHistory(gameId),
    });
  });

  // =============================
  // LIVE CRASH: START & CASHOUT
  // =============================
  app.post('/api/ultra/:gameId/crash-start', deps.requireAuth, (req: Request, res: Response) => {
    const gameId = validateGame(String(req.params.gameId));
    if (!gameId || ULTRA_GAME_META_MAP[gameId].engine !== 'crash') {
      res.status(404).json({ error: 'Invalid crash game.' });
      return;
    }
    const user = (req as AuthedReq).currentUser!;
    const ctrl = deps.getControls()[gameId];
    if (!ctrl?.enabled) {
      res.status(403).json({ error: 'This game is paused by Admin.' });
      return;
    }
    const bet = r2(Number(req.body?.bet));
    if (!Number.isFinite(bet) || bet < ctrl.minBet || bet > ctrl.maxBet) {
      res.status(400).json({ error: `Bet must be between Rs ${ctrl.minBet} and Rs ${ctrl.maxBet}.` });
      return;
    }
    if (user.balance < bet) {
      res.status(400).json({ error: 'Insufficient PKR balance.' });
      return;
    }

    user.balance = r2(user.balance - bet);
    const { shouldWin, bigWin } = consumeOutcome(ctrl);
    let bustMultiplier: number;
    if (!shouldWin) {
      bustMultiplier = r2(1.01 + randFloat() * 0.44);
    } else if (bigWin) {
      bustMultiplier = r2(Math.min(ctrl.maxMultiplier, 5.5 + randFloat() * 22));
    } else {
      bustMultiplier = r2(Math.min(ctrl.maxMultiplier, 1.55 + Math.pow(randFloat(), 1.65) * 9.5));
    }
    bustMultiplier = clamp(bustMultiplier, 1.01, ctrl.maxMultiplier);

    const token = crypto.randomBytes(12).toString('hex');
    activeCrash.set(token, {
      token,
      userId: user.id,
      gameId,
      bet,
      bustMultiplier,
      startedAt: Date.now(),
      cashedOut: false,
    });
    deps.sendBalance(user.id);
    deps.save();

    res.json({
      token,
      bet,
      bustMultiplier,
      balance: r2(user.balance),
      startedAt: Date.now(),
    });
  });

  app.post('/api/ultra/:gameId/crash-cashout', deps.requireAuth, (req: Request, res: Response) => {
    const gameId = validateGame(String(req.params.gameId));
    const user = (req as AuthedReq).currentUser!;
    const token = String(req.body?.token || '');
    const session = activeCrash.get(token);
    if (!session || session.userId !== user.id || session.gameId !== gameId || session.cashedOut) {
      res.status(400).json({ error: 'Round already ended.' });
      return;
    }
    const requested = r2(Number(req.body?.multiplier || 0));
    session.cashedOut = true;
    activeCrash.delete(token);

    if (!Number.isFinite(requested) || requested < 1.01 || requested > session.bustMultiplier) {
      const entry = recordRound(
        deps,
        gameId,
        user,
        session.bet,
        0,
        0,
        `Crashed @ ${session.bustMultiplier.toFixed(2)}×`
      );
      res.json({
        won: false,
        multiplier: 0,
        bustMultiplier: session.bustMultiplier,
        winAmount: 0,
        balance: r2(user.balance),
        entry,
      });
      return;
    }

    const mult = r2(Math.min(requested, session.bustMultiplier));
    const winAmount = r2(session.bet * mult);
    user.balance = r2(user.balance + winAmount);
    const entry = recordRound(
      deps,
      gameId,
      user,
      session.bet,
      winAmount,
      mult,
      `Cashed out @ ${mult.toFixed(2)}× (bust ${session.bustMultiplier.toFixed(2)}×)`
    );
    res.json({
      won: true,
      multiplier: mult,
      bustMultiplier: session.bustMultiplier,
      winAmount,
      balance: r2(user.balance),
      entry,
    });
  });

  app.post('/api/ultra/:gameId/crash-finish', deps.requireAuth, (req: Request, res: Response) => {
    const gameId = validateGame(String(req.params.gameId));
    const user = (req as AuthedReq).currentUser!;
    const token = String(req.body?.token || '');
    const session = activeCrash.get(token);
    if (!session || session.userId !== user.id || session.gameId !== gameId || session.cashedOut) {
      res.json({ ok: true });
      return;
    }
    session.cashedOut = true;
    activeCrash.delete(token);
    const entry = recordRound(
      deps,
      gameId,
      user,
      session.bet,
      0,
      0,
      `Crashed @ ${session.bustMultiplier.toFixed(2)}×`
    );
    res.json({
      won: false,
      bustMultiplier: session.bustMultiplier,
      balance: r2(user.balance),
      entry,
    });
  });

  // =====================================
  // INTERACTIVE GRID: START / STEP / CASH
  // =====================================
  app.post('/api/ultra/:gameId/grid-start', deps.requireAuth, (req: Request, res: Response) => {
    const gameId = validateGame(String(req.params.gameId));
    if (!gameId || ULTRA_GAME_META_MAP[gameId].engine !== 'grid') {
      res.status(404).json({ error: 'Invalid grid game.' });
      return;
    }
    const user = (req as AuthedReq).currentUser!;
    const ctrl = deps.getControls()[gameId];
    if (!ctrl?.enabled) {
      res.status(403).json({ error: 'This game is paused by Admin.' });
      return;
    }
    const bet = r2(Number(req.body?.bet));
    if (!Number.isFinite(bet) || bet < ctrl.minBet || bet > ctrl.maxBet) {
      res.status(400).json({ error: `Bet must be between Rs ${ctrl.minBet} and Rs ${ctrl.maxBet}.` });
      return;
    }
    if (user.balance < bet) {
      res.status(400).json({ error: 'Insufficient PKR balance.' });
      return;
    }

    const isLadder = gameId === 'squid_glass' || gameId === 'jungle_temple' || gameId === 'rooftop_run' || gameId === 'bomb_defuse';
    const totalTiles = isLadder ? 16 : 25;
    const riskLevel = String(req.body?.risk || 'medium');
    const trapsCount = isLadder
      ? 8
      : clamp(Number(req.body?.mines) || (riskLevel === 'high' ? 8 : riskLevel === 'low' ? 3 : 5), 2, 18);

    const traps = new Set<number>();
    while (traps.size < trapsCount) {
      traps.add(randInt(totalTiles));
    }

    const force = ctrl.forceNextOutcome;
    if (force !== 'auto') ctrl.forceNextOutcome = 'auto';

    user.balance = r2(user.balance - bet);
    const token = crypto.randomBytes(12).toString('hex');
    activeGrid.set(token, {
      token,
      userId: user.id,
      gameId,
      bet,
      trapsCount,
      totalTiles,
      revealed: [],
      traps: Array.from(traps),
      multiplier: 1,
      active: true,
      forcedOutcome: force,
      maxMultiplier: ctrl.maxMultiplier,
      winChancePercent: ctrl.winChancePercent,
    });
    deps.sendBalance(user.id);
    deps.save();

    res.json({
      token,
      totalTiles,
      trapsCount,
      bet,
      balance: r2(user.balance),
      multiplier: 1,
    });
  });

  app.post('/api/ultra/:gameId/grid-step', deps.requireAuth, (req: Request, res: Response) => {
    const gameId = validateGame(String(req.params.gameId));
    const user = (req as AuthedReq).currentUser!;
    const token = String(req.body?.token || '');
    const tileIndex = Math.floor(Number(req.body?.tileIndex));
    const session = activeGrid.get(token);

    if (!session || session.userId !== user.id || session.gameId !== gameId || !session.active) {
      res.status(400).json({ error: 'Start a new round first.' });
      return;
    }
    if (tileIndex < 0 || tileIndex >= session.totalTiles || session.revealed.includes(tileIndex)) {
      res.status(400).json({ error: 'Invalid tile selection.' });
      return;
    }

    let hitTrap = session.traps.includes(tileIndex);
    // Honor admin forced outcome or winChance shaping on first/early click
    if (session.forcedOutcome === 'loss' && session.revealed.length === 0) {
      hitTrap = true;
      if (!session.traps.includes(tileIndex)) session.traps[0] = tileIndex;
    } else if ((session.forcedOutcome === 'win' || session.forcedOutcome === 'big_win') && session.revealed.length < (session.forcedOutcome === 'big_win' ? 4 : 2)) {
      hitTrap = false;
      session.traps = session.traps.filter((t) => t !== tileIndex);
    } else if (session.forcedOutcome === 'auto' && session.revealed.length === 0 && randFloat() * 100 > session.winChancePercent + 15) {
      hitTrap = true;
      if (!session.traps.includes(tileIndex)) session.traps[0] = tileIndex;
    }

    if (hitTrap) {
      session.active = false;
      activeGrid.delete(token);
      const entry = recordRound(
        deps,
        gameId,
        user,
        session.bet,
        0,
        0,
        `Hit trap after ${session.revealed.length} safe`
      );
      res.json({
        hitTrap: true,
        tileIndex,
        traps: session.traps,
        multiplier: 0,
        winAmount: 0,
        balance: r2(user.balance),
        entry,
      });
      return;
    }

    session.revealed.push(tileIndex);
    session.multiplier = computeGridMult(
      session.revealed.length,
      session.totalTiles,
      session.trapsCount,
      session.maxMultiplier
    );
    const nextMult = computeGridMult(
      session.revealed.length + 1,
      session.totalTiles,
      session.trapsCount,
      session.maxMultiplier
    );

    const isAutoComplete = session.revealed.length >= session.totalTiles - session.trapsCount;
    if (isAutoComplete) {
      session.active = false;
      activeGrid.delete(token);
      const winAmount = r2(session.bet * session.multiplier);
      user.balance = r2(user.balance + winAmount);
      const entry = recordRound(
        deps,
        gameId,
        user,
        session.bet,
        winAmount,
        session.multiplier,
        `Cleared all ${session.revealed.length} tiles!`
      );
      res.json({
        hitTrap: false,
        cleared: true,
        tileIndex,
        revealed: session.revealed,
        traps: session.traps,
        multiplier: session.multiplier,
        winAmount,
        balance: r2(user.balance),
        entry,
      });
      return;
    }

    res.json({
      hitTrap: false,
      cleared: false,
      tileIndex,
      revealed: session.revealed,
      multiplier: session.multiplier,
      nextMultiplier: nextMult,
      potentialWin: r2(session.bet * session.multiplier),
      balance: r2(user.balance),
    });
  });

  app.post('/api/ultra/:gameId/grid-cashout', deps.requireAuth, (req: Request, res: Response) => {
    const gameId = validateGame(String(req.params.gameId));
    const user = (req as AuthedReq).currentUser!;
    const token = String(req.body?.token || '');
    const session = activeGrid.get(token);

    if (!session || session.userId !== user.id || session.gameId !== gameId || !session.active || session.revealed.length === 0) {
      res.status(400).json({ error: 'Reveal at least 1 safe tile first.' });
      return;
    }
    session.active = false;
    activeGrid.delete(token);
    const winAmount = r2(session.bet * session.multiplier);
    user.balance = r2(user.balance + winAmount);
    const entry = recordRound(
      deps,
      gameId,
      user,
      session.bet,
      winAmount,
      session.multiplier,
      `Cashed out ${session.revealed.length} safe @ ${session.multiplier.toFixed(2)}×`
    );
    res.json({
      won: true,
      multiplier: session.multiplier,
      winAmount,
      traps: session.traps,
      balance: r2(user.balance),
      entry,
    });
  });

  // =====================================
  // UNIFIED PLAY ENDPOINT (SLOTS, TABLES, WHEELS, DICE, SPORTS & ACTION)
  // =====================================
  app.post('/api/ultra/:gameId/play', deps.requireAuth, (req: Request, res: Response) => {
    const gameId = validateGame(String(req.params.gameId));
    if (!gameId) {
      res.status(404).json({ error: 'Unknown game.' });
      return;
    }
    const meta = ULTRA_GAME_META_MAP[gameId];
    const user = (req as AuthedReq).currentUser!;
    const ctrl = deps.getControls()[gameId];
    if (!ctrl?.enabled) {
      res.status(403).json({ error: 'This game is currently paused by Admin.' });
      return;
    }
    const bet = r2(Number(req.body?.bet));
    if (!Number.isFinite(bet) || bet < ctrl.minBet || bet > ctrl.maxBet) {
      res.status(400).json({ error: `Bet must be between Rs ${ctrl.minBet} and Rs ${ctrl.maxBet}.` });
      return;
    }
    if (user.balance < bet) {
      res.status(400).json({ error: 'Insufficient PKR balance.' });
      return;
    }

    user.balance = r2(user.balance - bet);
    const { shouldWin, bigWin } = consumeOutcome(ctrl);
    const choice = String(req.body?.choice || '');

    let multiplier = 0;
    let summary = 'No win';
    let payload: Record<string, unknown> = {};

    if (meta.engine === 'slot') {
      // 5 reels x 3 rows grid (indices 0..6 regular symbols, 7 wild, 8 scatter)
      const cols = 5;
      const rows = 3;
      const grid: number[][] = Array.from({ length: cols }, () =>
        Array.from({ length: rows }, () => randInt(7))
      );
      const winningLines: Array<{ row: number; symbol: number; count: number; payout: number }> = [];
      let freeSpinsAwarded = 0;

      if (shouldWin) {
        const winRow = randInt(rows);
        const sym = bigWin ? 0 : 1 + randInt(5);
        const count = bigWin ? 4 + randInt(2) : 3 + (randFloat() < 0.3 ? 1 : 0);
        for (let c = 0; c < count; c += 1) {
          grid[c][winRow] = c === 2 && randFloat() < 0.4 ? 7 : sym;
        }
        const lineMults = [2.8, 1.8, 1.5, 2.2, 3.2, 1.4, 1.2];
        const base = lineMults[sym] || 1.5;
        multiplier = r2(
          clamp(
            bigWin
              ? base * count * (2.2 + randFloat() * 4.5)
              : base * (count === 5 ? 3.4 : count === 4 ? 1.8 : 0.9 + randFloat() * 1.1),
            0.8,
            ctrl.maxMultiplier
          )
        );
        if (bigWin && randFloat() < 0.5) {
          // Stamp 3 scatters visually
          grid[0][0] = 8;
          grid[2][1] = 8;
          grid[4][2] = 8;
          freeSpinsAwarded = 8;
        }
        winningLines.push({ row: winRow, symbol: sym, count, payout: r2(bet * multiplier) });
        summary = bigWin
          ? `MEGA WIN ${count}× symbol (${multiplier.toFixed(2)}×)`
          : `${count}× match (${multiplier.toFixed(2)}×)`;
      } else {
        // Ensure middle row doesn't accidentally form 3-in-a-row matching symbols
        for (let r = 0; r < rows; r += 1) {
          if (grid[0][r] === grid[1][r] && grid[1][r] === grid[2][r]) {
            grid[2][r] = (grid[2][r] + 1) % 7;
          }
        }
        summary = 'No matching payline';
      }

      payload = { grid, winningLines, freeSpinsAwarded, tier: multiplier >= 12 ? 'MEGA' : multiplier >= 5 ? 'BIG' : multiplier > 0 ? 'WIN' : 'LOSS' };
    } else if (meta.engine === 'table') {
      const deck = makeShuffledDeck();
      if (gameId === 'fan_tan_live') {
        const picked = clamp(Math.floor(Number(choice) || 1), 1, 4);
        const totalBeads = 28 + randInt(25);
        let mod = ((totalBeads - 1) % 4) + 1;
        if (shouldWin) mod = picked;
        else if (mod === picked) mod = (mod % 4) + 1;
        multiplier = mod === picked ? r2(Math.min(ctrl.maxMultiplier, 3.85)) : 0;
        summary = mod === picked ? `Beads mod = ${mod} · Hit!` : `Beads mod = ${mod} (picked ${picked})`;
        payload = { picked, resultNumber: mod, totalBeads };
      } else if (gameId === 'casino_war') {
        let pCard = deck[0];
        let dCard = deck[1];
        if (shouldWin && pCard.rank <= dCard.rank) {
          if (pCard.rank < dCard.rank) { const t = pCard; pCard = dCard; dCard = t; }
          else pCard = { ...pCard, rank: Math.min(14, dCard.rank + 1), label: RANK_LABELS[Math.min(14, dCard.rank + 1)] };
        } else if (!shouldWin && pCard.rank >= dCard.rank) {
          if (pCard.rank > dCard.rank) { const t = pCard; pCard = dCard; dCard = t; }
          else dCard = { ...dCard, rank: Math.min(14, pCard.rank + 1), label: RANK_LABELS[Math.min(14, pCard.rank + 1)] };
        }
        const wantTie = choice === 'tie';
        const isTie = pCard.rank === dCard.rank;
        if (wantTie && shouldWin) {
          dCard = { ...pCard, suit: pCard.suit === 'S' ? 'H' : 'S', color: pCard.suit === 'S' ? 'red' : 'black' };
          multiplier = r2(Math.min(ctrl.maxMultiplier, 10));
          summary = `Tie ${pCard.label}! 10×`;
        } else if (!wantTie && pCard.rank > dCard.rank) {
          multiplier = bigWin ? 4 : 2;
          summary = `Player ${pCard.label} beats Dealer ${dCard.label}`;
        } else {
          multiplier = 0;
          summary = isTie ? `War Tie ${pCard.label}` : `Dealer ${dCard.label} beats ${pCard.label}`;
        }
        payload = { playerCards: [pCard], dealerCards: [dCard], playerLabel: pCard.label, dealerLabel: dCard.label };
      } else if (gameId === 'poker_hi_lo_pro') {
        const current = deck[0];
        let next = deck[1];
        const callHigh = choice !== 'low';
        if (shouldWin) {
          if (callHigh && next.rank <= current.rank) next = deck.find((c, i) => i > 1 && c.rank > current.rank) || next;
          if (!callHigh && next.rank >= current.rank) next = deck.find((c, i) => i > 1 && c.rank < current.rank) || next;
        } else {
          if (callHigh && next.rank > current.rank) next = deck.find((c, i) => i > 1 && c.rank < current.rank) || next;
          if (!callHigh && next.rank < current.rank) next = deck.find((c, i) => i > 1 && c.rank > current.rank) || next;
        }
        const win = (callHigh && next.rank > current.rank) || (!callHigh && next.rank < current.rank);
        multiplier = win ? r2(Math.min(ctrl.maxMultiplier, bigWin ? 4.5 : 1.92)) : 0;
        summary = `${current.label} → ${next.label} (${callHigh ? 'Higher' : 'Lower'})`;
        payload = { playerCards: [next], dealerCards: [current], playerLabel: win ? 'Correct!' : 'Missed', dealerLabel: `Base ${current.label}` };
      } else {
        const cardCount = gameId === 'texas_holdem_duel' || gameId === 'caribbean_stud' ? 5 : 3;
        let playerCards = deck.slice(0, cardCount);
        let dealerCards = deck.slice(cardCount, cardCount * 2);
        const evalHand = (cards: Card[]) =>
          cardCount === 3 ? handRank3(cards) : { score: cards.reduce((s, c) => s + c.rank, 0), name: cards.some((c, i) => cards.findIndex((x) => x.rank === c.rank) !== i) ? 'Pair+' : `High ${RANK_LABELS[Math.max(...cards.map((c) => c.rank))]}` };
        let pEval = evalHand(playerCards);
        let dEval = evalHand(dealerCards);
        if (shouldWin && pEval.score <= dEval.score) {
          const tmp = playerCards; playerCards = dealerCards; dealerCards = tmp;
          const tE = pEval; pEval = dEval; dEval = tE;
        } else if (!shouldWin && pEval.score >= dEval.score) {
          const tmp = playerCards; playerCards = dealerCards; dealerCards = tmp;
          const tE = pEval; pEval = dEval; dEval = tE;
        }
        const pWon = shouldWin;
        multiplier = pWon ? r2(Math.min(ctrl.maxMultiplier, bigWin ? (cardCount === 3 ? 6 : 8) : 1.95)) : 0;
        if (pWon && bigWin) pEval.name = cardCount === 3 ? 'Pure Sequence!' : 'Full House!';
        summary = pWon ? `Won · ${pEval.name}` : `Dealer · ${dEval.name}`;
        payload = { playerCards, dealerCards, playerLabel: pEval.name, dealerLabel: dEval.name };
      }
    } else if (meta.engine === 'wheel') {
      if (gameId === 'crazy_wheel' || gameId === 'money_drop_wheel' || gameId === 'lucky_spin_pro') {
        const segments =
          gameId === 'lucky_spin_pro'
            ? [0, 2, 0, 5, 0, 2, 10, 0, 3, 0, 2, 0, 15, 0, 2, 35]
            : [1, 2, 1, 5, 2, 1, 10, 2, 1, 5, 2, 20, 1, 2, 5, 50];
        const targetMult = clamp(Number(choice) || 2, 1, 50);
        let landedIdx = randInt(segments.length);
        if (shouldWin) {
          const matchIdx = segments
            .map((v, idx) => ({ v, idx }))
            .filter((x) => (bigWin ? x.v >= 10 : x.v >= targetMult));
          if (matchIdx.length > 0) landedIdx = matchIdx[randInt(matchIdx.length)].idx;
        } else {
          const missIdx = segments
            .map((v, idx) => ({ v, idx }))
            .filter((x) => x.v < targetMult || x.v === 0);
          if (missIdx.length > 0) landedIdx = missIdx[randInt(missIdx.length)].idx;
        }
        const landedValue = segments[landedIdx];
        const hit = shouldWin && landedValue > 0;
        multiplier = hit ? r2(Math.min(ctrl.maxMultiplier, landedValue)) : 0;
        summary = hit ? `Wheel hit ${landedValue}×!` : `Landed on ${landedValue === 0 ? 'Zero' : `${landedValue}×`}`;
        payload = { segments, landedIdx, landedValue };
      } else {
        // Dice games: lightning_dice, craps_express, chuck_a_luck, monopoly_roll
        const diceCount = gameId === 'craps_express' || gameId === 'monopoly_roll' ? 2 : 3;
        const dice = Array.from({ length: diceCount }, () => 1 + randInt(6));
        const pick = choice || 'high';
        let sum = dice.reduce((a, b) => a + b, 0);
        const mid = diceCount === 2 ? 7 : 10;
        if (shouldWin) {
          if (pick === 'high' && sum <= mid) { dice[0] = 6; dice[1] = 5; sum = dice.reduce((a, b) => a + b, 0); }
          if (pick === 'low' && sum >= mid) { dice[0] = 1; dice[1] = 2; sum = dice.reduce((a, b) => a + b, 0); }
          if (pick === 'triple' && diceCount === 3) { const f = 1 + randInt(6); dice[0] = f; dice[1] = f; dice[2] = f; sum = f * 3; }
        } else {
          if (pick === 'high' && sum > mid) { dice[0] = 1; dice[1] = 2; sum = dice.reduce((a, b) => a + b, 0); }
          if (pick === 'low' && sum < mid) { dice[0] = 6; dice[1] = 5; sum = dice.reduce((a, b) => a + b, 0); }
          if (pick === 'triple' && diceCount === 3 && dice[0] === dice[1] && dice[1] === dice[2]) { dice[2] = (dice[2] % 6) + 1; sum = dice.reduce((a, b) => a + b, 0); }
        }
        const lightningMult = gameId === 'lightning_dice' && shouldWin ? (bigWin ? 10 : 2) : 1;
        if (shouldWin) {
          multiplier = r2(
            clamp(
              pick === 'triple' ? 18 : pick === 'exact' ? 8 : gameId === 'monopoly_roll' ? (bigWin ? 12 : 2.4) : 1.95 * lightningMult,
              1.2,
              ctrl.maxMultiplier
            )
          );
          summary = `Dice [${dice.join('-')}] = ${sum} · ${multiplier.toFixed(2)}×`;
        } else {
          multiplier = 0;
          summary = `Dice [${dice.join('-')}] = ${sum}`;
        }
        payload = { dice, sum, lightningMult };
      }
    } else {
      // ACTION & SPORTS GAMES: penalty_duel, cricket_super_over, plinko_x1000, free_kick_pro, boxing_ko, horse_derby, greyhound_sprint
      if (gameId === 'plinko_x1000') {
        const rows = 12;
        const mults = [100, 26, 9, 4, 2, 0.5, 0.2, 0.5, 2, 4, 9, 26, 100];
        let targetSlot = Math.floor(mults.length / 2);
        if (shouldWin) {
          const good = bigWin ? [0, 1, 11, 12] : [2, 3, 4, 8, 9, 10];
          targetSlot = good[randInt(good.length)];
        } else {
          const low = [5, 6, 7];
          targetSlot = low[randInt(low.length)];
        }
        // Construct exact path of L(0)/R(1) reaching targetSlot in `rows` drops
        const path: number[] = Array(rows).fill(0);
        for (let i = 0; i < targetSlot; i += 1) path[i] = 1;
        for (let i = rows - 1; i > 0; i -= 1) {
          const j = randInt(i + 1);
          const t = path[i]; path[i] = path[j]; path[j] = t;
        }
        multiplier = r2(Math.min(ctrl.maxMultiplier, mults[targetSlot]));
        summary = `Ball landed in ${multiplier}× slot`;
        payload = { path, slotIndex: targetSlot, slots: mults };
      } else if (gameId === 'horse_derby' || gameId === 'greyhound_sprint') {
        const pickedLane = clamp(Number(choice) || 1, 1, 6);
        const order = [1, 2, 3, 4, 5, 6];
        for (let i = order.length - 1; i > 0; i -= 1) {
          const j = randInt(i + 1);
          const t = order[i]; order[i] = order[j]; order[j] = t;
        }
        if (shouldWin) {
          const idx = order.indexOf(pickedLane);
          order[idx] = order[0];
          order[0] = pickedLane;
          multiplier = r2(Math.min(ctrl.maxMultiplier, bigWin ? 9.5 : 4.8));
          summary = `Runner #${pickedLane} WON 1st!`;
        } else {
          if (order[0] === pickedLane) { order[0] = order[2]; order[2] = pickedLane; }
          multiplier = 0;
          summary = `Runner #${order[0]} won (picked #${pickedLane})`;
        }
        payload = { winner: order[0], finishOrder: order, pickedLane };
      } else {
        // penalty_duel, cricket_super_over, free_kick_pro, boxing_ko
        const zones = gameId === 'cricket_super_over' ? ['LOFT', 'DRIVE', 'SWEEP', 'PULL'] : gameId === 'boxing_ko' ? ['HOOK', 'CROSS', 'UPPER'] : ['TL', 'TR', 'C', 'BL', 'BR'];
        const pickedZone = zones.includes(choice) ? choice : zones[0];
        let keeperZone = zones[randInt(zones.length)];
        if (shouldWin) {
          if (keeperZone === pickedZone) keeperZone = zones[(zones.indexOf(pickedZone) + 1) % zones.length];
          const winMult = gameId === 'cricket_super_over' ? (bigWin ? 6 : pickCricketRun()) : bigWin ? 5.5 : 2.15;
          multiplier = r2(Math.min(ctrl.maxMultiplier, winMult));
          summary =
            gameId === 'cricket_super_over'
              ? `${winMult === 6 ? 'MASSIVE SIX!' : 'BOUNDARY!'} ${multiplier.toFixed(2)}×`
              : gameId === 'boxing_ko'
              ? `${bigWin ? 'KNOCKOUT!' : 'CLEAN HIT!'} ${multiplier.toFixed(2)}×`
              : `GOAL! ${multiplier.toFixed(2)}×`;
        } else {
          keeperZone = pickedZone;
          multiplier = 0;
          summary =
            gameId === 'cricket_super_over'
              ? 'OUT! Caught at boundary'
              : gameId === 'boxing_ko'
              ? 'Blocked & countered!'
              : 'SAVED by Keeper!';
        }
        payload = { pickedZone, keeperZone };
      }
    }

    const winAmount = multiplier > 0 ? r2(bet * multiplier) : 0;
    if (winAmount > 0) user.balance = r2(user.balance + winAmount);

    const entry = recordRound(deps, gameId, user, bet, winAmount, multiplier, summary);
    res.json({
      won: winAmount > 0,
      bet,
      multiplier,
      winAmount,
      balance: r2(user.balance),
      summary,
      payload,
      entry,
    });
  });

  // =============================
  // ADMIN: FULL CONTROL OVER ALL 50
  // =============================
  app.get('/api/admin/ultra/controls', deps.requireAdmin, (_req: Request, res: Response) => {
    const controls = deps.getControls();
    const stats = deps.getStats();
    let totalRounds = 0;
    let totalBets = 0;
    let totalPayouts = 0;
    for (const id of ULTRA_GAME_IDS) {
      const s = stats[id] || { rounds: 0, totalBets: 0, totalPayouts: 0 };
      totalRounds += s.rounds;
      totalBets = r2(totalBets + s.totalBets);
      totalPayouts = r2(totalPayouts + s.totalPayouts);
    }
    res.json({
      games: ULTRA_LOBBY_GAMES,
      controls,
      stats,
      summary: { totalRounds, totalBets, totalPayouts, profit: r2(totalBets - totalPayouts) },
    });
  });

  app.post('/api/admin/ultra/:gameId/control', deps.requireAdmin, (req: Request, res: Response) => {
    const gameId = validateGame(String(req.params.gameId));
    if (!gameId) {
      res.status(404).json({ error: 'Unknown game.' });
      return;
    }
    const user = (req as AuthedReq).currentUser!;
    const controls = deps.getControls();
    const current = controls[gameId] || createDefaultUltraControls()[gameId];
    const body = req.body || {};

    if (typeof body.enabled === 'boolean') {
      current.enabled = body.enabled;
      deps.syncLobbyEnabled(gameId, body.enabled);
    }
    if (body.minBet !== undefined) current.minBet = clamp(r2(Number(body.minBet)), 1, 50000);
    if (body.maxBet !== undefined) current.maxBet = clamp(r2(Number(body.maxBet)), current.minBet, 500000);
    if (body.winChancePercent !== undefined) current.winChancePercent = clamp(Math.round(Number(body.winChancePercent)), 0, 100);
    if (body.maxMultiplier !== undefined) current.maxMultiplier = clamp(r2(Number(body.maxMultiplier)), 1.5, 5000);
    if (['auto', 'win', 'big_win', 'loss'].includes(String(body.forceNextOutcome))) {
      current.forceNextOutcome = String(body.forceNextOutcome) as UltraForcedOutcome;
    }
    controls[gameId] = current;
    deps.save();
    deps.logSecurity('ULTRA_CONTROL_UPDATE', `${gameId}: win=${current.winChancePercent}% enabled=${current.enabled} next=${current.forceNextOutcome}`, user.name, deps.getClientIp(req));
    res.json({
      control: current,
      stats: deps.getStats()[gameId] || { rounds: 0, totalBets: 0, totalPayouts: 0 },
    });
  });

  app.post('/api/admin/ultra/bulk-control', deps.requireAdmin, (req: Request, res: Response) => {
    const user = (req as AuthedReq).currentUser!;
    const controls = deps.getControls();
    const stats = deps.getStats();
    const body = req.body || {};
    const targetEngine = String(body.engine || 'all');
    const targets = ULTRA_LOBBY_GAMES.filter((g) => targetEngine === 'all' || g.engine === targetEngine);

    for (const g of targets) {
      const c = controls[g.gameId] || createDefaultUltraControls()[g.gameId];
      if (typeof body.enabled === 'boolean') {
        c.enabled = body.enabled;
        deps.syncLobbyEnabled(g.gameId, body.enabled);
      }
      if (body.winChancePercent !== undefined) {
        c.winChancePercent = clamp(Math.round(Number(body.winChancePercent)), 0, 100);
      }
      if (body.maxMultiplier !== undefined) {
        c.maxMultiplier = clamp(r2(Number(body.maxMultiplier)), 1.5, 5000);
      }
      if (['auto', 'win', 'big_win', 'loss'].includes(String(body.forceNextOutcome))) {
        c.forceNextOutcome = String(body.forceNextOutcome) as UltraForcedOutcome;
      }
      controls[g.gameId] = c;
      if (body.resetStats === true) {
        stats[g.gameId] = { rounds: 0, totalBets: 0, totalPayouts: 0 };
      }
    }
    deps.save();
    deps.logSecurity('ULTRA_BULK_UPDATE', `Updated ${targets.length} games (${targetEngine})`, user.name, deps.getClientIp(req));
    res.json({ ok: true, count: targets.length, controls, stats });
  });
}

function pickCricketRun(): number {
  const r = randFloat();
  if (r < 0.25) return 6;
  if (r < 0.55) return 4;
  return 2;
}
