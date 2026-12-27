import React, { useEffect, useState } from 'react';
import { Bomb, Gem } from 'lucide-react';
import { apiRequest, formatPKR } from '../../lib/api';
import {
  ArcadeHeader,
  ArcadeHistoryItem,
  BetAmountBar,
  HistoryStrip,
  playArcadeSfx,
} from './arcadeUi';

interface MinesSessionView {
  id: string;
  bet: number;
  minesCount: number;
  revealed: number[];
  multiplier: number;
  potentialWin: number;
  nextMultiplier: number;
}

export function MinesGame({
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
  const [minesCount, setMinesCount] = useState(3);
  const [session, setSession] = useState<MinesSessionView | null>(null);
  const [revealedMines, setRevealedMines] = useState<number[]>([]);
  const [lastRevealed, setLastRevealed] = useState<number[]>([]);
  const [boomTile, setBoomTile] = useState<number | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'win' | 'lose' | 'err'; text: string } | null>(null);

  useEffect(() => {
    apiRequest<{
      minBet: number;
      maxBet: number;
      balance: number;
      history: ArcadeHistoryItem[];
      session: MinesSessionView | null;
    }>('/api/games/arcade/mines/state')
      .then((res) => {
        setMinBet(res.minBet);
        setMaxBet(res.maxBet);
        onBalanceChange(res.balance);
        setHistory(res.history || []);
        if (res.session) {
          setSession(res.session);
          setLastRevealed(res.session.revealed);
          setMinesCount(res.session.minesCount);
          setBet(res.session.bet);
        }
      })
      .catch(() => {});
  }, [onBalanceChange]);

  const handleStart = async () => {
    setBusy(true);
    setNotice(null);
    setBoomTile(null);
    setRevealedMines([]);
    setLastRevealed([]);
    playArcadeSfx('click');
    try {
      const res = await apiRequest<{ session: MinesSessionView; balance: number }>(
        '/api/games/arcade/mines/start',
        {
          method: 'POST',
          body: JSON.stringify({ bet, minesCount }),
        }
      );
      setSession(res.session);
      onBalanceChange(res.balance);
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Unable to start.' });
    } finally {
      setBusy(false);
    }
  };

  const handleTile = async (tile: number) => {
    if (!session || busy || session.revealed.includes(tile)) return;
    setBusy(true);
    try {
      const res = await apiRequest<{
        crashed: boolean;
        clearedAll?: boolean;
        tile: number;
        minePositions?: number[];
        revealed?: number[];
        multiplier?: number;
        winAmount?: number;
        session?: MinesSessionView;
        balance: number;
        history?: ArcadeHistoryItem[];
      }>('/api/games/arcade/mines/pick', {
        method: 'POST',
        body: JSON.stringify({ tile }),
      });

      onBalanceChange(res.balance);
      if (res.crashed) {
        playArcadeSfx('lose');
        setBoomTile(tile);
        setRevealedMines(res.minePositions || []);
        setLastRevealed(res.revealed || []);
        setSession(null);
        if (res.history) setHistory(res.history);
        setNotice({ kind: 'lose', text: 'Boom! Hit a mine. Try again!' });
      } else if (res.clearedAll) {
        playArcadeSfx('big_win');
        setRevealedMines(res.minePositions || []);
        setLastRevealed(res.revealed || []);
        setSession(null);
        if (res.history) setHistory(res.history);
        setNotice({
          kind: 'win',
          text: `Cleared all gems! Won ${formatPKR(res.winAmount || 0)} (${res.multiplier}×)`,
        });
      } else if (res.session) {
        playArcadeSfx('win');
        setSession(res.session);
        setLastRevealed(res.session.revealed);
      }
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCashout = async () => {
    if (!session || session.revealed.length === 0 || busy) return;
    setBusy(true);
    try {
      const res = await apiRequest<{
        minePositions: number[];
        multiplier: number;
        winAmount: number;
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/arcade/mines/cashout', { method: 'POST' });

      playArcadeSfx(res.multiplier >= 3 ? 'big_win' : 'win');
      setRevealedMines(res.minePositions || []);
      setLastRevealed(session.revealed);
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

  const shownSafe = session ? session.revealed : lastRevealed;

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader
        title="Mines"
        subtitle="5×5 Diamond Grid · Avoid Bombs & Cash Out Anytime"
        balance={balance}
        onBack={onBack}
        accentColor="#10B981"
      />

      <div className="max-w-5xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 flex-1">
        {/* 5x5 Board */}
        <div className="rounded-2xl bg-gradient-to-b from-[#131820] to-[#0D1016] border border-[#1E2B2A] p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between text-xs">
            <div className="text-neutral-400">
              Safe Gems:{' '}
              <span className="font-mono font-bold text-[#4ADE80]">
                {shownSafe.length} / {25 - minesCount}
              </span>
            </div>
            {session ? (
              <div className="font-mono font-bold text-[#F5B942] tabular-nums">
                Current: {session.multiplier.toFixed(2)}× · Next: {session.nextMultiplier.toFixed(2)}×
              </div>
            ) : (
              <div className="text-neutral-400">
                Mines: <span className="font-mono font-bold text-rose-400">{minesCount}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-5 gap-2 sm:gap-2.5 max-w-[440px] w-full mx-auto">
            {Array.from({ length: 25 }, (_, i) => {
              const isSafe = shownSafe.includes(i);
              const isMine = revealedMines.includes(i);
              const isBoom = boomTile === i;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={!session || busy || isSafe}
                  onClick={() => handleTile(i)}
                  className={`aspect-square rounded-xl border transition-all duration-200 flex items-center justify-center cursor-pointer select-none ${
                    isBoom
                      ? 'bg-gradient-to-br from-[#E5092F] to-[#7D0419] border-[#FF5E7A] shadow-[0_0_24px_rgba(229,9,47,0.65)] scale-95'
                      : isSafe
                      ? 'bg-gradient-to-br from-[#0E3F2C] to-[#082419] border-[#10B981] shadow-[0_0_16px_rgba(16,185,129,0.4)]'
                      : isMine
                      ? 'bg-[#2A151B] border-[#E5092F]/50 opacity-85'
                      : session
                      ? 'bg-gradient-to-br from-[#212733] to-[#171B24] border-white/10 hover:border-[#F5B942]/70 hover:-translate-y-0.5 active:scale-95 shadow-lg'
                      : 'bg-[#181B23] border-white/8 opacity-80 cursor-default'
                  }`}
                >
                  {isBoom || isMine ? (
                    <Bomb className={`w-6 h-6 sm:w-7 sm:h-7 ${isBoom ? 'text-white animate-bounce' : 'text-rose-400'}`} />
                  ) : isSafe ? (
                    <Gem className="w-6 h-6 sm:w-7 sm:h-7 text-[#4ADE80] drop-shadow-[0_0_10px_rgba(74,222,128,0.85)]" />
                  ) : (
                    <span className="w-2.5 h-2.5 rounded-full bg-white/10" />
                  )}
                </button>
              );
            })}
          </div>

          {notice && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold text-center ${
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

          <HistoryStrip items={history} />
        </div>

        {/* Controls */}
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
            <div className="flex items-center justify-between text-[11px] text-neutral-400">
              <span>Number of Mines</span>
              <span className="font-mono font-bold text-rose-400">{minesCount} Mines</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 3, 5, 10, 15].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  disabled={Boolean(session)}
                  onClick={() => setMinesCount(cnt)}
                  className={`h-9 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40 ${
                    minesCount === cnt
                      ? 'bg-[#E5092F] text-white'
                      : 'bg-[#222530] hover:bg-[#2C303E] text-neutral-300'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={1}
              max={20}
              value={minesCount}
              disabled={Boolean(session)}
              onChange={(e) => setMinesCount(Number(e.target.value))}
              className="w-full accent-[#E5092F]"
            />
          </div>

          {session ? (
            <button
              type="button"
              disabled={busy || session.revealed.length === 0}
              onClick={handleCashout}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[#28B800] to-[#1D9400] hover:brightness-110 disabled:opacity-50 text-white font-display font-bold text-sm shadow-lg cursor-pointer"
            >
              {session.revealed.length === 0
                ? 'Pick a Tile to Reveal'
                : `Cash Out ${formatPKR(session.potentialWin)} (${session.multiplier.toFixed(2)}×)`}
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || bet < minBet}
              onClick={handleStart}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[#F5B942] to-[#D99416] hover:brightness-110 disabled:opacity-50 text-black font-display font-bold text-sm shadow-lg cursor-pointer"
            >
              {busy ? 'Starting...' : `Start Round · ${formatPKR(bet)}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
