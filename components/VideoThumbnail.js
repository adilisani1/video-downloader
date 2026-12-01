import { Ionicons } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS } from '../constants/theme';
import PlatformIcon from './PlatformIcon';

/** Thumbnail image (or placeholder) with platform badge and optional duration. */
export default function VideoThumbnail({ platform, duration, uri, width = 88 }) {
  return (
    <View style={[styles.thumb, { width }]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <Ionicons name="play" size={20} color={COLORS.text} />
      )}
      <View style={styles.badge}>
        <PlatformIcon platform={platform} size={18} />
      </View>
      {duration ? (
        <View style={styles.duration}>
          <Text style={styles.durationText}>{duration}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: {
    aspectRatio: 16 / 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  badge: { position: 'absolute', left: 4, bottom: 4 },
  duration: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 4,
    paddingHorizontal: 4,
  },
  durationText: { color: COLORS.text, fontSize: 10, fontWeight: '600' },
});
