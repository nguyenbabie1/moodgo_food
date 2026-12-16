import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AnimatePresence, m } from 'framer-motion';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarRange,
  Check,
  Clock,
  Copy,
  CopyPlus,
  ExternalLink,
  Loader2,
  LogIn,
  MapPin,
  Navigation,
  Route,
  ShieldCheck,
  Sparkles,
  Star,
  User,
} from 'lucide-react';
import { extractApiErrorMessage } from '../../api/client';
import {
  cloneSharedDayPlanApi,
  getMoodLabel,
  getPlanAuthorName,
  getSharedDayPlanApi,
  recalculateDayPlanMetrics,
  resolveDayPlanGoogleMapsUrl,
  resolveDayPlanPlaceImage,
  TIME_SLOT_META,
} from '../../api/dayPlans';
import { DayPlanRouteMap } from '../../components/DayPlanRouteMap';
import { useAuth } from '../../context/AuthContext';
import {
  CATEGORY_META,
  formatVnd,
  getFallbackPlaceImage,
} from '../../data/samplePlaces';
import { sanitizeExternalUrl } from '../../utils/url';

export function SharedPlanPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [selectedSlotOrder, setSelectedSlotOrder] = useState<number | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const planQuery = useQuery({
    queryKey: ['shared-day-plan', slug],
    queryFn: () => getSharedDayPlanApi(slug ?? ''),
    enabled: Boolean(slug && slug.trim().length > 0),
    retry: false,
  });

  const normalizedPlan = useMemo(() => {
    const plan = planQuery.data;
    if (!plan) return null;
    const metrics = recalculateDayPlanMetrics(plan.items, plan.totalBudget);
    const estimatedTotal =
      typeof plan.estimatedTotal === 'number' && Number.isFinite(plan.estimatedTotal)
        ? plan.estimatedTotal
        : metrics.estimatedTotal;
    const overBudget = estimatedTotal > plan.totalBudget;
    const overBudgetAmount =
      typeof plan.overBudgetAmount === 'number' &&
      Number.isFinite(plan.overBudgetAmount)
        ? Math.max(0, plan.overBudgetAmount)
        : Math.max(0, estimatedTotal - plan.totalBudget);
    const totalDistanceKm =
      typeof plan.totalDistanceKm === 'number' &&
      Number.isFinite(plan.totalDistanceKm)
        ? Math.round(plan.totalDistanceKm * 10) / 10
        : metrics.totalDistanceKm;

    return {
      ...plan,
      items: metrics.items,
      estimatedTotal,
      overBudget,
      overBudgetAmount,
      totalDistanceKm,
    };
  }, [planQuery.data]);

  const cloneMutation = useMutation({
    mutationFn: () => cloneSharedDayPlanApi(slug ?? ''),
    onSuccess: (cloned) => {
      showToast('success', 'Đã sao chép lịch trình về tài khoản của bạn!');
      navigate(`/day-planner?planId=${encodeURIComponent(cloned.id)}`);
    },
    onError: (error: unknown) => {
      showToast(
        'error',
        extractApiErrorMessage(
          error,
          'Không thể sao chép lịch trình lúc này. Vui lòng thử lại.'
        )
      );
    },
  });

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      showToast('success', 'Đã sao chép liên kết lịch trình!');
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      showToast('error', 'Không thể tự động sao chép liên kết.');
    }
  };

  const handleCloneClick = () => {
    if (!isAuthenticated) {
      showToast('error', 'Vui lòng đăng nhập để sao chép lịch trình về tài khoản.');
      navigate('/login');
      return;
    }
    cloneMutation.mutate();
  };

  // Loading state
  if (planQuery.isLoading) {
    return (
      <div className="space-y-6 pb-8" aria-label="Đang tải lịch trình chia sẻ">
        <div className="h-36 animate-pulse rounded-3xl border border-line-subtle bg-surface" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-40 animate-pulse rounded-3xl border border-line-subtle bg-surface"
              />
            ))}
          </div>
          <div className="h-[460px] animate-pulse rounded-3xl border border-line-subtle bg-surface lg:col-span-5" />
        </div>
      </div>
    );
  }

  // 404 / Error state
  if (planQuery.isError || !normalizedPlan) {
    const errorMessage = planQuery.isError
      ? extractApiErrorMessage(
          planQuery.error,
          'Liên kết lịch trình không tồn tại hoặc đã bị chủ sở hữu xóa.'
        )
      : 'Không tìm thấy lịch trình chia sẻ này.';

    return (
      <section
        aria-label="Không tìm thấy lịch trình"
        className="mx-auto flex max-w-xl flex-col items-center justify-center rounded-3xl border border-line-subtle bg-surface px-6 py-14 text-center shadow-mg-card backdrop-blur-2xl"
      >
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-status-warning-border bg-status-warning-bg text-status-warning">
          <AlertTriangle className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="font-heading text-xl font-bold text-ink-primary">
          Không tìm thấy lịch trình này
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">{errorMessage}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to="/day-planner"
            className="btn-glass-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 text-sm font-bold text-brand-strong"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Tự tạo lịch trình mới</span>
          </Link>
          <Link
            to="/"
            className="btn-glass-light inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-sm font-semibold text-ink-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Về trang chủ</span>
          </Link>
        </div>
      </section>
    );
  }

  const authorName = getPlanAuthorName(normalizedPlan);
  const moodLabel = getMoodLabel(normalizedPlan.mood);
  const progressPercent =
    normalizedPlan.totalBudget > 0
      ? Math.min(
          100,
          Math.round(
            (normalizedPlan.estimatedTotal / normalizedPlan.totalBudget) * 100
          )
        )
      : 0;

  return (
    <div className="space-y-6 pb-8">
      {/* Floating Toast */}
      <AnimatePresence>
        {toast && (
          <m.div
            key="shared-plan-toast"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className={`fixed right-4 top-20 z-[60] flex max-w-sm items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium shadow-mg-float backdrop-blur-2xl ${
              toast.type === 'error'
                ? 'border-status-danger-border bg-slate-950/90 text-status-danger'
                : 'border-status-success-border bg-slate-950/90 text-status-success'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </m.div>
        )}
      </AnimatePresence>

      {/* Back Link */}
      <div>
        <Link
          to="/day-planner"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:text-brand-strong"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tạo lịch trình riêng của bạn</span>
        </Link>
      </div>

      {/* Hero Header Card */}
      <header className="space-y-5 rounded-3xl border border-line-subtle bg-surface p-5 shadow-mg-card backdrop-blur-2xl sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line-subtle bg-white/[0.06] px-3 py-1 text-xs font-semibold text-brand-strong">
                <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lịch trình chia sẻ công khai</span>
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-line-subtle bg-white/[0.05] px-3 py-1 text-xs text-ink-secondary">
                <User className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                <span>
                  Tạo bởi <strong className="text-ink-primary">{authorName}</strong>
                </span>
              </span>

              {moodLabel && (
                <span className="rounded-full border border-line-subtle bg-white/[0.06] px-3 py-1 text-xs font-medium text-ink-secondary">
                  Tâm trạng: <strong className="text-ink-primary">{moodLabel}</strong>
                </span>
              )}

              {normalizedPlan.weatherContext && (
                <span className="rounded-full border border-status-info-border bg-status-info-bg px-3 py-1 text-xs font-medium text-status-info">
                  {normalizedPlan.weatherContext}
                </span>
              )}
            </div>

            <h1 className="font-heading text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
              {normalizedPlan.title}
            </h1>
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <m.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleCopyLink}
              className="btn-glass-light inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold text-ink-primary sm:text-sm"
            >
              {copiedLink ? (
                <Check
                  className="h-4 w-4 text-status-success"
                  aria-hidden="true"
                />
              ) : (
                <Copy className="h-4 w-4 text-brand-strong" aria-hidden="true" />
              )}
              <span>{copiedLink ? 'Đã sao chép link' : 'Sao chép link'}</span>
            </m.button>

            <m.button
              type="button"
              whileTap={{ scale: 0.96 }}
              disabled={cloneMutation.isPending}
              onClick={handleCloneClick}
              className="btn-glass-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-bold text-brand-strong disabled:opacity-60 sm:text-sm"
            >
              {cloneMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : isAuthenticated ? (
                <CopyPlus className="h-4 w-4" aria-hidden="true" />
              ) : (
                <LogIn className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isAuthenticated
                  ? 'Sao chép về lịch của tôi'
                  : 'Đăng nhập để sao chép lịch này'}
              </span>
            </m.button>
          </div>
        </div>

        {/* Budget & Route Summary Strip */}
        <div className="space-y-3 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-center gap-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                Dự toán tổng
              </p>
              <p
                className={`font-mono text-lg font-bold tabular-nums ${
                  normalizedPlan.overBudget
                    ? 'text-status-warning'
                    : 'text-status-success'
                }`}
              >
                {formatVnd(normalizedPlan.estimatedTotal)}
              </p>
            </div>

            <div className="h-8 w-px bg-white/10" aria-hidden="true" />

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                Ngân sách mục tiêu
              </p>
              <p className="font-mono text-lg font-bold text-ink-primary tabular-nums">
                {formatVnd(normalizedPlan.totalBudget)}
              </p>
            </div>

            <div className="h-8 w-px bg-white/10" aria-hidden="true" />

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                Tổng quãng đường
              </p>
              <p className="inline-flex items-center gap-1.5 font-mono text-base font-bold text-ink-primary tabular-nums">
                <Route className="h-4 w-4 text-brand-strong" aria-hidden="true" />
                <span>{normalizedPlan.totalDistanceKm.toFixed(1)} km</span>
              </p>
            </div>

            {normalizedPlan.overBudget && normalizedPlan.overBudgetAmount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-status-warning-border bg-status-warning-bg px-3 py-1 text-xs font-semibold text-status-warning">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Vượt ngân sách {formatVnd(normalizedPlan.overBudgetAmount)}</span>
              </span>
            )}
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <m.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ type: 'spring', stiffness: 280, damping: 30 }}
              className={`h-full rounded-full ${
                normalizedPlan.overBudget
                  ? 'bg-status-warning'
                  : 'bg-status-success'
              }`}
            />
          </div>
        </div>
      </header>

      {/* Main Split: Timeline + Route Map */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Vertical Timeline */}
        <section
          aria-label="Danh sách các chặng trong lịch trình chia sẻ"
          className="space-y-4 lg:col-span-7"
        >
          {normalizedPlan.items.map((item, idx) => {
            const slotMeta = TIME_SLOT_META[item.timeSlot];
            const slotLabel = item.slotLabel?.trim() || slotMeta.label;
            const isSelected = selectedSlotOrder === item.slotOrder;
            const categoryMeta =
              CATEGORY_META[item.place.category] ?? CATEGORY_META.FOOD;
            const imageUrl = resolveDayPlanPlaceImage(item.place);
            const safeMapsUrl = sanitizeExternalUrl(
              resolveDayPlanGoogleMapsUrl(item.place)
            );
            const isCommunityPrice = item.priceSource === 'COMMUNITY_MEDIAN';

            return (
              <div
                key={`${item.slotOrder}-${item.place.id}`}
                className="relative flex gap-3.5 sm:gap-4"
              >
                {/* Stepper Rail */}
                <div className="flex flex-col items-center">
                  <m.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setSelectedSlotOrder(item.slotOrder)}
                    aria-label={`Xem chặng ${item.slotOrder} trên bản đồ`}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 font-heading text-sm font-bold transition-all ${
                      isSelected
                        ? 'border-white bg-brand-primary text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.45)]'
                        : 'border-line-strong bg-surface text-brand-strong hover:border-brand-primary'
                    }`}
                  >
                    {item.slotOrder}
                  </m.button>
                  {idx < normalizedPlan.items.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="my-1.5 w-0.5 flex-1 rounded-full bg-gradient-to-b from-brand-primary/60 via-white/15 to-white/10"
                    />
                  )}
                </div>

                {/* Read-only Stop Card */}
                <m.article
                  layout
                  onClick={() => setSelectedSlotOrder(item.slotOrder)}
                  className={`group flex-1 cursor-pointer overflow-hidden rounded-3xl border bg-surface shadow-mg-card backdrop-blur-2xl transition-all ${
                    isSelected
                      ? 'border-brand-primary/70 ring-1 ring-brand-primary/40'
                      : 'border-line-subtle hover:border-line-strong'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.04] px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-brand-primary/35 bg-brand-primary/15 px-2.5 py-0.5 font-heading text-xs font-bold text-brand-strong">
                        {slotLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-muted tabular-nums">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {slotMeta.timeRange}
                      </span>
                    </div>

                    {typeof item.legDistanceKm === 'number' &&
                      Number.isFinite(item.legDistanceKm) &&
                      idx > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-line-subtle bg-white/[0.05] px-2.5 py-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
                          <Navigation
                            className="h-3 w-3 text-brand-strong"
                            aria-hidden="true"
                          />
                          +{item.legDistanceKm.toFixed(1)} km từ chặng {idx}
                        </span>
                      )}
                  </div>

                  <div className="flex flex-col gap-4 p-4 sm:flex-row">
                    <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-slate-900 sm:h-32 sm:w-32">
                      <img
                        src={imageUrl}
                        alt={item.place.name}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.src = getFallbackPlaceImage(
                            item.place.category,
                            item.place.id
                          );
                        }}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span
                        className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold backdrop-blur-md ${categoryMeta.badgeBg}`}
                      >
                        {categoryMeta.label}
                      </span>
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <Link
                            to={`/places/${item.place.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-heading text-base font-bold leading-snug text-ink-primary transition-colors hover:text-brand-strong"
                          >
                            {item.place.name}
                          </Link>

                          {typeof item.place.avgRating === 'number' &&
                            Number.isFinite(item.place.avgRating) && (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line-subtle bg-white/[0.06] px-2 py-0.5 font-mono text-xs font-semibold text-amber-300 tabular-nums">
                                <Star
                                  className="h-3 w-3 fill-amber-300 text-amber-300"
                                  aria-hidden="true"
                                />
                                {item.place.avgRating.toFixed(1)}
                              </span>
                            )}
                        </div>

                        <p className="flex items-start gap-1.5 text-xs text-ink-muted">
                          <MapPin
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="line-clamp-2">
                            {item.place.address}
                          </span>
                        </p>

                        {item.reason && item.reason.trim().length > 0 && (
                          <p className="pt-0.5 text-xs leading-relaxed text-ink-secondary">
                            {item.reason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-xl border border-line-subtle bg-white/[0.06] px-2.5 py-1 font-mono text-xs font-bold text-ink-primary tabular-nums">
                          Dự kiến: {formatVnd(item.estimatedCost)}
                        </span>

                        {isCommunityPrice && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-status-verified-border bg-status-verified-bg px-2.5 py-0.5 text-[11px] font-semibold text-status-verified">
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                            Giá cộng đồng
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Link
                          to={`/places/${item.place.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="btn-glass-light inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-ink-primary"
                        >
                          <span>Xem chi tiết</span>
                        </Link>

                        {safeMapsUrl && (
                          <a
                            href={safeMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="btn-glass-accent inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-brand-strong"
                          >
                            <ExternalLink
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Chỉ đường Google Maps</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </m.article>
              </div>
            );
          })}
        </section>

        {/* Sticky Route Map */}
        <div className="lg:sticky lg:top-20 lg:col-span-5">
          <DayPlanRouteMap
            items={normalizedPlan.items}
            selectedSlotOrder={selectedSlotOrder}
            onSelectStop={setSelectedSlotOrder}
            totalDistanceKm={normalizedPlan.totalDistanceKm}
          />
        </div>
      </div>
    </div>
  );
}
