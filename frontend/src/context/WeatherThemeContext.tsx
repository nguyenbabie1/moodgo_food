import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export type WeatherTheme =
  | 'christmas'
  | 'tet'
  | 'halloween'
  | 'valentine'
  | 'midautumn'
  | 'newyear'
  | 'hot'
  | 'rainy'
  | 'cool';

export interface WeatherContextMeta {
  id: WeatherTheme;
  shortLabel: string;
  label: string;
  badgeText: string;
  imageSrc: string;
  temperatureC: number;
  conditionText: string;
  suggestion: string;
  heroTitle: string;
  heroSubtitle: string;
  isFestive: boolean;
}

export const WEATHER_THEME_ORDER: WeatherTheme[] = [
  'christmas',
  'tet',
  'halloween',
  'valentine',
  'midautumn',
  'newyear',
  'hot',
  'rainy',
  'cool',
];

export const WEATHER_THEMES: Record<WeatherTheme, WeatherContextMeta> = {
  christmas: {
    id: 'christmas',
    shortLabel: 'Noel',
    label: 'Giáng Sinh',
    badgeText: 'Mùa lễ hội Giáng Sinh',
    imageSrc: '/themes/christmas.jpg',
    temperatureC: 16,
    conditionText: 'Đêm đông Giáng Sinh se lạnh',
    suggestion:
      'Không khí Giáng Sinh 16°C — lý tưởng thưởng thức café nóng ánh đèn vàng, lẩu ấm hoặc dạo phố Nhà Thờ Lớn',
    heroTitle: 'Giáng Sinh ấm áp, hôm nay đi đâu?',
    heroSubtitle:
      'Tận hưởng không khí lễ hội Hà Nội cùng gợi ý quán ấm cúng, góc check-in lung linh chuẩn tâm trạng & ngân sách.',
    isFestive: true,
  },
  tet: {
    id: 'tet',
    shortLabel: 'Tết',
    label: 'Tết Nguyên Đán',
    badgeText: 'Mùa xuân Tết Việt',
    imageSrc: '/themes/tet.jpg',
    temperatureC: 21,
    conditionText: 'Xuân se lạnh, nắng nhẹ',
    suggestion:
      'Không khí Tết 21°C — hợp dạo phố hoa, trà bánh truyền thống và tụ tập bạn bè đầu năm',
    heroTitle: 'Du xuân rộn ràng, hôm nay ghé đâu?',
    heroSubtitle:
      'Khám phá quán trà ấm, món ngon ngày xuân và điểm dạo chơi rực rỡ sắc hoa khắp Hà Nội.',
    isFestive: true,
  },
  halloween: {
    id: 'halloween',
    shortLabel: 'Halloween',
    label: 'Halloween',
    badgeText: 'Đêm hội Halloween',
    imageSrc: '/themes/halloween.jpg',
    temperatureC: 22,
    conditionText: 'Đêm thu se lạnh, huyền bí',
    suggestion:
      'Đêm Halloween 22°C — cực hợp quán cocktail bí ẩn, café concept ma mị hoặc tụ tập hóa trang cùng hội bạn',
    heroTitle: 'Đêm Halloween huyền bí, đi đâu chơi?',
    heroSubtitle:
      'Săn ngay quán bar ánh nến, café decor bí ngô độc lạ và tụ điểm vui chơi đêm chuẩn gu bạn chọn.',
    isFestive: true,
  },
  valentine: {
    id: 'valentine',
    shortLabel: '14/2',
    label: 'Lễ Tình Nhân 14/2',
    badgeText: 'Lễ Tình Nhân 14/2',
    imageSrc: '/themes/valentine.jpg',
    temperatureC: 19,
    conditionText: 'Tối xuân dịu nhẹ, lãng mạn',
    suggestion:
      'Lễ Tình Nhân 19°C — lý tưởng cho bữa tối ánh nến, rooftop ngắm Hồ Tây và quán café ngọt ngào cho hai người',
    heroTitle: 'Hẹn hò 14/2 lãng mạn, chọn quán nào?',
    heroSubtitle:
      'Gợi ý nhà hàng view đẹp, quán café yên tĩnh và góc dạo chơi tinh tế cho buổi tối đáng nhớ bên người thương.',
    isFestive: true,
  },
  midautumn: {
    id: 'midautumn',
    shortLabel: 'Trung Thu',
    label: 'Trung Thu',
    badgeText: 'Đêm hội Trăng Rằm',
    imageSrc: '/themes/midautumn.jpg',
    temperatureC: 25,
    conditionText: 'Đêm thu trăng sáng, gió mát',
    suggestion:
      'Đêm Trung Thu 25°C — hợp thưởng trà sen bánh nướng, dạo phố đèn lồng Hàng Mã và ngắm trăng ven hồ',
    heroTitle: 'Đêm rằm phá cỗ, tối nay dạo đâu?',
    heroSubtitle:
      'Khám phá tiệm trà cổ, góc phố đèn lồng rực rỡ và quán ăn ấm cúng sum vầy cùng gia đình, bạn bè.',
    isFestive: true,
  },
  newyear: {
    id: 'newyear',
    shortLabel: 'Giao Thừa',
    label: 'Giao Thừa',
    badgeText: 'Đêm Giao Thừa & Pháo hoa',
    imageSrc: '/themes/newyear.jpg',
    temperatureC: 17,
    conditionText: 'Đêm giao mùa se lạnh, rực rỡ',
    suggestion:
      'Đêm Giao Thừa 17°C — ưu tiên rooftop ngắm pháo hoa, quán mở xuyên đêm và điểm countdown sôi động',
    heroTitle: 'Đếm ngược Giao Thừa, đón năm mới ở đâu?',
    heroSubtitle:
      'Tìm ngay tọa độ ngắm pháo hoa đẹp nhất, lounge nâng ly mừng năm mới và quán ăn đêm mở cửa xuyên giao thừa.',
    isFestive: true,
  },
  hot: {
    id: 'hot',
    shortLabel: 'Nắng',
    label: 'Nắng nóng',
    badgeText: 'Thời tiết nắng rực rỡ',
    imageSrc: '/themes/hot.jpg',
    temperatureC: 35,
    conditionText: 'Nắng gắt, tia UV cao',
    suggestion:
      'Trời nắng 35°C — ưu tiên quán có điều hòa mát sâu, trà lạnh hoặc công viên nhiều cây',
    heroTitle: 'Tránh nắng cực chill, hôm nay đi đâu?',
    heroSubtitle:
      'Gợi ý ngay quán mát lạnh, trà trái cây giải nhiệt và không gian xanh dịu mắt gần bạn.',
    isFestive: false,
  },
  rainy: {
    id: 'rainy',
    shortLabel: 'Mưa',
    label: 'Mưa lạnh',
    badgeText: 'Thời tiết mưa se lạnh',
    imageSrc: '/themes/rainy.jpg',
    temperatureC: 20,
    conditionText: 'Mưa phùn nhẹ',
    suggestion:
      'Trời mưa 20°C — hợp lẩu nấm nóng hổi, phở ấm hoặc café sách trong nhà',
    heroTitle: 'Trời mưa se lạnh, ghé quán ấm nào?',
    heroSubtitle:
      'Từ nồi lẩu nghi ngút khói đến góc café sách trú mưa — MoodGo lọc sẵn điểm đến gần bạn.',
    isFestive: false,
  },
  cool: {
    id: 'cool',
    shortLabel: 'Mát',
    label: 'Mát mẻ',
    badgeText: 'Thời tiết mát lành',
    imageSrc: '/themes/cool.jpg',
    temperatureC: 24,
    conditionText: 'Trời mát, gió nhẹ',
    suggestion:
      'Trời mát 24°C — lý tưởng dạo Hồ Tây, café sân vườn hoặc hẹn hò nhẹ nhàng',
    heroTitle: 'Trời mát trong lành, hôm nay đi đâu?',
    heroSubtitle:
      'Chạm chọn tâm trạng, ngân sách & bán kính — MoodGo gợi ý chuẩn gu theo thời tiết Hà Nội.',
    isFestive: false,
  },
};

