import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';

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
  status: TransactionStatus;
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
  easyPaisaName: string;
  easyPaisaNumber: string;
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
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'aeropulse.json');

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
    createdAt: u.createdAt,
  };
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
      easyPaisaName: '',
      easyPaisaNumber: '',
    },
    nextRoundNumber: 1013,
    balancesZeroedV1: true,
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
          return { ...u, email: LOCKED_ADMIN_EMAIL, role: 'admin', provider: 'email' };
        }
        return u.email?.toLowerCase() === LOCKED_ADMIN_EMAIL && u.provider === 'email'
          ? { ...u, role: 'admin' }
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

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf-8');
      fs.renameSync(tmp, DATA_FILE);
    } catch (err) {
      console.error('Failed to persist store:', err);
    }
  }, 150);
}

// In-memory OTP store (phone -> { code, expiresAt })
const pendingOtps = new Map<string, { code: string; expiresAt: number }>();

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

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = getBearerToken(req);
  const user = getUserByToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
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

function buildSnapshot() {
  return {
    roundId: flight.roundId,
    roundNumber: flight.roundNumber,
    phase: flight.phase,
    multiplier: roundTwo(flight.multiplier),
    elapsedMs: flight.elapsedMs,
    countdownMs: Math.max(0, flight.countdownMs),
    crashPoint: flight.phase === 'CRASHED' ? roundTwo(flight.multiplier) : null,
    lastControlSource: flight.lastControlSource,
    activeBets: flight.activeBets,
    recentMultipliers: store.rounds.slice(0, 20),
    onlinePlayers: getConnectedPlayerCount(),
    flightMode: store.settings.flightMode,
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

  broadcast('flight:phase', buildSnapshot());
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
      broadcast('settings:updated', {
        minLimit: store.settings.minLimit,
        maxLimit: store.settings.maxLimit,
        flightMode: store.settings.flightMode,
        flightSpeed: store.settings.flightSpeed,
        waitingSeconds: store.settings.waitingSeconds,
      });
    }
  } else if (store.settings.flightMode === 'free' || store.settings.flightMode === 'manual') {
    flight.targetCrashPoint = null; // Unlimited until admin sets target or stops!
    flight.controlSource = 'free_stop';
  } else {
    flight.targetCrashPoint = generateAutoCrashPoint();
    flight.controlSource = 'auto';
  }

  broadcast('flight:phase', buildSnapshot());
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
  broadcast('flight:phase', buildSnapshot());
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
app.use(express.json());

// Public settings endpoint
app.get('/api/settings/public', (_req, res) => {
  res.json({
    minLimit: store.settings.minLimit,
    maxLimit: store.settings.maxLimit,
    flightMode: store.settings.flightMode,
    flightSpeed: store.settings.flightSpeed,
    waitingSeconds: store.settings.waitingSeconds,
    jazzCashName: store.settings.jazzCashName,
    jazzCashNumber: store.settings.jazzCashNumber,
    easyPaisaName: store.settings.easyPaisaName,
    easyPaisaNumber: store.settings.easyPaisaNumber,
  });
});

// ---- AUTH ROUTES ----
app.post('/api/auth/email/register', (req, res) => {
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
    return res.status(403).json({ error: 'This email is reserved. Use Sign In with your password.' });
  }
  if (store.users.some((u) => u.email?.toLowerCase() === email)) {
    return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
  }

  const { hash, salt } = hashPassword(password);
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
    createdAt: new Date().toISOString(),
  };

  store.users.push(user);
  const token = generateToken();
  store.sessions[token] = user.id;
  scheduleSave();

  res.status(201).json({ token, user: toPublicUser(user) });
});

app.post('/api/auth/email/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  const user = store.users.find((u) => u.email?.toLowerCase() === email && u.provider === 'email');
  if (!user || !user.passwordHash || !user.passwordSalt) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (!verifyPassword(password, user.passwordHash, user.passwordSalt)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = generateToken();
  store.sessions[token] = user.id;
  scheduleSave();

  res.json({ token, user: toPublicUser(user) });
});

app.post('/api/auth/phone/send-otp', (req, res) => {
  const rawPhone = String(req.body?.phone || '').replace(/\D/g, '');
  if (rawPhone.length < 10 || rawPhone.length > 13) {
    return res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
  }
  const phone = rawPhone.slice(-10);
  const code = String(Math.floor(100000 + Math.random() * 900000));
  pendingOtps.set(phone, { code, expiresAt: Date.now() + 5 * 60 * 1000 });

  res.json({
    sent: true,
    phone,
    demoOtp: code,
    message: 'OTP generated for local verification.',
  });
});

