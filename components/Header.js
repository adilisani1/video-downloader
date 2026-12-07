import { Image, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONT, RADIUS, SPACING } from '../constants/theme';

export default function Header({ title, subtitle }) {
  return (
    <View style={styles.row}>
      <Image source={require('../assets/logo.png')} style={styles.logo} resizeMode="contain" accessibilityIgnoresInvertColors />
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
    marginRight: SPACING.md,
  },
  texts: { flex: 1 },
  title: { color: COLORS.text, fontSize: FONT.xl, fontWeight: '700' },
  subtitle: { color: COLORS.textMuted, fontSize: FONT.sm, marginTop: 2 },
});
