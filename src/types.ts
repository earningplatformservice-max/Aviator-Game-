export type AuthProvider = 'google' | 'email' | 'phone' | 'facebook';
export type UserRole = 'user' | 'admin';

export type AvatarId = 'fox' | 'tiger' | 'eagle' | 'robot';

export interface PublicUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  provider: AuthProvider;
  role: UserRole;
  balance: number;
  totalDeposited: number;
  hasDeposited: boolean;
  avatarId: AvatarId;
  inviteCode: string;
  firstDepositBonusClaimed?: boolean;
  firstDepositBonusAmount?: number;
  referredBy?: string;
  referralQualifiedCount?: number;
  referralBonusEarned?: number;
  hasPaymentPin?: boolean;
  receivingAccountsCount?: number;
  blocked?: boolean;
  createdAt: string;
}

export interface ReferralFriendItem {
  id: string;
  name: string;
  joinedAt: string;
  hasDeposited: boolean;
  totalDeposited: number;
  bonusPaid: boolean;
  bonusAmount: number;
}

export interface ReferralSummary {
  inviteCode: string;
  minDepositPkr: number;
  totalInvited: number;
  qualifiedCount: number;
  totalBonusEarned: number;
  currentLevel: number;
  currentRewardPerFriend: number;
  nextLevel: number | null;
  nextLevelTarget: number;
  nextLevelReward: number | null;
  friends: ReferralFriendItem[];
}

export type ReceivingMethod = 'JazzCash' | 'EasyPaisa' | 'SadaPay' | 'NayaPay' | 'Bank Transfer' | 'Crypto';

export interface ReceivingAccount {
  id: string;
  userId: string;
  method: ReceivingMethod;
  bankName?: string;
  accountName: string;
  accountNumber: string;
  isDefault: boolean;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  userId: string;
  userName: string;
  senderRole: 'user' | 'admin';
  text: string;
  createdAt: string;
}

export type TransactionType = 'deposit' | 'withdraw';
export type TransactionStatus = 'pending' | 'approved' | 'rejected';

export interface WalletTransaction {
  id: string;
  userId: string;
  userName: string;
  type: TransactionType;
  amount: number;
  method: string; // 'JazzCash' | 'EasyPaisa' | 'Bank Transfer' | 'QR Code'
  accountName: string;
  accountNumber: string;
  reference: string; // TID / note
  hasProof?: boolean;
  proofFile?: string;
  status: TransactionStatus;
  bonusAmount?: number;
  bonusPercent?: number;
  createdAt: string;
  reviewedAt?: string;
}

export interface PaymentAccount {
  method: 'JazzCash' | 'EasyPaisa' | 'Bank Transfer';
  accountName: string;
  accountNumber: string;
  qrUrl?: string;
}

export type FlightPhase = 'WAITING' | 'FLYING' | 'CRASHED';
export type FlightControlMode = 'auto' | 'manual' | 'free';

