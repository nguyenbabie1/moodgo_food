import { useState } from 'react';
import { m, Variants } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin, Star } from 'lucide-react';
import {
  CATEGORY_META,
  formatShortVnd,
  getEstimatedPerPerson,
  Place,
} from '../data/samplePlaces';
import { sanitizeExternalUrl } from '../utils/url';
import { preloadRoute } from '../utils/routePreload';

export const placeCardVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 10,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

export type PlaceCardPlace = Place & {
  matchPercent?: number;
};

interface PlaceCardProps {
  place: PlaceCardPlace;
  distanceKm: number;
  matchPercent?: number;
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
  const safeGoogleMapsUrl = sanitizeExternalUrl(place.googleMapsUrl);
  const statusLabel = place.isOpenNow ? 'Đang mở cửa' : place.openHours;

  return (
    <m.article
      variants={placeCardVariants}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      onClick={() => onSelect?.(place.id)}
      onMouseEnter={() => preloadRoute('/places')}
      className={`group overflow-hidden rounded-2xl border bg-surface text-ink-primary shadow-mg-card backdrop-blur-2xl transition-[border-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-line-strong hover:shadow-mg-float ${
        isSelected
          ? 'border-[var(--brand-primary)]/60 ring-1 ring-[var(--brand-primary)]/35'
          : 'border-line-subtle'
      }`}
    >
      {/* 1. Clean Editorial Media 16:10 */}
      <Link
        to={`/places/${place.id}`}
        onClick={(e) => e.stopPropagation()}
        className="relative block aspect-[16/10] w-full overflow-hidden bg-subtle"
      >
        {!imgFailed ? (
          <img
            src={place.imageUrl}
            alt={place.name}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-subtle p-4 text-center">
            <MapPin
              className="mb-1.5 h-6 w-6 text-ink-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="font-heading text-sm font-medium text-ink-secondary">
              {place.name}
            </span>
          </div>
        )}

        {/* Subtle top gradient for crisp frosted legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-slate-950/30 to-transparent"
        />

        {/* Minimal Category Text Tag (Top-left) */}
        <span className="absolute left-3 top-3 rounded-full border border-white/20 bg-slate-950/35 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-white/95 backdrop-blur-md">
          {categoryInfo.label}
        </span>

        {/* Ultra-subtle Frosted Distance Pill (Top-right) */}
        <span className="absolute right-3 top-3 rounded-full border border-white/20 bg-slate-950/35 px-2.5 py-0.5 font-mono text-[11px] font-medium text-white/95 tabular-nums backdrop-blur-md">
          {distanceKm.toFixed(1)} km
        </span>
      </Link>

      {/* 2. Typography-led Body */}
      <div className="p-4 sm:p-5">
        {/* Line 1: Place Name + Rating */}
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 font-heading text-[16px] font-semibold leading-snug tracking-tight text-ink-primary">
            <Link
              to={`/places/${place.id}`}
              onClick={(e) => e.stopPropagation()}
              className="line-clamp-1 transition-colors duration-200 hover:text-brand-strong"
            >
              {place.name}
            </Link>
          </h3>

          <span className="inline-flex shrink-0 items-center gap-1 pt-0.5 font-mono text-xs font-medium text-ink-primary tabular-nums">
            <Star
              className="h-3.5 w-3.5 fill-amber-400/90 text-amber-400"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            {place.rating.toFixed(1)}
          </span>
        </div>

        {/* Line 2: Muted Dot-Separated Metadata */}
        <p className="mt-1 line-clamp-1 text-xs text-ink-muted">
          {categoryInfo.label} · {place.district} · {statusLabel}
        </p>

        {/* Line 3: Natural Contextual Editorial Note */}
        <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-ink-secondary">
          {place.reason}
        </p>

        {/* 3. Hairline Footer: Price (Left) + 2 Minimalist Translucent Buttons (Right) */}
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3.5">
          <div className="min-w-0">
            <span className="font-mono text-sm font-semibold text-ink-primary tabular-nums">
              {formatShortVnd(estimated)}
            </span>
            <span className="ml-1 text-xs text-ink-muted">/ người</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <m.div whileTap={{ scale: 0.97 }}>
              <Link
                to={`/places/${place.id}`}
                onClick={(e) => e.stopPropagation()}
                className="btn-glass-light inline-flex min-h-[36px] items-center justify-center rounded-xl px-3 text-xs font-medium"
              >
                Chi tiết
              </Link>
            </m.div>

            {safeGoogleMapsUrl && (
              <m.a
                href={safeGoogleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                whileTap={{ scale: 0.97 }}
                onClick={(e) => e.stopPropagation()}
                className="btn-glass-accent inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold"
              >
                <span>Chỉ đường</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </m.a>
            )}
          </div>
        </div>
      </div>
    </m.article>
  );
}

export function PlaceCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line-subtle bg-surface shadow-mg-card backdrop-blur-2xl">
      <div className="animate-shimmer aspect-[16/10] w-full" />
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="animate-shimmer h-5 w-3/5 rounded-md" />
          <div className="animate-shimmer h-4 w-10 rounded-md" />
        </div>
        <div className="animate-shimmer h-3.5 w-2/5 rounded-md" />
        <div className="animate-shimmer h-8 w-full rounded-md" />
        <div className="flex items-center justify-between border-t border-white/10 pt-3.5">
          <div className="animate-shimmer h-4 w-20 rounded-md" />
          <div className="flex gap-2">
            <div className="animate-shimmer h-9 w-16 rounded-xl" />
            <div className="animate-shimmer h-9 w-24 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
