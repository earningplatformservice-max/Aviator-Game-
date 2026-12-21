import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { ActiveBet, FlightPhase } from '../types';

interface BetPanelProps {
  slot: 1 | 2;
  phase: FlightPhase;
  multiplier: number;
  balance: number;
  maxLimit: number;
  activeBet: ActiveBet | undefined;
  onPlaceBet: (slot: 1 | 2, amount: number, autoCashout: number | null) => Promise<void>;
  onCancelBet: (slot: 1 | 2) => Promise<void>;
  onCashout: (slot: 1 | 2) => Promise<void>;
}

const PRESETS = [100, 200, 500, 1000];

export function BetPanel({
  slot,
  phase,
  multiplier,
  balance,
  maxLimit,
  activeBet,
  onPlaceBet,
  onCancelBet,
  onCashout,
}: BetPanelProps) {
  const [tab, setTab] = useState<'bet' | 'auto'>('bet');
  const [amount, setAmount] = useState<string>(slot === 1 ? '100' : '500');
  const [autoVal, setAutoVal] = useState('2.00');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const parsedAmount = Math.max(0, Number(amount) || 0);
  const isWaiting = phase === 'WAITING';
  const isFlying = phase === 'FLYING';

  const hasPlacedActive = activeBet?.status === 'active';
  const hasCashedOut = activeBet?.status === 'cashed_out';

  const adjustAmount = (delta: number) => {
    const next = Math.max(10, Math.min(maxLimit, (Number(amount) || 0) + delta));
    setAmount(String(next));
    setErr('');
  };

  const handleAction = async () => {
    setErr('');
    setBusy(true);
    try {
      if (hasPlacedActive && isWaiting) {
        await onCancelBet(slot);
      } else if (hasPlacedActive && isFlying) {
        await onCashout(slot);
      } else if (isWaiting && !hasPlacedActive) {
        if (parsedAmount < 10) {
          throw new Error('Minimum bet is 10 PKR.');
        }
        if (balance <= 0) {
          throw new Error('Balance is 0 PKR. Deposit via JazzCash or EasyPaisa first.');
        }
        if (parsedAmount > balance) {
          throw new Error('Insufficient balance. Send a deposit request in Wallet.');
        }
        const autoNum = tab === 'auto' ? Number(autoVal) : null;
        await onPlaceBet(slot, parsedAmount, autoNum && autoNum >= 1.05 ? autoNum : null);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const potentialWin = hasPlacedActive ? activeBet!.amount * multiplier : 0;

  return (
    <div className="rounded-2xl gaming-panel p-2.5 flex flex-col gap-2">
      {/* Top centered Bet | Auto toggle */}
      <div className="flex justify-center">
        <div className="inline-flex items-center p-0.5 rounded-full bg-[#111214] border border-[#2A2C30]">
          <button
            type="button"
            disabled={hasPlacedActive}
            onClick={() => setTab('bet')}
            className={`px-4 py-0.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'bet' ? 'bg-[#2C2D30] text-white' : 'text-neutral-400 hover:text-white'
            }`}
          >
            Bet
          </button>
          <button
            type="button"
            disabled={hasPlacedActive}
            onClick={() => setTab('auto')}
            className={`px-4 py-0.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'auto' ? 'bg-[#2C2D30] text-white' : 'text-neutral-400 hover:text-white'
            }`}
          >
            Auto
          </button>
        </div>
      </div>

      {/* Main controls row */}
      <div className="grid grid-cols-[1fr_1.22fr] gap-2.5 items-stretch">
        {/* Left: pill stepper + 2x2 quick presets */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center h-9 px-1 rounded-full bg-[#111214] border border-[#2A2C30]">
            <button
              type="button"
              disabled={hasPlacedActive}
              onClick={() => adjustAmount(-50)}
              aria-label="Decrease bet"
              className="w-7 h-7 rounded-full border border-[#3A3C42] flex items-center justify-center text-neutral-300 hover:text-white disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="number"
              min={10}
              max={maxLimit}
              disabled={hasPlacedActive}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setErr('');
              }}
              className="flex-1 min-w-0 bg-transparent text-center font-mono text-sm font-bold text-white tabular-nums focus:outline-none"
            />
            <button
              type="button"
              disabled={hasPlacedActive}
              onClick={() => adjustAmount(50)}
              aria-label="Increase bet"
              className="w-7 h-7 rounded-full border border-[#3A3C42] flex items-center justify-center text-neutral-300 hover:text-white disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                disabled={hasPlacedActive}
                onClick={() => {
                  setAmount(String(p));
                  setErr('');
                }}
                className="h-6 rounded-full bg-[#111214] hover:bg-[#26282C] border border-[#2A2C30] disabled:opacity-40 text-[11px] font-mono tabular-nums text-neutral-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Classic Bright Green BET / Amber CASH OUT button */}
        <button
          type="button"
          onClick={handleAction}
          disabled={busy || (!hasPlacedActive && !isWaiting) || hasCashedOut}
          className={`min-h-[68px] rounded-2xl font-display font-bold flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer disabled:cursor-not-allowed border ${
            hasPlacedActive && isFlying
              ? 'bg-[#D97706] hover:bg-[#B45309] border-[#FBBF24]/60 text-white shadow-lg shadow-amber-500/20'
              : hasPlacedActive && isWaiting
              ? 'bg-[#DC2626] hover:bg-[#B91C1C] border-[#F87171]/50 text-white'
              : hasCashedOut
              ? 'bg-[#14532D] border-[#28B800]/50 text-lime-200'
              : isWaiting
              ? 'bg-[#28B800] hover:bg-[#24A600] border-[#66E33B]/60 text-white shadow-lg shadow-[#28B800]/25'
              : 'bg-[#26272B] border-[#34363C] text-neutral-400'
          }`}
        >
          {hasPlacedActive && isFlying ? (
            <>
              <span className="text-sm uppercase tracking-wider">Cash Out</span>
              <span className="font-mono text-lg tabular-nums">
                {potentialWin.toFixed(2)} PKR
              </span>
            </>
          ) : hasPlacedActive && isWaiting ? (
            <>
              <span className="text-sm uppercase tracking-wider">Cancel</span>
              <span className="font-mono text-base tabular-nums">
                {activeBet!.amount.toFixed(2)} PKR
              </span>
            </>
          ) : hasCashedOut ? (
            <>
              <span className="text-xs font-semibold">
                Won {activeBet!.cashoutMultiplier?.toFixed(2)}x
              </span>
              <span className="font-mono text-base tabular-nums">
                +{(activeBet!.winAmount || 0).toFixed(2)} PKR
              </span>
            </>
          ) : isWaiting ? (
            <>
              <span className="text-lg uppercase tracking-wide leading-tight">Bet</span>
              <span className="font-mono text-sm font-semibold tabular-nums">
                {parsedAmount.toFixed(2)} PKR
              </span>
            </>
          ) : (
            <span className="text-xs font-semibold">
              {phase === 'CRASHED' ? 'Preparing round...' : 'Round in flight'}
            </span>
          )}
        </button>
      </div>

      {/* Auto Cashout row when Auto tab selected */}
      {tab === 'auto' && (
        <div className="pt-2 border-t border-[#2A2C30] flex items-center justify-between gap-3 text-xs text-neutral-300">
          <span>Auto Cash Out Multiplier</span>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              step="0.1"
              min="1.05"
              max="500"
              disabled={hasPlacedActive}
              value={autoVal}
              onChange={(e) => setAutoVal(e.target.value)}
              className="w-20 h-7 px-2 rounded-full bg-[#111214] border border-[#2A2C30] font-mono text-xs text-white text-center tabular-nums focus:outline-none focus:border-[#28B800]"
            />
            <span className="font-mono text-neutral-400">x</span>
          </div>
        </div>
      )}

      {err && <p className="text-xs text-rose-400">{err}</p>}
    </div>
  );
}
