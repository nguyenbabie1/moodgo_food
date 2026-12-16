import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  CalendarClock,
  Check,
  ChevronDown,
  CloudRain,
  CloudSun,
  Flower2,
  Ghost,
  Heart,
  Moon,
  PartyPopper,
  Snowflake,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  useWeatherTheme,
  WEATHER_THEME_ORDER,
  WEATHER_THEMES,
  WeatherTheme,
} from '../context/WeatherThemeContext';

interface WeatherSkyToggleProps {
  variant?: 'hero' | 'compact';
  className?: string;
}

interface ThemePillStyle {
  pillGradient: string;
  orbGradient: string;
  orbGlow: string;
  iconColor: string;
  shortTitle: string;
}

const THEME_PILL_STYLES: Record<WeatherTheme, ThemePillStyle> = {
  christmas: {
    pillGradient:
      'linear-gradient(135deg, #09172C 0%, #153156 58%, #991B1B 100%)',
    orbGradient:
      'radial-gradient(circle at 30% 30%, #FEF9C3 0%, #FDE047 50%, #D97706 100%)',
    orbGlow: '0 0 12px rgba(253, 224, 71, 0.72)',
    iconColor: 'text-amber-950',
    shortTitle: 'Giáng Sinh',
  },
  tet: {
    pillGradient:
      'linear-gradient(135deg, #7F1D1D 0%, #B91C1C 52%, #EA580C 100%)',
    orbGradient:
      'radial-gradient(circle at 30% 30%, #FEF3C7 0%, #FBBF24 52%, #DC2626 100%)',
    orbGlow: '0 0 12px rgba(251, 191, 36, 0.78)',
    iconColor: 'text-amber-950',
    shortTitle: 'Tết Nguyên Đán',
  },
  halloween: {
    pillGradient:
      'linear-gradient(135deg, #2E1065 0%, #6B21A8 55%, #C2410C 100%)',
    orbGradient:
      'radial-gradient(circle at 30% 30%, #FFEDD5 0%, #FB923C 52%, #9333EA 100%)',
    orbGlow: '0 0 12px rgba(251, 146, 60, 0.75)',
    iconColor: 'text-purple-950',
    shortTitle: 'Halloween',
  },
  valentine: {
    pillGradient:
      'linear-gradient(135deg, #881337 0%, #BE123C 55%, #F43F5E 100%)',
    orbGradient:
      'radial-gradient(circle at 30% 30%, #FFE4E6 0%, #FB7185 52%, #E11D48 100%)',
    orbGlow: '0 0 12px rgba(251, 113, 133, 0.78)',
    iconColor: 'text-white',
    shortTitle: 'Lễ Tình Nhân',
  },
  midautumn: {
    pillGradient:
      'linear-gradient(135deg, #451A03 0%, #92400E 55%, #D97706 100%)',
    orbGradient:
      'radial-gradient(circle at 30% 30%, #FEFCE8 0%, #FDE047 52%, #D97706 100%)',
    orbGlow: '0 0 12px rgba(253, 224, 71, 0.82)',
    iconColor: 'text-amber-950',
    shortTitle: 'Trung Thu',
  },
  newyear: {
    pillGradient:
      'linear-gradient(135deg, #0F172A 0%, #1D4ED8 58%, #0891B2 100%)',
    orbGradient:
      'radial-gradient(circle at 30% 30%, #ECFEFF 0%, #22D3EE 52%, #2563EB 100%)',
    orbGlow: '0 0 12px rgba(34, 211, 238, 0.8)',
    iconColor: 'text-slate-950',
    shortTitle: 'Giao Thừa',
  },
  hot: {
    pillGradient:
      'linear-gradient(135deg, #0369A1 0%, #0284C7 55%, #38BDF8 100%)',
    orbGradient:
      'radial-gradient(circle at 30% 30%, #FFFBEB 0%, #FDE047 52%, #F59E0B 100%)',
    orbGlow: '0 0 12px rgba(253, 224, 71, 0.82)',
    iconColor: 'text-amber-950',
    shortTitle: 'Nắng nóng',
  },
  rainy: {
    pillGradient:
      'linear-gradient(135deg, #1E293B 0%, #334155 55%, #475569 100%)',
    orbGradient:
      'radial-gradient(circle at 30% 30%, #FEF3C7 0%, #F59E0B 52%, #B45309 100%)',
    orbGlow: '0 0 12px rgba(245, 158, 11, 0.7)',
    iconColor: 'text-white',
    shortTitle: 'Mưa lạnh',
  },
  cool: {
    pillGradient:
      'linear-gradient(135deg, #065F46 0%, #059669 55%, #10B981 100%)',
    orbGradient:
      'radial-gradient(circle at 30% 30%, #ECFDF5 0%, #6EE7B7 52%, #059669 100%)',
    orbGlow: '0 0 12px rgba(110, 231, 183, 0.75)',
    iconColor: 'text-emerald-950',
    shortTitle: 'Mát mẻ',
  },
};

function ThemeGlyph({
  theme,
  className,
}: {
  theme: WeatherTheme;
  className?: string;
}) {
  switch (theme) {
    case 'christmas':
      return <Snowflake className={className} aria-hidden="true" />;
    case 'tet':
      return <Flower2 className={className} aria-hidden="true" />;
    case 'halloween':
      return <Ghost className={className} aria-hidden="true" />;
    case 'valentine':
      return <Heart className={className} aria-hidden="true" />;
    case 'midautumn':
      return <Moon className={className} aria-hidden="true" />;
    case 'newyear':
      return <PartyPopper className={className} aria-hidden="true" />;
    case 'hot':
      return <Sun className={className} aria-hidden="true" />;
    case 'rainy':
      return <CloudRain className={className} aria-hidden="true" />;
    case 'cool':
      return <CloudSun className={className} aria-hidden="true" />;
  }
}

