import { FormEvent, lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, LogIn, Mail } from 'lucide-react';
import { extractApiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useWeatherTheme } from '../../context/WeatherThemeContext';

const Theme3DCanvas = lazy(() => import('../../components/Theme3DCanvas'));

interface LoginFormErrors {
  email?: string;
  password?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const { theme, meta } = useWeatherTheme();
  const prefersReducedMotion = useReducedMotion();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFormErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const validate = (): LoginFormErrors => {
    const errors: LoginFormErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Vui lòng nhập địa chỉ email.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Định dạng email không hợp lệ.';
    }

    if (!password) {
      errors.password = 'Vui lòng nhập mật khẩu.';
    } else if (password.length < 6) {
      errors.password = 'Mật khẩu phải có ít nhất 6 ký tự.';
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
      await login({
        email: email.trim(),
        password,
      });
      navigate('/', { replace: true });
    } catch (error) {
      setApiError(
        extractApiErrorMessage(
          error,
          'Đăng nhập thất bại. Vui lòng kiểm tra lại email và mật khẩu.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-[calc(100vh-64px)] w-full items-center justify-center overflow-hidden bg-slate-950 px-4 py-10">
      {/* Full-Bleed Active Theme Photo Backdrop with Subtle Ken Burns */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <AnimatePresence initial={false}>
          <m.div
            key={theme}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
          >
            <m.img
              src={`/themes/${theme}.jpg`}
              alt=""
              loading="eager"
              decoding="async"
              initial={{ scale: 1.0 }}
              animate={
                prefersReducedMotion
                  ? { scale: 1.0 }
                  : { scale: 1.07, x: '-1%', y: '-0.8%' }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 12, ease: 'linear' }
              }
              className="h-full w-full object-cover object-center saturate-[1.12] will-change-transform"
            />
          </m.div>
        </AnimatePresence>

        {/* Cinematic Dark Vignette Scrim */}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/65 via-slate-950/40 to-slate-950/70" />
      </div>

      {/* 3D WebGL Bokeh & Starlight Layer */}
      {!prefersReducedMotion && (
        <Suspense fallback={null}>
          <Theme3DCanvas theme={theme} className="z-[2]" />
        </Suspense>
      )}

      {/* Centered Translucent Frosted Glass AuthCard */}
      <div className="relative z-10 w-full max-w-[440px]">
        <div className="theme-transition rounded-3xl border border-white/25 bg-slate-950/35 p-6 text-white shadow-[0_24px_64px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-2xl sm:p-8">
          {/* Active Theme Context Pill */}
          <div className="mb-4 flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/90 backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
              Không gian {meta.label} · Hà Nội
            </span>
          </div>

          {/* Smooth Translucent Tab Switcher */}
          <div
            role="tablist"
            aria-label="Chuyển đổi đăng nhập và đăng ký"
            className="mb-6 grid grid-cols-2 rounded-2xl border border-white/15 bg-white/[0.08] p-1 backdrop-blur-md"
          >
            <span
              role="tab"
              aria-selected={true}
              className="relative flex min-h-[40px] items-center justify-center rounded-xl text-sm font-bold text-white"
            >
              <m.span
                layoutId="auth-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 -z-10 rounded-xl border border-white/25 bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] backdrop-blur-md"
              />
              Đăng nhập
            </span>
            <Link
              to="/register"
              role="tab"
              aria-selected={false}
              className="flex min-h-[40px] items-center justify-center rounded-xl text-sm font-semibold text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              Đăng ký
            </Link>
          </div>

          <div className="mb-6 text-center">
            <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/25 bg-white/12 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] backdrop-blur-md">
              <LogIn className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-white">
              Chào mừng trở lại
            </h1>
            <p className="mt-1.5 text-sm text-white/75">
              Đăng nhập để lưu địa điểm yêu thích và cập nhật giá minh bạch cùng cộng đồng.
            </p>
          </div>

          <AnimatePresence>
            {apiError && (
              <m.div
                key="login-api-error"
                role="alert"
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.18 }}
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-300/40 bg-rose-500/20 px-4 py-3 text-sm font-medium text-rose-100 backdrop-blur-md"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{apiError}</span>
              </m.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Email */}
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-semibold text-white/90"
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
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
                  aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                  className={`min-h-[44px] w-full rounded-xl border bg-white/10 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-white/45 backdrop-blur-md transition-colors hover:bg-white/[0.14] focus:bg-white/[0.16] focus:outline-none focus:ring-2 ${
                    fieldErrors.email
                      ? 'border-rose-300/60 focus:border-rose-300 focus:ring-rose-400/30'
                      : 'border-white/20 focus:border-white/55 focus:ring-white/20'
                  }`}
                />
              </div>
              {fieldErrors.email && (
                <p
                  id="login-email-error"
                  className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-200"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-semibold text-white/90"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  placeholder="Nhập mật khẩu của bạn"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                  className={`min-h-[44px] w-full rounded-xl border bg-white/10 py-2.5 pl-10 pr-12 text-sm text-white placeholder:text-white/45 backdrop-blur-md transition-colors hover:bg-white/[0.14] focus:bg-white/[0.16] focus:outline-none focus:ring-2 ${
                    fieldErrors.password
                      ? 'border-rose-300/60 focus:border-rose-300 focus:ring-rose-400/30'
                      : 'border-white/20 focus:border-white/55 focus:ring-white/20'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-white/65 transition-colors hover:bg-white/15 hover:text-white"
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
                  id="login-password-error"
                  className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-200"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <m.button
              type="submit"
              disabled={isSubmitting}
              whileTap={isSubmitting ? undefined : { scale: 0.98 }}
              className="btn-glass-dark-strong mt-2 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Đang đăng nhập...
                </>
              ) : (
                'Đăng nhập'
              )}
            </m.button>
          </form>

          <p className="mt-6 text-center text-sm text-white/75">
            Chưa có tài khoản?{' '}
            <Link
              to="/register"
              className="font-semibold text-white underline-offset-4 hover:underline"
            >
              Đăng ký ngay
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
