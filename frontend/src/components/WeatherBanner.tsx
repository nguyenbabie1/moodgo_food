import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, m } from 'framer-motion';
import {
  Clock,
  CloudRain,
  CloudSun,
  Crosshair,
  Flower2,
  Ghost,
  Heart,
  Loader2,
  MapPin,
  Moon,
  PartyPopper,
  Snowflake,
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
import { LocationPickerModal } from './LocationPickerModal';
import { SPRING_SNAPPY } from './PageTransition';

interface WeatherBannerProps {
  geo: GeolocationState;
}

const RAIN_STREAKS = [
  { left: '12%', delay: '0s', duration: '1.45s', height: '24px' },
  { left: '28%', delay: '0.45s', duration: '1.65s', height: '20px' },
  { left: '46%', delay: '0.9s', duration: '1.5s', height: '26px' },
  { left: '64%', delay: '0.2s', duration: '1.75s', height: '22px' },
  { left: '80%', delay: '0.7s', duration: '1.55s', height: '24px' },
  { left: '92%', delay: '1.1s', duration: '1.4s', height: '18px' },
];

function WeatherIcon({ theme }: { theme: WeatherTheme }) {
  switch (theme) {
    case 'christmas':
      return <Snowflake className="h-5 w-5 text-brand-strong" strokeWidth={1.5} aria-hidden="true" />;
    case 'tet':
      return <Flower2 className="h-5 w-5 text-brand-strong" strokeWidth={1.5} aria-hidden="true" />;
    case 'halloween':
      return <Ghost className="h-5 w-5 text-brand-strong" strokeWidth={1.5} aria-hidden="true" />;
    case 'valentine':
      return <Heart className="h-5 w-5 text-brand-strong" strokeWidth={1.5} aria-hidden="true" />;
    case 'midautumn':
      return <Moon className="h-5 w-5 text-brand-strong" strokeWidth={1.5} aria-hidden="true" />;
    case 'newyear':
      return <PartyPopper className="h-5 w-5 text-brand-strong" strokeWidth={1.5} aria-hidden="true" />;
    case 'rainy':
      return <CloudRain className="h-5 w-5 text-brand-strong" strokeWidth={1.5} aria-hidden="true" />;
    case 'hot':
      return <Sun className="h-5 w-5 text-brand-strong" strokeWidth={1.5} aria-hidden="true" />;
    case 'cool':
      return <CloudSun className="h-5 w-5 text-brand-strong" strokeWidth={1.5} aria-hidden="true" />;
  }
}

function WeatherAmbientBackdrop({ theme }: { theme: WeatherTheme }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
    >
      <AnimatePresence mode="wait">
        {theme === 'christmas' && (
          <m.div
            key="banner-christmas"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -right-8 -top-10 h-44 w-44 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(185, 28, 28, 0.14) 0%, rgba(217, 119, 6, 0.08) 55%, transparent 75%)',
              }}
            />
          </m.div>
        )}

        {theme === 'tet' && (
          <m.div
            key="banner-tet"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -right-8 -top-10 h-44 w-44 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(234, 179, 8, 0.22) 0%, rgba(194, 65, 12, 0.08) 55%, transparent 75%)',
              }}
            />
          </m.div>
        )}

        {theme === 'halloween' && (
          <m.div
            key="banner-halloween"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -right-8 -top-10 h-44 w-44 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(147, 51, 234, 0.2) 0%, rgba(234, 88, 12, 0.1) 55%, transparent 75%)',
              }}
            />
          </m.div>
        )}

        {theme === 'valentine' && (
          <m.div
            key="banner-valentine"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -right-8 -top-10 h-44 w-44 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(225, 29, 72, 0.18) 0%, rgba(244, 63, 94, 0.08) 55%, transparent 75%)',
              }}
            />
          </m.div>
        )}

        {theme === 'midautumn' && (
          <m.div
            key="banner-midautumn"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -right-8 -top-10 h-44 w-44 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(245, 158, 11, 0.24) 0%, rgba(180, 83, 9, 0.08) 55%, transparent 75%)',
              }}
            />
          </m.div>
        )}

        {theme === 'newyear' && (
          <m.div
            key="banner-newyear"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -right-8 -top-10 h-44 w-44 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(37, 99, 235, 0.2) 0%, rgba(6, 182, 212, 0.1) 55%, transparent 75%)',
              }}
            />
          </m.div>
        )}

        {theme === 'rainy' && (
          <m.div
            key="banner-rainy"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -right-10 -top-10 h-44 w-44 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(245, 158, 11, 0.24) 0%, rgba(234, 88, 12, 0.08) 55%, transparent 75%)',
              }}
            />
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
            key="banner-hot"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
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
          </m.div>
        )}

        {theme === 'cool' && (
          <m.div
            key="banner-cool"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-mint-glow absolute -right-8 -top-10 h-44 w-44 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(16, 185, 129, 0.2) 0%, rgba(5, 150, 105, 0.06) 55%, transparent 75%)',
              }}
            />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function WeatherBanner({ geo }: WeatherBannerProps) {
  const {
    theme,
    meta,
    themeMode,
    autoHolidayLabel,
    setTheme,
    syncAutoWeatherTheme,
  } = useWeatherTheme();

  const roundedLat = Number(geo.coords.lat.toFixed(3));
  const roundedLng = Number(geo.coords.lng.toFixed(3));

  const weatherQuery = useQuery({
    queryKey: ['weather', roundedLat, roundedLng],
    queryFn: () => getCurrentWeatherApi(geo.coords.lat, geo.coords.lng),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const liveWeather = weatherQuery.data;

  // Live weather theme from Open-Meteo ('cool' | 'rainy' | 'hot')
  const liveWeatherTheme: 'cool' | 'rainy' | 'hot' | null =
    liveWeather &&
    (liveWeather.theme === 'cool' ||
      liveWeather.theme === 'rainy' ||
      liveWeather.theme === 'hot')
      ? liveWeather.theme
      : null;

  // Tự động đồng bộ thời tiết thực Open-Meteo khi ở chế độ Auto và không trùng dịp lễ
  useEffect(() => {
    if (themeMode === 'auto' && autoHolidayLabel === null && liveWeatherTheme) {
      syncAutoWeatherTheme(liveWeatherTheme);
    }
  }, [autoHolidayLabel, liveWeatherTheme, syncAutoWeatherTheme, themeMode]);

  const canApplyLiveWeatherTheme =
    Boolean(liveWeatherTheme) && liveWeatherTheme !== theme;

  const displayTempC = liveWeather
    ? Math.round(liveWeather.temperatureC)
    : meta.temperatureC;

  const displayCondition = liveWeather
    ? liveWeather.conditionLabelVi
    : meta.conditionText;

  const displayTimeSlot = liveWeather?.timeSlotLabelVi || getCurrentTimeSlot();

  const displaySuggestion =
    !meta.isFestive && liveWeather?.suggestionHint
      ? liveWeather.suggestionHint
      : meta.suggestion;

  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const cleanGeoLabel =
    geo.locationLabel &&
    !/\d+\.\d+/.test(geo.locationLabel) &&
    !/^gps\b/i.test(geo.locationLabel.trim())
      ? geo.locationLabel.trim()
      : 'Vị trí hiện tại';

  const locationLabel =
    geo.source === 'gps'
      ? `${cleanGeoLabel} (GPS)`
      : cleanGeoLabel;

  return (
    <section
      aria-label="Bối cảnh thời tiết và vị trí hiện tại"
      className="relative overflow-hidden px-5 py-4 sm:px-6 sm:py-5"
    >
      <WeatherAmbientBackdrop theme={theme} />

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
        {/* Left: Temperature + Condition + Time slot + GPS */}
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-line-subtle bg-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-md">
            <AnimatePresence mode="wait">
              <m.div
                key={theme}
                initial={{ opacity: 0, scale: 0.78 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.78 }}
                transition={SPRING_SNAPPY}
              >
                <WeatherIcon theme={theme} />
              </m.div>
            </AnimatePresence>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              {weatherQuery.isLoading ? (
                <span
                  aria-label="Đang tải thời tiết"
                  className="animate-shimmer inline-block h-6 w-14 rounded-md"
                />
              ) : (
                <AnimatePresence mode="wait">
                  <m.span
                    key={`${theme}-${displayTempC}`}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={SPRING_SNAPPY}
                    className="inline-block font-mono text-xl font-semibold leading-none tracking-tight text-ink-primary tabular-nums sm:text-2xl"
                  >
                    {displayTempC}°C
                  </m.span>
                </AnimatePresence>
              )}

              <span className="text-sm font-medium text-ink-primary">
                {displayCondition}
              </span>

              <span className="text-xs text-ink-muted">
                · {displayTimeSlot}
                {liveWeather ? ` · Độ ẩm ${Math.round(liveWeather.humidityPercent)}%` : ''}
              </span>
            </div>

            {/* GPS Status + Context Suggestion */}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
              {geo.isLocating ? (
                <div className="flex items-center gap-1.5" aria-live="polite">
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-brand-strong"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>Đang xác định vị trí...</span>
                </div>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1 text-ink-secondary">
                    <MapPin
                      className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span className="truncate">{locationLabel}</span>
                  </span>
                  <m.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={geo.relocate}
                    className="btn-glass-light inline-flex min-h-[26px] items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-ink-secondary hover:text-ink-primary"
                    aria-label="Định vị lại GPS"
                  >
                    <Crosshair className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                    {geo.source === 'fallback' ? 'Thử lại GPS' : 'Định vị lại'}
                  </m.button>
                  <m.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setIsLocationModalOpen(true)}
                    className="btn-glass-light inline-flex min-h-[26px] items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-brand-strong hover:text-ink-primary"
                    aria-label="Đổi khu vực toàn Việt Nam"
                  >
                    <MapPin className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                    Đổi khu vực
                  </m.button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Optional Opt-in Live Weather Sync Button */}
        {canApplyLiveWeatherTheme && liveWeatherTheme && (
          <m.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setTheme(liveWeatherTheme)}
            className="btn-glass-accent inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium"
          >
            <Clock className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>
              Theo thời tiết thực ({WEATHER_THEMES[liveWeatherTheme].shortLabel})
            </span>
          </m.button>
        )}
      </div>

      {/* Natural Editorial Context Hint (no nested box) */}
      <p className="relative z-10 mt-3 text-[13px] leading-relaxed text-ink-secondary">
        {displaySuggestion}
      </p>

      <LocationPickerModal
        open={isLocationModalOpen}
        currentLabel={geo.locationLabel}
        onClose={() => setIsLocationModalOpen(false)}
        onSelectLocation={geo.setManualLocation}
        onUseCurrentGps={geo.relocate}
      />
    </section>
  );
}