export type ThemeMode = 'auto' | 'manual';

export interface AutoHolidayResolution {
  theme: WeatherTheme;
  holidayLabel: string | null;
}

/**
 * Tự động nhận diện dịp lễ theo ngày dương lịch.
 * Ngày thường ngoài các dịp lễ trả về 'cool' với holidayLabel = null
 * để WeatherBanner có thể đồng bộ thêm theo thời tiết thực Open-Meteo (hot | rainy | cool).
 */
export function resolveAutoHolidayTheme(
  date: Date = new Date()
): AutoHolidayResolution {
  const month = date.getMonth() + 1;
  const day = date.getDate();

  // 10/12 – 26/12: Giáng Sinh
  if (month === 12 && day >= 10 && day <= 26) {
    return { theme: 'christmas', holidayLabel: 'Mùa lễ hội Giáng Sinh' };
  }

  // 27/12 – 03/01: Đêm Giao Thừa & Năm Mới
  if ((month === 12 && day >= 27) || (month === 1 && day <= 3)) {
    return { theme: 'newyear', holidayLabel: 'Đêm Giao Thừa & Năm Mới' };
  }

  // 10/02 – 15/02: Lễ Tình Nhân 14/2 (ưu tiên trước khoảng Tết)
  if (month === 2 && day >= 10 && day <= 15) {
    return { theme: 'valentine', holidayLabel: 'Lễ Tình Nhân 14/2' };
  }

  // 15/01 – 20/02 (ngoài 10–15/02): Tết Nguyên Đán
  if ((month === 1 && day >= 15) || (month === 2 && day <= 20)) {
    return { theme: 'tet', holidayLabel: 'Tết Nguyên Đán' };
  }

  // 10/09 – 30/09: Tết Trung Thu
  if (month === 9 && day >= 10 && day <= 30) {
    return { theme: 'midautumn', holidayLabel: 'Tết Trung Thu' };
  }

  // 20/10 – 01/11: Lễ hội Halloween
  if ((month === 10 && day >= 20) || (month === 11 && day <= 1)) {
    return { theme: 'halloween', holidayLabel: 'Lễ hội Halloween' };
  }

  return { theme: 'cool', holidayLabel: null };
}

