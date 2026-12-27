import React from 'react';
import gatesAnubisImg from '../../assets/images/ultra_gates_anubis_1798372904301.jpg';
import jetXProImg from '../../assets/images/ultra_jet_x_pro_1798372904547.jpg';
import cricketSuperOverImg from '../../assets/images/ultra_cricket_super_over_1798372904898.jpg';
import royalDerbyImg from '../../assets/images/ultra_royal_derby_1798372905286.jpg';
import diamondMinesImg from '../../assets/images/ultra_diamond_mines_1798372905249.jpg';
import crazyWheelImg from '../../assets/images/ultra_crazy_wheel_1798372906265.jpg';
import {
  Anchor,
  Bomb,
  CandlestickChart,
  Candy,
  CarFront,
  Cherry,
  Club,
  Coins,
  Crown,
  Dices,
  Diamond,
  Fish,
  Flame,
  Footprints,
  Gem,
  Hammer,
  Layers,
  Orbit,
  Pickaxe,
  Plane,
  Radio,
  Rocket,
  Shield,
  Sparkles,
  Spade,
  Star,
  Sun,
  Swords,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import type { UltraGameId } from '../../types';
import { ULTRA_CLIENT_CATALOG } from './ultraCatalog';

export const ULTRA_IMAGE_COVERS: Partial<Record<UltraGameId, string>> = {
  gates_anubis: gatesAnubisImg,
  jet_x_pro: jetXProImg,
  cricket_super_over: cricketSuperOverImg,
  horse_derby: royalDerbyImg,
  diamonds_pro: diamondMinesImg,
  crazy_wheel: crazyWheelImg,
};

function CoverIcon({ gameId, color }: { gameId: UltraGameId; color: string }) {
  const cls = 'w-11 h-11 drop-shadow-[0_6px_14px_rgba(0,0,0,0.8)]';
  const style = { color };
  switch (gameId) {
    case 'sugar_rush_vip': return <Candy className={cls} style={style} />;
    case 'sweet_bonanza_x': return <Cherry className={cls} style={style} />;
    case 'big_bass_king': return <Fish className={cls} style={style} />;
    case 'wolf_gold_pro': return <Sparkles className={cls} style={style} />;
    case 'book_of_pharaoh': return <Sun className={cls} style={style} />;
    case 'aztec_sun': return <Sun className={cls} style={style} />;
    case 'dragon_pearl': return <Flame className={cls} style={style} />;
    case 'starlight_crown': return <Crown className={cls} style={style} />;
    case 'wild_west_bounty': return <Star className={cls} style={style} />;
    case 'buffalo_stampede': return <Hammer className={cls} style={style} />;
    case 'mega_joker_vip': return <Coins className={cls} style={style} />;
    case 'spaceman_nova': return <Rocket className={cls} style={style} />;
    case 'cricket_x': return <Target className={cls} style={style} />;
    case 'balloon_blitz': return <Orbit className={cls} style={style} />;
    case 'speed_racer_x': return <CarFront className={cls} style={style} />;
    case 'helicopter_vip': return <Plane className={cls} style={style} />;
    case 'stock_pulse': return <CandlestickChart className={cls} style={style} />;
    case 'meteor_drop': return <Zap className={cls} style={style} />;
    case 'squid_glass': return <Layers className={cls} style={style} />;
    case 'jungle_temple': return <Shield className={cls} style={style} />;
    case 'gold_digger': return <Pickaxe className={cls} style={style} />;
    case 'pirate_treasure': return <Anchor className={cls} style={style} />;
    case 'laser_heist': return <Radio className={cls} style={style} />;
    case 'rooftop_run': return <TrendingUp className={cls} style={style} />;
    case 'bomb_defuse': return <Bomb className={cls} style={style} />;
    case 'teen_patti_royal':
    case 'three_card_brag':
    case 'casino_war': return <Spade className={cls} style={style} />;
    case 'texas_holdem_duel':
    case 'caribbean_stud':
    case 'pontoon_21': return <Club className={cls} style={style} />;
    case 'fan_tan_live': return <Gem className={cls} style={style} />;
    case 'poker_hi_lo_pro': return <Diamond className={cls} style={style} />;
    case 'lightning_dice':
    case 'craps_express':
    case 'chuck_a_luck':
    case 'monopoly_roll': return <Dices className={cls} style={style} />;
    case 'money_drop_wheel':
    case 'lucky_spin_pro': return <Crown className={cls} style={style} />;
    case 'penalty_duel':
    case 'free_kick_pro': return <Trophy className={cls} style={style} />;
    case 'plinko_x1000': return <Diamond className={cls} style={style} />;
    case 'boxing_ko': return <Swords className={cls} style={style} />;
    case 'greyhound_sprint': return <Footprints className={cls} style={style} />;
    default: return <Crown className={cls} style={style} />;
  }
}

export function UltraPosterCover({ gameId }: { gameId: UltraGameId }) {
  const meta = ULTRA_CLIENT_CATALOG[gameId];
  const isCard = meta.engine === 'table';
  const isSlot = meta.engine === 'slot';
  const isCrash = meta.engine === 'crash';
  const isWheel = meta.engine === 'wheel';

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background: `radial-gradient(ellipse at 50% 24%, ${meta.accent}52 0%, ${meta.bgFrom} 46%, ${meta.bgTo} 100%)`,
      }}
    >
      {/* Subtle studio lighting rays */}
      <div
        className="absolute -top-10 left-1/2 -translate-x-1/2 w-48 h-48 rounded-full blur-3xl opacity-45"
        style={{ backgroundColor: meta.accent }}
      />

      {/* Engine-native visual composition for realistic AAA lobby look */}
      {isCard && (
        <div className="absolute inset-0 flex items-center justify-center -space-x-5 -translate-y-4">
          {[
            { rank: 'Q', suit: '♠', rot: -14, color: '#111827' },
            { rank: 'A', suit: '♥', rot: 0, color: '#DC2626' },
            { rank: 'K', suit: '♦', rot: 14, color: '#DC2626' },
          ].map((c, idx) => (
            <div
              key={c.rank}
              className="w-11 h-16 rounded-md bg-gradient-to-br from-white via-[#F9FAFB] to-[#E5E7EB] border border-[#D4A24C] shadow-[0_12px_22px_rgba(0,0,0,0.65)] p-1 flex flex-col justify-between"
              style={{
                transform: `rotate(${c.rot}deg) translateY(${idx === 1 ? -6 : 2}px)`,
                zIndex: idx === 1 ? 2 : 1,
              }}
            >
              <span className="font-display text-[10px] font-black leading-none" style={{ color: c.color }}>
                {c.rank}
              </span>
              <span className="text-base text-center leading-none" style={{ color: c.color }}>
                {c.suit}
              </span>
            </div>
          ))}
        </div>
      )}

      {isCrash && (
        <svg viewBox="0 0 180 240" className="absolute inset-0 w-full h-full opacity-90">
          <defs>
            <linearGradient id={`cg-${gameId}`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor={meta.accent} stopOpacity="0.05" />
              <stop offset="100%" stopColor={meta.accent} stopOpacity="0.55" />
            </linearGradient>
          </defs>
          <path d="M12 185 Q 78 165 148 56 L148 185 Z" fill={`url(#cg-${gameId})`} />
          <path d="M12 185 Q 78 165 148 56" fill="none" stroke={meta.accent} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="148" cy="56" r="6" fill="#FFFFFF" />
          <circle cx="148" cy="56" r="14" fill={meta.accent} opacity="0.35" />
          {[65, 105, 145].map((y) => (
            <line key={y} x1="12" y1={y} x2="168" y2={y} stroke="rgba(255,255,255,0.08)" strokeWidth="1" strokeDasharray="4 4" />
          ))}
        </svg>
      )}

      {isWheel && (
        <div className="absolute inset-0 flex items-center justify-center -translate-y-4">
          <svg viewBox="0 0 120 120" className="w-28 h-28 drop-shadow-[0_10px_24px_rgba(0,0,0,0.75)]">
            {Array.from({ length: 12 }).map((_, i) => {
              const a1 = (i * 30 * Math.PI) / 180;
              const a2 = ((i + 1) * 30 * Math.PI) / 180;
              const x1 = 60 + 54 * Math.cos(a1);
              const y1 = 60 + 54 * Math.sin(a1);
              const x2 = 60 + 54 * Math.cos(a2);
              const y2 = 60 + 54 * Math.sin(a2);
              const palette = ['#DC2626', '#111827', meta.accent, '#047857'];
              return (
                <path
                  key={i}
                  d={`M60,60 L${x1},${y1} A54,54 0 0,1 ${x2},${y2} Z`}
                  fill={palette[i % palette.length]}
                  stroke="#FDE68A"
                  strokeWidth="1"
                />
              );
            })}
            <circle cx="60" cy="60" r="16" fill="#0F172A" stroke="#F5B942" strokeWidth="3" />
          </svg>
        </div>
      )}

      {isSlot && (
        <div className="absolute inset-x-3 top-9 bottom-16 rounded-lg border border-white/15 bg-black/35 backdrop-blur-[1px] flex flex-col justify-between p-1.5 shadow-inner">
          <div className="grid grid-cols-3 gap-1 flex-1 opacity-75">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded border border-white/10 flex items-center justify-center text-[11px] font-mono font-bold text-white/80"
                style={{
                  background: idx === 4 ? `linear-gradient(135deg, ${meta.accent}88, #00000066)` : 'rgba(255,255,255,0.04)',
                }}
              >
                {idx === 4 ? '777' : idx % 2 === 0 ? '◆' : '★'}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Center metallic medallion focal icon */}
      {!isCard && (
        <div className="absolute inset-0 flex items-center justify-center -translate-y-4">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center border border-white/30 shadow-[0_14px_30px_rgba(0,0,0,0.65)]"
            style={{
              background: `linear-gradient(145deg, ${meta.accent}40, rgba(0,0,0,0.65))`,
            }}
          >
            <CoverIcon gameId={gameId} color={gameId === 'mega_joker_vip' ? '#FDE047' : '#FFFFFF'} />
          </div>
        </div>
      )}

      {/* Glossy diagonal sheen */}
      <div className="absolute -inset-x-10 -top-10 h-28 bg-gradient-to-b from-white/15 to-transparent rotate-[-12deg] pointer-events-none" />
    </div>
  );
}
