import { useEffect, useState } from 'react';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { AnimatePresence, m } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Home,
  Image as ImageIcon,
  Loader2,
  LogIn,
  MapPin,
  Receipt,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  AdminPlaceCategoryFilter,
  AdminPlaceImagePageResponse,
  getAdminPlacesApi,
  updateAdminPlaceCoverImageApi,
} from '../../api/adminPlaces';
import {
  AdminUserListResponse,
  AdminUserRoleFilter,
  getAdminUsersApi,
} from '../../api/adminUsers';
import { extractApiErrorMessage } from '../../api/client';
import {
  approvePlaceApi,
  getPendingPlacesApi,
  PlaceItem,
  rejectPlaceApi,
} from '../../api/places';
import { useAuth } from '../../context/AuthContext';
import { CATEGORY_META, formatVnd } from '../../data/samplePlaces';
import { buildSafeGoogleMapsUrl } from '../../utils/url';
import { AdminPlaceImagesTab } from './AdminPlaceImagesTab';
import { AdminUsersTab } from './AdminUsersTab';

type AdminTabId = 'places' | 'images' | 'users';

const USERS_PAGE_SIZE = 20;
const IMAGES_PAGE_SIZE = 12;

interface AdminToast {
  id: number;
  tone: 'success' | 'danger';
  message: string;
}

