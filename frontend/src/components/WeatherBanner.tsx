import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, m } from 'framer-motion';
import {
  Clock,
  CloudRain,
  CloudSun,
  Crosshair,
  Database,
  Droplets,
  Loader2,
  MapPin,
  Sun,
} from 'lucide-react';
import { getCurrentWeatherApi } from '../api/weather';
import {
  useWeatherTheme,
  WEATHER_THEMES,
  WeatherTheme,
} from '../context/WeatherThemeContext';
import { getCurrentTimeSlot } from '../data/samplePlaces';
import { GeolocationState } from '../hooks/useGeolocation';
import { SPRING_PILL, SPRING_SNAPPY } from './PageTransition';

interface WeatherBannerProps {
  geo: GeolocationState;
}

const THEME_BUTTONS: { id: WeatherTheme; label: string }[] = [
  { id: 'cool', label: 'Mát' },
  { id: 'rainy', label: 'Mưa' },
  { id: 'hot', label: 'Nắng' },
];

const RAIN_STREAKS = [
  { left: '10%', delay: '0s', duration: '1.45s', height: '24px' },
  { left: '22%', delay: '0.45s', duration: '1.65s', height: '20px' },
  { left: '35%', delay: '0.9s', duration: '1.5s', height: '26px' },
  { left: '49%', delay: '0.2s', duration: '1.75s', height: '22px' },
  { left: '62%', delay: '0.7s', duration: '1.55s', height: '24px' },
  { left: '74%', delay: '1.1s', duration: '1.4s', height: '18px' },
  { left: '85%', delay: '0.35s', duration: '1.7s', height: '24px' },
  { left: '93%', delay: '0.8s', duration: '1.5s', height: '20px' },
];

const SUN_MOTES = [
  { left: '18%', bottom: '18%', delay: '0s', duration: '3.6s', size: 6 },
  { left: '40%', bottom: '12%', delay: '1.1s', duration: '4.1s', size: 5 },
  { left: '64%', bottom: '20%', delay: '0.5s', duration: '3.4s', size: 7 },
  { left: '78%', bottom: '14%', delay: '1.7s', duration: '3.9s', size: 5 },
  { left: '88%', bottom: '26%', delay: '0.8s', duration: '3.5s', size: 6 },
];

function WeatherIcon({ theme }: { theme: WeatherTheme }) {
  if (theme === 'rainy') {
    return <CloudRain className="h-6 w-6 text-brand-strong" aria-hidden="true" />;
  }
  if (theme === 'hot') {
    return <Sun className="h-6 w-6 text-brand-strong" aria-hidden="true" />;
  }
  return <CloudSun className="h-6 w-6 text-brand-strong" aria-hidden="true" />;
}

