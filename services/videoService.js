import apiClient from './apiClient';

/** Fetches normalized video information from the backend. */
export async function fetchVideoInfo(url) {
  const response = await apiClient.post('/video/info', { url });
  return response.data.data;
}
