import { useMemo, useState } from 'react';
import {
  Compass,
  ExternalLink,
  List,
  Map as MapIcon,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { BudgetSlider } from '../../components/BudgetSlider';
import { GpsMap } from '../../components/GpsMap';
import { MoodPicker } from '../../components/MoodPicker';
import { PlaceCard } from '../../components/PlaceCard';
import { QuickPickButton, QuickPickModal } from '../../components/QuickPickModal';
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

type CategoryFilter = 'ALL' | PlaceCategory;
type MobileViewMode = 'list' | 'map';

const CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'FOOD', label: 'Ăn' },
  { id: 'DRINK', label: 'Uống' },
  { id: 'SCENIC', label: 'Cảnh đẹp' },
];

export function HomePage() {
  const { user, isAuthenticated } = useAuth();
  const { theme } = useWeatherTheme();
  const geolocation = useGeolocation();

  const [selectedMood, setSelectedMood] = useState<MoodId | null>(null);
  const [maxBudget, setMaxBudget] = useState<number>(250000);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('ALL');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<MobileViewMode>('list');
  const [isQuickPickOpen, setIsQuickPickOpen] = useState(false);

  const filteredItems = useMemo(() => {
    const withDistance = SAMPLE_PLACES.map((place) => {
      const distanceKm = calculateDistanceKm(geolocation.coords, {
        lat: place.lat,
        lng: place.lng,
      });
      const estimated = getEstimatedPerPerson(place.price);
      const weatherMatch = place.weatherThemes.includes(theme);
      return { place, distanceKm, estimated, weatherMatch };
    });

    return withDistance
      .filter(({ place, estimated }) => {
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
        // Prioritize places matching current weather theme, then rating & distance
        if (a.weatherMatch !== b.weatherMatch) {
          return a.weatherMatch ? -1 : 1;
        }
        return a.distanceKm - b.distanceKm;
      });
  }, [geolocation.coords, maxBudget, selectedCategory, selectedMood, theme]);

  const filteredPlaces = useMemo(
    () => filteredItems.map((item) => item.place),
    [filteredItems]
  );

  const handleResetFilters = () => {
    setSelectedMood(null);
    setSelectedCategory('ALL');
    setMaxBudget(600000);
  };

  const fallbackGoogleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    selectedCategory === 'FOOD'
      ? 'quán ăn ngon gần đây'
      : selectedCategory === 'DRINK'
      ? 'quán cà phê gần đây'
      : selectedCategory === 'SCENIC'
      ? 'địa điểm dạo chơi Hà Nội'
      : 'ăn uống vui chơi gần đây'
  )}&query_place_id=&center=${geolocation.coords.lat},${geolocation.coords.lng}`;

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
              Chạm chọn tâm trạng & ngân sách — MoodGo gợi ý chuẩn gu theo thời tiết Hà Nội.
            </p>
          </div>

          {/* 1. Weather Banner */}
          <WeatherBanner geo={geolocation} />

          {/* 2. Mood Picker (7 chips) */}
          <MoodPicker
            selectedMood={selectedMood}
            onSelectMood={setSelectedMood}
            disabled={isQuickPickOpen}
          />

          {/* 3. Budget Slider */}
          <BudgetSlider
            value={maxBudget}
            onChange={setMaxBudget}
            disabled={isQuickPickOpen}
          />

          {/* 4. QuickPick CTA (Inline on Desktop/Tablet) + Category Filter Row */}
          <div className="space-y-3">
            <div className="hidden sm:flex sm:items-center sm:justify-between sm:gap-3">
              <QuickPickButton
                onClick={() => setIsQuickPickOpen(true)}
                disabled={filteredItems.length === 0}
                className="w-full sm:w-auto"
              />
              <span className="text-xs font-medium text-ink-muted">
                Tìm thấy{' '}
                <strong className="font-mono text-ink-primary tabular-nums">
                  {filteredItems.length}
                </strong>{' '}
                địa điểm phù hợp
              </span>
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
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCategory(tab.id)}
                      className={`min-h-[44px] rounded-full border px-4 text-xs font-semibold transition-all duration-150 active:scale-[0.98] sm:min-h-[40px] sm:text-sm ${
                        active
                          ? 'border-brand-strong bg-brand-strong text-white shadow-mg-sm'
                          : 'border-line-subtle bg-surface text-ink-secondary hover:border-line-strong hover:text-ink-primary'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Mobile / Tablet List vs Map Segmented Toggle (hidden on lg where Split-View is active) */}
              <div
                role="group"
                aria-label="Chuyển chế độ danh sách và bản đồ"
                className="inline-flex rounded-full border border-line-subtle bg-surface p-1 shadow-mg-sm lg:hidden"
              >
                <button
                  type="button"
                  onClick={() => setMobileView('list')}
                  aria-pressed={mobileView === 'list'}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                    mobileView === 'list'
                      ? 'bg-brand-strong text-white'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  Danh sách
                </button>
                <button
                  type="button"
                  onClick={() => setMobileView('map')}
                  aria-pressed={mobileView === 'map'}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                    mobileView === 'map'
                      ? 'bg-brand-strong text-white'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Bản đồ
                </button>
              </div>
            </div>
          </div>

          {/* Mobile/Tablet Map View when toggled */}
          {mobileView === 'map' && (
            <div className="lg:hidden">
              <GpsMap
                geolocation={geolocation}
                places={filteredPlaces}
                selectedPlaceId={selectedPlaceId}
                onSelectPlace={setSelectedPlaceId}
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
            {filteredItems.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-1">
                {filteredItems.map(({ place, distanceKm }) => (
                  <PlaceCard
                    key={place.id}
                    place={place}
                    distanceKm={distanceKm}
                    isSelected={selectedPlaceId === place.id}
                    onSelect={setSelectedPlaceId}
                  />
                ))}
              </div>
            ) : (
              /* Smart Empty State + Fallback Google Maps */
              <div className="rounded-2xl border border-line-subtle bg-surface p-6 text-center shadow-mg-card">
                <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-subtle text-brand-strong">
                  <SlidersHorizontal className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="font-heading text-lg font-bold text-ink-primary">
                  Chưa có địa điểm nào khớp bộ lọc này
                </h3>
                <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink-secondary">
                  Thử nới rộng ngân sách hoặc bỏ bớt tiêu chí lọc — hoặc mở ngay Google Maps để tìm thêm quanh vị trí của bạn.
                </p>

                <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-line-subtle bg-subtle px-4 text-sm font-semibold text-ink-primary hover:border-line-strong"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Nới rộng bộ lọc
                  </button>
                  <a
                    href={fallbackGoogleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand-strong px-4 text-sm font-semibold text-white shadow-mg-sm hover:opacity-95"
                  >
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    <span>Tìm trên Google Maps</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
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
            places={filteredPlaces}
            selectedPlaceId={selectedPlaceId}
            onSelectPlace={setSelectedPlaceId}
            variant="split"
            heightClassName="h-[calc(100vh-192px)] min-h-[480px]"
          />
        </aside>
      </div>

      {/* Mobile Sticky Floating QuickPick CTA (above Bottom Navigation Bar) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[76px] z-20 flex justify-center px-4 sm:hidden">
        <QuickPickButton
          onClick={() => setIsQuickPickOpen(true)}
          disabled={filteredItems.length === 0}
          className="pointer-events-auto"
        />
      </div>

      {/* QuickPick 30-Second Modal */}
      <QuickPickModal
        isOpen={isQuickPickOpen}
        onClose={() => setIsQuickPickOpen(false)}
        candidates={filteredItems.map(({ place, distanceKm }) => ({
          place,
          distanceKm,
        }))}
      />
    </div>
  );
}
