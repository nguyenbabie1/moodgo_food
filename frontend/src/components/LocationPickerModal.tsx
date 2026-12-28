import { useEffect, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import {
  GeoLocationOption,
  searchVietnamLocationsApi,
  VIETNAM_POPULAR_CITIES,
} from '../api/geo';

interface LocationPickerModalProps {
  open: boolean;
  currentLabel: string;
  onClose: () => void;
  onSelectLocation: (location: GeoLocationOption) => void;
  onUseCurrentGps: () => void;
}

export function LocationPickerModal({
  open,
  currentLabel,
  onClose,
  onSelectLocation,
  onUseCurrentGps,
}: LocationPickerModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoLocationOption[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const data = await searchVietnamLocationsApi(trimmed);
        if (!cancelled) {
          setResults(data);
        }
      } catch {
        if (!cancelled) {
          setResults(
            VIETNAM_POPULAR_CITIES.filter((c) =>
              `${c.shortLabel} ${c.displayName}`.toLowerCase().includes(trimmed.toLowerCase())
            )
          );
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  return (
    <AnimatePresence>
      {open && (
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <m.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/15 bg-slate-950/90 text-white shadow-2xl backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Chọn khu vực trên toàn Việt Nam
                </h2>
                <p className="mt-0.5 text-xs text-white/60">
                  Hiện tại: <span className="text-amber-300">{currentLabel}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/75 hover:bg-white/15 hover:text-white"
                aria-label="Đóng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {/* Use real GPS button */}
              <button
                type="button"
                onClick={() => {
                  onUseCurrentGps();
                  onClose();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2.5 text-sm font-medium text-emerald-200 transition hover:bg-emerald-500/25"
              >
                <Crosshair className="h-4 w-4" />
                <span>Định vị bằng GPS thực tế của tôi</span>
              </button>

              {/* Search input */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm tỉnh/thành, quận/huyện, phố (VD: Đà Nẵng, Quận 1, Sa Pa...)"
                  className="w-full rounded-2xl border border-white/15 bg-white/5 py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-white/40 focus:border-amber-400/60 focus:outline-none"
                />
                {isSearching && (
                  <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-amber-300" />
                )}
              </div>

              {/* Search results */}
              {query.trim().length >= 2 && (
                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {results.length === 0 && !isSearching ? (
                    <p className="py-3 text-center text-xs text-white/50">
                      Không tìm thấy địa điểm phù hợp tại Việt Nam.
                    </p>
                  ) : (
                    results.map((item, idx) => (
                      <button
                        key={`${item.latitude}-${item.longitude}-${idx}`}
                        type="button"
                        onClick={() => {
                          onSelectLocation(item);
                          onClose();
                        }}
                        className="flex w-full items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left transition hover:border-amber-300/40 hover:bg-white/10"
                      >
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-white">
                            {item.shortLabel}
                          </div>
                          <div className="truncate text-[11px] text-white/55">
                            {item.displayName}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Popular Vietnam cities */}
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  Điểm đến phổ biến 3 miền
                </p>
                <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                  {VIETNAM_POPULAR_CITIES.map((city) => (
                    <button
                      key={city.shortLabel}
                      type="button"
                      onClick={() => {
                        onSelectLocation(city);
                        onClose();
                      }}
                      className="truncate rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left text-xs font-medium text-white/85 transition hover:border-amber-300/50 hover:bg-white/15 hover:text-white"
                    >
                      {city.shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
