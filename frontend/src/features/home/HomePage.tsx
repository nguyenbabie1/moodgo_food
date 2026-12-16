import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { m, Variants } from 'framer-motion';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  List,
  Map as MapIcon,
  Radar,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { PlaceItem } from '../../api/places';
import {
  getRecommendationsApi,
  mapRecommendedDtoToPlaceItem,
} from '../../api/recommendations';
import { BudgetSlider } from '../../components/BudgetSlider';
import { GpsMap } from '../../components/GpsMap';
import { MoodPicker } from '../../components/MoodPicker';
import { SPRING_PILL } from '../../components/PageTransition';
import { PlaceCard, PlaceCardSkeleton } from '../../components/PlaceCard';
import {
  QuickPickButton,
  QuickPickModal,
  QuickPickRequestContext,
} from '../../components/QuickPickModal';
import { WeatherBanner } from '../../components/WeatherBanner';
import { useAuth } from '../../context/AuthContext';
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
type MobileViewMode = 'list' | 'map';
type RadiusOptionKm = 1 | 3 | 5 | 10;

const RADIUS_OPTIONS: RadiusOptionKm[] = [1, 3, 5, 10];
const TOP_VISIBLE_LIMIT = 5;
const RECOMMENDATION_FETCH_LIMIT = 12;

const CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'FOOD', label: 'Ăn' },
  { id: 'DRINK', label: 'Uống' },
  { id: 'SCENIC', label: 'Cảnh đẹp' },
];

const FEED_CONTAINER_VARIANTS: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.055,
    },
  },
};

