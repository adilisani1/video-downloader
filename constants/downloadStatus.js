import { COLORS } from './theme';

export const DOWNLOAD_STATUS = {
  queued: { id: 'queued', label: 'Queued', color: COLORS.textMuted, icon: 'time-outline' },
  preparing: { id: 'preparing', label: 'Preparing video...', color: COLORS.primaryLight, icon: 'construct-outline' },
  downloading: { id: 'downloading', label: 'Downloading', color: COLORS.primaryLight, icon: 'arrow-down-circle' },
  completed: { id: 'completed', label: 'Completed', color: COLORS.success, icon: 'checkmark-circle' },
  failed: { id: 'failed', label: 'Failed', color: COLORS.error, icon: 'alert-circle' },
  cancelled: { id: 'cancelled', label: 'Cancelled', color: COLORS.textMuted, icon: 'close-circle' },
};

export const DOWNLOAD_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'downloading', label: 'Downloading' },
  { id: 'completed', label: 'Completed' },
];

/** Statuses that count as "in progress" for the Downloading filter. */
export const ACTIVE_STATUSES = ['queued', 'preparing', 'downloading'];
