import { StyleSheet, Text, View } from 'react-native';
import { PLATFORMS } from '../constants/platforms';
import { COLORS, FONT, RADIUS, SPACING } from '../constants/theme';
import IconButton from './IconButton';
import VideoThumbnail from './VideoThumbnail';

const GALLERY_BUTTON = {
  saving: { icon: 'hourglass-outline', label: 'Saving...' },
  saved: { icon: 'checkmark-done', label: 'In Gallery' },
  failed: { icon: 'images-outline', label: 'Retry Save' },
};

export default function FileCard({ item, onPlay, onShare, onDelete, onSaveToGallery }) {
  const gallery = GALLERY_BUTTON[item.galleryStatus] || { icon: 'images-outline', label: 'Gallery' };
  const galleryDone = item.galleryStatus === 'saved' || item.galleryStatus === 'saving';
  const platform = PLATFORMS[item.platform];
  const meta = [item.duration, item.quality, item.size].filter(Boolean).join(' • ');

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <VideoThumbnail platform={item.platform} duration={item.duration} uri={item.thumbnail} width={100} />
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={2}>
            {item.title}
          </Text>
          {meta ? <Text style={styles.meta}>{meta}</Text> : null}
          {item.galleryError ? <Text style={styles.galleryError}>{item.galleryError}</Text> : null}
          <View style={[styles.badge, { borderColor: platform?.color }]}>
            <Text style={[styles.badgeText, { color: platform?.color }]}>{platform?.label}</Text>
          </View>
        </View>
      </View>
      <View style={styles.actions}>
        <IconButton icon="play" label="Play" onPress={() => onPlay(item)} />
        <View style={styles.gap} />
        <IconButton
          icon={gallery.icon}
          label={gallery.label}
          color={item.galleryStatus === 'saved' ? COLORS.success : COLORS.primaryLight}
          onPress={() => !galleryDone && onSaveToGallery(item)}
        />
        <View style={styles.gap} />
        <IconButton icon="share-social-outline" onPress={() => onShare(item)} label="Share" />
        <View style={styles.gap} />
        <IconButton icon="trash-outline" label="Delete" color={COLORS.error} onPress={() => onDelete(item)} />
      </View>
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
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    marginTop: 6,
  },
  badgeText: { fontSize: 11, fontWeight: '700' },
  galleryError: { color: COLORS.error, fontSize: 11, marginTop: 4 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', rowGap: SPACING.sm, marginTop: SPACING.md },
  gap: { width: SPACING.sm },
});
