import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Dices,
  ExternalLink,
  MapPin,
  RefreshCw,
  Sparkles,
  Star,
  X,
  Zap,
} from 'lucide-react';
import {
  CATEGORY_META,
  formatShortVnd,
  getEstimatedPerPerson,
  Place,
} from '../data/samplePlaces';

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
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        backgroundImage:
          'linear-gradient(135deg, var(--brand-primary-strong) 0%, var(--brand-accent) 100%)',
      }}
      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-6 text-sm font-bold text-white shadow-mg-float transition-transform duration-150 hover:opacity-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
      <span>Chốt nhanh 30 giây</span>
    </button>
  );
}

interface QuickPickModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidates: { place: Place; distanceKm: number }[];
}

export function QuickPickModal({
  isOpen,
  onClose,
  candidates,
}: QuickPickModalProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isShuffling, setIsShuffling] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCurrentIndex(0);
    setIsShuffling(true);
    const timer = window.setTimeout(() => {
      setIsShuffling(false);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [isOpen, candidates.length]);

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

  if (!isOpen) return null;

  const currentItem = candidates[currentIndex % Math.max(1, candidates.length)];

  const handleReroll = () => {
    if (candidates.length <= 1) return;
    setIsShuffling(true);
    window.setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % candidates.length);
      setIsShuffling(false);
    }, 240);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-pick-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-line-subtle bg-surface shadow-mg-float transition-all duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line-subtle bg-subtle px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-strong text-white">
              <Dices className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="quick-pick-title"
                className="font-heading text-base font-bold text-ink-primary"
              >
                Chốt nhanh 30 giây
              </h2>
              <p className="text-xs text-ink-muted">
                Top 1 địa điểm khớp bối cảnh hiện tại
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại chốt nhanh"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:bg-surface hover:text-ink-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {!currentItem ? (
            <div className="py-6 text-center">
              <p className="text-sm font-medium text-ink-secondary">
                Chưa tìm thấy quán khớp bộ lọc hiện tại. Hãy nới rộng ngân sách hoặc bỏ chọn bớt bộ lọc nhé!
              </p>
            </div>
          ) : isShuffling ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <RefreshCw
                className="h-8 w-8 animate-spin text-brand-strong"
                aria-hidden="true"
              />
              <p className="mt-3 font-heading text-sm font-semibold text-ink-primary">
                Đang chốt điểm đến hợp gu nhất...
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-subtle">
                <img
                  src={currentItem.place.imageUrl}
                  alt={currentItem.place.name}
                  className="h-full w-full object-cover"
                />
                <span
                  className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-semibold backdrop-blur-md ${
                    CATEGORY_META[currentItem.place.category].badgeBg
                  }`}
                >
                  {CATEGORY_META[currentItem.place.category].label}
                </span>
                <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 font-mono text-xs font-semibold text-white tabular-nums backdrop-blur-md">
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  {currentItem.distanceKm.toFixed(1)} km
                </span>
              </div>

              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-heading text-lg font-bold text-ink-primary">
                    {currentItem.place.name}
                  </h3>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-subtle px-2 py-0.5 font-mono text-xs font-semibold text-ink-primary">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                    {currentItem.place.rating.toFixed(1)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  {currentItem.place.address}
                </p>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-line-subtle bg-subtle px-3.5 py-2.5 text-xs font-medium text-ink-secondary">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" aria-hidden="true" />
                <span>{currentItem.place.reason}</span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-line-subtle px-3.5 py-2.5 text-sm">
                <span className="text-ink-secondary">Ước tính / người</span>
                <span className="font-mono font-semibold text-brand-strong tabular-nums">
                  {formatShortVnd(getEstimatedPerPerson(currentItem.place.price))}
                </span>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                <a
                  href={currentItem.place.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-brand-strong px-4 text-sm font-bold text-white shadow-mg-sm transition-transform duration-150 hover:opacity-95 active:scale-[0.98]"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Chốt đi luôn
                </a>

                <button
                  type="button"
                  onClick={handleReroll}
                  disabled={candidates.length <= 1}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-line-subtle bg-surface px-4 text-sm font-semibold text-ink-primary transition-all duration-150 hover:border-line-strong hover:bg-subtle active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Đổi quán khác
                </button>
              </div>

              <div className="text-center">
                <Link
                  to={`/places/${currentItem.place.id}`}
                  onClick={onClose}
                  className="text-xs font-semibold text-brand-strong hover:underline"
                >
                  Xem chi tiết giá & đánh giá →
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