app.post('/api/auth/phone/verify-otp', (req, res) => {
  const rawPhone = String(req.body?.phone || '').replace(/\D/g, '');
  const phone = rawPhone.slice(-10);
  const otp = String(req.body?.otp || '').trim();
  const name = String(req.body?.name || '').trim().slice(0, 60);

  const record = pendingOtps.get(phone);
  if (!record || record.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'OTP expired or not requested. Please resend OTP.' });
  }
  if (record.code !== otp) {
    return res.status(400).json({ error: 'Incorrect OTP code. Please try again.' });
  }
  pendingOtps.delete(phone);

  let user = store.users.find((u) => u.phone === phone);
  if (!user) {
    user = {
      id: `u-${crypto.randomUUID()}`,
      name: name || `Pilot ${phone.slice(-4)}`,
      phone,
      provider: 'phone',
      role: 'user',
      balance: 0,
      totalDeposited: 0,
      hasDeposited: false,
      createdAt: new Date().toISOString(),
    };
    store.users.push(user);
  }

  const token = generateToken();
  store.sessions[token] = user.id;
  scheduleSave();

  res.json({ token, user: toPublicUser(user) });
});

app.post('/api/auth/social', (req, res) => {
  const provider = req.body?.provider;
  if (provider !== 'google' && provider !== 'facebook') {
    return res.status(400).json({ error: 'Unsupported provider.' });
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  const name = String(req.body?.name || '').trim().slice(0, 60);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please provide a valid account email.' });
  }
  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Please enter your display name.' });
  }

  if (email === LOCKED_ADMIN_EMAIL) {
    return res.status(403).json({ error: 'This email is reserved. Please use Email Sign In.' });
  }
  let user = store.users.find((u) => u.email?.toLowerCase() === email && u.provider === provider);
  if (!user) {
    user = {
      id: `u-${crypto.randomUUID()}`,
      name,
      email,
      provider,
      role: 'user',
      balance: 0,
      totalDeposited: 0,
      hasDeposited: false,
      createdAt: new Date().toISOString(),
    };
    store.users.push(user);
  }

  const token = generateToken();
  store.sessions[token] = user.id;
  scheduleSave();

  res.json({ token, user: toPublicUser(user) });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: toPublicUser(req.currentUser!) });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  if (req.authToken) {
    delete store.sessions[req.authToken];
    scheduleSave();
  }
  res.json({ ok: true });
});

// ---- WALLET ROUTES ----
app.get('/api/wallet/transactions', requireAuth, (req: AuthedRequest, res) => {
  const mine = store.transactions
    .filter((t) => t.userId === req.currentUser!.id)
    .slice(0, 50);
  res.json({ transactions: mine });
});

app.post('/api/wallet/deposit', requireAuth, (req: AuthedRequest, res) => {
  const amount = roundTwo(Number(req.body?.amount));
  const method = String(req.body?.method || 'JazzCash').slice(0, 30);
  const accountName = String(req.body?.accountName || '').trim().slice(0, 80);
  const accountNumber = String(req.body?.accountNumber || '').trim().slice(0, 40);
  const reference = String(req.body?.reference || '').trim().slice(0, 60);

  if (!Number.isFinite(amount) || amount < store.settings.minLimit || amount > store.settings.maxLimit) {
    return res.status(400).json({
      error: `Deposit limit is ${store.settings.minLimit.toLocaleString('en-PK')} PKR to ${store.settings.maxLimit.toLocaleString('en-PK')} PKR.`,
    });
  }
  if (!accountName || accountName.length < 2) {
    return res.status(400).json({ error: 'Please enter the account holder name.' });
  }
  if (!accountNumber || accountNumber.replace(/\D/g, '').length < 8) {
    return res.status(400).json({ error: 'Please enter a valid JazzCash / EasyPaisa number.' });
  }

  const auto = store.settings.autoApproveDeposits;
  const tx: StoredTransaction = {
    id: `tx-${crypto.randomUUID()}`,
    userId: req.currentUser!.id,
    userName: req.currentUser!.name,
    type: 'deposit',
    amount,
    method,
    accountName,
    accountNumber,
    reference: reference || `TID-${Date.now().toString().slice(-6)}`,
    status: auto ? 'approved' : 'pending',
    createdAt: new Date().toISOString(),
    reviewedAt: auto ? new Date().toISOString() : undefined,
  };

  store.transactions.unshift(tx);
  if (auto) {
    req.currentUser!.balance = roundTwo(req.currentUser!.balance + amount);
    req.currentUser!.totalDeposited = roundTwo((req.currentUser!.totalDeposited || 0) + amount);
    req.currentUser!.hasDeposited = true;
    notifyUserBalance(req.currentUser!.id);
  }
  scheduleSave();

  res.status(201).json({
    transaction: tx,
    balance: roundTwo(req.currentUser!.balance),
    user: toPublicUser(req.currentUser!),
  });
});

