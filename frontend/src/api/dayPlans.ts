import {
  calculateDistanceKm,
  getFallbackPlaceImage,
  PlaceCategory,
} from '../data/samplePlaces';
import { buildSafeGoogleMapsUrl, sanitizeExternalUrl } from '../utils/url';
import { apiClient, ApiResponse } from './client';
import { resolveMediaUrl } from './media';

export type TimeSlot = 'MORNING' | 'LUNCH' | 'AFTERNOON' | 'EVENING';

export type DayPlanMoodCode =
  | 'chill'
  | 'energize'
  | 'dating'
  | 'hangout'
  | 'deadline'
  | 'healing'
  | 'comfort';

export interface DayPlanMoodOption {
  code: DayPlanMoodCode;
  label: string;
}

export const DAY_PLAN_MOOD_OPTIONS: readonly DayPlanMoodOption[] = [
  { code: 'chill', label: 'Thư giãn' },
  { code: 'energize', label: 'Nạp năng lượng' },
  { code: 'dating', label: 'Hẹn hò' },
  { code: 'hangout', label: 'Tụ tập' },
  { code: 'deadline', label: 'Chạy deadline' },
  { code: 'healing', label: 'Chữa lành' },
  { code: 'comfort', label: 'Thoải mái' },
] as const;

export const TIME_SLOT_META: Record<
  TimeSlot,
  { label: string; timeRange: string; shortLabel: string }
> = {
  MORNING: {
    label: 'Buổi sáng',
    shortLabel: 'Sáng',
    timeRange: '08:00 – 10:30',
  },
  LUNCH: {
    label: 'Buổi trưa',
    shortLabel: 'Trưa',
    timeRange: '11:30 – 13:30',
  },
  AFTERNOON: {
    label: 'Buổi chiều',
    shortLabel: 'Chiều',
    timeRange: '14:30 – 17:30',
  },
  EVENING: {
    label: 'Buổi tối',
    shortLabel: 'Tối',
    timeRange: '18:30 – 21:30',
  },
};

export interface DayPlanPlace {
  id: string;
  name: string;
  category: PlaceCategory;
  latitude: number;
  longitude: number;
  address: string;
  district?: string | null;
  coverImageKey?: string | null;
  coverImageUrl?: string | null;
  avgRating?: number | null;
  reviewCount?: number | null;
  googleMapsUrl?: string | null;
  openHoursLabel?: string | null;
  avgPriceMin?: number | null;
  avgPriceMax?: number | null;
  entranceFee?: number | null;
  parkingFee?: number | null;
}

export interface DayPlanItem {
  id?: string | null;
  slotOrder: number;
  timeSlot: TimeSlot;
  slotLabel?: string | null;
  place: DayPlanPlace;
  estimatedCost: number;
  budgetCap?: number | null;
  priceSource?: 'COMMUNITY_MEDIAN' | 'ESTIMATED_DEFAULT' | string | null;
  legDistanceKm?: number | null;
  reason?: string | null;
}

export interface DayPlanDraft {
  title?: string | null;
  totalBudget: number;
  estimatedTotal: number;
  overBudget: boolean;
  overBudgetAmount?: number | null;
  totalDistanceKm?: number | null;
  weatherContext?: string | null;
  mood?: string | null;
  items: DayPlanItem[];
}

