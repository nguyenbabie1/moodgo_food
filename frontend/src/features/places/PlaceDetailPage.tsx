import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { m } from 'framer-motion';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Clock,
  MapPin,
  Star,
  WifiOff,
} from 'lucide-react';
import { getPlaceByIdApi, PlaceItem } from '../../api/places';
import { GpsMap } from '../../components/GpsMap';
import { PlaceReviewsSection } from '../../components/PlaceReviewsSection';
import { PriceBreakdownCard } from '../../components/PriceBreakdownCard';
import {
  calculateDistanceKm,
  CATEGORY_META,
  formatVnd,
  SAMPLE_PLACES,
} from '../../data/samplePlaces';
import { useGeolocation } from '../../hooks/useGeolocation';
import { sanitizeExternalUrl } from '../../utils/url';

function PlaceDetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Đang tải chi tiết địa điểm">
      <div className="flex items-center justify-between gap-3">
        <div className="animate-shimmer h-11 w-40 rounded-xl" />
        <div className="animate-shimmer h-11 w-44 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-line-subtle bg-surface shadow-mg-card">
            <div className="animate-shimmer aspect-[16/9] w-full" />
            <div className="space-y-3 p-6">
              <div className="animate-shimmer h-7 w-2/3 rounded-lg" />
              <div className="animate-shimmer h-4 w-1/2 rounded-lg" />
              <div className="animate-shimmer h-14 w-full rounded-xl" />
            </div>
          </div>
        </div>
        <div className="space-y-6 lg:col-span-5">
          <div className="animate-shimmer h-64 w-full rounded-2xl" />
          <div className="animate-shimmer h-72 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

