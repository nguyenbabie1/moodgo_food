import { FormEvent, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { ExternalLink, Loader2, MapPin, Search, Star, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PlaceItem, searchPlacesApi } from '../api/places';
import { Coordinates } from '../hooks/useGeolocation';
import { sanitizeExternalUrl } from '../utils/url';

interface PlaceSearchBarProps {
  coords: Coordinates;
  locationLabel?: string;
  compact?: boolean;
  onSelectPlace?: (place: PlaceItem) => void;
}

export function PlaceSearchBar({
  coords,
  locationLabel,
  compact = false,
  onSelectPlace,
}: PlaceSearchBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceItem[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setErrorMessage('Nhập tối thiểu 2 ký tự để tìm kiếm quán.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setHasSearched(true);

    try {
      const items = await searchPlacesApi({
        q: trimmed,
        lat: coords.lat,
        lng: coords.lng,
        radiusKm: 20,
        limit: 12,
      });
      setResults(items);
    } catch {
      setResults([]);
      setErrorMessage('Không thể tìm kiếm lúc này. Bạn có thể mở trực tiếp trên Google Maps.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setHasSearched(false);
    setErrorMessage(null);
  };

  const directGoogleMapsSearchUrl = sanitizeExternalUrl(
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      query.trim() || 'quán ăn cà phê ngon'
    )}&center=${coords.lat},${coords.lng}`
  );

  return (
    <div className={compact ? 'w-full' : 'px-5 py-4 sm:px-6'}>
      <form onSubmit={handleSubmit} className="relative flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locationLabel
                ? `Tìm quán ăn, cà phê như Google Maps quanh ${locationLabel}...`
                : 'Tìm quán ăn, cà phê, địa điểm bất kỳ trên Google Maps...'
            }
            className="w-full rounded-2xl border border-line-subtle bg-white/10 py-2.5 pl-10 pr-9 text-sm text-ink-primary placeholder:text-ink-muted backdrop-blur-md transition focus:border-brand-strong focus:bg-white/15 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-white/15 hover:text-ink-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <m.button
          type="submit"
          whileTap={{ scale: 0.96 }}
          disabled={isLoading}
          className="btn-glass-accent inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-2xl px-4 text-xs font-semibold sm:text-sm disabled:opacity-60"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Tìm quán</span>
        </m.button>
      </form>

      <AnimatePresence>
        {(hasSearched || errorMessage) && (
          <m.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="mt-3 rounded-2xl border border-white/15 bg-slate-950/75 p-3 text-white shadow-xl backdrop-blur-xl"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-xs font-medium text-white/75">
                {isLoading
                  ? 'Đang tìm kiếm quán trực tiếp...'
                  : `Tìm thấy ${results.length} địa điểm cho "${query.trim()}"`}
              </span>
              <div className="flex items-center gap-2">
                {directGoogleMapsSearchUrl && (
                  <a
                    href={directGoogleMapsSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-400/25"
                  >
                    <span>Mở trên Google Maps</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-[11px] text-white/55 hover:text-white"
                >
                  Đóng
                </button>
              </div>
            </div>

            {errorMessage && (
              <p className="px-1 py-2 text-xs text-rose-300">{errorMessage}</p>
            )}

            {!isLoading && results.length === 0 && !errorMessage && (
              <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-4 text-center text-xs text-white/70">
                Chưa thấy quán khớp trong bộ nhớ cục bộ. Bấm{' '}
                <strong className="text-amber-200">Mở trên Google Maps</strong> ở góc trên để xem ngay kết quả trực tiếp!
              </div>
            )}

            {results.length > 0 && (
              <div
                className={`grid max-h-[340px] gap-2.5 overflow-y-auto overflow-x-hidden pr-1 ${
                  compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
                }`}
              >
                {results.map((place) => {
                  const safeMapsUrl = sanitizeExternalUrl(place.googleMapsUrl);
                  return (
                    <div
                      key={place.id}
                      className="group flex min-w-0 gap-3 overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-2.5 transition hover:border-amber-300/40 hover:bg-white/10"
                    >
                      <img
                        src={place.imageUrl}
                        alt={place.name}
                        loading="lazy"
                        decoding="async"
                        className={`shrink-0 rounded-xl bg-slate-800 object-cover ${
                          compact ? 'h-16 w-16' : 'h-20 w-20'
                        }`}
                      />
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="line-clamp-1 text-sm font-semibold text-white">
                              {place.name}
                            </h3>
                            <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-amber-300">
                              <Star className="h-3 w-3 fill-amber-300" />
                              {place.rating.toFixed(1)}
                            </span>
                          </div>
                          <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-white/65">
                            <MapPin className="h-3 w-3 shrink-0 text-white/45" />
                            <span className="truncate">{place.address}</span>
                          </p>
                          {typeof place.distanceKm === 'number' && (
                            <p className="mt-0.5 text-[11px] text-emerald-300/90">
                              Cách bạn {place.distanceKm.toFixed(1)} km
                            </p>
                          )}
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {onSelectPlace ? (
                            <button
                              type="button"
                              onClick={() => onSelectPlace(place)}
                              className="whitespace-nowrap rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-white/20"
                            >
                              Xem bản đồ
                            </button>
                          ) : (
                            <Link
                              to={`/places/${place.id}`}
                              className="whitespace-nowrap rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-white/20"
                            >
                              Chi tiết
                            </Link>
                          )}

                          {safeMapsUrl && (
                            <a
                              href={safeMapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-400/25"
                            >
                              <span>Google Maps</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