export interface DayPlanSaved extends DayPlanDraft {
  id: string;
  title: string;
  shareSlug: string;
  authorName?: string | null;
  authorDisplayName?: string | null;
  ownerName?: string | null;
  createdByName?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface GenerateDayPlanRequest {
  lat: number;
  lng: number;
  totalBudget: number;
  mood?: string;
  stopsCount: 3 | 4;
  radiusKm: number;
}

export interface SwapDayPlanPreviewRequest {
  anchorLat: number;
  anchorLng: number;
  timeSlot: TimeSlot;
  budgetCap: number;
  mood?: string;
  radiusKm?: number;
  excludePlaceIds: string[];
}

export interface SaveDayPlanItemRequest {
  placeId: string;
  slotOrder: number;
  timeSlot: TimeSlot;
  estimatedCost: number;
}

export interface SaveDayPlanRequest {
  title: string;
  totalBudget: number;
  weatherContext?: string;
  mood?: string;
  items: SaveDayPlanItemRequest[];
}

export interface SwapSavedDayPlanItemRequest {
  radiusKm?: number;
  excludePlaceIds?: string[];
}

type DayPlanListResponseData =
  | DayPlanSaved[]
  | { items?: DayPlanSaved[]; plans?: DayPlanSaved[]; content?: DayPlanSaved[] };

export function resolveDayPlanPlaceImage(place: DayPlanPlace): string {
  const category: PlaceCategory =
    place.category === 'FOOD' ||
    place.category === 'DRINK' ||
    place.category === 'SCENIC'
      ? place.category
      : 'FOOD';

  return (
    resolveMediaUrl(place.coverImageKey) ??
    resolveMediaUrl(place.coverImageUrl) ??
    sanitizeExternalUrl(place.coverImageUrl) ??
    getFallbackPlaceImage(category, `${place.id}-${place.name}`)
  );
}

export function resolveDayPlanGoogleMapsUrl(place: DayPlanPlace): string {
  return buildSafeGoogleMapsUrl(
    place.latitude,
    place.longitude,
    place.googleMapsUrl
  );
}

export function getMoodLabel(moodCode?: string | null): string | null {
  if (!moodCode) return null;
  const normalized = moodCode.trim().toLowerCase();
  const found = DAY_PLAN_MOOD_OPTIONS.find((m) => m.code === normalized);
  if (found) return found.label;

  const aliasMap: Record<string, string> = {
    relax: 'Thư giãn',
    energetic: 'Nạp năng lượng',
    date: 'Hẹn hò',
    group: 'Tụ tập',
    focus: 'Chạy deadline',
    casual: 'Thoải mái',
  };
  return aliasMap[normalized] ?? moodCode;
}

export function getPlanAuthorName(plan: DayPlanSaved): string {
  const raw =
    plan.authorDisplayName ??
    plan.authorName ??
    plan.ownerName ??
    plan.createdByName;
  return raw && raw.trim().length > 0 ? raw.trim() : 'Thành viên MoodGo';
}

export function recalculateDayPlanMetrics(
  items: DayPlanItem[],
  totalBudget: number
): {
  items: DayPlanItem[];
  estimatedTotal: number;
  overBudget: boolean;
  overBudgetAmount: number;
  totalDistanceKm: number;
} {
  let estimatedTotal = 0;
  let totalDistanceKm = 0;

  const updatedItems = items.map((item, idx) => {
    const safeCost = Math.max(0, Math.round(item.estimatedCost || 0));
    estimatedTotal += safeCost;

    let legDistanceKm = item.legDistanceKm ?? null;
    if (idx > 0) {
      const prev = items[idx - 1].place;
      const curr = item.place;
      if (
        Number.isFinite(prev.latitude) &&
        Number.isFinite(prev.longitude) &&
        Number.isFinite(curr.latitude) &&
        Number.isFinite(curr.longitude)
      ) {
        const computed = calculateDistanceKm(
          { lat: prev.latitude, lng: prev.longitude },
          { lat: curr.latitude, lng: curr.longitude }
        );
        legDistanceKm = Math.round(computed * 10) / 10;
        totalDistanceKm += legDistanceKm;
      }
    } else if (typeof legDistanceKm === 'number' && Number.isFinite(legDistanceKm)) {
      legDistanceKm = Math.round(legDistanceKm * 10) / 10;
    }

    return {
      ...item,
      slotOrder: idx + 1,
      estimatedCost: safeCost,
      legDistanceKm,
    };
  });

  const safeBudget = Math.max(0, Math.round(totalBudget));
  const overBudgetAmount = Math.max(0, estimatedTotal - safeBudget);

  return {
    items: updatedItems,
    estimatedTotal,
    overBudget: estimatedTotal > safeBudget,
    overBudgetAmount,
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
  };
}

export function isDayPlanSavedResponse(
  payload: DayPlanSaved | DayPlanItem
): payload is DayPlanSaved {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'items' in payload &&
    Array.isArray(payload.items)
  );
}

function extractPlanList(data: DayPlanListResponseData): DayPlanSaved[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    if (Array.isArray(data.items)) return data.items;
    if (Array.isArray(data.plans)) return data.plans;
    if (Array.isArray(data.content)) return data.content;
  }
  return [];
}

interface RawDayPlanPlace {
  id: string;
  name: string;
  category: PlaceCategory;
  lat?: number;
  lng?: number;
  latitude?: number;
  longitude?: number;
  address?: string | null;
  district?: string | null;
  coverImageKey?: string | null;
  coverImageUrl?: string | null;
  rating?: number | null;
  avgRating?: number | null;
  reviewCount?: number | null;
  googleMapsUrl?: string | null;
  openingHours?: string | null;
  openHoursLabel?: string | null;
  price?: {
    entryFee?: number | null;
    parkingFee?: number | null;
    avgPrice?: number | null;
    weekendSurcharge?: number | null;
  } | null;
  avgPriceMin?: number | null;
  avgPriceMax?: number | null;
  entranceFee?: number | null;
  parkingFee?: number | null;
}

function normalizeDayPlanPlace(raw: RawDayPlanPlace): DayPlanPlace {
  const latitude =
    typeof raw.lat === 'number' && Number.isFinite(raw.lat)
      ? raw.lat
      : typeof raw.latitude === 'number' && Number.isFinite(raw.latitude)
        ? raw.latitude
        : NaN;
  const longitude =
    typeof raw.lng === 'number' && Number.isFinite(raw.lng)
      ? raw.lng
      : typeof raw.longitude === 'number' && Number.isFinite(raw.longitude)
        ? raw.longitude
        : NaN;
  const avgRating =
    typeof raw.rating === 'number'
      ? raw.rating
      : typeof raw.avgRating === 'number'
        ? raw.avgRating
        : null;

  return {
    id: raw.id,
    name: raw.name,
    category: raw.category,
    latitude,
    longitude,
    address: raw.address ?? '',
    district: raw.district ?? null,
    coverImageKey: raw.coverImageKey ?? null,
    coverImageUrl: raw.coverImageUrl ?? null,
    avgRating,
    reviewCount: raw.reviewCount ?? null,
    googleMapsUrl: raw.googleMapsUrl ?? null,
    openHoursLabel: raw.openingHours ?? raw.openHoursLabel ?? null,
    avgPriceMin: raw.price?.avgPrice ?? raw.avgPriceMin ?? null,
    avgPriceMax: raw.price?.avgPrice ?? raw.avgPriceMax ?? null,
    entranceFee: raw.price?.entryFee ?? raw.entranceFee ?? null,
    parkingFee: raw.price?.parkingFee ?? raw.parkingFee ?? null,
  };
}

