import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Eye,
  Radio,
  Shield,
  Trophy,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import {
  LiveSportBet,
  LiveSportMatchState,
  PublicUser,
  SportForcedOutcome,
  SportId,
  SportWinnerSide,
} from '../types';

interface LiveSportsArenaProps {
  user: PublicUser;
  incomingMatch?: LiveSportMatchState | null;
  soundOn: boolean;
  onToggleSound: () => void;
  onBalanceUpdate: (newBalance: number) => void;
  onBackHome: () => void;
}

const SPORTS_META: Array<{ id: SportId; label: string; color: string }> = [
  { id: 'cricket', label: 'Cricket', color: '#22C55E' },
  { id: 'basketball', label: 'Basketball', color: '#F97316' },
  { id: 'snooker', label: 'Snooker', color: '#10B981' },
  { id: 'wrestling', label: 'Wrestling', color: '#E5092F' },
  { id: 'foosball', label: 'Foosball', color: '#F59E0B' },
];

const QUICK_CHIPS = [50, 100, 500, 1000, 5000];

function getEmbedUrl(raw: string): { kind: 'iframe' | 'video'; src: string } | null {
  const url = (raw || '').trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let ytId: string | null = null;
    if (host === 'youtu.be') {
      ytId = parsed.pathname.slice(1).split('/')[0] || null;
    } else if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      if (parsed.pathname === '/watch') {
        ytId = parsed.searchParams.get('v');
      } else if (
        parsed.pathname.startsWith('/live/') ||
        parsed.pathname.startsWith('/embed/') ||
        parsed.pathname.startsWith('/shorts/')
      ) {
        ytId = parsed.pathname.split('/')[2] || null;
      }
    }
    if (ytId) {
      return {
        kind: 'iframe',
        src: `https://www.youtube.com/embed/${encodeURIComponent(ytId)}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1`,
      };
    }
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return { kind: 'video', src: url };
    }
  } catch {
    return null;
  }
  return null;
}

