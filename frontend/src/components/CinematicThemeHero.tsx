import { lazy, Suspense, useCallback } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Satellite,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  useWeatherTheme,
  WEATHER_THEME_ORDER,
  WeatherTheme,
} from '../context/WeatherThemeContext';

const Theme3DCanvas = lazy(() => import('./Theme3DCanvas'));

interface HeroSceneConfig {
  id: WeatherTheme;
  imageAlt: string;
  badgeText: string;
  contextTags: [string, string, string];
  accentGlow: string;
  kenBurnsTo: { scale: number; x: string; y: string };
}

const HERO_SCENES: Record<WeatherTheme, HeroSceneConfig> = {
  christmas: {
    id: 'christmas',
    imageAlt: 'Khung cảnh Giáng Sinh ấm áp ánh đèn vàng lễ hội tại Hà Nội',
    badgeText: '✨ Mùa lễ hội Giáng Sinh',
    contextTags: ['Lẩu & Nướng ấm', 'Cà phê đèn vàng', 'Check-in Phố cổ'],
    accentGlow:
      'radial-gradient(circle, rgba(253, 224, 71, 0.30) 0%, rgba(220, 38, 38, 0.14) 48%, transparent 72%)',
    kenBurnsTo: { scale: 1.08, x: '-1.5%', y: '-1%' },
  },
  tet: {
    id: 'tet',
    imageAlt: 'Không khí Tết Nguyên Đán Hà Nội rực rỡ sắc hoa đào và đèn lồng đỏ',
    badgeText: '🏮 Tết Nguyên Đán Hà Nội',
    contextTags: ['Trà bánh đầu xuân', 'Phố hoa rực rỡ', 'Tụ tập bạn bè'],
    accentGlow:
      'radial-gradient(circle, rgba(251, 146, 60, 0.34) 0%, rgba(220, 38, 38, 0.14) 50%, transparent 72%)',
    kenBurnsTo: { scale: 1.08, x: '1.5%', y: '-1%' },
  },
  halloween: {
    id: 'halloween',
    imageAlt: 'Đêm hội Halloween huyền bí ánh đèn bí ngô và sắc tím đêm thu',
    badgeText: '🎃 Đêm hội Halloween',
    contextTags: ['Cocktail bí ẩn', 'Café decor bí ngô', 'Tụ điểm hóa trang'],
    accentGlow:
      'radial-gradient(circle, rgba(168, 85, 247, 0.34) 0%, rgba(234, 88, 12, 0.16) 50%, transparent 72%)',
    kenBurnsTo: { scale: 1.08, x: '-1.2%', y: '1%' },
  },
  valentine: {
    id: 'valentine',
    imageAlt: 'Không gian Lễ Tình Nhân 14/2 lãng mạn ánh nến và hoa hồng',
    badgeText: '💘 Lễ Tình Nhân 14/2',
    contextTags: ['Bữa tối ánh nến', 'Rooftop ngắm hồ', 'Café cặp đôi'],
    accentGlow:
      'radial-gradient(circle, rgba(244, 63, 94, 0.34) 0%, rgba(251, 113, 133, 0.14) 50%, transparent 72%)',
    kenBurnsTo: { scale: 1.08, x: '1.2%', y: '-0.8%' },
  },
  midautumn: {
    id: 'midautumn',
    imageAlt: 'Đêm Trung Thu trăng rằm sáng tỏ cùng sắc đèn lồng vàng rực rỡ',
    badgeText: '🌕 Đêm hội Trung Thu',
    contextTags: ['Trà sen bánh nướng', 'Phố đèn lồng', 'Ngắm trăng ven hồ'],
    accentGlow:
      'radial-gradient(circle, rgba(251, 191, 36, 0.36) 0%, rgba(180, 83, 9, 0.16) 50%, transparent 72%)',
    kenBurnsTo: { scale: 1.08, x: '-1%', y: '-1.2%' },
  },
  newyear: {
    id: 'newyear',
    imageAlt: 'Bầu trời đêm Giao Thừa rực sáng pháo hoa đón năm mới tại Hà Nội',
    badgeText: '🎆 Giao Thừa & Pháo hoa',
    contextTags: ['Rooftop ngắm pháo hoa', 'Countdown sôi động', 'Quán mở xuyên đêm'],
    accentGlow:
      'radial-gradient(circle, rgba(34, 211, 238, 0.32) 0%, rgba(37, 99, 235, 0.18) 50%, transparent 72%)',
    kenBurnsTo: { scale: 1.08, x: '1.4%', y: '-1%' },
  },
  hot: {
    id: 'hot',
    imageAlt: 'Bầu trời nắng hè rực rỡ với không gian mát mẻ xanh dịu',
    badgeText: '☀️ Nắng hè rực rỡ',
    contextTags: ['Điều hòa mát sâu', 'Trà trái cây lạnh', 'Không gian xanh'],
    accentGlow:
      'radial-gradient(circle, rgba(56, 189, 248, 0.32) 0%, rgba(253, 224, 71, 0.14) 48%, transparent 72%)',
    kenBurnsTo: { scale: 1.08, x: '-1%', y: '1%' },
  },
  rainy: {
    id: 'rainy',
    imageAlt: 'Chiều mưa se lạnh ấm áp ánh đèn quán café Hà Nội',
    badgeText: '☔ Chiều mưa ấm áp',
    contextTags: ['Lẩu nấm nóng hổi', 'Café sách trú mưa', 'Phở & Món ấm'],
    accentGlow:
      'radial-gradient(circle, rgba(245, 158, 11, 0.30) 0%, rgba(148, 163, 184, 0.12) 50%, transparent 72%)',
    kenBurnsTo: { scale: 1.08, x: '1%', y: '1%' },
  },
  cool: {
    id: 'cool',
    imageAlt: 'Chiều thu mát mẻ trong lành ven hồ và quán sân vườn',
    badgeText: '🍃 Chiều thu mát mẻ',
    contextTags: ['Dạo chiều Hồ Tây', 'Café sân vườn', 'Hẹn hò nhẹ nhàng'],
    accentGlow:
      'radial-gradient(circle, rgba(52, 211, 153, 0.30) 0%, rgba(16, 185, 129, 0.12) 50%, transparent 72%)',
    kenBurnsTo: { scale: 1.08, x: '-1.2%', y: '-0.8%' },
  },
};

