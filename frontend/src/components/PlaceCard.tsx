import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  CATEGORY_META,
  formatShortVnd,
  getEstimatedPerPerson,
  Place,
} from '../data/samplePlaces';

interface PlaceCardProps {
  place: Place;
  distanceKm: number;
  isSelected?: boolean;
  onSelect?: (placeId: string) => void;
}

export function PlaceCard({
  place,
  distanceKm,
  isSelected = false,
  onSelect,
}: PlaceCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const categoryInfo = CATEGORY_META[place.category];
  const estimated = getEstimatedPerPerson(place.price);

  const tier2Hint =
    place.price.weekendSurcharge > 0
      ? 'Có phụ thu cuối tuần · Xem chi tiết'
      : place.price.parkingFeeMax === 0
      ? 'Gửi xe miễn phí · Xem chi tiết'
      : 'Đã gồm gửi xe · Xem chi tiết';

  return (
    <article
      onClick={() => onSelect?.(place.id)}
      className={`theme-transition group overflow-hidden rounded-2xl border bg-surface shadow-mg-card transition-all duration-150 md:hover:-translate-y-0.5 md:hover:border-line-strong ${
        isSelected
          ? 'border-brand-strong ring-2 ring-brand-primary/25'
          : 'border-line-subtle'
      }`}
    >
      {/* 1. Media 16:10 */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-subtle">
        {!imgFailed ? (
          <img
            src={place.imageUrl}
            alt={place.name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-subtle to-line-subtle p-4 text-center">
            <MapPin className="mb-1.5 h-8 w-8 text-brand-strong opacity-75" aria-hidden="true" />
            <span className="font-heading text-sm font-semibold text-ink-primary">
              {place.name}
            </span>
          </div>
        )}

        {/* Top-left Category Pill */}
        <span
          className={`absolute left-3 top-3 inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold backdrop-blur-md ${categoryInfo.badgeBg}`}
        >
          {categoryInfo.label}
        </span>

        {/* Top-right Distance Pill */}
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 font-mono text-xs font-semibold text-white tabular-nums backdrop-blur-md">
          <MapPin className="h-3 w-3" aria-hidden="true" />
          {distanceKm.toFixed(1)} km
        </span>
      </div>

      {/* 2. Context Reason Strip */}
      <div className="theme-transition flex items-center gap-2 border-b border-line-subtle bg-subtle px-4 py-2 text-xs font-medium text-ink-secondary">
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
        <span className="line-clamp-1">{place.reason}</span>
      </div>

      {/* 3. Body */}
      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-heading text-[17px] font-semibold leading-snug text-ink-primary sm:text-lg">
              <Link
                to={`/places/${place.id}`}
                onClick={(e) => e.stopPropagation()}
                className="hover:text-brand-strong hover:underline"
              >
                {place.name}
              </Link>
            </h3>
            <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted sm:text-[13px]">
              {place.address}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-subtle px-2 py-1 font-mono text-xs font-semibold text-ink-primary tabular-nums">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
            {place.rating.toFixed(1)}
          </span>
        </div>

        {/* Open hours + 2-Tier PriceBadge */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-subtle/80 bg-canvas/70 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-status-success">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{place.openHours}</span>
          </div>

          <div className="text-right">
            <p className="font-mono text-sm font-semibold text-ink-primary tabular-nums">
              {formatShortVnd(estimated)}
              <span className="font-sans text-xs font-medium text-ink-muted">/người</span>
            </p>
            <p className="text-[11px] font-medium text-ink-muted">{tier2Hint}</p>
          </div>
        </div>

        {/* 4. Footer CTA */}
        <div className="flex items-center gap-2 pt-0.5">
          <a
            href={place.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-strong px-3.5 text-sm font-semibold text-white shadow-mg-sm transition-transform duration-150 hover:opacity-95 active:scale-[0.98]"
          >
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Chỉ đường Google Maps</span>
          </a>
          <Link
            to={`/places/${place.id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1 rounded-xl border border-line-subtle bg-surface px-3.5 text-sm font-semibold text-ink-primary transition-all duration-150 hover:border-line-strong hover:bg-subtle active:scale-[0.98]"
          >
            <span>Chi tiết</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function PlaceCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line-subtle bg-surface shadow-mg-card">
      <div className="animate-shimmer aspect-[16/10] w-full" />
      <div className="space-y-3 p-4">
        <div className="animate-shimmer h-5 w-3/4 rounded-lg" />
        <div className="animate-shimmer h-4 w-1/2 rounded-lg" />
        <div className="animate-shimmer h-11 w-full rounded-xl" />
      </div>
    </div>
  );
}
