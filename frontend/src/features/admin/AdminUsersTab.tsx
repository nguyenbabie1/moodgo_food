import { m } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AdminUserItem,
  AdminUserListResponse,
  AdminUserRoleFilter,
} from '../../api/adminUsers';
import { extractApiErrorMessage } from '../../api/client';
import { UserAvatar } from '../../components/UserAvatar';
import { formatViDateTime } from '../../utils/accessLog';

interface AdminUsersTabProps {
  data?: AdminUserListResponse;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  isPlaceholderData: boolean;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  roleFilter: AdminUserRoleFilter;
  onRoleFilterChange: (role: AdminUserRoleFilter) => void;
  page: number;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
  onResetFilters: () => void;
}

const ROLE_FILTER_OPTIONS: ReadonlyArray<{
  value: AdminUserRoleFilter;
  label: string;
}> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'USER', label: 'Thành viên (USER)' },
  { value: 'ADMIN', label: 'Quản trị (ADMIN)' },
];

function RoleBadge({ role }: { role: AdminUserItem['role'] }) {
  if (role === 'ADMIN') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-brand-primary/50 bg-brand-primary/20 px-2.5 py-0.5 text-[11px] font-semibold text-brand-strong">
        <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
        ADMIN
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-line-subtle bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary">
      <User className="h-3 w-3 shrink-0" aria-hidden="true" />
      USER
    </span>
  );
}

