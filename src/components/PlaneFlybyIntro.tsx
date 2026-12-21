import React, { useEffect, useRef } from 'react';

interface PlaneFlybyIntroProps {
  onDone: () => void;
}

export function PlaneFlybyIntro({ onDone }: PlaneFlybyIntroProps) {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const timer = window.setTimeout(() => onDoneRef.current(), 1600);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      onClick={onDone}
      role="presentation"
      className="fixed inset-0 z-[100] overflow-hidden flex items-center justify-center bg-[#07070b] animate-intro-overlay cursor-pointer select-none"
    >
      {/* Dramatic purple-crimson gaming radial glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_52%,rgba(229,9,47,0.28)_0%,rgba(124,58,237,0.18)_34%,rgba(7,7,11,0.98)_74%)]" />

      {/* High-speed diagonal motion streaks */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute top-[28%] left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-[#ff335c]/70 to-transparent animate-speed-streak"
          style={{ animationDelay: '0ms' }}
        />
        <div
          className="absolute top-[48%] left-0 w-full h-[3px] bg-gradient-to-r from-transparent via-white/45 to-transparent animate-speed-streak"
          style={{ animationDelay: '90ms' }}
        />
        <div
          className="absolute top-[64%] left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-fuchsia-500/60 to-transparent animate-speed-streak"
          style={{ animationDelay: '160ms' }}
        />
      </div>

      {/* Expanding sonic shockwave ring */}
      <div className="pointer-events-none absolute w-48 h-48 rounded-full border-2 border-[#E5092F]/70 opacity-0 animate-sonic-ring" />

      {/* Center flashing Aviator wordmark */}
      <div className="pointer-events-none relative z-10 flex flex-col items-center animate-logo-surge">
        <span className="font-display italic font-black text-5xl sm:text-7xl tracking-tight text-[#E5092F] drop-shadow-[0_0_32px_rgba(229,9,47,0.75)]">
          Aviator
        </span>
        <span className="mt-1 font-mono text-[11px] sm:text-xs uppercase tracking-[0.38em] text-neutral-300/90">
          Ready for takeoff
        </span>
      </div>

      {/* High-speed Crimson Jet + Glowing Jetstream Swooshing Across Screen */}
      <div className="pointer-events-none absolute z-20 flex items-center animate-plane-swoosh">
        {/* Long fiery contrail */}
        <div className="w-[240px] sm:w-[380px] h-2 -mr-3 rounded-full bg-gradient-to-l from-[#ff2e55] via-[#E5092F]/70 to-transparent blur-[2px]" />
        <svg
          width="116"
          height="54"
          viewBox="0 0 116 54"
          fill="none"
          className="drop-shadow-[0_0_22px_rgba(229,9,47,0.95)] shrink-0"
        >
          {/* Afterburner core */}
          <ellipse cx="14" cy="27" rx="14" ry="5" fill="#FFD1DC" fillOpacity="0.9" />
          {/* Rear tail fin */}
          <path d="M26 24L12 6L36 18L26 24Z" fill="#E5092F" />
          {/* Lower stabilizer */}
          <path d="M28 31L18 42L40 34L28 31Z" fill="#B90726" />
          {/* Sleek crimson fuselage */}
          <path
            d="M110 27C94 17 58 14 26 21L22 32C54 39 92 36 110 27Z"
            fill="#F5103B"
          />
          {/* Cockpit highlight */}
          <path
            d="M84 22C74 18 62 18 52 21L64 25C72 24 80 24 84 22Z"
            fill="#FFE4EA"
            fillOpacity="0.88"
          />
          {/* Swept main wing */}
          <path d="M62 28L38 49L28 45L46 27L62 28Z" fill="#C8082A" />
          {/* Spinning nose propeller blur */}
          <line
            x1="112"
            y1="10"
            x2="112"
            y2="44"
            stroke="#FFFFFF"
            strokeOpacity="0.85"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}
