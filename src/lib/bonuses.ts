export interface FirstDepositBonusTier {
  minAmount: number;
  bonusAmount: number;
  label: string;
}

export const FIRST_DEPOSIT_BONUS_TIERS: FirstDepositBonusTier[] = [
  { minAmount: 100, bonusAmount: 20, label: '+20' },
  { minAmount: 150, bonusAmount: 35, label: '+35' },
  { minAmount: 500, bonusAmount: 100, label: '+100' },
  { minAmount: 1000, bonusAmount: 180, label: '+180' },
  { minAmount: 3000, bonusAmount: 280, label: '+280' },
  { minAmount: 5000, bonusAmount: 500, label: '+500' },
  { minAmount: 10000, bonusAmount: 1000, label: '+1,000' },
  { minAmount: 25000, bonusAmount: 1800, label: '+1,800' },
];

export function calculateFirstDepositBonus(amountPkr: number): {
  bonusAmount: number;
  totalCredit: number;
  matchedMinAmount: number;
} {
  const safe = Number(amountPkr);
  if (!Number.isFinite(safe) || safe < 100) {
    return { bonusAmount: 0, totalCredit: Number.isFinite(safe) ? safe : 0, matchedMinAmount: 0 };
  }
  let bonusAmount = 0;
  let matchedMinAmount = 0;
  for (const tier of FIRST_DEPOSIT_BONUS_TIERS) {
    if (safe >= tier.minAmount) {
      bonusAmount = tier.bonusAmount;
      matchedMinAmount = tier.minAmount;
    }
  }
  const totalCredit = Math.round((safe + bonusAmount) * 100) / 100;
  return { bonusAmount, totalCredit, matchedMinAmount };
}

export function getPresetBonusAmount(amountPkr: number): number | null {
  const found = FIRST_DEPOSIT_BONUS_TIERS.find((t) => t.minAmount === amountPkr);
  return found ? found.bonusAmount : null;
}

export interface ReferralLevelTier {
  level: number;
  title: string;
  minFriends: number;
  maxFriends: number | null;
  rewardPerFriend: number;
}

export const REFERRAL_MIN_DEPOSIT_PKR = 600;

export const REFERRAL_LEVEL_TIERS: ReferralLevelTier[] = [
  { level: 1, title: 'Level 1', minFriends: 0, maxFriends: 2, rewardPerFriend: 600 },
  { level: 2, title: 'Level 2', minFriends: 3, maxFriends: 5, rewardPerFriend: 750 },
  { level: 3, title: 'Level 3', minFriends: 6, maxFriends: 10, rewardPerFriend: 900 },
  { level: 4, title: 'Level 4', minFriends: 11, maxFriends: 20, rewardPerFriend: 1100 },
  { level: 5, title: 'Level 5', minFriends: 21, maxFriends: null, rewardPerFriend: 1500 },
];

export function getReferralLevelInfo(qualifiedCount: number) {
  let idx = 0;
  for (let i = 0; i < REFERRAL_LEVEL_TIERS.length; i++) {
    if (qualifiedCount >= REFERRAL_LEVEL_TIERS[i].minFriends) {
      idx = i;
    }
  }
  const current = REFERRAL_LEVEL_TIERS[idx];
  const next = idx < REFERRAL_LEVEL_TIERS.length - 1 ? REFERRAL_LEVEL_TIERS[idx + 1] : null;
  const target = next ? next.minFriends : current.minFriends;
  const span = next ? next.minFriends - current.minFriends : 1;
  const progress = next
    ? Math.min(100, Math.max(0, ((qualifiedCount - current.minFriends) / span) * 100))
    : 100;
  return {
    current,
    next,
    target,
    progress,
    isMax: !next,
  };
}
