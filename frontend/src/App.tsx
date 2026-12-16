import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, domMax, LazyMotion, MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { PageTransition } from './components/PageTransition';
import { AuthProvider } from './context/AuthContext';
import { WeatherThemeProvider } from './context/WeatherThemeContext';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { HomePage } from './features/home/HomePage';
import { PlaceDetailPage } from './features/places/PlaceDetailPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route
          path="/"
          element={
            <PageTransition>
              <HomePage />
            </PageTransition>
          }
        />
        <Route
          path="/places/:id"
          element={
            <PageTransition>
              <PlaceDetailPage />
            </PageTransition>
          }
        />
        <Route
          path="/login"
          element={
            <PageTransition>
              <LoginPage />
            </PageTransition>
          }
        />
        <Route
          path="/register"
          element={
            <PageTransition>
              <RegisterPage />
            </PageTransition>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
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