function AdminSkeletonList() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Đang tải danh sách chờ duyệt">
      {[1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="grid grid-cols-1 gap-4 rounded-3xl border border-line-subtle bg-surface p-5 shadow-mg-card backdrop-blur-2xl md:grid-cols-12"
        >
          <div className="animate-shimmer aspect-[16/10] w-full rounded-2xl md:col-span-4" />
          <div className="space-y-3 md:col-span-8">
            <div className="animate-shimmer h-6 w-2/3 rounded-lg" />
            <div className="animate-shimmer h-4 w-1/2 rounded-lg" />
            <div className="animate-shimmer h-16 w-full rounded-xl" />
            <div className="flex gap-2 pt-2">
              <div className="animate-shimmer h-10 w-36 rounded-xl" />
              <div className="animate-shimmer h-10 w-28 rounded-xl" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminPlacesPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<AdminTabId>('places');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<AdminToast | null>(null);

  // Registered Accounts tab state
  const [userSearchInput, setUserSearchInput] = useState('');
  const [debouncedUserSearch, setDebouncedUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] =
    useState<AdminUserRoleFilter>('ALL');
  const [userPage, setUserPage] = useState(0);

  // Place Images tab state
  const [imageSearchInput, setImageSearchInput] = useState('');
  const [debouncedImageSearch, setDebouncedImageSearch] = useState('');
  const [imageCategoryFilter, setImageCategoryFilter] =
    useState<AdminPlaceCategoryFilter>('ALL');
  const [imagePage, setImagePage] = useState(0);

  useEffect(() => {
    const trimmed = userSearchInput.trim();
    if (trimmed === debouncedUserSearch) {
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedUserSearch(trimmed);
      setUserPage(0);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [userSearchInput, debouncedUserSearch]);

  useEffect(() => {
    const trimmed = imageSearchInput.trim();
    if (trimmed === debouncedImageSearch) {
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedImageSearch(trimmed);
      setImagePage(0);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [imageSearchInput, debouncedImageSearch]);

  const isAdmin = isAuthenticated && user?.role === 'ADMIN';

  const showToast = (tone: 'success' | 'danger', message: string) => {
    const id = Date.now();
    setToast({ id, tone, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  };

  const pendingQuery = useQuery<PlaceItem[]>({
    queryKey: ['admin', 'places', 'pending'],
    queryFn: getPendingPlacesApi,
    enabled: isAdmin,
    staleTime: 15 * 1000,
    retry: 1,
  });

  const usersQuery = useQuery<AdminUserListResponse>({
    queryKey: [
      'admin',
      'users',
      {
        search: debouncedUserSearch,
        role: userRoleFilter,
        page: userPage,
        size: USERS_PAGE_SIZE,
      },
    ],
    queryFn: () =>
      getAdminUsersApi({
        search: debouncedUserSearch,
        role: userRoleFilter,
        page: userPage,
        size: USERS_PAGE_SIZE,
      }),
    enabled: isAdmin,
    staleTime: 15 * 1000,
    retry: 1,
    placeholderData: keepPreviousData,
  });

  const placeImagesQuery = useQuery<AdminPlaceImagePageResponse>({
    queryKey: [
      'admin',
      'places',
      'images',
      {
        search: debouncedImageSearch,
        category: imageCategoryFilter,
        page: imagePage,
        size: IMAGES_PAGE_SIZE,
      },
    ],
    queryFn: () =>
      getAdminPlacesApi({
        search: debouncedImageSearch,
        category: imageCategoryFilter,
        page: imagePage,
        size: IMAGES_PAGE_SIZE,
      }),
    enabled: isAdmin,
    staleTime: 15 * 1000,
    retry: 1,
    placeholderData: keepPreviousData,
  });

  const approveMutation = useMutation({
    mutationFn: (place: PlaceItem) => approvePlaceApi(place.id),
    onMutate: (place) => {
      setProcessingId(place.id);
    },
    onSuccess: (_data, place) => {
      queryClient.setQueryData<PlaceItem[]>(
        ['admin', 'places', 'pending'],
        (prev) => (prev ? prev.filter((item) => item.id !== place.id) : [])
      );
      void queryClient.invalidateQueries({ queryKey: ['admin', 'places', 'pending'] });
      void queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      void queryClient.invalidateQueries({ queryKey: ['explore-nearby-places'] });
      showToast('success', `Đã duyệt "${place.name}" lên bản đồ MoodGo.`);
    },
    onError: (err: unknown) => {
      showToast(
        'danger',
        extractApiErrorMessage(err, 'Duyệt địa điểm thất bại. Vui lòng thử lại.')
      );
    },
    onSettled: () => {
      setProcessingId(null);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (place: PlaceItem) => rejectPlaceApi(place.id),
    onMutate: (place) => {
      setProcessingId(place.id);
    },
    onSuccess: (_data, place) => {
      queryClient.setQueryData<PlaceItem[]>(
        ['admin', 'places', 'pending'],
        (prev) => (prev ? prev.filter((item) => item.id !== place.id) : [])
      );
      void queryClient.invalidateQueries({ queryKey: ['admin', 'places', 'pending'] });
      showToast('success', `Đã từ chối đề xuất "${place.name}".`);
    },
    onError: (err: unknown) => {
      showToast(
        'danger',
        extractApiErrorMessage(err, 'Từ chối địa điểm thất bại. Vui lòng thử lại.')
      );
    },
    onSettled: () => {
      setProcessingId(null);
    },
  });

  if (authLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-shimmer h-20 w-full rounded-3xl" />
        <AdminSkeletonList />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <m.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-line-subtle bg-surface p-7 text-center text-ink-primary shadow-mg-card backdrop-blur-2xl sm:p-8"
        >
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-status-danger-border bg-status-danger-bg text-status-danger">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1 className="font-heading text-xl font-bold text-ink-primary">
            Khu vực dành riêng cho Quản trị viên
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            {isAuthenticated
              ? 'Tài khoản hiện tại không có quyền ADMIN để duyệt địa điểm cộng đồng.'
              : 'Vui lòng đăng nhập bằng tài khoản Quản trị viên (ADMIN) để truy cập trang kiểm duyệt.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <Link
              to="/"
              className="btn-glass-light inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 text-sm font-medium"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              Về trang chủ
            </Link>
            {!isAuthenticated && (
              <Link
                to="/login"
                className="btn-glass-accent inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 text-sm font-semibold"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Đăng nhập Admin
              </Link>
            )}
          </div>
        </m.section>
      </div>
    );
  }

  const pendingPlaces = pendingQuery.data ?? [];
  const totalRegisteredAccounts = usersQuery.data
    ? usersQuery.data.totalAdmins + usersQuery.data.totalUsers
    : null;

  const handleRoleFilterChange = (role: AdminUserRoleFilter) => {
    setUserRoleFilter(role);
    setUserPage(0);
  };

  const handleResetUserFilters = () => {
    setUserSearchInput('');
    setDebouncedUserSearch('');
    setUserRoleFilter('ALL');
    setUserPage(0);
  };

  const handleImageCategoryChange = (category: AdminPlaceCategoryFilter) => {
    setImageCategoryFilter(category);
    setImagePage(0);
  };

  const handleResetImageFilters = () => {
    setImageSearchInput('');
    setDebouncedImageSearch('');
    setImageCategoryFilter('ALL');
    setImagePage(0);
  };

  const handleUpdateCoverImage = async (
    placeId: string,
    coverImageKey: string | null,
    placeName: string
  ) => {
    await updateAdminPlaceCoverImageApi(placeId, coverImageKey);
    void queryClient.invalidateQueries({ queryKey: ['admin', 'places', 'images'] });
    void queryClient.invalidateQueries({ queryKey: ['recommendations'] });
    void queryClient.invalidateQueries({ queryKey: ['explore-nearby-places'] });
    showToast(
      'success',
      coverImageKey
        ? `Đã cập nhật ảnh đại diện cho "${placeName}".`
        : `Đã xóa ảnh đại diện của "${placeName}".`
    );
  };

  return (
    <div className="space-y-6">
      {/* Non-blocking Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <m.div
            key={toast.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            className={`fixed right-4 top-20 z-[70] flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-mg-float backdrop-blur-2xl ${
              toast.tone === 'success'
                ? 'border-status-verified-border bg-status-verified-bg text-status-verified'
                : 'border-status-danger-border bg-status-danger-bg text-status-danger'
            }`}
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </m.div>
        )}
      </AnimatePresence>

      {/* Header Bar */}
      <header className="space-y-4 rounded-3xl border border-line-subtle bg-surface p-5 shadow-mg-card backdrop-blur-2xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link
                to="/"
                className="btn-glass-light inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-secondary hover:text-ink-primary"
                aria-label="Quay lại trang chủ"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-status-verified-border bg-status-verified-bg px-2.5 py-0.5 text-[11px] font-semibold text-status-verified">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Admin Moderation
              </span>
            </div>
            <h1 className="font-heading text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">
              {activeTab === 'places'
                ? 'Kiểm duyệt địa điểm cộng đồng'
                : activeTab === 'images'
                  ? 'Quản lý ảnh địa điểm'
                  : 'Quản lý tài khoản đăng ký'}
            </h1>
            <p className="text-xs text-ink-secondary sm:text-sm">
              {activeTab === 'places'
                ? 'Xác minh tọa độ, giá 2 tầng và hình ảnh trước khi hiển thị công khai trên bản đồ MoodGo.'
                : activeTab === 'images'
                  ? 'Đồng bộ ảnh thật từ Google Maps / Serper hoặc tải ảnh đại diện cho từng quán trên bản đồ MoodGo.'
                  : 'Theo dõi người dùng đăng ký, phân quyền quản trị viên và điểm uy tín cộng đồng MoodGo.'}
            </p>
          </div>

          {activeTab === 'places' && (
            <div className="flex items-center gap-2.5">
              <span className="rounded-full border border-line-subtle bg-white/10 px-3.5 py-1.5 font-mono text-xs font-semibold text-ink-primary tabular-nums">
                {pendingPlaces.length} chờ duyệt
              </span>
              <m.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => pendingQuery.refetch()}
                disabled={pendingQuery.isFetching}
                className="btn-glass-light inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${pendingQuery.isFetching ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Làm mới</span>
              </m.button>
            </div>
          )}
        </div>

        {/* Pill Tab Switcher */}
        <div
          role="tablist"
          aria-label="Danh mục quản trị"
          className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl border border-line-subtle bg-white/[0.05] p-1.5"
        >
          <button
            type="button"
            role="tab"
            id="admin-tab-places"
            aria-selected={activeTab === 'places'}
            aria-controls="admin-panel-places"
            onClick={() => setActiveTab('places')}
            className={`relative inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              activeTab === 'places'
                ? 'text-brand-strong'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {activeTab === 'places' && (
              <m.span
                layoutId="admin-active-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="btn-glass-accent pointer-events-none absolute inset-0 rounded-xl"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Duyệt địa điểm</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                  activeTab === 'places'
                    ? 'bg-white/15 text-brand-strong'
                    : 'bg-white/10 text-ink-primary'
                }`}
              >
                {pendingPlaces.length}
              </span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            id="admin-tab-images"
            aria-selected={activeTab === 'images'}
            aria-controls="admin-panel-images"
            onClick={() => setActiveTab('images')}
            className={`relative inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              activeTab === 'images'
                ? 'text-brand-strong'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {activeTab === 'images' && (
              <m.span
                layoutId="admin-active-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="btn-glass-accent pointer-events-none absolute inset-0 rounded-xl"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-2">
              <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Ảnh địa điểm</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                  activeTab === 'images'
                    ? 'bg-white/15 text-brand-strong'
                    : 'bg-white/10 text-ink-primary'
                }`}
              >
                {placeImagesQuery.data
                  ? placeImagesQuery.data.totalElements.toLocaleString('vi-VN')
                  : '…'}
              </span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            id="admin-tab-users"
            aria-selected={activeTab === 'users'}
            aria-controls="admin-panel-users"
            onClick={() => setActiveTab('users')}
            className={`relative inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              activeTab === 'users'
                ? 'text-brand-strong'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {activeTab === 'users' && (
              <m.span
                layoutId="admin-active-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="btn-glass-accent pointer-events-none absolute inset-0 rounded-xl"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Tài khoản đăng ký</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                  activeTab === 'users'
                    ? 'bg-white/15 text-brand-strong'
                    : 'bg-white/10 text-ink-primary'
                }`}
              >
                {totalRegisteredAccounts !== null
                  ? totalRegisteredAccounts.toLocaleString('vi-VN')
                  : '…'}
              </span>
            </span>
          </button>
        </div>
      </header>

      {/* Tab Panel: Place Images */}
      {activeTab === 'images' ? (
        <div
          id="admin-panel-images"
          role="tabpanel"
          aria-labelledby="admin-tab-images"
        >
          <AdminPlaceImagesTab
            data={placeImagesQuery.data}
            isLoading={placeImagesQuery.isLoading}
            isFetching={placeImagesQuery.isFetching}
            isError={placeImagesQuery.isError}
            error={placeImagesQuery.error}
            isPlaceholderData={placeImagesQuery.isPlaceholderData}
            searchInput={imageSearchInput}
            onSearchInputChange={setImageSearchInput}
            categoryFilter={imageCategoryFilter}
            onCategoryFilterChange={handleImageCategoryChange}
            page={imagePage}
            onPageChange={setImagePage}
            onRefresh={() => {
              void placeImagesQuery.refetch();
            }}
            onResetFilters={handleResetImageFilters}
            onUpdateCoverImage={handleUpdateCoverImage}
            onNotify={showToast}
          />
        </div>
      ) : activeTab === 'users' ? (
        <div
          id="admin-panel-users"
          role="tabpanel"
          aria-labelledby="admin-tab-users"
        >
          <AdminUsersTab
            data={usersQuery.data}
            isLoading={usersQuery.isLoading}
            isFetching={usersQuery.isFetching}
            isError={usersQuery.isError}
            error={usersQuery.error}
            isPlaceholderData={usersQuery.isPlaceholderData}
            searchInput={userSearchInput}
            onSearchInputChange={setUserSearchInput}
            roleFilter={userRoleFilter}
            onRoleFilterChange={handleRoleFilterChange}
            page={userPage}
            onPageChange={setUserPage}
            onRefresh={() => {
              void usersQuery.refetch();
            }}
            onResetFilters={handleResetUserFilters}
          />
        </div>
      ) : (
        <div
          id="admin-panel-places"
          role="tabpanel"
          aria-labelledby="admin-tab-places"
        >
      {/* Content States */}
      {pendingQuery.isLoading ? (
        <AdminSkeletonList />
      ) : pendingQuery.isError ? (
        <div className="rounded-3xl border border-status-danger-border bg-surface p-7 text-center shadow-mg-card backdrop-blur-2xl">
          <AlertTriangle
            className="mx-auto h-7 w-7 text-status-danger"
            aria-hidden="true"
          />
          <h2 className="mt-3 font-heading text-base font-bold text-ink-primary">
            Không thể tải danh sách chờ duyệt
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {extractApiErrorMessage(
              pendingQuery.error,
              'Vui lòng kiểm tra kết nối backend và thử lại.'
            )}
          </p>
          <button
            type="button"
            onClick={() => pendingQuery.refetch()}
            className="btn-glass-accent mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 text-sm font-semibold"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Thử lại
          </button>
        </div>
      ) : pendingPlaces.length === 0 ? (
        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-line-subtle bg-surface p-10 text-center shadow-mg-card backdrop-blur-2xl"
        >
          <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-status-verified-border bg-status-verified-bg text-status-verified">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="font-heading text-lg font-bold text-ink-primary">
            Tất cả đề xuất đã được xử lý!
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">
            Hiện không có địa điểm nào ở trạng thái chờ duyệt (PENDING). Khi người dùng
            đóng góp quán mới, danh sách sẽ hiển thị tại đây.
          </p>
        </m.div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {pendingPlaces.map((place) => {
              const isBusy = processingId === place.id;
              const catMeta = CATEGORY_META[place.category];
              const mapsCheckUrl = buildSafeGoogleMapsUrl(place.lat, place.lng);
              const imgFailed = Boolean(failedImages[place.id]);

              return (
                <m.article
                  key={place.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 48, scale: 0.96 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-1 gap-5 overflow-hidden rounded-3xl border border-line-subtle bg-surface p-5 text-ink-primary shadow-mg-card backdrop-blur-2xl md:grid-cols-12"
                >
                  {/* Cover Image Preview */}
                  <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-line-subtle bg-subtle md:col-span-4 md:aspect-auto md:min-h-[210px]">
                    {!imgFailed ? (
                      <img
                        src={place.imageUrl}
                        alt={place.name}
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [place.id]: true }))
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
                        <MapPin
                          className="mb-1.5 h-6 w-6 text-ink-muted"
                          aria-hidden="true"
                        />
                        <span className="text-xs font-medium text-ink-secondary">
                          {place.name}
                        </span>
                      </div>
                    )}

                    <span className="absolute left-3 top-3 rounded-full border border-white/20 bg-slate-950/55 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
                      {catMeta.label}
                    </span>
                    <span className="absolute right-3 top-3 rounded-full border border-status-warning-border bg-status-warning-bg px-2.5 py-0.5 text-[11px] font-semibold text-status-warning backdrop-blur-md">
                      PENDING
                    </span>
                  </div>

                  {/* Metadata & Actions */}
                  <div className="flex flex-col justify-between gap-4 md:col-span-8">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h2 className="font-heading text-lg font-bold tracking-tight text-ink-primary">
                            {place.name}
                          </h2>
                          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-secondary">
                            <MapPin
                              className="h-4 w-4 shrink-0 text-brand-strong"
                              aria-hidden="true"
                            />
                            <span>
                              {place.address} ·{' '}
                              <strong className="font-medium text-ink-primary">
                                {place.district}
                              </strong>
                            </span>
                          </p>
                        </div>

                        <a
                          href={mapsCheckUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-glass-light inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-brand-strong"
                        >
                          <span className="font-mono tabular-nums">
                            {place.lat.toFixed(5)}, {place.lng.toFixed(5)}
                          </span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </div>

                      {/* Pricing & Open Hours */}
                      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-line-subtle bg-canvas/60 p-3.5 text-xs sm:grid-cols-3">
                        <div className="space-y-0.5">
                          <span className="flex items-center gap-1 text-ink-muted">
                            <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                            Chi tiêu / người
                          </span>
                          <p className="font-mono font-semibold text-ink-primary tabular-nums">
                            {formatVnd(place.price.avgSpendMin)} –{' '}
                            {formatVnd(place.price.avgSpendMax)}
                          </p>
                        </div>

                        <div className="space-y-0.5">
                          <span className="text-ink-muted">Vé cổng · Gửi xe</span>
                          <p className="font-mono font-semibold text-ink-primary tabular-nums">
                            {place.price.entranceFee === 0
                              ? 'Miễn phí'
                              : formatVnd(place.price.entranceFee)}{' '}
                            ·{' '}
                            {place.price.parkingFeeMax === 0
                              ? 'Miễn phí'
                              : formatVnd(place.price.parkingFeeMax)}
                          </p>
                        </div>

                        <div className="space-y-0.5">
                          <span className="flex items-center gap-1 text-ink-muted">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            Giờ mở cửa
                          </span>
                          <p className="font-mono font-semibold text-ink-primary">
                            {place.openHours}
                          </p>
                        </div>
                      </div>

                      {/* Tags */}
                      {place.contextTags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {place.contextTags.map((tag) => (
                            <span
                              key={tag.label}
                              className="rounded-full border border-line-subtle bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary"
                            >
                              {tag.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Moderation Action Buttons */}
                    <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/10 pt-3">
                      <m.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        disabled={isBusy}
                        onClick={() => rejectMutation.mutate(place)}
                        className="btn-glass-light inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border-status-danger-border/60 px-4 text-xs font-semibold text-status-danger hover:bg-status-danger-bg disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                      >
                        {isBusy && rejectMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>Từ chối</span>
                      </m.button>

                      <m.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        disabled={isBusy}
                        onClick={() => approveMutation.mutate(place)}
                        className="btn-glass-accent inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                      >
                        {isBusy && approveMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>Duyệt lên bản đồ</span>
                      </m.button>
                    </div>
                  </div>
                </m.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
        </div>
      )}
    </div>
  );
}
