import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Compass,
  Dices,
  ExternalLink,
  MapPin,
  RefreshCw,
  RotateCcw,
  Sparkles,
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
      whileHover={disabled ? undefined : { scale: 1.02 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 440, damping: 26 }}
      style={{
        backgroundImage:
          'linear-gradient(135deg, var(--brand-primary-strong) 0%, var(--brand-accent) 100%)',
      }}
      className={`relative inline-flex min-h-[48px] items-center justify-center gap-2 overflow-hidden rounded-full px-6 text-sm font-bold text-white shadow-mg-float transition-opacity duration-150 hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {/* Subtle GPU shimmer sweep */}
      {!disabled && (
        <span
          aria-hidden="true"
          className="moodgo-cta-shimmer pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />
      )}
      <Zap className="relative z-10 h-4 w-4 fill-current" aria-hidden="true" />
      <span className="relative z-10">Chốt nhanh 30 giây</span>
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

const BURST_RAYS = [
  { angle: 0, distance: 34 },
  { angle: 45, distance: 30 },
  { angle: 90, distance: 34 },
  { angle: 135, distance: 30 },
  { angle: 180, distance: 34 },
  { angle: 225, distance: 30 },
  { angle: 270, distance: 34 },
  { angle: 315, distance: 30 },
];

function CelebrationBurst() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-2 right-5 z-20 flex h-12 w-12 items-center justify-center"
    >
      <m.svg
        viewBox="0 0 80 80"
        className="h-16 w-16 text-amber-400"
        initial={{ scale: 0.4, opacity: 0.95 }}
        animate={{ scale: 1.25, opacity: 0 }}
        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
      >
        {BURST_RAYS.map((ray) => {
          const rad = (ray.angle * Math.PI) / 180;
          const x1 = 40 + Math.cos(rad) * 14;
          const y1 = 40 + Math.sin(rad) * 14;
          const x2 = 40 + Math.cos(rad) * ray.distance;
          const y2 = 40 + Math.sin(rad) * ray.distance;
          return (
            <line
              key={ray.angle}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          );
        })}
        <circle
          cx="40"
          cy="40"
          r="20"
          fill="none"
          stroke="var(--brand-accent)"
          strokeWidth="2"
          strokeDasharray="4 6"
        />
      </m.svg>
    </div>
  );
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
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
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

  return (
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 backdrop-blur-sm sm:items-center"
          onClick={onClose}
        >
          <m.div
            key="quick-pick-dialog"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-line-subtle bg-surface shadow-mg-float"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-line-subtle bg-subtle px-5 py-4">
              <div className="flex items-center gap-2.5">
                <m.span
                  animate={isShuffling ? { rotate: [0, -14, 14, 0] } : { rotate: 0 }}
                  transition={
                    isShuffling
                      ? { duration: 0.55, repeat: Infinity, ease: 'easeInOut' }
                      : { duration: 0.2 }
                  }
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-strong text-white shadow-mg-sm"
                >
                  <Dices className="h-4 w-4" aria-hidden="true" />
                </m.span>
                <div>
                  <h2
                    id="quick-pick-title"
                    className="font-heading text-base font-bold text-ink-primary"
                  >
                    Chốt nhanh 30 giây
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {alternativesCount > 0 && picked
                      ? `Còn ${alternativesCount} lựa chọn phù hợp khác`
                      : 'Top 1 địa điểm khớp bối cảnh hiện tại'}
                  </p>
                </div>
              </div>

              <m.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={onClose}
                aria-label="Đóng hộp thoại chốt nhanh"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface hover:text-ink-primary"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </m.button>
            </div>

            {/* Body */}
            <div className="p-5" style={{ perspective: 900 }}>
              <AnimatePresence mode="wait">
                {isShuffling ? (
                  <m.div
                    key="quick-pick-shuffling"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.18 }}
                    className="flex flex-col items-center justify-center py-10 text-center"
                    aria-live="polite"
                  >
                    <div className="relative flex h-20 w-20 items-center justify-center">
                      {/* GPU Pulse ring */}
                      <m.span
                        aria-hidden="true"
                        animate={{ scale: [0.85, 1.38], opacity: [0.55, 0] }}
                        transition={{
                          duration: 0.9,
                          repeat: Infinity,
                          ease: 'easeOut',
                        }}
                        className="absolute inset-0 rounded-2xl border-2 border-brand-primary"
                      />
                      {/* Flipping card tile */}
                      <m.span
                        animate={{
                          rotateY: [0, 180, 360],
                          scale: [1, 1.07, 1],
                        }}
                        transition={{
                          duration: 0.85,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                        className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-strong text-white shadow-mg-card"
                      >
                        <Dices className="h-7 w-7" aria-hidden="true" />
                      </m.span>
                    </div>
                    <p className="mt-4 font-heading text-sm font-semibold text-ink-primary">
                      Đang chốt điểm đến hợp gu nhất...
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">
                      Cân nhắc thời tiết, tâm trạng & ngân sách của bạn
                    </p>
                  </m.div>
                ) : picked ? (
                  <m.div
                    key={`picked-${picked.place.id}`}
                    initial={{ opacity: 0, rotateY: -22, scale: 0.93 }}
                    animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                    exit={{ opacity: 0, rotateY: 18, scale: 0.95 }}
                    transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                    className="relative space-y-4"
                  >
                    <CelebrationBurst />

                    <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-subtle">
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
                            className="mb-1.5 h-8 w-8 text-brand-strong opacity-75"
                            aria-hidden="true"
                          />
                          <span className="font-heading text-sm font-semibold text-ink-primary">
                            {picked.place.name}
                          </span>
                        </div>
                      )}

                      <span
                        className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-semibold backdrop-blur-md ${
                          CATEGORY_META[picked.place.category].badgeBg
                        }`}
                      >
                        {CATEGORY_META[picked.place.category].label}
                      </span>

                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 font-mono text-xs font-semibold text-white tabular-nums backdrop-blur-md">
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                        {picked.distanceKm.toFixed(1)} km
                      </span>

                      {typeof picked.place.matchPercent === 'number' && (
                        <m.span
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{
                            delay: 0.12,
                            type: 'spring',
                            stiffness: 420,
                            damping: 22,
                          }}
                          className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-brand-strong/95 px-3 py-1 font-mono text-xs font-bold text-white shadow-mg-sm tabular-nums backdrop-blur-md"
                        >
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          {picked.place.matchPercent}% hợp gu
                        </m.span>
                      )}
                    </div>

                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-heading text-lg font-bold text-ink-primary">
                          {picked.place.name}
                        </h3>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-subtle px-2 py-0.5 font-mono text-xs font-semibold text-ink-primary">
                          <Star
                            className="h-3.5 w-3.5 fill-amber-400 text-amber-500"
                            aria-hidden="true"
                          />
                          {picked.place.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-muted">
                        {picked.place.address}
                      </p>
                    </div>

                    <div className="flex items-start gap-2 rounded-xl border border-line-subtle bg-subtle px-3.5 py-2.5 text-xs font-medium text-ink-secondary">
                      <Sparkles
                        className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong"
                        aria-hidden="true"
                      />
                      <span>{picked.place.reason}</span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-line-subtle px-3.5 py-2.5 text-sm">
                      <span className="text-ink-secondary">Ước tính / người</span>
                      <span className="font-mono font-semibold text-brand-strong tabular-nums">
                        {formatShortVnd(getEstimatedPerPerson(picked.place.price))}
                      </span>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                      {safeGoogleMapsUrl ? (
                        <m.a
                          href={safeGoogleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          whileTap={{ scale: 0.97 }}
                          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-brand-strong px-4 text-sm font-bold text-white shadow-mg-sm transition-opacity duration-150 hover:opacity-95"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          Chốt đi ngay
                        </m.a>
                      ) : (
                        <Link
                          to={`/places/${picked.place.id}`}
                          onClick={onClose}
                          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-brand-strong px-4 text-sm font-bold text-white shadow-mg-sm"
                        >
                          Xem địa điểm
                        </Link>
                      )}

                      {alternativesCount > 0 ? (
                        <m.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={handleReroll}
                          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-line-subtle bg-surface px-4 text-sm font-semibold text-ink-primary transition-colors duration-150 hover:border-line-strong hover:bg-subtle"
                        >
                          <RefreshCw className="h-4 w-4" aria-hidden="true" />
                          Đổi quán khác
                        </m.button>
                      ) : excludePlaceIds.length > 0 ? (
                        <m.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={handleResetLoop}
                          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-line-subtle bg-surface px-4 text-sm font-semibold text-ink-primary transition-colors duration-150 hover:border-line-strong hover:bg-subtle"
                        >
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          Quay lại từ đầu
                        </m.button>
                      ) : null}
                    </div>

                    <div className="text-center">
                      <Link
                        to={`/places/${picked.place.id}`}
                        onClick={onClose}
                        className="text-xs font-semibold text-brand-strong hover:underline"
                      >
                        Xem chi tiết giá & đánh giá →
                      </Link>
                    </div>
                  </m.div>
                ) : isExhausted ? (
                  <m.div
                    key="quick-pick-exhausted"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="space-y-4 py-4 text-center"
                  >
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-subtle text-brand-strong">
                      <RotateCcw className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-heading text-base font-bold text-ink-primary">
                        Bạn đã xem hết các quán khớp bộ lọc!
                      </h3>
                      <p className="mt-1 text-sm text-ink-secondary">
                        Bấm quay lại từ đầu để xem lại từ Top 1 hoặc nới rộng bán kính / ngân sách nhé.
                      </p>
                    </div>
                    <m.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={handleResetLoop}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand-strong px-4 text-sm font-bold text-white shadow-mg-sm transition-opacity duration-150 hover:opacity-95"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      Quay lại từ đầu
                    </m.button>
                  </m.div>
                ) : fallback ? (
                  <m.div
                    key="quick-pick-fallback"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="space-y-4 py-2 text-center"
                  >
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-subtle text-brand-strong">
                      <Compass className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-heading text-base font-bold text-ink-primary">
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
                            className="flex min-h-[46px] items-center justify-between gap-2 rounded-xl border border-line-subtle bg-subtle/70 px-4 py-2.5 text-sm font-semibold text-ink-primary transition-colors hover:border-brand-strong hover:bg-subtle"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Compass
                                className="h-4 w-4 shrink-0 text-brand-strong"
                                aria-hidden="true"
                              />
                              <span>{suggestion.label}</span>
                            </span>
                            <ExternalLink
                              className="h-4 w-4 shrink-0 text-ink-muted"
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
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-line-subtle bg-surface px-4 text-sm font-semibold text-ink-primary hover:border-line-strong hover:bg-subtle"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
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
                    <p className="text-sm font-medium text-ink-secondary">
                      Chưa tìm thấy quán khớp bộ lọc hiện tại. Hãy nới rộng ngân sách hoặc bán kính để MoodGo gợi ý thêm nhé!
                    </p>
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