const NOEL_LIGHTS = [
  { left: '4%', color: '#FDE047', delay: '0s' },
  { left: '12%', color: '#F87171', delay: '0.4s' },
  { left: '20%', color: '#4ADE80', delay: '0.9s' },
  { left: '28%', color: '#FBBF24', delay: '0.2s' },
  { left: '36%', color: '#60A5FA', delay: '0.7s' },
  { left: '44%', color: '#F87171', delay: '1.1s' },
  { left: '52%', color: '#FDE047', delay: '0.3s' },
  { left: '60%', color: '#4ADE80', delay: '0.8s' },
  { left: '68%', color: '#FBBF24', delay: '0.5s' },
  { left: '76%', color: '#F87171', delay: '1.0s' },
  { left: '84%', color: '#60A5FA', delay: '0.2s' },
  { left: '92%', color: '#FDE047', delay: '0.6s' },
];

const HERO_SPARKS = [
  { left: '16%', top: '24%', size: 4, delay: '0s' },
  { left: '34%', top: '16%', size: 5, delay: '0.7s' },
  { left: '54%', top: '26%', size: 3, delay: '1.3s' },
  { left: '72%', top: '18%', size: 5, delay: '0.4s' },
  { left: '86%', top: '32%', size: 4, delay: '1.0s' },
];

interface CinematicThemeHeroProps {
  onOpenQuickPick: () => void;
  quickPickDisabled?: boolean;
}

