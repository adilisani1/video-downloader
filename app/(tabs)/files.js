import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import EmptyState from '../../components/EmptyState';
import FileCard from '../../components/FileCard';
import ScreenHeader from '../../components/ScreenHeader';
import SearchBar from '../../components/SearchBar';
import { COLORS, SPACING } from '../../constants/theme';
import { useDownloads } from '../../context/DownloadContext';
import { formatBytes } from '../../utils/format';

export default function FilesScreen() {
  const { downloads, removeDownload, saveToGallery, verifyFile, shareDownload } = useDownloads();
  const [query, setQuery] = useState('');

  // Completed downloads from this session, shaped for FileCard.
  const files = useMemo(
    () =>
      downloads
        .filter((d) => d.status === 'completed' && d.fileUri)
        .map((d) => ({
          id: d.id,
          title: d.title || 'Untitled video',
          platform: d.platform,
          thumbnail: d.thumbnailUri || d.thumbnail,
          duration: null,
          quality: d.quality,
          size: formatBytes(d.fileSize),
          fileUri: d.fileUri,
          galleryStatus: d.galleryStatus,
          galleryError: d.fileMissing ? 'File not found on this device.' : d.galleryError,
        })),
    [downloads]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? files.filter((f) => f.title.toLowerCase().includes(q)) : files;
  }, [files, query]);

  const confirmDelete = (item) =>
    Alert.alert('Delete video?', `"${item.title}" will be deleted from this app. Copies saved to your Gallery are kept.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => removeDownload(item.id) },
    ]);

  const isSearching = query.trim().length > 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <ScreenHeader title="Files" subtitle={`${files.length} saved videos`} />
            <SearchBar value={query} onChangeText={setQuery} placeholder="Search saved videos" />
          </>
        }
        renderItem={({ item }) => (
          <FileCard
            item={item}
            onPlay={() => {
              if (verifyFile(item.id)) router.push({ pathname: '/player', params: { id: item.id } });
              else Alert.alert('Video file not found', 'The file was moved or deleted from this device.');
            }}
            onSaveToGallery={() => saveToGallery(item.id)}
            onShare={async () => {
              const result = await shareDownload(item.id);
              if (!result.ok) Alert.alert('Cannot share video', result.reason);
            }}
            onDelete={confirmDelete}
          />
        )}
        ListEmptyComponent={
          isSearching ? (
            <EmptyState icon="search-outline" title="No results" message={`No videos match "${query.trim()}".`} />
          ) : (
            <EmptyState icon="folder-open-outline" title="No saved videos" message="Downloaded videos will appear here." />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.xl, paddingBottom: SPACING.xxl },
});
