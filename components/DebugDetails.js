import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, FONT, RADIUS, SPACING } from '../constants/theme';
import { formatDebugDetails } from '../utils/diagnostics';
import IconButton from './IconButton';

/** Temporary, development-only diagnostics for failed downloads. Contains no URLs, tokens or paths. */
export default function DebugDetails({ debug }) {
  const [copied, setCopied] = useState(false);
  if (!__DEV__ || !debug) return null;
  const text = formatDebugDetails(debug);

  return (
    <View style={styles.box}>
      <Text style={styles.heading}>Debug Details</Text>
      <Text style={styles.body} selectable>
        {text}
      </Text>
      <View style={styles.actions}>
        <IconButton
          icon={copied ? 'checkmark' : 'copy-outline'}
          label={copied ? 'Copied' : 'Copy Debug Details'}
          onPress={async () => {
            await Clipboard.setStringAsync(text);
            setCopied(true);
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: SPACING.md,
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  heading: { color: COLORS.textMuted, fontSize: FONT.xs, fontWeight: '700', marginBottom: 4 },
  body: { color: COLORS.textSecondary, fontSize: 11, fontFamily: 'monospace', lineHeight: 16 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: SPACING.sm },
});