function LiveBroadcastCanvas({ match }: { match: LiveSportMatchState }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const actionRef = useRef({ seq: 0, flash: 0 });

  useEffect(() => {
    if (match.actionSeq !== actionRef.current.seq) {
      actionRef.current = { seq: match.actionSeq, flash: 1 };
    }
  }, [match.actionSeq]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let t = 0;

    const render = () => {
      t += 0.035;
      actionRef.current.flash = Math.max(0, actionRef.current.flash - 0.025);
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (match.sportId === 'cricket') {
        // Night stadium pitch & floodlights
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.25, 20, w * 0.5, h * 0.55, w * 0.72);
        bg.addColorStop(0, '#0F5132');
        bg.addColorStop(0.55, '#0B3B24');
        bg.addColorStop(1, '#04140D');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Stadium upper stands & crowd shimmer
        ctx.fillStyle = 'rgba(15,23,42,0.75)';
        ctx.fillRect(0, 0, w, h * 0.26);
        for (let i = 0; i < 48; i++) {
          const sx = (i * 17) % w;
          const sy = 14 + (i % 5) * 14;
          ctx.fillStyle = (Math.floor(t * 6 + i) % 9 === 0) ? '#FDE047' : 'rgba(255,255,255,0.22)';
          ctx.fillRect(sx, sy, 3, 3);
        }
        // Floodlight cones
        for (const lx of [w * 0.14, w * 0.86]) {
          const beam = ctx.createLinearGradient(lx, 0, w * 0.5, h * 0.7);
          beam.addColorStop(0, 'rgba(254,249,195,0.28)');
          beam.addColorStop(1, 'rgba(254,249,195,0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(lx - 18, 0);
          ctx.lineTo(lx + 18, 0);
          ctx.lineTo(w * 0.5 + 180, h);
          ctx.lineTo(w * 0.5 - 180, h);
          ctx.closePath();
          ctx.fill();
        }
        // Oval boundary
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.65, w * 0.44, h * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Cricket pitch strip
        ctx.fillStyle = '#D6BA8A';
        ctx.beginPath();
        ctx.moveTo(w * 0.46, h * 0.42);
        ctx.lineTo(w * 0.54, h * 0.42);
        ctx.lineTo(w * 0.62, h * 0.88);
        ctx.lineTo(w * 0.38, h * 0.88);
        ctx.closePath();
        ctx.fill();
        // Stumps
        ctx.fillStyle = '#FFFFFF';
        for (const off of [-6, 0, 6]) {
          ctx.fillRect(w * 0.5 + off - 1, h * 0.39, 2, 18);
          ctx.fillRect(w * 0.5 + off * 1.6 - 1.5, h * 0.78, 3, 28);
        }
        // Moving ball arc
        const p = (t * 0.75) % 1;
        const bx = w * 0.5 + Math.sin(p * Math.PI) * (actionRef.current.flash > 0.2 ? 190 : 40) * (Math.floor(t) % 2 === 0 ? 1 : -1);
        const by = h * 0.44 + p * h * 0.36 - Math.sin(p * Math.PI) * (actionRef.current.flash > 0.2 ? 130 : 35);
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#EF4444';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Batter & bowler silhouettes
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.arc(w * 0.47, h * 0.76, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3B82F6';
        ctx.beginPath();
        ctx.arc(w * 0.52, h * 0.43 + Math.sin(t * 2) * 8, 9, 0, Math.PI * 2);
        ctx.fill();
      } else if (match.sportId === 'basketball') {
        // Polished hardwood arena court
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0F172A');
        bg.addColorStop(0.28, '#1E293B');
        bg.addColorStop(0.29, '#B45309');
        bg.addColorStop(1, '#78350F');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Court wood lines
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 3;
        ctx.strokeRect(w * 0.08, h * 0.34, w * 0.84, h * 0.58);
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h * 0.34);
        ctx.lineTo(w * 0.5, h * 0.92);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.63, 46, 30, 0, 0, Math.PI * 2);
        ctx.stroke();
        // 3-pt arcs
        ctx.beginPath();
        ctx.ellipse(w * 0.08, h * 0.63, 95, 76, 0, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(w * 0.92, h * 0.63, 95, 76, 0, Math.PI / 2, Math.PI * 1.5);
        ctx.stroke();
        // Hoops
        for (const hx of [w * 0.1, w * 0.9]) {
          ctx.strokeStyle = '#F97316';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(hx, h * 0.63, 12, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Moving players
        for (let i = 0; i < 4; i++) {
          const px = w * (0.28 + i * 0.14) + Math.sin(t * 1.4 + i) * 32;
          const py = h * (0.5 + (i % 2) * 0.24) + Math.cos(t * 1.7 + i) * 20;
          ctx.fillStyle = i < 2 ? '#F97316' : '#38BDF8';
          ctx.beginPath();
          ctx.arc(px, py, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        // Basketball arc
        const p = (Math.sin(t * 1.5) + 1) / 2;
        const bx = w * 0.14 + p * w * 0.72;
        const by = h * 0.6 - Math.sin(p * Math.PI) * 115;
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1C1917';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (match.sportId === 'snooker') {
        // Overhead mahogany snooker table broadcast
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, 0, w, h);
        // Mahogany rails
        ctx.fillStyle = '#5C2C16';
        ctx.fillRect(w * 0.09, h * 0.16, w * 0.82, h * 0.72);
        // Emerald baize
        const felt = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.45);
        felt.addColorStop(0, '#10B981');
        felt.addColorStop(1, '#065F46');
        ctx.fillStyle = felt;
        ctx.fillRect(w * 0.12, h * 0.21, w * 0.76, h * 0.62);
        // 6 Pockets
        ctx.fillStyle = '#09090B';
        for (const px of [w * 0.12, w * 0.5, w * 0.88]) {
          for (const py of [h * 0.21, h * 0.83]) {
            ctx.beginPath();
            ctx.arc(px, py, 14, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Colored balls + cue ball rolling
        const cueX = w * 0.28 + Math.sin(t * 2) * 110;
        const cueY = h * 0.52 + Math.cos(t * 1.4) * 55;
        const balls = [
          { x: cueX, y: cueY, c: '#FFFFFF' },
          { x: w * 0.68, y: h * 0.52, c: '#EF4444' },
          { x: w * 0.72, y: h * 0.47, c: '#EF4444' },
          { x: w * 0.72, y: h * 0.57, c: '#EF4444' },
          { x: w * 0.5, y: h * 0.52, c: '#2563EB' },
          { x: w * 0.61, y: h * 0.52, c: '#EC4899' },
          { x: w * 0.82, y: h * 0.52, c: '#111827' },
          { x: w * 0.24, y: h * 0.43, c: '#FACC15' },
        ];
        balls.forEach((b) => {
          ctx.fillStyle = b.c;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.arc(b.x - 3, b.y - 3, 3, 0, Math.PI * 2);
          ctx.fill();
        });
        // Cue stick aiming
        ctx.strokeStyle = '#F5DEB3';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cueX - 18, cueY);
        ctx.lineTo(cueX - 140, cueY + Math.sin(t) * 12);
        ctx.stroke();
      } else if (match.sportId === 'foosball') {
        // Overhead studio-lit Wooden Foosball Table Broadcast
        ctx.fillStyle = '#0B1220';
        ctx.fillRect(0, 0, w, h);
        // Wooden table outer cabinet
        ctx.fillStyle = '#6B3E26';
        ctx.fillRect(w * 0.08, h * 0.14, w * 0.84, h * 0.74);
        ctx.strokeStyle = '#D4A373';
        ctx.lineWidth = 4;
        ctx.strokeRect(w * 0.08, h * 0.14, w * 0.84, h * 0.74);
        // Emerald green table pitch
        const pitch = ctx.createRadialGradient(w * 0.5, h * 0.51, 30, w * 0.5, h * 0.51, w * 0.44);
        pitch.addColorStop(0, '#16A34A');
        pitch.addColorStop(1, '#14532D');
        ctx.fillStyle = pitch;
        ctx.fillRect(w * 0.12, h * 0.19, w * 0.76, h * 0.64);
        // Pitch white markings
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(w * 0.12, h * 0.19, w * 0.76, h * 0.64);
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h * 0.19);
        ctx.lineTo(w * 0.5, h * 0.83);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.51, 34, 0, Math.PI * 2);
        ctx.stroke();
        // Goal boxes
        ctx.fillStyle = '#09090B';
        ctx.fillRect(w * 0.095, h * 0.39, w * 0.025, h * 0.24);
        ctx.fillRect(w * 0.88, h * 0.39, w * 0.025, h * 0.24);
        ctx.strokeRect(w * 0.12, h * 0.34, w * 0.1, h * 0.34);
        ctx.strokeRect(w * 0.78, h * 0.34, w * 0.1, h * 0.34);

        // 8 Chrome Steel Rods with Red & Blue Miniature Players
        const rods: Array<{ x: number; color: string; count: number; phase: number }> = [
          { x: 0.17, color: '#EF4444', count: 1, phase: 0 },
          { x: 0.26, color: '#EF4444', count: 2, phase: 1.2 },
          { x: 0.36, color: '#3B82F6', count: 3, phase: 0.7 },
          { x: 0.45, color: '#EF4444', count: 5, phase: 2.1 },
          { x: 0.55, color: '#3B82F6', count: 5, phase: 1.6 },
          { x: 0.64, color: '#EF4444', count: 3, phase: 0.3 },
          { x: 0.74, color: '#3B82F6', count: 2, phase: 2.5 },
          { x: 0.83, color: '#3B82F6', count: 1, phase: 1.1 },
        ];
        rods.forEach((rod) => {
          const rx = w * rod.x;
          // Steel rod extending past wooden cabinet with black handle
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(rx, h * 0.07);
          ctx.lineTo(rx, h * 0.94);
          ctx.stroke();
          ctx.fillStyle = '#111827';
          ctx.fillRect(rx - 5, h * 0.05, 10, 22);
          ctx.fillRect(rx - 5, h * 0.89, 10, 22);

          // Players shifting smoothly along rod
          const shift = Math.sin(t * 2.4 + rod.phase) * 26;
          for (let i = 0; i < rod.count; i++) {
            const frac = rod.count === 1 ? 0.5 : (i + 0.5) / rod.count;
            const py = h * (0.24 + frac * 0.54) + shift * (rod.count === 5 ? 0.55 : 0.85);
            ctx.fillStyle = rod.color;
            ctx.beginPath();
            ctx.roundRect(rx - 8, py - 10, 16, 20, 4);
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.fillStyle = '#FDE68A';
            ctx.beginPath();
            ctx.arc(rx, py - 2, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        // Fast bouncing white Foosball
        const bx = w * 0.5 + Math.sin(t * 3.1) * w * 0.34;
        const by = h * 0.51 + Math.cos(t * 4.3) * h * 0.24;
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.arc(bx + 3, by + 4, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(bx, by, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        // Wrestling Arena Spotlight Ring
        ctx.fillStyle = '#09090D';
        ctx.fillRect(0, 0, w, h);
        // Spotlights
        const sp = ctx.createRadialGradient(w * 0.5, h * 0.5, 25, w * 0.5, h * 0.5, w * 0.5);
        sp.addColorStop(0, 'rgba(255,255,255,0.22)');
        sp.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sp;
        ctx.fillRect(0, 0, w, h);
        // Ring mat
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.moveTo(w * 0.22, h * 0.42);
        ctx.lineTo(w * 0.78, h * 0.42);
        ctx.lineTo(w * 0.9, h * 0.88);
        ctx.lineTo(w * 0.1, h * 0.88);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#E5092F';
        ctx.lineWidth = 4;
        ctx.stroke();
        // Ropes
        for (const ry of [0.34, 0.4, 0.46]) {
          ctx.strokeStyle = ry === 0.4 ? '#FFFFFF' : '#E5092F';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(w * 0.2, h * ry);
          ctx.lineTo(w * 0.8, h * ry);
          ctx.stroke();
        }
        // Fighters grappling dynamically
        const clash = Math.sin(t * 3.1) * 28;
        ctx.fillStyle = '#E5092F';
        ctx.beginPath();
        ctx.arc(w * 0.44 + clash * 0.6, h * 0.6, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3B82F6';
        ctx.beginPath();
        ctx.arc(w * 0.56 - clash * 0.6, h * 0.6, 22, 0, Math.PI * 2);
        ctx.fill();
        if (actionRef.current.flash > 0.15) {
          ctx.strokeStyle = `rgba(254,240,138,${actionRef.current.flash})`;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(w * 0.5, h * 0.6, 38 + (1 - actionRef.current.flash) * 90, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Flash tint on big action event
      if (actionRef.current.flash > 0.05) {
        ctx.fillStyle = `rgba(255,255,255,${actionRef.current.flash * 0.12})`;
        ctx.fillRect(0, 0, w, h);
      }

      raf = window.requestAnimationFrame(render);
    };

    render();
    return () => window.cancelAnimationFrame(raf);
  }, [match.sportId]);

  return <canvas ref={canvasRef} width={720} height={380} className="w-full h-full object-cover block" />;
}

export function LiveSportsArena({
  user,
  incomingMatch,
  soundOn,
  onToggleSound,
  onBalanceUpdate,
  onBackHome,
}: LiveSportsArenaProps) {
  const [activeSport, setActiveSport] = useState<SportId>('cricket');
  const [matches, setMatches] = useState<Record<SportId, LiveSportMatchState> | null>(null);
  const [myBets, setMyBets] = useState<LiveSportBet[]>([]);
  const [minBet, setMinBet] = useState(5);
  const [maxBet, setMaxBet] = useState(15000);
  const [betAmount, setBetAmount] = useState('100');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [adminMsg, setAdminMsg] = useState('');
  const [customVideoUrl, setCustomVideoUrl] = useState('');

  const flash = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 3200);
  };

  const loadState = useCallback(async () => {
    try {
      const res = await apiRequest<{
        minBet: number;
        maxBet: number;
        matches: Record<SportId, LiveSportMatchState>;
        myBets: LiveSportBet[];
      }>('/api/games/live-sports/state');
      setMinBet(res.minBet || 5);
      setMaxBet(res.maxBet || 15000);
      setMatches(res.matches);
      setMyBets(res.myBets || []);
    } catch {
      // ignore transient
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  useEffect(() => {
    if (!incomingMatch) return;
    setMatches((prev) => (prev ? { ...prev, [incomingMatch.sportId]: incomingMatch } : prev));
  }, [incomingMatch]);

  const currentMatch = matches?.[activeSport] || null;
  const embedInfo = currentMatch?.videoUrl ? getEmbedUrl(currentMatch.videoUrl) : null;

  useEffect(() => {
    setCustomVideoUrl(currentMatch?.videoUrl || '');
  }, [activeSport, currentMatch?.videoUrl]);

  const placeBet = async (pick: SportWinnerSide) => {
    if (!currentMatch || busy) return;
    const amt = Math.max(minBet, Math.min(maxBet, Number(betAmount) || minBet));
    setBetAmount(String(amt));
    setBusy(true);
    try {
      const res = await apiRequest<{
        bet: LiveSportBet;
        balance: number;
        match: LiveSportMatchState;
      }>('/api/games/live-sports/bet', {
        method: 'POST',
        body: JSON.stringify({ sportId: activeSport, pick, amount: amt }),
      });
      onBalanceUpdate(res.balance);
      setMyBets((prev) => [res.bet, ...prev]);
      setMatches((prev) => (prev ? { ...prev, [activeSport]: res.match } : prev));
      const label = pick === 'teamA' ? res.match.teamA : pick === 'teamB' ? res.match.teamB : 'Draw';
      flash('ok', `Bet ${formatPKR(amt)} on ${label} (${res.bet.odds}×)`);
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Bet failed.');
    } finally {
      setBusy(false);
    }
  };

  const adminForceWinner = async (winner: SportForcedOutcome) => {
    if (!matches) return;
    try {
      const target = {
        sports: {
          [activeSport]: { forceWinner: winner },
        },
      };
      await apiRequest('/api/admin/game-control/live_sports', {
        method: 'POST',
        body: JSON.stringify(target),
      });
      setAdminMsg(`Winner queued: ${winner}`);
      window.setTimeout(() => setAdminMsg(''), 2500);
    } catch {
      setAdminMsg('Failed');
    }
  };

  const adminSettleNow = async (winner?: SportWinnerSide) => {
    try {
      const res = await apiRequest<{ match: LiveSportMatchState }>(
        `/api/admin/live-sports/${activeSport}/settle`,
        { method: 'POST', body: JSON.stringify({ winner }) }
      );
      setMatches((prev) => (prev ? { ...prev, [activeSport]: res.match } : prev));
      setAdminMsg('Match settled & paid!');
      window.setTimeout(() => setAdminMsg(''), 2500);
    } catch {
      setAdminMsg('Settle error');
    }
  };

  const adminSaveVideo = async () => {
    try {
      await apiRequest('/api/admin/game-control/live_sports', {
        method: 'POST',
        body: JSON.stringify({
          sports: { [activeSport]: { videoUrl: customVideoUrl.trim() } },
        }),
      });
      setAdminMsg(customVideoUrl.trim() ? 'Live stream URL saved!' : 'Switched to HD Arena');
      loadState();
      window.setTimeout(() => setAdminMsg(''), 2500);
    } catch {
      setAdminMsg('Invalid URL');
    }
  };

  const sportBets = myBets.filter((b) => b.sportId === activeSport).slice(0, 6);

  return (
    <div className="min-h-[calc(100vh-3rem)] bg-[#0A0C12] text-white pb-16">
      {/* Header */}
      <div className="bg-[#121621] border-b border-white/10 px-3 py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="h-8 px-2.5 rounded-lg bg-[#1E2538] hover:bg-[#283149] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Home</span>
        </button>

        <div className="flex items-center gap-2 font-display font-black text-base sm:text-lg tracking-tight">
          <Radio className="w-4 h-4 text-[#E5092F] animate-pulse" />
          <span>LIVE SPORTS ARENA</span>
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          className="w-8 h-8 rounded-lg bg-[#1E2538] flex items-center justify-center cursor-pointer"
        >
          {soundOn ? <Volume2 className="w-4 h-4 text-[#4ADE80]" /> : <VolumeX className="w-4 h-4 text-neutral-500" />}
        </button>
      </div>

      {/* Sport Switcher Tabs */}
      <div className="max-w-3xl mx-auto px-3 pt-2.5">
        <div className="grid grid-cols-5 gap-1">
          {SPORTS_META.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveSport(s.id)}
              className={`h-9 rounded-xl text-[11px] sm:text-xs font-bold border transition-all cursor-pointer truncate px-1 ${
                activeSport === s.id
                  ? 'text-white border-white/50 shadow-lg'
                  : 'bg-[#151A28] border-white/10 text-neutral-300 hover:bg-[#1E2538]'
              }`}
              style={activeSport === s.id ? { backgroundColor: s.color } : undefined}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {!currentMatch ? (
        <div className="py-16 text-center text-xs text-neutral-400">Connecting to live broadcast...</div>
      ) : (
        <div className="max-w-3xl mx-auto px-3 pt-2.5 space-y-3">
          {/* LIVE STREAM SCREEN */}
          <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-black aspect-[16/9] shadow-2xl">
            {embedInfo ? (
              embedInfo.kind === 'iframe' ? (
                <iframe
                  key={embedInfo.src}
                  src={embedInfo.src}
                  title={`${activeSport} live stream`}
                  className="w-full h-full border-0"
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              ) : (
                <video
                  key={embedInfo.src}
                  src={embedInfo.src}
                  autoPlay
                  loop
                  muted={!soundOn}
                  playsInline
                  controls
                  className="w-full h-full object-cover"
                />
              )
            ) : (
              <LiveBroadcastCanvas match={currentMatch} />
            )}

            {/* Top Broadcast Overlay */}
            <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-[#E5092F] text-white text-[10px] font-black tracking-wider inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  LIVE
                </span>
                <span className="px-2 py-0.5 rounded bg-black/65 backdrop-blur text-[10px] font-mono font-semibold text-neutral-200 inline-flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  {currentMatch.viewers}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded bg-black/70 backdrop-blur font-mono text-[10px] font-bold text-[#F5B942]">
                {currentMatch.phase === 'ENDED'
                  ? 'RESULT'
                  : `${currentMatch.timeRemainingSec}s LEFT`}
              </span>
            </div>

            {/* Center Action Flash */}
            {currentMatch.actionEvent && (
              <div className="absolute top-12 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/65 border border-[#F5B942]/60 text-[11px] font-display font-black text-[#FDE047] tracking-wider pointer-events-none">
                {currentMatch.actionEvent}
              </div>
            )}

            {/* Bottom Broadcast Scoreboard Strip */}
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 pt-6 pb-2.5 pointer-events-none">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display font-black text-sm sm:text-base text-white truncate">
                    {currentMatch.teamA}
                  </div>
                  <div className="font-mono text-lg sm:text-xl font-black text-[#FDE047] leading-none">
                    {currentMatch.scoreA}
                  </div>
                </div>
                <div className="text-center shrink-0">
                  <div className="text-[10px] font-mono text-neutral-300">{currentMatch.subInfo}</div>
                  <div className="text-[10px] font-bold text-neutral-400">VS</div>
                </div>
                <div className="text-right min-w-0">
                  <div className="font-display font-black text-sm sm:text-base text-white truncate">
                    {currentMatch.teamB}
                  </div>
                  <div className="font-mono text-lg sm:text-xl font-black text-sky-300 leading-none">
                    {currentMatch.scoreB}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-neutral-200 truncate mt-1">
                {currentMatch.commentary}
              </div>
            </div>
          </div>

          {toast && (
            <div
              className={`rounded-xl px-3.5 py-2 text-xs font-bold border text-center ${
                toast.kind === 'ok'
                  ? 'bg-[#12331E] border-[#22C55E] text-[#86EFAC]'
                  : 'bg-[#3B1319] border-[#E5092F] text-rose-200'
              }`}
            >
              {toast.text}
            </div>
          )}

          {/* LIVE BETTING PANEL DIRECTLY BELOW VIDEO */}
          <div className="rounded-2xl bg-[#141926] border border-white/10 p-3.5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-bold text-white flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#F5B942]" />
                Who Will Win Match #{currentMatch.matchNumber}?
              </span>
              <span className="font-mono text-[11px] text-[#F5B942]">
                Bal: Rs {user.balance.toFixed(0)}
              </span>
            </div>

            {/* Bet Amount Row */}
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="number"
                min={minBet}
                max={maxBet}
                value={betAmount}
                onChange={(e) => setBetAmount(e.target.value)}
                className="w-24 h-9 px-2.5 rounded-lg bg-[#0B0E17] border border-white/15 font-mono text-xs font-bold text-white focus:outline-none focus:border-[#F5B942]"
              />
              {QUICK_CHIPS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setBetAmount(String(c))}
                  className={`h-9 px-2.5 rounded-lg font-mono text-xs font-bold cursor-pointer border ${
                    Number(betAmount) === c
                      ? 'bg-[#F5B942] text-black border-[#FEF08A]'
                      : 'bg-[#1F2638] text-neutral-200 border-white/10'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Winner Pick Buttons */}
            <div
              className={`grid gap-2 ${
                currentMatch.allowDraw ? 'grid-cols-3' : 'grid-cols-2'
              }`}
            >
              <button
                type="button"
                disabled={busy || currentMatch.phase === 'ENDED' || currentMatch.timeRemainingSec <= 3}
                onClick={() => placeBet('teamA')}
                className="rounded-xl p-3 bg-gradient-to-b from-[#166534] to-[#14532D] hover:brightness-110 border border-[#4ADE80]/50 text-center cursor-pointer disabled:opacity-50"
              >
                <div className="font-display font-bold text-xs sm:text-sm text-white truncate">
                  {currentMatch.teamA}
                </div>
                <div className="font-mono text-base font-black text-[#FDE047] mt-0.5">
                  {currentMatch.oddsA.toFixed(2)}×
                </div>
                <div className="text-[10px] font-mono text-[#BBF7D0]">
                  Pool Rs {currentMatch.totalPoolA.toFixed(0)}
                </div>
              </button>

              {currentMatch.allowDraw && (
                <button
                  type="button"
                  disabled={busy || currentMatch.phase === 'ENDED' || currentMatch.timeRemainingSec <= 3}
                  onClick={() => placeBet('draw')}
                  className="rounded-xl p-3 bg-gradient-to-b from-[#334155] to-[#1E293B] hover:brightness-110 border border-white/25 text-center cursor-pointer disabled:opacity-50"
                >
                  <div className="font-display font-bold text-xs sm:text-sm text-white">
                    Draw / Tie
                  </div>
                  <div className="font-mono text-base font-black text-[#FDE047] mt-0.5">
                    {currentMatch.oddsDraw.toFixed(2)}×
                  </div>
                  <div className="text-[10px] font-mono text-neutral-300">
                    Pool Rs {currentMatch.totalPoolDraw.toFixed(0)}
                  </div>
                </button>
              )}

              <button
                type="button"
                disabled={busy || currentMatch.phase === 'ENDED' || currentMatch.timeRemainingSec <= 3}
                onClick={() => placeBet('teamB')}
                className="rounded-xl p-3 bg-gradient-to-b from-[#1D4ED8] to-[#1E3A8A] hover:brightness-110 border border-[#93C5FD]/50 text-center cursor-pointer disabled:opacity-50"
              >
                <div className="font-display font-bold text-xs sm:text-sm text-white truncate">
                  {currentMatch.teamB}
                </div>
                <div className="font-mono text-base font-black text-[#FDE047] mt-0.5">
                  {currentMatch.oddsB.toFixed(2)}×
                </div>
                <div className="text-[10px] font-mono text-sky-200">
                  Pool Rs {currentMatch.totalPoolB.toFixed(0)}
                </div>
              </button>
            </div>
          </div>

          {/* Admin Quick Match Control */}
          {user.role === 'admin' && (
            <div className="rounded-2xl bg-[#1B1710] border border-amber-500/45 p-3 space-y-2 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-amber-400 font-bold flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  Admin Match Control ({activeSport})
                  {adminMsg && <span className="text-[#4ADE80] font-normal">· {adminMsg}</span>}
                </span>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => adminForceWinner('teamA')}
                    className="h-7 px-2 rounded bg-[#166534] text-white font-bold cursor-pointer"
                  >
                    Queue {currentMatch.teamA}
                  </button>
                  <button
                    type="button"
                    onClick={() => adminForceWinner('teamB')}
                    className="h-7 px-2 rounded bg-[#1D4ED8] text-white font-bold cursor-pointer"
                  >
                    Queue {currentMatch.teamB}
                  </button>
                  <button
                    type="button"
                    onClick={() => adminSettleNow('teamA')}
                    className="h-7 px-2 rounded bg-amber-500 text-black font-bold cursor-pointer"
                  >
                    End: A Wins
                  </button>
                  <button
                    type="button"
                    onClick={() => adminSettleNow('teamB')}
                    className="h-7 px-2 rounded bg-rose-600 text-white font-bold cursor-pointer"
                  >
                    End: B Wins
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <input
                  type="url"
                  placeholder="Optional real MP4 / YouTube live video URL (blank = HD animated stream)"
                  value={customVideoUrl}
                  onChange={(e) => setCustomVideoUrl(e.target.value)}
                  className="flex-1 h-8 px-2.5 rounded-lg bg-[#0D0B08] border border-amber-500/35 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={adminSaveVideo}
                  className="h-8 px-3 rounded-lg bg-amber-500 text-black font-bold cursor-pointer shrink-0"
                >
                  Save URL
                </button>
              </div>
            </div>
          )}

          {/* My Active Bets & Recent Results */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#141926] border border-white/10 p-3 space-y-2">
              <div className="text-xs font-bold text-white">My Bets ({sportBets.length})</div>
              {sportBets.length === 0 ? (
                <div className="text-[11px] text-neutral-500">No bets placed on this sport yet.</div>
              ) : (
                sportBets.map((b) => (
                  <div key={b.id} className="flex items-center justify-between text-[11px] font-mono bg-[#0B0E17] rounded-lg px-2.5 py-1.5">
                    <span className="text-neutral-200 truncate">
                      {b.pick === 'teamA' ? currentMatch.teamA : b.pick === 'teamB' ? currentMatch.teamB : 'Draw'}
                    </span>
                    <span className="text-[#F5B942]">
                      Rs {b.amount} @ {b.odds}×
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl bg-[#141926] border border-white/10 p-3 space-y-2">
              <div className="text-xs font-bold text-white">Recent Winners</div>
              {currentMatch.recentResults.length === 0 ? (
                <div className="text-[11px] text-neutral-500">First match in progress...</div>
              ) : (
                currentMatch.recentResults.slice(0, 5).map((r, idx) => (
                  <div key={`${r.sportId}-${r.matchNumber}-${r.endedAt}-${idx}`} className="flex items-center justify-between text-[11px] font-mono bg-[#0B0E17] rounded-lg px-2.5 py-1.5">
                    <span className="text-neutral-400">#{r.matchNumber}</span>
                    <span className="text-white">{r.scoreA}–{r.scoreB}</span>
                    <span className="text-[#4ADE80] font-bold truncate max-w-[110px]">
                      {r.winner === 'teamA' ? r.teamA : r.winner === 'teamB' ? r.teamB : 'Draw'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
