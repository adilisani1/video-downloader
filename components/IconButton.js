import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';
import { COLORS, FONT, RADIUS, SPACING } from '../constants/theme';

/** Small pill action button with icon and optional label. */
export default function IconButton({ icon, label, onPress, color = COLORS.primaryLight }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={16} color={color} />
      {label ? <Text style={[styles.label, { color }]}>{label}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm - 2,
  },
  pressed: { opacity: 0.75 },
  label: { fontSize: FONT.xs, fontWeight: '600', marginLeft: 4 },
});
