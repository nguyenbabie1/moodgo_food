import {
  CloudRain,
  CloudSun,
  Crosshair,
  Loader2,
  MapPin,
  Sun,
  Clock,
} from 'lucide-react';
import {
  useWeatherTheme,
  WEATHER_THEMES,
  WeatherTheme,
} from '../context/WeatherThemeContext';
import { getCurrentTimeSlot } from '../data/samplePlaces';
import { GeolocationState } from '../hooks/useGeolocation';

interface WeatherBannerProps {
  geo: GeolocationState;
}

const THEME_BUTTONS: { id: WeatherTheme; label: string }[] = [
  { id: 'cool', label: 'Mát' },
  { id: 'rainy', label: 'Mưa' },
  { id: 'hot', label: 'Nắng' },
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

export function WeatherBanner({ geo }: WeatherBannerProps) {
  const { theme, meta, setTheme } = useWeatherTheme();
  const timeSlot = getCurrentTimeSlot();

  const locationLabel =
    geo.source === 'gps'
      ? `GPS thực tế (${geo.coords.lat.toFixed(3)}, ${geo.coords.lng.toFixed(3)})`
      : 'Hoàn Kiếm, Hà Nội (Mặc định)';

  return (
    <section
      aria-label="Bối cảnh thời tiết và vị trí hiện tại"
      className="theme-transition rounded-2xl border border-line-subtle bg-subtle p-4 shadow-mg-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* Left: Temperature + Time slot + GPS */}
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line-subtle bg-surface shadow-mg-sm">
            <WeatherIcon theme={theme} />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-2xl font-semibold leading-none tracking-tight text-ink-primary tabular-nums">
                {meta.temperatureC}°C
              </span>
              <span className="text-sm font-medium text-ink-secondary">
                {meta.conditionText}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-line-subtle bg-surface px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                <Clock className="h-3 w-3 text-brand-strong" aria-hidden="true" />
                {timeSlot}
              </span>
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
                  <button
                    type="button"
                    onClick={geo.relocate}
                    className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-line-subtle bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-brand-strong transition-transform hover:border-line-strong active:scale-[0.98]"
                    aria-label="Định vị lại GPS"
                  >
                    <Crosshair className="h-3 w-3" aria-hidden="true" />
                    {geo.source === 'fallback' ? 'Thử lại GPS' : 'Định vị lại'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Quick Weather Theme Switcher */}
        <div
          role="group"
          aria-label="Đổi nhanh bối cảnh thời tiết"
          className="inline-flex items-center rounded-full border border-line-subtle bg-surface p-1 shadow-mg-sm"
        >
          {THEME_BUTTONS.map((item) => {
            const isSelected = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTheme(item.id)}
                aria-pressed={isSelected}
                title={`Chuyển sang giao diện ${WEATHER_THEMES[item.id].label}`}
                className={`min-h-[36px] rounded-full px-3 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                  isSelected
                    ? 'bg-brand-strong text-white shadow-mg-sm'
                    : 'text-ink-secondary hover:bg-subtle hover:text-ink-primary'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Context Hint */}
      <p className="mt-3 rounded-xl border border-line-subtle/70 bg-surface/80 px-3 py-2 text-xs font-medium leading-relaxed text-ink-secondary">
        {meta.suggestion}
      </p>
    </section>
  );
}
