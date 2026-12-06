import axios from 'axios';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');

// Backend waits up to 30s for the provider; allow a little more here.
const REQUEST_TIMEOUT_MS = 45000;

const apiClient = axios.create({
  baseURL: API_URL ? `${API_URL}/api` : undefined,
  timeout: REQUEST_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' },
});

/** Converts any Axios error into a user-friendly message. */
export function getApiErrorMessage(error) {
  if (!API_URL) {
    return 'Backend URL is not configured. Set EXPO_PUBLIC_API_URL and restart Expo.';
  }
  if (error?.code === 'ECONNABORTED') {
    return 'The server took too long to respond. Please try again.';
  }
  const apiMessage = error?.response?.data?.error?.message;
  if (apiMessage) return apiMessage;
  if (error?.response?.status === 503) {
    return 'The service is temporarily unavailable. Please try again in a few minutes.';
  }
  if (error?.response) {
    return `Server error (${error.response.status}). Please try again.`;
  }
  // Hosted HTTPS backend: the same-Wi-Fi hint only applies to a local development server.
  if (/^https:\/\//i.test(API_URL)) {
    return "Can't reach the server. Check your internet connection. Some Wi-Fi networks (for example office networks) block this service; try mobile data.";
  }
  return `Can't reach the server at ${API_URL}. Check that the backend is running and your phone is on the same Wi-Fi.`;
}

export default apiClient;
