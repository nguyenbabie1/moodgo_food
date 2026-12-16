import { FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
  UserPlus,
} from 'lucide-react';
import { extractApiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

interface RegisterFormErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegisterFormErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const validate = (): RegisterFormErrors => {
    const errors: RegisterFormErrors = {};
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      errors.fullName = 'Vui lòng nhập họ và tên.';
    } else if (trimmedName.length < 2) {
      errors.fullName = 'Họ và tên phải có ít nhất 2 ký tự.';
    }

    if (!trimmedEmail) {
      errors.email = 'Vui lòng nhập địa chỉ email.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Định dạng email không hợp lệ.';
    }

    if (!password) {
      errors.password = 'Vui lòng nhập mật khẩu.';
    } else if (password.length < 8) {
      errors.password = 'Mật khẩu phải có ít nhất 8 ký tự.';
    } else if (password.length > 72) {
      errors.password = 'Mật khẩu không được vượt quá 72 ký tự.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Vui lòng xác nhận mật khẩu.';
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Mật khẩu xác nhận không khớp.';
    }

    return errors;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError(null);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      navigate('/', { replace: true });
    } catch (error) {
      setApiError(
        extractApiErrorMessage(
          error,
          'Đăng ký thất bại. Email có thể đã được sử dụng hoặc dữ liệu chưa hợp lệ.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[420px] flex-col justify-center py-4 sm:py-8">
      <div className="theme-transition rounded-3xl border border-line-subtle bg-surface p-6 shadow-mg-card sm:p-8">
        {/* Smooth Tab Switcher */}
        <div
          role="tablist"
          aria-label="Chuyển đổi đăng nhập và đăng ký"
          className="mb-6 grid grid-cols-2 rounded-2xl border border-line-subtle bg-subtle p-1"
        >
          <Link
            to="/login"
            role="tab"
            aria-selected={false}
            className="flex min-h-[40px] items-center justify-center rounded-xl text-sm font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
          >
            Đăng nhập
          </Link>
          <span
            role="tab"
            aria-selected={true}
            className="flex min-h-[40px] items-center justify-center rounded-xl bg-surface text-sm font-bold text-brand-strong shadow-mg-sm"
          >
            Đăng ký
          </span>
        </div>

        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-subtle text-brand-strong">
            <UserPlus className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-ink-primary">
            Tạo tài khoản MoodGo
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Lưu địa điểm yêu thích và nhận gợi ý cá nhân hóa theo tâm trạng.
          </p>
        </div>

        <AnimatePresence>
          {apiError && (
            <m.div
              key="register-api-error"
              role="alert"
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-status-danger-border bg-status-danger-bg px-4 py-3 text-sm font-medium text-status-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{apiError}</span>
            </m.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Full Name */}
          <div>
            <label
              htmlFor="register-fullname"
              className="mb-1.5 block text-sm font-semibold text-ink-primary"
            >
              Họ và tên
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="register-fullname"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (fieldErrors.fullName) {
                    setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                  }
                }}
                placeholder="Nguyễn Văn A"
                aria-invalid={Boolean(fieldErrors.fullName)}
                aria-describedby={fieldErrors.fullName ? 'register-fullname-error' : undefined}
                className={`min-h-[44px] w-full rounded-xl border bg-surface py-2.5 pl-10 pr-3.5 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
                  fieldErrors.fullName
                    ? 'border-status-danger-border focus:border-status-danger focus:ring-status-danger/20'
                    : 'border-line-subtle focus:border-brand-primary focus:ring-brand-primary/20'
                }`}
              />
            </div>
            {fieldErrors.fullName && (
              <p
                id="register-fullname-error"
                className="mt-1.5 flex items-center gap-1 text-xs font-medium text-status-danger"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {fieldErrors.fullName}
              </p>
            )}
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="register-email"
              className="mb-1.5 block text-sm font-semibold text-ink-primary"
            >
              Email
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                placeholder="ban@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
                className={`min-h-[44px] w-full rounded-xl border bg-surface py-2.5 pl-10 pr-3.5 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
                  fieldErrors.email
                    ? 'border-status-danger-border focus:border-status-danger focus:ring-status-danger/20'
                    : 'border-line-subtle focus:border-brand-primary focus:ring-brand-primary/20'
                }`}
              />
            </div>
            {fieldErrors.email && (
              <p
                id="register-email-error"
                className="mt-1.5 flex items-center gap-1 text-xs font-medium text-status-danger"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {fieldErrors.email}
              </p>
            )}
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="register-password"
              className="mb-1.5 block text-sm font-semibold text-ink-primary"
            >
              Mật khẩu
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }
                }}
                placeholder="8 – 72 ký tự"
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'register-password-error' : undefined}
                className={`min-h-[44px] w-full rounded-xl border bg-surface py-2.5 pl-10 pr-12 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
                  fieldErrors.password
                    ? 'border-status-danger-border focus:border-status-danger focus:ring-status-danger/20'
                    : 'border-line-subtle focus:border-brand-primary focus:ring-brand-primary/20'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted hover:bg-subtle hover:text-ink-primary"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p
                id="register-password-error"
                className="mt-1.5 flex items-center gap-1 text-xs font-medium text-status-danger"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {fieldErrors.password}
              </p>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <label
              htmlFor="register-confirm-password"
              className="mb-1.5 block text-sm font-semibold text-ink-primary"
            >
              Xác nhận mật khẩu
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="register-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                  }
                }}
                placeholder="Nhập lại mật khẩu"
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={
                  fieldErrors.confirmPassword ? 'register-confirm-password-error' : undefined
                }
                className={`min-h-[44px] w-full rounded-xl border bg-surface py-2.5 pl-10 pr-3.5 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
                  fieldErrors.confirmPassword
                    ? 'border-status-danger-border focus:border-status-danger focus:ring-status-danger/20'
                    : 'border-line-subtle focus:border-brand-primary focus:ring-brand-primary/20'
                }`}
              />
            </div>
            {fieldErrors.confirmPassword && (
              <p
                id="register-confirm-password-error"
                className="mt-1.5 flex items-center gap-1 text-xs font-medium text-status-danger"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <m.button
            type="submit"
            disabled={isSubmitting}
            whileTap={isSubmitting ? undefined : { scale: 0.98 }}
            className="mt-2 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand-strong px-4 text-sm font-bold text-white shadow-mg-sm transition-opacity duration-150 hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Đang tạo tài khoản...
              </>
            ) : (
              'Đăng ký'
            )}
          </m.button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-secondary">
          Đã có tài khoản?{' '}
          <Link
            to="/login"
            className="font-semibold text-brand-strong hover:underline"
          >
            Đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}
