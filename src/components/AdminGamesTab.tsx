import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronsUp,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  ImagePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { readAndCompressImage } from '../lib/imageUpload';
import { GameCategory, GameLaunchType, LobbyGame } from '../types';

interface AdminGamesTabProps {
  onFlash: (kind: 'ok' | 'err', text: string) => void;
}

const CATEGORIES: GameCategory[] = ['Hot', 'Mini Games', 'Slot', 'Cards', 'Fishing'];
const ACCENT_SWATCHES = ['#E5092F', '#F5B942', '#3B82F6', '#10B981', '#8B5CF6'];

export function AdminGamesTab({ onFlash }: AdminGamesTabProps) {
  const [games, setGames] = useState<LobbyGame[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('AEROPULSE');
  const [category, setCategory] = useState<GameCategory>('Hot');
  const [launchType, setLaunchType] = useState<GameLaunchType>('aviator');
  const [launchUrl, setLaunchUrl] = useState('');
  const [accentColor, setAccentColor] = useState(ACCENT_SWATCHES[0]);
  const [isHot, setIsHot] = useState(true);
  const [coverDataUrl, setCoverDataUrl] = useState<string | null>(null);
  const [coverSize, setCoverSize] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadGames = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ games: LobbyGame[] }>('/api/admin/games');
      setGames(res.games || []);
    } catch (e) {
      onFlash('err', e instanceof Error ? e.message : 'Could not load games.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGames();
  }, []);

  const handlePickCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, sizeLabel } = await readAndCompressImage(file, 960, false);
      setCoverDataUrl(dataUrl);
      setCoverSize(sizeLabel);
    } catch (err) {
      onFlash('err', err instanceof Error ? err.message : 'Could not read image.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleAddGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || title.trim().length < 2) {
      onFlash('err', 'Enter a game name (at least 2 characters).');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<{ game: LobbyGame; games: LobbyGame[] }>('/api/admin/games', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          provider: provider.trim() || 'AEROPULSE',
          category,
          launchType,
          launchUrl: launchType === 'url' ? launchUrl.trim() : undefined,
          accentColor,
          isHot,
          coverImage: coverDataUrl || undefined,
        }),
      });
      setGames(res.games);
      setTitle('');
      setLaunchUrl('');
      setCoverDataUrl(null);
      setCoverSize('');
      onFlash('ok', `"${res.game.title}" added to Home lobby live.`);
    } catch (err) {
      onFlash('err', err instanceof Error ? err.message : 'Could not add game.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (game: LobbyGame, patch: { enabled?: boolean; isHot?: boolean }) => {
    try {
      const res = await apiRequest<{ games: LobbyGame[] }>(`/api/admin/games/${game.id}/toggle`, {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      setGames(res.games);
    } catch (err) {
      onFlash('err', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDelete = async (gameId: string) => {
    try {
      const res = await apiRequest<{ games: LobbyGame[] }>(`/api/admin/games/${gameId}`, {
        method: 'DELETE',
      });
      setGames(res.games);
      setConfirmDeleteId(null);
      onFlash('ok', 'Game removed from Home lobby.');
    } catch (err) {
      onFlash('err', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleMove = async (index: number, action: 'up' | 'down' | 'top') => {
    if (games.length < 2) return;
    const next = [...games];
    if (action === 'up') {
      if (index <= 0) return;
      const [item] = next.splice(index, 1);
      next.splice(index - 1, 0, item);
    } else if (action === 'down') {
      if (index >= next.length - 1) return;
      const [item] = next.splice(index, 1);
      next.splice(index + 1, 0, item);
    } else {
      if (index <= 0) return;
      const [item] = next.splice(index, 1);
      next.unshift(item);
    }

    setGames(next.map((g, i) => ({ ...g, sortOrder: i })));
    try {
      const res = await apiRequest<{ games: LobbyGame[] }>('/api/admin/games/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: next.map((g) => g.id) }),
      });
      setGames(res.games);
      onFlash('ok', 'Game order updated live on Home page.');
    } catch (err) {
      onFlash('err', err instanceof Error ? err.message : 'Could not reorder games.');
      loadGames();
    }
  };

  return (
    <div className="space-y-5">
      {/* Add New Game Card */}
      <form
        onSubmit={handleAddGame}
        className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center gap-2 pb-2 border-b border-[#2A2C30]">
          <Plus className="w-4 h-4 text-[#F5B942]" />
          <h2 className="font-display text-base font-bold text-white">
            Add Game to Home Lobby
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">
              Game Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Aviator Turbo, Mines"
              className="w-full h-10 px-3 rounded-lg bg-[#111214] border border-[#2A2C30] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F5B942]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">
              Provider Label
            </label>
            <input
              type="text"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              placeholder="AEROPULSE"
              className="w-full h-10 px-3 rounded-lg bg-[#111214] border border-[#2A2C30] text-sm font-mono text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F5B942]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as GameCategory)}
              className="w-full h-10 px-3 rounded-lg bg-[#111214] border border-[#2A2C30] text-sm text-white focus:outline-none focus:border-[#F5B942]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">
              When Player Taps Card
            </label>
            <select
              value={launchType}
              onChange={(e) => setLaunchType(e.target.value as GameLaunchType)}
              className="w-full h-10 px-3 rounded-lg bg-[#111214] border border-[#2A2C30] text-sm text-white focus:outline-none focus:border-[#F5B942]"
            >
              <option value="aviator">Open Live Aviator Flight Game</option>
              <option value="aviator_x">Open Aviator X (Gold Jet Crash)</option>
              <option value="rocket">Open Star Rocket (Space Crash)</option>
              <option value="garuda">Open Fortune Garuda 500 (Slot)</option>
              <option value="money_coming">Open Money Coming (Wheel &amp; Digit Slot)</option>
              <option value="super_ace">Open Super Ace (Cascading Cards Slot)</option>
              <option value="roulette">Open European Roulette (Wheel Table)</option>
              <option value="up_down">Open 7 Up 7 Down (Glass Dome Dice)</option>
              <option value="chicken_road">Open Chicken Road (Lane Crash)</option>
              <option value="fortune_gems">Open Fortune Gems (3×3 + Mult Slot)</option>
              <option value="live_sports">Open Live Sports Arena (Stream Betting)</option>
              <option value="url">Open External Game Link (https://)</option>
              <option value="coming_soon">Show &quot;Coming Soon&quot; Notice</option>
            </select>
          </div>

          {launchType === 'url' ? (
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">
                Game URL (https://) *
              </label>
              <input
                type="url"
                required
                value={launchUrl}
                onChange={(e) => setLaunchUrl(e.target.value)}
                placeholder="https://example.com/game"
                className="w-full h-10 px-3 rounded-lg bg-[#111214] border border-[#2A2C30] text-sm font-mono text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F5B942]"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">
                Card Accent Color
              </label>
              <div className="flex items-center gap-2 h-10">
                {ACCENT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAccentColor(hex)}
                    aria-label={`Color ${hex}`}
                    className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                      accentColor === hex ? 'ring-2 ring-white scale-110' : 'opacity-75'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handlePickCover}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="h-9 px-3 rounded-lg bg-[#26272B] hover:bg-[#32343A] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#F5B942]" />
              {coverDataUrl ? `Cover Ready (${coverSize})` : 'Upload Cover Image'}
            </button>
            {coverDataUrl && (
              <button
                type="button"
                onClick={() => {
                  setCoverDataUrl(null);
                  setCoverSize('');
                }}
                className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isHot}
              onChange={(e) => setIsHot(e.target.checked)}
              className="accent-[#E5092F]"
            />
            <Flame className="w-3.5 h-3.5 text-[#FF5C28]" />
            Show HOT tag &amp; feature in Hot
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="h-10 px-5 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] hover:brightness-110 disabled:opacity-60 text-[#111214] font-display font-bold text-sm cursor-pointer"
        >
          {saving ? 'Adding...' : 'Add Game to Home'}
        </button>
      </form>

      {/* Current Catalog */}
      <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[#2A2C30]">
          <h3 className="font-display text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-[#F5B942]" />
            Home Lobby Games ({games.length})
          </h3>
        </div>

        {loading ? (
          <p className="text-xs text-neutral-400 py-6 text-center">Loading games...</p>
        ) : (
          <div className="divide-y divide-[#2A2C30]">
            {games.map((g, idx) => (
              <div
                key={g.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 text-center font-mono text-xs font-bold text-[#F5B942] shrink-0">
                    #{idx + 1}
                  </span>
                  {g.coverUrl ? (
                    <img
                      src={g.coverUrl}
                      alt={g.title}
                      className="w-11 h-14 rounded-lg object-cover border border-white/10 shrink-0"
                    />
                  ) : (
                    <span
                      className="w-11 h-14 rounded-lg flex items-center justify-center text-white shrink-0 border border-white/10"
                      style={{
                        background: `radial-gradient(circle, ${g.accentColor || '#E5092F'}88, #141418)`,
                      }}
                    >
                      <Gamepad2 className="w-5 h-5" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white flex items-center gap-1.5 truncate">
                      <span>{g.title}</span>
                      {g.isHot && (
                        <span className="text-[10px] font-bold text-[#FF5C28]">· HOT</span>
                      )}
                      {!g.enabled && (
                        <span className="text-[10px] font-semibold text-neutral-400">· Hidden</span>
                      )}
                    </div>
                    <div className="text-xs text-neutral-400 mt-0.5 truncate">
                      {g.category} · {g.provider} · {g.launchType}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <div className="inline-flex items-center rounded-lg bg-[#111214] border border-[#2A2C30] overflow-hidden">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, 'top')}
                      title="Move to Top (#1)"
                      aria-label={`Move ${g.title} to top`}
                      className="w-8 h-8 hover:bg-[#F5B942]/20 text-[#F5B942] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronsUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, 'up')}
                      title="Move Up"
                      aria-label={`Move ${g.title} up`}
                      className="w-8 h-8 border-x border-[#2A2C30] hover:bg-white/10 text-neutral-200 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === games.length - 1}
                      onClick={() => handleMove(idx, 'down')}
                      title="Move Down"
                      aria-label={`Move ${g.title} down`}
                      className="w-8 h-8 hover:bg-white/10 text-neutral-200 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggle(g, { isHot: !g.isHot })}
                    className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      g.isHot
                        ? 'bg-[#E5092F]/20 text-rose-300 border border-[#E5092F]/40'
                        : 'bg-[#26272B] text-neutral-300'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    Hot
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggle(g, { enabled: !g.enabled })}
                    className="h-8 px-2.5 rounded-lg bg-[#26272B] hover:bg-[#32343A] text-xs font-semibold text-neutral-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {g.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {g.enabled ? 'Visible' : 'Hidden'}
                  </button>

                  {![
                    'game-aviator-main',
                    'game-aviator-x-main',
                    'game-rocket-main',
                    'game-garuda-main',
                    'game-money-coming-main',
                    'game-super-ace-main',
                    'game-roulette-main',
                    'game-up-down-main',
                    'game-chicken-road-main',
                    'game-fortune-gems-main',
                    'game-live-sports-main',
                    'game-mines-main',
                    'game-plinko-main',
                    'game-dragon-tiger-main',
                    'game-andar-bahar-main',
                    'game-tower-main',
                    'game-lucky-wheel-main',
                    'game-hilo-main',
                    'game-limbo-main',
                    'game-dice-main',
                    'game-coin-flip-main',
                    'game-olympus-slots-main',
                    'game-baccarat-main',
                    'game-blackjack-main',
                    'game-sic-bo-main',
                    'game-teen-patti-main',
                    'game-goal-strike-main',
                    'game-color-prediction-main',
                    'game-balloon-pop-main',
                    'game-fortune-54-main',
                    'game-keno-main',
                    'game-royal-poker-main',
                    'game-scratch-card-main',
                    'game-vault-heist-main',
                    'game-red-dog-main',
                  ].includes(g.id) && (
                    confirmDeleteId === g.id ? (
                      <div className="flex items-center gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => handleDelete(g.id)}
                          className="text-rose-400 font-bold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-neutral-400 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(g.id)}
                        aria-label={`Delete ${g.title}`}
                        className="w-8 h-8 rounded-lg bg-[#26272B] hover:bg-[#E5092F]/25 flex items-center justify-center text-neutral-300 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
