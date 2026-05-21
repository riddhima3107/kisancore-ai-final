import { Capacitor } from '@capacitor/core';

/** Production Render API — sole backend for Android APK and release builds */
export const PRODUCTION_API = 'https://kisancore-ai-copy.onrender.com';

const normalizeBaseUrl = (url: string): string => url.replace(/\/+$/, '');

/**
 * API base URL. Android WebView and production builds ALWAYS use Render HTTPS.
 * Never falls back to localhost on native.
 */
export const getApiBaseUrl = (): string => {
  if (Capacitor.isNativePlatform()) {
    return PRODUCTION_API;
  }

  if (import.meta.env.PROD) {
    return PRODUCTION_API;
  }

  const fromEnv = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (fromEnv?.trim()) {
    const url = normalizeBaseUrl(fromEnv.trim());
    if (!url.includes('localhost') && !url.includes('127.0.0.1') && !url.includes('ngrok')) {
      return url;
    }
  }

  return PRODUCTION_API;
};

export const API_BASE_URL = getApiBaseUrl();
export const WEATHER_API_URL = `${API_BASE_URL}/api/v1/weather`;
export const IS_NATIVE_APP = Capacitor.isNativePlatform();
