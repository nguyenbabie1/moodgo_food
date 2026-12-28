import { apiClient, ApiResponse } from './client';

export interface PlaceReviewItem {
  id: string;
  placeId: string;
  userId?: string | null;
  authorName: string;
  authorAvatarUrl?: string | null;
  rating: number;
  comment?: string | null;
  actualSpent?: number | null;
  receiptImageKey?: string | null;
  verifiedVisit: boolean;
  createdAt: string;
  updatedAt: string;
  canDelete: boolean;
}

export interface GoogleReviewItem {
  authorName: string;
  authorAvatarUrl?: string | null;
  authorUri?: string | null;
  rating: number;
  relativeTime?: string | null;
  text?: string | null;
  publishTime?: string | null;
}

export interface PlaceReviewsBundle {
  placeId: string;
  averageRating: number;
  totalReviewCount: number;
  googlePlaceId?: string | null;
  googleWriteReviewUrl?: string | null;
  moodgoReviews: PlaceReviewItem[];
  googleReviews: GoogleReviewItem[];
}

export interface CreateReviewPayload {
  rating: number;
  comment?: string;
  actualSpent?: number;
  receiptImageKey?: string;
}

export async function getPlaceReviewsApi(placeId: string): Promise<PlaceReviewsBundle> {
  const res = await apiClient.get<ApiResponse<PlaceReviewsBundle>>(
    `/places/${encodeURIComponent(placeId)}/reviews`
  );
  return res.data.data;
}

export async function upsertPlaceReviewApi(
  placeId: string,
  payload: CreateReviewPayload
): Promise<PlaceReviewItem> {
  const res = await apiClient.post<ApiResponse<PlaceReviewItem>>(
    `/places/${encodeURIComponent(placeId)}/reviews`,
    payload
  );
  return res.data.data;
}

export async function deletePlaceReviewApi(
  placeId: string,
  reviewId: string
): Promise<void> {
  await apiClient.delete(
    `/places/${encodeURIComponent(placeId)}/reviews/${encodeURIComponent(reviewId)}`
  );
}
