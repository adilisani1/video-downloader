import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GradientButton from '../../components/GradientButton';
import Header from '../../components/Header';
import PlatformCard from '../../components/PlatformCard';
import RecentDownloadItem from '../../components/RecentDownloadItem';
import SectionHeader from '../../components/SectionHeader';
import UrlInput from '../../components/UrlInput';
import VideoInfoCard from '../../components/VideoInfoCard';
import { PLATFORM_LIST } from '../../constants/platforms';
import { COLORS, FONT, SPACING } from '../../constants/theme';
import { useDownloads } from '../../context/DownloadContext';
import { describeDownloadProgress } from '../../utils/downloadStatusText';
import { formatBytes } from '../../utils/format';
import { getRecentDownloads } from '../../utils/recentDownloads';
import useClipboardPaste from '../../hooks/useClipboardPaste';
import useVideoInfo from '../../hooks/useVideoInfo';
import { resolveSelection } from '../../utils/formatSelection';
import { detectPlatform, validateVideoUrl } from '../../utils/urlValidation';

export default function HomeScreen() {
  const [platform, setPlatform] = useState('youtube');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const readClipboard = useClipboardPaste();
  const { videoInfo, loading, error: apiError, fetchInfo, reset } = useVideoInfo();
  const { downloads, startDownload, verifyFile } = useDownloads();
  const recentDownloads = useMemo(() => getRecentDownloads(downloads, 3), [downloads]);
  // Id of the download started from this screen; its status line follows the real record.
  const [trackedId, setTrackedId] = useState(null);
  // Manual choice, remembered only for the video it was made on (never carried to another video).
  const [manualChoice, setManualChoice] = useState({ info: null, key: null });
  const [notice, setNotice] = useState('');

  // Selection is derived on every render from the current video's formats: a valid manual choice,
  // otherwise the automatic default (direct with audio, else prepared 720p with audio, never video-only).
  const selected = useMemo(
    () => (videoInfo ? resolveSelection(videoInfo.formats, manualChoice.info === videoInfo ? manualChoice.key : null) : null),
    [videoInfo, manualChoice]
  );

  const updateUrl = (text) => {
    setUrl(text);
    setError('');
    setNotice('');
    setTrackedId(null);
    reset();
    const detected = detectPlatform(text);
    if (detected) setPlatform(detected);
  };

  const handlePaste = async () => {
    const text = await readClipboard();
    if (!text) {
      setError('Clipboard is empty.');
      return;
    }
    updateUrl(text);
  };

  const queueDownload = (format) => {
    const result = startDownload(videoInfo, format);
    if (result.ok) {
      setError('');
      setNotice('');
      setTrackedId(result.record.id);
    } else {
      setNotice('');
      setError(result.reason);
    }
  };

  const handleDownload = () => {
    if (loading) return;
    setNotice('');

    // Step 2: info is loaded -> download the selected format.
    if (videoInfo) {
      if (!selected) {
        setError('Select a quality to download.');
        return;
      }
      if (!selected.format.hasAudio) {
        Alert.alert('No audio', 'This quality is video only and has no sound. Download it anyway?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Download', onPress: () => queueDownload(selected.format) },
        ]);
        return;
      }
      queueDownload(selected.format);
      return;
    }

    // Step 1: validate the link and fetch video info.
    const result = validateVideoUrl(url, platform);
    if (!result.valid) {
      setError(result.message);
      return;
    }
    fetchInfo(url.trim());
  };

  const trackedStatus = describeDownloadProgress(downloads.find((d) => d.id === trackedId));

  const buttonTitle = loading
    ? 'Fetching video...'
    : videoInfo
      ? `Download${selected?.format.quality ? ` ${selected.format.quality}` : ''}`
      : 'Download';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Header title="Video Downloader" subtitle="Download videos from YouTube, Instagram & Facebook" />

          <Text style={styles.label}>Select Platform</Text>
          <View style={styles.platforms}>
            {PLATFORM_LIST.map((item, index) => (
              <View key={item.id} style={[styles.flex, index > 0 && styles.platformGap]}>
                <PlatformCard platform={item} selected={platform === item.id} onPress={setPlatform} />
              </View>
            ))}
          </View>

          <Text style={styles.label}>Video URL</Text>
          <UrlInput
            value={url}
            onChangeText={updateUrl}
            onPaste={handlePaste}
            onClear={() => updateUrl('')}
            error={error}
          />

          <View style={styles.button}>
            <GradientButton
              title={buttonTitle}
              icon="download-outline"
              onPress={handleDownload}
              loading={loading}
            />
          </View>
          {apiError ? <Text style={styles.apiError}>{apiError}</Text> : null}
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          {trackedStatus ? (
            <Text style={[styles.notice, trackedStatus.tone === 'error' && styles.apiError]}>{trackedStatus.text}</Text>
          ) : null}
          {videoInfo ? (
            <VideoInfoCard
              info={videoInfo}
              selectedKey={selected?.key}
              onSelect={(key) => {
                setManualChoice({ info: videoInfo, key });
                setError('');
                setNotice('');
              }}
            />
          ) : null}

          <View style={styles.recent}>
            <SectionHeader
              title="Recent Downloads"
              actionLabel="See All"
              onActionPress={() => router.navigate('/files')}
            />
            {recentDownloads.length === 0 ? (
              <Text style={styles.recentEmpty}>Videos you download will appear here.</Text>
            ) : (
              recentDownloads.map((d) => (
                <RecentDownloadItem
                  key={d.id}
                  item={{
                    id: d.id,
                    title: d.title || 'Untitled video',
                    platform: d.platform,
                    quality: d.quality,
                    size: formatBytes(d.fileSize),
                    thumbnail: d.thumbnailUri || d.thumbnail,
                  }}
                  onPress={() => {
                    if (verifyFile(d.id)) router.push({ pathname: '/player', params: { id: d.id } });
                    else Alert.alert('Video file not found', 'The file was moved or deleted from this device.');
                  }}
                />
              ))
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { padding: SPACING.xl, paddingBottom: SPACING.xxl },
  label: { color: COLORS.textMuted, fontSize: FONT.sm, fontWeight: '600', marginBottom: SPACING.sm },
  platforms: { flexDirection: 'row', marginBottom: SPACING.xl },
  platformGap: { marginLeft: SPACING.md },
  button: { marginTop: SPACING.xl },
  notice: { color: COLORS.success, fontSize: FONT.sm, textAlign: 'center', marginTop: SPACING.md },
  apiError: { color: COLORS.error, fontSize: FONT.sm, textAlign: 'center', marginTop: SPACING.md },
  recentEmpty: { color: COLORS.textMuted, fontSize: FONT.sm, textAlign: 'center', paddingVertical: SPACING.lg },
  recent: { marginTop: SPACING.xxl },
});
