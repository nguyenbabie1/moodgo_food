import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Compass,
  Dices,
  ExternalLink,
  MapPin,
  RefreshCw,
  RotateCcw,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { PlaceItem } from '../api/places';
import {
  GoogleMapsFallback,
  mapRecommendedDtoToPlaceItem,
  quickPickApi,
} from '../api/recommendations';
import {
  calculateDistanceKm,
  CATEGORY_META,
  formatShortVnd,
  getEstimatedPerPerson,
  MoodId,
  PlaceCategory,
} from '../data/samplePlaces';
import { sanitizeExternalUrl } from '../utils/url';

interface QuickPickButtonProps {
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

export function QuickPickButton({
  onClick,
  disabled = false,
  className = '',
}: QuickPickButtonProps) {
  return (
    <m.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className={`btn-glass-accent inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      <Zap className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      <span>Chốt nhanh 30 giây</span>
    </m.button>
  );
}

export interface QuickPickRequestContext {
  lat: number;
  lng: number;
  mood?: MoodId;
  maxBudget?: number;
  radiusKm: number;
  category?: PlaceCategory;
}

interface QuickPickModalProps {
  isOpen: boolean;
  onClose: () => void;
  requestContext: QuickPickRequestContext;
  fallbackCandidates: { place: PlaceItem; distanceKm: number }[];
}

interface PickedCandidate {
  place: PlaceItem;
  distanceKm: number;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function QuickPickModal({
  isOpen,
  onClose,
  requestContext,
  fallbackCandidates,
}: QuickPickModalProps) {
  const [picked, setPicked] = useState<PickedCandidate | null>(null);
  const [alternativesCount, setAlternativesCount] = useState(0);
  const [fallback, setFallback] = useState<GoogleMapsFallback | null>(null);
  const [excludePlaceIds, setExcludePlaceIds] = useState<string[]>([]);
  const [isShuffling, setIsShuffling] = useState(false);
  const [isExhausted, setIsExhausted] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const timerRef = useRef<number | null>(null);
  const requestSeqRef = useRef(0);
  const fallbackCandidatesRef = useRef(fallbackCandidates);
  fallbackCandidatesRef.current = fallbackCandidates;

  const clearShuffleTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const waitForShuffle = useCallback(
    (delayMs: number) =>
      new Promise<void>((resolve) => {
        if (delayMs <= 0) {
          resolve();
          return;
        }
        clearShuffleTimer();
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          resolve();
        }, delayMs);
      }),
    [clearShuffleTimer]
  );

  const runQuickPick = useCallback(
    async (excludedIds: string[]) => {
      const seq = ++requestSeqRef.current;
      setIsShuffling(true);
      setIsExhausted(false);
      setImgFailed(false);

      const minDelayMs = prefersReducedMotion() ? 0 : 420;

      try {
        const [response] = await Promise.all([
          quickPickApi({
            lat: requestContext.lat,
            lng: requestContext.lng,
            mood: requestContext.mood,
            maxBudget: requestContext.maxBudget,
            radiusKm: requestContext.radiusKm,
            category: requestContext.category,
            excludePlaceIds: excludedIds,
          }),
          waitForShuffle(minDelayMs),
        ]);

        if (seq !== requestSeqRef.current) return;

        if (response.picked) {
          const mappedPlace = mapRecommendedDtoToPlaceItem(response.picked);
          const distanceKm =
            typeof mappedPlace.distanceKm === 'number'
              ? mappedPlace.distanceKm
              : calculateDistanceKm(
                  { lat: requestContext.lat, lng: requestContext.lng },
                  { lat: mappedPlace.lat, lng: mappedPlace.lng }
                );
          setPicked({ place: mappedPlace, distanceKm });
          setAlternativesCount(Math.max(0, response.alternativesCount));
          setFallback(null);
          setIsExhausted(false);
        } else {
          setPicked(null);
          setAlternativesCount(0);
          setFallback(response.fallback ?? null);
          setIsExhausted(excludedIds.length > 0 && !response.fallback);
        }
      } catch {
        // Offline / network fallback to local candidates
        await waitForShuffle(minDelayMs);
        if (seq !== requestSeqRef.current) return;

        const excludedSet = new Set(excludedIds);
        const remaining = fallbackCandidatesRef.current.filter(
          (item) => !excludedSet.has(item.place.id)
        );

        if (remaining.length > 0) {
          setPicked(remaining[0]);
          setAlternativesCount(Math.max(0, remaining.length - 1));
          setFallback(null);
          setIsExhausted(false);
        } else {
          setPicked(null);
          setAlternativesCount(0);
          setFallback(null);
          setIsExhausted(
            excludedIds.length > 0 && fallbackCandidatesRef.current.length > 0
          );
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsShuffling(false);
        }
      }
    },
    [
      requestContext.category,
      requestContext.lat,
      requestContext.lng,
      requestContext.maxBudget,
      requestContext.mood,
      requestContext.radiusKm,
      waitForShuffle,
    ]
  );

  // Trigger initial pick whenever modal opens; cleanup timers & invalidate in-flight calls on close/unmount
  useEffect(() => {
    if (!isOpen) {
      requestSeqRef.current += 1;
      clearShuffleTimer();
      setIsShuffling(false);
      return;
    }

    setExcludePlaceIds([]);
    void runQuickPick([]);

    return () => {
      requestSeqRef.current += 1;
      clearShuffleTimer();
    };
  }, [isOpen, runQuickPick, clearShuffleTimer]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleReroll = () => {
    if (isShuffling || !picked) return;
    const nextExcluded = excludePlaceIds.includes(picked.place.id)
      ? excludePlaceIds
      : [...excludePlaceIds, picked.place.id];
    setExcludePlaceIds(nextExcluded);
    void runQuickPick(nextExcluded);
  };

  const handleResetLoop = () => {
    if (isShuffling) return;
    setExcludePlaceIds([]);
    void runQuickPick([]);
  };

  const safeGoogleMapsUrl = picked
    ? sanitizeExternalUrl(picked.place.googleMapsUrl)
    : null;

  const validFallbackSuggestions = (fallback?.suggestions ?? [])
    .map((item) => ({
      ...item,
      safeUrl: sanitizeExternalUrl(item.googleMapsSearchUrl),
    }))
    .filter((item): item is typeof item & { safeUrl: string } =>
      Boolean(item.safeUrl)
    );

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <m.div
          key="quick-pick-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-pick-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <m.div
            key="quick-pick-dialog"
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-line-subtle bg-surface text-ink-primary shadow-mg-float backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <m.span
                  animate={isShuffling ? { rotate: 360 } : { rotate: 0 }}
                  transition={
                    isShuffling
                      ? { duration: 1.1, repeat: Infinity, ease: 'linear' }
                      : { duration: 0.25 }
                  }
                  className="btn-glass-accent flex h-9 w-9 items-center justify-center rounded-full"
                >
                  <Dices className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                </m.span>
                <div>
                  <h2
                    id="quick-pick-title"
                    className="font-heading text-base font-semibold tracking-tight text-ink-primary"
                  >
                    Chốt nhanh 30 giây
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {alternativesCount > 0 && picked
                      ? `Còn ${alternativesCount} lựa chọn phù hợp khác`
                      : 'Gợi ý chọn lọc theo bối cảnh hiện tại'}
                  </p>
                </div>
              </div>

              <m.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={onClose}
                aria-label="Đóng hộp thoại chốt nhanh"
                className="btn-glass-light inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary hover:text-ink-primary"
              >
                <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              </m.button>
            </div>

            {/* Body */}
            <div className="p-5">
              <AnimatePresence mode="wait">
                {isShuffling ? (
                  <m.div
                    key="quick-pick-shuffling"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col items-center justify-center py-10 text-center"
                    aria-live="polite"
                  >
                    <m.span
                      animate={{ rotate: 360 }}
                      transition={{
                        duration: 1.4,
                        repeat: Infinity,
                        ease: 'linear',
                      }}
                      className="btn-glass-accent flex h-14 w-14 items-center justify-center rounded-2xl"
                    >
                      <Dices className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
                    </m.span>
                    <p className="mt-4 font-heading text-sm font-semibold text-ink-primary">
                      Đang chọn điểm đến phù hợp nhất...
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">
                      Cân nhắc thời tiết, tâm trạng và ngân sách của bạn
                    </p>
                  </m.div>
                ) : picked ? (
                  <m.div
                    key={`picked-${picked.place.id}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className="relative space-y-4"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-subtle">
                      {!imgFailed ? (
                        <img
                          src={picked.place.imageUrl}
                          alt={picked.place.name}
                          onError={() => setImgFailed(true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-subtle p-4 text-center">
                          <MapPin
                            className="mb-1.5 h-6 w-6 text-ink-muted"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          <span className="font-heading text-sm font-medium text-ink-secondary">
                            {picked.place.name}
                          </span>
                        </div>
                      )}

                      <span className="absolute left-3 top-3 rounded-full border border-white/20 bg-slate-950/35 px-2.5 py-0.5 text-[11px] font-medium text-white/95 backdrop-blur-md">
                        {CATEGORY_META[picked.place.category].label}
                      </span>

                      <span className="absolute right-3 top-3 rounded-full border border-white/20 bg-slate-950/35 px-2.5 py-0.5 font-mono text-[11px] font-medium text-white/95 tabular-nums backdrop-blur-md">
                        {picked.distanceKm.toFixed(1)} km
                      </span>
                    </div>

                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-heading text-[17px] font-semibold tracking-tight text-ink-primary">
                          {picked.place.name}
                        </h3>
                        <span className="inline-flex shrink-0 items-center gap-1 pt-0.5 font-mono text-xs font-medium text-ink-primary tabular-nums">
                          <Star
                            className="h-3.5 w-3.5 fill-amber-400/90 text-amber-400"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          {picked.place.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {picked.place.district} · {picked.place.address}
                      </p>
                      <p className="mt-2.5 text-[13px] leading-relaxed text-ink-secondary">
                        {picked.place.reason}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/10 pt-3 text-sm">
                      <span className="text-xs text-ink-muted">Ước tính / người</span>
                      <span className="font-mono text-sm font-semibold text-ink-primary tabular-nums">
                        {formatShortVnd(getEstimatedPerPerson(picked.place.price))}
                      </span>
                    </div>

                    {/* Translucent Glass Actions */}
                    <div className="flex flex-col gap-2 pt-0.5 sm:flex-row">
                      {safeGoogleMapsUrl ? (
                        <m.a
                          href={safeGoogleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          whileTap={{ scale: 0.97 }}
                          className="btn-glass-accent inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold"
                        >
                          <span>Chỉ đường ngay</span>
                          <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </m.a>
                      ) : (
                        <Link
                          to={`/places/${picked.place.id}`}
                          onClick={onClose}
                          className="btn-glass-accent inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold"
                        >
                          Xem địa điểm
                        </Link>
                      )}

                      {alternativesCount > 0 ? (
                        <m.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={handleReroll}
                          className="btn-glass-light inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-medium"
                        >
                          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                          Đổi quán khác
                        </m.button>
                      ) : excludePlaceIds.length > 0 ? (
                        <m.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={handleResetLoop}
                          className="btn-glass-light inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-medium"
                        >
                          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                          Quay lại từ đầu
                        </m.button>
                      ) : null}
                    </div>

                    <div className="text-center">
                      <Link
                        to={`/places/${picked.place.id}`}
                        onClick={onClose}
                        className="text-xs font-medium text-ink-secondary transition-colors hover:text-brand-strong"
                      >
                        Xem chi tiết giá & đánh giá →
                      </Link>
                    </div>
                  </m.div>
                ) : isExhausted ? (
                  <m.div
                    key="quick-pick-exhausted"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="space-y-4 py-4 text-center"
                  >
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-line-subtle bg-white/10 text-brand-strong">
                      <RotateCcw className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-heading text-base font-semibold text-ink-primary">
                        Bạn đã xem hết các quán khớp bộ lọc
                      </h3>
                      <p className="mt-1 text-sm text-ink-secondary">
                        Quay lại từ đầu để xem lại từ Top 1 hoặc nới rộng bán kính / ngân sách nhé.
                      </p>
                    </div>
                    <m.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={handleResetLoop}
                      className="btn-glass-accent inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold"
                    >
                      <RotateCcw className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                      Quay lại từ đầu
                    </m.button>
                  </m.div>
                ) : fallback ? (
                  <m.div
                    key="quick-pick-fallback"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="space-y-4 py-2 text-center"
                  >
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-line-subtle bg-white/10 text-brand-strong">
                      <Compass className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-heading text-base font-semibold text-ink-primary">
                        Tìm nhanh trên Google Maps
                      </h3>
                      <p className="mt-1 text-sm text-ink-secondary">
                        {fallback.message}
                      </p>
                    </div>

                    {validFallbackSuggestions.length > 0 && (
                      <div className="space-y-2 text-left">
                        {validFallbackSuggestions.map((suggestion) => (
                          <a
                            key={`${suggestion.keyword}-${suggestion.label}`}
                            href={suggestion.safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-glass-light flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-ink-primary"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Compass
                                className="h-4 w-4 shrink-0 text-brand-strong"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                              <span>{suggestion.label}</span>
                            </span>
                            <ExternalLink
                              className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                          </a>
                        ))}
                      </div>
                    )}

                    {excludePlaceIds.length > 0 && (
                      <m.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={handleResetLoop}
                        className="btn-glass-light inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium"
                      >
                        <RotateCcw className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                        Quay lại từ đầu
                      </m.button>
                    )}
                  </m.div>
                ) : (
                  <m.div
                    key="quick-pick-empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="py-6 text-center"
                  >
                    <p className="text-sm text-ink-secondary">
                      Chưa tìm thấy quán khớp bộ lọc hiện tại. Hãy nới rộng ngân sách hoặc bán kính để MoodGo gợi ý thêm nhé.
                    </p>
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
