import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, m } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  Camera,
  Check,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  LogIn,
  Receipt,
  Sparkles,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { extractApiErrorMessage } from '../api/client';
import { resolveMediaUrl, uploadMediaApi } from '../api/media';
import {
  confirmPlacePriceApi,
  getPlacePricingApi,
  PlacePricingSummary,
  submitPriceUpdateApi,
} from '../api/pricing';
import { useAuth } from '../context/AuthContext';
import {
  formatVnd,
  getEstimatedPerPerson,
  PriceBreakdown,
} from '../data/samplePlaces';
import { SPRING_SNAPPY } from './PageTransition';

interface PriceBreakdownCardProps {
  placeId: string;
  price: PriceBreakdown;
  placeName: string;
  isSamplePlace?: boolean;
}

function parseNonNegativeInt(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function PriceBreakdownCard({
  placeId,
  price,
  placeName,
  isSamplePlace = false,
}: PriceBreakdownCardProps) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const [hasConfirmed, setHasConfirmed] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState(false);

  // Form fields for 4 price tiers + optional proof image
  const [entranceFeeInput, setEntranceFeeInput] = useState(
    String(price.entranceFee)
  );
  const [parkingFeeInput, setParkingFeeInput] = useState(
    String(price.parkingFeeMax)
  );
  const [avgSpendInput, setAvgSpendInput] = useState(
    String(Math.round((price.avgSpendMin + price.avgSpendMax) / 2))
  );
  const [weekendSurchargeInput, setWeekendSurchargeInput] = useState(
    String(price.weekendSurcharge)
  );
  const [proofImageKey, setProofImageKey] = useState<string | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [proofUploadError, setProofUploadError] = useState<string | null>(null);

  const pricingQuery = useQuery<PlacePricingSummary>({
    queryKey: ['pricing', placeId],
    queryFn: () => getPlacePricingApi(placeId),
    enabled: Boolean(placeId) && !isSamplePlace,
    staleTime: 30 * 1000,
    retry: 1,
  });

  const livePricing = pricingQuery.data;

  // Derived display values (live API pricing with safe fallback to place.price)
  const entranceFee = livePricing?.entranceFee ?? price.entranceFee;
  const parkingFee = livePricing?.parkingFee ?? price.parkingFeeMax;
  const avgSpendPerPerson =
    livePricing?.avgSpendPerPerson ??
    Math.round((price.avgSpendMin + price.avgSpendMax) / 2);
  const weekendSurcharge =
    livePricing?.weekendSurcharge ?? price.weekendSurcharge;
  const estimatedTotal =
    livePricing?.estimatedTotal ?? getEstimatedPerPerson(price);
  const confirmCount = livePricing?.confirmCount ?? price.verifiedConfirmCount;
  const sampleCount = livePricing?.sampleCount ?? 0;
  const updatedDaysAgo = livePricing?.updatedDaysAgo ?? price.priceUpdatedDaysAgo;
  const isCommunityMedian = livePricing?.tier === 'COMMUNITY_MEDIAN';
  const isStale = isCommunityMedian && updatedDaysAgo !== null && updatedDaysAgo > 30;
  const safeProofImageUrl = resolveMediaUrl(livePricing?.latestProofImageUrl);

  // Sync form defaults when opening the update panel or when pricing refreshes
  useEffect(() => {
    if (!isUpdating) {
      setEntranceFeeInput(String(entranceFee));
      setParkingFeeInput(String(parkingFee));
      setAvgSpendInput(String(avgSpendPerPerson));
      setWeekendSurchargeInput(String(weekendSurcharge));
    }
  }, [
    avgSpendPerPerson,
    entranceFee,
    isUpdating,
    parkingFee,
    weekendSurcharge,
  ]);

  const confirmMutation = useMutation({
    mutationFn: () => confirmPlacePriceApi(placeId),
    onSuccess: (updated) => {
      queryClient.setQueryData(['pricing', placeId], updated);
      void queryClient.invalidateQueries({ queryKey: ['pricing', placeId] });
      void queryClient.invalidateQueries({ queryKey: ['place', placeId] });
      setHasConfirmed(true);
      setActionError(null);
      setAuthNotice(null);
    },
    onError: (err: unknown) => {
      setActionError(
        extractApiErrorMessage(err, 'Không thể xác nhận giá lúc này.')
      );
    },
  });

  const submitPriceMutation = useMutation({
    mutationFn: () =>
      submitPriceUpdateApi(placeId, {
        entranceFee: parseNonNegativeInt(entranceFeeInput),
        parkingFee: parseNonNegativeInt(parkingFeeInput),
        avgSpendPerPerson: parseNonNegativeInt(avgSpendInput),
        weekendSurcharge: parseNonNegativeInt(weekendSurchargeInput),
        proofImageKey: proofImageKey ?? undefined,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['pricing', placeId], updated);
      void queryClient.invalidateQueries({ queryKey: ['pricing', placeId] });
      void queryClient.invalidateQueries({ queryKey: ['place', placeId] });
      setIsUpdating(false);
      setUpdateSuccess(true);
      setActionError(null);
      setProofImageKey(null);
      setProofPreviewUrl(null);
      setProofUploadError(null);
    },
    onError: (err: unknown) => {
      setActionError(
        extractApiErrorMessage(err, 'Không thể gửi cập nhật giá lúc này.')
      );
    },
  });

  const handleConfirm = () => {
    if (hasConfirmed || confirmMutation.isPending) return;
    setActionError(null);

    if (!isAuthenticated) {
      setAuthNotice('Đăng nhập để xác nhận giá thực tế và cộng điểm uy tín.');
      return;
    }

    if (isSamplePlace) {
      setHasConfirmed(true);
      return;
    }

    confirmMutation.mutate();
  };

  const handleToggleUpdateForm = () => {
    setActionError(null);
    setAuthNotice(null);
    setUpdateSuccess(false);
    setIsUpdating((prev) => !prev);
  };

  const handleProofFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setProofUploadError('Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP...).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setProofUploadError('Ảnh tối đa 10MB. Vui lòng chọn ảnh nhẹ hơn.');
      return;
    }

    setProofUploadError(null);
    setIsUploadingProof(true);
    try {
      const uploaded = await uploadMediaApi(file);
      setProofImageKey(uploaded.objectKey);
      setProofPreviewUrl(
        resolveMediaUrl(uploaded.url) ?? resolveMediaUrl(uploaded.objectKey)
      );
    } catch (err: unknown) {
      setProofUploadError(
        extractApiErrorMessage(err, 'Tải ảnh bảng giá thất bại. Vui lòng thử lại.')
      );
    } finally {
      setIsUploadingProof(false);
    }
  };

  const handleSubmitUpdate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setActionError(null);

    if (!isAuthenticated) {
      setAuthNotice('Vui lòng đăng nhập để đóng góp cập nhật giá.');
      return;
    }

    if (isSamplePlace) {
      setActionError('Địa điểm xem trước offline chưa hỗ trợ lưu cập nhật giá.');
      return;
    }

    submitPriceMutation.mutate();
  };

  const parkingLabel =
    livePricing !== undefined
      ? parkingFee === 0
        ? 'Miễn phí'
        : formatVnd(parkingFee)
      : price.parkingFeeMin === 0 && price.parkingFeeMax === 0
        ? 'Miễn phí'
        : price.parkingFeeMin === price.parkingFeeMax
          ? formatVnd(price.parkingFeeMax)
          : `${formatVnd(price.parkingFeeMin)} – ${formatVnd(price.parkingFeeMax)}`;

  const spendLabel =
    livePricing !== undefined
      ? formatVnd(avgSpendPerPerson)
      : price.avgSpendMin === price.avgSpendMax
        ? formatVnd(price.avgSpendMax)
        : `${formatVnd(price.avgSpendMin)} – ${formatVnd(price.avgSpendMax)}`;

  const tierBadgeText = isCommunityMedian
    ? `Trung vị từ ${sampleCount} đóng góp · Cập nhật ${updatedDaysAgo ?? 0} ngày trước`
    : 'Giá ước lượng mặc định';

  return (
    <section
      aria-label={`Bảng bóc tách chi phí tại ${placeName}`}
      className="theme-transition rounded-3xl border border-line-subtle bg-surface p-5 text-ink-primary shadow-mg-card backdrop-blur-2xl sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
          <Receipt className="h-5 w-5 text-brand-strong" aria-hidden="true" />
          Bóc tách chi phí minh bạch
        </h2>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            isCommunityMedian
              ? isStale
                ? 'border-status-warning-border bg-status-warning-bg text-status-warning'
                : 'border-status-verified-border bg-status-verified-bg text-status-verified'
              : 'border-line-subtle bg-white/10 text-ink-secondary'
          }`}
        >
          {isCommunityMedian ? (
            isStale ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )
          ) : (
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
          )}
          <span>{tierBadgeText}</span>
        </span>
      </div>

      {/* 2-Column Price Table */}
      <dl className="divide-y divide-white/10 text-sm">
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-ink-secondary">Vé vào cổng</dt>
          <dd className="font-mono font-semibold text-ink-primary tabular-nums">
            {entranceFee === 0 ? 'Miễn phí' : formatVnd(entranceFee)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-ink-secondary">Phí gửi xe</dt>
          <dd className="font-mono font-semibold text-ink-primary tabular-nums">
            {parkingLabel}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-ink-secondary">Ăn / uống trung bình</dt>
          <dd className="font-mono font-semibold text-ink-primary tabular-nums">
            {spendLabel}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="flex items-center gap-1.5 text-ink-secondary">
            <span>Phụ thu cuối tuần / lễ</span>
            {weekendSurcharge > 0 && (
              <AlertTriangle
                className="h-4 w-4 text-status-warning"
                aria-label="Có phụ thu cuối tuần"
              />
            )}
          </dt>
          <dd
            className={`font-mono font-semibold tabular-nums ${
              weekendSurcharge > 0
                ? 'text-status-warning'
                : 'text-status-success'
            }`}
          >
            {weekendSurcharge > 0 ? `+${formatVnd(weekendSurcharge)}` : 'Không có'}
          </dd>
        </div>

        {/* Highlighted Total Row */}
        <div className="mt-1 flex items-center justify-between gap-4 pt-3.5">
          <dt className="font-heading text-sm font-semibold text-ink-primary sm:text-base">
            Tổng ước tính / người
          </dt>
          <dd className="font-mono text-base font-semibold text-brand-strong tabular-nums sm:text-lg">
            ~{formatVnd(estimatedTotal)}
          </dd>
        </div>
      </dl>

      {/* Latest Proof Image Link (if community uploaded a menu/ticket photo) */}
      {safeProofImageUrl && (
        <div className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl border border-line-subtle bg-white/5 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2 text-xs text-ink-secondary">
            <ImageIcon
              className="h-4 w-4 shrink-0 text-brand-strong"
              aria-hidden="true"
            />
            <span className="truncate">Ảnh bảng giá / vé thực tế mới nhất</span>
          </div>
          <a
            href={safeProofImageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-glass-light inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-brand-strong"
          >
            <span>Xem ảnh</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      )}

      {/* Interactive Community Price Verification */}
      <div className="mt-4 flex flex-wrap items-center gap-2 pt-1">
        <m.button
          type="button"
          onClick={handleConfirm}
          disabled={hasConfirmed || confirmMutation.isPending}
          whileTap={hasConfirmed ? undefined : { scale: 0.96 }}
          animate={hasConfirmed ? { scale: [1, 1.04, 1] } : { scale: 1 }}
          transition={SPRING_SNAPPY}
          className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-medium sm:text-sm ${
            hasConfirmed
              ? 'cursor-default border border-status-verified-border bg-status-verified-bg/70 text-status-verified'
              : 'btn-glass-light'
          }`}
        >
          {confirmMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <AnimatePresence mode="wait">
              {hasConfirmed ? (
                <m.span
                  key="confirmed-icon"
                  initial={{ scale: 0.5, rotate: -20, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={SPRING_SNAPPY}
                  className="inline-flex"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                </m.span>
              ) : (
                <m.span
                  key="unconfirmed-icon"
                  initial={{ scale: 0.9, opacity: 0.8 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0 }}
                  className="inline-flex"
                >
                  <ThumbsUp
                    className="h-4 w-4 text-brand-strong"
                    aria-hidden="true"
                  />
                </m.span>
              )}
            </AnimatePresence>
          )}
          <span>
            {hasConfirmed ? 'Đã xác nhận giá đúng' : 'Giá vẫn đúng'} (
            <m.span
              key={confirmCount}
              initial={{ scale: 1.38, opacity: 0.5 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING_SNAPPY}
              className="inline-block font-mono tabular-nums"
            >
              {confirmCount}
            </m.span>
            )
          </span>
        </m.button>

        <m.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={handleToggleUpdateForm}
          className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-medium sm:text-sm ${
            isUpdating
              ? 'btn-glass-accent font-semibold'
              : 'btn-glass-light text-ink-secondary hover:text-ink-primary'
          }`}
        >
          <Edit3 className="h-4 w-4" aria-hidden="true" />
          <span>Cập nhật giá</span>
        </m.button>
      </div>

      {/* Gentle Auth Prompt */}
      <AnimatePresence>
        {authNotice && (
          <m.div
            key="price-auth-notice"
            role="status"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-status-info-border bg-status-info-bg px-3.5 py-2.5 text-xs text-status-info"
          >
            <span>{authNotice}</span>
            <Link
              to="/login"
              className="btn-glass-dark inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Đăng nhập
            </Link>
          </m.div>
        )}
      </AnimatePresence>

      {/* Error Alert */}
      <AnimatePresence>
        {actionError && (
          <m.p
            key="price-action-error"
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-3 rounded-xl border border-status-danger-border bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger"
          >
            {actionError}
          </m.p>
        )}
      </AnimatePresence>

      {/* Inline 4-Field Price Update Form + Proof Image Upload */}
      <AnimatePresence>
        {isUpdating && (
          <m.form
            key="price-update-form"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            onSubmit={handleSubmitUpdate}
            className="mt-3.5 space-y-3.5 rounded-2xl border border-line-subtle bg-canvas/75 p-4 backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-heading text-xs font-semibold uppercase tracking-[0.06em] text-brand-strong">
                Cập nhật giá thực tế (VNĐ)
              </p>
              {!isAuthenticated && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-strong underline-offset-2 hover:underline"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Đăng nhập trước
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-secondary">
                  Vé vào cổng (đ)
                </span>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  inputMode="numeric"
                  value={entranceFeeInput}
                  onChange={(e) => setEntranceFeeInput(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-line-subtle bg-surface px-3 font-mono text-sm text-ink-primary tabular-nums placeholder:text-ink-muted focus:border-brand-strong focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-secondary">
                  Phí gửi xe (đ)
                </span>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  inputMode="numeric"
                  value={parkingFeeInput}
                  onChange={(e) => setParkingFeeInput(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-line-subtle bg-surface px-3 font-mono text-sm text-ink-primary tabular-nums placeholder:text-ink-muted focus:border-brand-strong focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-secondary">
                  Ăn / uống TB / người (đ)
                </span>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  inputMode="numeric"
                  value={avgSpendInput}
                  onChange={(e) => setAvgSpendInput(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-line-subtle bg-surface px-3 font-mono text-sm text-ink-primary tabular-nums placeholder:text-ink-muted focus:border-brand-strong focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-secondary">
                  Phụ thu cuối tuần (đ)
                </span>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  inputMode="numeric"
                  value={weekendSurchargeInput}
                  onChange={(e) => setWeekendSurchargeInput(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-line-subtle bg-surface px-3 font-mono text-sm text-ink-primary tabular-nums placeholder:text-ink-muted focus:border-brand-strong focus:outline-none"
                />
              </label>
            </div>

            {/* Proof Image Upload */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-ink-secondary">
                Ảnh bảng giá / hóa đơn / vé (tùy chọn)
              </span>

              {proofPreviewUrl ? (
                <div className="relative overflow-hidden rounded-xl border border-line-subtle bg-surface">
                  <img
                    src={proofPreviewUrl}
                    alt="Xem trước ảnh bảng giá"
                    className="h-36 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setProofImageKey(null);
                      setProofPreviewUrl(null);
                    }}
                    aria-label="Xóa ảnh bảng giá"
                    className="btn-glass-dark absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <label className="btn-glass-light flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border-dashed px-3 text-xs font-medium text-ink-secondary hover:text-ink-primary">
                  {isUploadingProof ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Đang tải ảnh lên MinIO...</span>
                    </>
                  ) : (
                    <>
                      <Camera className="h-4 w-4 text-brand-strong" aria-hidden="true" />
                      <span>Chọn ảnh bảng giá hoặc vé vào cổng</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isUploadingProof || !isAuthenticated}
                    onChange={handleProofFileChange}
                    className="sr-only"
                  />
                </label>
              )}

              {proofUploadError && (
                <p className="text-xs text-status-danger">{proofUploadError}</p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsUpdating(false)}
                className="btn-glass-light min-h-[38px] rounded-xl px-3.5 text-xs font-medium text-ink-secondary"
              >
                Hủy
              </button>
              <m.button
                type="submit"
                whileTap={{ scale: 0.96 }}
                disabled={
                  submitPriceMutation.isPending ||
                  isUploadingProof ||
                  !isAuthenticated
                }
                className="btn-glass-accent inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitPriceMutation.isPending && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>Lưu cập nhật giá</span>
              </m.button>
            </div>
          </m.form>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {updateSuccess && (
          <m.p
            key="price-update-success"
            role="status"
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={SPRING_SNAPPY}
            className="mt-3 flex items-center gap-1.5 rounded-xl border border-status-verified-border bg-status-verified-bg px-3 py-2 text-xs font-medium text-status-verified"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            Cảm ơn bạn! Giá cộng đồng đã được cập nhật ngay lập tức.
          </m.p>
        )}
      </AnimatePresence>
    </section>
  );
}
