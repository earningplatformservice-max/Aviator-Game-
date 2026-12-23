import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Minus,
  OctagonX,
  Plane,
  Play,
  Plus,
  Rocket,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import { soundEngine } from '../lib/sound';
import {
  ActiveBet,
  CrashGameId,
  LiveFlightSnapshot,
  PublicUser,
} from '../types';

interface ExtraCrashGameProps {
  gameId: CrashGameId;
  user: PublicUser;
  snapshot: LiveFlightSnapshot;
  soundOn: boolean;
  onToggleSound: () => void;
  onBalanceUpdate: (newBalance: number) => void;
  onBackHome: () => void;
}

interface Limits {
  enabled: boolean;
  minBet: number;
  maxBet: number;
  waitingSeconds: number;
  flightSpeed: number;
}

type BetsTab = 'all' | 'my' | 'top';

export function ExtraCrashGame({
  gameId,
  user,
  snapshot,
  soundOn,
  onToggleSound,
  onBalanceUpdate,
  onBackHome,
}: ExtraCrashGameProps) {
  const isRocket = gameId === 'rocket';
  const isAdmin = user.role === 'admin';
  const title = isRocket ? 'Star Rocket' : 'Aviator X';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(snapshot);
  const flyAwayStartRef = useRef<number | null>(null);
  const lastPosRef = useRef<{ x: number; y: number }>({ x: 80, y: 240 });
  const prevPhaseRef = useRef<string>(snapshot.phase);

  const [limits, setLimits] = useState<Limits>({
    enabled: true,
    minBet: 10,
    maxBet: 25000,
    waitingSeconds: 6,
    flightSpeed: 1,
  });
  const [slot1Amt, setSlot1Amt] = useState('100');
  const [slot2Amt, setSlot2Amt] = useState('200');
  const [slot1Auto, setSlot1Auto] = useState('');
  const [slot2Auto, setSlot2Auto] = useState('');
  const [busySlot, setBusySlot] = useState<number | null>(null);
  const [betsTab, setBetsTab] = useState<BetsTab>('all');
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [quickTarget, setQuickTarget] = useState('5.0');

  const flash = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 2800);
  };

  // Load initial limits & fresh state
  useEffect(() => {
    let active = true;
    apiRequest<{ snapshot: LiveFlightSnapshot; limits: Limits }>(`/api/crash/${gameId}/state`)
      .then((res) => {
        if (!active) return;
        if (res.limits) setLimits(res.limits);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [gameId]);

  // Keep canvas ref synced & play in-game sound only while mounted here
  useEffect(() => {
    const prevPhase = stateRef.current.phase;
    stateRef.current = snapshot;
    if (snapshot.phase === 'CRASHED' && prevPhase !== 'CRASHED') {
      flyAwayStartRef.current = performance.now();
    } else if (snapshot.phase !== 'CRASHED') {
      flyAwayStartRef.current = null;
    }

    if (soundOn) {
      if (snapshot.phase === 'FLYING' && prevPhaseRef.current !== 'FLYING') {
        soundEngine.playTakeoff();
      } else if (snapshot.phase === 'CRASHED' && prevPhaseRef.current === 'FLYING') {
        soundEngine.playCrash();
      }
    }
    prevPhaseRef.current = snapshot.phase;
  }, [snapshot, soundOn]);

  // Deterministic starfield for Star Rocket
  const stars = useMemo(
    () =>
      Array.from({ length: 65 }, (_, i) => ({
        x: ((i * 73 + 17) % 100) / 100,
        y: ((i * 41 + 29) % 100) / 100,
        r: 0.7 + ((i * 19) % 10) * 0.14,
        tw: i * 0.7,
        speed: 0.4 + ((i * 11) % 7) * 0.18,
      })),
    []
  );

  // Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const drawStealthJet = (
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

      if (isFlying) {
        const flicker = 0.85 + Math.sin(tSec * 46) * 0.25;
        const plumeLen = 28 * flicker;
        const grad = c.createLinearGradient(-22, 0, -22 - plumeLen, 0);
        grad.addColorStop(0, 'rgba(255, 250, 210, 0.98)');
        grad.addColorStop(0.35, 'rgba(245, 185, 66, 0.9)');
        grad.addColorStop(1, 'rgba(229, 9, 47, 0)');
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(-20, -6);
        c.lineTo(-22 - plumeLen, 0);
        c.lineTo(-20, 6);
        c.closePath();
        c.fill();
      }

      c.shadowColor = 'rgba(245, 185, 66, 0.85)';
      c.shadowBlur = 16;

      // Delta back wing
      c.fillStyle = '#B8740D';
      c.beginPath();
      c.moveTo(10, -2);
      c.lineTo(-16, -18);
      c.lineTo(-24, -14);
      c.lineTo(-12, -2);
      c.closePath();
      c.fill();

      // Main golden stealth fuselage
      const bodyGrad = c.createLinearGradient(-24, -8, 32, 8);
      bodyGrad.addColorStop(0, '#D97706');
      bodyGrad.addColorStop(0.55, '#F5B942');
      bodyGrad.addColorStop(1, '#FFF3B0');
      c.fillStyle = bodyGrad;
      c.beginPath();
      c.moveTo(34, 0);
      c.lineTo(6, -8);
      c.lineTo(-22, -6);
      c.lineTo(-26, 0);
      c.lineTo(-22, 6);
      c.lineTo(6, 8);
      c.closePath();
      c.fill();

      // Lower delta wing
      c.fillStyle = '#E5092F';
      c.beginPath();
      c.moveTo(12, 2);
      c.lineTo(-14, 17);
      c.lineTo(-22, 13);
      c.lineTo(-8, 2);
      c.closePath();
      c.fill();

      // Canopy cockpit
      c.shadowBlur = 0;
      c.fillStyle = '#0F172A';
      c.beginPath();
      c.moveTo(18, 0);
      c.quadraticCurveTo(9, -6.5, -2, -1);
      c.quadraticCurveTo(8, 2, 18, 0);
      c.closePath();
      c.fill();

      // Glass glint
      c.strokeStyle = 'rgba(255,255,255,0.65)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(13, -1.5);
      c.lineTo(4, -3);
      c.stroke();

      c.restore();
    };

    const drawRocket = (
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      tiltRad: number,
      tSec: number,
      isFlying: boolean
    ) => {
      c.save();
      c.translate(x, y);
      c.rotate(tiltRad);

      // Roaring thruster flame underneath
      if (isFlying) {
        const flick = 0.85 + Math.sin(tSec * 52) * 0.28;
        const outerH = 38 * flick;
        const flameGrad = c.createLinearGradient(0, 22, 0, 22 + outerH);
        flameGrad.addColorStop(0, '#FFFFFF');
        flameGrad.addColorStop(0.28, '#FDE047');
        flameGrad.addColorStop(0.65, '#F97316');
        flameGrad.addColorStop(1, 'rgba(229, 9, 47, 0)');
        c.fillStyle = flameGrad;
        c.beginPath();
        c.moveTo(-9, 20);
        c.lineTo(0, 22 + outerH);
        c.lineTo(9, 20);
        c.closePath();
        c.fill();

        // Side booster plumes
        [-13, 13].forEach((bx) => {
          const bh = 20 * (0.8 + Math.cos(tSec * 44 + bx) * 0.25);
          c.fillStyle = 'rgba(56, 189, 248, 0.8)';
          c.beginPath();
          c.moveTo(bx - 3, 21);
          c.lineTo(bx, 21 + bh);
          c.lineTo(bx + 3, 21);
          c.closePath();
          c.fill();
        });
      }

      c.shadowColor = isFlying ? 'rgba(56, 189, 248, 0.7)' : 'rgba(249, 115, 22, 0.4)';
      c.shadowBlur = 14;

      // Side crimson fins
      c.fillStyle = '#E5092F';
      c.beginPath();
      c.moveTo(-10, 6);
      c.lineTo(-20, 22);
      c.lineTo(-9, 20);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(10, 6);
      c.lineTo(20, 22);
      c.lineTo(9, 20);
      c.closePath();
      c.fill();

      // Main white capsule body
      const hullGrad = c.createLinearGradient(-12, 0, 12, 0);
      hullGrad.addColorStop(0, '#CBD5E1');
      hullGrad.addColorStop(0.45, '#FFFFFF');
      hullGrad.addColorStop(1, '#94A3B8');
      c.fillStyle = hullGrad;
      c.beginPath();
      c.moveTo(0, -34);
      c.quadraticCurveTo(13, -12, 11, 20);
      c.lineTo(-11, 20);
      c.quadraticCurveTo(-13, -12, 0, -34);
      c.closePath();
      c.fill();

      // Crimson nose cone
      c.fillStyle = '#E5092F';
      c.beginPath();
      c.moveTo(0, -34);
      c.quadraticCurveTo(7.5, -22, 8.5, -16);
      c.lineTo(-8.5, -16);
      c.quadraticCurveTo(-7.5, -22, 0, -34);
      c.closePath();
      c.fill();

      // Center stabilizer stripe
      c.fillStyle = '#E5092F';
      c.fillRect(-2, 4, 4, 16);

      // Glowing cockpit porthole
      c.shadowBlur = 0;
      c.fillStyle = '#0F172A';
      c.beginPath();
      c.arc(0, -5, 6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#38BDF8';
      c.beginPath();
      c.arc(0, -5, 4.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.beginPath();
      c.arc(-1.5, -6.5, 1.3, 0, Math.PI * 2);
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
      const tSec = now / 1000;

      if (isRocket) {
        // ---- STAR ROCKET COSMOS SCENE ----
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#04060E');
        bgGrad.addColorStop(0.65, '#0B1328');
        bgGrad.addColorStop(1, '#142442');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        // Moving starfield
        const starSpeedMult = s.phase === 'FLYING' ? Math.min(5, 1.3 + s.multiplier * 0.25) : 0.15;
        for (const st of stars) {
          const sx = st.x * w;
          const sy = ((st.y * h + tSec * 38 * st.speed * starSpeedMult) % h);
          const alpha = 0.4 + Math.sin(tSec * 2.5 + st.tw) * 0.35;
          ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
          if (s.phase === 'FLYING' && st.speed > 0.7) {
            ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.65})`;
            ctx.lineWidth = st.r * 0.85;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx, sy + 6 * starSpeedMult * st.speed);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Glowing Earth horizon at bottom (drifts down as rocket ascends)
        const liftOffset = s.phase === 'FLYING' ? Math.min(80, s.elapsedMs * 0.015) : 0;
        const earthR = Math.max(w * 0.85, 420);
        const earthY = h + earthR - 46 + liftOffset;
        const earthGrad = ctx.createRadialGradient(w / 2, earthY - earthR, 8, w / 2, earthY, earthR + 30);
        earthGrad.addColorStop(0, '#38BDF8');
        earthGrad.addColorStop(0.25, '#0284C7');
        earthGrad.addColorStop(1, '#082F49');
        ctx.fillStyle = earthGrad;
        ctx.beginPath();
        ctx.arc(w / 2, earthY, earthR, Math.PI, Math.PI * 2);
        ctx.fill();

        // Atmospheric rim glow
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(w / 2, earthY, earthR, Math.PI, Math.PI * 2);
        ctx.stroke();

        // Vertical altitude markers on left edge
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.font = '10px ui-monospace, monospace';
        const scrollTick = s.phase === 'FLYING' ? (s.elapsedMs * 0.05) % 44 : 0;
        for (let gy = h - 30 + scrollTick; gy > 18; gy -= 44) {
          ctx.fillRect(10, gy, 10, 1.5);
        }

        // Rocket position & exhaust plume trail
        if (s.phase === 'WAITING') {
          const tremor = Math.sin(tSec * 22) * 0.9;
          drawRocket(ctx, w * 0.24 + tremor, h - 72, 0, tSec, false);
          lastPosRef.current = { x: w * 0.24, y: h - 72 };

          // Soft launchpad steam clouds
          for (let i = -2; i <= 2; i++) {
            const cx = w * 0.24 + i * 16 + Math.sin(tSec * 2 + i) * 4;
            const cy = h - 42 + Math.cos(tSec * 1.8 + i) * 3;
            ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
            ctx.beginPath();
            ctx.arc(cx, cy, 14 + Math.abs(i) * 2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (s.phase === 'FLYING') {
          const multNorm = Math.min(1, Math.log(Math.max(1, s.multiplier)) / Math.log(12));
          const progress = Math.min(1, s.elapsedMs / 7500);
          const rx = w * (0.24 + 0.05 * Math.sin(tSec * 1.5));
          const ry = h - 76 - (h - 140) * Math.max(progress * 0.45, multNorm * 0.78) + Math.cos(tSec * 2.2) * 5;
          lastPosRef.current = { x: rx, y: ry };

          // Vertical fiery smoke column behind rocket
          const trailGrad = ctx.createLinearGradient(rx, ry + 18, rx, h);
          trailGrad.addColorStop(0, 'rgba(251, 146, 60, 0.55)');
          trailGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)');
          trailGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = trailGrad;
          ctx.beginPath();
          ctx.moveTo(rx - 8, ry + 18);
          ctx.lineTo(rx - 28, h);
          ctx.lineTo(rx + 28, h);
          ctx.lineTo(rx + 8, ry + 18);
          ctx.closePath();
          ctx.fill();

          drawRocket(ctx, rx, ry, Math.sin(tSec * 3.1) * 0.04, tSec, true);
        } else if (s.phase === 'CRASHED') {
          const elapsedSinceCrash = flyAwayStartRef.current
            ? (now - flyAwayStartRef.current) / 1000
            : 0.4;
          const blastY = lastPosRef.current.y - elapsedSinceCrash * 680;
          if (blastY > -90) {
            drawRocket(ctx, lastPosRef.current.x, blastY, 0, tSec, true);
          }
          // Shockwave ring where it blasted off
          if (elapsedSinceCrash < 0.9) {
            const rad = 18 + elapsedSinceCrash * 180;
            const alpha = Math.max(0, 1 - elapsedSinceCrash / 0.9);
            ctx.strokeStyle = `rgba(249, 115, 22, ${alpha})`;
            ctx.lineWidth = 4 * alpha;
            ctx.beginPath();
            ctx.arc(lastPosRef.current.x, lastPosRef.current.y, rad, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      } else {
        // ---- AVIATOR X GOLDEN-STORM SCENE ----
        const padLeft = 28;
        const padBottom = 26;
        const padTop = 22;
        const padRight = 24;
        const plotW = w - padLeft - padRight;
        const plotH = h - padTop - padBottom;
        const originX = padLeft;
        const originY = h - padBottom;

        ctx.fillStyle = '#070914';
        ctx.fillRect(0, 0, w, h);

        // Rotating golden sunburst rays
        ctx.save();
        ctx.beginPath();
        ctx.rect(originX, 0, w - originX, originY);
        ctx.clip();
        const rayCount = 24;
        const rayR = Math.hypot(w, h) * 1.15;
        const rot = tSec * (s.phase === 'FLYING' ? 0.095 : 0.018);
        for (let i = 0; i < rayCount; i++) {
          if (i % 2 === 0) continue;
          ctx.fillStyle = 'rgba(245, 185, 66, 0.035)';
          ctx.beginPath();
          ctx.moveTo(originX, originY);
          ctx.arc(originX, originY, rayR, rot + (i / rayCount) * Math.PI * 2, rot + ((i + 1) / rayCount) * Math.PI * 2);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Ambient glow
        let glowColor = 'rgba(245, 185, 66, 0.16)';
        if (s.phase === 'CRASHED') glowColor = 'rgba(229, 9, 47, 0.28)';
        else if (s.multiplier >= 10) glowColor = 'rgba(245, 185, 66, 0.36)';
        else if (s.multiplier >= 2) glowColor = 'rgba(234, 88, 12, 0.25)';

        const glowGrad = ctx.createRadialGradient(w * 0.48, h * 0.45, 10, w * 0.48, h * 0.45, Math.max(w, h) * 0.5);
        glowGrad.addColorStop(0, glowColor);
        glowGrad.addColorStop(1, 'rgba(7,9,20,0)');
        ctx.fillStyle = glowGrad;
        ctx.fillRect(0, 0, w, h);

        // Axes
        ctx.strokeStyle = 'rgba(245, 185, 66, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(originX, 8);
        ctx.lineTo(originX, originY);
        ctx.lineTo(w - 8, originY);
        ctx.stroke();

        // Scrolling radar dots
        const dotX = s.phase === 'FLYING' ? (s.elapsedMs * 0.045) % 44 : 0;
        const dotY = s.phase === 'FLYING' ? (s.elapsedMs * 0.03) % 34 : 0;
        ctx.fillStyle = '#F5B942';
        for (let gy = originY - 22 + dotY; gy > 14; gy -= 34) {
          if (gy >= originY - 4) continue;
          ctx.beginPath();
          ctx.arc(originX - 11, gy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
        for (let gx = originX + 28 - dotX; gx < w - 16; gx += 44) {
          if (gx <= originX + 4) continue;
          ctx.beginPath();
          ctx.arc(gx, originY + 11, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

        if (s.phase === 'WAITING') {
          const bob = Math.sin(tSec * 2.8) * 3;
          drawStealthJet(ctx, originX + 38, originY - 22 + bob, -0.1, tSec, false);
          lastPosRef.current = { x: originX + 38, y: originY - 22 };
        } else if (s.phase === 'FLYING') {
          const progress = Math.min(1, s.elapsedMs / 8500);
          const easedX = 1 - Math.pow(1 - progress, 1.5);
          const hoverX = progress >= 1 ? Math.sin(tSec * 1.9) * 10 : 0;
          const hoverY = progress >= 1 ? Math.cos(tSec * 2.2) * 11 : 0;

          const tx = originX + 28 + plotW * 0.84 * easedX + hoverX;
          const multNorm = Math.min(1, Math.log(Math.max(1, s.multiplier)) / Math.log(12));
          const ty = originY - 20 - plotH * (0.14 + multNorm * 0.72) + hoverY;
          lastPosRef.current = { x: tx, y: ty };

          const cx = originX + (tx - originX) * 0.58;
          const cy = originY - (originY - ty) * 0.08;

          const areaGrad = ctx.createLinearGradient(originX, ty, originX, originY);
          areaGrad.addColorStop(0, 'rgba(245, 185, 66, 0.45)');
          areaGrad.addColorStop(0.55, 'rgba(229, 9, 47, 0.22)');
          areaGrad.addColorStop(1, 'rgba(120, 40, 10, 0.04)');

          ctx.beginPath();
          ctx.moveTo(originX, originY);
          ctx.quadraticCurveTo(cx, cy, tx, ty);
          ctx.lineTo(tx, originY);
          ctx.closePath();
          ctx.fillStyle = areaGrad;
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(originX, originY);
          ctx.quadraticCurveTo(cx, cy, tx, ty);
          ctx.strokeStyle = '#F5B942';
          ctx.lineWidth = 3.5;
          ctx.shadowColor = '#F5B942';
          ctx.shadowBlur = 12;
          ctx.stroke();
          ctx.shadowBlur = 0;

          const angle = Math.atan2(2 * (ty - cy), 2 * (tx - cx));
          drawStealthJet(ctx, tx, ty, Math.max(-0.55, Math.min(-0.08, angle)), tSec, true);
        } else if (s.phase === 'CRASHED') {
          const elapsedSinceCrash = flyAwayStartRef.current
            ? (now - flyAwayStartRef.current) / 1000
            : 0.4;
          const dist = Math.min(elapsedSinceCrash * 620, w + 180);
          const fx = lastPosRef.current.x + dist * 1.15;
          const fy = lastPosRef.current.y - dist * 0.52;
          if (fx < w + 80 && fy > -80) {
            drawStealthJet(ctx, fx, fy, -0.4, tSec, true);
          }
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isRocket, stars]);

  const placeBet = async (slot: 1 | 2) => {
    const amount = Number(slot === 1 ? slot1Amt : slot2Amt);
    const autoRaw = slot === 1 ? slot1Auto : slot2Auto;
    const autoCashout = autoRaw && Number(autoRaw) >= 1.1 ? Number(autoRaw) : null;
    setBusySlot(slot);
    try {
      const res = await apiRequest<{ balance: number }>(`/api/crash/${gameId}/bet`, {
        method: 'POST',
        body: JSON.stringify({ slot, amount, autoCashout }),
      });
      if (soundOn) soundEngine.playBet();
      onBalanceUpdate(res.balance);
      flash('ok', `Bet placed: Rs ${amount}`);
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Bet failed.');
    } finally {
      setBusySlot(null);
    }
  };

  const cancelBet = async (slot: 1 | 2) => {
    setBusySlot(slot);
    try {
      const res = await apiRequest<{ balance: number }>(`/api/crash/${gameId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ slot }),
      });
      onBalanceUpdate(res.balance);
      flash('ok', 'Bet cancelled & refunded.');
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Cancel failed.');
    } finally {
      setBusySlot(null);
    }
  };

  const cashOut = async (slot: 1 | 2) => {
    setBusySlot(slot);
    try {
      const res = await apiRequest<{ multiplier: number; winAmount: number; balance: number }>(
        `/api/crash/${gameId}/cashout`,
        {
          method: 'POST',
          body: JSON.stringify({ slot }),
        }
      );
      if (soundOn) soundEngine.playCashout();
      onBalanceUpdate(res.balance);
      flash('ok', `Cashed out +Rs ${res.winAmount.toFixed(0)} @ ${res.multiplier}x`);
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Cashout failed.');
    } finally {
      setBusySlot(null);
    }
  };

  const handleAdminTarget = async (val: number | null) => {
    try {
      await apiRequest(`/api/admin/crash/${gameId}/target`, {
        method: 'POST',
        body: JSON.stringify({ target: val }),
      });
      flash('ok', val === null ? `${title} unlimited mode.` : `${title} target: ${val}x`);
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Target error.');
    }
  };

  const handleAdminAction = async (action: 'start' | 'stop') => {
    try {
      await apiRequest(`/api/admin/crash/${gameId}/${action}`, { method: 'POST' });
      flash('ok', action === 'start' ? `${title} launched!` : `${title} stopped!`);
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Action failed.');
    }
  };

  const findMyBet = (slot: 1 | 2): ActiveBet | undefined =>
    snapshot.activeBets.find((b) => b.userId === user.id && b.slot === slot);

  const displayedBets =
    betsTab === 'my'
      ? snapshot.activeBets.filter((b) => b.userId === user.id)
      : betsTab === 'top'
      ? [...snapshot.activeBets].sort((a, b) => (b.winAmount || b.amount) - (a.winAmount || a.amount))
      : snapshot.activeBets;

  const progressPct =
    snapshot.phase === 'WAITING'
      ? Math.max(0, Math.min(100, (snapshot.countdownMs / (Math.max(3, limits.waitingSeconds) * 1000)) * 100))
      : 0;

  const renderSlotCard = (slot: 1 | 2) => {
    const val = slot === 1 ? slot1Amt : slot2Amt;
    const setVal = slot === 1 ? setSlot1Amt : setSlot2Amt;
    const autoVal = slot === 1 ? slot1Auto : slot2Auto;
    const setAutoVal = slot === 1 ? setSlot1Auto : setSlot2Auto;
    const myBet = findMyBet(slot);
    const numAmt = Number(val) || 0;

    return (
      <div className="rounded-2xl bg-[#16171C] border border-[#2A2C34] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-neutral-300">Slot {slot}</span>
          <label className="flex items-center gap-1.5 text-[11px] text-neutral-400">
            <span>Auto x</span>
            <input
              type="number"
              step="0.1"
              min="1.1"
              placeholder="Off"
              value={autoVal}
              onChange={(e) => setAutoVal(e.target.value)}
              className="w-14 h-6 px-1.5 rounded bg-[#0E0F13] border border-[#2A2C34] font-mono text-[11px] text-white focus:outline-none focus:border-[#F5B942]"
            />
          </label>
        </div>

        <div className="grid grid-cols-[1fr_1.15fr] gap-2.5 items-stretch">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between h-9 rounded-full bg-[#0E0F13] border border-[#2A2C34] px-1.5">
              <button
                type="button"
                onClick={() => setVal(String(Math.max(limits.minBet, numAmt - 50)))}
                className="w-6 h-6 rounded-full bg-[#22232A] flex items-center justify-center text-white cursor-pointer"
                aria-label="Decrease bet"
              >
                <Minus className="w-3 h-3" />
              </button>
              <input
                type="number"
                value={val}
                onChange={(e) => setVal(e.target.value)}
                className="w-16 bg-transparent text-center font-mono text-sm font-bold text-white focus:outline-none tabular-nums"
              />
              <button
                type="button"
                onClick={() => setVal(String(Math.min(limits.maxBet, numAmt + 50)))}
                className="w-6 h-6 rounded-full bg-[#22232A] flex items-center justify-center text-white cursor-pointer"
                aria-label="Increase bet"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {[100, 200, 500, 1000].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setVal(String(p))}
                  className="h-6 rounded-full bg-[#20222A] hover:bg-[#2B2D38] font-mono text-[11px] font-semibold text-neutral-300 cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {myBet && myBet.status === 'active' && snapshot.phase === 'FLYING' ? (
            <button
              type="button"
              disabled={busySlot === slot}
              onClick={() => cashOut(slot)}
              className="rounded-xl bg-gradient-to-b from-[#F59E0B] to-[#D97706] hover:brightness-110 text-[#111214] font-display font-black flex flex-col items-center justify-center p-2 cursor-pointer shadow-lg"
            >
              <span className="text-xs uppercase tracking-wide">Cash Out</span>
              <span className="font-mono text-base tabular-nums">
                Rs {(myBet.amount * snapshot.multiplier).toFixed(0)}
              </span>
            </button>
          ) : myBet && myBet.status === 'active' && snapshot.phase === 'WAITING' ? (
            <button
              type="button"
              disabled={busySlot === slot}
              onClick={() => cancelBet(slot)}
              className="rounded-xl bg-[#E5092F] hover:bg-[#C8082A] text-white font-display font-bold flex flex-col items-center justify-center p-2 cursor-pointer"
            >
              <span className="text-sm">Cancel</span>
              <span className="font-mono text-xs opacity-90">Rs {myBet.amount}</span>
            </button>
          ) : myBet && myBet.status === 'cashed_out' ? (
            <div className="rounded-xl bg-[#142818] border border-[#28B800]/45 text-[#4ADE80] flex flex-col items-center justify-center p-2">
              <span className="text-xs font-bold">WON @ {myBet.cashoutMultiplier}x</span>
              <span className="font-mono text-sm font-black">+Rs {(myBet.winAmount || 0).toFixed(0)}</span>
            </div>
          ) : snapshot.phase === 'WAITING' ? (
            <button
              type="button"
              disabled={busySlot === slot || !limits.enabled}
              onClick={() => placeBet(slot)}
              className={`rounded-xl font-display font-bold flex flex-col items-center justify-center p-2 cursor-pointer transition-all disabled:opacity-50 ${
                isRocket
                  ? 'bg-gradient-to-b from-[#0EA5E9] to-[#0284C7] hover:brightness-110 text-white shadow-[0_6px_18px_rgba(14,165,233,0.35)]'
                  : 'bg-gradient-to-b from-[#28B800] to-[#1D8C00] hover:brightness-110 text-white shadow-[0_6px_18px_rgba(40,184,0,0.35)]'
              }`}
            >
              <span className="text-sm uppercase tracking-wide">
                {limits.enabled ? 'Bet' : 'Paused'}
              </span>
              <span className="font-mono text-xs opacity-95">Rs {numAmt.toFixed(0)}</span>
            </button>
          ) : (
            <div className="rounded-xl bg-[#1C1D24] border border-[#2A2C34] text-neutral-400 flex flex-col items-center justify-center p-2 text-center">
              <span className="text-xs font-semibold">
                {snapshot.phase === 'CRASHED' ? 'Round ended' : 'In flight'}
              </span>
              <span className="text-[10px] text-neutral-500 mt-0.5">Wait for next round</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1140px] mx-auto px-3 sm:px-4 py-2.5 pb-20 grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-3 items-start">
      <div className="flex flex-col gap-2.5 min-w-0">
        {/* Top strip: Home + Multipliers + Sound */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="h-7 pl-1.5 pr-2.5 rounded-full bg-[#1D1C24] border border-white/10 hover:border-[#F5B942]/50 text-neutral-200 hover:text-[#F5B942] inline-flex items-center gap-0.5 text-[11px] font-semibold cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>

          <div className="flex-1 flex items-center gap-1.5 overflow-x-auto pb-0.5 min-w-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {snapshot.recentMultipliers.slice(0, 18).map((r, idx) => (
              <span
                key={`${r.id}-${idx}`}
                className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0 border bg-[#16151D] ${
                  r.crashPoint >= 10
                    ? 'text-fuchsia-300 border-fuchsia-500/35'
                    : r.crashPoint >= 2
                    ? isRocket
                      ? 'text-sky-300 border-sky-500/35'
                      : 'text-[#F5B942] border-[#F5B942]/35'
                    : 'text-rose-300 border-rose-500/25'
                }`}
              >
                {r.crashPoint.toFixed(2)}x
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundOn ? 'Mute sound' : 'Enable sound'}
            className={`h-7 px-2 rounded-full border inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer shrink-0 ${
              soundOn
                ? 'bg-[#1D1C24] border-[#F5B942]/45 text-[#F5B942]'
                : 'bg-[#16151D] border-white/10 text-neutral-400'
            }`}
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{soundOn ? 'Sound' : 'Muted'}</span>
          </button>
        </div>

        {/* Game Arena Canvas */}
        <div
          ref={containerRef}
          className={`relative w-full h-[240px] sm:h-[290px] lg:h-[320px] rounded-2xl overflow-hidden bg-[#070709] border select-none ${
            isRocket
              ? 'border-sky-400/40 shadow-[0_0_28px_rgba(14,165,233,0.16)]'
              : 'border-[#F5B942]/40 shadow-[0_0_28px_rgba(245,185,66,0.14)]'
          }`}
        >
          <canvas ref={canvasRef} className="relative z-10 w-full h-full block" />

          {/* Top-left Round Label (mode visible to admin only!) */}
          <div className="absolute top-2.5 left-4 z-20 flex items-center gap-2 text-[11px] text-neutral-300 font-mono tabular-nums">
            {isRocket ? (
              <Rocket className="w-3.5 h-3.5 text-sky-400" />
            ) : (
              <Plane className="w-3.5 h-3.5 text-[#F5B942]" />
            )}
            <span className="font-bold text-white">{title}</span>
            <span>#{snapshot.roundNumber}</span>
            {isAdmin && snapshot.flightMode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#F5B942]">
                  {snapshot.flightMode === 'auto'
                    ? 'Auto'
                    : snapshot.flightMode === 'manual'
                    ? 'Manual'
                    : 'Free Fly'}
                </span>
              </>
            )}
          </div>

          {/* Center Multiplier / Countdown Overlay */}
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-4 text-center">
            {snapshot.phase === 'WAITING' && (
              <div className="flex flex-col items-center">
                <span className="font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-neutral-200">
                  {isRocket ? 'Countdown to liftoff' : 'Preparing jet takeoff'}
                </span>
                <span className="font-mono text-3xl sm:text-4xl font-bold text-white tabular-nums mt-1">
                  {(snapshot.countdownMs / 1000).toFixed(1)}s
                </span>
                <div className="mt-2.5 w-44 sm:w-52 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-100 ease-linear ${
                      isRocket ? 'bg-sky-400' : 'bg-[#F5B942]'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {snapshot.phase === 'FLYING' && (
              <div
                className={`font-display text-5xl sm:text-6xl lg:text-7xl font-extrabold tabular-nums tracking-tight drop-shadow-[0_6px_26px_rgba(0,0,0,0.85)] ${
                  isRocket ? 'text-sky-100' : 'text-amber-100'
                }`}
              >
                {snapshot.multiplier.toFixed(2)}x
              </div>
            )}

            {snapshot.phase === 'CRASHED' && (
              <div className="flex flex-col items-center">
                <span className="font-display text-base sm:text-lg font-bold uppercase tracking-wider text-white/90">
                  {isRocket ? 'Rocket blasted off!' : 'Jet flew away!'}
                </span>
                <span className="font-display text-5xl sm:text-6xl font-extrabold text-[#E5092F] tabular-nums tracking-tight mt-0.5 drop-shadow-[0_6px_22px_rgba(229,9,47,0.55)]">
                  {snapshot.multiplier.toFixed(2)}x
                </span>
              </div>
            )}
          </div>
        </div>

        {toast && (
          <div
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
              toast.kind === 'ok'
                ? 'bg-[#122618] border-[#28B800]/45 text-[#4ADE80]'
                : 'bg-[#2A1216] border-[#E5092F]/45 text-rose-300'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Admin-Only Quick Control Strip */}
        {isAdmin && (
          <div className="rounded-xl bg-[#1A1812] border border-[#F5B942]/45 p-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F5B942] mr-1">
              <Shield className="w-4 h-4" />
              Admin Control
            </span>
            <input
              type="number"
              step="0.1"
              min="1.01"
              value={quickTarget}
              onChange={(e) => setQuickTarget(e.target.value)}
              className="w-16 h-8 px-2 rounded-lg bg-[#0E0F13] border border-[#343642] font-mono text-xs text-white"
            />
            <button
              type="button"
              onClick={() => handleAdminTarget(Number(quickTarget))}
              className="h-8 px-3 rounded-lg bg-[#F5B942] text-[#111214] text-xs font-bold cursor-pointer"
            >
              Set Target
            </button>
            {[2, 5, 10, 50].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => handleAdminTarget(v)}
                className="h-8 px-2.5 rounded-lg bg-[#26252E] text-amber-300 font-mono text-xs font-bold cursor-pointer"
              >
                {v}x
              </button>
            ))}
            {snapshot.phase === 'FLYING' ? (
              <button
                type="button"
                onClick={() => handleAdminAction('stop')}
                className="h-8 px-3 rounded-lg bg-[#E5092F] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer ml-auto"
              >
                <OctagonX className="w-3.5 h-3.5" />
                Stop Now
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleAdminAction('start')}
                className="h-8 px-3 rounded-lg bg-[#28B800] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer ml-auto"
              >
                <Play className="w-3.5 h-3.5" />
                Launch Now
              </button>
            )}
          </div>
        )}

        {/* Dual Bet Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {renderSlotCard(1)}
          {renderSlotCard(2)}
        </div>
      </div>

      {/* Live Bets Sidebar */}
      <aside className="rounded-2xl bg-[#16171C] border border-[#2A2C34] p-3 flex flex-col gap-2.5 lg:min-h-[420px]">
        <div className="flex items-center justify-between text-xs">
          <span className="font-display font-bold text-white">{title} Bets</span>
          <span className="font-mono text-neutral-400 tabular-nums">
            {snapshot.activeBets.length} live
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0E0F13]">
          {(['all', 'my', 'top'] as BetsTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setBetsTab(t)}
              className={`h-7 rounded-md text-[11px] font-bold capitalize cursor-pointer ${
                betsTab === t ? 'bg-[#252730] text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              {t === 'my' ? 'My' : t === 'top' ? 'Top' : 'All'}
            </button>
          ))}
        </div>

        {displayedBets.length === 0 ? (
          <div className="py-10 text-center text-xs text-neutral-500">
            No bets placed this round yet.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-0.5">
            {displayedBets.map((b) => (
              <div
                key={b.id}
                className={`px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 ${
                  b.status === 'cashed_out'
                    ? 'bg-[#122618] border border-[#28B800]/30'
                    : b.status === 'lost'
                    ? 'bg-[#221417] border border-[#E5092F]/20'
                    : 'bg-[#1C1E26]'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">{b.userName}</div>
                  <div className="font-mono text-[10px] text-neutral-400">
                    Rs {b.amount.toFixed(0)}
                  </div>
                </div>
                <span
                  className={`font-mono font-bold text-[11px] tabular-nums shrink-0 ${
                    b.status === 'cashed_out'
                      ? 'text-[#4ADE80]'
                      : b.status === 'lost'
                      ? 'text-rose-400'
                      : 'text-neutral-300'
                  }`}
                >
                  {b.status === 'cashed_out'
                    ? `+${formatPKR(b.winAmount || 0)} (${b.cashoutMultiplier}x)`
                    : b.status === 'lost'
                    ? 'Lost'
                    : 'Flying'}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-auto pt-2.5 border-t border-[#2A2C34] text-[11px] text-neutral-500 flex items-center justify-between">
          <span>Limits</span>
          <span className="font-mono">
            Rs {limits.minBet}–{limits.maxBet.toLocaleString('en-PK')}
          </span>
        </div>
      </aside>
    </div>
  );
}
