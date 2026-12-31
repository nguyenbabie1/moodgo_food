import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, m, Variants } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  Plus,
  RefreshCw,
  RotateCcw,
  Satellite,
  SlidersHorizontal,
  WifiOff,
} from 'lucide-react';
import { PlaceItem } from '../../api/places';
import {
  getRecommendationsApi,
  mapRecommendedDtoToPlaceItem,
} from '../../api/recommendations';
import { BudgetSlider } from '../../components/BudgetSlider';
import { CinematicThemeHero } from '../../components/CinematicThemeHero';
import { MoodPicker } from '../../components/MoodPicker';
import { PlaceCard, PlaceCardSkeleton } from '../../components/PlaceCard';
import { PlaceSearchBar } from '../../components/PlaceSearchBar';
import {
  QuickPickButton,
  QuickPickModal,
  QuickPickRequestContext,
} from '../../components/QuickPickModal';
import { SuggestPlaceModal } from '../../components/SuggestPlaceModal';
import { WeatherBanner } from '../../components/WeatherBanner';
import { useWeatherTheme } from '../../context/WeatherThemeContext';
import {
  calculateDistanceKm,
  getEstimatedPerPerson,
  MoodId,
  PlaceCategory,
  SAMPLE_PLACES,
} from '../../data/samplePlaces';
import { useGeolocation } from '../../hooks/useGeolocation';
import { sanitizeExternalUrl } from '../../utils/url';

type CategoryFilter = 'ALL' | PlaceCategory;
type RadiusOptionKm = 1 | 3 | 5 | 10;

const RADIUS_OPTIONS: RadiusOptionKm[] = [1, 3, 5, 10];
const TOP_VISIBLE_LIMIT = 6;
const RECOMMENDATION_FETCH_LIMIT = 12;

const CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'FOOD', label: 'Quán ăn' },
  { id: 'DRINK', label: 'Cà phê' },
  { id: 'SCENIC', label: 'Cảnh đẹp' },
];

const FEED_CONTAINER_VARIANTS: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.032,
    },
  },
};

