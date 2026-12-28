import { AccessLogItem } from './auth';
import { apiClient, ApiResponse } from './client';

export type AdminAccessLogActionFilter =
  | 'ALL'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'REGISTER'
  | 'PROFILE_UPDATE';

export interface AdminAccessLogListResponse {
  items: AccessLogItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  totalToday: number;
  failedLogins24h: number;
  activeUsers24h: number;
}

export interface GetAdminAccessLogsParams {
  search?: string;
  action?: string;
  page?: number;
  size?: number;
}

export async function getAdminAccessLogsApi(
  params?: GetAdminAccessLogsParams
): Promise<AdminAccessLogListResponse> {
  const queryParams: Record<string, string | number> = {
    page: params?.page ?? 0,
    size: params?.size ?? 20,
  };

  const trimmedSearch = params?.search?.trim();
  if (trimmedSearch) {
    queryParams.search = trimmedSearch;
  }

  const trimmedAction = params?.action?.trim();
  if (trimmedAction && trimmedAction !== 'ALL') {
    queryParams.action = trimmedAction;
  }

  const res = await apiClient.get<ApiResponse<AdminAccessLogListResponse>>(
    '/admin/access-logs',
    { params: queryParams }
  );

  const data = res.data.data;

  return {
    items: Array.isArray(data?.items) ? data.items : [],
    page: typeof data?.page === 'number' ? data.page : 0,
    size: typeof data?.size === 'number' ? data.size : (params?.size ?? 20),
    totalElements: typeof data?.totalElements === 'number' ? data.totalElements : 0,
    totalPages: typeof data?.totalPages === 'number' ? data.totalPages : 0,
    totalToday: typeof data?.totalToday === 'number' ? data.totalToday : 0,
    failedLogins24h: typeof data?.failedLogins24h === 'number' ? data.failedLogins24h : 0,
    activeUsers24h: typeof data?.activeUsers24h === 'number' ? data.activeUsers24h : 0,
  };
}
