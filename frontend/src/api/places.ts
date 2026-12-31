import { WeatherTheme } from '../context/WeatherThemeContext';
import {
  ContextTag,
  getFallbackPlaceImage,
  MoodId,
  Place,
  PlaceCategory,
} from '../data/samplePlaces';
import { buildSafeGoogleMapsUrl, sanitizeExternalUrl } from '../utils/url';
import { apiClient, ApiResponse } from './client';
import { resolveMediaUrl } from './media';

export interface NearbyPlacesParams {
  lat: number;
  lng: number;
  radiusKm?: number;
  category?: PlaceCategory;
  maxBudget?: number;
  openNow?: boolean;
  limit?: number;
}

export interface PlaceTagApiDto {
  code: string;
  groupType: string;
  labelVi: string;
  weight?: number | null;
}

export interface PlaceApiDto {
  id: string;
  name: string;
  category: PlaceCategory;
  latitude: number;
  longitude: number;
  distanceKm?: number | null;
  distanceMeters?: number | null;
  address: string;
  district?: string | null;
  openHoursJson?: Record<string, unknown> | null;
  openHoursLabel?: string | null;
  openNow?: boolean | null;
  avgPriceMin?: number | null;
  avgPriceMax?: number | null;
  entranceFee?: number | null;
  parkingFee?: number | null;
  estimatedTotalPerPerson?: number | null;
  weekendSurcharge?: number | null;
  googleMapsUrl?: string | null;
  coverImageKey?: string | null;
  coverImageUrl?: string | null;
  avgRating?: number | null;
  reviewCount?: number | null;
  status?: string | null;
  description?: string | null;
  reason?: string | null;
  tags?: PlaceTagApiDto[] | null;
}

export interface PlaceItem extends Place {
  distanceKm?: number;
  matchPercent?: number;
  score?: number;
  status?: string;
  source: 'api' | 'sample';
}

export interface SuggestPlaceRequest {
  name: string;
  category: PlaceCategory;
  address: string;
  district: string;
  latitude: number;
  longitude: number;
  openHoursJson?: Record<string, string>;
  avgPriceMin: number;
  avgPriceMax: number;
  entranceFee: number;
  parkingFee: number;
  coverImageKey?: string;
  tagCodes?: string[];
}

type NearbyPlacesResponseData =
  | PlaceApiDto[]
  | { items?: PlaceApiDto[]; places?: PlaceApiDto[]; content?: PlaceApiDto[] };

const MOOD_TAG_MAP: Record<string, MoodId> = {
  chill: 'relax',
  relax: 'relax',
  energize: 'energize',
  dating: 'date',
  date: 'date',
  hangout: 'hangout',
  deadline: 'deadline',
  healing: 'healing',
  comfort: 'casual',
  casual: 'casual',
};

const WEATHER_TAG_MAP: Record<string, WeatherTheme> = {
  cold: 'rainy',
  rainy: 'rainy',
  hot: 'hot',
  sunny: 'hot',
  cool: 'cool',
  humid: 'cool',
};

function formatOpenHours(dto: PlaceApiDto): string {
  if (dto.openHoursLabel && dto.openHoursLabel.trim().length > 0) {
    return dto.openHoursLabel.trim();
  }

  const hours = dto.openHoursJson;
  if (hours && typeof hours === 'object') {
    if (typeof hours.open === 'string' && typeof hours.close === 'string') {
      return `${hours.open} – ${hours.close}`;
    }
    const preferredKeys = ['daily', 'all', 'mon', 'weekday', 'default'];
    for (const key of preferredKeys) {
      const val = hours[key];
      if (typeof val === 'string' && val.trim().length > 0) {
        return val.trim();
      }
      if (
        val &&
        typeof val === 'object' &&
        'open' in val &&
        'close' in val &&
        typeof (val as Record<string, unknown>).open === 'string' &&
        typeof (val as Record<string, unknown>).close === 'string'
      ) {
        return `${(val as Record<string, unknown>).open} – ${(val as Record<string, unknown>).close}`;
      }
    }
    const firstValue = Object.values(hours).find(
      (v): v is string => typeof v === 'string' && v.trim().length > 0
    );
    if (firstValue) {
      return firstValue.trim();
    }
  }

  return dto.category === 'SCENIC' ? 'Mở cửa cả ngày' : '08:00 – 22:00';
}

function buildDefaultReason(
  dto: PlaceApiDto,
  contextTags: ContextTag[]
): string {
  if (dto.reason && dto.reason.trim().length > 0) {
    return dto.reason.trim();
  }
  if (contextTags.length > 0) {
    return `Phù hợp: ${contextTags
      .slice(0, 2)
      .map((t) => t.label)
      .join(' · ')}`;
  }
  if (dto.district) {
    return `Điểm đến nổi bật tại ${dto.district}, thuận tiện di chuyển quanh vị trí của bạn`;
  }
  return 'Địa điểm được MoodGo chọn lọc theo vị trí & bối cảnh hiện tại';
}

