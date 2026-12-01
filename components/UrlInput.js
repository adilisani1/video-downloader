import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS, FONT, RADIUS, SPACING } from '../constants/theme';

export default function UrlInput({ value, onChangeText, onPaste, onClear, error }) {
  return (
    <View>
      <View style={[styles.container, error ? styles.containerError : null]}>
        <Ionicons name="link" size={18} color={COLORS.textMuted} />
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder="Paste video URL here"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="done"
        />
        {value ? (
          <Pressable onPress={onClear} hitSlop={8} accessibilityLabel="Clear URL" style={styles.clear}>
            <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
          </Pressable>
        ) : null}
        <Pressable onPress={onPaste} style={({ pressed }) => [styles.paste, pressed && styles.pressed]}>
          <Ionicons name="clipboard-outline" size={14} color={COLORS.primaryLight} />
          <Text style={styles.pasteText}>Paste</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingLeft: SPACING.md,
    paddingRight: SPACING.sm,
    minHeight: 54,
  },
  containerError: { borderColor: COLORS.error },
  input: {
    flex: 1,
    color: COLORS.text,
    fontSize: FONT.md,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.md,
  },
  clear: { paddingHorizontal: SPACING.xs },
  paste: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginLeft: SPACING.xs,
  },
  pressed: { opacity: 0.8 },
  pasteText: { color: COLORS.primaryLight, fontSize: FONT.sm, fontWeight: '600', marginLeft: 4 },
  error: { color: COLORS.error, fontSize: FONT.xs, marginTop: SPACING.sm, marginLeft: SPACING.xs },
});
