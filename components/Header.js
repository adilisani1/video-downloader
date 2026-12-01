import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, FONT, RADIUS, SPACING } from '../constants/theme';

export default function Header({ title, subtitle }) {
  return (
    <View style={styles.row}>
      <View style={styles.logo}>
        <Ionicons name="download" size={20} color={COLORS.text} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.xl },
  logo: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  texts: { flex: 1 },
  title: { color: COLORS.text, fontSize: FONT.xl, fontWeight: '700' },
  subtitle: { color: COLORS.textMuted, fontSize: FONT.sm, marginTop: 2 },
});
