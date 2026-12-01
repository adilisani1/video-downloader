import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONT, RADIUS, SPACING } from '../constants/theme';

/** Segmented filter control. `filters` is [{ id, label }], `counts` is optional { [id]: number }. */
export default function FilterTabs({ filters, activeId, onChange, counts = {} }) {
  return (
    <View style={styles.container}>
      {filters.map((filter) => {
        const active = filter.id === activeId;
        const count = counts[filter.id];
        return (
          <Pressable
            key={filter.id}
            onPress={() => onChange(filter.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.tab, active && styles.tabActive]}
          >
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
              {filter.label}
              {typeof count === 'number' ? ` (${count})` : ''}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 4,
    marginBottom: SPACING.lg,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: SPACING.sm + 2, borderRadius: RADIUS.sm },
  tabActive: { backgroundColor: COLORS.primary },
  label: { color: COLORS.textMuted, fontSize: FONT.sm, fontWeight: '600' },
  labelActive: { color: COLORS.text },
});
