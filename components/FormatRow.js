import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONT, RADIUS, SPACING } from '../constants/theme';
import { formatBytes } from '../utils/format';
import { fileTypeLabel, isDirectDownload, isDownloadable } from '../utils/formatSelection';

const BADGES = {
  direct: { label: 'Direct', color: COLORS.success },
  prepared: { label: 'With audio', color: COLORS.primaryLight },
  unavailable: { label: 'Unavailable', color: COLORS.textMuted },
};

/** Selectable quality option. Formats that cannot be downloaded are shown but disabled. */
export default function FormatRow({ format, selected, onSelect }) {
  const direct = isDirectDownload(format);
  const enabled = isDownloadable(format);
  const badge = direct ? BADGES.direct : enabled ? BADGES.prepared : BADGES.unavailable;
  const meta = [fileTypeLabel(format.mimeType), formatBytes(format.fileSize)].filter(Boolean).join(' • ');

  return (
    <Pressable
      onPress={() => enabled && onSelect(format)}
      disabled={!enabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: !enabled }}
      style={[styles.row, selected && styles.rowSelected, !enabled && styles.rowDisabled]}
    >
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={18}
        color={selected ? COLORS.primaryLight : COLORS.textMuted}
        style={styles.radio}
      />
      <View style={styles.info}>
        <Text style={styles.quality}>{format.quality || format.label || 'Unknown quality'}</Text>
        {meta ? <Text style={styles.meta}>{meta}</Text> : null}
      </View>

      <View style={styles.audio}>
        <Ionicons
          name={format.hasAudio ? 'volume-high' : 'volume-mute'}
          size={14}
          color={format.hasAudio ? COLORS.success : COLORS.error}
        />
        <Text style={[styles.audioText, !format.hasAudio && styles.noAudio]}>
          {format.hasAudio ? 'Audio' : 'Video only'}
        </Text>
      </View>

      <View style={[styles.badge, { borderColor: badge.color }]}>
        <Text style={[styles.badgeText, { color: badge.color }]}>{badge.label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm + 2,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    marginTop: SPACING.xs,
  },
  rowSelected: { borderColor: COLORS.primary, backgroundColor: COLORS.surfaceAlt },
  rowDisabled: { opacity: 0.5 },
  radio: { marginRight: SPACING.sm },
  info: { flex: 1 },
  quality: { color: COLORS.text, fontSize: FONT.md - 1, fontWeight: '600' },
  meta: { color: COLORS.textMuted, fontSize: FONT.xs, marginTop: 2 },
  audio: { flexDirection: 'row', alignItems: 'center', marginRight: SPACING.sm },
  audioText: { color: COLORS.text, fontSize: FONT.xs, marginLeft: 4 },
  noAudio: { color: COLORS.error },
  badge: { borderRadius: RADIUS.pill, borderWidth: 1, paddingHorizontal: SPACING.sm, paddingVertical: 2 },
  badgeText: { fontSize: 11, fontWeight: '700' },
});
