import { AvatarId } from '../types';

export interface AvatarOption {
  id: AvatarId;
  label: string;
  src: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  {
    id: 'fox',
    label: 'Ace Fox',
    src: '/src/assets/images/avatar_pilot_fox_1797812014401.jpg',
  },
  {
    id: 'tiger',
    label: 'Sky Tiger',
    src: '/src/assets/images/avatar_pilot_tiger_1797812014392.jpg',
  },
  {
    id: 'eagle',
    label: 'Captain Falcon',
    src: '/src/assets/images/avatar_pilot_eagle_1797812016596.jpg',
  },
  {
    id: 'robot',
    label: 'Astro Bot',
    src: '/src/assets/images/avatar_pilot_robot_1797812013680.jpg',
  },
];

export function getAvatarSrc(avatarId?: AvatarId): string {
  const found = AVATAR_OPTIONS.find((a) => a.id === avatarId);
  return found ? found.src : AVATAR_OPTIONS[0].src;
}
