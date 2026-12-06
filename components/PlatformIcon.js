import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { PLATFORMS } from '../constants/platforms';
import { GRADIENTS } from '../constants/theme';

export default function PlatformIcon({ platform, size = 40 }) {
  const iconSize = size * 0.6;
  const box = { width: size, height: size, borderRadius: size * 0.28 };

  if (platform === 'instagram') {
    return (
      <LinearGradient
        colors={GRADIENTS.instagram}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={[styles.box, box]}
      >
        <Ionicons name="logo-instagram" size={iconSize} color="#fff" />
      </LinearGradient>
    );
  }
  if (platform === 'facebook') {
    return (
      <View style={[styles.box, box, { backgroundColor: PLATFORMS.facebook.color }]}>
        <Ionicons name="logo-facebook" size={iconSize} color="#fff" />
      </View>
    );
  }
  return (
    <View style={[styles.box, box, { backgroundColor: PLATFORMS.youtube.color }]}>
      <Ionicons name="logo-youtube" size={iconSize} color="#fff" />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
});