const WEATHER_STORAGE_KEY = 'moodgo_scene_theme_v3';
const WEATHER_MODE_STORAGE_KEY = 'moodgo_scene_mode_v3';

function isValidTheme(value: string | null): value is WeatherTheme {
  return value !== null && WEATHER_THEME_ORDER.includes(value as WeatherTheme);
}

interface InitialThemeState {
  theme: WeatherTheme;
  themeMode: ThemeMode;
  autoHolidayLabel: string | null;
}

function getInitialThemeState(): InitialThemeState {
  const autoResolved = resolveAutoHolidayTheme();

  try {
    const savedMode = window.localStorage.getItem(WEATHER_MODE_STORAGE_KEY);
    const savedTheme = window.localStorage.getItem(WEATHER_STORAGE_KEY);

    if (savedMode === 'manual' && isValidTheme(savedTheme)) {
      return {
        theme: savedTheme,
        themeMode: 'manual',
        autoHolidayLabel: autoResolved.holidayLabel,
      };
    }
  } catch {
    // Ignore storage errors
  }

  return {
    theme: autoResolved.theme,
    themeMode: 'auto',
    autoHolidayLabel: autoResolved.holidayLabel,
  };
}

interface WeatherThemeContextValue {
  theme: WeatherTheme;
  meta: WeatherContextMeta;
  themeMode: ThemeMode;
  autoHolidayLabel: string | null;
  setTheme: (next: WeatherTheme) => void;
  resetToAutoTheme: () => void;
  syncAutoWeatherTheme: (weatherTheme: 'hot' | 'rainy' | 'cool') => void;
}

const WeatherThemeContext = createContext<WeatherThemeContextValue | undefined>(
  undefined
);

interface WeatherThemeProviderProps {
  children: ReactNode;
}

export function WeatherThemeProvider({ children }: WeatherThemeProviderProps) {
  const [initialState] = useState<InitialThemeState>(getInitialThemeState);
  const [theme, setThemeState] = useState<WeatherTheme>(initialState.theme);
  const [themeMode, setThemeMode] = useState<ThemeMode>(initialState.themeMode);
  const [autoHolidayLabel, setAutoHolidayLabel] = useState<string | null>(
    initialState.autoHolidayLabel
  );

  const setTheme = useCallback((next: WeatherTheme) => {
    setThemeState(next);
    setThemeMode('manual');
    try {
      window.localStorage.setItem(WEATHER_STORAGE_KEY, next);
      window.localStorage.setItem(WEATHER_MODE_STORAGE_KEY, 'manual');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const resetToAutoTheme = useCallback(() => {
    const resolved = resolveAutoHolidayTheme();
    setThemeState(resolved.theme);
    setAutoHolidayLabel(resolved.holidayLabel);
    setThemeMode('auto');
    try {
      window.localStorage.setItem(WEATHER_MODE_STORAGE_KEY, 'auto');
      window.localStorage.removeItem(WEATHER_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const syncAutoWeatherTheme = useCallback(
    (weatherTheme: 'hot' | 'rainy' | 'cool') => {
      if (themeMode !== 'auto' || autoHolidayLabel !== null) return;
      setThemeState((prev) => (prev === weatherTheme ? prev : weatherTheme));
    },
    [autoHolidayLabel, themeMode]
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-weather-theme', theme);
  }, [theme]);

  const value = useMemo<WeatherThemeContextValue>(
    () => ({
      theme,
      meta: WEATHER_THEMES[theme],
      themeMode,
      autoHolidayLabel,
      setTheme,
      resetToAutoTheme,
      syncAutoWeatherTheme,
    }),
    [
      theme,
      themeMode,
      autoHolidayLabel,
      setTheme,
      resetToAutoTheme,
      syncAutoWeatherTheme,
    ]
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
    throw new Error(
      'useWeatherTheme phải được sử dụng bên trong WeatherThemeProvider.'
    );
  }
  return ctx;
}
