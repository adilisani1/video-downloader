import { useCallback, useRef, useState } from 'react';
import { getApiErrorMessage } from '../services/apiClient';
import { fetchVideoInfo } from '../services/videoService';

/** Manages a single video info request; ignores new requests while one is in flight. */
export default function useVideoInfo() {
  const [videoInfo, setVideoInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  const fetchInfo = useCallback(async (url) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError('');
    setVideoInfo(null);
    try {
      setVideoInfo(await fetchVideoInfo(url));
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setVideoInfo(null);
    setError('');
  }, []);

  return { videoInfo, loading, error, fetchInfo, reset };
}
