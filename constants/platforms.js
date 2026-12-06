import { COLORS } from './theme';

export const PLATFORMS = {
  youtube: { id: 'youtube', label: 'YouTube', icon: 'logo-youtube', color: COLORS.youtube },
  instagram: { id: 'instagram', label: 'Instagram', icon: 'logo-instagram', color: COLORS.instagram },
  facebook: { id: 'facebook', label: 'Facebook', icon: 'logo-facebook', color: COLORS.facebook },
};

export const PLATFORM_LIST = Object.values(PLATFORMS);
