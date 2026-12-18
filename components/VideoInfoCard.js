import { Ionicons } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View } from 'react-native';
import { PLATFORMS } from '../constants/platforms';
import { COLORS, FONT, RADIUS, SPACING } from '../constants/theme';
import { formatKey, isPreparedDownload, selectQualityOptions } from '../utils/formatSelection';
import FormatRow from './FormatRow';
import PlatformIcon from './PlatformIcon';

export default function VideoInfoCard({ info, selectedKey, onSelect }) {
  // Up to three options with audio (about 1080p, 720p and 480p); video-only formats are not offered.
  const formats = selectQualityOptions(info.formats);
  const hasPrepared = formats.some(isPreparedDownload);
  const issues = Array.isArray(info.renderIssues) ? info.renderIssues : [];

  return (
    <View style={styles.card}>
      <View style={styles.thumbWrap}>
        {info.thumbnail ? (
          <Image source={{ uri: info.thumbnail }} style={styles.thumb} resizeMode="cover" />
        ) : (
          <View style={[styles.thumb, styles.thumbPlaceholder]}>
            <Ionicons name="image-outline" size={28} color={COLORS.textMuted} />
          </View>
        )}
        <View style={styles.badge}>
          <PlatformIcon platform={info.platform} size={22} />
        </View>
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {info.title || `${PLATFORMS[info.platform]?.label || 'Video'} ${info.id || ''}`.trim()}
      </Text>

      {formats.length === 0 ? (
        <View style={styles.note}>
          <Ionicons name="warning-outline" size={14} color={COLORS.error} />
          <Text style={[styles.noteText, styles.warningText]}>
            No downloadable quality with audio is available for this video.
          </Text>
        </View>
      ) : null}

      <Text style={styles.sectionLabel}>Select quality</Text>
      {formats.map((format, index) => {
        const key = formatKey(format);
        return (
          <FormatRow
            key={`${key}#${index}`}
            format={format}
            selected={key === selectedKey}
            onSelect={() => onSelect(key, format)}
          />
        );
      })}

      {hasPrepared ? (
        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={14} color={COLORS.textMuted} />
          <Text style={styles.noteText}>
            "With audio" qualities are prepared on our server first (usually under 2 minutes), then downloaded
            automatically.
          </Text>
        </View>
      ) : null}
      {issues.map((issue, index) => (
        <View key={`${issue.code}-${index}`} style={styles.note}>
          <Ionicons name="alert-circle-outline" size={14} color={COLORS.textMuted} />
          <Text style={styles.noteText}>
            {issue.quality ? `${issue.quality}: ` : ''}
            {issue.message}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.md, marginTop: SPACING.lg },
  thumbWrap: { borderRadius: RADIUS.sm, overflow: 'hidden' },
  thumb: { width: '100%', aspectRatio: 16 / 9, backgroundColor: COLORS.surfaceAlt },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', left: SPACING.sm, bottom: SPACING.sm },
  title: { color: COLORS.text, fontSize: FONT.md, fontWeight: '700', marginTop: SPACING.md },
  note: { flexDirection: 'row', alignItems: 'flex-start', marginTop: SPACING.sm },
  noteText: { color: COLORS.textMuted, fontSize: FONT.xs, marginLeft: 4, flex: 1, lineHeight: 17 },
  warningText: { color: COLORS.error },
  sectionLabel: { color: COLORS.textMuted, fontSize: FONT.sm, fontWeight: '600', marginTop: SPACING.md },
});
