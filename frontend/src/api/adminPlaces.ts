import { apiClient, ApiResponse } from './client';

export type AdminPlaceCategory = 'FOOD' | 'DRINK' | 'SCENIC';
export type AdminPlaceCategoryFilter = 'ALL' | AdminPlaceCategory;

export interface AdminPlaceImageItem {
  id: string;
  name: string;
  category: AdminPlaceCategory;
  address: string;
  district?: string | null;
  coverImageKey?: string | null;
  status: string;
  rating: number;
}

export interface AdminPlaceImagePageResponse {
  items: AdminPlaceImageItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface GetAdminPlacesParams {
  search?: string;
  category?: AdminPlaceCategoryFilter;
  page?: number;
  size?: number;
}

export async function getAdminPlacesApi(
  params?: GetAdminPlacesParams
): Promise<AdminPlaceImagePageResponse> {
  const queryParams: Record<string, string | number> = {
    page: params?.page ?? 0,
    size: params?.size ?? 12,
  };

  const trimmedSearch = params?.search?.trim();
  if (trimmedSearch) {
    queryParams.search = trimmedSearch;
  }

  if (params?.category && params.category !== 'ALL') {
    queryParams.category = params.category;
  }

  const res = await apiClient.get<ApiResponse<AdminPlaceImagePageResponse>>(
    '/admin/places',
    { params: queryParams }
  );

  const data = res.data.data;

  return {
    items: Array.isArray(data?.items) ? data.items : [],
    page: typeof data?.page === 'number' ? data.page : 0,
    size: typeof data?.size === 'number' ? data.size : (params?.size ?? 12),
    totalElements: typeof data?.totalElements === 'number' ? data.totalElements : 0,
    totalPages: typeof data?.totalPages === 'number' ? data.totalPages : 0,
  };
}

export async function updateAdminPlaceCoverImageApi(
  placeId: string,
  coverImageKey: string | null
): Promise<AdminPlaceImageItem> {
  const res = await apiClient.patch<ApiResponse<AdminPlaceImageItem>>(
    `/admin/places/${encodeURIComponent(placeId)}/cover-image`,
    { coverImageKey }
  );
  return res.data.data;
}

export interface SyncRealImagesResponse {
  processed: number;
  updated: number;
  skipped: number;
  remainingStockImages: number;
  providerUsed: string;
}

export async function syncAdminPlaceRealImagesApi(
  batchSize = 10,
  signal?: AbortSignal
): Promise<SyncRealImagesResponse> {
  const res = await apiClient.post<ApiResponse<SyncRealImagesResponse>>(
    '/admin/places/sync-real-images',
    null,
    {
      params: { batchSize },
      timeout: 60000,
      signal,
    }
  );
  return res.data.data;
}
