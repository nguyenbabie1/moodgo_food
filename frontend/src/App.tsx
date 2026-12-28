import { lazy, Suspense, useEffect, useRef } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  AnimatePresence,
  domMax,
  LazyMotion,
  m,
  MotionConfig,
  useReducedMotion,
} from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AuthProvider } from './context/AuthContext';
import { WeatherThemeProvider } from './context/WeatherThemeContext';
import { HomePage } from './features/home/HomePage';

const ExploreMapPage = lazy(() =>
  import('./features/explore/ExploreMapPage').then((mod) => ({ default: mod.ExploreMapPage }))
);
const PlaceDetailPage = lazy(() =>
  import('./features/places/PlaceDetailPage').then((mod) => ({ default: mod.PlaceDetailPage }))
);
const DayPlannerPage = lazy(() =>
  import('./features/dayplan/DayPlannerPage').then((mod) => ({ default: mod.DayPlannerPage }))
);
const SharedPlanPage = lazy(() =>
  import('./features/dayplan/SharedPlanPage').then((mod) => ({ default: mod.SharedPlanPage }))
);
const AdminPlacesPage = lazy(() =>
  import('./features/admin/AdminPlacesPage').then((mod) => ({ default: mod.AdminPlacesPage }))
);
const ProfilePage = lazy(() =>
  import('./features/profile/ProfilePage').then((mod) => ({ default: mod.ProfilePage }))
);
const LoginPage = lazy(() =>
  import('./features/auth/LoginPage').then((mod) => ({ default: mod.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./features/auth/RegisterPage').then((mod) => ({ default: mod.RegisterPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RouteLoadingFallback() {
  return (
    <div className="mx-auto flex min-h-[55vh] max-w-5xl items-center justify-center px-4 py-16">
      <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-slate-950/60 px-5 py-3 text-sm text-white/80 backdrop-blur-xl">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-amber-300" />
        <span>Đang tải giao diện...</span>
      </div>
    </div>
  );
}

function getRouteIndex(pathname: string): number {
  if (pathname === '/') return 0;
  if (pathname === '/explore') return 1;
  if (pathname.startsWith('/places')) return 2;
  if (pathname === '/day-planner' || pathname.startsWith('/plans')) return 3;
  if (pathname.startsWith('/admin')) return 4;
  if (pathname === '/profile') return 5;
  if (pathname === '/login') return 6;
  if (pathname === '/register') return 7;
  return 0;
}

function AnimatedRoutes() {
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const prevIndexRef = useRef(getRouteIndex(location.pathname));
  const currentIndex = getRouteIndex(location.pathname);
  const direction = currentIndex >= prevIndexRef.current ? 1 : -1;

  useEffect(() => {
    prevIndexRef.current = currentIndex;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [currentIndex, location.pathname]);

  return (
    <>
      {!prefersReducedMotion && (
        <m.div
          key={`progress-${location.pathname}`}
          aria-hidden="true"
          initial={{ scaleX: 0, opacity: 0.95 }}
          animate={{ scaleX: 1, opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed inset-x-0 top-16 z-40 h-[2px] origin-left bg-gradient-to-r from-white/30 via-white to-amber-300/90"
        />
      )}

      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <m.div
          key={location.pathname}
          custom={direction}
          initial={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, x: direction * 44, scale: 0.988 }
          }
          animate={
            prefersReducedMotion
              ? { opacity: 1 }
              : { opacity: 1, x: 0, scale: 1 }
          }
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, x: -direction * 32, scale: 0.992 }
          }
          transition={
            prefersReducedMotion
              ? { duration: 0.14, ease: 'easeOut' }
              : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
          }
          className="w-full will-change-transform"
        >
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes location={location}>
              <Route path="/" element={<HomePage />} />
              <Route path="/explore" element={<ExploreMapPage />} />
              <Route path="/places/:id" element={<PlaceDetailPage />} />
              <Route path="/day-planner" element={<DayPlannerPage />} />
              <Route path="/plans/:slug" element={<SharedPlanPage />} />
              <Route path="/admin" element={<AdminPlacesPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </m.div>
      </AnimatePresence>
    </>
  );
}

export function App() {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <WeatherThemeProvider>
            <AuthProvider>
              <BrowserRouter>
                <Layout>
                  <AnimatedRoutes />
                </Layout>
              </BrowserRouter>
            </AuthProvider>
          </WeatherThemeProvider>
        </QueryClientProvider>
      </MotionConfig>
    </LazyMotion>
  );
}

export default App;
