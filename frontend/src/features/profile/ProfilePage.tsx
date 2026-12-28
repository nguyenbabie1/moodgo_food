import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, m } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Award,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Globe,
  Home,
  Link2,
  Loader2,
  LogIn,
  Mail,
  MonitorSmartphone,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  AccessLogItem,
  getMyAccessLogsApi,
  updateMyProfileApi,
} from '../../api/auth';
import { extractApiErrorMessage } from '../../api/client';
import { uploadMediaApi } from '../../api/media';
import { UserAvatar } from '../../components/UserAvatar';
import { useAuth } from '../../context/AuthContext';
import {
  formatViDate,
  formatViDateTime,
  getAccessLogActionMeta,
} from '../../utils/accessLog';
import { sanitizeExternalUrl } from '../../utils/url';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const BIO_MAX_LENGTH = 240;

interface ProfileToast {
  id: number;
  tone: 'success' | 'danger';
  message: string;
}

function ProfileSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Đang tải trang hồ sơ cá nhân"
    >
      <div className="animate-shimmer h-20 w-full rounded-3xl" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="animate-shimmer h-96 rounded-3xl lg:col-span-5" />
        <div className="animate-shimmer h-96 rounded-3xl lg:col-span-7" />
      </div>
      <div className="animate-shimmer h-64 w-full rounded-3xl" />
    </div>
  );
}

