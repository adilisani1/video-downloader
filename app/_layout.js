import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { DownloadProvider } from '../context/DownloadContext';

export default function RootLayout() {
  return (
    <DownloadProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="player" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
      </Stack>
      <StatusBar style="light" />
    </DownloadProvider>
  );
}
