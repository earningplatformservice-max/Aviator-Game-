import React, { useEffect, useRef, useState } from 'react';
import { Play, Target, Trophy } from 'lucide-react';
import { apiRequest, formatPKR } from '../../lib/api';
import type { UltraGameId } from '../../types';
import { ultraSfx } from './ultraAudio';
import { ULTRA_CLIENT_CATALOG } from './ultraCatalog';
import { BetChipBar, UltraGameShell, UltraHistoryItem } from './UltraGameShell';

interface UltraArcadeActionEngineProps {
  gameId: UltraGameId;
  onBack: () => void;
  onBalanceChange: (b: number) => void;
}

const LANE_COLORS = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#A855F7', '#EC4899'];

export function UltraArcadeActionEngine({ gameId, onBack, onBalanceChange }: UltraArcadeActionEngineProps) {
  const meta = ULTRA_CLIENT_CATALOG[gameId];
  const isPlinko = gameId === 'plinko_x1000';
  const isRace = gameId === 'horse_derby' || gameId === 'greyhound_sprint';
  const isCricket = gameId === 'cricket_super_over';
  const isBoxing = gameId === 'boxing_ko';

  const [balance, setBalance] = useState(0);
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [choice, setChoice] = useState(isRace ? '1' : isCricket ? 'LOFT' : isBoxing ? 'HOOK' : 'TL');
  const [busy, setBusy] = useState(false);
  const [resultMsg, setResultMsg] = useState('');
  const [wonLast, setWonLast] = useState<boolean | null>(null);
  const [keeperZone, setKeeperZone] = useState<string | null>(null);
  const [raceProgress, setRaceProgress] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [winnerLane, setWinnerLane] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<UltraHistoryItem[]>([]);

  const plinkoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const slots = [100, 26, 9, 4, 2, 0.5, 0.2, 0.5, 2, 4, 9, 26, 100];

  useEffect(() => {
    void apiRequest<{
      balance: number;
      config: { minBet: number; maxBet: number };
      history: UltraHistoryItem[];
    }>(`/api/ultra/${gameId}/state`).then((res) => {
      setBalance(res.balance);
      onBalanceChange(res.balance);
      setMinBet(res.config.minBet);
      setMaxBet(res.config.maxBet);
      setBet((b) => Math.max(res.config.minBet, Math.min(res.config.maxBet, b)));
      setHistory(res.history || []);
    }).catch(() => {});
  }, [gameId, onBalanceChange]);

  const drawPlinko = (ball?: { x: number; y: number }, activeSlot?: number) => {
    const canvas = plinkoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(0, 0, w, h);

    const rows = 12;
    const topY = 30;
    const stepY = 20;
    const gapX = 32;
    for (let r = 0; r < rows; r += 1) {
      const count = r + 3;
      const startX = w / 2 - ((count - 1) * gapX) / 2;
      for (let c = 0; c < count; c += 1) {
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.arc(startX + c * gapX, topY + r * stepY, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const slotW = w / slots.length;
    slots.forEach((m, idx) => {
      const isHit = activeSlot === idx;
      ctx.fillStyle = isHit ? '#FACC15' : m >= 26 ? '#DC2626' : m >= 4 ? '#D97706' : '#1E293B';
      ctx.fillRect(idx * slotW + 2, h - 32, slotW - 4, 24);
      ctx.fillStyle = isHit ? '#111214' : '#FFFFFF';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${m}×`, idx * slotW + slotW / 2, h - 16);
    });

    if (ball) {
      ctx.fillStyle = '#FDE047';
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  };

  useEffect(() => {
    if (isPlinko) drawPlinko();
  });

  const handlePlay = async (overrideChoice?: string) => {
    if (busy) return;
    const activeChoice = overrideChoice ?? choice;
    setError('');
    setBusy(true);
    setWonLast(null);
    setKeeperZone(null);
    setWinnerLane(null);
    ultraSfx.kick();

    try {
      const res = await apiRequest<{
        won: boolean;
        winAmount: number;
        multiplier: number;
        balance: number;
        summary: string;
        payload: {
          path?: number[];
          slotIndex?: number;
          winner?: number;
          finishOrder?: number[];
          keeperZone?: string;
        };
        entry: UltraHistoryItem;
      }>(`/api/ultra/${gameId}/play`, {
        method: 'POST',
        body: JSON.stringify({ bet, choice: activeChoice }),
      });

      if (isPlinko && res.payload.path) {
        const path = res.payload.path;
        let x = 260;
        for (let i = 0; i < path.length; i += 1) {
          x += path[i] === 1 ? 16 : -16;
          drawPlinko({ x, y: 30 + i * 20 });
          ultraSfx.pegClack();
          await new Promise((r) => window.setTimeout(r, 70));
        }
        drawPlinko({ x, y: 274 }, res.payload.slotIndex);
      } else if (isRace && res.payload.winner) {
        const winner = res.payload.winner;
        const progress = [0, 0, 0, 0, 0, 0];
        for (let step = 0; step < 18; step += 1) {
          for (let lane = 0; lane < 6; lane += 1) {
            const boost = lane + 1 === winner ? 6.2 : 3.5 + Math.random() * 2.8;
            progress[lane] = Math.min(lane + 1 === winner ? 96 : 90, progress[lane] + boost);
          }
          setRaceProgress([...progress]);
          await new Promise((r) => window.setTimeout(r, 75));
        }
        setWinnerLane(winner);
      } else {
        await new Promise((r) => window.setTimeout(r, 380));
        if (res.payload.keeperZone) setKeeperZone(res.payload.keeperZone);
      }

      setBalance(res.balance);
      onBalanceChange(res.balance);
      setHistory((prev) => [res.entry, ...prev].slice(0, 20));
      setWonLast(res.won);
      setResultMsg(
        res.won
          ? `WIN +${formatPKR(res.winAmount)} (${res.multiplier.toFixed(2)}×) · ${res.summary}`
          : res.summary
      );
      if (res.won) ultraSfx.bigWin();
      else ultraSfx.loss();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <UltraGameShell gameId={gameId} balance={balance} history={history} onBack={onBack}>
      <div className="rounded-2xl bg-[#101218] border border-white/15 overflow-hidden shadow-2xl">
        <div
          className="p-4 sm:p-6 min-h-[300px] flex flex-col items-center justify-center gap-4"
          style={{ background: `radial-gradient(ellipse at center, ${meta.bgFrom} 0%, ${meta.bgTo} 100%)` }}
        >
          {isPlinko ? (
            <canvas ref={plinkoCanvasRef} width={520} height={310} className="w-full max-w-[520px] rounded-xl border border-white/15 shadow-inner" />
          ) : isRace ? (
            <div className="w-full max-w-2xl space-y-2.5">
              {LANE_COLORS.map((clr, idx) => {
                const lane = idx + 1;
                const picked = Number(choice) === lane;
                const isWinner = winnerLane === lane;
                return (
                  <button
                    key={lane}
                    type="button"
                    onClick={() => { ultraSfx.click(); setChoice(String(lane)); }}
                    className={`w-full rounded-xl p-2 border transition-colors text-left cursor-pointer ${
                      picked ? 'bg-white/15 border-[#F5B942]' : 'bg-black/35 border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                      <span className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full text-white flex items-center justify-center text-[10px]" style={{ backgroundColor: clr }}>
                          {lane}
                        </span>
                        {gameId === 'horse_derby' ? `Horse #${lane}` : `Runner #${lane}`}
                        {isWinner && <Trophy className="w-3.5 h-3.5 text-[#FDE047]" />}
                      </span>
                      <span className="font-mono text-neutral-300">{picked ? 'SELECTED' : '4.8×'}</span>
                    </div>
                    <div className="h-3 rounded-full bg-black/50 overflow-hidden relative">
                      <div
                        className="h-full rounded-full transition-all duration-100"
                        style={{ width: `${Math.max(4, raceProgress[idx])}%`, backgroundColor: clr }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : isCricket ? (
            <div className="grid grid-cols-2 gap-3 w-full max-w-md">
              {[
                { id: 'LOFT', label: 'LOFTED SIX' },
                { id: 'DRIVE', label: 'COVER DRIVE' },
                { id: 'SWEEP', label: 'SWEEP SHOT' },
                { id: 'PULL', label: 'PULL SHOT' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  disabled={busy}
                  onClick={() => { setChoice(s.id); void handlePlay(s.id); }}
                  className={`h-20 rounded-2xl border-2 font-display font-black text-sm flex flex-col items-center justify-center gap-1 cursor-pointer transition-all hover:scale-[1.02] ${
                    choice === s.id
                      ? 'bg-emerald-600/35 border-[#F5B942] text-white'
                      : 'bg-black/40 border-white/20 text-neutral-200'
                  }`}
                >
                  <Target className="w-5 h-5 text-[#F5B942]" />
                  {s.label}
                </button>
              ))}
            </div>
          ) : isBoxing ? (
            <div className="grid grid-cols-3 gap-3 w-full max-w-md">
              {[
                { id: 'HOOK', label: 'LEFT HOOK' },
                { id: 'CROSS', label: 'RIGHT CROSS' },
                { id: 'UPPER', label: 'UPPERCUT' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  disabled={busy}
                  onClick={() => { setChoice(s.id); void handlePlay(s.id); }}
                  className="h-24 rounded-2xl bg-gradient-to-b from-rose-600/40 to-red-950/70 border-2 border-rose-400/60 hover:border-[#FDE047] font-display font-black text-xs sm:text-sm text-white cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>
          ) : (
            // Penalty Duel & Free Kick VIP
            <div className="w-full max-w-md rounded-2xl border-4 border-white/85 bg-gradient-to-b from-emerald-950/90 to-emerald-900/60 p-4 grid grid-cols-3 gap-3 shadow-2xl">
              {['TL', 'C', 'TR', 'BL', 'C', 'BR'].map((z, idx) => (
                <button
                  key={`${z}-${idx}`}
                  type="button"
                  disabled={busy}
                  onClick={() => { setChoice(z); void handlePlay(z); }}
                  className={`h-16 rounded-xl border-2 font-mono text-xs font-bold cursor-pointer transition-all ${
                    keeperZone === z
                      ? 'bg-rose-500/40 border-rose-300 text-white'
                      : choice === z && wonLast
                      ? 'bg-emerald-500/40 border-[#FDE047] text-white'
                      : 'bg-black/35 border-white/25 hover:border-[#FDE047] text-white'
                  }`}
                >
                  {keeperZone === z ? 'KEEPER' : z === 'TL' ? 'TOP L' : z === 'TR' ? 'TOP R' : z === 'BL' ? 'LOW L' : z === 'BR' ? 'LOW R' : 'CENTER'}
                </button>
              ))}
            </div>
          )}

          {resultMsg && (
            <div
              className={`px-4 py-1.5 rounded-lg text-xs font-bold border ${
                wonLast ? 'bg-emerald-500/20 border-emerald-300 text-emerald-200' : 'bg-rose-500/20 border-rose-300 text-rose-200'
              }`}
            >
              {resultMsg}
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5 bg-[#12141B] border-t border-white/10 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-end">
          <BetChipBar bet={bet} minBet={minBet} maxBet={maxBet} disabled={busy} onChange={setBet} />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePlay()}
            className="h-12 px-8 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#15803D] hover:brightness-110 text-white font-display font-black text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-4 h-4 fill-current" />
            {busy ? 'Playing...' : isPlinko ? 'DROP BALL' : isRace ? 'START RACE' : 'PLAY SHOT'}
          </button>
        </div>
        {error && <div className="px-4 pb-3 bg-[#12141B] text-xs text-rose-400">{error}</div>}
      </div>
    </UltraGameShell>
  );
}
