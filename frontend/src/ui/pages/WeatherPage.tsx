import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchWeather, isLiveWeather, type WeatherData } from '../../services/weather';

function getWeatherEmoji(condition: string): string {
  const c = condition.toLowerCase();
  if (c.includes('clear') || c.includes('sunny')) return '☀️';
  if (c.includes('cloud') || c.includes('overcast')) return '☁️';
  if (c.includes('rain') || c.includes('drizzle') || c.includes('shower')) return '🌧️';
  if (c.includes('storm') || c.includes('thunder')) return '⛈️';
  if (c.includes('snow') || c.includes('sleet')) return '❄️';
  if (c.includes('mist') || c.includes('fog') || c.includes('haze')) return '🌫️';
  if (c.includes('wind')) return '💨';
  return '🌤️';
}

function getTipEmoji(tip: string): string {
  const t = tip.toLowerCase();
  if (t.includes('rain') || t.includes('drainage')) return '🌧️';
  if (t.includes('wind') || t.includes('storm')) return '💨';
  if (t.includes('fungal') || t.includes('humidity')) return '🍄';
  if (t.includes('high temp') || t.includes('irrigation')) return '🌡️';
  if (t.includes('frost') || t.includes('low temp')) return '🥶';
  return '🌿';
}

const FALLBACK_COORDS = { lat: 30.9010, lon: 75.8573 };