export interface ActiveBet {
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

export interface RoundHistoryItem {
  id: string;
  roundNumber: number;
  crashPoint: number;
  controlSource?: 'auto' | 'manual_target' | 'force_stop' | 'free_stop';
  totalBets: number;
  totalPayouts: number;
  betCount: number;
  endedAt: string;
}

export interface AppSettings {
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

export interface PublicSettings {
  minLimit: number;
  maxLimit: number;
  flightMode?: FlightControlMode;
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

export interface LiveFlightSnapshot {
  roundId: string;
  roundNumber: number;
  phase: FlightPhase;
  multiplier: number;
  elapsedMs: number;
  countdownMs: number;
  crashPoint: number | null;
  lastControlSource?: 'auto' | 'manual_target' | 'force_stop' | 'free_stop';
  activeBets: ActiveBet[];
  recentMultipliers: RoundHistoryItem[];
  onlinePlayers: number;
  flightMode?: FlightControlMode;
  flightSpeed: number;
}

export interface SecurityLogItem {
  id: string;
  event: string;
  detail: string;
  actor: string;
  ip?: string;
  createdAt: string;
}

export interface AdminOverview {
  settings: AppSettings;
  users: PublicUser[];
  transactions: WalletTransaction[];
  rounds: RoundHistoryItem[];
  currentTargetActive: number | null;
  securityLogs?: SecurityLogItem[];
}

export type GameCategory = 'Hot' | 'Mini Games' | 'Slot' | 'Cards' | 'Fishing';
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

export type UltraEngineType = 'slot' | 'crash' | 'grid' | 'table' | 'wheel' | 'action';

export type UltraGameId =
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
  | 'jet_x_pro'
  | 'spaceman_nova'
  | 'cricket_x'
  | 'balloon_blitz'
  | 'speed_racer_x'
  | 'helicopter_vip'
  | 'stock_pulse'
  | 'meteor_drop'
  | 'diamonds_pro'
  | 'squid_glass'
  | 'jungle_temple'
  | 'gold_digger'
  | 'pirate_treasure'
  | 'laser_heist'
  | 'rooftop_run'
  | 'bomb_defuse'
  | 'teen_patti_royal'
  | 'texas_holdem_duel'
  | 'caribbean_stud'
  | 'three_card_brag'
  | 'casino_war'
  | 'pontoon_21'
  | 'fan_tan_live'
  | 'poker_hi_lo_pro'
  | 'crazy_wheel'
  | 'lightning_dice'
  | 'craps_express'
  | 'chuck_a_luck'
  | 'money_drop_wheel'
  | 'monopoly_roll'
  | 'lucky_spin_pro'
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

export type GameLaunchType =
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

export type CrashGameId = 'aviator_x' | 'rocket';
export type MiniGameId =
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

export type MoneyComingDigit = '' | '0' | '00' | '1' | '5' | '10';
export type MoneyComingSpecial = 'none' | '2x' | '5x' | '10x' | 'respin' | 'scatter';
export type MoneyComingForcedOutcome = 'auto' | 'win' | 'big_win' | 'respin' | 'wheel' | 'loss';

export interface MoneyComingControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  winChancePercent: number;
  specialChancePercent: number;
  maxMultiplier: number;
  forceNextOutcome: MoneyComingForcedOutcome;
}

export interface MoneyComingSpinResponse {
  spinId: string;
  reels: [MoneyComingDigit, MoneyComingDigit, MoneyComingDigit];
  special: MoneyComingSpecial;
  respinReels: [MoneyComingDigit, MoneyComingDigit, MoneyComingDigit] | null;
  respinBaseWin: number;
  wheelTriggered: boolean;
  wheelSegments: number[]; // multiplier values for 8 segments
  wheelLandedIndex: number | null;
  wheelMultiplier: number;
  wheelWin: number;
  rawDigits: number;
  baseWin: number;
  specialMultiplier: number;
  winAmount: number;
  bet: number;
  unlockedTier: 1 | 2 | 3; // 1: Bet 5-9, 2: Bet 10-49, 3: Bet 50+
  winTier: 'none' | 'normal' | 'big' | 'mega' | 'jackpot';
  balance: number;
  createdAt: string;
}

export type SuperAceSymbol =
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

export type SuperAceForcedOutcome =
  | 'auto'
  | 'win'
  | 'big_combo'
  | 'golden_wild'
  | 'free_spins'
  | 'loss';

export interface SuperAceControlConfig {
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

export interface SuperAceCell {
  id: string;
  symbol: SuperAceSymbol;
  golden: boolean;
  flippedFromGold?: boolean;
}

export interface SuperAceComboWin {
  symbol: Exclude<SuperAceSymbol, 'wild' | 'super_wild' | 'scatter'>;
  reelsCount: number;
  ways: number;
  amount: number;
  cells: Array<[number, number]>; // [col, row]
}

export interface SuperAceCascadeStep {
  stepIndex: number; // 0-based (COMBO 1, 2, 3...)
  multiplier: number; // x1/x2/x3/x5 or x2/x4/x6/x10
  wins: SuperAceComboWin[];
  eliminatedCells: Array<[number, number]>;
  flippedToWild: Array<[number, number]>;
  superWildSpawned: Array<[number, number]>;
  stepWin: number;
  afterGrid: SuperAceCell[][]; // 5 cols x 4 rows after flip + gravity + refill
}

export interface SuperAceSpinResponse {
  spinId: string;
  bet: number;
  charged: number;
  buyBonus: boolean;
  isFreeSpin: boolean;
  initialGrid: SuperAceCell[][]; // 5 cols x 4 rows
  cascades: SuperAceCascadeStep[];
  scatterCount: number;
  scattersTriggered: boolean;
  freeSpinsAwarded: number;
  freeSpinsRemaining: number;
  freeGameTotalWin: number;
  spinWin: number;
  winTier: 'none' | 'normal' | 'big' | 'mega' | 'jackpot';
  balance: number;
  createdAt: string;
}

export type RouletteForcedOutcome = 'auto' | 'house_win' | 'red' | 'black' | 'green' | 'low' | 'high';

export interface RouletteControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  maxTotalBet: number;
  forceNextOutcome: RouletteForcedOutcome;
  forceNextNumber: number | null; // 0..36 exact pocket
}

export interface RouletteHistoryEntry {
  number: number;
  color: 'red' | 'black' | 'green';
  luckyMult?: number;
  createdAt: string;
}

export interface RouletteSpinResponse {
  spinId: string;
  number: number;
  color: 'red' | 'black' | 'green';
  luckyNumber: number | null;
  luckyMult: number;
  bets: Record<string, number>;
  totalBet: number;
  winningKeys: string[];
  winAmount: number;
  balance: number;
  history: RouletteHistoryEntry[];
  createdAt: string;
}

export type UpDownForcedOutcome = 'auto' | 'house_win' | 'down' | 'seven' | 'up';

export interface UpDownControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  maxTotalBet: number;
  forceNextOutcome: UpDownForcedOutcome;
  forceNextSum: number | null; // 2..12 exact total
}

export interface UpDownHistoryEntry {
  die1: number;
  die2: number;
  sum: number;
  zone: 'down' | 'seven' | 'up';
  createdAt: string;
}

export interface UpDownRollResponse {
  rollId: string;
  die1: number;
  die2: number;
  sum: number;
  zone: 'down' | 'seven' | 'up';
  bets: Record<string, number>;
  totalBet: number;
  winningKeys: string[];
  winAmount: number;
  balance: number;
  history: UpDownHistoryEntry[];
  stats: { downPct: number; sevenPct: number; upPct: number; totalCount: number };
  createdAt: string;
}

export type ChickenRoadDifficulty = 'easy' | 'medium' | 'hard' | 'hardcore';
export type ChickenRoadForcedOutcome = 'auto' | 'safe_next' | 'crash_next' | 'win_run';

export interface ChickenRoadControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  maxMultiplier: number;
  houseEdgePercent: number;
  forceNextOutcome: ChickenRoadForcedOutcome;
  forceCrashStep: number | null; // 1..14 exact crash step
}