function normalizeDayPlanItem(item: DayPlanItem): DayPlanItem {
  return {
    ...item,
    place: normalizeDayPlanPlace(item.place as unknown as RawDayPlanPlace),
  };
}

function normalizeDayPlanDraft(plan: DayPlanDraft): DayPlanDraft {
  return {
    ...plan,
    items: Array.isArray(plan.items) ? plan.items.map(normalizeDayPlanItem) : [],
  };
}

function normalizeDayPlanSaved(plan: DayPlanSaved): DayPlanSaved {
  return {
    ...plan,
    items: Array.isArray(plan.items) ? plan.items.map(normalizeDayPlanItem) : [],
  };
}

export async function generateDayPlanApi(
  req: GenerateDayPlanRequest
): Promise<DayPlanDraft> {
  const payload: GenerateDayPlanRequest = {
    lat: req.lat,
    lng: req.lng,
    totalBudget: req.totalBudget,
    stopsCount: req.stopsCount,
    radiusKm: req.radiusKm,
  };
  if (req.mood && req.mood.trim().length > 0) {
    payload.mood = req.mood.trim().toLowerCase();
  }

  const res = await apiClient.post<ApiResponse<DayPlanDraft>>(
    '/day-plans/generate',
    payload
  );
  return normalizeDayPlanDraft(res.data.data);
}

export async function swapDayPlanPreviewApi(
  req: SwapDayPlanPreviewRequest
): Promise<DayPlanItem> {
  const payload: SwapDayPlanPreviewRequest = {
    anchorLat: req.anchorLat,
    anchorLng: req.anchorLng,
    timeSlot: req.timeSlot,
    budgetCap: req.budgetCap,
    excludePlaceIds: req.excludePlaceIds,
  };
  if (req.mood && req.mood.trim().length > 0) {
    payload.mood = req.mood.trim().toLowerCase();
  }
  if (req.radiusKm !== undefined) {
    payload.radiusKm = req.radiusKm;
  }

  const res = await apiClient.post<ApiResponse<DayPlanItem>>(
    '/day-plans/swap-preview',
    payload
  );
  return normalizeDayPlanItem(res.data.data);
}

export async function saveDayPlanApi(
  req: SaveDayPlanRequest
): Promise<DayPlanSaved> {
  const res = await apiClient.post<ApiResponse<DayPlanSaved>>(
    '/day-plans',
    req
  );
  return normalizeDayPlanSaved(res.data.data);
}

export async function getMyDayPlansApi(): Promise<DayPlanSaved[]> {
  const res =
    await apiClient.get<ApiResponse<DayPlanListResponseData>>('/day-plans');
  return extractPlanList(res.data.data).map(normalizeDayPlanSaved);
}

export async function getDayPlanByIdApi(id: string): Promise<DayPlanSaved> {
  const res = await apiClient.get<ApiResponse<DayPlanSaved>>(
    `/day-plans/${encodeURIComponent(id)}`
  );
  return normalizeDayPlanSaved(res.data.data);
}

export async function swapSavedDayPlanItemApi(
  planId: string,
  itemId: string,
  req?: SwapSavedDayPlanItemRequest
): Promise<DayPlanSaved | DayPlanItem> {
  const res = await apiClient.patch<ApiResponse<DayPlanSaved | DayPlanItem>>(
    `/day-plans/${encodeURIComponent(planId)}/items/${encodeURIComponent(itemId)}/swap`,
    req ?? {}
  );
  const data = res.data.data;
  return isDayPlanSavedResponse(data)
    ? normalizeDayPlanSaved(data)
    : normalizeDayPlanItem(data);
}

export async function deleteDayPlanApi(id: string): Promise<void> {
  await apiClient.delete<ApiResponse<unknown>>(
    `/day-plans/${encodeURIComponent(id)}`
  );
}

export async function getSharedDayPlanApi(slug: string): Promise<DayPlanSaved> {
  const res = await apiClient.get<ApiResponse<DayPlanSaved>>(
    `/day-plans/shared/${encodeURIComponent(slug)}`
  );
  return normalizeDayPlanSaved(res.data.data);
}

export async function cloneSharedDayPlanApi(
  slug: string
): Promise<DayPlanSaved> {
  const res = await apiClient.post<ApiResponse<DayPlanSaved>>(
    `/day-plans/shared/${encodeURIComponent(slug)}/clone`
  );
  return normalizeDayPlanSaved(res.data.data);
}
