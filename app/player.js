import { Ionicons } from '@expo/vector-icons';
import { useEvent } from 'expo';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import EmptyState from '../components/EmptyState';
import IconButton from '../components/IconButton';
import { COLORS, FONT, SPACING } from '../constants/theme';
import { useDownloads } from '../context/DownloadContext';

function Player({ uri }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });
  const { status, error } = useEvent(player, 'statusChange', { status: player.status });

  if (status === 'error') {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="Can't play this video"
        message={error?.message ? 'The file may be corrupted or in an unsupported format.' : 'Playback failed.'}
      />
    );
  }

  return (
    <VideoView
      style={styles.video}
      player={player}
      nativeControls
      contentFit="contain"
      fullscreenOptions={{ enable: true }}
    />
  );
}

export default function PlayerScreen() {
  const { id } = useLocalSearchParams();
  const { downloads, verifyFile, removeDownload, shareDownload } = useDownloads();
  const record = downloads.find((d) => d.id === id);
  const recordId = record?.id;
  const [fileOk, setFileOk] = useState(null); // null = checking

  // Check once per opened record that the local file still exists.
  useEffect(() => {
    setFileOk(recordId ? verifyFile(recordId) : false);
  }, [recordId, verifyFile]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={COLORS.text} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {record?.title || 'Video'}
        </Text>
        {record && fileOk ? (
          <Pressable
            hitSlop={10}
            accessibilityLabel="Share video"
            onPress={async () => {
              const result = await shareDownload(record.id);
              if (!result.ok) Alert.alert('Cannot share video', result.reason);
            }}
          >
            <Ionicons name="share-social-outline" size={22} color={COLORS.text} />
          </Pressable>
        ) : null}
      </View>

      {fileOk === null ? null : record && fileOk ? (
        <View style={styles.playerWrap}>
          <Player uri={record.fileUri} />
        </View>
      ) : (
        <View style={styles.missing}>
          <EmptyState
            icon="document-outline"
            title="Video file not found"
            message="The file was moved or deleted from this device."
          />
          {record ? (
            <IconButton
              icon="trash-outline"
              label="Remove from list"
              color={COLORS.error}
              onPress={() => {
                removeDownload(record.id);
                router.back();
              }}
            />
          ) : null}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  title: { flex: 1, color: COLORS.text, fontSize: FONT.lg, fontWeight: '700', marginLeft: SPACING.sm },
  playerWrap: { flex: 1, justifyContent: 'center', backgroundColor: '#000' },
  video: { width: '100%', aspectRatio: 16 / 9 },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