export function PlaceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const geolocation = useGeolocation();
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  const roundedLat = Number(geolocation.coords.lat.toFixed(4));
  const roundedLng = Number(geolocation.coords.lng.toFixed(4));

  const sampleFallback = useMemo<PlaceItem | null>(() => {
    const found = SAMPLE_PLACES.find((item) => item.id === id);
    return found ? { ...found, source: 'sample' } : null;
  }, [id]);

  const placeQuery = useQuery({
    queryKey: ['place', id, roundedLat, roundedLng],
    queryFn: () =>
      getPlaceByIdApi(id as string, geolocation.coords.lat, geolocation.coords.lng),
    enabled: Boolean(id),
    staleTime: 60 * 1000,
    retry: 1,
  });

  if (placeQuery.isLoading && !sampleFallback) {
    return <PlaceDetailSkeleton />;
  }

  const place: PlaceItem | null = placeQuery.data ?? sampleFallback;

  if (!place) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-line-subtle bg-surface p-8 text-center shadow-mg-card">
        <h1 className="font-heading text-xl font-bold text-ink-primary">
          Không tìm thấy địa điểm
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Địa điểm bạn đang tìm không tồn tại hoặc đã bị gỡ khỏi danh sách gợi ý.
        </p>
        <Link
          to="/"
          className="btn-glass-accent mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-semibold"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          Quay lại Khám phá
        </Link>
      </div>
    );
  }

  const distanceKm =
    typeof place.distanceKm === 'number'
      ? place.distanceKm
      : calculateDistanceKm(geolocation.coords, {
          lat: place.lat,
          lng: place.lng,
        });

  const safeGoogleMapsUrl = sanitizeExternalUrl(place.googleMapsUrl);
  const imgFailed = failedImageUrl === place.imageUrl;
  const categoryInfo = CATEGORY_META[place.category];
  const displayedReviews = verifiedOnly
    ? place.reviews.filter((r) => r.isVerifiedVisit)
    : place.reviews;

  return (
    <div className="space-y-6">
      {/* Top Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/"
            className="btn-glass-light inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm font-medium"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
            Quay lại
          </Link>

          {place.source !== 'api' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-status-warning-border bg-status-warning-bg px-3 py-1 text-[11px] font-medium text-status-warning backdrop-blur-md">
              <WifiOff className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
              Xem trước offline
            </span>
          )}
        </div>

        {safeGoogleMapsUrl && (
          <m.a
            href={safeGoogleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            whileTap={{ scale: 0.97 }}
            className="btn-glass-accent inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-sm font-semibold"
          >
            <span>Chỉ đường Google Maps</span>
            <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </m.a>
        )}
      </div>

      {/* Main Grid: Hero + Price Breakdown + Reviews | Mini Map */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 cols */}
        <div className="space-y-6 lg:col-span-7">
          {/* Hero Card */}
          <article className="overflow-hidden rounded-3xl border border-line-subtle bg-surface text-ink-primary shadow-mg-card backdrop-blur-2xl">
            <div className="relative aspect-[16/9] w-full bg-subtle">
              {!imgFailed ? (
                <img
                  src={place.imageUrl}
                  alt={place.name}
                  onError={() => setFailedImageUrl(place.imageUrl)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-subtle p-6 text-center">
                  <MapPin className="mb-2 h-8 w-8 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                  <p className="font-heading text-base font-semibold text-ink-secondary">
                    {place.name}
                  </p>
                </div>
              )}

              <span className="absolute left-4 top-4 rounded-full border border-white/20 bg-slate-950/35 px-3 py-1 text-xs font-medium text-white/95 backdrop-blur-md">
                {categoryInfo.label}
              </span>
              <span className="absolute right-4 top-4 rounded-full border border-white/20 bg-slate-950/35 px-3 py-1 font-mono text-xs font-medium text-white/95 tabular-nums backdrop-blur-md">
                {distanceKm.toFixed(1)} km
              </span>
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h1 className="font-heading text-2xl font-bold tracking-tight text-ink-primary sm:text-[28px]">
                    {place.name}
                  </h1>
                  <p className="flex items-center gap-1.5 text-sm text-ink-secondary">
                    <MapPin className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                    {place.address}
                  </p>
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-full border border-line-subtle bg-white/10 px-3 py-1.5 backdrop-blur-md">
                  <Star className="h-4 w-4 fill-amber-400/90 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
                  <span className="font-mono text-sm font-semibold text-ink-primary tabular-nums">
                    {place.rating.toFixed(1)}
                  </span>
                  <span className="text-xs text-ink-muted">
                    ({place.reviewCount})
                  </span>
                </div>
              </div>

              {/* Open Hours + Context Tags */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-status-success-border bg-status-success-bg px-3 py-1 font-medium text-status-success">
                  <Clock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  {place.openHours}
                </span>

                {place.contextTags.map((tag) => (
                  <span
                    key={tag.label}
                    className="inline-flex items-center rounded-full border border-line-subtle bg-white/10 px-3 py-1 font-medium text-ink-secondary"
                  >
                    {tag.label}
                  </span>
                ))}
              </div>

              {/* Editorial Contextual Note */}
              <p className="border-l-2 border-[var(--brand-primary)]/40 pl-3.5 text-sm font-medium leading-relaxed text-ink-primary">
                {place.reason}
              </p>

              <p className="text-sm leading-relaxed text-ink-secondary">
                {place.description}
              </p>
            </div>
          </article>

          {/* Reviews Section */}
          <section
            aria-label="Đánh giá từ cộng đồng"
            className="rounded-3xl border border-line-subtle bg-surface p-5 text-ink-primary shadow-mg-card backdrop-blur-2xl sm:p-6"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-heading text-lg font-semibold tracking-tight text-ink-primary">
                Đánh giá thực tế ({displayedReviews.length})
              </h2>

              <m.button
                type="button"
                role="switch"
                aria-checked={verifiedOnly}
                whileTap={{ scale: 0.96 }}
                onClick={() => setVerifiedOnly((prev) => !prev)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs ${
                  verifiedOnly
                    ? 'btn-glass-accent font-semibold'
                    : 'btn-glass-light font-medium text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <BadgeCheck className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                Đã trải nghiệm thật
              </m.button>
            </div>

            {displayedReviews.length === 0 ? (
              <p className="rounded-2xl border border-line-subtle bg-white/5 p-4 text-center text-sm text-ink-secondary">
                Chưa có đánh giá nào khớp bộ lọc này.
              </p>
            ) : (
              <ul className="divide-y divide-white/10">
                {displayedReviews.map((review) => (
                  <li key={review.id} className="py-4 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-line-subtle bg-white/10 text-xs font-semibold text-ink-primary">
                          {review.authorName.charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-semibold text-ink-primary">
                              {review.authorName}
                            </p>
                            {review.isVerifiedVisit && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-status-verified">
                                <BadgeCheck className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                                Đã xác thực
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-ink-muted">
                            {review.createdAtLabel} · Đã chi{' '}
                            <span className="font-mono font-medium text-ink-secondary tabular-nums">
                              {formatVnd(review.spentAmount)}
                            </span>
                          </p>
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-ink-primary tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-amber-400/90 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
                        {review.rating}.0
                      </span>
                    </div>

                    <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
                      {review.comment}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right 5 cols: Price Breakdown + Mini Map */}
        <div className="space-y-6 lg:col-span-5">
          <PriceBreakdownCard
            placeId={place.id}
            price={place.price}
            placeName={place.name}
            isSamplePlace={place.source === 'sample'}
          />

          <GpsMap
            geolocation={geolocation}
            places={[{ ...place, distanceKm }]}
            selectedPlaceId={place.id}
            variant="embedded"
            heightClassName="h-[280px]"
          />

          {safeGoogleMapsUrl && (
            <m.a
              href={safeGoogleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              whileTap={{ scale: 0.97 }}
              className="btn-glass-accent flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-sm font-semibold"
            >
              <span>Mở chỉ đường trên Google Maps</span>
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </m.a>
          )}
        </div>
      </div>

      {/* Direct MoodGo & Google Maps Reviews */}
      {place.source === 'api' && (
        <PlaceReviewsSection
          placeId={place.id}
          placeName={place.name}
          fallbackGoogleMapsUrl={safeGoogleMapsUrl}
        />
      )}
    </div>
  );
}
