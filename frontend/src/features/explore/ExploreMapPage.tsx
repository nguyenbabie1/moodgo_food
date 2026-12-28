import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { m } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  RefreshCw,
  Star,
  WifiOff,
} from 'lucide-react';
import { getNearbyPlacesApi, PlaceItem } from '../../api/places';
import { GpsMap } from '../../components/GpsMap';
import { PlaceSearchBar } from '../../components/PlaceSearchBar';
import { SuggestPlaceModal } from '../../components/SuggestPlaceModal';
import {
  calculateDistanceKm,
  CATEGORY_META,
  formatShortVnd,
  getEstimatedPerPerson,
  PlaceCategory,
  SAMPLE_PLACES,
} from '../../data/samplePlaces';
import { useGeolocation } from '../../hooks/useGeolocation';
import { sanitizeExternalUrl } from '../../utils/url';

type CategoryFilter = 'ALL' | PlaceCategory;
type RadiusOptionKm = 1 | 3 | 5 | 10;

const RADIUS_OPTIONS: RadiusOptionKm[] = [1, 3, 5, 10];
const CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'FOOD', label: 'Quán ăn' },
  { id: 'DRINK', label: 'Cà phê' },
  { id: 'SCENIC', label: 'Cảnh đẹp' },
];

export function ExploreMapPage() {
  const geolocation = useGeolocation();
  const [radiusKm, setRadiusKm] = useState<RadiusOptionKm>(5);
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>('ALL');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(false);
  const [isSuggestOpen, setIsSuggestOpen] = useState(false);

  const roundedLat = Number(geolocation.coords.lat.toFixed(4));
  const roundedLng = Number(geolocation.coords.lng.toFixed(4));
  const effectiveCategory =
    selectedCategory === 'ALL' ? undefined : selectedCategory;

  const nearbyQuery = useQuery({
    queryKey: [
      'explore-nearby-places',
      roundedLat,
      roundedLng,
      radiusKm,
      effectiveCategory ?? null,
    ],
    queryFn: () =>
      getNearbyPlacesApi({
        lat: geolocation.coords.lat,
        lng: geolocation.coords.lng,
        radiusKm,
        category: effectiveCategory,
        limit: 40,
      }),
    staleTime: 60 * 1000,
    retry: 1,
  });

  const isOfflineFallback = nearbyQuery.isError;

  const displayPlaces = useMemo(() => {
    if (nearbyQuery.isSuccess) {
      return nearbyQuery.data.map((place) => {
        const distanceKm =
          typeof place.distanceKm === 'number'
            ? place.distanceKm
            : calculateDistanceKm(geolocation.coords, {
                lat: place.lat,
                lng: place.lng,
              });
        return { ...place, distanceKm };
      });
    }

    if (nearbyQuery.isError) {
      return SAMPLE_PLACES.map((sample) => {
        const place: PlaceItem = { ...sample, source: 'sample' };
        const distanceKm = calculateDistanceKm(geolocation.coords, {
          lat: place.lat,
          lng: place.lng,
        });
        return { ...place, distanceKm };
      })
        .filter((place) => {
          if (place.distanceKm > radiusKm) return false;
          if (selectedCategory !== 'ALL' && place.category !== selectedCategory) {
            return false;
          }
          return true;
        })
        .sort((a, b) => a.distanceKm - b.distanceKm);
    }

    return [];
  }, [
    geolocation.coords,
    nearbyQuery.data,
    nearbyQuery.isError,
    nearbyQuery.isSuccess,
    radiusKm,
    selectedCategory,
  ]);

  const radiusMeters = radiusKm * 1000;

  return (
    <div className="relative flex h-[calc(100vh-128px)] min-h-[540px] w-full flex-col overflow-hidden bg-slate-950 md:h-[calc(100vh-64px)] lg:flex-row">
      {/* DESKTOP LEFT PANEL: Filters + Nearby Places List */}
      <aside
        aria-label="Bộ lọc và danh sách địa điểm trên bản đồ"
        className="theme-transition z-20 hidden h-full w-full flex-col border-r border-line-subtle bg-surface lg:flex lg:w-[390px] lg:shrink-0 xl:w-[420px]"
      >
        {/* Top GPS & Title */}
        <div className="border-b border-line-subtle px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="flex items-center gap-1.5 font-heading text-base font-bold text-ink-primary">
                <Navigation
                  className="h-4 w-4 shrink-0 text-brand-strong"
                  aria-hidden="true"
                />
                <span className="truncate">Khám phá bản đồ vệ tinh</span>
              </h1>
              <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted tabular-nums">
                {geolocation.source === 'gps'
                  ? 'GPS thực tế'
                  : 'Trung tâm Hà Nội (Mặc định)'}{' '}
                · {geolocation.coords.lat.toFixed(4)},{' '}
                {geolocation.coords.lng.toFixed(4)}
              </p>
            </div>

            <m.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={geolocation.relocate}
              disabled={geolocation.isLocating}
              aria-label="Định vị lại GPS"
              className="btn-glass-light inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-ink-primary disabled:opacity-60"
            >
              {geolocation.isLocating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Crosshair className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              )}
              <span>Định vị</span>
            </m.button>
          </div>

          {/* Direct Place Search Bar on Map */}
          <div className="mt-3">
            <PlaceSearchBar
              coords={geolocation.coords}
              locationLabel={geolocation.locationLabel}
              compact
              onSelectPlace={(place) => {
                geolocation.setManualLocation({
                  displayName: place.address,
                  shortLabel: place.name,
                  latitude: place.lat,
                  longitude: place.lng,
                });
                setSelectedPlaceId(place.id);
              }}
            />
          </div>

          {/* Category Filter Pills */}
          <div
            role="tablist"
            aria-label="Lọc loại hình trên bản đồ"
            className="mt-3 flex flex-wrap items-center gap-1.5"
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
                  onClick={() => {
                    setSelectedCategory(tab.id);
                    setSelectedPlaceId(null);
                  }}
                  className={`min-h-[34px] rounded-full px-3 text-xs ${
                    active
                      ? 'btn-glass-accent font-semibold'
                      : 'btn-glass-light font-medium text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {tab.label}
                </m.button>
              );
            })}
          </div>

          {/* Radius Selector */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
              Bán kính
            </span>
            <div
              role="radiogroup"
              aria-label="Chọn bán kính quét bản đồ"
              className="inline-flex items-center gap-1"
            >
              {RADIUS_OPTIONS.map((km) => {
                const active = radiusKm === km;
                return (
                  <button
                    key={km}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setRadiusKm(km);
                      setSelectedPlaceId(null);
                    }}
                    className={`min-h-[30px] rounded-full px-2.5 font-mono text-xs tabular-nums ${
                      active
                        ? 'btn-glass-accent font-semibold'
                        : 'btn-glass-light font-medium text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    {km} km
                  </button>
                );
              })}
            </div>
          </div>

          {/* Count & Status Bar */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span>
              Tìm thấy{' '}
              <strong className="font-mono text-ink-primary tabular-nums">
                {displayPlaces.length}
              </strong>{' '}
              địa điểm quanh bạn
            </span>
            <div className="flex items-center gap-1.5">
              {isOfflineFallback && (
                <button
                  type="button"
                  onClick={() => nearbyQuery.refetch()}
                  className="inline-flex items-center gap-1 rounded-full border border-status-warning-border bg-status-warning-bg px-2 py-0.5 text-[11px] font-semibold text-status-warning"
                >
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                  Offline
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              <m.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setIsSuggestOpen(true)}
                className="btn-glass-accent inline-flex min-h-[30px] items-center gap-1 rounded-full px-3 text-[11px] font-semibold"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Đóng góp quán</span>
              </m.button>
            </div>
          </div>
        </div>

        {/* Scrollable Nearby Places List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
          {nearbyQuery.isLoading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="animate-shimmer h-24 w-full rounded-xl border border-line-subtle"
                />
              ))}
            </div>
          ) : displayPlaces.length > 0 ? (
            displayPlaces.map((place) => {
              const isSelected = selectedPlaceId === place.id;
              const estimated = getEstimatedPerPerson(place.price);
              const safeGoogleMapsUrl = sanitizeExternalUrl(place.googleMapsUrl);
              const catMeta = CATEGORY_META[place.category];

              return (
                <div
                  key={place.id}
                  onClick={() => setSelectedPlaceId(place.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedPlaceId(place.id);
                    }
                  }}
                  className={`theme-transition cursor-pointer rounded-2xl border p-3.5 transition-all duration-200 ${
                    isSelected
                      ? 'border-[var(--brand-primary)]/60 bg-white/[0.14] shadow-mg-card ring-1 ring-[var(--brand-primary)]/35'
                      : 'border-line-subtle bg-white/[0.06] hover:border-line-strong hover:bg-white/[0.11]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: catMeta.markerColor }}
                        />
                        <span className="font-semibold text-ink-primary">
                          {catMeta.label}
                        </span>
                        <span className="text-ink-muted">·</span>
                        <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-ink-primary">
                          <Star
                            className="h-3 w-3 fill-amber-400 text-amber-400"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          {place.rating.toFixed(1)}
                        </span>
                        <span className="font-mono text-ink-secondary tabular-nums">
                          · {place.distanceKm.toFixed(1)} km
                        </span>
                      </div>
                      <h2 className="mt-1 truncate font-heading text-sm font-bold tracking-tight text-ink-primary">
                        {place.name}
                      </h2>
                      <p className="mt-0.5 line-clamp-1 text-xs text-ink-secondary">
                        {place.address}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-bold text-brand-strong tabular-nums">
                      {formatShortVnd(estimated)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <Link
                      to={`/places/${place.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="btn-glass-light inline-flex min-h-[34px] flex-1 items-center justify-center rounded-xl px-2.5 text-xs font-medium"
                    >
                      Chi tiết
                    </Link>
                    {safeGoogleMapsUrl && (
                      <a
                        href={safeGoogleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="btn-glass-accent inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-xl px-2.5 text-xs font-semibold"
                      >
                        <span>Chỉ đường</span>
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="rounded-2xl border border-line-subtle bg-white/[0.06] p-5 text-center backdrop-blur-md">
              <MapPin
                className="mx-auto h-6 w-6 text-brand-strong"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <p className="mt-2 font-heading text-sm font-semibold text-ink-primary">
                Chưa có địa điểm trong {radiusKm} km
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                Hãy tăng bán kính lên 10 km hoặc đổi sang &ldquo;Tất cả&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('ALL');
                  setRadiusKm(10);
                }}
                className="btn-glass-accent mt-3 inline-flex min-h-[36px] items-center justify-center rounded-full px-4 text-xs font-semibold"
              >
                Mở rộng 10 km
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* MAIN SATELLITE MAP CANVAS */}
      <div className="relative flex-1">
        {/* MOBILE FLOATING FILTER BAR (visible below lg) */}
        <div className="pointer-events-none absolute inset-x-3 top-14 z-[400] flex flex-col gap-2 lg:hidden">
          <div className="no-scrollbar pointer-events-auto flex items-center gap-1.5 overflow-x-auto rounded-full border border-white/20 bg-slate-950/55 p-1.5 shadow-mg-float backdrop-blur-xl">
            {CATEGORY_TABS.map((tab) => {
              const active = selectedCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(tab.id);
                    setSelectedPlaceId(null);
                  }}
                  className={`min-h-[34px] shrink-0 rounded-full px-3 text-xs transition-all duration-200 ${
                    active
                      ? 'btn-glass-dark-strong font-semibold'
                      : 'font-medium text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
            <span className="mx-0.5 h-4 w-[1px] shrink-0 bg-white/20" />
            {RADIUS_OPTIONS.map((km) => {
              const active = radiusKm === km;
              return (
                <button
                  key={km}
                  type="button"
                  onClick={() => {
                    setRadiusKm(km);
                    setSelectedPlaceId(null);
                  }}
                  className={`min-h-[34px] shrink-0 rounded-full px-2.5 font-mono text-xs tabular-nums transition-all duration-200 ${
                    active
                      ? 'btn-glass-dark-strong font-semibold'
                      : 'font-medium text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {km}km
                </button>
              );
            })}
            <span className="mx-0.5 h-4 w-[1px] shrink-0 bg-white/20" />
            <button
              type="button"
              onClick={() => setIsSuggestOpen(true)}
              className="btn-glass-accent inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              <span>Đóng góp</span>
            </button>
          </div>
        </div>

        {/* Fullscreen Satellite Map */}
        <GpsMap
          geolocation={geolocation}
          places={displayPlaces}
          selectedPlaceId={selectedPlaceId}
          onSelectPlace={setSelectedPlaceId}
          radiusMeters={radiusMeters}
          variant="fullscreen"
          defaultMapMode="satellite"
          heightClassName="h-full w-full"
        />

        {/* MOBILE COLLAPSIBLE BOTTOM DRAWER (below lg) */}
        <div className="absolute inset-x-3 bottom-3 z-[400] lg:hidden">
          <div className="overflow-hidden rounded-2xl border border-line-subtle bg-surface/95 shadow-mg-float backdrop-blur-md">
            <button
              type="button"
              onClick={() => setMobileSheetExpanded((prev) => !prev)}
              className="flex w-full items-center justify-between px-4 py-3 text-left"
              aria-expanded={mobileSheetExpanded}
            >
              <div className="min-w-0">
                <p className="font-heading text-sm font-bold text-ink-primary">
                  {displayPlaces.length} địa điểm trong {radiusKm} km
                </p>
                <p className="text-[11px] text-ink-muted">
                  Chạm marker trên bản đồ hoặc mở danh sách nhanh
                </p>
              </div>
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-ink-primary">
                {mobileSheetExpanded ? (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
            </button>

            {mobileSheetExpanded && (
              <div className="max-h-56 space-y-2 overflow-y-auto border-t border-line-subtle p-3">
                {displayPlaces.map((place) => {
                  const isSelected = selectedPlaceId === place.id;
                  const estimated = getEstimatedPerPerson(place.price);
                  return (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => {
                        setSelectedPlaceId(place.id);
                        setMobileSheetExpanded(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border p-2.5 text-left ${
                        isSelected
                          ? 'border-brand-strong bg-subtle'
                          : 'border-line-subtle bg-surface'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-heading text-xs font-bold text-ink-primary">
                          {place.name}
                        </p>
                        <p className="truncate text-[11px] text-ink-secondary">
                          {place.distanceKm.toFixed(1)} km · {place.address}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-bold text-brand-strong tabular-nums">
                        {formatShortVnd(estimated)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Community Suggest Place Modal */}
      <SuggestPlaceModal
        isOpen={isSuggestOpen}
        onClose={() => setIsSuggestOpen(false)}
        initialCoords={geolocation.coords}
      />
    </div>
  );
}
