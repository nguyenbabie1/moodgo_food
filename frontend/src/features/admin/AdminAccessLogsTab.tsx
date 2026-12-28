import { m } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  MonitorSmartphone,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AdminAccessLogActionFilter,
  AdminAccessLogListResponse,
} from '../../api/adminAccessLogs';
import { extractApiErrorMessage } from '../../api/client';
import {
  formatViDateTime,
  getAccessLogActionMeta,
} from '../../utils/accessLog';

interface AdminAccessLogsTabProps {
  data?: AdminAccessLogListResponse;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  isPlaceholderData: boolean;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  actionFilter: AdminAccessLogActionFilter;
  onActionFilterChange: (action: AdminAccessLogActionFilter) => void;
  page: number;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
  onResetFilters: () => void;
}

const ACTION_FILTER_OPTIONS: ReadonlyArray<{
  value: AdminAccessLogActionFilter;
  label: string;
}> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'LOGIN_SUCCESS', label: 'Đăng nhập' },
  { value: 'LOGIN_FAILED', label: 'Sai mật khẩu' },
  { value: 'REGISTER', label: 'Đăng ký' },
  { value: 'PROFILE_UPDATE', label: 'Đổi hồ sơ' },
];

function HttpStatusBadge({ statusCode }: { statusCode?: number | null }) {
  if (typeof statusCode !== 'number') {
    return <span className="font-mono text-xs text-ink-muted">—</span>;
  }

  let toneClass =
    'border-line-subtle bg-white/[0.06] text-ink-secondary';
  if (statusCode >= 200 && statusCode < 300) {
    toneClass =
      'border-status-verified-border bg-status-verified-bg text-status-verified';
  } else if (statusCode >= 400 && statusCode < 500) {
    toneClass =
      'border-status-danger-border bg-status-danger-bg text-status-danger';
  } else if (statusCode >= 500) {
    toneClass =
      'border-status-warning-border bg-status-warning-bg text-status-warning';
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${toneClass}`}
    >
      {statusCode}
    </span>
  );
}

function AccessLogsSkeleton() {
  return (
    <div
      className="space-y-3"
      aria-busy="true"
      aria-label="Đang tải lịch sử truy cập"
    >
      <div className="hidden overflow-hidden rounded-3xl border border-line-subtle bg-surface shadow-mg-card backdrop-blur-2xl md:block">
        <div className="border-b border-line-subtle bg-white/[0.04] px-5 py-3.5">
          <div className="animate-shimmer h-4 w-full max-w-3xl rounded-md" />
        </div>
        <div className="divide-y divide-white/[0.08]">
          {[1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 items-center gap-4 px-5 py-4"
            >
              <div className="col-span-2">
                <div className="animate-shimmer h-4 w-28 rounded-md" />
              </div>
              <div className="col-span-3 space-y-1.5">
                <div className="animate-shimmer h-4 w-32 rounded-md" />
                <div className="animate-shimmer h-3 w-40 rounded-md" />
              </div>
              <div className="col-span-2">
                <div className="animate-shimmer h-6 w-28 rounded-full" />
              </div>
              <div className="col-span-2">
                <div className="animate-shimmer h-4 w-28 rounded-md" />
              </div>
              <div className="col-span-2">
                <div className="animate-shimmer h-4 w-24 rounded-md" />
              </div>
              <div className="col-span-1 flex justify-end">
                <div className="animate-shimmer h-6 w-12 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3 md:hidden">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-2xl border border-line-subtle bg-surface p-4 shadow-mg-card backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="animate-shimmer h-6 w-32 rounded-full" />
              <div className="animate-shimmer h-6 w-12 rounded-full" />
            </div>
            <div className="animate-shimmer h-4 w-48 rounded-md" />
            <div className="animate-shimmer h-12 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAccessLogsTab({
  data,
  isLoading,
  isFetching,
  isError,
  error,
  isPlaceholderData,
  searchInput,
  onSearchInputChange,
  actionFilter,
  onActionFilterChange,
  page,
  onPageChange,
  onRefresh,
  onResetFilters,
}: AdminAccessLogsTabProps) {
  const totalToday = data?.totalToday ?? 0;
  const activeUsers24h = data?.activeUsers24h ?? 0;
  const failedLogins24h = data?.failedLogins24h ?? 0;

  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 0;
  const totalElements = data?.totalElements ?? 0;
  const currentPage = data?.page ?? page;
  const pageSize = data?.size ?? 20;

  const hasActiveFilters =
    searchInput.trim().length > 0 || actionFilter !== 'ALL';

  const startIndex = totalElements === 0 ? 0 : currentPage * pageSize + 1;
  const endIndex = Math.min((currentPage + 1) * pageSize, totalElements);

  const kpiCards = [
    {
      label: 'Truy cập hôm nay',
      value: totalToday,
      icon: Activity,
      iconClass:
        'border-brand-primary/35 bg-brand-primary/15 text-brand-strong',
      valueClass: 'text-ink-primary',
    },
    {
      label: 'Tài khoản hoạt động 24h',
      value: activeUsers24h,
      icon: UserCheck,
      iconClass:
        'border-status-verified-border bg-status-verified-bg text-status-verified',
      valueClass: 'text-status-verified',
    },
    {
      label: 'Đăng nhập thất bại 24h',
      value: failedLogins24h,
      icon: ShieldAlert,
      iconClass:
        'border-status-danger-border bg-status-danger-bg text-status-danger',
      valueClass:
        failedLogins24h > 0 ? 'text-status-danger' : 'text-ink-primary',
    },
  ];

  return (
    <m.div
      key="admin-access-logs-panel"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      {/* 3 KPI Stat Cards */}
      <section
        aria-label="Thống kê truy cập hệ thống"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4"
      >
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-center justify-between gap-3 rounded-2xl border border-line-subtle bg-surface p-4 shadow-mg-card backdrop-blur-2xl"
            >
              <div className="min-w-0 space-y-1">
                <p className="truncate text-xs font-medium text-ink-muted">
                  {card.label}
                </p>
                {isLoading && !data ? (
                  <div className="animate-shimmer h-7 w-14 rounded-lg" />
                ) : (
                  <p
                    className={`font-mono text-2xl font-bold tracking-tight tabular-nums ${card.valueClass}`}
                  >
                    {card.value.toLocaleString('vi-VN')}
                  </p>
                )}
              </div>
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${card.iconClass}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
          );
        })}
      </section>

      {/* Search & Filter Bar */}
      <section
        aria-label="Tìm kiếm và lọc lịch sử truy cập"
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
            placeholder="Tìm theo email người dùng..."
            aria-label="Tìm lịch sử truy cập theo email"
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
            aria-label="Lọc theo hành động"
            className="flex flex-wrap items-center gap-1.5"
          >
            {ACTION_FILTER_OPTIONS.map((option) => {
              const isActive = actionFilter === option.value;
              return (
                <m.button
                  key={option.value}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  aria-pressed={isActive}
                  onClick={() => onActionFilterChange(option.value)}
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
            onClick={onRefresh}
            disabled={isFetching}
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

      {/* Logs Content */}
      {isLoading ? (
        <AccessLogsSkeleton />
      ) : isError ? (
        <div className="rounded-3xl border border-status-danger-border bg-surface p-7 text-center shadow-mg-card backdrop-blur-2xl">
          <AlertTriangle
            className="mx-auto h-7 w-7 text-status-danger"
            aria-hidden="true"
          />
          <h2 className="mt-3 font-heading text-base font-bold text-ink-primary">
            Không thể tải lịch sử truy cập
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
            <Activity className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="font-heading text-lg font-bold text-ink-primary">
            {hasActiveFilters
              ? 'Không tìm thấy bản ghi truy cập phù hợp'
              : 'Chưa có lịch sử truy cập nào'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">
            {hasActiveFilters
              ? 'Hãy thử thay đổi email tìm kiếm hoặc đặt lại bộ lọc hành động.'
              : 'Các sự kiện đăng nhập, đăng ký và cập nhật hồ sơ sẽ được ghi nhận tại đây.'}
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
          {/* Desktop Table (md+) */}
          <div className="hidden overflow-hidden rounded-3xl border border-line-subtle bg-surface shadow-mg-card backdrop-blur-2xl md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line-subtle bg-white/[0.04] text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    <th scope="col" className="px-5 py-3.5">
                      Thời gian
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Tài khoản / Email
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Hành động
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Thiết bị
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Địa chỉ IP
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      HTTP
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08]">
                  {items.map((log) => {
                    const actionMeta = getAccessLogActionMeta(log.action);
                    return (
                      <tr
                        key={log.id}
                        className="transition-colors hover:bg-white/[0.04]"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-ink-secondary tabular-nums">
                          {formatViDateTime(log.createdAt)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="min-w-0">
                            {log.userFullName && (
                              <p className="truncate font-medium text-ink-primary">
                                {log.userFullName}
                              </p>
                            )}
                            <p className="break-all text-xs text-ink-secondary">
                              {log.email || 'Ẩn danh'}
                            </p>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${actionMeta.badgeClass}`}
                          >
                            {actionMeta.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-ink-secondary">
                          <span className="inline-flex items-center gap-1.5">
                            <MonitorSmartphone
                              className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                              aria-hidden="true"
                            />
                            <span>{log.deviceLabel || 'Không xác định'}</span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-ink-secondary tabular-nums">
                          {log.ipAddress || '—'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <HttpStatusBadge statusCode={log.statusCode} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards (< md) */}
          <div className="space-y-3 md:hidden">
            {items.map((log) => {
              const actionMeta = getAccessLogActionMeta(log.action);
              return (
                <article
                  key={log.id}
                  className="space-y-3 rounded-2xl border border-line-subtle bg-surface p-4 shadow-mg-card backdrop-blur-2xl"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${actionMeta.badgeClass}`}
                    >
                      {actionMeta.label}
                    </span>
                    <HttpStatusBadge statusCode={log.statusCode} />
                  </div>

                  <div className="min-w-0">
                    {log.userFullName && (
                      <h3 className="truncate font-heading text-sm font-bold text-ink-primary">
                        {log.userFullName}
                      </h3>
                    )}
                    <p className="break-all text-xs text-ink-secondary">
                      {log.email || 'Ẩn danh'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2 rounded-xl border border-line-subtle bg-white/[0.04] p-3 text-xs sm:grid-cols-3">
                    <div className="flex items-center gap-1.5 text-ink-secondary">
                      <MonitorSmartphone
                        className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {log.deviceLabel || 'Không xác định'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-ink-secondary tabular-nums">
                      <Globe
                        className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                      <span>{log.ipAddress || '—'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-ink-secondary tabular-nums">
                      <Clock
                        className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                      <span>{formatViDateTime(log.createdAt)}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <nav
              aria-label="Phân trang lịch sử truy cập"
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
                bản ghi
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