export function CinematicThemeHero({
  onOpenQuickPick,
  quickPickDisabled = false,
}: CinematicThemeHeroProps) {
  const { user, isAuthenticated } = useAuth();
  const { theme, meta, setTheme } = useWeatherTheme();
  const prefersReducedMotion = useReducedMotion();

  const activeScene = HERO_SCENES[theme];

  const goToRelativeScene = useCallback(
    (delta: number) => {
      const currentIdx = WEATHER_THEME_ORDER.indexOf(theme);
      const nextIdx =
        (currentIdx + delta + WEATHER_THEME_ORDER.length) %
        WEATHER_THEME_ORDER.length;
      setTheme(WEATHER_THEME_ORDER[nextIdx]);
    },
    [setTheme, theme]
  );

  return (
    <section
      aria-label="Không gian chủ đề và khám phá nhanh MoodGo"
      className="relative -mt-16 flex min-h-[100svh] w-full flex-col justify-center overflow-hidden bg-slate-950 pt-16 text-white"
    >
      {/* 1. FULL-BLEED CINEMATIC PHOTO BACKDROP (0.8s CROSSFADE + GPU KEN BURNS 1.0 -> 1.08) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <AnimatePresence initial={false}>
          <m.div
            key={activeScene.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
          >
            <m.img
              src={meta.imageSrc}
              alt={activeScene.imageAlt}
              loading="eager"
              decoding="async"
              initial={{ scale: 1.0, x: '0%', y: '0%' }}
              animate={
                prefersReducedMotion
                  ? { scale: 1, x: '0%', y: '0%' }
                  : activeScene.kenBurnsTo
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 9.5, ease: 'linear' }
              }
              className="h-full w-full object-cover object-center saturate-[1.12] contrast-[1.04] will-change-transform"
            />
          </m.div>
        </AnimatePresence>

        {/* Cinematic horizontal & vertical scrims: vivid right-side theme photo + crisp left-side text */}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/75 via-slate-950/28 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-slate-950/20" />

        {/* Subtle theme-tinted ambient light orb */}
        <div
          className="absolute -right-24 -top-24 h-96 w-96 rounded-full blur-3xl transition-opacity duration-700"
          style={{ background: activeScene.accentGlow }}
        />

        {/* Subtle floating light particles */}
        {!prefersReducedMotion && (
          <div className="absolute inset-0 overflow-hidden">
            {HERO_SPARKS.map((spark, index) => (
              <span
                key={`${theme}-spark-${index}`}
                className="moodgo-twinkle absolute rounded-full bg-white/75"
                style={{
                  left: spark.left,
                  top: spark.top,
                  width: `${spark.size}px`,
                  height: `${spark.size}px`,
                  animationDelay: spark.delay,
                  boxShadow:
                    theme === 'christmas' ||
                    theme === 'tet' ||
                    theme === 'midautumn'
                      ? '0 0 12px rgba(253, 224, 71, 0.9)'
                      : '0 0 10px rgba(255, 255, 255, 0.75)',
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* 1B. INTERACTIVE 3D WEBGL LAYER (LAZY-LOADED, 60FPS, POINTER-EVENTS-NONE) */}
      {!prefersReducedMotion && (
        <Suspense fallback={null}>
          <Theme3DCanvas theme={theme} className="z-[5]" />
        </Suspense>
      )}

      {/* 2. CHRISTMAS STRING LIGHTS ALONG TOP EDGE (ONLY FOR CHRISTMAS) */}
      {theme === 'christmas' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-16 z-20 h-9 overflow-hidden"
        >
          <svg
            viewBox="0 0 1200 32"
            preserveAspectRatio="none"
            className="h-6 w-full text-white/30"
            fill="none"
          >
            <path
              d="M0 4 Q150 26 300 6 T600 8 T900 8 T1200 6"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
          {NOEL_LIGHTS.map((bulb, idx) => (
            <span
              key={idx}
              className="moodgo-twinkle absolute top-2.5 h-2.5 w-2.5 rounded-full"
              style={{
                left: bulb.left,
                backgroundColor: bulb.color,
                boxShadow: `0 0 12px ${bulb.color}`,
                animationDelay: bulb.delay,
              }}
            />
          ))}
        </div>
      )}

      {/* 3. MINIMAL EDGE GLASS ARROWS (LEFT & RIGHT) */}
      <m.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => goToRelativeScene(-1)}
        aria-label="Chuyển về chủ đề trước"
        title="Chủ đề trước"
        className="btn-glass-dark absolute left-3 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full sm:inline-flex lg:left-6 lg:h-12 lg:w-12"
      >
        <ChevronLeft className="h-5 w-5 lg:h-6 lg:w-6" strokeWidth={1.6} aria-hidden="true" />
      </m.button>

      <m.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => goToRelativeScene(1)}
        aria-label="Chuyển sang chủ đề tiếp theo"
        title="Chủ đề tiếp theo"
        className="btn-glass-dark absolute right-3 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full sm:inline-flex lg:right-6 lg:h-12 lg:w-12"
      >
        <ChevronRight className="h-5 w-5 lg:h-6 lg:w-6" strokeWidth={1.6} aria-hidden="true" />
      </m.button>

      {/* 4. MAIN CINEMA CONTENT — FULL-BLEED WIDE ALIGNMENT */}
      <div className="relative z-10 flex w-full flex-1 flex-col justify-center px-5 py-16 sm:px-8 lg:px-14">
        <div className="max-w-2xl sm:pl-12 lg:pl-10">
          {/* Location + Greeting Meta Row */}
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/45 px-3 py-1 font-mono text-xs font-semibold tracking-wide text-white/90 backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              Hà Nội · {meta.temperatureC}°C
            </span>
            {isAuthenticated && user && (
              <span className="inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-md">
                Chào {user.fullName}
              </span>
            )}
          </div>

          {/* Animated Scene Copy */}
          <AnimatePresence mode="wait">
            <m.div
              key={theme}
              initial={
                prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18 }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={
                prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -14 }
              }
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-4"
            >
              {/* Refined Translucent Theme Label */}
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-medium tracking-wide text-white/95 backdrop-blur-xl sm:text-sm">
                {activeScene.badgeText}
              </span>

              {/* Hero Heading & Subtitle */}
              <div className="space-y-3">
                <h1 className="font-heading text-4xl font-bold leading-[1.08] tracking-tight text-white drop-shadow-[0_4px_24px_rgba(15,23,42,0.65)] sm:text-5xl lg:text-6xl">
                  {meta.heroTitle}
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-slate-100/90 sm:text-lg">
                  {meta.heroSubtitle}
                </p>
              </div>

              {/* 3 Context Pill Tags */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {activeScene.contextTags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center rounded-full border border-white/25 bg-slate-950/35 px-3.5 py-1.5 text-xs font-medium text-white/95 backdrop-blur-md sm:text-sm"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </m.div>
          </AnimatePresence>

          {/* 2 Translucent Frosted Glass CTAs */}
          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <m.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
              <Link
                to="/explore"
                className="btn-glass-dark-strong inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-full px-6 py-3 text-sm font-semibold tracking-tight sm:px-7 sm:text-[15px]"
              >
                <Satellite
                  className="h-4 w-4 text-white/90 sm:h-[18px] sm:w-[18px]"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span>Khám phá bản đồ vệ tinh</span>
                <ArrowRight className="h-4 w-4 text-white/80" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </m.div>

            <m.button
              type="button"
              onClick={onOpenQuickPick}
              disabled={quickPickDisabled}
              whileHover={quickPickDisabled ? undefined : { y: -2 }}
              whileTap={quickPickDisabled ? undefined : { scale: 0.97 }}
              className="btn-glass-dark inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-medium tracking-tight disabled:cursor-not-allowed disabled:opacity-50 sm:px-7 sm:text-[15px]"
            >
              <Zap
                className="h-4 w-4 text-amber-200"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Chốt nhanh 30 giây</span>
            </m.button>
          </div>
        </div>
      </div>

      {/* Seamless Editorial Bottom Blend directly into Theme Canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-32"
        style={{
          background:
            'linear-gradient(to top, var(--bg-canvas) 0%, color-mix(in srgb, var(--bg-canvas) 62%, transparent) 46%, transparent 100%)',
        }}
      />
    </section>
  );
}
