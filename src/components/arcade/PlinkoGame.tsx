import React, { useEffect, useRef, useState } from 'react';
import { apiRequest, formatPKR } from '../../lib/api';
import {
  ArcadeHeader,
  ArcadeHistoryItem,
  BetAmountBar,
  HistoryStrip,
  playArcadeSfx,
} from './arcadeUi';

const BUCKET_TABLES: Record<8 | 12 | 16, Record<'low' | 'medium' | 'high', number[]>> = {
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

function bucketColor(m: number): string {
  if (m >= 20) return '#E5092F';
  if (m >= 5) return '#F97316';
  if (m >= 2) return '#F5B942';
  if (m >= 1) return '#10B981';
  return '#374151';
}

interface ActiveBall {
  path: number[];
  rows: number;
  bucketIndex: number;
  progress: number; // 0 .. rows + 1
  winAmount: number;
  multiplier: number;
  finalBalance: number;
  history: ArcadeHistoryItem[];
  trail: Array<{ x: number; y: number }>;
  settled: boolean;
}

export function PlinkoGame({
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
  const [rows, setRows] = useState<8 | 12 | 16>(12);
  const [risk, setRisk] = useState<'low' | 'medium' | 'high'>('medium');
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);
  const [lastWin, setLastWin] = useState<{ mult: number; amount: number; idx: number } | null>(null);
  const [dropping, setDropping] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ballsRef = useRef<ActiveBall[]>([]);
  const flashBucketRef = useRef<{ idx: number; until: number } | null>(null);
  const rowsRef = useRef(rows);
  const riskRef = useRef(risk);
  rowsRef.current = rows;
  riskRef.current = risk;

  useEffect(() => {
    apiRequest<{
      minBet: number;
      maxBet: number;
      balance: number;
      history: ArcadeHistoryItem[];
    }>('/api/games/arcade/plinko/state')
      .then((res) => {
        setMinBet(res.minBet);
        setMaxBet(res.maxBet);
        onBalanceChange(res.balance);
        setHistory(res.history || []);
      })
      .catch(() => {});
  }, [onBalanceChange]);

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Studio dark backdrop
          const bg = ctx.createRadialGradient(w / 2, h * 0.25, 20, w / 2, h * 0.5, w * 0.8);
          bg.addColorStop(0, '#192238');
          bg.addColorStop(1, '#0B0E17');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          const curRows = rowsRef.current;
          const buckets = BUCKET_TABLES[curRows][riskRef.current];
          const topY = 44;
          const bottomY = h - 56;
          const rowGap = (bottomY - topY) / curRows;
          const maxSpread = w - 68;
          const colGap = maxSpread / (curRows + 1);

          // Draw glowing pegs
          for (let r = 0; r < curRows; r++) {
            const count = r + 3;
            const y = topY + r * rowGap;
            const startX = w / 2 - ((count - 1) * colGap) / 2;
            for (let c = 0; c < count; c++) {
              const x = startX + c * colGap;
              ctx.beginPath();
              ctx.arc(x, y, curRows === 16 ? 3.5 : 4.5, 0, Math.PI * 2);
              ctx.fillStyle = '#E5ECF9';
              ctx.fill();
            }
          }

          // Draw multiplier buckets
          const bw = Math.max(24, colGap - 4);
          const bStartX = w / 2 - ((buckets.length - 1) * colGap) / 2;
          const now = performance.now();
          buckets.forEach((m, idx) => {
            const bx = bStartX + idx * colGap - bw / 2;
            const isFlashing = flashBucketRef.current?.idx === idx && flashBucketRef.current.until > now;
            const by = bottomY + (isFlashing ? 12 : 8);
            ctx.fillStyle = bucketColor(m);
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, 34, 6);
            ctx.fill();
            if (isFlashing) {
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 2;
              ctx.stroke();
            }
            ctx.fillStyle = m >= 2 && m < 5 ? '#0B0D13' : '#FFFFFF';
            ctx.font = `bold ${curRows === 16 ? 9 : 11}px ui-monospace, monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${m}×`, bx + bw / 2, by + 17);
          });

          // Animate balls
          const speed = curRows === 16 ? 0.24 : 0.19;
          for (const ball of ballsRef.current) {
            if (ball.settled) continue;
            const prevStep = Math.floor(ball.progress);
            ball.progress += speed;
            const curStep = Math.min(ball.rows, Math.floor(ball.progress));
            if (curStep > prevStep && curStep < ball.rows) {
              playArcadeSfx('tick');
            }

            const frac = Math.min(1, ball.progress - curStep);
            const posAtStep = (step: number) => {
              const clamped = Math.max(0, Math.min(ball.rows, step));
              const rights = ball.path.slice(0, clamped).reduce((a, b) => a + b, 0);
              const offset = rights - clamped / 2;
              return {
                x: w / 2 + offset * colGap,
                y: topY + clamped * rowGap,
              };
            };

            const p0 = posAtStep(curStep);
            const p1 = curStep < ball.rows ? posAtStep(curStep + 1) : { x: p0.x, y: bottomY + 18 };
            const bounce = Math.sin(frac * Math.PI) * -10;
            const x = p0.x + (p1.x - p0.x) * frac;
            const y = p0.y + (p1.y - p0.y) * frac + (curStep < ball.rows ? bounce : 0);

            ball.trail.push({ x, y });
            if (ball.trail.length > 14) ball.trail.shift();

            // Trail
            for (let i = 0; i < ball.trail.length; i++) {
              const pt = ball.trail[i];
              const alpha = (i / ball.trail.length) * 0.45;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, 4 + (i / ball.trail.length) * 3, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(245, 185, 66, ${alpha})`;
              ctx.fill();
            }

            // Glowing ball
            ctx.beginPath();
            ctx.arc(x, y, 8, 0, Math.PI * 2);
            const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, 8);
            g.addColorStop(0, '#FFFFFF');
            g.addColorStop(0.5, '#F5B942');
            g.addColorStop(1, '#E5092F');
            ctx.fillStyle = g;
            ctx.fill();

            if (ball.progress >= ball.rows + 0.99) {
              ball.settled = true;
              flashBucketRef.current = { idx: ball.bucketIndex, until: now + 600 };
              onBalanceChange(ball.finalBalance);
              setHistory(ball.history);
              setLastWin({ mult: ball.multiplier, amount: ball.winAmount, idx: ball.bucketIndex });
              playArcadeSfx(ball.multiplier >= 5 ? 'big_win' : ball.multiplier >= 1 ? 'win' : 'lose');
            }
          }
          ballsRef.current = ballsRef.current.filter((b) => !b.settled);
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [onBalanceChange]);

  const handleDrop = async () => {
    setDropping(true);
    setError(null);
    playArcadeSfx('click');
    try {
      const res = await apiRequest<{
        rows: number;
        bucketIndex: number;
        path: number[];
        multiplier: number;
        winAmount: number;
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/arcade/plinko/play', {
        method: 'POST',
        body: JSON.stringify({ bet, rows, risk }),
      });

      ballsRef.current.push({
        path: res.path,
        rows: res.rows,
        bucketIndex: res.bucketIndex,
        progress: 0,
        winAmount: res.winAmount,
        multiplier: res.multiplier,
        finalBalance: res.balance,
        history: res.history || [],
        trail: [],
        settled: false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to drop ball.');
    } finally {
      setDropping(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader
        title="Plinko"
        subtitle="Real Peg Pyramid · Up to 130× Multiplier"
        balance={balance}
        onBack={onBack}
        accentColor="#F5B942"
      />

      <div className="max-w-5xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 flex-1">
        <div className="rounded-2xl bg-[#0D111C] border border-white/10 p-3 sm:p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs px-1">
            <span className="text-neutral-400">
              Board: <strong className="text-white">{rows} Rows · {risk.toUpperCase()}</strong>
            </span>
            {lastWin && (
              <span
                className={`font-mono font-bold tabular-nums ${
                  lastWin.mult >= 1 ? 'text-[#4ADE80]' : 'text-rose-400'
                }`}
              >
                Last: {lastWin.mult}× ({formatPKR(lastWin.amount)})
              </span>
            )}
          </div>

          <canvas
            ref={canvasRef}
            width={620}
            height={460}
            className="w-full h-auto rounded-xl border border-white/10 bg-[#0B0E17]"
          />

          <HistoryStrip items={history} />
        </div>

        <div className="rounded-2xl bg-[#16181F] border border-white/10 p-4 space-y-4 h-fit">
          <BetAmountBar
            bet={bet}
            minBet={minBet}
            maxBet={maxBet}
            balance={balance}
            onChange={setBet}
          />

          <div className="space-y-2">
            <span className="text-[11px] text-neutral-400 block">Risk Level</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['low', 'medium', 'high'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRisk(r)}
                  className={`h-9 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                    risk === r
                      ? 'bg-[#F5B942] text-black'
                      : 'bg-[#222530] hover:bg-[#2D3140] text-neutral-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] text-neutral-400 block">Rows</span>
            <div className="grid grid-cols-3 gap-1.5">
              {([8, 12, 16] as const).map((rc) => (
                <button
                  key={rc}
                  type="button"
                  onClick={() => setRows(rc)}
                  className={`h-9 rounded-lg text-xs font-bold cursor-pointer ${
                    rows === rc
                      ? 'bg-[#E5092F] text-white'
                      : 'bg-[#222530] hover:bg-[#2D3140] text-neutral-300'
                  }`}
                >
                  {rc} Rows
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-[#E5092F]/15 border border-[#E5092F]/40 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={dropping || bet < minBet}
            onClick={handleDrop}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#28B800] to-[#1D9400] hover:brightness-110 disabled:opacity-50 text-white font-display font-bold text-sm shadow-lg cursor-pointer"
          >
            {dropping ? 'Dropping...' : `Drop Ball · ${formatPKR(bet)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