function buildDefaultDescription(dto: PlaceApiDto): string {
  if (dto.description && dto.description.trim().length > 0) {
    return dto.description.trim();
  }
  const districtText = dto.district ? ` tại khu vực ${dto.district}` : '';
  return `${dto.name}${districtText}. Địa chỉ: ${dto.address}. Thông tin giá và đánh giá được cộng đồng MoodGo cập nhật định kỳ.`;
}

function resolveCategory(raw: string): PlaceCategory {
  if (raw === 'FOOD' || raw === 'DRINK' || raw === 'SCENIC') {
    return raw;
  }
  return 'FOOD';
}

export function mapPlaceDtoToPlaceItem(dto: PlaceApiDto): PlaceItem {
  const category = resolveCategory(dto.category);
  const rawTags = Array.isArray(dto.tags) ? dto.tags : [];

  const moodsSet = new Set<MoodId>();
  const weatherSet = new Set<WeatherTheme>();
  const contextTags: ContextTag[] = [];

  for (const tag of rawTags) {
    const normalizedCode = tag.code.toLowerCase();
    const group = tag.groupType.toUpperCase();

    if (group === 'MOOD') {
      const mappedMood = MOOD_TAG_MAP[normalizedCode];
      if (mappedMood) moodsSet.add(mappedMood);
      if (tag.labelVi) {
        contextTags.push({ type: 'MOOD', label: tag.labelVi });
      }
    } else if (group === 'WEATHER') {
      const mappedWeather = WEATHER_TAG_MAP[normalizedCode];
      if (mappedWeather) weatherSet.add(mappedWeather);
      if (tag.labelVi) {
        contextTags.push({ type: 'WEATHER', label: tag.labelVi });
      }
    } else if (group === 'FEATURE' && tag.labelVi && contextTags.length < 4) {
      contextTags.push({ type: 'WEATHER', label: tag.labelVi });
    }
  }

  const moods: MoodId[] =
    moodsSet.size > 0 ? Array.from(moodsSet) : ['casual', 'relax'];
  const weatherThemes: WeatherTheme[] =
    weatherSet.size > 0 ? Array.from(weatherSet) : ['cool', 'rainy', 'hot'];

  const entranceFee = Math.max(0, Math.round(dto.entranceFee ?? 0));
  const parkingFee = Math.max(0, Math.round(dto.parkingFee ?? 0));
  const avgSpendMin = Math.max(0, Math.round(dto.avgPriceMin ?? 0));
  const avgSpendMax = Math.max(avgSpendMin, Math.round(dto.avgPriceMax ?? avgSpendMin));
  const weekendSurcharge = Math.max(0, Math.round(dto.weekendSurcharge ?? 0));

  const safeImageUrl =
    resolveMediaUrl(dto.coverImageKey) ??
    resolveMediaUrl(dto.coverImageUrl) ??
    sanitizeExternalUrl(dto.coverImageUrl) ??
    getFallbackPlaceImage(category, `${dto.id}-${dto.name}`);

  const safeGoogleMapsUrl = buildSafeGoogleMapsUrl(
    dto.latitude,
    dto.longitude,
    dto.googleMapsUrl
  );

  let distanceKm: number | undefined;
  if (typeof dto.distanceKm === 'number' && Number.isFinite(dto.distanceKm)) {
    distanceKm = Math.round(dto.distanceKm * 10) / 10;
  } else if (
    typeof dto.distanceMeters === 'number' &&
    Number.isFinite(dto.distanceMeters)
  ) {
    distanceKm = Math.round((dto.distanceMeters / 1000) * 10) / 10;
  }

  return {
    id: String(dto.id),
    name: dto.name,
    category,
    district: dto.district?.trim() || 'Hà Nội',
    address: dto.address,
    lat: dto.latitude,
    lng: dto.longitude,
    imageUrl: safeImageUrl,
    openHours: formatOpenHours(dto),
    isOpenNow: dto.openNow ?? true,
    rating:
      typeof dto.avgRating === 'number' && Number.isFinite(dto.avgRating)
        ? dto.avgRating
        : 4.5,
    reviewCount:
      typeof dto.reviewCount === 'number' && Number.isFinite(dto.reviewCount)
        ? dto.reviewCount
        : 0,
    moods,
    weatherThemes,
    contextTags,
    reason: buildDefaultReason(dto, contextTags),
    description: buildDefaultDescription(dto),
    price: {
      entranceFee,
      parkingFeeMin: parkingFee,
      parkingFeeMax: parkingFee,
      avgSpendMin,
      avgSpendMax,
      weekendSurcharge,
      priceUpdatedDaysAgo: 1,
      verifiedConfirmCount: Math.max(1, dto.reviewCount ?? 1),
    },
    googleMapsUrl: safeGoogleMapsUrl,
    reviews: [],
    distanceKm,
    status: dto.status ?? undefined,
    source: 'api',
  };
}

