import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONT, RADIUS, SPACING } from '../constants/theme';
import PlatformIcon from './PlatformIcon';

export default function RecentDownloadItem({ item, onPress }) {
  const meta = [item.quality, item.size].filter(Boolean).join(' • ');
  return (
    <Pressable
      onPress={() => onPress?.(item)}
      accessibilityRole="button"
      accessibilityLabel={`Play ${item.title}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.thumb}>
        {item.thumbnail ? (
          <Image source={{ uri: item.thumbnail }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : null}
        <Ionicons name="play" size={20} color={COLORS.text} />
        <View style={styles.badge}>
          <PlatformIcon platform={item.platform} size={18} />
        </View>
      </View>
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        {meta ? <Text style={styles.meta}>{meta}</Text> : null}
      </View>
      <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.sm + 2,
    marginBottom: SPACING.sm + 2,
  },
  pressed: { opacity: 0.85 },
  thumb: {
    width: 88,
    aspectRatio: 16 / 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  badge: { position: 'absolute', left: 4, bottom: 4 },
  info: { flex: 1, marginHorizontal: SPACING.md },
  title: { color: COLORS.text, fontSize: FONT.md - 1, fontWeight: '600' },
  meta: { color: COLORS.textMuted, fontSize: FONT.xs, marginTop: 4 },
});
