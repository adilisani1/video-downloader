import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONT, RADIUS, SPACING } from '../constants/theme';
import PlatformIcon from './PlatformIcon';

export default function PlatformCard({ platform, selected, onPress }) {
  return (
    <Pressable
      onPress={() => onPress(platform.id)}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.card, selected && styles.selected, pressed && styles.pressed]}
    >
      {selected ? (
        <View style={styles.check}>
          <Ionicons name="checkmark" size={12} color={COLORS.text} />
        </View>
      ) : null}
      <PlatformIcon platform={platform.id} size={44} />
      <Text style={styles.label}>{platform.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  selected: { borderColor: COLORS.primary, backgroundColor: COLORS.surfaceAlt },
  pressed: { opacity: 0.85 },
  label: { color: COLORS.text, fontSize: FONT.md, fontWeight: '600', marginTop: SPACING.sm },
  check: {
    position: 'absolute',
    top: SPACING.sm,
    right: SPACING.sm,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
