import React from 'react';
import type { UltraGameId } from '../../types';
import { ULTRA_CLIENT_CATALOG } from './ultraCatalog';
import { UltraArcadeActionEngine } from './UltraArcadeActionEngine';
import { UltraCrashEngine } from './UltraCrashEngine';
import { UltraGridEngine } from './UltraGridEngine';
import { UltraSlotEngine } from './UltraSlotEngine';
import { UltraTableEngine } from './UltraTableEngine';
import { UltraWheelDiceEngine } from './UltraWheelDiceEngine';

interface UltraGameRouterProps {
  gameId: UltraGameId;
  onBack: () => void;
  onBalanceChange: (b: number) => void;
}

export function UltraGameRouter({ gameId, onBack, onBalanceChange }: UltraGameRouterProps) {
  const meta = ULTRA_CLIENT_CATALOG[gameId];
  switch (meta.engine) {
    case 'slot':
      return <UltraSlotEngine gameId={gameId} onBack={onBack} onBalanceChange={onBalanceChange} />;
    case 'crash':
      return <UltraCrashEngine gameId={gameId} onBack={onBack} onBalanceChange={onBalanceChange} />;
    case 'grid':
      return <UltraGridEngine gameId={gameId} onBack={onBack} onBalanceChange={onBalanceChange} />;
    case 'table':
      return <UltraTableEngine gameId={gameId} onBack={onBack} onBalanceChange={onBalanceChange} />;
    case 'wheel':
      return <UltraWheelDiceEngine gameId={gameId} onBack={onBack} onBalanceChange={onBalanceChange} />;
    case 'action':
    default:
      return <UltraArcadeActionEngine gameId={gameId} onBack={onBack} onBalanceChange={onBalanceChange} />;
  }
}
