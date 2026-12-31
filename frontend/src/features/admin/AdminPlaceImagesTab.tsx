import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { m } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Link2,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Star,
  Upload,
  X,
} from 'lucide-react';
import {
  AdminPlaceCategoryFilter,
  AdminPlaceImageItem,
  AdminPlaceImagePageResponse,
  syncAdminPlaceRealImagesApi,
} from '../../api/adminPlaces';
import { extractApiErrorMessage } from '../../api/client';
import { resolveMediaUrl, uploadMediaApi } from '../../api/media';
import { CATEGORY_META } from '../../data/samplePlaces';
import { sanitizeExternalUrl } from '../../utils/url';

interface AdminPlaceImagesTabProps {
  data?: AdminPlaceImagePageResponse;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  isPlaceholderData: boolean;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  categoryFilter: AdminPlaceCategoryFilter;
  onCategoryFilterChange: (category: AdminPlaceCategoryFilter) => void;
  page: number;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
  onResetFilters: () => void;
  onUpdateCoverImage: (
    placeId: string,
    coverImageKey: string | null,
    placeName: string
  ) => Promise<void>;
  onNotify: (tone: 'success' | 'danger', message: string) => void;
}

const CATEGORY_FILTER_OPTIONS: ReadonlyArray<{
  value: AdminPlaceCategoryFilter;
  label: string;
}> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'FOOD', label: 'Quán ăn' },
  { value: 'DRINK', label: 'Cà phê' },
  { value: 'SCENIC', label: 'Cảnh đẹp' },
];

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

interface PlaceImageCardProps {
  place: AdminPlaceImageItem;
  onUpdateCoverImage: (
    placeId: string,
    coverImageKey: string | null,
    placeName: string
  ) => Promise<void>;
  onNotify: (tone: 'success' | 'danger', message: string) => void;
}

