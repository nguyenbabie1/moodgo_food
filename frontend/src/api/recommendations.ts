import { MoodId, PlaceCategory } from '../data/samplePlaces';
import { apiClient, ApiResponse } from './client';
import { mapPlaceDtoToPlaceItem, PlaceApiDto, PlaceItem } from './places';
import { WeatherData } from './weather';

export interface RecommendationRequest {
  lat: number;
  lng: number;
  mood?: MoodId | string;
  maxBudget?: number;
  radiusKm?: number;
  category?: PlaceCategory;
  openNow?: boolean;
  limit?: number;
  excludePlaceIds?: string[];
}

export interface ScoreBreakdown {
  weather: number;
  mood: number;
  distance: number;
  rating: number;
  total: number;
}

export interface RecommendedPlaceDto {
  place: PlaceApiDto;
  score: number;
  matchPercent: number;
  reason: string;
  scoreBreakdown: ScoreBreakdown;
}

export interface FallbackSuggestion {
  label: string;
  keyword: string;
  googleMapsSearchUrl: string;
}

export interface GoogleMapsFallback {
  message: string;
  suggestedKeywords: string[];
  suggestions: FallbackSuggestion[];
}

export interface RecommendationResponse {
  weather: WeatherData;
  totalCandidates: number;
  items: RecommendedPlaceDto[];
  fallback: GoogleMapsFallback | null;
}

export interface QuickPickResponse {
  weather: WeatherData;
  picked: RecommendedPlaceDto | null;
  alternativesCount: number;
  fallback: GoogleMapsFallback | null;
}

const MOOD_API_MAP: Record<string, string> = {
  relax: 'chill',
  chill: 'chill',
  energize: 'energize',
  date: 'dating',
  dating: 'dating',
  hangout: 'hangout',
  deadline: 'deadline',
  healing: 'healing',
  casual: 'comfort',
  comfort: 'comfort',
};

function buildPayload(req: RecommendationRequest): RecommendationRequest {
  const payload: RecommendationRequest = {
    lat: req.lat,
    lng: req.lng,
  };

  if (req.mood !== undefined && req.mood !== '') {
    const normalized = req.mood.trim().toLowerCase();
    payload.mood = MOOD_API_MAP[normalized] ?? normalized;
  }
  if (req.maxBudget !== undefined) {
    payload.maxBudget = req.maxBudget;
  }
  if (req.radiusKm !== undefined) {
    payload.radiusKm = req.radiusKm;
  }
  if (req.category !== undefined) {
    payload.category = req.category;
  }
  if (req.openNow !== undefined) {
    payload.openNow = req.openNow;
  }
  if (req.limit !== undefined) {
    payload.limit = req.limit;
  }
  if (req.excludePlaceIds && req.excludePlaceIds.length > 0) {
    payload.excludePlaceIds = req.excludePlaceIds;
  }

  return payload;
}

export function mapRecommendedDtoToPlaceItem(
  dto: RecommendedPlaceDto
): PlaceItem {
  const base = mapPlaceDtoToPlaceItem(dto.place);
  const trimmedReason = typeof dto.reason === 'string' ? dto.reason.trim() : '';
  const safeMatchPercent =
    typeof dto.matchPercent === 'number' && Number.isFinite(dto.matchPercent)
      ? Math.max(0, Math.min(100, Math.round(dto.matchPercent)))
      : undefined;

  return {
    ...base,
    reason: trimmedReason.length > 0 ? trimmedReason : base.reason,
    matchPercent: safeMatchPercent,
    score:
      typeof dto.score === 'number' && Number.isFinite(dto.score)
        ? dto.score
        : undefined,
  };
}

export async function getRecommendationsApi(
  req: RecommendationRequest
): Promise<RecommendationResponse> {
  const res = await apiClient.post<ApiResponse<RecommendationResponse>>(
    '/recommendations',
    buildPayload(req)
  );
  return res.data.data;
}

export async function quickPickApi(
  req: RecommendationRequest
): Promise<QuickPickResponse> {
  const res = await apiClient.post<ApiResponse<QuickPickResponse>>(
    '/recommendations/quick-pick',
    buildPayload(req)
  );
  return res.data.data;
}