export interface ChickenRoadSessionView {
  sessionId: string;
  bet: number;
  difficulty: ChickenRoadDifficulty;
  lanes: number;
  multipliers: number[];
  currentStep: number; // 0 = sidewalk, 1..lanes = manhole index
  currentMultiplier: number;
  potentialWin: number;
  startedAt: string;
}

export interface ChickenRoadHistoryEntry {
  difficulty: ChickenRoadDifficulty;
  bet: number;
  stepsCleared: number;
  multiplier: number;
  winAmount: number;
  crashed: boolean;
  createdAt: string;
}

export type FortuneGemsSymbol = 'J' | 'Q' | 'K' | 'A' | 'emerald' | 'sapphire' | 'ruby' | 'wild';
export type FortuneGemsForcedOutcome = 'auto' | 'win' | 'big_win' | 'high_mult' | 'loss';

export interface FortuneGemsControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  winChancePercent: number;
  highMultChancePercent: number;
  maxMultiplier: number;
  forceNextOutcome: FortuneGemsForcedOutcome;
}

export interface FortuneGemsPaylineWin {
  lineIndex: number; // 0..4 corresponding to paylines 1..5
  symbol: Exclude<FortuneGemsSymbol, 'wild'> | 'wild';
  cells: Array<[number, number]>; // [col, row]
  basePayout: number;
}

export interface FortuneGemsSpinResponse {
  spinId: string;
  grid: FortuneGemsSymbol[][]; // 3 cols x 3 rows
  multReel: number[]; // 3 visible values [top, center, bottom]
  appliedMultiplier: number;
  winningLines: FortuneGemsPaylineWin[];
  baseBet: number;
  extraBet: boolean;
  totalCharge: number;
  baseWin: number;
  winAmount: number;
  winTier: 'none' | 'normal' | 'big' | 'mega' | 'grand';
  balance: number;
  createdAt: string;
}

