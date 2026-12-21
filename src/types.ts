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
  method: string; // 'JazzCash' | 'EasyPaisa' | 'Bank Transfer'
  accountName: string;
  accountNumber: string;
  reference: string; // TID / note
  status: TransactionStatus;
  createdAt: string;
  reviewedAt?: string;
}

export interface PaymentAccount {
  method: 'JazzCash' | 'EasyPaisa';
  accountName: string;
  accountNumber: string;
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
  controlSource: 'auto' | 'manual_target' | 'force_stop' | 'free_stop';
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
  easyPaisaName: string;
  easyPaisaNumber: string;
}

export interface PublicSettings {
  minLimit: number;
  maxLimit: number;
  flightMode: FlightControlMode;
  flightSpeed: number;
  waitingSeconds: number;
  jazzCashName: string;
  jazzCashNumber: string;
  easyPaisaName: string;
  easyPaisaNumber: string;
}

export interface LiveFlightSnapshot {
  roundId: string;
  roundNumber: number;
  phase: FlightPhase;
  multiplier: number;
  elapsedMs: number;
  countdownMs: number;
  crashPoint: number | null;
  lastControlSource: 'auto' | 'manual_target' | 'force_stop' | 'free_stop';
  activeBets: ActiveBet[];
  recentMultipliers: RoundHistoryItem[];
  onlinePlayers: number;
  flightMode: FlightControlMode;
  flightSpeed: number;
}

export interface AdminOverview {
  settings: AppSettings;
  users: PublicUser[];
  transactions: WalletTransaction[];
  rounds: RoundHistoryItem[];
  currentTargetActive: number | null;
}
