import { apiClient, ApiResponse } from './client';

export interface GeoLocationOption {
  displayName: string;
  shortLabel: string;
  district?: string | null;
  province?: string | null;
  latitude: number;
  longitude: number;
}

export const VIETNAM_POPULAR_CITIES: GeoLocationOption[] = [
  { displayName: 'Hà Nội, Việt Nam', shortLabel: 'Hà Nội', district: 'Hoàn Kiếm', province: 'Hà Nội', latitude: 21.0285, longitude: 105.8542 },
  { displayName: 'TP. Hồ Chí Minh, Việt Nam', shortLabel: 'TP. Hồ Chí Minh', district: 'Quận 1', province: 'TP. Hồ Chí Minh', latitude: 10.7769, longitude: 106.7009 },
  { displayName: 'Đà Nẵng, Việt Nam', shortLabel: 'Đà Nẵng', district: 'Hải Châu', province: 'Đà Nẵng', latitude: 16.0544, longitude: 108.2022 },
  { displayName: 'Hải Phòng, Việt Nam', shortLabel: 'Hải Phòng', district: 'Hồng Bàng', province: 'Hải Phòng', latitude: 20.8449, longitude: 106.6881 },
  { displayName: 'Cần Thơ, Việt Nam', shortLabel: 'Cần Thơ', district: 'Ninh Kiều', province: 'Cần Thơ', latitude: 10.0452, longitude: 105.7469 },
  { displayName: 'Huế, Thừa Thiên Huế', shortLabel: 'Huế', district: 'TP. Huế', province: 'Thừa Thiên Huế', latitude: 16.4637, longitude: 107.5909 },
  { displayName: 'Nha Trang, Khánh Hòa', shortLabel: 'Nha Trang', district: 'TP. Nha Trang', province: 'Khánh Hòa', latitude: 12.2388, longitude: 109.1967 },
  { displayName: 'Đà Lạt, Lâm Đồng', shortLabel: 'Đà Lạt', district: 'TP. Đà Lạt', province: 'Lâm Đồng', latitude: 11.9404, longitude: 108.4583 },
  { displayName: 'Vũng Tàu, Bà Rịa - Vũng Tàu', shortLabel: 'Vũng Tàu', district: 'TP. Vũng Tàu', province: 'Bà Rịa - Vũng Tàu', latitude: 10.346, longitude: 107.0843 },
  { displayName: 'Hội An, Quảng Nam', shortLabel: 'Hội An', district: 'TP. Hội An', province: 'Quảng Nam', latitude: 15.8801, longitude: 108.338 },
  { displayName: 'Hạ Long, Quảng Ninh', shortLabel: 'Hạ Long', district: 'TP. Hạ Long', province: 'Quảng Ninh', latitude: 20.9599, longitude: 107.0425 },
  { displayName: 'Phú Quốc, Kiên Giang', shortLabel: 'Phú Quốc', district: 'TP. Phú Quốc', province: 'Kiên Giang', latitude: 10.227, longitude: 103.9633 },
  { displayName: 'Quy Nhơn, Bình Định', shortLabel: 'Quy Nhơn', district: 'TP. Quy Nhơn', province: 'Bình Định', latitude: 13.783, longitude: 109.2197 },
  { displayName: 'Vinh, Nghệ An', shortLabel: 'Vinh', district: 'TP. Vinh', province: 'Nghệ An', latitude: 18.6796, longitude: 105.6813 },
  { displayName: 'Buôn Ma Thuột, Đắk Lắk', shortLabel: 'Buôn Ma Thuột', district: 'TP. Buôn Ma Thuột', province: 'Đắk Lắk', latitude: 12.6667, longitude: 108.05 },
  { displayName: 'Sa Pa, Lào Cai', shortLabel: 'Sa Pa', district: 'TX. Sa Pa', province: 'Lào Cai', latitude: 22.3364, longitude: 103.8438 },
  { displayName: 'Phan Thiết, Bình Thuận', shortLabel: 'Phan Thiết', district: 'TP. Phan Thiết', province: 'Bình Thuận', latitude: 10.9289, longitude: 108.1021 },
  { displayName: 'Thủ Dầu Một, Bình Dương', shortLabel: 'Bình Dương', district: 'Thủ Dầu Một', province: 'Bình Dương', latitude: 10.9804, longitude: 106.6519 },
];

export async function reverseGeocodeApi(
  lat: number,
  lng: number
): Promise<GeoLocationOption> {
  const res = await apiClient.get<ApiResponse<GeoLocationOption>>('/geo/reverse', {
    params: { lat, lng },
  });
  return res.data.data;
}

export async function searchVietnamLocationsApi(
  query: string
): Promise<GeoLocationOption[]> {
  const res = await apiClient.get<ApiResponse<GeoLocationOption[]>>('/geo/search', {
    params: query.trim() ? { q: query.trim() } : undefined,
  });
  return Array.isArray(res.data.data) ? res.data.data : [];
}
