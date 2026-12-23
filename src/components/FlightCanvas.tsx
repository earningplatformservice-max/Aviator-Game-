import React, { useEffect, useRef } from 'react';
import { LiveFlightSnapshot } from '../types';

interface FlightCanvasProps {
  flight: LiveFlightSnapshot;
  waitingSeconds: number;
  lastCashoutBanner: { slot: number; mult: number; amount: number } | null;
  isAdmin?: boolean;
}

export function FlightCanvas({
  flight,
  waitingSeconds,
  lastCashoutBanner,
  isAdmin = false,
}: FlightCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(flight);
  const flyAwayStartRef = useRef<number | null>(null);
  const lastPlanePosRef = useRef<{ x: number; y: number }>({ x: 80, y: 260 });

  useEffect(() => {
    const prevPhase = stateRef.current.phase;
    stateRef.current = flight;
    if (flight.phase === 'CRASHED' && prevPhase !== 'CRASHED') {
      flyAwayStartRef.current = performance.now();
    } else if (flight.phase !== 'CRASHED') {
      flyAwayStartRef.current = null;
    }
  }, [flight]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const drawPlane = (
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      angleRad: number,
      tSec: number,
      isFlying: boolean
    ) => {
      c.save();
      c.translate(x, y);
      c.rotate(angleRad);

      // Subtle tail glow when flying
      if (isFlying) {
        const flicker = 0.85 + Math.sin(tSec * 40) * 0.2;
        const glow = c.createRadialGradient(-24, 0, 2, -24, 0, 26 * flicker);
        glow.addColorStop(0, 'rgba(255, 80, 110, 0.95)');
        glow.addColorStop(0.5, 'rgba(229, 9, 47, 0.55)');
        glow.addColorStop(1, 'rgba(229, 9, 47, 0)');
        c.fillStyle = glow;
        c.beginPath();
        c.arc(-24, 0, 26 * flicker, 0, Math.PI * 2);
        c.fill();
      }

      // Propeller blur at nose
      const propLen = 11 + Math.sin(tSec * 65) * 4;
      c.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(29, -propLen);
      c.lineTo(29, propLen);
      c.stroke();

      c.shadowColor = 'rgba(229, 9, 47, 0.85)';
      c.shadowBlur = 14;

      // Tail fin
      c.fillStyle = '#E5092F';
      c.beginPath();
      c.moveTo(-22, -2);
      c.lineTo(-29, -15);
      c.lineTo(-14, -5);
      c.closePath();
      c.fill();

      // Rear stabilizer
      c.fillStyle = '#B90726';
      c.beginPath();
      c.moveTo(-20, 3);
      c.lineTo(-27, 9);
      c.lineTo(-12, 5);
      c.closePath();
      c.fill();

      // Classic crimson fuselage
      c.fillStyle = '#F01038';
      c.beginPath();
      c.moveTo(29, 0);
      c.quadraticCurveTo(14, -9, -18, -4);
      c.lineTo(-22, 4);
      c.quadraticCurveTo(8, 10, 29, 0);
      c.closePath();
      c.fill();

      // Swept wing
      c.fillStyle = '#C8082A';
      c.beginPath();
      c.moveTo(4, 1);
      c.lineTo(-12, 16);
      c.lineTo(-18, 13);
      c.lineTo(-7, 1);
      c.closePath();
      c.fill();

      // Highlight ridge
      c.shadowBlur = 0;
      c.fillStyle = '#FF6B85';
      c.beginPath();
      c.moveTo(20, -1);
      c.quadraticCurveTo(5, -6, -12, -2);
      c.lineTo(-10, 0);
      c.quadraticCurveTo(6, -3, 20, -1);
      c.closePath();
      c.fill();

      // Cockpit
      c.fillStyle = '#1E1B2E';
      c.beginPath();
      c.moveTo(12, -2);
      c.quadraticCurveTo(5, -8, -3, -2);
      c.closePath();
      c.fill();

      c.restore();
    };

    const render = (now: number) => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const s = stateRef.current;
      const padLeft = 28;
      const padBottom = 26;
      const padTop = 22;
      const padRight = 24;
      const plotW = w - padLeft - padRight;
      const plotH = h - padTop - padBottom;
      const originX = padLeft;
      const originY = h - padBottom;
      const tSec = now / 1000;

      // 1. Pitch-black base
      ctx.fillStyle = '#070709';
      ctx.fillRect(0, 0, w, h);

      // 2. Rotating classic sunburst rays radiating from bottom-left origin
      ctx.save();
      ctx.beginPath();
      ctx.rect(originX, 0, w - originX, originY);
      ctx.clip();

      const rayCount = 26;
      const rayRadius = Math.hypot(w, h) * 1.15;
      const rotSpeed = s.phase === 'FLYING' ? 0.08 : 0.015;
      const baseRot = tSec * rotSpeed;

      for (let i = 0; i < rayCount; i++) {
        if (i % 2 === 0) continue;
        const a0 = baseRot + (i / rayCount) * Math.PI * 2;
        const a1 = baseRot + ((i + 1) / rayCount) * Math.PI * 2;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.028)';
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.arc(originX, originY, rayRadius, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 3. Center atmospheric glow matching reference screenshot (purple/magenta -> gold at 10x+)
      let centerGlowColor = 'rgba(59, 130, 246, 0.22)';
      if (s.phase === 'CRASHED') {
        centerGlowColor = 'rgba(229, 9, 47, 0.26)';
      } else if (s.multiplier >= 10) {
        centerGlowColor = 'rgba(192, 38, 211, 0.34)';
      } else if (s.multiplier >= 2) {
        centerGlowColor = 'rgba(124, 58, 237, 0.32)';
      }

      const centerGrad = ctx.createRadialGradient(
        w * 0.45,
        h * 0.48,
        14,
        w * 0.45,
        h * 0.48,
        Math.max(w, h) * 0.48
      );
      centerGrad.addColorStop(0, centerGlowColor);
      centerGrad.addColorStop(1, 'rgba(7, 7, 9, 0)');
      ctx.fillStyle = centerGrad;
      ctx.fillRect(0, 0, w, h);

      // 4. Dotted aviation axis lines & subtle dots
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(originX, 8);
      ctx.lineTo(originX, originY);
      ctx.lineTo(w - 8, originY);
      ctx.stroke();

      // Scrolling dots along left Y-axis and bottom X-axis
      const dotScrollX = s.phase === 'FLYING' ? (s.elapsedMs * 0.04) % 44 : 0;
      const dotScrollY = s.phase === 'FLYING' ? (s.elapsedMs * 0.026) % 34 : 0;

      ctx.fillStyle = '#3B82F6';
      for (let gy = originY - 22 + dotScrollY; gy > 14; gy -= 34) {
        if (gy >= originY - 4) continue;
        ctx.beginPath();
        ctx.arc(originX - 11, gy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      for (let gx = originX + 28 - dotScrollX; gx < w - 16; gx += 44) {
        if (gx <= originX + 4) continue;
        ctx.beginPath();
        ctx.arc(gx, originY + 11, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Curve + Crimson Red Plane
      if (s.phase === 'WAITING') {
        const bob = Math.sin(tSec * 2.8) * 3;
        drawPlane(ctx, originX + 34, originY - 20 + bob, -0.08, tSec, false);
        lastPlanePosRef.current = { x: originX + 34, y: originY - 20 };
      } else if (s.phase === 'FLYING') {
        const progress = Math.min(1, s.elapsedMs / 9000);
        const easedX = 1 - Math.pow(1 - progress, 1.5);
        const hoverX = progress >= 1 ? Math.sin(tSec * 1.7) * 9 : 0;
        const hoverY = progress >= 1 ? Math.cos(tSec * 2.1) * 11 : 0;

        const targetX = originX + 26 + plotW * 0.84 * easedX + hoverX;
        const multNorm = Math.min(1, Math.log(Math.max(1, s.multiplier)) / Math.log(12));
        const targetY = originY - 18 - plotH * (0.14 + multNorm * 0.72) + hoverY;

        lastPlanePosRef.current = { x: targetX, y: targetY };

        const ctrlX = originX + (targetX - originX) * 0.62;
        const ctrlY = originY - (originY - targetY) * 0.08;

        // Filled crimson gradient under curve (matching screenshot)
        const areaGrad = ctx.createLinearGradient(originX, targetY, originX, originY);
        areaGrad.addColorStop(0, 'rgba(229, 9, 47, 0.52)');
        areaGrad.addColorStop(0.65, 'rgba(180, 12, 42, 0.25)');
        areaGrad.addColorStop(1, 'rgba(120, 6, 26, 0.06)');

        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, targetX, targetY);
        ctx.lineTo(targetX, originY);
        ctx.closePath();
        ctx.fillStyle = areaGrad;
        ctx.fill();

        // Crisp crimson curve stroke
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, targetX, targetY);
        ctx.strokeStyle = '#FF1E42';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.shadowColor = '#FF1E42';
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;

        const dx = 2 * (targetX - ctrlX);
        const dy = 2 * (targetY - ctrlY);
        const angle = Math.atan2(dy, dx);
        drawPlane(ctx, targetX, targetY, Math.max(-0.52, Math.min(-0.08, angle)), tSec, true);
      } else if (s.phase === 'CRASHED') {
        const elapsedSinceCrash = flyAwayStartRef.current
          ? (now - flyAwayStartRef.current) / 1000
          : 0.4;
        const flyDist = Math.min(elapsedSinceCrash * 540, w + 180);
        const startPos = lastPlanePosRef.current;
        const fx = startPos.x + flyDist * 1.15;
        const fy = startPos.y - flyDist * 0.52;

        if (fx < w + 80 && fy > -80) {
          drawPlane(ctx, fx, fy, -0.4, tSec, true);
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const progressPct =
    flight.phase === 'WAITING'
      ? Math.max(0, Math.min(100, (flight.countdownMs / (waitingSeconds * 1000)) * 100))
      : 0;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[230px] sm:h-[280px] lg:h-[315px] rounded-2xl overflow-hidden bg-[#070709] border border-[#E5092F]/35 shadow-[0_0_28px_rgba(229,9,47,0.12),inset_0_0_40px_rgba(124,58,237,0.08)] select-none"
    >
      <canvas ref={canvasRef} className="relative z-10 w-full h-full block" />

      {/* Quiet round info top-left (mode visible to admin only) */}
      <div className="absolute top-2.5 left-7 z-20 flex items-center gap-2 text-[11px] text-neutral-400 font-mono tabular-nums">
        <span>#{flight.roundNumber}</span>
        {isAdmin && flight.flightMode && (
          <>
            <span aria-hidden="true">·</span>
            <span>
              {flight.flightMode === 'auto'
                ? 'Auto'
                : flight.flightMode === 'manual'
                ? 'Manual'
                : 'Free Fly'}
            </span>
          </>
        )}
      </div>

      {/* Cashout Toast */}
      {lastCashoutBanner && (
        <div className="absolute top-2.5 right-3 z-20 px-3 py-1 rounded-lg bg-[#28A745] text-white text-xs font-bold font-mono tabular-nums shadow-lg">
          Cashed out {lastCashoutBanner.amount.toLocaleString('en-PK')} PKR @{' '}
          {lastCashoutBanner.mult.toFixed(2)}x
        </div>
      )}

      {/* Center Readout Overlay */}
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-4 text-center">
        {flight.phase === 'WAITING' && (
          <div className="flex flex-col items-center">
            <span className="font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-neutral-200">
              Waiting for next round
            </span>
            <span className="font-mono text-3xl sm:text-4xl font-bold text-white tabular-nums mt-1">
              {(flight.countdownMs / 1000).toFixed(1)}s
            </span>
            <div className="mt-2.5 w-44 sm:w-52 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
              <div
                className="h-full bg-[#E5092F] transition-[width] duration-100 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {flight.phase === 'FLYING' && (
          <div className="font-display text-5xl sm:text-6xl lg:text-7xl font-extrabold text-white tabular-nums tracking-tight drop-shadow-[0_6px_26px_rgba(0,0,0,0.85)]">
            {flight.multiplier.toFixed(2)}x
          </div>
        )}

        {flight.phase === 'CRASHED' && (
          <div className="flex flex-col items-center">
            <span className="font-display text-base sm:text-lg font-bold uppercase tracking-wider text-white/90">
              Flew away!
            </span>
            <span className="font-display text-5xl sm:text-6xl font-extrabold text-[#E5092F] tabular-nums tracking-tight mt-0.5 drop-shadow-[0_6px_22px_rgba(229,9,47,0.55)]">
              {flight.multiplier.toFixed(2)}x
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
