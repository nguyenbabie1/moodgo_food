import { WeatherTheme } from '../context/WeatherThemeContext';
import { apiClient, ApiResponse } from './client';

export interface WeatherData {
  latitude: number;
  longitude: number;
  gridKey: string;
  temperatureC: number;
  humidityPercent: number;
  weatherCode: number;
  condition: string;
  conditionLabelVi: string;
  weatherBucket: string;
  theme: WeatherTheme;
  timeSlot: string;
  timeSlotLabelVi: string;
  suggestionHint: string;
  cacheHit: boolean;
  fallback: boolean;
  fetchedAt: string;
}

export async function getCurrentWeatherApi(
  lat: number,
  lng: number
): Promise<WeatherData> {
  const res = await apiClient.get<ApiResponse<WeatherData>>('/weather/current', {
    params: { lat, lng },
  });
  return res.data.data;
}
