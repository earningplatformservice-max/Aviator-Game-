import type { UltraEngineType, UltraGameId } from '../../types';

export interface UltraClientMeta {
  gameId: UltraGameId;
  title: string;
  provider: string;
  engine: UltraEngineType;
  subtitle: string;
  accent: string;
  bgFrom: string;
  bgTo: string;
  tagline: string;
  /** Optional custom symbol labels for slot games or theme hint */
  theme: string;
}

export const ULTRA_CLIENT_CATALOG: Record<UltraGameId, UltraClientMeta> = {
  // 12 Realistic Video Slots
  gates_anubis: { gameId: 'gates_anubis', title: 'Gates of Anubis', provider: 'VIP SLOTS', engine: 'slot', subtitle: 'EGYPT · 500×', accent: '#F5B942', bgFrom: '#3B2508', bgTo: '#0D0905', tagline: 'Golden Egyptian temple tumbling reels', theme: 'egypt' },
  sugar_rush_vip: { gameId: 'sugar_rush_vip', title: 'Sugar Blitz', provider: 'VIP SLOTS', engine: 'slot', subtitle: 'CASCADE · 400×', accent: '#EC4899', bgFrom: '#5B1139', bgTo: '#130711', tagline: 'Glossy candy cascade multiplier grid', theme: 'candy' },
  sweet_bonanza_x: { gameId: 'sweet_bonanza_x', title: 'Berry Bonanza', provider: 'VIP SLOTS', engine: 'slot', subtitle: 'TUMBLE · 500×', accent: '#F43F5E', bgFrom: '#4C0E21', bgTo: '#11060A', tagline: 'Rich orchard gems & golden bomb spins', theme: 'fruit' },
  big_bass_king: { gameId: 'big_bass_king', title: 'Golden Angler', provider: 'FISHING', engine: 'slot', subtitle: 'REEL · 350×', accent: '#0EA5E9', bgFrom: '#073B5B', bgTo: '#040E18', tagline: 'Deep-sea trophy catch cash reels', theme: 'ocean' },
  wolf_gold_pro: { gameId: 'wolf_gold_pro', title: 'Midnight Wolf', provider: 'VIP SLOTS', engine: 'slot', subtitle: 'JACKPOT · 300×', accent: '#818CF8', bgFrom: '#1E1B4B', bgTo: '#070713', tagline: 'Moonlit desert canyon respins', theme: 'night' },
  book_of_pharaoh: { gameId: 'book_of_pharaoh', title: 'Book of Pharaoh', provider: 'VIP SLOTS', engine: 'slot', subtitle: 'TOMB · 500×', accent: '#D97706', bgFrom: '#451A03', bgTo: '#110803', tagline: 'Sacred expanding wild tomb reels', theme: 'egypt' },
  aztec_sun: { gameId: 'aztec_sun', title: 'Aztec Empire', provider: 'VIP SLOTS', engine: 'slot', subtitle: 'HOLD · 250×', accent: '#EAB308', bgFrom: '#363106', bgTo: '#0B0B04', tagline: 'Ancient sun medallions & hold spins', theme: 'jungle' },
  dragon_pearl: { gameId: 'dragon_pearl', title: 'Jade Dragon', provider: 'ROYAL SLOTS', engine: 'slot', subtitle: 'PEARL · 400×', accent: '#10B981', bgFrom: '#064E3B', bgTo: '#03120E', tagline: 'Imperial dragon pearls & lucky lanterns', theme: 'asia' },
  starlight_crown: { gameId: 'starlight_crown', title: 'Starlight Crown', provider: 'ROYAL SLOTS', engine: 'slot', subtitle: 'GEMS · 500×', accent: '#A855F7', bgFrom: '#3B0764', bgTo: '#0B0414', tagline: 'Royal celestial crystal multipliers', theme: 'royal' },
  wild_west_bounty: { gameId: 'wild_west_bounty', title: 'Outlaw Gold', provider: 'VIP SLOTS', engine: 'slot', subtitle: 'DUEL · 450×', accent: '#C2410C', bgFrom: '#431407', bgTo: '#0F0604', tagline: 'High-noon showdown sticky wilds', theme: 'west' },
  buffalo_stampede: { gameId: 'buffalo_stampede', title: 'Canyon Buffalo', provider: 'VIP SLOTS', engine: 'slot', subtitle: 'PLAINS · 300×', accent: '#EA580C', bgFrom: '#4A1D08', bgTo: '#110804', tagline: 'Sunset plains thunder stampede', theme: 'west' },
  mega_joker_vip: { gameId: 'mega_joker_vip', title: 'Classic 777 VIP', provider: 'VEGAS CLUB', engine: 'slot', subtitle: '777 · 200×', accent: '#DC2626', bgFrom: '#450A0A', bgTo: '#120404', tagline: 'Polished brass Vegas 777 reels', theme: 'vegas' },

  // 8 Live Crash Multiplier Games
  jet_x_pro: { gameId: 'jet_x_pro', title: 'JetX Turbo', provider: 'TURBO CRASH', engine: 'crash', subtitle: 'CRASH · 1000×', accent: '#F97316', bgFrom: '#172554', bgTo: '#070B19', tagline: 'Supersonic jet climb · Cash out before boom', theme: 'jet' },
  spaceman_nova: { gameId: 'spaceman_nova', title: 'Cosmonaut X', provider: 'TURBO CRASH', engine: 'crash', subtitle: 'ORBIT · 1000×', accent: '#38BDF8', bgFrom: '#0C1E3A', bgTo: '#030712', tagline: 'Orbital deep-space multiplier ascent', theme: 'space' },
  cricket_x: { gameId: 'cricket_x', title: 'Sixer Crash', provider: 'CRICKET LIVE', engine: 'crash', subtitle: 'CRASH · 500×', accent: '#22C55E', bgFrom: '#064E3B', bgTo: '#04120D', tagline: 'Night stadium soaring sixer ball multiplier', theme: 'cricket' },
  balloon_blitz: { gameId: 'balloon_blitz', title: 'Hot Air Blitz', provider: 'TURBO CRASH', engine: 'crash', subtitle: 'CLIMB · 500×', accent: '#F59E0B', bgFrom: '#451A03', bgTo: '#0B0906', tagline: 'Golden sky balloon altitude rush', theme: 'balloon' },
  speed_racer_x: { gameId: 'speed_racer_x', title: 'Nitro Drift X', provider: 'TURBO CRASH', engine: 'crash', subtitle: 'TURBO · 500×', accent: '#EF4444', bgFrom: '#3B0A14', bgTo: '#09070B', tagline: 'Midnight highway tachometer surge', theme: 'car' },
  helicopter_vip: { gameId: 'helicopter_vip', title: 'Chopper Escape', provider: 'TURBO CRASH', engine: 'crash', subtitle: 'SKY · 500×', accent: '#14B8A6', bgFrom: '#0A2E36', bgTo: '#040B0E', tagline: 'Night skyline chopper climb & bailout', theme: 'chopper' },
  stock_pulse: { gameId: 'stock_pulse', title: 'Crypto Pulse', provider: 'LIVE MARKET', engine: 'crash', subtitle: 'BULL · 1000×', accent: '#10B981', bgFrom: '#062C22', bgTo: '#05080B', tagline: 'Real-time bull chart surge · Sell before crash', theme: 'chart' },
  meteor_drop: { gameId: 'meteor_drop', title: 'Comet Surge', provider: 'TURBO CRASH', engine: 'crash', subtitle: 'COMET · 500×', accent: '#8B5CF6', bgFrom: '#2E1065', bgTo: '#070511', tagline: 'Aurora comet arc across starlit sky', theme: 'comet' },

  // 8 Interactive Grid & Risk Games
  diamonds_pro: { gameId: 'diamonds_pro', title: 'Diamond Mines', provider: 'VAULT PRO', engine: 'grid', subtitle: '5×5 · 240×', accent: '#3B82F6', bgFrom: '#0F2547', bgTo: '#070B14', tagline: 'Uncover royal sapphires inside the steel vault', theme: 'diamonds' },
  squid_glass: { gameId: 'squid_glass', title: 'Glass Bridge', provider: 'ARENA PRO', engine: 'grid', subtitle: '10 STEPS · 90×', accent: '#EC4899', bgFrom: '#3F0E2B', bgTo: '#09060D', tagline: 'Pick tempered glass panes to cross alive', theme: 'glass' },
  jungle_temple: { gameId: 'jungle_temple', title: 'Temple Steps', provider: 'ARENA PRO', engine: 'grid', subtitle: 'CLIMB · 120×', accent: '#D97706', bgFrom: '#3E2308', bgTo: '#0C0804', tagline: 'Climb torchlit ancient stone idols', theme: 'temple' },
  gold_digger: { gameId: 'gold_digger', title: 'Gold Rush Dig', provider: 'VAULT PRO', engine: 'grid', subtitle: 'SHAFT · 180×', accent: '#EAB308', bgFrom: '#3A2A06', bgTo: '#0B0904', tagline: 'Crack ore blocks for pure gold nuggets', theme: 'gold' },
  pirate_treasure: { gameId: 'pirate_treasure', title: 'Pirate Chest', provider: 'VAULT PRO', engine: 'grid', subtitle: 'MAP · 200×', accent: '#B45309', bgFrom: '#2E180B', bgTo: '#090604', tagline: 'Open captain chests across the map grid', theme: 'pirate' },
  laser_heist: { gameId: 'laser_heist', title: 'Laser Vault', provider: 'VAULT PRO', engine: 'grid', subtitle: 'STEALTH · 150×', accent: '#EF4444', bgFrom: '#330A0F', bgTo: '#090609', tagline: 'Bypass security beams for vault loot', theme: 'laser' },
  rooftop_run: { gameId: 'rooftop_run', title: 'Sky Jump', provider: 'ARENA PRO', engine: 'grid', subtitle: 'ROOF · 120×', accent: '#0EA5E9', bgFrom: '#0A2540', bgTo: '#040912', tagline: 'Leap skylight platforms across the city', theme: 'rooftop' },
  bomb_defuse: { gameId: 'bomb_defuse', title: 'Wire Cut Pro', provider: 'VAULT PRO', engine: 'grid', subtitle: 'DEFUSE · 160×', accent: '#F97316', bgFrom: '#3B1606', bgTo: '#0B0604', tagline: 'Cut safe brass circuits before detonation', theme: 'bomb' },

  // 8 Luxury Card Tables
  teen_patti_royal: { gameId: 'teen_patti_royal', title: 'Teen Patti VIP', provider: 'LIVE TABLE', engine: 'table', subtitle: '3 CARD · 40×', accent: '#DC2626', bgFrom: '#0F3D29', bgTo: '#05150E', tagline: 'Classic 3-card flush, sequence & trail table', theme: 'felt_green' },
  texas_holdem_duel: { gameId: 'texas_holdem_duel', title: "Hold'em Duel", provider: 'LIVE TABLE', engine: 'table', subtitle: 'POKER · 20×', accent: '#10B981', bgFrom: '#0D3B2E', bgTo: '#05120F', tagline: 'Heads-up 5-card Texas poker showdown', theme: 'felt_green' },
  caribbean_stud: { gameId: 'caribbean_stud', title: 'Caribbean Stud', provider: 'LIVE TABLE', engine: 'table', subtitle: '5 CARD · 100×', accent: '#0284C7', bgFrom: '#0B2F4A', bgTo: '#04101A', tagline: 'High-stakes 5-card dealer showdown', theme: 'felt_navy' },
  three_card_brag: { gameId: 'three_card_brag', title: 'Three Card Pro', provider: 'LIVE TABLE', engine: 'table', subtitle: 'ANTE · 40×', accent: '#D97706', bgFrom: '#3D1518', bgTo: '#120608', tagline: 'Fast burgundy felt 3-card showdown', theme: 'felt_red' },
  casino_war: { gameId: 'casino_war', title: 'Casino War', provider: 'LIVE TABLE', engine: 'table', subtitle: 'WAR · 10×', accent: '#E5092F', bgFrom: '#420F14', bgTo: '#110506', tagline: 'Highest single card wins · Tie pays 10×', theme: 'felt_red' },
  pontoon_21: { gameId: 'pontoon_21', title: 'Pontoon 21', provider: 'LIVE TABLE', engine: 'table', subtitle: 'ROYAL · 2.5×', accent: '#059669', bgFrom: '#0B3A2D', bgTo: '#04130F', tagline: 'British velvet 21 showdown table', theme: 'felt_green' },
  fan_tan_live: { gameId: 'fan_tan_live', title: 'Fan Tan Gold', provider: 'ASIAN TABLE', engine: 'table', subtitle: 'BEADS · 3.8×', accent: '#CA8A04', bgFrom: '#3B2809', bgTo: '#0F0A03', tagline: 'Predict remaining ivory beads (1–4)', theme: 'felt_gold' },
  poker_hi_lo_pro: { gameId: 'poker_hi_lo_pro', title: 'Card Streak', provider: 'LIVE TABLE', engine: 'table', subtitle: 'HI-LO · 25×', accent: '#6366F1', bgFrom: '#1C1B4B', bgTo: '#070716', tagline: 'Call Higher or Lower on the next draw', theme: 'felt_navy' },

  // 7 Physics Wheels & Dice Games
  crazy_wheel: { gameId: 'crazy_wheel', title: 'Mega Wheel', provider: 'GAME SHOW', engine: 'wheel', subtitle: 'SHOW · 50×', accent: '#EAB308', bgFrom: '#3D1D06', bgTo: '#0E0704', tagline: 'Studio brass wheel · Hit up to 50× live', theme: 'wheel' },
  lightning_dice: { gameId: 'lightning_dice', title: 'Lightning Dice', provider: 'GAME SHOW', engine: 'wheel', subtitle: '3 DICE · 150×', accent: '#FACC15', bgFrom: '#2F2608', bgTo: '#090805', tagline: '3 tumbling ivory dice with bolt boosts', theme: 'dice' },
  craps_express: { gameId: 'craps_express', title: 'Street Craps', provider: 'LIVE TABLE', engine: 'wheel', subtitle: 'PASS · 12×', accent: '#10B981', bgFrom: '#0A3B28', bgTo: '#04130C', tagline: 'Fast mahogany twin-dice shootout', theme: 'dice' },
  chuck_a_luck: { gameId: 'chuck_a_luck', title: 'Golden Cage', provider: 'ASIAN TABLE', engine: 'wheel', subtitle: 'TRIPLE · 18×', accent: '#F59E0B', bgFrom: '#3F2307', bgTo: '#0D0803', tagline: 'Classic 3-dice wire tumbler cage', theme: 'dice' },
  money_drop_wheel: { gameId: 'money_drop_wheel', title: 'Bonus Spin', provider: 'GAME SHOW', engine: 'wheel', subtitle: 'DUAL · 80×', accent: '#EF4444', bgFrom: '#451015', bgTo: '#110506', tagline: 'Ruby & gold concentric multiplier wheel', theme: 'wheel' },
  monopoly_roll: { gameId: 'monopoly_roll', title: 'City Board', provider: 'GAME SHOW', engine: 'wheel', subtitle: 'ROLL · 45×', accent: '#0EA5E9', bgFrom: '#0C2D48', bgTo: '#040D16', tagline: 'Twin-dice city tile multipliers', theme: 'dice' },
  lucky_spin_pro: { gameId: 'lucky_spin_pro', title: 'Crown Roulette', provider: 'LIVE TABLE', engine: 'wheel', subtitle: '37 · 35×', accent: '#DC2626', bgFrom: '#3B0F14', bgTo: '#0D0506', tagline: 'European 35× fast spinning wheel', theme: 'wheel' },

  // 7 Sports & Arcade Action Games
  penalty_duel: { gameId: 'penalty_duel', title: 'World Penalty', provider: 'SPORTS LIVE', engine: 'action', subtitle: 'SHOOT · 30×', accent: '#16A34A', bgFrom: '#0A3B1E', bgTo: '#04120A', tagline: 'Pick corner & beat the diving goalkeeper', theme: 'soccer' },
  cricket_super_over: { gameId: 'cricket_super_over', title: 'Super Over', provider: 'CRICKET LIVE', engine: 'action', subtitle: 'SIXER · 12×', accent: '#10B981', bgFrom: '#093824', bgTo: '#04110B', tagline: 'Loft, Drive, Sweep or Pull under lights', theme: 'cricket' },
  plinko_x1000: { gameId: 'plinko_x1000', title: 'Plinko Gold', provider: 'ARENA PRO', engine: 'action', subtitle: 'DROP · 1000×', accent: '#F5B942', bgFrom: '#172038', bgTo: '#070A12', tagline: 'Multi-pin gravity drop · 100× edge slots', theme: 'plinko' },
  free_kick_pro: { gameId: 'free_kick_pro', title: 'Free Kick VIP', provider: 'SPORTS LIVE', engine: 'action', subtitle: 'CURL · 16×', accent: '#22C55E', bgFrom: '#0B3A23', bgTo: '#04110B', tagline: 'Bend the ball into top corner bins', theme: 'soccer' },
  boxing_ko: { gameId: 'boxing_ko', title: 'KO Punch', provider: 'SPORTS LIVE', engine: 'action', subtitle: 'RING · 18×', accent: '#DC2626', bgFrom: '#450A0A', bgTo: '#110404', tagline: 'Hook, Cross or Uppercut for ring KO', theme: 'boxing' },
  horse_derby: { gameId: 'horse_derby', title: 'Royal Derby', provider: 'LIVE RACING', engine: 'action', subtitle: 'TURF · 14×', accent: '#D97706', bgFrom: '#133317', bgTo: '#060F08', tagline: 'Pick your silk runner in a 6-horse turf sprint', theme: 'horse' },
  greyhound_sprint: { gameId: 'greyhound_sprint', title: 'Night Sprint', provider: 'LIVE RACING', engine: 'action', subtitle: 'RACE · 12×', accent: '#3B82F6', bgFrom: '#0F2544', bgTo: '#040B16', tagline: 'Floodlit 6-lane oval track race', theme: 'race' },
};

export const ULTRA_GAME_ID_LIST: UltraGameId[] = Object.keys(ULTRA_CLIENT_CATALOG) as UltraGameId[];

export const ULTRA_SUBTITLES: Record<UltraGameId, string> = ULTRA_GAME_ID_LIST.reduce(
  (acc, id) => {
    acc[id] = ULTRA_CLIENT_CATALOG[id].subtitle;
    return acc;
  },
  {} as Record<UltraGameId, string>
);
