// Recent completed downloads for Home. No React / Expo imports (unit-tested).

/** Completed downloads with a local file, most recently completed first. */
export function getRecentDownloads(downloads, limit = 3) {
  return (Array.isArray(downloads) ? downloads : [])
    .filter((d) => d && d.status === 'completed' && d.fileUri && !d.fileMissing)
    .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0))
    .slice(0, limit);
}