export function WeatherSkyToggle({
  variant = 'compact',
  className = '',
}: WeatherSkyToggleProps) {
  const {
    theme,
    meta,
    themeMode,
    autoHolidayLabel,
    setTheme,
    resetToAutoTheme,
  } = useWeatherTheme();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeStyle = THEME_PILL_STYLES[theme];

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelectTheme = (nextTheme: WeatherTheme) => {
    setTheme(nextTheme);
    setIsOpen(false);
  };

  const handleResetAuto = () => {
    resetToAutoTheme();
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      {/* Translucent Frosted Glass Pill Trigger */}
      <m.button
        type="button"
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`Chọn chủ đề không gian, hiện tại: ${meta.label}`}
        className={`btn-glass-dark relative inline-flex shrink-0 items-center gap-2 overflow-hidden whitespace-nowrap rounded-full text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
          variant === 'hero'
            ? 'h-11 pl-1.5 pr-3.5 text-sm font-medium'
            : 'h-10 pl-1.5 pr-3 text-xs font-medium sm:text-[13px]'
        }`}
      >
        {/* Mini luminous orb */}
        <span
          style={{
            background: activeStyle.orbGradient,
            boxShadow: activeStyle.orbGlow,
          }}
          className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/50"
        >
          <ThemeGlyph
            theme={theme}
            className={`h-3.5 w-3.5 ${activeStyle.iconColor}`}
          />
        </span>

        {/* Active theme label */}
        <span className="relative z-10 max-w-[110px] truncate whitespace-nowrap sm:max-w-[136px]">
          {activeStyle.shortTitle}
        </span>

        {/* Animated Chevron */}
        <ChevronDown
          className={`relative z-10 h-3.5 w-3.5 shrink-0 text-white/80 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </m.button>

      {/* 3x3 Visual Theme Picker Popover */}
      <AnimatePresence>
        {isOpen && (
          <m.div
            key="theme-picker-popover"
            role="menu"
            aria-label="Chọn 1 trong 9 chủ đề lễ hội và thời tiết"
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 top-[calc(100%+10px)] z-50 w-[312px] origin-top-right overflow-hidden rounded-2xl border border-line-subtle bg-surface/95 p-3 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.35)] backdrop-blur-xl sm:w-[360px]"
          >
            <div className="mb-2.5 flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1.5">
                <Sparkles
                  className="h-3.5 w-3.5 text-brand-strong"
                  aria-hidden="true"
                />
                <span className="font-heading text-xs font-bold uppercase tracking-wider text-ink-primary">
                  9 Chủ đề không gian
                </span>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  themeMode === 'auto'
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                    : 'bg-subtle text-brand-strong'
                }`}
              >
                {themeMode === 'auto' ? 'Đang tự động' : 'Thủ công'}
              </span>
            </div>

            {/* Auto Holiday / Weather Reset Bar */}
            <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-line-subtle bg-subtle/75 px-2.5 py-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-ink-primary">
                  {autoHolidayLabel
                    ? `Dịp lễ hôm nay: ${autoHolidayLabel}`
                    : 'Ngày thường · Đồng bộ thời tiết'}
                </p>
              </div>
              <m.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handleResetAuto}
                aria-pressed={themeMode === 'auto'}
                className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong ${
                  themeMode === 'auto' ? 'btn-glass-accent' : 'btn-glass-light'
                }`}
              >
                <CalendarClock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                <span>Tự động theo ngày lễ</span>
              </m.button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {WEATHER_THEME_ORDER.map((itemId) => {
                const itemMeta = WEATHER_THEMES[itemId];
                const itemStyle = THEME_PILL_STYLES[itemId];
                const isSelected = theme === itemId;

                return (
                  <m.button
                    key={itemId}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    onClick={() => handleSelectTheme(itemId)}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    className={`group relative overflow-hidden rounded-xl text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong ${
                      isSelected
                        ? 'ring-2 ring-brand-strong shadow-mg-card'
                        : 'ring-1 ring-line-subtle hover:ring-brand-strong/60'
                    }`}
                  >
                    <div className="relative aspect-[16/11] w-full overflow-hidden bg-slate-900">
                      <img
                        src={itemMeta.imageSrc}
                        alt={itemMeta.label}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                      <div
                        aria-hidden="true"
                        className={`absolute inset-0 transition-opacity ${
                          isSelected
                            ? 'bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent'
                            : 'bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-slate-950/10 group-hover:via-slate-950/20'
                        }`}
                      />

                      {/* Active Check Badge */}
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-slate-950 shadow-sm"
                        >
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}

                      {/* Icon + Short Title */}
                      <div className="absolute inset-x-1.5 bottom-1.5 flex items-center gap-1">
                        <ThemeGlyph
                          theme={itemId}
                          className="h-3 w-3 shrink-0 text-white/95 drop-shadow"
                        />
                        <span className="truncate text-[11px] font-bold leading-tight text-white drop-shadow">
                          {itemStyle.shortTitle}
                        </span>
                      </div>
                    </div>
                  </m.button>
                );
              })}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