export function HomePage() {
  const { theme, meta } = useWeatherTheme();
  const geolocation = useGeolocation();

  const [selectedMood, setSelectedMood] = useState<MoodId | null>(null);
  const [maxBudget, setMaxBudget] = useState<number>(250000);
  const [radiusKm, setRadiusKm] = useState<RadiusOptionKm>(3);
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>('ALL');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [isQuickPickOpen, setIsQuickPickOpen] = useState(false);
  const [isSuggestOpen, setIsSuggestOpen] = useState(false);
  const [showAllPlaces, setShowAllPlaces] = useState(false);

  const roundedLat = Number(geolocation.coords.lat.toFixed(4));
  const roundedLng = Number(geolocation.coords.lng.toFixed(4));
  const effectiveMaxBudget = maxBudget < 600000 ? maxBudget : undefined;
  const effectiveCategory =
    selectedCategory === 'ALL' ? undefined : selectedCategory;

  const recommendationsQuery = useQuery({
    queryKey: [
      'recommendations',
      roundedLat,
      roundedLng,
      selectedMood,
      effectiveMaxBudget ?? null,
      radiusKm,
      effectiveCategory ?? null,
    ],
    queryFn: () =>
      getRecommendationsApi({
        lat: geolocation.coords.lat,
        lng: geolocation.coords.lng,
        mood: selectedMood ?? undefined,
        maxBudget: effectiveMaxBudget,
        radiusKm,
        category: effectiveCategory,
        limit: RECOMMENDATION_FETCH_LIMIT,
      }),
    staleTime: 60 * 1000,
    retry: 1,
  });

  const isOfflineFallback = recommendationsQuery.isError;
  const isLiveData = recommendationsQuery.isSuccess;
  const apiFallback = recommendationsQuery.isSuccess
    ? recommendationsQuery.data.fallback
    : null;

  const displayItems = useMemo(() => {
    if (recommendationsQuery.isSuccess) {
      return recommendationsQuery.data.items.map((dto) => {
        const place = mapRecommendedDtoToPlaceItem(dto);
        const distanceKm =
          typeof place.distanceKm === 'number'
            ? place.distanceKm
            : calculateDistanceKm(geolocation.coords, {
                lat: place.lat,
                lng: place.lng,
              });
        return { place, distanceKm };
      });
    }

    if (recommendationsQuery.isError) {
      return SAMPLE_PLACES.map((sample) => {
        const place: PlaceItem = { ...sample, source: 'sample' };
        const distanceKm = calculateDistanceKm(geolocation.coords, {
          lat: place.lat,
          lng: place.lng,
        });
        const estimated = getEstimatedPerPerson(place.price);
        const weatherMatch = meta.isFestive
          ? place.weatherThemes.includes('rainy') ||
            place.weatherThemes.includes('cool')
          : place.weatherThemes.includes(theme);
        return { place, distanceKm, estimated, weatherMatch };
      })
        .filter(({ place, distanceKm, estimated }) => {
          if (distanceKm > radiusKm) return false;
          if (
            selectedCategory !== 'ALL' &&
            place.category !== selectedCategory
          ) {
            return false;
          }
          if (selectedMood && !place.moods.includes(selectedMood)) {
            return false;
          }
          if (maxBudget < 600000 && estimated > maxBudget) {
            return false;
          }
          return true;
        })
        .sort((a, b) => {
          if (a.weatherMatch !== b.weatherMatch) {
            return a.weatherMatch ? -1 : 1;
          }
          return a.distanceKm - b.distanceKm;
        })
        .map(({ place, distanceKm }) => ({ place, distanceKm }));
    }

    return [];
  }, [
    geolocation.coords,
    maxBudget,
    meta.isFestive,
    radiusKm,
    recommendationsQuery.data,
    recommendationsQuery.isError,
    recommendationsQuery.isSuccess,
    selectedCategory,
    selectedMood,
    theme,
  ]);

  const visibleItems = useMemo(
    () =>
      showAllPlaces ? displayItems : displayItems.slice(0, TOP_VISIBLE_LIMIT),
    [displayItems, showAllPlaces]
  );

  const hiddenCount = Math.max(0, displayItems.length - TOP_VISIBLE_LIMIT);

  const quickPickRequestContext = useMemo<QuickPickRequestContext>(
    () => ({
      lat: geolocation.coords.lat,
      lng: geolocation.coords.lng,
      mood: selectedMood ?? undefined,
      maxBudget: effectiveMaxBudget,
      radiusKm,
      category: effectiveCategory,
    }),
    [
      effectiveCategory,
      effectiveMaxBudget,
      geolocation.coords.lat,
      geolocation.coords.lng,
      radiusKm,
      selectedMood,
    ]
  );

  const handleSelectMood = (mood: MoodId | null) => {
    setSelectedMood(mood);
    setShowAllPlaces(false);
    setSelectedPlaceId(null);
  };

  const handleChangeBudget = (budget: number) => {
    setMaxBudget(budget);
    setShowAllPlaces(false);
  };

  const handleChangeCategory = (category: CategoryFilter) => {
    setSelectedCategory(category);
    setShowAllPlaces(false);
    setSelectedPlaceId(null);
  };

  const handleChangeRadius = (km: RadiusOptionKm) => {
    setRadiusKm(km);
    setShowAllPlaces(false);
    setSelectedPlaceId(null);
  };

  const handleResetFilters = () => {
    setSelectedMood(null);
    setSelectedCategory('ALL');
    setMaxBudget(600000);
    setRadiusKm(10);
    setShowAllPlaces(false);
    setSelectedPlaceId(null);
  };

  const validApiFallbackSuggestions = useMemo(() => {
    if (!apiFallback?.suggestions) return [];
    return apiFallback.suggestions
      .map((suggestion) => ({
        ...suggestion,
        safeUrl: sanitizeExternalUrl(suggestion.googleMapsSearchUrl),
      }))
      .filter((item): item is typeof item & { safeUrl: string } =>
        Boolean(item.safeUrl)
      );
  }, [apiFallback]);

  const genericFallbackGoogleMapsUrl = sanitizeExternalUrl(
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      selectedCategory === 'FOOD'
        ? 'quán ăn ngon gần đây'
        : selectedCategory === 'DRINK'
          ? 'quán cà phê gần đây'
          : selectedCategory === 'SCENIC'
            ? 'địa điểm dạo chơi Hà Nội'
            : 'ăn uống vui chơi gần đây'
    )}&center=${geolocation.coords.lat},${geolocation.coords.lng}`
  );

  const isQuickPickDisabled =
    recommendationsQuery.isLoading ||
    (isOfflineFallback && displayItems.length === 0);

  return (
    <div className="w-full">
      {/* 1. FULL-BLEED EDGE-TO-EDGE CINEMATIC HERO CAROUSEL */}
      <CinematicThemeHero
        onOpenQuickPick={() => setIsQuickPickOpen(true)}
        quickPickDisabled={isQuickPickDisabled}
      />

      {/* 2. FULL-BLEED CONTENT CONTAINER BELOW HERO */}
      <div
        id="home-recommendations"
        className="w-full space-y-8 px-4 py-8 sm:px-6 lg:px-10"
      >
        {/* UNIFIED EDITORIAL FROSTED GLASS CONTROL DOCK */}
        <m.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.08 }}
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          className="divide-y divide-white/10 overflow-hidden rounded-3xl border border-line-subtle bg-surface text-ink-primary shadow-mg-card backdrop-blur-2xl"
        >
          {/* Section A: Live Weather & GPS Context */}
          <WeatherBanner geo={geolocation} />

          {/* Section A2: Direct Google Maps-style Place Search Bar */}
          <PlaceSearchBar
            coords={geolocation.coords}
            locationLabel={geolocation.locationLabel}
          />

          {/* Section B: Mood + Budget + Radius */}
          <div className="grid grid-cols-1 divide-y divide-white/10 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="p-5 sm:p-6 lg:col-span-7">
              <MoodPicker
                selectedMood={selectedMood}
                onSelectMood={handleSelectMood}
                disabled={isQuickPickOpen}
              />
            </div>

            <div className="divide-y divide-white/10 lg:col-span-5">
              <div className="p-5 sm:p-6">
                <BudgetSlider
                  value={maxBudget}
                  onChange={handleChangeBudget}
                  disabled={isQuickPickOpen}
                />
              </div>

              {/* Inline Radius Selector */}
              <section
                aria-label="Chọn bán kính tìm kiếm"
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6"
              >
                <span className="font-heading text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Bán kính
                </span>

                <div
                  role="radiogroup"
                  aria-label="Bán kính tìm kiếm quanh vị trí hiện tại"
                  className="flex items-center gap-1.5"
                >
                  {RADIUS_OPTIONS.map((km) => {
                    const isSelected = radiusKm === km;
                    return (
                      <button
                        key={km}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={isQuickPickOpen}
                        onClick={() => handleChangeRadius(km)}
                        className={`relative min-h-[34px] rounded-full px-3 font-mono text-xs tabular-nums transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${
                          isSelected
                            ? 'font-semibold text-brand-strong'
                            : 'btn-glass-light font-medium text-ink-secondary hover:text-ink-primary'
                        }`}
                      >
                        {isSelected && (
                          <m.span
                            layoutId="home-radius-pill"
                            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                            className="btn-glass-accent absolute inset-0 -z-10 rounded-full"
                          />
                        )}
                        <span className="relative z-10">{km} km</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>

          {/* Section C: Category Filter Tabs + Calm Result Count */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
            <div
              role="tablist"
              aria-label="Lọc theo loại hình địa điểm"
              className="flex flex-wrap items-center gap-1.5"
            >
              {CATEGORY_TABS.map((tab) => {
                const active = selectedCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleChangeCategory(tab.id)}
                    className={`relative min-h-[38px] rounded-full px-4 text-xs transition-colors duration-200 sm:text-[13px] ${
                      active
                        ? 'font-semibold text-brand-strong'
                        : 'btn-glass-light font-medium text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    {active && (
                      <m.span
                        layoutId="home-category-pill"
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="btn-glass-accent absolute inset-0 -z-10 rounded-full"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {isOfflineFallback && (
                <button
                  type="button"
                  onClick={() => recommendationsQuery.refetch()}
                  title="Không kết nối được backend. Bấm để thử tải lại gợi ý thực tế."
                  className="btn-glass-light inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 text-[11px] font-medium text-status-warning"
                >
                  <WifiOff className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                  Xem trước offline
                  <RefreshCw className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                </button>
              )}

              <span className="text-xs text-ink-muted">
                <strong className="font-mono font-semibold text-ink-primary tabular-nums">
                  {displayItems.length}
                </strong>{' '}
                địa điểm phù hợp
              </span>

              <m.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setIsSuggestOpen(true)}
                className="btn-glass-light inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-ink-primary"
              >
                <Plus className="h-3.5 w-3.5 text-brand-strong" strokeWidth={2} aria-hidden="true" />
                <span>Đóng góp quán</span>
              </m.button>
            </div>
          </div>
        </m.div>

      {/* 5. RECOMMENDED PLACE CARDS (3 columns XL / 2 columns Tablet / 1 column Mobile) */}
      <section aria-label="Danh sách địa điểm gợi ý" className="space-y-5">
        <AnimatePresence mode="wait" initial={false}>
        {recommendationsQuery.isLoading ? (
          <m.div
            key="results-loading"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3"
          >
            <PlaceCardSkeleton />
            <PlaceCardSkeleton />
            <PlaceCardSkeleton />
            <PlaceCardSkeleton />
            <PlaceCardSkeleton />
            <PlaceCardSkeleton />
          </m.div>
        ) : visibleItems.length > 0 ? (
          <m.div
            key={`results-grid-${selectedCategory}-${selectedMood ?? 'all'}-${radiusKm}-${isLiveData ? 'live' : 'offline'}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            <m.div
              variants={FEED_CONTAINER_VARIANTS}
              initial="hidden"
              animate="visible"
              className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3"
            >
              {visibleItems.map(({ place, distanceKm }) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  distanceKm={distanceKm}
                  matchPercent={place.matchPercent}
                  isSelected={selectedPlaceId === place.id}
                  onSelect={setSelectedPlaceId}
                />
              ))}
            </m.div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {hiddenCount > 0 && (
                <m.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setShowAllPlaces((prev) => !prev)}
                  className="btn-glass-light inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-5 text-sm font-medium"
                >
                  {showAllPlaces ? (
                    <>
                      <span>Thu gọn về Top {TOP_VISIBLE_LIMIT}</span>
                      <ChevronUp className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <span>Xem thêm {hiddenCount} địa điểm</span>
                      <ChevronDown className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    </>
                  )}
                </m.button>
              )}

              <Link
                to="/explore"
                className="btn-glass-accent inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold"
              >
                <Satellite className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                <span>Xem tất cả trên bản đồ vệ tinh</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </m.div>
        ) : (
          /* Smart Google Maps Fallback Card */
          <m.div
            key={`results-empty-${selectedCategory}-${selectedMood ?? 'all'}-${radiusKm}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-3xl border border-line-subtle bg-surface p-7 text-center text-ink-primary shadow-mg-card backdrop-blur-2xl"
          >
            <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-brand-strong">
              {apiFallback ? (
                <Compass className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <SlidersHorizontal className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              )}
            </span>

            <h2 className="font-heading text-lg font-semibold text-ink-primary">
              {apiFallback
                ? 'Khám phá nhanh qua Google Maps'
                : `Chưa có địa điểm nào trong bán kính ${radiusKm} km`}
            </h2>

            <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">
              {apiFallback?.message ||
                'Thử tăng bán kính tìm kiếm, nới rộng ngân sách hoặc mở ngay Google Maps để tìm thêm quanh vị trí của bạn.'}
            </p>

            {validApiFallbackSuggestions.length > 0 && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {validApiFallbackSuggestions.map((suggestion) => (
                  <a
                    key={`${suggestion.keyword}-${suggestion.label}`}
                    href={suggestion.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-glass-accent inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold"
                  >
                    <Compass className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    <span>{suggestion.label}</span>
                    <ExternalLink
                      className="h-3.5 w-3.5 shrink-0"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  </a>
                ))}
              </div>
            )}

            <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn-glass-light inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full px-5 text-sm font-medium"
              >
                <RotateCcw className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                Nới rộng bộ lọc
              </button>

              {validApiFallbackSuggestions.length === 0 &&
                genericFallbackGoogleMapsUrl && (
                  <a
                    href={genericFallbackGoogleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-glass-accent inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold"
                  >
                    <Compass className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    <span>Tìm trên Google Maps</span>
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  </a>
                )}
            </div>
          </m.div>
        )}
        </AnimatePresence>
      </section>
      </div>

      {/* Mobile Sticky Floating QuickPick CTA (above Bottom Navigation Bar) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[76px] z-20 flex justify-center px-4 sm:hidden">
        <QuickPickButton
          onClick={() => setIsQuickPickOpen(true)}
          disabled={isQuickPickDisabled}
          className="pointer-events-auto"
        />
      </div>

      {/* QuickPick 30-Second Modal */}
      <QuickPickModal
        isOpen={isQuickPickOpen}
        onClose={() => setIsQuickPickOpen(false)}
        requestContext={quickPickRequestContext}
        fallbackCandidates={displayItems}
      />

      {/* Community Suggest Place Modal */}
      <SuggestPlaceModal
        isOpen={isSuggestOpen}
        onClose={() => setIsSuggestOpen(false)}
        initialCoords={geolocation.coords}
      />
    </div>
  );
}