function UsersSkeletonList() {
  return (
    <div
      className="space-y-3"
      aria-busy="true"
      aria-label="Đang tải danh sách tài khoản đăng ký"
    >
      {/* Desktop Table Skeleton */}
      <div className="hidden overflow-hidden rounded-3xl border border-line-subtle bg-surface shadow-mg-card backdrop-blur-2xl md:block">
        <div className="border-b border-line-subtle bg-white/[0.04] px-5 py-3.5">
          <div className="animate-shimmer h-4 w-full max-w-2xl rounded-md" />
        </div>
        <div className="divide-y divide-white/[0.08]">
          {[1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 items-center gap-4 px-5 py-4"
            >
              <div className="col-span-3 flex items-center gap-3">
                <div className="animate-shimmer h-9 w-9 shrink-0 rounded-full" />
                <div className="animate-shimmer h-4 w-28 rounded-md" />
              </div>
              <div className="col-span-3">
                <div className="animate-shimmer h-4 w-40 rounded-md" />
              </div>
              <div className="col-span-2">
                <div className="animate-shimmer h-6 w-20 rounded-full" />
              </div>
              <div className="col-span-2">
                <div className="animate-shimmer h-4 w-16 rounded-md" />
              </div>
              <div className="col-span-2">
                <div className="animate-shimmer h-4 w-28 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile Cards Skeleton */}
      <div className="space-y-3 md:hidden">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-2xl border border-line-subtle bg-surface p-4 shadow-mg-card backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="animate-shimmer h-10 w-10 rounded-full" />
                <div className="space-y-1.5">
                  <div className="animate-shimmer h-4 w-28 rounded-md" />
                  <div className="animate-shimmer h-3 w-40 rounded-md" />
                </div>
              </div>
              <div className="animate-shimmer h-6 w-16 rounded-full" />
            </div>
            <div className="animate-shimmer h-12 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminUsersTab({
  data,
  isLoading,
  isFetching,
  isError,
  error,
  isPlaceholderData,
  searchInput,
  onSearchInputChange,
  roleFilter,
  onRoleFilterChange,
  page,
  onPageChange,
  onRefresh,
  onResetFilters,
}: AdminUsersTabProps) {
  const totalAdmins = data?.totalAdmins ?? 0;
  const totalUsers = data?.totalUsers ?? 0;
  const totalAccounts = totalAdmins + totalUsers;
  const newLast7Days = data?.newLast7Days ?? 0;

  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 0;
  const totalElements = data?.totalElements ?? 0;
  const currentPage = data?.page ?? page;
  const pageSize = data?.size ?? 20;

  const hasActiveFilters = searchInput.trim().length > 0 || roleFilter !== 'ALL';

  const startIndex = totalElements === 0 ? 0 : currentPage * pageSize + 1;
  const endIndex = Math.min((currentPage + 1) * pageSize, totalElements);

  const kpiCards = [
    {
      label: 'Tổng tài khoản',
      value: totalAccounts,
      icon: Users,
      iconClass:
        'border-brand-primary/35 bg-brand-primary/15 text-brand-strong',
      valueClass: 'text-ink-primary',
    },
    {
      label: 'Thành viên (USER)',
      value: totalUsers,
      icon: UserCheck,
      iconClass:
        'border-status-info-border bg-status-info-bg text-status-info',
      valueClass: 'text-ink-primary',
    },
    {
      label: 'Quản trị (ADMIN)',
      value: totalAdmins,
      icon: ShieldCheck,
      iconClass:
        'border-status-warning-border bg-status-warning-bg text-brand-strong',
      valueClass: 'text-brand-strong',
    },
    {
      label: 'Mới 7 ngày qua',
      value: newLast7Days,
      icon: UserPlus,
      iconClass:
        'border-status-verified-border bg-status-verified-bg text-status-verified',
      valueClass: 'text-status-verified',
    },
  ];

  return (
    <m.div
      key="admin-users-panel"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      {/* 4 Compact KPI Stat Cards */}
      <section
        aria-label="Thống kê tài khoản đăng ký"
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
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

      {/* Filter & Search Bar */}
      <section
        aria-label="Tìm kiếm và lọc tài khoản"
        className="flex flex-col gap-3 rounded-3xl border border-line-subtle bg-surface p-4 shadow-mg-card backdrop-blur-2xl lg:flex-row lg:items-center lg:justify-between"
      >
        {/* Debounced Search Input */}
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
            placeholder="Tìm theo họ tên hoặc email..."
            aria-label="Tìm tài khoản theo họ tên hoặc email"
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

        {/* Role Filter Pills & Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Lọc theo vai trò"
            className="flex flex-wrap items-center gap-1.5"
          >
            {ROLE_FILTER_OPTIONS.map((option) => {
              const isActive = roleFilter === option.value;
              return (
                <m.button
                  key={option.value}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  aria-pressed={isActive}
                  onClick={() => onRoleFilterChange(option.value)}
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

      {/* Users Content States */}
      {isLoading ? (
        <UsersSkeletonList />
      ) : isError ? (
        <div className="rounded-3xl border border-status-danger-border bg-surface p-7 text-center shadow-mg-card backdrop-blur-2xl">
          <AlertTriangle
            className="mx-auto h-7 w-7 text-status-danger"
            aria-hidden="true"
          />
          <h2 className="mt-3 font-heading text-base font-bold text-ink-primary">
            Không thể tải danh sách tài khoản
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
            <Users className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="font-heading text-lg font-bold text-ink-primary">
            {hasActiveFilters
              ? 'Không tìm thấy tài khoản phù hợp'
              : 'Chưa có tài khoản đăng ký nào'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">
            {hasActiveFilters
              ? 'Hãy thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc vai trò để xem thêm kết quả.'
              : 'Khi người dùng đăng ký tài khoản MoodGo, danh sách sẽ hiển thị tại đây.'}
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
                      Người dùng
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Email
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Vai trò
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Điểm uy tín
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Lần đăng nhập gần nhất
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Ngày đăng ký
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08]">
                  {items.map((account) => {
                    const isAdminRole = account.role === 'ADMIN';

                    return (
                      <tr
                        key={account.id}
                        className="transition-colors hover:bg-white/[0.04]"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <UserAvatar
                              fullName={account.fullName}
                              email={account.email}
                              avatarUrl={account.avatarUrl}
                              size="sm"
                              highlightAdmin={isAdminRole}
                            />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-ink-primary">
                                {account.fullName || 'Chưa cập nhật'}
                              </p>
                              {account.bio && account.bio.trim().length > 0 && (
                                <p className="max-w-[220px] truncate text-xs text-ink-muted">
                                  {account.bio.trim()}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-ink-secondary">
                          <span className="break-all">{account.email}</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <RoleBadge role={account.role} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span className="inline-flex items-center justify-end gap-1.5 font-mono text-sm font-semibold text-ink-primary tabular-nums">
                            <Award
                              className="h-3.5 w-3.5 text-brand-strong"
                              aria-hidden="true"
                            />
                            {account.reputationScore.toLocaleString('vi-VN')}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono text-xs text-ink-secondary tabular-nums">
                          {formatViDateTime(account.lastLoginAt, 'Chưa đăng nhập')}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono text-xs text-ink-secondary tabular-nums">
                          {formatViDateTime(account.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Stacked Cards (< md) */}
          <div className="space-y-3 md:hidden">
            {items.map((account) => {
              const isAdminRole = account.role === 'ADMIN';

              return (
                <article
                  key={account.id}
                  className="space-y-3 rounded-2xl border border-line-subtle bg-surface p-4 shadow-mg-card backdrop-blur-2xl"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar
                        fullName={account.fullName}
                        email={account.email}
                        avatarUrl={account.avatarUrl}
                        size="md"
                        highlightAdmin={isAdminRole}
                      />
                      <div className="min-w-0">
                        <h3 className="truncate font-heading text-sm font-bold text-ink-primary">
                          {account.fullName || 'Chưa cập nhật'}
                        </h3>
                        <p className="mt-0.5 flex items-center gap-1 break-all text-xs text-ink-secondary">
                          <Mail
                            className="h-3 w-3 shrink-0 text-ink-muted"
                            aria-hidden="true"
                          />
                          <span>{account.email}</span>
                        </p>
                        {account.bio && account.bio.trim().length > 0 && (
                          <p className="mt-1 line-clamp-2 text-xs text-ink-muted">
                            {account.bio.trim()}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0">
                      <RoleBadge role={account.role} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-line-subtle bg-white/[0.04] p-3 text-xs">
                    <div className="space-y-0.5">
                      <span className="flex items-center gap-1 text-ink-muted">
                        <Award
                          className="h-3.5 w-3.5 text-brand-strong"
                          aria-hidden="true"
                        />
                        Điểm uy tín
                      </span>
                      <p className="font-mono font-semibold text-ink-primary tabular-nums">
                        {account.reputationScore.toLocaleString('vi-VN')}
                      </p>
                    </div>

                    <div className="space-y-0.5">
                      <span className="flex items-center gap-1 text-ink-muted">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        Ngày đăng ký
                      </span>
                      <p className="font-mono font-medium text-ink-secondary tabular-nums">
                        {formatViDateTime(account.createdAt)}
                      </p>
                    </div>

                    <div className="col-span-2 space-y-0.5 border-t border-white/[0.06] pt-2">
                      <span className="flex items-center gap-1 text-ink-muted">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Lần đăng nhập gần nhất
                      </span>
                      <p className="font-mono font-medium text-ink-secondary tabular-nums">
                        {formatViDateTime(account.lastLoginAt, 'Chưa đăng nhập')}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination Footer */}
          {totalPages > 1 && (
            <nav
              aria-label="Phân trang danh sách tài khoản"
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
                tài khoản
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
