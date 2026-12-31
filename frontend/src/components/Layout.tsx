import { ReactNode, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarRange,
  Compass,
  Home,
  LogIn,
  LogOut,
  Map as MapIcon,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWeatherTheme } from '../context/WeatherThemeContext';
import { AmbientSceneBackdrop } from './AmbientSceneBackdrop';
import { UserAvatar } from './UserAvatar';
import { WeatherSkyToggle } from './WeatherSkyToggle';
import { preloadRoute } from '../utils/routePreload';

interface LayoutProps {
  children: ReactNode;
}

const BASE_NAV_TABS = [
  { id: 'home', label: 'Trang chủ', to: '/', icon: Home, ready: true },
  { id: 'explore', label: 'Khám phá', to: '/explore', icon: MapIcon, ready: true },
  { id: 'itinerary', label: 'Lịch trình', to: '/day-planner', icon: CalendarRange, ready: true },
  { id: 'group', label: 'Chốt kèo', to: null, icon: Users, ready: false },
  { id: 'journal', label: 'Nhật ký', to: null, icon: BookOpen, ready: false },
] as const;

const ADMIN_NAV_TAB = {
  id: 'admin',
  label: 'Quản trị',
  to: '/admin',
  icon: ShieldCheck,
  ready: true,
} as const;