export default function WeatherPage() {
  const navigate = useNavigate();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);

  const loadWeather = useCallback(async (latitude: number, longitude: number) => {
    setLoading(true);
    setError(null);
    setStatusNote(null);
    try {
      const { data, fromCache, isLive } = await fetchWeather(latitude, longitude);
      setWeather(data);
      if (fromCache) {
        setStatusNote('Cached reading — tap Refresh for latest from server.');
      } else if (isLive && isLiveWeather(data)) {
        setStatusNote('✓ Live weather from kisancore-ai-copy.onrender.com');
      }
    } catch (e: any) {
      setWeather(null);
      setError(e?.message || 'Failed to load live weather');
      console.error('[weather] WeatherPage:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) {
      setCoords(FALLBACK_COORDS);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => setCoords({ lat: position.coords.latitude, lon: position.coords.longitude }),
      () => {
        setError('Location denied — using default coordinates. Enable location for accurate weather.');
        setCoords(FALLBACK_COORDS);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => {
    if (!coords) return;
    loadWeather(coords.lat, coords.lon);
  }, [coords, loadWeather]);

  const handleAskAI = () => {
    if (!weather) return;
    const msg = `It is currently ${weather.temperature}°C with ${weather.condition} and ${weather.humidity}% humidity in ${weather.city}. What farming advice do you have for today?`;
    navigate('/chat', { state: { prefill: msg } });
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
      <div className="text-5xl animate-spin text-green-600">🌿</div>
      <p className="text-gray-500 text-base italic">Fetching live weather from OpenWeather...</p>
    </div>
  );

  if (error && !weather) return (
    <div className="flex items-center justify-center h-[60vh]">
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-10 text-center max-w-[480px] shadow-xl border border-gray-200 dark:border-slate-700">
        <div className="text-5xl mb-4">⚠️</div>
        <h2 className="text-gray-900 dark:text-white mb-3 text-2xl font-bold">Live Weather Unavailable</h2>
        <p className="text-gray-500 dark:text-slate-400 leading-relaxed text-sm">{error}</p>
        {coords && (
          <button
            onClick={() => loadWeather(coords.lat, coords.lon)}
            className="mt-6 bg-green-600 text-white px-6 py-3 rounded-xl font-bold"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );

  if (!weather) return null;

  const emoji = getWeatherEmoji(weather.condition);
  const tipEmoji = getTipEmoji(weather.farming_tip);

  return (
    <div className="max-w-[900px] mx-auto flex flex-col gap-6 font-sans">
      <div>
        <h1 className="m-0 mb-1 text-2xl text-gray-900 dark:text-white font-bold">🌦️ Weather & Farm Advisor</h1>
        <p className="m-0 text-gray-500 dark:text-slate-400 text-sm">Live OpenWeather via KisanCore API</p>
        {statusNote && (
          <p className="m-0 mt-2 text-xs font-bold text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-3 py-2 rounded-lg border border-green-200 dark:border-green-800">
            {statusNote}
          </p>
        )}
      </div>

      <div className="bg-gradient-to-br from-green-600 via-green-700 to-green-800 rounded-2xl p-6 sm:p-9 md:p-10 text-white flex flex-col md:flex-row justify-between items-center shadow-lg shadow-green-600/30">
        <div className="text-center md:text-left mb-6 md:mb-0">
          <p className="m-0 mb-1.5 text-sm sm:text-base opacity-85 font-semibold">📍 {weather.city}</p>
          <div className="flex items-baseline justify-center md:justify-start gap-2 sm:gap-3">
            <span className="text-6xl sm:text-[72px] font-bold leading-none">{Math.round(weather.temperature)}°</span>
            <span className="text-xl sm:text-2xl mb-2 opacity-90">C</span>
          </div>
          <p className="m-0 mt-2 text-lg sm:text-xl opacity-95 font-semibold capitalize">
            {emoji} {weather.condition}
          </p>
        </div>
        <div className="flex flex-col gap-4 w-full md:w-auto">
          <div className="bg-white/15 rounded-xl p-4 md:px-6 backdrop-blur-md border border-white/10">
            <p className="m-0 mb-1 text-xs opacity-75 uppercase tracking-widest font-bold">Humidity</p>
            <p className="m-0 text-2xl font-black">💧 {weather.humidity}%</p>
          </div>
          <div className="bg-white/15 rounded-xl p-4 md:px-6 backdrop-blur-md border border-white/10">
            <p className="m-0 mb-1 text-xs opacity-75 uppercase tracking-widest font-bold">Wind Speed</p>
            <p className="m-0 text-2xl font-black">💨 {weather.wind_speed} m/s</p>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 sm:p-8 border border-gray-200 dark:border-slate-700 shadow-sm border-l-[6px] border-l-green-600">
        <div className="flex items-start gap-4">
          <span className="text-3xl sm:text-4xl leading-none flex-shrink-0">{tipEmoji}</span>
          <div>
            <h3 className="m-0 mb-2 text-xs text-green-600 font-black uppercase tracking-widest">Today's Farming Tip</h3>
            <p className="m-0 text-base sm:text-lg text-gray-800 dark:text-slate-200 leading-relaxed font-medium">{weather.farming_tip}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Temperature', value: `${Math.round(weather.temperature)}°C`, icon: '🌡️' },
          { label: 'Humidity', value: `${weather.humidity}%`, icon: '💧' },
          { label: 'Wind Speed', value: `${weather.wind_speed} m/s`, icon: '💨' },
        ].map(({ label, value, icon }) => (
          <div key={label} className="bg-white dark:bg-slate-800 rounded-xl p-5 border border-gray-200 dark:border-slate-700 shadow-sm">
            <p className="m-0 mb-2 text-[11px] text-gray-400 uppercase font-black">{icon} {label}</p>
            <p className="m-0 text-2xl font-black text-gray-900 dark:text-white">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex justify-center pt-2 pb-4 gap-4 flex-wrap">
        <button
          onClick={() => coords && loadWeather(coords.lat, coords.lon)}
          className="bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 border border-gray-200 dark:border-slate-600 rounded-xl py-4 px-6 text-sm font-bold"
        >
          🔄 Refresh live weather
        </button>
        <button
          onClick={handleAskAI}
          className="bg-green-600 text-white rounded-xl py-4 px-10 text-base font-bold shadow-lg shadow-green-600/30 active:scale-95"
        >
          🤖 Ask AI about this weather
        </button>
      </div>
    </div>
  );
}
