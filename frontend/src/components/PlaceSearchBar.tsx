import { FormEvent, useEffect, useRef, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { ArrowUpRight, ExternalLink, Loader2, MapPin, Search, Star, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { autocompletePlacesApi, PlaceItem, searchPlacesApi } from '../api/places';
import { Coordinates } from '../hooks/useGeolocation';
import { sanitizeExternalUrl } from '../utils/url';

interface PlaceSearchBarProps {
  coords: Coordinates;
  locationLabel?: string;
  compact?: boolean;
  onSelectPlace?: (place: PlaceItem) => void;
  selectActionLabel?: string;
}

export function PlaceSearchBar({
  coords,
  locationLabel,
  compact = false,
  onSelectPlace,
  selectActionLabel = 'Xem bản đồ',
}: PlaceSearchBarProps) {
  const [query, setQuery] = useState('');
  const [displayedQuery, setDisplayedQuery] = useState('');
  const [results, setResults] = useState<PlaceItem[]>([]);
  const [searchMode, setSearchMode] = useState<'idle' | 'suggest' | 'live'>('idle');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);
  const liveAbortRef = useRef<AbortController | null>(null);
  const suggestTimerRef = useRef<number | null>(null);
  const autoLiveTimerRef = useRef<number | null>(null);
  const lastAutoLiveQueryRef = useRef<string>('');
  const coordsRef = useRef(coords);
  coordsRef.current = coords;

  const clearPendingTimers = () => {
    if (suggestTimerRef.current !== null) {
      window.clearTimeout(suggestTimerRef.current);
      suggestTimerRef.current = null;
    }
    if (autoLiveTimerRef.current !== null) {
      window.clearTimeout(autoLiveTimerRef.current);
      autoLiveTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearPendingTimers();
      suggestAbortRef.current?.abort();
      liveAbortRef.current?.abort();
    };
  }, []);

  const executeLiveSearch = async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (trimmed.length < 2) {
      setErrorMessage('Nhập tối thiểu 2 ký tự để tìm kiếm quán.');
      return;
    }

    clearPendingTimers();
    suggestAbortRef.current?.abort();
    liveAbortRef.current?.abort();
    const controller = new AbortController();
    liveAbortRef.current = controller;

    setIsLoading(true);
    setErrorMessage(null);
    setSearchMode('live');
    setDisplayedQuery(trimmed);

    try {
      const items = await searchPlacesApi(
        {
          q: trimmed,
          lat: coordsRef.current.lat,
          lng: coordsRef.current.lng,
          radiusKm: 25,
          limit: 20,
        },
        controller.signal
      );
      if (!controller.signal.aborted) {
        setResults(items);
      }
    } catch {
      if (!controller.signal.aborted) {
        setResults([]);
        setErrorMessage('Không thể tìm kiếm lúc này. Bạn có thể mở trực tiếp trên Google Maps.');
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  };

  // Instant type-ahead suggestions as user types (0 external API credits);
  // if local DB returns 0 matches for >= 3 chars, auto-fallback to live Google Maps after 500ms.
  useEffect(() => {
    const trimmed = query.trim();
    clearPendingTimers();
    liveAbortRef.current?.abort();
    if (trimmed.length < 2) {
      suggestAbortRef.current?.abort();
      lastAutoLiveQueryRef.current = '';
      setResults([]);
      setDisplayedQuery('');
      setSearchMode('idle');
      setIsLoading(false);
      setErrorMessage(null);
      return;
    }

    suggestTimerRef.current = window.setTimeout(async () => {
      suggestAbortRef.current?.abort();
      const controller = new AbortController();
      suggestAbortRef.current = controller;
      setIsLoading(true);
      setErrorMessage(null);
      setSearchMode('suggest');
      setDisplayedQuery(trimmed);

      try {
        const items = await autocompletePlacesApi(
          {
            q: trimmed,
            lat: coordsRef.current.lat,
            lng: coordsRef.current.lng,
            limit: 8,
          },
          controller.signal
        );
        if (controller.signal.aborted) {
          return;
        }
        setResults(items);
        setIsLoading(false);

        if (
          items.length === 0 &&
          trimmed.length >= 3 &&
          lastAutoLiveQueryRef.current !== trimmed.toLowerCase()
        ) {
          autoLiveTimerRef.current = window.setTimeout(() => {
            lastAutoLiveQueryRef.current = trimmed.toLowerCase();
            void executeLiveSearch(trimmed);
          }, 500);
        }
      } catch {
        if (!controller.signal.aborted) {
          setResults([]);
          setIsLoading(false);
        }
      }
    }, 250);

    return () => {
      clearPendingTimers();
      suggestAbortRef.current?.abort();
    };
  }, [query]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await executeLiveSearch(query);
  };

  const handleClear = () => {
    clearPendingTimers();
    suggestAbortRef.current?.abort();
    liveAbortRef.current?.abort();
    lastAutoLiveQueryRef.current = '';
    setQuery('');
    setDisplayedQuery('');
    setResults([]);
    setSearchMode('idle');
    setIsLoading(false);
    setErrorMessage(null);
  };

  const directGoogleMapsSearchUrl = sanitizeExternalUrl(
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      query.trim() || 'quán ăn cà phê ngon'
    )}&center=${coords.lat},${coords.lng}`
  );

  const showPanel = searchMode !== 'idle' || Boolean(errorMessage);

  const cleanLocationLabel =
    locationLabel &&
    !/\d+\.\d+/.test(locationLabel) &&
    !/^gps\b/i.test(locationLabel.trim()) &&
    !/^vị trí hiện tại$/i.test(locationLabel.trim())
      ? locationLabel.trim()
      : null;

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
            aria-label="Tìm kiếm quán ăn, cà phê hoặc địa điểm"
            placeholder={
              cleanLocationLabel
                ? `Gõ tên quán, món ăn quanh ${cleanLocationLabel}...`
                : 'Gõ tên quán, món ăn, địa điểm quanh bạn...'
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
          disabled={isLoading && searchMode === 'live'}
          className="btn-glass-accent inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-2xl px-4 text-xs font-semibold sm:text-sm disabled:opacity-60"
        >
          {isLoading && searchMode === 'live' ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Tìm quán</span>
        </m.button>
      </form>

      <AnimatePresence>
        {showPanel && (
          <m.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mt-3 rounded-2xl border border-white/15 bg-slate-950/80 p-3 text-white shadow-xl backdrop-blur-xl"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-xs font-medium text-white/75">
                {isLoading
                  ? searchMode === 'live'
                    ? 'Đang tìm kiếm trực tiếp trên Google Maps...'
                    : 'Đang gợi ý nhanh...'
                  : searchMode === 'suggest'
                    ? `Gợi ý nhanh (${results.length}) cho "${displayedQuery || query.trim()}"`
                    : `Tìm thấy ${results.length} địa điểm cho "${displayedQuery || query.trim()}"`}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {searchMode === 'suggest' && query.trim().length >= 2 && (
                  <button
                    type="button"
                    onClick={() => void executeLiveSearch(query)}
                    className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/20 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/30"
                  >
                    <Search className="h-3 w-3" />
                    <span>Tìm đầy đủ từ Google Maps</span>
                  </button>
                )}
                {directGoogleMapsSearchUrl && (
                  <a
                    href={directGoogleMapsSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-400/25"
                  >
                    <span>Mở Google Maps</span>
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
              <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-4 text-center text-xs text-white/75">
                {searchMode === 'suggest' ? (
                  <div className="space-y-2.5">
                    <p>
                      Chưa có gợi ý sẵn cho <strong className="text-white">"{query.trim()}"</strong>.
                    </p>
                    <button
                      type="button"
                      onClick={() => void executeLiveSearch(query)}
                      className="btn-glass-accent inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold"
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>Tìm trực tiếp từ Google Maps ngay</span>
                    </button>
                  </div>
                ) : (
                  <p>
                    Không tìm thấy kết quả phù hợp. Bấm{' '}
                    <strong className="text-amber-200">Mở Google Maps</strong> ở góc trên để xem trực tiếp!
                  </p>
                )}
              </div>
            )}

            {results.length > 0 && (
              <div
                className={`grid max-h-[360px] gap-2.5 overflow-y-auto overflow-x-hidden pr-1 ${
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
                      <Link
                        to={`/places/${place.id}`}
                        className="shrink-0 overflow-hidden rounded-xl"
                      >
                        <img
                          src={place.imageUrl}
                          alt={place.name}
                          loading="lazy"
                          decoding="async"
                          className={`rounded-xl bg-slate-800 object-cover transition-transform duration-300 group-hover:scale-105 ${
                            compact ? 'h-16 w-16' : 'h-20 w-20'
                          }`}
                        />
                      </Link>
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/places/${place.id}`}
                              className="line-clamp-1 text-sm font-semibold text-white transition hover:text-sky-300"
                            >
                              {place.name}
                            </Link>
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
                          <Link
                            to={`/places/${place.id}`}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-sky-400/40 bg-sky-500/20 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/30"
                          >
                            <span>Xem chi tiết</span>
                            <ArrowUpRight className="h-3 w-3 shrink-0" />
                          </Link>

                          {onSelectPlace && (
                            <button
                              type="button"
                              onClick={() => onSelectPlace(place)}
                              className="whitespace-nowrap rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-white/20"
                            >
                              {selectActionLabel}
                            </button>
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
