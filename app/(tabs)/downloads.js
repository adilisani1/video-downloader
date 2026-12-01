import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DownloadCard from '../../components/DownloadCard';
import EmptyState from '../../components/EmptyState';
import FilterTabs from '../../components/FilterTabs';
import ScreenHeader from '../../components/ScreenHeader';
import { ACTIVE_STATUSES, DOWNLOAD_FILTERS } from '../../constants/downloadStatus';
import { COLORS, SPACING } from '../../constants/theme';
import { useDownloads } from '../../context/DownloadContext';

const EMPTY_MESSAGES = {
  all: 'Videos you download will appear here.',
  downloading: 'No active downloads right now.',
  completed: 'Completed downloads will appear here.',
};

export default function DownloadsScreen() {
  const { downloads, cancelDownload, retryDownload, removeDownload, verifyFile, shareDownload } = useDownloads();
  const [filter, setFilter] = useState('all');

  const counts = useMemo(
    () => ({
      all: downloads.length,
      downloading: downloads.filter((d) => ACTIVE_STATUSES.includes(d.status)).length,
      completed: downloads.filter((d) => d.status === 'completed').length,
    }),
    [downloads]
  );

  const visible = useMemo(() => {
    if (filter === 'downloading') return downloads.filter((d) => ACTIVE_STATUSES.includes(d.status));
    if (filter === 'completed') return downloads.filter((d) => d.status === 'completed');
    return downloads;
  }, [downloads, filter]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <>
            <ScreenHeader title="Downloads" subtitle="Track and manage your downloads" />
            <FilterTabs filters={DOWNLOAD_FILTERS} activeId={filter} onChange={setFilter} counts={counts} />
          </>
        }
        renderItem={({ item }) => (
          <DownloadCard
            item={item}
            onCancel={cancelDownload}
            onRetry={retryDownload}
            onRemove={removeDownload}
            onPlay={(id) => {
              if (verifyFile(id)) router.push({ pathname: '/player', params: { id } });
              else Alert.alert('Video file not found', 'The file was moved or deleted from this device.');
            }}
            onShare={async (id) => {
              const result = await shareDownload(id);
              if (!result.ok) Alert.alert('Cannot share video', result.reason);
            }}
          />
        )}
        ListEmptyComponent={
          <EmptyState icon="download-outline" title="No downloads" message={EMPTY_MESSAGES[filter]} />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.xl, paddingBottom: SPACING.xxl },
});