export function HomePage() {
  const { user, isAuthenticated } = useAuth();
  const { theme } = useWeatherTheme();
  const geolocation = useGeolocation();

  const [selectedMood, setSelectedMood] = useState<MoodId | null>(null);
  const [maxBudget, setMaxBudget] = useState<number>(250000);
  const [radiusKm, setRadiusKm] = useState<RadiusOptionKm>(3);
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>('ALL');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<MobileViewMode>('list');
  const [isQuickPickOpen, setIsQuickPickOpen] = useState(false);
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
        const weatherMatch = place.weatherThemes.includes(theme);
        return { place, distanceKm, estimated, weatherMatch };
      })
        .filter(({ place, distanceKm, estimated }) => {
          if (distanceKm > radiusKm) return false;
          if (selectedCategory !== 'ALL' && place.category !== selectedCategory) {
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

  const mapPlaces = useMemo(
    () =>
      displayItems.map((item) => ({
        ...item.place,
        distanceKm: item.distanceKm,
      })),
    [displayItems]
  );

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

  const radiusMeters = radiusKm * 1000;
  const isQuickPickDisabled =
    recommendationsQuery.isLoading ||
    (isOfflineFallback && displayItems.length === 0);

  return (
    <div className="space-y-4">
      {/* Desktop Split-View / Mobile Single-Column Container */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* LEFT COLUMN: Controls + Feed */}
        <div className="w-full space-y-5 lg:w-[500px] lg:shrink-0 xl:w-[540px]">
          {/* Hero Greeting */}
          <div className="space-y-1">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-ink-primary sm:text-[28px] sm:leading-tight">
              {isAuthenticated && user
                ? `Chào ${user.fullName}, hôm nay đi đâu?`
                : 'Hôm nay ăn gì, uống gì, đi đâu?'}
            </h1>
            <p className="text-sm text-ink-secondary">
              Chạm chọn tâm trạng, ngân sách & bán kính — MoodGo gợi ý chuẩn gu theo thời tiết Hà Nội.
            </p>
          </div>

          {/* 1. Weather Banner */}
          <WeatherBanner geo={geolocation} />

          {/* 2. Mood Picker (7 chips) */}
          <MoodPicker
            selectedMood={selectedMood}
            onSelectMood={handleSelectMood}
            disabled={isQuickPickOpen}
          />

          {/* 3. Budget Slider */}
          <BudgetSlider
            value={maxBudget}
            onChange={handleChangeBudget}
            disabled={isQuickPickOpen}
          />

          {/* 4. Radius Selector (1 km / 3 km / 5 km / 10 km) */}
          <section
            aria-label="Chọn bán kính tìm kiếm"
            className="theme-transition rounded-2xl border border-line-subtle bg-surface p-4 shadow-mg-sm"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-heading text-sm font-bold text-ink-primary">
                <Radar
                  className="h-4 w-4 text-brand-strong"
                  aria-hidden="true"
                />
                Bán kính tìm kiếm
              </span>
              <span className="font-mono text-xs font-semibold text-brand-strong tabular-nums">
                Trong vòng {radiusKm} km
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Bán kính tìm kiếm quanh vị trí hiện tại"
              className="grid grid-cols-4 gap-2"
            >
              {RADIUS_OPTIONS.map((km) => {
                const isSelected = radiusKm === km;
                return (
                  <m.button
                    key={km}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isQuickPickOpen}
                    whileTap={isQuickPickOpen ? undefined : { scale: 0.96 }}
                    onClick={() => handleChangeRadius(km)}
                    className={`relative min-h-[44px] rounded-xl border font-mono text-sm font-semibold tabular-nums transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
                      isSelected
                        ? 'border-brand-strong text-white'
                        : 'border-line-subtle bg-subtle/60 text-ink-secondary hover:border-line-strong hover:text-ink-primary'
                    }`}
                  >
                    {isSelected && (
                      <m.span
                        layoutId="radius-active-pill"
                        transition={SPRING_PILL}
                        className="absolute inset-0 rounded-xl bg-brand-strong shadow-mg-sm"
                      />
                    )}
                    <span className="relative z-10">{km} km</span>
                  </m.button>
                );
              })}
            </div>
          </section>

          {/* 5. QuickPick CTA (Inline on Desktop/Tablet) + Data Source Badge + Category Filter Row */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="hidden sm:block">
                <QuickPickButton
                  onClick={() => setIsQuickPickOpen(true)}
                  disabled={isQuickPickDisabled}
                  className="w-full sm:w-auto"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isLiveData && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Gợi ý chuẩn ngữ cảnh
                  </span>
                )}
                {isOfflineFallback && (
                  <button
                    type="button"
                    onClick={() => recommendationsQuery.refetch()}
                    title="Không kết nối được backend. Bấm để thử tải lại gợi ý thực tế."
                    className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 transition-colors hover:bg-amber-100"
                  >
                    <WifiOff className="h-3 w-3" aria-hidden="true" />
                    Chế độ xem trước offline
                    <RefreshCw className="ml-0.5 h-3 w-3" aria-hidden="true" />
                  </button>
                )}

                <span className="text-xs font-medium text-ink-muted">
                  Tìm thấy{' '}
                  <strong className="font-mono text-ink-primary tabular-nums">
                    {displayItems.length}
                  </strong>{' '}
                  địa điểm
                </span>
              </div>
            </div>

            {/* Category Pills + Mobile List/Map Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="Lọc theo loại hình địa điểm"
                className="flex flex-wrap items-center gap-1.5"
              >
                {CATEGORY_TABS.map((tab) => {
                  const active = selectedCategory === tab.id;
                  return (
                    <m.button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => handleChangeCategory(tab.id)}
                      className={`relative min-h-[44px] rounded-full border px-4 text-xs font-semibold transition-colors duration-150 sm:min-h-[40px] sm:text-sm ${
                        active
                          ? 'border-brand-strong text-white'
                          : 'border-line-subtle bg-surface text-ink-secondary hover:border-line-strong hover:text-ink-primary'
                      }`}
                    >
                      {active && (
                        <m.span
                          layoutId="category-active-pill"
                          transition={SPRING_PILL}
                          className="absolute inset-0 rounded-full bg-brand-strong shadow-mg-sm"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </m.button>
                  );
                })}
              </div>

              {/* Mobile / Tablet List vs Map Segmented Toggle (hidden on lg where Split-View is active) */}
              <div
                role="group"
                aria-label="Chuyển chế độ danh sách và bản đồ"
                className="inline-flex rounded-full border border-line-subtle bg-surface p-1 shadow-mg-sm lg:hidden"
              >
                <m.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setMobileView('list')}
                  aria-pressed={mobileView === 'list'}
                  className={`relative inline-flex min-h-[38px] items-center rounded-full px-3 text-xs font-semibold transition-colors ${
                    mobileView === 'list'
                      ? 'text-white'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {mobileView === 'list' && (
                    <m.span
                      layoutId="mobile-view-pill"
                      transition={SPRING_PILL}
                      className="absolute inset-0 rounded-full bg-brand-strong shadow-mg-sm"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                    Danh sách
                  </span>
                </m.button>
                <m.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setMobileView('map')}
                  aria-pressed={mobileView === 'map'}
                  className={`relative inline-flex min-h-[38px] items-center rounded-full px-3 text-xs font-semibold transition-colors ${
                    mobileView === 'map'
                      ? 'text-white'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {mobileView === 'map' && (
                    <m.span
                      layoutId="mobile-view-pill"
                      transition={SPRING_PILL}
                      className="absolute inset-0 rounded-full bg-brand-strong shadow-mg-sm"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    Bản đồ
                  </span>
                </m.button>
              </div>
            </div>
          </div>

          {/* Mobile/Tablet Map View when toggled */}
          {mobileView === 'map' && (
            <div className="lg:hidden">
              <GpsMap
                geolocation={geolocation}
                places={mapPlaces}
                selectedPlaceId={selectedPlaceId}
                onSelectPlace={setSelectedPlaceId}
                radiusMeters={radiusMeters}
                variant="embedded"
                heightClassName="h-[420px]"
              />
            </div>
          )}

          {/* Place Cards Feed (always visible on lg+, toggled on mobile) */}
          <section
            aria-label="Danh sách địa điểm gợi ý"
            className={`space-y-4 ${mobileView === 'map' ? 'hidden lg:block' : 'block'}`}
          >
            {recommendationsQuery.isLoading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-1">
                <PlaceCardSkeleton />
                <PlaceCardSkeleton />
                <PlaceCardSkeleton />
              </div>
            ) : visibleItems.length > 0 ? (
              <div className="space-y-4">
                <m.div
                  key={`${selectedCategory}-${selectedMood ?? 'all'}-${radiusKm}-${isLiveData ? 'live' : 'offline'}`}
                  variants={FEED_CONTAINER_VARIANTS}
                  initial="hidden"
                  animate="visible"
                  className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-1"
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

                {hiddenCount > 0 && (
                  <div className="flex justify-center pt-1">
                    <m.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setShowAllPlaces((prev) => !prev)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-line-subtle bg-surface px-5 text-sm font-semibold text-ink-primary shadow-mg-sm transition-colors duration-150 hover:border-line-strong hover:bg-subtle"
                    >
                      {showAllPlaces ? (
                        <>
                          <span>Thu gọn về Top {TOP_VISIBLE_LIMIT}</span>
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          <span>Xem thêm {hiddenCount} địa điểm</span>
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        </>
                      )}
                    </m.button>
                  </div>
                )}
              </div>
            ) : (
              /* Smart Google Maps Fallback Card (never blank screen!) */
              <div className="rounded-2xl border border-line-subtle bg-surface p-6 text-center shadow-mg-card">
                <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-subtle text-brand-strong">
                  {apiFallback ? (
                    <Compass className="h-6 w-6" aria-hidden="true" />
                  ) : (
                    <SlidersHorizontal className="h-6 w-6" aria-hidden="true" />
                  )}
                </span>

                <h3 className="font-heading text-lg font-bold text-ink-primary">
                  {apiFallback
                    ? 'Khám phá nhanh qua Google Maps'
                    : `Chưa có địa điểm nào trong bán kính ${radiusKm} km`}
                </h3>

                <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">
                  {apiFallback?.message ||
                    'Thử tăng bán kính tìm kiếm, nới rộng ngân sách hoặc mở ngay Google Maps để tìm thêm quanh vị trí của bạn.'}
                </p>

                {validApiFallbackSuggestions.length > 0 && (
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {validApiFallbackSuggestions.map((suggestion) => (
                      <a
                        key={`${suggestion.keyword}-${suggestion.label}`}
                        href={suggestion.safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand-strong px-4 text-sm font-semibold text-white shadow-mg-sm transition-opacity hover:opacity-95"
                      >
                        <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{suggestion.label}</span>
                        <ExternalLink
                          className="h-3.5 w-3.5 shrink-0"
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
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-line-subtle bg-subtle px-4 text-sm font-semibold text-ink-primary hover:border-line-strong"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Nới rộng bộ lọc
                  </button>

                  {validApiFallbackSuggestions.length === 0 &&
                    genericFallbackGoogleMapsUrl && (
                      <a
                        href={genericFallbackGoogleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand-strong px-4 text-sm font-semibold text-white shadow-mg-sm hover:opacity-95"
                      >
                        <Compass className="h-4 w-4" aria-hidden="true" />
                        <span>Tìm trên Google Maps</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (Desktop lg+): Sticky Leaflet Map Split-View */}
        <aside
          aria-label="Bản đồ tương tác"
          className="hidden lg:sticky lg:top-[76px] lg:block lg:flex-1"
        >
          <GpsMap
            geolocation={geolocation}
            places={mapPlaces}
            selectedPlaceId={selectedPlaceId}
            onSelectPlace={setSelectedPlaceId}
            radiusMeters={radiusMeters}
            variant="split"
            heightClassName="h-[calc(100vh-192px)] min-h-[480px]"
          />
        </aside>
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
    </div>
  );
}