function WeatherAmbientBackdrop({ theme }: { theme: WeatherTheme }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
    >
      <AnimatePresence mode="wait">
        {theme === 'rainy' && (
          <m.div
            key="ambient-rainy"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
            {/* Warm cozy amber glow */}
            <div
              className="moodgo-warm-glow absolute -right-10 -top-10 h-44 w-44 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(245, 158, 11, 0.28) 0%, rgba(234, 88, 12, 0.08) 55%, transparent 75%)',
              }}
            />
            <div
              className="moodgo-warm-glow absolute -bottom-12 left-8 h-36 w-36 rounded-full"
              style={{
                animationDelay: '1.8s',
                background:
                  'radial-gradient(circle, rgba(217, 119, 6, 0.2) 0%, transparent 70%)',
              }}
            />
            {/* Diagonal rain streaks (GPU translate3d) */}
            {RAIN_STREAKS.map((drop, index) => (
              <span
                key={index}
                className="moodgo-rain-drop absolute top-0 w-[1.5px] rounded-full bg-gradient-to-b from-amber-500/0 via-amber-600/45 to-amber-700/15"
                style={{
                  left: drop.left,
                  height: drop.height,
                  animationDelay: drop.delay,
                  animationDuration: drop.duration,
                }}
              />
            ))}
          </m.div>
        )}

        {theme === 'hot' && (
          <m.div
            key="ambient-hot"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
            {/* Slow rotating sun halo SVG */}
            <svg
              viewBox="0 0 160 160"
              className="moodgo-sun-spin absolute -right-10 -top-12 h-44 w-44 text-sky-400/35"
              fill="none"
            >
              <circle
                cx="80"
                cy="80"
                r="52"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeDasharray="8 10"
              />
              <circle
                cx="80"
                cy="80"
                r="34"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeDasharray="4 8"
              />
              <circle cx="80" cy="80" r="18" fill="rgba(56, 189, 248, 0.16)" />
            </svg>
            {/* Soft cool sky radiance */}
            <div
              className="absolute -right-8 -top-8 h-40 w-40 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(14, 165, 233, 0.22) 0%, rgba(56, 189, 248, 0.06) 55%, transparent 75%)',
              }}
            />
            {/* Rising gentle light motes */}
            {SUN_MOTES.map((mote, index) => (
              <span
                key={index}
                className="moodgo-sun-mote absolute rounded-full bg-sky-400/50"
                style={{
                  left: mote.left,
                  bottom: mote.bottom,
                  width: mote.size,
                  height: mote.size,
                  animationDelay: mote.delay,
                  animationDuration: mote.duration,
                }}
              />
            ))}
          </m.div>
        )}

        {theme === 'cool' && (
          <m.div
            key="ambient-cool"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
            {/* Gentle mint/emerald ambient glow */}
            <div
              className="moodgo-mint-glow absolute -right-8 -top-10 h-44 w-44 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(16, 185, 129, 0.2) 0%, rgba(5, 150, 105, 0.06) 55%, transparent 75%)',
              }}
            />
            {/* 3 softly drifting translucent cloud bands */}
            <svg
              viewBox="0 0 220 64"
              className="moodgo-cloud-drift absolute right-6 top-2 h-14 w-48 text-emerald-500/15"
              fill="currentColor"
            >
              <path d="M44 48h126a18 18 0 0 0 2-35.8A28 28 0 0 0 118 8a24 24 0 0 0-43 10.5A16 16 0 0 0 44 48Z" />
            </svg>
            <svg
              viewBox="0 0 180 56"
              className="moodgo-cloud-drift absolute bottom-2 left-10 h-11 w-36 text-teal-500/10"
              style={{ animationDelay: '-4.5s', animationDuration: '15s' }}
              fill="currentColor"
            >
              <path d="M36 44h104a15 15 0 0 0 1.5-29.8A23 23 0 0 0 97 9a20 20 0 0 0-35 9A14 14 0 0 0 36 44Z" />
            </svg>
            <svg
              viewBox="0 0 160 48"
              className="moodgo-cloud-drift absolute right-1/3 top-7 h-9 w-32 text-emerald-600/10"
              style={{ animationDelay: '-2.2s', animationDuration: '17s' }}
              fill="currentColor"
            >
              <path d="M32 38h92a13 13 0 0 0 1-25.8A20 20 0 0 0 86 8a17 17 0 0 0-30 7.5A12 12 0 0 0 32 38Z" />
            </svg>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function WeatherBanner({ geo }: WeatherBannerProps) {
  const { theme, meta, setTheme } = useWeatherTheme();
  const hasAutoSyncedRef = useRef(false);
  const [isManualOverride, setIsManualOverride] = useState(false);

  const roundedLat = Number(geo.coords.lat.toFixed(3));
  const roundedLng = Number(geo.coords.lng.toFixed(3));

  const weatherQuery = useQuery({
    queryKey: ['weather', roundedLat, roundedLng],
    queryFn: () => getCurrentWeatherApi(geo.coords.lat, geo.coords.lng),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const liveWeather = weatherQuery.data;

  // Automatically sync WeatherThemeContext to real Open-Meteo theme on first load
  useEffect(() => {
    if (
      liveWeather &&
      !hasAutoSyncedRef.current &&
      !isManualOverride &&
      (liveWeather.theme === 'cool' ||
        liveWeather.theme === 'rainy' ||
        liveWeather.theme === 'hot')
    ) {
      hasAutoSyncedRef.current = true;
      setTheme(liveWeather.theme);
    }
  }, [liveWeather, isManualOverride, setTheme]);

  const handleManualThemeSelect = (nextTheme: WeatherTheme) => {
    hasAutoSyncedRef.current = true;
    setIsManualOverride(true);
    setTheme(nextTheme);
  };

  const isPreviewingDifferentTheme =
    Boolean(liveWeather) && isManualOverride && liveWeather?.theme !== theme;

  const displayTempC =
    liveWeather && !isPreviewingDifferentTheme
      ? Math.round(liveWeather.temperatureC)
      : meta.temperatureC;

  const displayCondition =
    liveWeather && !isPreviewingDifferentTheme
      ? liveWeather.conditionLabelVi
      : meta.conditionText;

  const displayTimeSlot = liveWeather?.timeSlotLabelVi || getCurrentTimeSlot();

  const displaySuggestion =
    liveWeather && !isPreviewingDifferentTheme && liveWeather.suggestionHint
      ? liveWeather.suggestionHint
      : meta.suggestion;

  const locationLabel =
    geo.source === 'gps'
      ? `GPS thực tế (${geo.coords.lat.toFixed(3)}, ${geo.coords.lng.toFixed(3)})`
      : 'Hoàn Kiếm, Hà Nội (Mặc định)';

  return (
    <section
      aria-label="Bối cảnh thời tiết và vị trí hiện tại"
      className="theme-transition relative overflow-hidden rounded-2xl border border-line-subtle bg-subtle p-4 shadow-mg-sm"
    >
      {/* Ambient GPU-only weather motion layer */}
      <WeatherAmbientBackdrop theme={theme} />

      <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
        {/* Left: Temperature + Humidity + Time slot + GPS */}
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line-subtle bg-surface/95 shadow-mg-sm">
            <AnimatePresence mode="wait">
              <m.div
                key={theme}
                initial={{ opacity: 0, scale: 0.72, rotate: -14 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.72, rotate: 14 }}
                transition={SPRING_SNAPPY}
              >
                <WeatherIcon theme={theme} />
              </m.div>
            </AnimatePresence>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {weatherQuery.isLoading ? (
                <span
                  aria-label="Đang tải thời tiết"
                  className="animate-shimmer inline-block h-7 w-16 rounded-lg"
                />
              ) : (
                <AnimatePresence mode="wait">
                  <m.span
                    key={`${theme}-${displayTempC}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={SPRING_SNAPPY}
                    className="inline-block font-mono text-2xl font-semibold leading-none tracking-tight text-ink-primary tabular-nums"
                  >
                    {displayTempC}°C
                  </m.span>
                </AnimatePresence>
              )}

              <span className="text-sm font-medium text-ink-secondary">
                {displayCondition}
              </span>

              {liveWeather && (
                <span
                  title="Độ ẩm không khí hiện tại"
                  className="inline-flex items-center gap-1 rounded-full border border-line-subtle bg-surface/90 px-2 py-0.5 font-mono text-xs font-medium text-ink-secondary tabular-nums"
                >
                  <Droplets className="h-3 w-3 text-sky-600" aria-hidden="true" />
                  {Math.round(liveWeather.humidityPercent)}%
                </span>
              )}

              <span className="inline-flex items-center gap-1 rounded-full border border-line-subtle bg-surface/90 px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                <Clock className="h-3 w-3 text-brand-strong" aria-hidden="true" />
                {displayTimeSlot}
              </span>

              {liveWeather?.cacheHit && (
                <span
                  title="Dữ liệu thời tiết được phục vụ nhanh từ Redis Cache"
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
                >
                  <Database className="h-3 w-3" aria-hidden="true" />
                  Redis Cache
                </span>
              )}
            </div>

            {/* GPS Status */}
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
              {geo.isLocating ? (
                <div className="flex items-center gap-2" aria-live="polite">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-strong" aria-hidden="true" />
                  <span className="animate-shimmer inline-block h-3.5 w-40 rounded-md" />
                </div>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1 font-medium text-ink-primary">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
                    <span className="truncate">{locationLabel}</span>
                  </span>
                  <m.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={geo.relocate}
                    className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-line-subtle bg-surface/95 px-2.5 py-0.5 text-[11px] font-semibold text-brand-strong transition-colors hover:border-line-strong"
                    aria-label="Định vị lại GPS"
                  >
                    <Crosshair className="h-3 w-3" aria-hidden="true" />
                    {geo.source === 'fallback' ? 'Thử lại GPS' : 'Định vị lại'}
                  </m.button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Quick Weather Theme Switcher */}
        <div
          role="group"
          aria-label="Đổi nhanh bối cảnh thời tiết"
          className="inline-flex items-center rounded-full border border-line-subtle bg-surface/95 p-1 shadow-mg-sm backdrop-blur-sm"
        >
          {THEME_BUTTONS.map((item) => {
            const isSelected = theme === item.id;
            return (
              <m.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => handleManualThemeSelect(item.id)}
                aria-pressed={isSelected}
                title={`Chuyển sang giao diện ${WEATHER_THEMES[item.id].label}`}
                className={`relative min-h-[36px] rounded-full px-3 text-xs font-semibold transition-colors duration-150 ${
                  isSelected
                    ? 'text-white'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {isSelected && (
                  <m.span
                    layoutId="weather-banner-theme-pill"
                    transition={SPRING_PILL}
                    className="absolute inset-0 rounded-full bg-brand-strong shadow-mg-sm"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </m.button>
            );
          })}
        </div>
      </div>

      {/* Context Hint */}
      <p className="relative z-10 mt-3 rounded-xl border border-line-subtle/70 bg-surface/85 px-3 py-2 text-xs font-medium leading-relaxed text-ink-secondary backdrop-blur-[2px]">
        {displaySuggestion}
      </p>
    </section>
  );
}
