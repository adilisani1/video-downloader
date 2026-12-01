import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { COLORS, FONT, GRADIENTS, RADIUS, SPACING } from '../constants/theme';

export default function GradientButton({ title, icon, onPress, disabled = false, loading = false }) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [styles.wrapper, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <LinearGradient colors={GRADIENTS.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradient}>
        {loading ? (
          <ActivityIndicator color={COLORS.text} style={styles.icon} />
        ) : icon ? (
          <Ionicons name={icon} size={20} color={COLORS.text} style={styles.icon} />
        ) : null}
        <Text style={styles.text}>{title}</Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { borderRadius: RADIUS.md, overflow: 'hidden' },
  pressed: { opacity: 0.9 },
  disabled: { opacity: 0.5 },
  gradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.lg,
  },
  icon: { marginRight: SPACING.sm },
  text: { color: COLORS.text, fontSize: FONT.lg, fontWeight: '700' },
});
