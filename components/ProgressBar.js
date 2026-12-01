import { StyleSheet, View } from 'react-native';
import { COLORS } from '../constants/theme';

/** `progress` is 0..1. */
export default function ProgressBar({ progress = 0, color = COLORS.primary, height = 6 }) {
  const clamped = Math.min(Math.max(progress, 0), 1);
  return (
    <View
      style={[styles.track, { height, borderRadius: height / 2 }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <View style={[styles.fill, { width: `${clamped * 100}%`, backgroundColor: color, borderRadius: height / 2 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', backgroundColor: COLORS.border, overflow: 'hidden' },
  fill: { height: '100%' },
});