function PlaceImageCard({
  place,
  onUpdateCoverImage,
  onNotify,
}: PlaceImageCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewKey, setPreviewKey] = useState<string | null>(
    place.coverImageKey ?? null
  );
  const [imgFailed, setImgFailed] = useState(false);
  const [linkInput, setLinkInput] = useState(
    place.coverImageKey && /^https:\/\//i.test(place.coverImageKey)
      ? place.coverImageKey
      : ''
  );
  const [isUploading, setIsUploading] = useState(false);
  const [isSavingLink, setIsSavingLink] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  useEffect(() => {
    setPreviewKey(place.coverImageKey ?? null);
    setImgFailed(false);
    setLinkInput(
      place.coverImageKey && /^https:\/\//i.test(place.coverImageKey)
        ? place.coverImageKey
        : ''
    );
  }, [place.coverImageKey]);

  const resolvedUrl = resolveMediaUrl(previewKey);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl]);

  const catMeta = CATEGORY_META[place.category] ?? CATEGORY_META.FOOD;
  const isBusy = isUploading || isSavingLink;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setInlineError(null);

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setInlineError('Chỉ hỗ trợ JPG, PNG hoặc WebP.');
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setInlineError('Dung lượng ảnh tối đa 5MB.');
      return;
    }

    setIsUploading(true);
    try {
      const uploaded = await uploadMediaApi(file);
      const nextKey = uploaded.objectKey || uploaded.url;
      setPreviewKey(nextKey);
      setLinkInput('');
      await onUpdateCoverImage(place.id, nextKey, place.name);
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(
        err,
        'Tải ảnh lên thất bại. Vui lòng thử lại.'
      );
      setInlineError(msg);
      onNotify('danger', msg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveLink = async () => {
    setInlineError(null);
    const trimmed = linkInput.trim();
    if (!trimmed) {
      setInlineError('Vui lòng dán đường dẫn https:// trước khi lưu.');
      return;
    }
    const safeUrl = sanitizeExternalUrl(trimmed);
    if (!safeUrl) {
      setInlineError('Link ảnh không hợp lệ (chỉ chấp nhận https://).');
      return;
    }

    setIsSavingLink(true);
    try {
      setPreviewKey(safeUrl);
      await onUpdateCoverImage(place.id, safeUrl, place.name);
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(
        err,
        'Lưu đường dẫn ảnh thất bại.'
      );
      setInlineError(msg);
    } finally {
      setIsSavingLink(false);
    }
  };

  return (
    <article className="flex flex-col overflow-hidden rounded-3xl border border-line-subtle bg-surface text-ink-primary shadow-mg-card backdrop-blur-2xl">
      {/* Cover Image Preview */}
      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-line-subtle bg-subtle">
        {resolvedUrl && !imgFailed ? (
          <img
            src={resolvedUrl}
            alt={place.name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-4 text-center">
            <ImageIcon
              className="h-7 w-7 text-ink-muted"
              aria-hidden="true"
            />
            <span className="text-xs font-medium text-ink-secondary">
              Chưa có ảnh bìa
            </span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span className="rounded-full border border-white/20 bg-slate-950/60 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
            {catMeta.label}
          </span>
        </div>

        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-slate-950/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300 backdrop-blur-md tabular-nums">
            <Star className="h-3 w-3 fill-amber-300" aria-hidden="true" />
            {Number.isFinite(place.rating) ? place.rating.toFixed(1) : '4.5'}
          </span>
        </div>

        {isBusy && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-slate-950/75 px-3.5 py-1.5 text-xs font-semibold text-white">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>{isUploading ? 'Đang tải ảnh...' : 'Đang lưu...'}</span>
            </span>
          </div>
        )}
      </div>

      {/* Info & Quick Actions */}
      <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
        <div className="space-y-1">
          <h3 className="line-clamp-1 font-heading text-base font-bold text-ink-primary">
            {place.name}
          </h3>
          <p className="flex items-start gap-1.5 text-xs text-ink-secondary">
            <MapPin
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-strong"
              aria-hidden="true"
            />
            <span className="line-clamp-2">
              {place.district ? `${place.district} · ` : ''}
              {place.address}
            </span>
          </p>
        </div>

        <div className="space-y-2.5 border-t border-white/10 pt-3">
          {/* Quick Action 1: Upload from device */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <m.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={isBusy}
            onClick={() => fileInputRef.current?.click()}
            className="btn-glass-light inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-55"
          >
            {isUploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
            )}
            <span>Tải ảnh từ máy</span>
          </m.button>

          {/* Quick Action 2: Inline Paste HTTPS Link + Save */}
          <div className="flex items-center gap-1.5">
            <div className="relative min-w-0 flex-1">
              <Link2
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="url"
                value={linkInput}
                onChange={(e) => {
                  setLinkInput(e.target.value);
                  if (inlineError) setInlineError(null);
                }}
                placeholder="Dán link ảnh https://..."
                aria-label={`Dán link ảnh HTTPS cho ${place.name}`}
                className="min-h-[36px] w-full rounded-xl border border-line-subtle bg-white/[0.06] py-1.5 pl-8 pr-2.5 text-xs text-ink-primary placeholder:text-ink-muted transition-colors focus:border-brand-primary/60 focus:bg-white/[0.09] focus:outline-none"
              />
            </div>
            <m.button
              type="button"
              whileTap={{ scale: 0.95 }}
              disabled={isBusy || linkInput.trim().length === 0}
              onClick={() => void handleSaveLink()}
              className="btn-glass-accent inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isSavingLink ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Lưu</span>
            </m.button>
          </div>

          {inlineError && (
            <p
              role="alert"
              className="flex items-center gap-1 text-[11px] font-medium text-status-danger"
            >
              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{inlineError}</span>
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

function PlaceImagesSkeletonGrid() {
  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Đang tải danh sách ảnh địa điểm"
    >
      {[1, 2, 3, 4, 5, 6].map((idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-3xl border border-line-subtle bg-surface shadow-mg-card backdrop-blur-2xl"
        >
          <div className="animate-shimmer aspect-[16/10] w-full" />
          <div className="space-y-3 p-4">
            <div className="animate-shimmer h-5 w-2/3 rounded-md" />
            <div className="animate-shimmer h-4 w-full rounded-md" />
            <div className="animate-shimmer h-9 w-full rounded-xl" />
            <div className="animate-shimmer h-9 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminPlaceImagesTab({
  data,
  isLoading,
  isFetching,
  isError,
  error,
  isPlaceholderData,
  searchInput,
  onSearchInputChange,
  categoryFilter,
  onCategoryFilterChange,
  page,
  onPageChange,
  onRefresh,
  onResetFilters,
  onUpdateCoverImage,
  onNotify,
}: AdminPlaceImagesTabProps) {
  const [isSyncingRealImages, setIsSyncingRealImages] = useState(false);
  const [syncProgressText, setSyncProgressText] = useState<string | null>(null);
  const stopSyncRequestedRef = useRef(false);
  const isMountedRef = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopSyncRequestedRef.current = true;
      abortControllerRef.current?.abort();
    };
  }, []);

  const items = data?.items ?? [];

  const handleStopSync = () => {
    stopSyncRequestedRef.current = true;
    abortControllerRef.current?.abort();
  };

  const handleSyncRealImages = async () => {
    stopSyncRequestedRef.current = false;
    setIsSyncingRealImages(true);
    let totalUpdated = 0;
    let totalProcessed = 0;
    let lastRemaining = 0;
    const MAX_ROUNDS = 20;

    try {
      for (let round = 0; round < MAX_ROUNDS; round++) {
        if (stopSyncRequestedRef.current || !isMountedRef.current) {
          break;
        }
        const controller = new AbortController();
        abortControllerRef.current = controller;
        const result = await syncAdminPlaceRealImagesApi(10, controller.signal);
        if (!isMountedRef.current) {
          return;
        }
        totalUpdated += result.updated;
        totalProcessed += result.processed;
        lastRemaining = result.remainingStockImages;
        setSyncProgressText(
          `Đã cập nhật ${totalUpdated} · Còn ${lastRemaining} quán`
        );
        onRefresh();

        if (result.processed === 0 || result.remainingStockImages === 0) {
          break;
        }
      }

      if (!isMountedRef.current) {
        return;
      }

      if (stopSyncRequestedRef.current) {
        onNotify(
          'success',
          `Đã dừng đồng bộ. Đã cập nhật ${totalUpdated}/${totalProcessed} quán sang ảnh thật (còn ${lastRemaining} quán).`
        );
      } else if (totalUpdated > 0) {
        onNotify(
          'success',
          `Hoàn tất! Đã cập nhật ${totalUpdated}/${totalProcessed} quán sang ảnh thật (còn ${lastRemaining} quán).`
        );
      } else if (lastRemaining === 0) {
        onNotify('success', 'Tất cả địa điểm thật đã có ảnh!');
      } else {
        onNotify(
          'danger',
          `Không tìm thấy thêm ảnh thật mới (còn ${lastRemaining} quán).`
        );
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      if (stopSyncRequestedRef.current) {
        onNotify(
          'success',
          `Đã dừng đồng bộ. Đã cập nhật ${totalUpdated}/${totalProcessed} quán sang ảnh thật.`
        );
        return;
      }
      onNotify(
        'danger',
        extractApiErrorMessage(
          err,
          'Đồng bộ ảnh thật thất bại. Vui lòng kiểm tra SERPER_API_KEY.'
        )
      );
    } finally {
      abortControllerRef.current = null;
      if (isMountedRef.current) {
        setIsSyncingRealImages(false);
        setSyncProgressText(null);
      }
      stopSyncRequestedRef.current = false;
    }
  };
  const totalPages = data?.totalPages ?? 0;
  const totalElements = data?.totalElements ?? 0;
  const currentPage = data?.page ?? page;
  const pageSize = data?.size ?? 12;

  const hasActiveFilters =
    searchInput.trim().length > 0 || categoryFilter !== 'ALL';

  const startIndex = totalElements === 0 ? 0 : currentPage * pageSize + 1;
  const endIndex = Math.min((currentPage + 1) * pageSize, totalElements);

  return (
    <m.div
      key="admin-place-images-panel"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      {/* Search & Category Filter Bar */}
      <section
        aria-label="Tìm kiếm và lọc địa điểm theo danh mục"
        className="flex flex-col gap-3 rounded-3xl border border-line-subtle bg-surface p-4 shadow-mg-card backdrop-blur-2xl lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="relative w-full lg:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            maxLength={100}
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            placeholder="Tìm theo tên quán hoặc quận/huyện..."
            aria-label="Tìm địa điểm theo tên hoặc quận"
            className="min-h-[40px] w-full rounded-full border border-line-subtle bg-white/[0.06] py-2 pl-10 pr-9 text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus:border-brand-primary/60 focus:bg-white/[0.09] focus:outline-none"
          />
          {searchInput.length > 0 && (
            <button
              type="button"
              onClick={() => onSearchInputChange('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white/10 hover:text-ink-primary"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Lọc theo danh mục địa điểm"
            className="flex flex-wrap items-center gap-1.5"
          >
            {CATEGORY_FILTER_OPTIONS.map((option) => {
              const isActive = categoryFilter === option.value;
              return (
                <m.button
                  key={option.value}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  aria-pressed={isActive}
                  onClick={() => onCategoryFilterChange(option.value)}
                  className={`inline-flex min-h-[38px] items-center rounded-full px-3.5 text-xs font-semibold ${
                    isActive
                      ? 'btn-glass-accent'
                      : 'btn-glass-light text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {option.label}
                </m.button>
              );
            })}
          </div>

          <m.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleSyncRealImages}
            disabled={isSyncingRealImages || isFetching}
            title="Tự động đồng bộ ảnh thật liên tục cho tất cả địa điểm đang thiếu ảnh"
            className="btn-glass-accent inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold disabled:opacity-60"
          >
            {isSyncingRealImages ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {isSyncingRealImages
                ? syncProgressText || 'Đang đồng bộ ảnh...'
                : 'Đồng bộ toàn bộ ảnh thật'}
            </span>
          </m.button>

          {isSyncingRealImages && (
            <m.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleStopSync}
              className="btn-glass-light inline-flex min-h-[38px] items-center gap-1 rounded-full border-status-danger-border/60 px-3 text-xs font-semibold text-status-danger"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dừng</span>
            </m.button>
          )}

          <m.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onRefresh}
            disabled={isFetching || isSyncingRealImages}
            className="btn-glass-light inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Làm mới</span>
          </m.button>
        </div>
      </section>

      {/* Content States */}
      {isLoading ? (
        <PlaceImagesSkeletonGrid />
      ) : isError ? (
        <div className="rounded-3xl border border-status-danger-border bg-surface p-7 text-center shadow-mg-card backdrop-blur-2xl">
          <AlertTriangle
            className="mx-auto h-7 w-7 text-status-danger"
            aria-hidden="true"
          />
          <h2 className="mt-3 font-heading text-base font-bold text-ink-primary">
            Không thể tải danh sách địa điểm
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {extractApiErrorMessage(
              error,
              'Vui lòng kiểm tra kết nối backend và thử lại.'
            )}
          </p>
          <button
            type="button"
            onClick={onRefresh}
            className="btn-glass-accent mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 text-sm font-semibold"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Thử lại
          </button>
        </div>
      ) : items.length === 0 ? (
        <m.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-line-subtle bg-surface p-10 text-center shadow-mg-card backdrop-blur-2xl"
        >
          <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-line-subtle bg-white/[0.06] text-ink-secondary">
            <ImageIcon className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="font-heading text-lg font-bold text-ink-primary">
            {hasActiveFilters
              ? 'Không tìm thấy địa điểm phù hợp'
              : 'Chưa có địa điểm nào'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">
            {hasActiveFilters
              ? 'Hãy thử thay đổi tên tìm kiếm hoặc đặt lại bộ lọc danh mục.'
              : 'Danh sách địa điểm để quản lý ảnh bìa sẽ hiển thị tại đây.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="btn-glass-light mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Xóa bộ lọc
            </button>
          )}
        </m.div>
      ) : (
        <div
          className={`space-y-4 transition-opacity duration-200 ${
            isPlaceholderData && isFetching ? 'opacity-70' : 'opacity-100'
          }`}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((place) => (
              <PlaceImageCard
                key={place.id}
                place={place}
                onUpdateCoverImage={onUpdateCoverImage}
                onNotify={onNotify}
              />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <nav
              aria-label="Phân trang ảnh địa điểm"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line-subtle bg-surface px-4 py-3 shadow-mg-card backdrop-blur-2xl"
            >
              <p className="text-xs text-ink-secondary">
                Hiển thị{' '}
                <span className="font-mono font-semibold text-ink-primary tabular-nums">
                  {startIndex}–{endIndex}
                </span>{' '}
                trên{' '}
                <span className="font-mono font-semibold text-ink-primary tabular-nums">
                  {totalElements.toLocaleString('vi-VN')}
                </span>{' '}
                địa điểm
              </p>

              <div className="flex items-center gap-2">
                <m.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={currentPage <= 0 || isFetching}
                  onClick={() => onPageChange(Math.max(0, currentPage - 1))}
                  className="btn-glass-light inline-flex min-h-[36px] items-center gap-1 rounded-full px-3.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Trước</span>
                </m.button>

                <span className="rounded-full border border-line-subtle bg-white/[0.06] px-3 py-1.5 font-mono text-xs font-semibold text-ink-primary tabular-nums">
                  Trang {currentPage + 1} / {totalPages}
                </span>

                <m.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={currentPage + 1 >= totalPages || isFetching}
                  onClick={() =>
                    onPageChange(Math.min(totalPages - 1, currentPage + 1))
                  }
                  className="btn-glass-light inline-flex min-h-[36px] items-center gap-1 rounded-full px-3.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span>Sau</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </m.button>
              </div>
            </nav>
          )}
        </div>
      )}
    </m.div>
  );
}