export function Layout({ children }: LayoutProps) {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { theme } = useWeatherTheme();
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

  const isExplorePage = location.pathname === '/explore';
  const isHomePage = location.pathname === '/';
  const isAuthPage =
    location.pathname === '/login' || location.pathname === '/register';

  const isAdmin = isAuthenticated && user?.role === 'ADMIN';
  const navTabs = isAdmin ? [...BASE_NAV_TABS, ADMIN_NAV_TAB] : BASE_NAV_TABS;

  const isTabActive = (tabId: string) => {
    if (tabId === 'home') {
      return location.pathname === '/';
    }
    if (tabId === 'explore') {
      return (
        location.pathname === '/explore' ||
        location.pathname.startsWith('/places')
      );
    }
    if (tabId === 'itinerary') {
      return (
        location.pathname === '/day-planner' ||
        location.pathname.startsWith('/plans')
      );
    }
    if (tabId === 'admin') {
      return location.pathname.startsWith('/admin');
    }
    return false;
  };

  const themeBgImageUrl = `url(/themes/${theme}.jpg)`;

  return (
    <div
      className={`theme-transition relative isolate flex min-h-screen flex-col text-ink-primary ${
        isExplorePage || isAuthPage ? 'bg-slate-950' : 'bg-transparent'
      }`}
    >
      {/* Global Synchronized Blurred Theme Photo & Deep Atmospheric Canvas Backdrop (always mounted to prevent flash on route transitions) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-canvas"
      >
        <div
          className={`moodgo-theme-backdrop-gradient absolute inset-0 transition-opacity duration-300 ${
            isExplorePage || isAuthPage ? 'opacity-0' : 'opacity-100'
          }`}
        />
        <div
          className={`absolute inset-0 scale-110 bg-cover bg-center blur-3xl saturate-125 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isExplorePage || isAuthPage ? 'opacity-40' : 'opacity-[0.28]'
          }`}
          style={{ backgroundImage: themeBgImageUrl }}
        />
        <div
          className={`absolute inset-0 transition-opacity duration-300 ${
            isExplorePage || isAuthPage ? 'opacity-0' : 'opacity-100'
          }`}
          style={{
            background:
              'linear-gradient(180deg, color-mix(in srgb, var(--bg-canvas) 35%, transparent) 0%, color-mix(in srgb, var(--bg-canvas) 74%, transparent) 58%, var(--bg-canvas) 100%)',
          }}
        />
      </div>

      {/* Global Ambient Festive & Weather Backdrop (GPU-only, disabled on full-bleed map) */}
      <AmbientSceneBackdrop disabled={isExplorePage} />

      {/* Desktop & Mobile Top Header (64px) — Full-Bleed Active Theme Photo + Frosted Dark Glass */}
      <header className="sticky top-0 z-30 h-16 border-b border-white/15 text-white shadow-[0_8px_28px_-10px_rgba(15,23,42,0.45)]">
        {/* Background theme photo + frosted dark glass overlay (clipped cleanly without clipping dropdowns) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <div
            className="absolute inset-0 bg-cover bg-center saturate-[1.12] transition-[background-image] duration-500"
            style={{ backgroundImage: themeBgImageUrl }}
          />
          <div className="absolute inset-0 bg-slate-950/45 backdrop-blur-md" />
        </div>

        <div className="flex h-full w-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
          {/* Brand Logo */}
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <m.span
              whileHover={{ rotate: 10, scale: 1.04 }}
              whileTap={{ scale: 0.94 }}
              className="btn-glass-dark flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
            >
              <Compass className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
            </m.span>
            <div className="flex flex-col leading-none">
              <span className="whitespace-nowrap font-heading text-lg font-bold tracking-tight text-white drop-shadow-sm">
                Mood<span className="text-amber-300">Go</span>
              </span>
              <span className="hidden whitespace-nowrap text-[11px] font-medium text-white/75 xl:inline">
                Thời tiết × Tâm trạng × Ngân sách
              </span>
            </div>
          </Link>

          {/* Desktop Nav Tabs */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden shrink-0 items-center gap-1 lg:flex"
          >
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              if (tab.ready && tab.to) {
                const active = isTabActive(tab.id);
                return (
                  <div key={tab.id} className="relative shrink-0">
                    <NavLink
                      to={tab.to}
                      onMouseEnter={() => preloadRoute(tab.to)}
                      onFocus={() => preloadRoute(tab.to)}
                      className={`relative inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                        active
                          ? 'text-white'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {active && (
                        <m.span
                          layoutId="header-nav-active-pill"
                          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          className="absolute inset-0 -z-10 rounded-xl border border-white/25 bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] backdrop-blur-md"
                        />
                      )}
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{tab.label}</span>
                    </NavLink>
                  </div>
                );
              }
              return (
                <m.button
                  key={tab.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => handleComingSoon(tab.label)}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-sm font-medium text-white/75 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </m.button>
              );
            })}
          </nav>

          {/* Right Controls: Compact Illustrated Sky Toggle + Auth */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <WeatherSkyToggle variant="compact" className="shrink-0" />

            {/* Auth Controls */}
            {isLoading ? (
              <div
                className="h-9 w-28 shrink-0 animate-pulse rounded-xl bg-white/20"
                aria-label="Đang tải thông tin tài khoản"
              />
            ) : isAuthenticated && user ? (
              <div className="flex shrink-0 items-center gap-2">
                <m.div whileTap={{ scale: 0.96 }} className="shrink-0">
                  <Link
                    to="/profile"
                    aria-label={`Hồ sơ cá nhân của ${user.fullName}`}
                    className={`flex shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-2.5 backdrop-blur-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:pr-3 ${
                      location.pathname === '/profile'
                        ? 'border-amber-300/60 bg-white/25'
                        : 'border-white/25 bg-white/15 hover:border-white/40 hover:bg-white/20'
                    }`}
                  >
                    <UserAvatar
                      fullName={user.fullName}
                      email={user.email}
                      avatarUrl={user.avatarUrl}
                      size="xs"
                      highlightAdmin={isAdmin}
                    />
                    <div className="min-w-0 leading-tight">
                      <p className="max-w-[76px] truncate text-xs font-semibold text-white sm:max-w-[110px]">
                        {user.fullName}
                      </p>
                      <p className="hidden whitespace-nowrap text-[11px] font-medium text-amber-200 xl:block">
                        Uy tín: {user.reputationScore ?? 0}
                      </p>
                    </div>
                  </Link>
                </m.div>
                <m.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={handleLogout}
                  aria-label="Đăng xuất"
                  className="btn-glass-dark inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-medium text-white/95 sm:text-sm"
                >
                  <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                  <span className="hidden whitespace-nowrap md:inline">Đăng xuất</span>
                </m.button>
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-1.5">
                <m.div whileTap={{ scale: 0.96 }} className="shrink-0">
                  <Link
                    to="/login"
                    className="btn-glass-dark inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-medium sm:text-sm"
                  >
                    <LogIn className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    <span>Đăng nhập</span>
                  </Link>
                </m.div>
                <m.div whileTap={{ scale: 0.96 }} className="hidden shrink-0 md:block">
                  <Link
                    to="/register"
                    className="btn-glass-dark-strong inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-sm font-semibold"
                  >
                    <UserPlus className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    <span>Đăng ký</span>
                  </Link>
                </m.div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Non-blocking Coming Soon Toast */}
      <AnimatePresence>
        {comingSoonMessage && (
          <m.div
            key="coming-soon-toast"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed right-4 top-20 z-[60] rounded-2xl border border-line-subtle bg-surface px-4 py-3 text-xs font-medium text-ink-primary shadow-mg-float backdrop-blur-2xl"
          >
            {comingSoonMessage}
          </m.div>
        )}
      </AnimatePresence>

      {/* Main Content — single persistent <main> so route transitions never unmount/flash */}
      <main
        className={
          isExplorePage
            ? 'relative z-10 w-full flex-1 overflow-x-clip'
            : isHomePage
            ? 'relative z-10 w-full flex-1 overflow-x-clip pb-24 md:pb-8'
            : isAuthPage
            ? 'relative z-10 w-full flex-1 overflow-x-clip pb-16 md:pb-0'
            : 'relative z-10 mx-auto w-full max-w-[1280px] flex-1 overflow-x-clip px-4 py-4 pb-24 sm:px-6 sm:py-6 md:pb-8'
        }
      >
        {children}
      </main>

      {/* Desktop Footer (hidden on full-bleed satellite map page) */}
      {!isExplorePage && (
        <footer className="theme-transition relative z-10 hidden border-t border-white/10 bg-surface/90 py-5 text-ink-primary backdrop-blur-2xl md:block">
          <div className="flex w-full flex-col items-center justify-between gap-2 px-4 text-xs text-ink-muted sm:flex-row sm:px-6 lg:px-10">
            <p className="font-medium text-ink-secondary">
              © {new Date().getFullYear()} MoodGo — Trợ lý khám phá địa điểm Hà
              Nội theo Thời tiết × Tâm trạng × Ngân sách.
            </p>
            <p>Bản đồ vệ tinh © Esri · Bản đồ đường © OpenStreetMap</p>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Navigation Bar (64px, 5 tabs, >= 44px touch target) */}
      <nav
        aria-label="Điều hướng di động"
        className="theme-transition fixed inset-x-0 bottom-0 z-30 h-16 border-t border-white/10 bg-surface/90 text-ink-primary shadow-mg-float backdrop-blur-2xl md:hidden"
      >
        <div
          className={`grid h-full items-center px-1 ${
            isAdmin ? 'grid-cols-6' : 'grid-cols-5'
          }`}
        >
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            if (tab.ready && tab.to) {
              const active = isTabActive(tab.id);
              return (
                <m.div key={tab.id} whileTap={{ scale: 0.92 }} className="relative">
                  <NavLink
                    to={tab.to}
                    className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
                      active
                        ? 'text-brand-strong'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {active && (
                      <m.span
                        layoutId="mobile-nav-active-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                        className="absolute inset-x-2 inset-y-1 -z-10 rounded-xl bg-brand-primary/10"
                      />
                    )}
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </NavLink>
                </m.div>
              );
            }
            return (
              <m.button
                key={tab.id}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => handleComingSoon(tab.label)}
                className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium text-ink-muted transition-colors hover:text-ink-primary"
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{tab.label}</span>
              </m.button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
