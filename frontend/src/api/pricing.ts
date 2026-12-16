import { apiClient, ApiResponse } from './client';

export type PricingTier = 'ESTIMATED_DEFAULT' | 'COMMUNITY_MEDIAN';

export interface PlacePricingSummary {
  placeId: string;
  tier: PricingTier;
  entranceFee: number;
  parkingFee: number;
  avgSpendPerPerson: number;
  weekendSurcharge: number;
  estimatedTotal: number;
  sampleCount: number;
  confirmCount: number;
  lastUpdatedAt: string | null;
  updatedDaysAgo: number | null;
  latestProofImageUrl: string | null;
}

export interface SubmitPriceUpdateRequest {
  entranceFee: number;
  parkingFee: number;
  avgSpendPerPerson: number;
  weekendSurcharge: number;
  proofImageKey?: string;
}

export async function getPlacePricingApi(
  placeId: string
): Promise<PlacePricingSummary> {
  const res = await apiClient.get<ApiResponse<PlacePricingSummary>>(
    `/places/${encodeURIComponent(placeId)}/pricing`
  );
  return res.data.data;
}

export async function submitPriceUpdateApi(
  placeId: string,
  payload: SubmitPriceUpdateRequest
): Promise<PlacePricingSummary> {
  const res = await apiClient.post<ApiResponse<PlacePricingSummary>>(
    `/places/${encodeURIComponent(placeId)}/price-updates`,
    payload
  );
  return res.data.data;
}

export async function confirmPlacePriceApi(
  placeId: string
): Promise<PlacePricingSummary> {
  const res = await apiClient.post<ApiResponse<PlacePricingSummary>>(
    `/places/${encodeURIComponent(placeId)}/price-updates/confirm`
  );
  return res.data.data;
}
