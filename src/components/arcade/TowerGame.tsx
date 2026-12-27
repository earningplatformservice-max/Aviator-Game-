import React, { useEffect, useState } from 'react';
import { Crown, DoorOpen, Flame } from 'lucide-react';
import { apiRequest, formatPKR } from '../../lib/api';
import {
  ArcadeHeader,
  ArcadeHistoryItem,
  BetAmountBar,
  HistoryStrip,
  playArcadeSfx,
} from './arcadeUi';

interface TowerStep {
  floor: number;
  picked: number;
  traps: number[];
}

interface TowerSessionView {
  id: string;
  bet: number;
  difficulty: 'easy' | 'medium' | 'hard';
  currentFloor: number;
  revealedPath: TowerStep[];
  multiplier: number;
  potentialWin: number;
  nextMultiplier: number;
}

const DOORS_BY_DIFF = { easy: 4, medium: 3, hard: 3 } as const;

export function TowerGame({
  balance,
  onBalanceChange,
  onBack,
}: {
  balance: number;
  onBalanceChange: (b: number) => void;
  onBack: () => void;
}) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(25000);
  const [bet, setBet] = useState(100);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [session, setSession] = useState<TowerSessionView | null>(null);
  const [lastPath, setLastPath] = useState<TowerStep[]>([]);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'win' | 'lose' | 'err'; text: string } | null>(null);

  useEffect(() => {
    apiRequest<{
      minBet: number;
      maxBet: number;
      balance: number;
      history: ArcadeHistoryItem[];
      session: TowerSessionView | null;
    }>('/api/games/arcade/tower/state')
      .then((res) => {
        setMinBet(res.minBet);
        setMaxBet(res.maxBet);
        onBalanceChange(res.balance);
        setHistory(res.history || []);
        if (res.session) {
          setSession(res.session);
          setDifficulty(res.session.difficulty);
          setLastPath(res.session.revealedPath);
        }
      })
      .catch(() => {});
  }, [onBalanceChange]);

  const handleStart = async () => {
    setBusy(true);
    setNotice(null);
    setLastPath([]);
    playArcadeSfx('click');
    try {
      const res = await apiRequest<{ session: TowerSessionView; balance: number }>(
        '/api/games/arcade/tower/start',
        { method: 'POST', body: JSON.stringify({ bet, difficulty }) }
      );
      setSession(res.session);
      onBalanceChange(res.balance);
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Unable to start.' });
    } finally {
      setBusy(false);
    }
  };

  const handlePick = async (door: number) => {
    if (!session || busy) return;
    setBusy(true);
    try {
      const res = await apiRequest<{
        crashed: boolean;
        clearedAll?: boolean;
        revealedPath?: TowerStep[];
        multiplier?: number;
        winAmount?: number;
        session?: TowerSessionView;
        balance: number;
        history?: ArcadeHistoryItem[];
      }>('/api/games/arcade/tower/pick', {
        method: 'POST',
        body: JSON.stringify({ door }),
      });

      onBalanceChange(res.balance);
      if (res.crashed) {
        playArcadeSfx('lose');
        setLastPath(res.revealedPath || []);
        setSession(null);
        if (res.history) setHistory(res.history);
        setNotice({ kind: 'lose', text: 'Trap triggered! Climb again.' });
      } else if (res.clearedAll) {
        playArcadeSfx('big_win');
        setLastPath(res.revealedPath || []);
        setSession(null);
        if (res.history) setHistory(res.history);
        setNotice({
          kind: 'win',
          text: `Tower Summit! Won ${formatPKR(res.winAmount || 0)} (${res.multiplier}×)`,
        });
      } else if (res.session) {
        playArcadeSfx('win');
        setSession(res.session);
        setLastPath(res.session.revealedPath);
      }
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Pick failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCashout = async () => {
    if (!session || session.currentFloor === 0 || busy) return;
    setBusy(true);
    try {
      const res = await apiRequest<{
        multiplier: number;
        winAmount: number;
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/arcade/tower/cashout', { method: 'POST' });
      playArcadeSfx(res.multiplier >= 3 ? 'big_win' : 'win');
      setSession(null);
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      setNotice({
        kind: 'win',
        text: `Cashed out ${formatPKR(res.winAmount)} at ${res.multiplier.toFixed(2)}×!`,
      });
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Cashout failed.' });
    } finally {
      setBusy(false);
    }
  };

  const doorCount = DOORS_BY_DIFF[difficulty];
  const activeFloor = session ? session.currentFloor : -1;
  const pathToShow = session ? session.revealedPath : lastPath;

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader
        title="Tower Climb"
        subtitle="8-Floor Golden Temple · Avoid Fire Traps & Climb Higher"
        balance={balance}
        onBack={onBack}
        accentColor="#F5B942"
      />

      <div className="max-w-5xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 flex-1">
        <div className="rounded-2xl bg-gradient-to-b from-[#1E1710] to-[#0E0D0C] border border-[#3E2E17] p-4 space-y-2.5">
          {Array.from({ length: 8 }, (_, idx) => 7 - idx).map((floor) => {
            const step = pathToShow.find((p) => p.floor === floor);
            const isCurrent = floor === activeFloor;
            return (
              <div key={floor} className="flex items-center gap-2">
                <span className={`w-10 text-xs font-mono font-bold tabular-nums shrink-0 ${isCurrent ? 'text-[#F5B942]' : 'text-neutral-500'}`}>
                  F{floor + 1}
                </span>
                <div className={`flex-1 grid gap-2 ${doorCount === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
                  {Array.from({ length: doorCount }, (_, door) => {
                    const isPicked = step?.picked === door;
                    const isTrap = step ? step.traps.includes(door) : false;
                    return (
                      <button
                        key={door}
                        type="button"
                        disabled={!isCurrent || busy}
                        onClick={() => handlePick(door)}
                        className={`h-11 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                          isPicked && isTrap
                            ? 'bg-[#E5092F]/80 border-[#FF6B84] text-white'
                            : isPicked && !isTrap
                            ? 'bg-gradient-to-r from-[#28B800] to-[#1D8C00] border-[#6BFF4F] text-white shadow-[0_0_12px_rgba(40,184,0,0.45)]'
                            : isTrap
                            ? 'bg-[#2C1418] border-[#E5092F]/35 text-rose-400'
                            : isCurrent
                            ? 'bg-[#2B2217] hover:bg-[#3A2D1C] border-[#F5B942]/60 text-[#F5B942]'
                            : 'bg-[#171412] border-white/5 text-neutral-600 cursor-default'
                        }`}
                      >
                        {isTrap ? (
                          <Flame className="w-4 h-4" />
                        ) : isPicked ? (
                          <Crown className="w-4 h-4" />
                        ) : (
                          <DoorOpen className="w-4 h-4" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {notice && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold text-center mt-2 ${
                notice.kind === 'win'
                  ? 'bg-[#28B800]/15 border border-[#28B800]/40 text-[#9DF78A]'
                  : notice.kind === 'lose'
                  ? 'bg-[#E5092F]/15 border border-[#E5092F]/40 text-rose-200'
                  : 'bg-amber-500/15 border border-amber-500/40 text-amber-200'
              }`}
            >
              {notice.text}
            </div>
          )}

          <div className="pt-2">
            <HistoryStrip items={history} />
          </div>
        </div>

        <div className="rounded-2xl bg-[#16181F] border border-white/10 p-4 space-y-4 h-fit">
          <BetAmountBar
            bet={bet}
            minBet={minBet}
            maxBet={maxBet}
            balance={balance}
            disabled={Boolean(session)}
            onChange={setBet}
          />

          <div className="space-y-2">
            <span className="text-[11px] text-neutral-400 block">Difficulty</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['easy', 'medium', 'hard'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={Boolean(session)}
                  onClick={() => setDifficulty(d)}
                  className={`h-9 rounded-lg text-xs font-bold capitalize cursor-pointer disabled:opacity-40 ${
                    difficulty === d
                      ? 'bg-[#F5B942] text-black'
                      : 'bg-[#222530] hover:bg-[#2E3240] text-neutral-300'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {session ? (
            <button
              type="button"
              disabled={busy || session.currentFloor === 0}
              onClick={handleCashout}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[#28B800] to-[#1D9400] hover:brightness-110 disabled:opacity-50 text-white font-display font-bold text-sm shadow-lg cursor-pointer"
            >
              {session.currentFloor === 0
                ? 'Choose a Floor 1 Door'
                : `Cash Out ${formatPKR(session.potentialWin)} (${session.multiplier.toFixed(2)}×)`}
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || bet < minBet}
              onClick={handleStart}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[#F5B942] to-[#D99416] hover:brightness-110 disabled:opacity-50 text-black font-display font-bold text-sm shadow-lg cursor-pointer"
            >
              {busy ? 'Starting...' : `Start Climb · ${formatPKR(bet)}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