export function ProfilePage() {
  const {
    user,
    isAuthenticated,
    isLoading: authLoading,
    setUserProfile,
  } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);

  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<ProfileToast | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName ?? '');
    setBio(user.bio ?? '');
    setAvatarUrl(user.avatarUrl ?? null);
    setUrlInput(
      user.avatarUrl && /^https:\/\//i.test(user.avatarUrl) ? user.avatarUrl : ''
    );
  }, [user]);

  const showToast = (tone: 'success' | 'danger', message: string) => {
    const id = Date.now();
    setToast({ id, tone, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  };

  const accessLogsQuery = useQuery<AccessLogItem[]>({
    queryKey: ['auth', 'me', 'access-logs'],
    queryFn: getMyAccessLogsApi,
    enabled: isAuthenticated,
    staleTime: 20 * 1000,
    retry: 1,
  });

  const updateProfileMutation = useMutation({
    mutationFn: updateMyProfileApi,
    onSuccess: (updatedProfile) => {
      setUserProfile(updatedProfile);
      setFormError(null);
      void queryClient.invalidateQueries({
        queryKey: ['auth', 'me', 'access-logs'],
      });
      showToast('success', 'Đã cập nhật hồ sơ cá nhân thành công.');
    },
    onError: (err: unknown) => {
      const msg = extractApiErrorMessage(
        err,
        'Không thể cập nhật hồ sơ. Vui lòng thử lại.'
      );
      setFormError(msg);
      showToast('danger', msg);
    },
  });

  const handleAvatarFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAvatarError(null);

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setAvatarError('Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.');
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Dung lượng ảnh tối đa 5MB. Vui lòng chọn ảnh nhỏ hơn.');
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const uploaded = await uploadMediaApi(file);
      const nextAvatar = uploaded.url || uploaded.objectKey;
      setAvatarUrl(nextAvatar);
      setUrlInput('');
      showToast(
        'success',
        'Đã tải ảnh đại diện lên. Nhấn "Lưu thay đổi" để áp dụng.'
      );
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(
        err,
        'Tải ảnh lên thất bại. Vui lòng thử lại.'
      );
      setAvatarError(msg);
      showToast('danger', msg);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleApplyExternalUrl = () => {
    setAvatarError(null);
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setAvatarError('Vui lòng nhập đường dẫn ảnh HTTPS.');
      return;
    }
    const safeUrl = sanitizeExternalUrl(trimmed);
    if (!safeUrl) {
      setAvatarError('Đường dẫn ảnh phải là URL hợp lệ bắt đầu bằng https://');
      return;
    }
    setAvatarUrl(safeUrl);
    setShowUrlInput(false);
    showToast('success', 'Đã cập nhật ảnh xem trước. Nhấn "Lưu thay đổi" để lưu.');
  };

  const handleRemoveAvatar = () => {
    setAvatarUrl(null);
    setUrlInput('');
    setAvatarError(null);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setFormError('Họ và tên cần từ 2 đến 120 ký tự.');
      return;
    }

    const trimmedBio = bio.trim();
    if (trimmedBio.length > BIO_MAX_LENGTH) {
      setFormError(`Giới thiệu ngắn tối đa ${BIO_MAX_LENGTH} ký tự.`);
      return;
    }

    updateProfileMutation.mutate({
      fullName: trimmedName,
      bio: trimmedBio.length > 0 ? trimmedBio : null,
      avatarUrl: avatarUrl && avatarUrl.trim().length > 0 ? avatarUrl.trim() : null,
    });
  };

  if (authLoading) {
    return <ProfileSkeleton />;
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <m.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-line-subtle bg-surface p-7 text-center text-ink-primary shadow-mg-card backdrop-blur-2xl sm:p-8"
        >
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-brand-primary/40 bg-brand-primary/15 text-brand-strong">
            <User className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1 className="font-heading text-xl font-bold text-ink-primary">
            Đăng nhập để quản lý hồ sơ cá nhân
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            Bạn cần đăng nhập tài khoản MoodGo để cập nhật ảnh đại diện, thông tin
            cá nhân và xem lịch sử truy cập gần đây.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <Link
              to="/"
              className="btn-glass-light inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 text-sm font-medium"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              Về trang chủ
            </Link>
            <Link
              to="/login"
              className="btn-glass-accent inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 text-sm font-semibold"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Đăng nhập ngay
            </Link>
          </div>
        </m.section>
      </div>
    );
  }

  const isAdmin = user.role === 'ADMIN';
  const recentLogs = (accessLogsQuery.data ?? []).slice(0, 10);
  const reputationScore = user.reputationScore ?? 0;

  return (
    <div className="space-y-6">
      {/* Non-blocking Toast */}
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

      {/* Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line-subtle bg-surface p-5 shadow-mg-card backdrop-blur-2xl sm:p-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="btn-glass-light inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-secondary hover:text-ink-primary"
              aria-label="Quay lại trang chủ"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-primary/40 bg-brand-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-brand-strong">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              Hồ sơ MoodGo
            </span>
          </div>
          <h1 className="font-heading text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">
            Hồ sơ cá nhân & Bảo mật
          </h1>
          <p className="text-xs text-ink-secondary sm:text-sm">
            Cập nhật ảnh đại diện, thông tin hiển thị và theo dõi hoạt động đăng nhập gần đây của bạn.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <Link
              to="/admin"
              className="btn-glass-light inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-brand-strong"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trang Quản trị</span>
            </Link>
          )}
        </div>
      </header>

      {/* Main Profile Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Avatar Upload & Account Summary */}
        <m.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-between gap-5 rounded-3xl border border-line-subtle bg-surface p-6 shadow-mg-card backdrop-blur-2xl lg:col-span-5"
        >
          <div className="space-y-5">
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                <UserAvatar
                  fullName={fullName || user.fullName}
                  email={user.email}
                  avatarUrl={avatarUrl}
                  size="xl"
                  highlightAdmin={isAdmin}
                  className="shadow-mg-card ring-4 ring-white/10"
                />

                <m.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  disabled={isUploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Tải ảnh đại diện mới"
                  className="btn-glass-accent absolute -bottom-1 -right-1 flex h-10 w-10 items-center justify-center rounded-full shadow-mg-float disabled:opacity-60"
                >
                  {isUploadingAvatar ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Camera className="h-4 w-4" aria-hidden="true" />
                  )}
                </m.button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarFileChange}
                  className="hidden"
                />
              </div>

              <h2 className="mt-4 font-heading text-lg font-bold text-ink-primary">
                {fullName.trim() || user.fullName}
              </h2>
              <p className="mt-0.5 break-all text-xs text-ink-secondary">
                {user.email}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {isAdmin ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-brand-primary/50 bg-brand-primary/20 px-2.5 py-0.5 text-[11px] font-semibold text-brand-strong">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    ADMIN
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-line-subtle bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                    Thành viên (USER)
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full border border-status-warning-border bg-status-warning-bg px-2.5 py-0.5 font-mono text-[11px] font-semibold text-brand-strong tabular-nums">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Uy tín: {reputationScore.toLocaleString('vi-VN')}
                </span>
              </div>
            </div>

            {/* Avatar Controls */}
            <div className="space-y-2.5 rounded-2xl border border-line-subtle bg-white/[0.04] p-4">
              <p className="text-xs font-semibold text-ink-primary">
                Ảnh đại diện
              </p>
              <p className="text-[11px] leading-relaxed text-ink-muted">
                Hỗ trợ JPG, PNG, WebP tối đa 5MB hoặc dán link ảnh HTTPS trực tiếp.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <m.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={isUploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-glass-light inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold disabled:opacity-60"
                >
                  {isUploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isUploadingAvatar ? 'Đang tải...' : 'Tải từ máy'}</span>
                </m.button>

                <m.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    setShowUrlInput((prev) => !prev);
                    setAvatarError(null);
                  }}
                  className="btn-glass-light inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dán link</span>
                </m.button>

                {avatarUrl && (
                  <m.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={handleRemoveAvatar}
                    aria-label="Xóa ảnh đại diện"
                    className="btn-glass-light inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border-status-danger-border/50 px-3 text-xs font-semibold text-status-danger hover:bg-status-danger-bg"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Xóa ảnh</span>
                  </m.button>
                )}
              </div>

              <AnimatePresence>
                {showUrlInput && (
                  <m.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden pt-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="https://example.com/avatar.jpg"
                        aria-label="Đường dẫn ảnh đại diện HTTPS"
                        className="min-h-[38px] min-w-0 flex-1 rounded-xl border border-line-subtle bg-white/[0.06] px-3 text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand-primary/60 focus:bg-white/[0.09] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleApplyExternalUrl}
                        className="btn-glass-accent inline-flex min-h-[38px] shrink-0 items-center rounded-xl px-3 text-xs font-semibold"
                      >
                        Áp dụng
                      </button>
                    </div>
                  </m.div>
                )}
              </AnimatePresence>

              {avatarError && (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-medium text-status-danger"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{avatarError}</span>
                </p>
              )}
            </div>
          </div>

          {/* Account Metadata Grid */}
          <div className="grid grid-cols-2 gap-2.5 border-t border-white/10 pt-4 text-xs">
            <div className="rounded-xl border border-line-subtle bg-white/[0.04] p-3">
              <span className="flex items-center gap-1 text-ink-muted">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Ngày tham gia
              </span>
              <p className="mt-1 font-mono font-semibold text-ink-primary tabular-nums">
                {formatViDate(user.createdAt)}
              </p>
            </div>
            <div className="rounded-xl border border-line-subtle bg-white/[0.04] p-3">
              <span className="flex items-center gap-1 text-ink-muted">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Đăng nhập gần nhất
              </span>
              <p className="mt-1 font-mono font-semibold text-ink-primary tabular-nums">
                {formatViDateTime(user.lastLoginAt, 'Hiện tại')}
              </p>
            </div>
          </div>
        </m.section>

        {/* Right Column: Edit Profile Form */}
        <m.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-3xl border border-line-subtle bg-surface p-6 shadow-mg-card backdrop-blur-2xl lg:col-span-7"
        >
          <div className="mb-5 border-b border-white/10 pb-4">
            <h2 className="font-heading text-lg font-bold text-ink-primary">
              Thông tin tài khoản
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Tên và ảnh đại diện sẽ được hiển thị khi bạn chia sẻ đánh giá hoặc đề xuất địa điểm mới.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Full Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="profile-full-name"
                className="block text-xs font-semibold text-ink-primary"
              >
                Họ và tên <span className="text-status-danger">*</span>
              </label>
              <input
                id="profile-full-name"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nhập họ và tên của bạn"
                className="min-h-[44px] w-full rounded-2xl border border-line-subtle bg-white/[0.06] px-4 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus:border-brand-primary/60 focus:bg-white/[0.09] focus:outline-none"
              />
              <p className="text-[11px] text-ink-muted">
                Từ 2 đến 120 ký tự.
              </p>
            </div>

            {/* Read-only Email */}
            <div className="space-y-1.5">
              <label
                htmlFor="profile-email"
                className="flex items-center gap-1.5 text-xs font-semibold text-ink-primary"
              >
                <Mail className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                <span>Email đăng nhập</span>
              </label>
              <input
                id="profile-email"
                type="email"
                readOnly
                disabled
                value={user.email}
                className="min-h-[44px] w-full cursor-not-allowed rounded-2xl border border-line-subtle bg-white/[0.03] px-4 py-2.5 text-sm text-ink-muted"
              />
            </div>

            {/* Bio */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="profile-bio"
                  className="block text-xs font-semibold text-ink-primary"
                >
                  Giới thiệu ngắn (Bio)
                </label>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    bio.length > BIO_MAX_LENGTH
                      ? 'font-semibold text-status-danger'
                      : 'text-ink-muted'
                  }`}
                >
                  {bio.length}/{BIO_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id="profile-bio"
                rows={4}
                maxLength={BIO_MAX_LENGTH}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Chia sẻ gu ăn uống, quán cà phê yêu thích hoặc phong cách khám phá Hà Nội của bạn..."
                className="w-full resize-none rounded-2xl border border-line-subtle bg-white/[0.06] px-4 py-3 text-sm leading-relaxed text-ink-primary placeholder:text-ink-muted transition-colors focus:border-brand-primary/60 focus:bg-white/[0.09] focus:outline-none"
              />
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-2xl border border-status-danger-border bg-status-danger-bg px-4 py-3 text-xs font-medium text-status-danger"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/10 pt-4">
              <m.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                disabled={updateProfileMutation.isPending || isUploadingAvatar}
                className="btn-glass-accent inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
              >
                {updateProfileMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {updateProfileMutation.isPending
                    ? 'Đang lưu...'
                    : 'Lưu thay đổi'}
                </span>
              </m.button>
            </div>
          </form>
        </m.section>
      </div>

      {/* My Recent Access History Card */}
      <m.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        aria-labelledby="recent-access-heading"
        className="space-y-4 rounded-3xl border border-line-subtle bg-surface p-5 shadow-mg-card backdrop-blur-2xl sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2
              id="recent-access-heading"
              className="flex items-center gap-2 font-heading text-base font-bold text-ink-primary sm:text-lg"
            >
              <Activity className="h-5 w-5 text-brand-strong" aria-hidden="true" />
              <span>Lịch sử truy cập gần đây</span>
            </h2>
            <p className="text-xs text-ink-secondary">
              Hiển thị 10 hoạt động đăng nhập và cập nhật tài khoản gần nhất của bạn.
            </p>
          </div>

          <m.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={accessLogsQuery.isFetching}
            onClick={() => void accessLogsQuery.refetch()}
            className="btn-glass-light inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${accessLogsQuery.isFetching ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Làm mới</span>
          </m.button>
        </div>

        {accessLogsQuery.isLoading ? (
          <div className="space-y-2.5" aria-busy="true">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="animate-shimmer h-14 w-full rounded-2xl"
              />
            ))}
          </div>
        ) : accessLogsQuery.isError ? (
          <div className="rounded-2xl border border-status-danger-border bg-status-danger-bg/40 p-5 text-center">
            <AlertTriangle
              className="mx-auto h-6 w-6 text-status-danger"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-medium text-ink-primary">
              Không thể tải lịch sử truy cập
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              {extractApiErrorMessage(
                accessLogsQuery.error,
                'Vui lòng thử lại sau.'
              )}
            </p>
            <button
              type="button"
              onClick={() => void accessLogsQuery.refetch()}
              className="btn-glass-light mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Thử lại
            </button>
          </div>
        ) : recentLogs.length === 0 ? (
          <div className="rounded-2xl border border-line-subtle bg-white/[0.04] p-6 text-center">
            <Activity
              className="mx-auto h-6 w-6 text-ink-muted"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-medium text-ink-primary">
              Chưa có bản ghi truy cập nào
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Các hoạt động đăng nhập và thay đổi hồ sơ của bạn sẽ được ghi nhận tại đây.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.08] overflow-hidden rounded-2xl border border-line-subtle bg-white/[0.03]">
            {recentLogs.map((log) => {
              const meta = getAccessLogActionMeta(log.action);
              return (
                <div
                  key={log.id}
                  className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-ink-secondary">
                      <MonitorSmartphone
                        className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                      <span>{log.deviceLabel || 'Thiết bị không xác định'}</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{log.ipAddress || '—'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-ink-secondary tabular-nums">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                      <span>{formatViDateTime(log.createdAt)}</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </m.section>
    </div>
  );
}
