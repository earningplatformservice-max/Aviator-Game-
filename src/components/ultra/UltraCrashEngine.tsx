import React, { useEffect, useRef, useState } from 'react';
import { Flame, Play, Zap } from 'lucide-react';
import { apiRequest, formatPKR } from '../../lib/api';
import type { UltraGameId } from '../../types';
import { ultraSfx } from './ultraAudio';
import { ULTRA_CLIENT_CATALOG } from './ultraCatalog';
import { BetChipBar, UltraGameShell, UltraHistoryItem } from './UltraGameShell';

interface UltraCrashEngineProps {
  gameId: UltraGameId;
  onBack: () => void;
  onBalanceChange: (b: number) => void;
}

export function UltraCrashEngine({ gameId, onBack, onBalanceChange }: UltraCrashEngineProps) {
  const meta = ULTRA_CLIENT_CATALOG[gameId];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const bustRef = useRef<number>(1);
  const tokenRef = useRef<string>('');
  const phaseRef = useRef<'IDLE' | 'FLYING' | 'CASHED' | 'CRASHED'>('IDLE');

  const [balance, setBalance] = useState(0);
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [autoCashout, setAutoCashout] = useState('2.50');
  const [phase, setPhase] = useState<'IDLE' | 'FLYING' | 'CASHED' | 'CRASHED'>('IDLE');
  const [mult, setMult] = useState(1.0);
  const [statusText, setStatusText] = useState('Ready for launch');
  const [error, setError] = useState('');
  const [history, setHistory] = useState<UltraHistoryItem[]>([]);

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
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [gameId, onBalanceChange]);

  const drawCanvas = (curMult: number, curPhase: typeof phase, tSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Rich background gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, meta.bgTo);
    bg.addColorStop(1, meta.bgFrom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 60; x < w; x += 80) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 40; y < h; y += 52) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const progress = Math.min(1, tSec / 9);
    const padX = 42;
    const padBottom = 38;
    const endX = padX + (w - padX * 2) * Math.max(0.05, progress);
    const normH = Math.min(1, Math.log(Math.max(1, curMult)) / Math.log(20));
    const endY = h - padBottom - (h - padBottom - 44) * normH;

    // Area under curve
    const areaGrad = ctx.createLinearGradient(0, endY, 0, h);
    const accent = curPhase === 'CRASHED' ? '#EF4444' : curPhase === 'CASHED' ? '#10B981' : meta.accent;
    areaGrad.addColorStop(0, `${accent}55`);
    areaGrad.addColorStop(1, `${accent}00`);
    ctx.beginPath();
    ctx.moveTo(padX, h - padBottom);
    ctx.quadraticCurveTo(padX + (endX - padX) * 0.55, h - padBottom - (h - padBottom - endY) * 0.18, endX, endY);
    ctx.lineTo(endX, h - padBottom);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // Curve stroke
    ctx.beginPath();
    ctx.moveTo(padX, h - padBottom);
    ctx.quadraticCurveTo(padX + (endX - padX) * 0.55, h - padBottom - (h - padBottom - endY) * 0.18, endX, endY);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Head glow / explosion burst
    if (curPhase === 'CRASHED') {
      const boom = ctx.createRadialGradient(endX, endY, 4, endX, endY, 44);
      boom.addColorStop(0, '#FEF08A');
      boom.addColorStop(0.4, '#EF4444');
      boom.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = boom;
      ctx.beginPath(); ctx.arc(endX, endY, 44, 0, Math.PI * 2); ctx.fill();
    } else {
      const halo = ctx.createRadialGradient(endX, endY, 2, endX, endY, 26);
      halo.addColorStop(0, '#FFFFFF');
      halo.addColorStop(0.45, accent);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(endX, endY, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(endX, endY, 6, 0, Math.PI * 2); ctx.fill();
    }
  };

  useEffect(() => {
    drawCanvas(1, 'IDLE', 0);
  });

  const doCashout = async (targetMult: number) => {
    if (phaseRef.current !== 'FLYING' || !tokenRef.current) return;
    phaseRef.current = 'CASHED';
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const token = tokenRef.current;
    tokenRef.current = '';
    try {
      const res = await apiRequest<{
        won: boolean;
        multiplier: number;
        bustMultiplier: number;
        winAmount: number;
        balance: number;
        entry: UltraHistoryItem;
      }>(`/api/ultra/${gameId}/crash-cashout`, {
        method: 'POST',
        body: JSON.stringify({ token, multiplier: targetMult }),
      });
      setBalance(res.balance);
      onBalanceChange(res.balance);
      setHistory((prev) => [res.entry, ...prev].slice(0, 20));
      if (res.won) {
        setPhase('CASHED');
        setMult(res.multiplier);
        setStatusText(`Won +${formatPKR(res.winAmount)} @ ${res.multiplier.toFixed(2)}× (bust ${res.bustMultiplier.toFixed(2)}×)`);
        ultraSfx.win();
      } else {
        setPhase('CRASHED');
        setMult(res.bustMultiplier);
        setStatusText(`Crashed at ${res.bustMultiplier.toFixed(2)}×`);
        ultraSfx.boom();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Cashout failed.');
    }
  };

  const handleLaunch = async () => {
    if (phaseRef.current === 'FLYING') return;
    setError('');
    try {
      const res = await apiRequest<{ token: string; bustMultiplier: number; balance: number }>(
        `/api/ultra/${gameId}/crash-start`,
        {
          method: 'POST',
          body: JSON.stringify({ bet }),
        }
      );
      setBalance(res.balance);
      onBalanceChange(res.balance);
      tokenRef.current = res.token;
      bustRef.current = res.bustMultiplier;
      startRef.current = performance.now();
      phaseRef.current = 'FLYING';
      setPhase('FLYING');
      setMult(1.0);
      setStatusText('Flying... Tap CASH OUT!');
      ultraSfx.launch();

      const autoTarget = Math.max(1.05, Number(autoCashout) || 9999);
      const tick = (now: number) => {
        if (phaseRef.current !== 'FLYING') return;
        const tSec = (now - startRef.current) / 1000;
        const cur = Math.round(Math.exp(tSec * 0.24) * 100) / 100;
        if (cur >= bustRef.current) {
          phaseRef.current = 'CRASHED';
          setPhase('CRASHED');
          setMult(bustRef.current);
          setStatusText(`CRASHED @ ${bustRef.current.toFixed(2)}×`);
          drawCanvas(bustRef.current, 'CRASHED', tSec);
          ultraSfx.boom();
          const finishedToken = tokenRef.current;
          tokenRef.current = '';
          void apiRequest<{ balance: number; entry?: UltraHistoryItem }>(
            `/api/ultra/${gameId}/crash-finish`,
            { method: 'POST', body: JSON.stringify({ token: finishedToken }) }
          ).then((done) => {
            if (done.entry) setHistory((prev) => [done.entry!, ...prev].slice(0, 20));
          }).catch(() => {});
          return;
        }
        setMult(cur);
        drawCanvas(cur, 'FLYING', tSec);
        if (autoCashout && cur >= autoTarget) {
          void doCashout(autoTarget);
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Launch failed.');
    }
  };

  return (
    <UltraGameShell gameId={gameId} balance={balance} history={history} onBack={onBack}>
      <div className="rounded-2xl bg-[#101218] border border-white/15 overflow-hidden shadow-2xl">
        <div className="relative h-64 sm:h-80 w-full">
          <canvas ref={canvasRef} width={860} height={340} className="w-full h-full block" />
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
            <div
              className={`font-mono text-5xl sm:text-7xl font-black tabular-nums drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)] ${
                phase === 'CRASHED' ? 'text-rose-400' : phase === 'CASHED' ? 'text-emerald-400' : 'text-white'
              }`}
            >
              {mult.toFixed(2)}×
            </div>
            <div className="mt-2 px-3 py-1 rounded-md bg-black/55 backdrop-blur-sm text-xs font-semibold text-neutral-100">
              {statusText}
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-[#12141B] border-t border-white/10 grid grid-cols-1 md:grid-cols-[1fr_140px_auto] gap-3 items-end">
          <BetChipBar bet={bet} minBet={minBet} maxBet={maxBet} disabled={phase === 'FLYING'} onChange={setBet} />
          <label className="space-y-1 text-xs">
            <span className="text-neutral-400">Auto Cashout (×)</span>
            <input
              type="number"
              step="0.1"
              min="1.1"
              disabled={phase === 'FLYING'}
              value={autoCashout}
              onChange={(e) => setAutoCashout(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#090B0F] border border-white/15 font-mono text-white"
            />
          </label>
          {phase === 'FLYING' ? (
            <button
              type="button"
              onClick={() => void doCashout(mult)}
              className="h-12 px-7 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#15803D] text-white font-display font-black text-sm inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(34,197,94,0.45)] cursor-pointer whitespace-nowrap"
            >
              <Zap className="w-4 h-4" />
              CASH OUT {formatPKR(bet * mult)}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLaunch}
              className="h-12 px-8 rounded-xl bg-gradient-to-r from-[#F97316] to-[#DC2626] hover:brightness-110 text-white font-display font-black text-sm inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(249,115,22,0.4)] cursor-pointer whitespace-nowrap"
            >
              {phase === 'CRASHED' ? <Flame className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              {phase === 'IDLE' ? 'LAUNCH' : 'FLY AGAIN'}
            </button>
          )}
        </div>
        {error && <div className="px-4 pb-3 text-xs text-rose-400">{error}</div>}
      </div>
    </UltraGameShell>
  );
}
