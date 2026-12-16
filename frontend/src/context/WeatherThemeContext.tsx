import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export type WeatherTheme = 'cool' | 'rainy' | 'hot';

export interface WeatherContextMeta {
  id: WeatherTheme;
  shortLabel: string;
  label: string;
  temperatureC: number;
  conditionText: string;
  suggestion: string;
}

export const WEATHER_THEMES: Record<WeatherTheme, WeatherContextMeta> = {
  cool: {
    id: 'cool',
    shortLabel: 'Mát',
    label: 'Mát mẻ',
    temperatureC: 24,
    conditionText: 'Trời mát, gió nhẹ',
    suggestion: 'Trời mát 24°C — lý tưởng dạo Hồ Tây, café sân vườn hoặc hẹn hò nhẹ nhàng',
  },
  rainy: {
    id: 'rainy',
    shortLabel: 'Mưa',
    label: 'Mưa / Lạnh',
    temperatureC: 20,
    conditionText: 'Mưa phùn nhẹ',
    suggestion: 'Trời mưa 20°C — hợp lẩu nấm nóng hổi, phở ấm hoặc café sách trong nhà',
  },
  hot: {
    id: 'hot',
    shortLabel: 'Nắng',
    label: 'Nắng nóng',
    temperatureC: 35,
    conditionText: 'Nắng gắt, tia UV cao',
    suggestion: 'Trời nắng 35°C — ưu tiên quán có điều hòa mát sâu, trà lạnh hoặc công viên nhiều cây',
  },
};

const WEATHER_STORAGE_KEY = 'moodgo_weather_theme';

function getInitialTheme(): WeatherTheme {
  try {
    const saved = window.localStorage.getItem(WEATHER_STORAGE_KEY);
    if (saved === 'cool' || saved === 'rainy' || saved === 'hot') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'cool';
}

interface WeatherThemeContextValue {
  theme: WeatherTheme;
  meta: WeatherContextMeta;
  setTheme: (next: WeatherTheme) => void;
}

const WeatherThemeContext = createContext<WeatherThemeContextValue | undefined>(undefined);

interface WeatherThemeProviderProps {
  children: ReactNode;
}

export function WeatherThemeProvider({ children }: WeatherThemeProviderProps) {
  const [theme, setThemeState] = useState<WeatherTheme>(getInitialTheme);

  const setTheme = useCallback((next: WeatherTheme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(WEATHER_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-weather-theme', theme);
  }, [theme]);

  const value = useMemo<WeatherThemeContextValue>(
    () => ({
      theme,
      meta: WEATHER_THEMES[theme],
      setTheme,
    }),
    [theme, setTheme]
  );

  return (
    <WeatherThemeContext.Provider value={value}>
      {children}
    </WeatherThemeContext.Provider>
  );
}

export function useWeatherTheme(): WeatherThemeContextValue {
  const ctx = useContext(WeatherThemeContext);
  if (!ctx) {
    throw new Error('useWeatherTheme phải được sử dụng bên trong WeatherThemeProvider.');
  }
  return ctx;
}