app.post('/api/wallet/withdraw', requireAuth, (req: AuthedRequest, res) => {
  const amount = roundTwo(Number(req.body?.amount));
  const method = String(req.body?.method || 'JazzCash').slice(0, 30);
  const accountName = String(req.body?.accountName || '').trim().slice(0, 80);
  const accountNumber = String(req.body?.accountNumber || '').trim().slice(0, 40);
  const reference = String(req.body?.reference || '').trim().slice(0, 80);

  if (!Number.isFinite(amount) || amount < store.settings.minLimit || amount > store.settings.maxLimit) {
    return res.status(400).json({
      error: `Withdrawal limit is ${store.settings.minLimit.toLocaleString('en-PK')} PKR to ${store.settings.maxLimit.toLocaleString('en-PK')} PKR.`,
    });
  }
  if (!accountName || accountName.length < 2) {
    return res.status(400).json({ error: 'Please enter the account holder name.' });
  }
  if (!accountNumber || accountNumber.replace(/\D/g, '').length < 8) {
    return res.status(400).json({ error: 'Please enter a valid JazzCash / EasyPaisa account number.' });
  }
  if (!req.currentUser!.hasDeposited || (req.currentUser!.totalDeposited || 0) <= 0) {
    return res.status(400).json({
      error: 'Deposit at least once before withdrawing. Only deposited and earned balance can be withdrawn.',
    });
  }
  if (req.currentUser!.balance < amount) {
    return res.status(400).json({ error: 'Insufficient balance for this withdrawal.' });
  }

  req.currentUser!.balance = roundTwo(req.currentUser!.balance - amount);
  const auto = store.settings.autoApproveWithdrawals;

  const tx: StoredTransaction = {
    id: `tx-${crypto.randomUUID()}`,
    userId: req.currentUser!.id,
    userName: req.currentUser!.name,
    type: 'withdraw',
    amount,
    method,
    accountName,
    accountNumber,
    reference: reference || `${method} Payout`,
    status: auto ? 'approved' : 'pending',
    createdAt: new Date().toISOString(),
    reviewedAt: auto ? new Date().toISOString() : undefined,
  };

  store.transactions.unshift(tx);
  notifyUserBalance(req.currentUser!.id);
  scheduleSave();

  res.status(201).json({
    transaction: tx,
    balance: roundTwo(req.currentUser!.balance),
  });
});

// ---- GAME ROUTES ----
app.get('/api/game/state', requireAuth, (_req, res) => {
  res.json(buildSnapshot());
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
    transactions: store.transactions.slice(0, 100),
    rounds: store.rounds.slice(0, 50),
    currentTargetActive: flight.phase === 'FLYING' ? flight.targetCrashPoint : null,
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
  if (body.flightMode === 'auto' || body.flightMode === 'manual' || body.flightMode === 'free') {
    store.settings.flightMode = body.flightMode;
    // Apply live if currently flying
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

  scheduleSave();
  broadcast('settings:updated', {
    minLimit: store.settings.minLimit,
    maxLimit: store.settings.maxLimit,
    flightMode: store.settings.flightMode,
    flightSpeed: store.settings.flightSpeed,
    waitingSeconds: store.settings.waitingSeconds,
    jazzCashName: store.settings.jazzCashName,
    jazzCashNumber: store.settings.jazzCashNumber,
    easyPaisaName: store.settings.easyPaisaName,
    easyPaisaNumber: store.settings.easyPaisaNumber,
  });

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
      user.balance = roundTwo(user.balance + tx.amount);
      user.totalDeposited = roundTwo((user.totalDeposited || 0) + tx.amount);
      user.hasDeposited = true;
      notifyUserBalance(user.id);
    } else if (tx.type === 'withdraw' && action === 'reject') {
      // Refund withheld withdrawal
      user.balance = roundTwo(user.balance + tx.amount);
      notifyUserBalance(user.id);
    }
  }

  scheduleSave();
  res.json({ transaction: tx, user: user ? toPublicUser(user) : null });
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

app.post('/api/admin/change-password', requireAdmin, (req: AuthedRequest, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  const admin = req.currentUser!;

  if (!admin.passwordHash || !admin.passwordSalt || !verifyPassword(currentPassword, admin.passwordHash, admin.passwordSalt)) {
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

  scheduleSave();
  res.json({ ok: true, message: 'Admin password updated successfully.' });
});

// ---- PROFILE & SUPPORT CHAT ROUTES ----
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
      if (user) ws.userId = user.id;
    } catch {
      // anonymous viewer ok for initial handshake, auth enforced on mutations
    }

    ws.send(JSON.stringify({ type: 'flight:state', payload: buildSnapshot() }));

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(String(raw));
        if (parsed.type === 'auth' && typeof parsed.token === 'string') {
          const user = getUserByToken(parsed.token);
          if (user) ws.userId = user.id;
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
