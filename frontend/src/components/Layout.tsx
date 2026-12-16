import { ReactNode, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarRange,
  CloudRain,
  CloudSun,
  Compass,
  LogIn,
  LogOut,
  Sparkles,
  Sun,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWeatherTheme, WeatherTheme } from '../context/WeatherThemeContext';

interface LayoutProps {
  children: ReactNode;
}

const NAV_TABS = [
  { id: 'explore', label: 'Khám phá', to: '/', icon: Sparkles, ready: true },
  { id: 'itinerary', label: 'Lịch trình', to: null, icon: CalendarRange, ready: false },
  { id: 'group', label: 'Chốt kèo', to: null, icon: Users, ready: false },
  { id: 'journal', label: 'Nhật ký', to: null, icon: BookOpen, ready: false },
] as const;

const HEADER_THEMES: { id: WeatherTheme; label: string; icon: typeof CloudSun }[] = [
  { id: 'cool', label: 'Mát', icon: CloudSun },
  { id: 'rainy', label: 'Mưa', icon: CloudRain },
  { id: 'hot', label: 'Nắng', icon: Sun },
];

export function Layout({ children }: LayoutProps) {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { theme, setTheme } = useWeatherTheme();
  const [comingSoonMessage, setComingSoonMessage] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleComingSoon = (label: string) => {
    setComingSoonMessage(`Tính năng "${label}" đang hoàn thiện ở Phase 2.`);
    window.setTimeout(() => {
      setComingSoonMessage((prev) =>
        prev?.includes(label) ? null : prev
      );
    }, 2800);
  };

  const isExploreActive =
    location.pathname === '/' || location.pathname.startsWith('/places');

  return (
    <div className="theme-transition flex min-h-screen flex-col bg-canvas text-ink-primary">
      {/* Desktop & Mobile Top Header (64px) */}
      <header className="theme-transition sticky top-0 z-30 h-16 border-b border-line-subtle bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand Logo */}
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-xl focus-visible:outline-none"
          >
            <span
              style={{
                backgroundImage:
                  'linear-gradient(135deg, var(--brand-primary-strong) 0%, var(--brand-accent) 100%)',
              }}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-mg-sm"
            >
              <Compass className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-heading text-lg font-bold tracking-tight text-ink-primary">
                Mood<span className="text-brand-strong">Go</span>
              </span>
              <span className="hidden text-[11px] font-medium text-ink-muted sm:inline">
                Thời tiết × Tâm trạng × Ngân sách
              </span>
            </div>
          </Link>

          {/* Desktop Nav Tabs */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden items-center gap-1 lg:flex"
          >
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              if (tab.ready && tab.to) {
                return (
                  <NavLink
                    key={tab.id}
                    to={tab.to}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                      isExploreActive
                        ? 'bg-subtle text-brand-strong'
                        : 'text-ink-secondary hover:bg-subtle hover:text-ink-primary'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {tab.label}
                  </NavLink>
                );
              }
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleComingSoon(tab.label)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium text-ink-muted transition-colors hover:bg-subtle hover:text-ink-primary"
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Weather Theme Quick Switcher + Auth */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Quick Weather Theme Switcher (Desktop & Tablet) */}
            <div
              role="group"
              aria-label="Chọn giao diện thời tiết"
              className="hidden items-center rounded-full border border-line-subtle bg-subtle p-0.5 sm:inline-flex"
            >
              {HEADER_THEMES.map((item) => {
                const Icon = item.icon;
                const active = theme === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTheme(item.id)}
                    aria-pressed={active}
                    className={`inline-flex min-h-[34px] items-center gap-1 rounded-full px-2.5 text-xs font-semibold transition-all duration-150 ${
                      active
                        ? 'bg-brand-strong text-white shadow-mg-sm'
                        : 'text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Auth Controls */}
            {isLoading ? (
              <div
                className="animate-shimmer h-9 w-28 rounded-xl"
                aria-label="Đang tải thông tin tài khoản"
              />
            ) : isAuthenticated && user ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 rounded-full border border-line-subtle bg-subtle py-1 pl-1 pr-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-strong text-xs font-bold text-white">
                    {user.fullName.charAt(0).toUpperCase()}
                  </span>
                  <div className="hidden min-w-0 leading-tight sm:block">
                    <p className="max-w-[120px] truncate text-xs font-semibold text-ink-primary">
                      {user.fullName}
                    </p>
                    <p className="text-[11px] font-medium text-brand-strong">
                      Uy tín: {user.reputationScore}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Đăng xuất"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-line-subtle bg-surface px-3 text-xs font-semibold text-ink-secondary transition-colors hover:border-status-danger-border hover:bg-status-danger-bg hover:text-status-danger sm:text-sm"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden md:inline">Đăng xuất</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/login"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-ink-primary transition-colors hover:bg-subtle sm:text-sm"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Đăng nhập</span>
                </Link>
                <Link
                  to="/register"
                  className="hidden min-h-[40px] items-center gap-1.5 rounded-xl bg-brand-strong px-3.5 text-sm font-semibold text-white shadow-mg-sm transition-opacity hover:opacity-95 sm:inline-flex"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Đăng ký</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Non-blocking Coming Soon Toast */}
      {comingSoonMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 top-20 z-[60] rounded-2xl border border-line-strong bg-surface px-4 py-3 text-xs font-semibold text-ink-primary shadow-mg-float"
        >
          {comingSoonMessage}
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-4 pb-24 sm:px-6 sm:py-6 md:pb-8">
        {children}
      </main>

      {/* Desktop Footer */}
      <footer className="theme-transition hidden border-t border-line-subtle bg-surface py-5 md:block">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-2 px-6 text-xs text-ink-muted sm:flex-row">
          <p className="font-medium text-ink-secondary">
            © {new Date().getFullYear()} MoodGo — Trợ lý khám phá địa điểm Hà Nội theo Thời tiết × Tâm trạng × Ngân sách.
          </p>
          <p>Dữ liệu bản đồ © OpenStreetMap contributors</p>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (64px, 4 tabs, >= 44px touch target) */}
      <nav
        aria-label="Điều hướng di động"
        className="theme-transition fixed inset-x-0 bottom-0 z-30 h-16 border-t border-line-subtle bg-surface/95 shadow-mg-float backdrop-blur-md md:hidden"
      >
        <div className="grid h-full grid-cols-4 items-center px-1">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            if (tab.ready && tab.to) {
              return (
                <NavLink
                  key={tab.id}
                  to={tab.to}
                  className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
                    isExploreActive
                      ? 'text-brand-strong'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </NavLink>
              );
            }
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleComingSoon(tab.label)}
                className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium text-ink-muted transition-colors hover:text-ink-primary"
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