export type SportId = 'cricket' | 'basketball' | 'snooker' | 'wrestling' | 'foosball';
export type SportWinnerSide = 'teamA' | 'draw' | 'teamB';
export type SportForcedOutcome = 'auto' | 'teamA' | 'draw' | 'teamB';

export interface LiveSportMatchConfig {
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

export interface LiveSportsControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  matchDurationSec: number;
  sports: Record<SportId, LiveSportMatchConfig>;
}

export interface LiveSportBet {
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

export interface LiveSportResultEntry {
  sportId: SportId;
  matchNumber: number;
  teamA: string;
  teamB: string;
  scoreA: number;
  scoreB: number;
  winner: SportWinnerSide;
  endedAt: string;
}

export interface LiveSportMatchState {
  sportId: SportId;
  matchId: string;
  matchNumber: number;
  phase: 'BETTING' | 'LIVE' | 'ENDED';
  teamA: string;
  teamB: string;
  scoreA: number;
  scoreB: number;
  subInfo: string; // e.g. "Ov 18.4 · 162/4", "Q4 01:42", "Frame 5", "Round 2"
  commentary: string;
  oddsA: number;
  oddsDraw: number;
  oddsB: number;
  allowDraw: boolean;
  timeRemainingSec: number;
  durationSec: number;
  viewers: number;
  winner: SportWinnerSide | null;
  videoUrl: string;
  actionEvent: string; // e.g. "SIX!", "GOAL", "DUNK", "POT", "SLAM"
  actionSeq: number;
  activeBetsCount: number;
  totalPoolA: number;
  totalPoolB: number;
  totalPoolDraw: number;
  recentResults: LiveSportResultEntry[];
  forceWinner?: SportForcedOutcome; // admin only
}

export type GarudaSymbol =
  | 'J'
  | 'Q'
  | 'K'
  | 'A'
  | 'emerald'
  | 'sapphire'
  | 'ruby'
  | 'wild'
  | 'nudge';

export type GarudaForcedOutcome = 'auto' | 'win' | 'big_win' | 'nudge' | 'loss';

export interface GarudaControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  winChancePercent: number;
  nudgeChancePercent: number;
  maxMultiplier: number;
  forceNextOutcome: GarudaForcedOutcome;
}

export interface GarudaPaylineWin {
  lineIndex: number;
  symbol: Exclude<GarudaSymbol, 'nudge'>;
  cells: Array<[number, number]>; // [col, row]
  basePayout: number;
  lineMultiplier: number;
}

export interface GarudaNudgeStep {
  step: number;
  addedMultiplier: number;
  runningTotal: number;
  reelWindow: number[];
}

export interface GarudaSpinResponse {
  spinId: string;
  grid: GarudaSymbol[][]; // [col][row] 3x3
  nudgeCounts: Array<{ col: number; row: number; count: number }>;
  reelWindow: number[]; // 5 visible multipliers on 4th reel (center index 2)
  nudgeSteps: GarudaNudgeStep[];
  winningLines: GarudaPaylineWin[];
  baseBet: number;
  extraBet: boolean;
  totalCharge: number;
  baseWin: number;
  totalMultiplier: number;
  winAmount: number;
  winTier: 'none' | 'normal' | 'big' | 'mega' | 'grand';
  balance: number;
  createdAt: string;
}

export interface LobbyGame {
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

export interface ExtraCrashControlConfig {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  flightMode: FlightControlMode;
  flightSpeed: number;
  waitingSeconds: number;
  maxMultiplier: number;
  nextCrashTarget: number | null;
}

export interface AllGamesControlConfig {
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

export interface MiniGameStatsItem {
  rounds: number;
  totalBets: number;
  totalPayouts: number;
}

export interface MiniGameRoundLog {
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

export interface GameControlOverview {
  flightSettings: AppSettings;
  currentTargetActive: number | null;
  extraTargetsActive?: Record<CrashGameId, number | null>;
  gameControls: AllGamesControlConfig;
  stats: Record<MiniGameId, MiniGameStatsItem>;
  recentRounds: MiniGameRoundLog[];
  lobbyGames: LobbyGame[];
}
