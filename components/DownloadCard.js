import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { DOWNLOAD_STATUS } from '../constants/downloadStatus';
import { PLATFORMS } from '../constants/platforms';
import { COLORS, FONT, RADIUS, SPACING } from '../constants/theme';
import { progressPercent } from '../utils/downloadState';
import { formatBytes } from '../utils/format';
import DebugDetails from './DebugDetails';
import IconButton from './IconButton';
import ProgressBar from './ProgressBar';
import VideoThumbnail from './VideoThumbnail';

function sizeText(item) {
  if (item.status === 'completed') return formatBytes(item.fileSize);
  const done = formatBytes(item.bytesWritten) || '0 B';
  const total = formatBytes(item.totalBytes);
  return total ? `${done} of ${total}` : `${done} downloaded`;
}

export default function DownloadCard({ item, onCancel, onRetry, onRemove, onPlay, onShare }) {
  const status = DOWNLOAD_STATUS[item.status] || DOWNLOAD_STATUS.queued;
  const percent = progressPercent(item);
  const isActive = ['queued', 'preparing', 'downloading'].includes(item.status);
  const ended = item.status === 'failed' || item.status === 'cancelled';
  // Restored/interrupted records have no valid link: they need a fresh fetch on Home.
  const canRetry = ended && Boolean(item.url || item.renderId);
  const isPlayable = item.status === 'completed' && Boolean(item.fileUri) && !item.fileMissing;
  const meta = [PLATFORMS[item.platform]?.label, item.quality, item.hasAudio ? null : 'Video only']
    .filter(Boolean)
    .join(' • ');

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <VideoThumbnail platform={item.platform} uri={item.thumbnailUri || item.thumbnail} />
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={2}>
            {item.title || 'Untitled video'}
          </Text>
          <Text style={styles.meta}>{meta}</Text>
          <View style={styles.statusRow}>
            <Ionicons name={status.icon} size={14} color={status.color} />
            <Text style={[styles.status, { color: status.color }]}>{status.label}</Text>
            {!['cancelled', 'queued', 'preparing'].includes(item.status) ? (
              <Text style={styles.size}> • {sizeText(item)}</Text>
            ) : null}
          </View>
        </View>
      </View>

      {item.status === 'downloading' ? (
        <View style={styles.progressRow}>
          <View style={styles.flex}>
            {percent !== null ? (
              <ProgressBar progress={percent / 100} color={status.color} />
            ) : (
              <Text style={styles.unknown}>Total size unknown</Text>
            )}
          </View>
          {percent !== null ? <Text style={styles.percent}>{percent}%</Text> : null}
        </View>
      ) : null}

      {item.status === 'preparing' ? (
        <View style={styles.progressRow}>
          <View style={styles.flex}>
            {item.renderProgress !== null ? (
              <ProgressBar progress={item.renderProgress / 100} color={status.color} />
            ) : (
              <Text style={styles.unknown}>Waiting for the server...</Text>
            )}
          </View>
          {item.renderProgress !== null ? <Text style={styles.percent}>{item.renderProgress}%</Text> : null}
        </View>
      ) : null}

      {item.status === 'failed' && item.error ? <Text style={styles.error}>{item.error}</Text> : null}
      {ended && !canRetry && !item.interrupted ? (
        <Text style={styles.hint}>To try again, fetch the video again on Home.</Text>
      ) : null}
      {item.status === 'completed' && item.fileMissing ? (
        <Text style={styles.error}>The video file was not found on this device.</Text>
      ) : null}
      {item.status === 'failed' ? <DebugDetails debug={item.debug} /> : null}

      {isPlayable ? (
        <View style={styles.actions}>
          <IconButton icon="play" label="Play" onPress={() => onPlay?.(item.id)} />
          <View style={styles.gap} />
          <IconButton icon="share-social-outline" label="Share" onPress={() => onShare?.(item.id)} />
        </View>
      ) : null}

      {isActive || ended ? (
        <View style={styles.actions}>
          {canRetry ? <IconButton icon="refresh" label="Retry" onPress={() => onRetry(item.id)} /> : null}
          {canRetry ? <View style={styles.gap} /> : null}
          {ended ? (
            <IconButton icon="trash-outline" label="Remove" color={COLORS.textMuted} onPress={() => onRemove(item.id)} />
          ) : null}
          {isActive ? (
            <IconButton icon="close" label="Cancel" color={COLORS.error} onPress={() => onCancel(item.id)} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  top: { flexDirection: 'row', alignItems: 'center' },
  info: { flex: 1, marginLeft: SPACING.md },
  title: { color: COLORS.text, fontSize: FONT.md - 1, fontWeight: '600' },
  meta: { color: COLORS.textMuted, fontSize: FONT.xs, marginTop: 4 },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, flexWrap: 'wrap' },
  status: { fontSize: FONT.xs, fontWeight: '600', marginLeft: 4 },
  size: { color: COLORS.textMuted, fontSize: FONT.xs },
  progressRow: { flexDirection: 'row', alignItems: 'center', marginTop: SPACING.md },
  flex: { flex: 1 },
  unknown: { color: COLORS.textMuted, fontSize: FONT.xs },
  percent: { color: COLORS.text, fontSize: FONT.xs, fontWeight: '600', width: 40, textAlign: 'right' },
  error: { color: COLORS.error, fontSize: FONT.xs, marginTop: SPACING.sm },
  hint: { color: COLORS.textMuted, fontSize: FONT.xs, marginTop: 4 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: SPACING.md },
  gap: { width: SPACING.sm },
});