function extractPlaceList(data: NearbyPlacesResponseData): PlaceApiDto[] {
  if (Array.isArray(data)) {
    return data;
  }
  if (data && typeof data === 'object') {
    if (Array.isArray(data.items)) return data.items;
    if (Array.isArray(data.places)) return data.places;
    if (Array.isArray(data.content)) return data.content;
  }
  return [];
}

export async function getNearbyPlacesApi(
  params: NearbyPlacesParams
): Promise<PlaceItem[]> {
  const queryParams: Record<string, string | number | boolean> = {
    lat: params.lat,
    lng: params.lng,
  };

  if (params.radiusKm !== undefined) {
    queryParams.radiusKm = params.radiusKm;
  }
  if (params.category !== undefined) {
    queryParams.category = params.category;
  }
  if (params.maxBudget !== undefined) {
    queryParams.maxBudget = params.maxBudget;
  }
  if (params.openNow !== undefined) {
    queryParams.openNow = params.openNow;
  }
  if (params.limit !== undefined) {
    queryParams.limit = params.limit;
  }

  const res = await apiClient.get<ApiResponse<NearbyPlacesResponseData>>(
    '/places/nearby',
    { params: queryParams }
  );

  const list = extractPlaceList(res.data.data);
  return list.map(mapPlaceDtoToPlaceItem);
}

export interface SearchPlacesParams {
  q: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  limit?: number;
}

export async function searchPlacesApi(
  params: SearchPlacesParams,
  signal?: AbortSignal
): Promise<PlaceItem[]> {
  const trimmed = params.q.trim();
  if (!trimmed) {
    return [];
  }
  const queryParams: Record<string, string | number> = {
    q: trimmed,
    radiusKm: params.radiusKm ?? 15,
    limit: params.limit ?? 12,
  };
  if (params.lat !== undefined && params.lng !== undefined) {
    queryParams.lat = params.lat;
    queryParams.lng = params.lng;
  }

  const res = await apiClient.get<ApiResponse<NearbyPlacesResponseData>>(
    '/places/search',
    { params: queryParams, signal }
  );

  const list = extractPlaceList(res.data.data);
  return list.map(mapPlaceDtoToPlaceItem);
}

export async function autocompletePlacesApi(
  params: {
    q: string;
    lat?: number;
    lng?: number;
    limit?: number;
  },
  signal?: AbortSignal
): Promise<PlaceItem[]> {
  const queryParams: Record<string, string | number> = {
    q: params.q,
    limit: params.limit ?? 8,
  };
  if (params.lat !== undefined && params.lng !== undefined) {
    queryParams.lat = params.lat;
    queryParams.lng = params.lng;
  }

  const res = await apiClient.get<ApiResponse<NearbyPlacesResponseData>>(
    '/places/autocomplete',
    { params: queryParams, signal }
  );

  const list = extractPlaceList(res.data.data);
  return list.map(mapPlaceDtoToPlaceItem);
}

export async function getPlaceByIdApi(
  id: string,
  lat?: number,
  lng?: number
): Promise<PlaceItem> {
  const params: Record<string, number> = {};
  if (lat !== undefined && lng !== undefined) {
    params.lat = lat;
    params.lng = lng;
  }

  const res = await apiClient.get<ApiResponse<PlaceApiDto>>(
    `/places/${encodeURIComponent(id)}`,
    { params }
  );

  return mapPlaceDtoToPlaceItem(res.data.data);
}

export async function suggestPlaceApi(
  payload: SuggestPlaceRequest
): Promise<PlaceItem> {
  const res = await apiClient.post<ApiResponse<PlaceApiDto>>(
    '/places/suggest',
    payload
  );
  return mapPlaceDtoToPlaceItem(res.data.data);
}

export async function getPendingPlacesApi(): Promise<PlaceItem[]> {
  const res = await apiClient.get<ApiResponse<NearbyPlacesResponseData>>(
    '/admin/places/pending'
  );
  const list = extractPlaceList(res.data.data);
  return list.map(mapPlaceDtoToPlaceItem);
}

export async function approvePlaceApi(id: string): Promise<PlaceItem> {
  const res = await apiClient.patch<ApiResponse<PlaceApiDto>>(
    `/admin/places/${encodeURIComponent(id)}/approve`
  );
  return mapPlaceDtoToPlaceItem(res.data.data);
}

export async function rejectPlaceApi(id: string): Promise<PlaceItem> {
  const res = await apiClient.patch<ApiResponse<PlaceApiDto>>(
    `/admin/places/${encodeURIComponent(id)}/reject`
  );
  return mapPlaceDtoToPlaceItem(res.data.data);
}
