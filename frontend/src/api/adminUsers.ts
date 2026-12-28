import { apiClient, ApiResponse } from './client';

export type AdminUserRole = 'USER' | 'ADMIN';
export type AdminUserRoleFilter = 'ALL' | AdminUserRole;

export interface AdminUserItem {
  id: string;
  email: string;
  fullName: string;
  role: AdminUserRole;
  reputationScore: number;
  avatarUrl?: string | null;
  bio?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface AdminUserListResponse {
  items: AdminUserItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  totalAdmins: number;
  totalUsers: number;
  newLast7Days: number;
}

export interface GetAdminUsersParams {
  search?: string;
  role?: AdminUserRoleFilter;
  page?: number;
  size?: number;
}

export async function getAdminUsersApi(
  params?: GetAdminUsersParams
): Promise<AdminUserListResponse> {
  const queryParams: Record<string, string | number> = {
    page: params?.page ?? 0,
    size: params?.size ?? 20,
  };

  const trimmedSearch = params?.search?.trim();
  if (trimmedSearch) {
    queryParams.search = trimmedSearch;
  }

  if (params?.role && params.role !== 'ALL') {
    queryParams.role = params.role;
  }

  const res = await apiClient.get<ApiResponse<AdminUserListResponse>>(
    '/admin/users',
    { params: queryParams }
  );

  const data = res.data.data;

  return {
    items: Array.isArray(data?.items) ? data.items : [],
    page: typeof data?.page === 'number' ? data.page : 0,
    size: typeof data?.size === 'number' ? data.size : (params?.size ?? 20),
    totalElements: typeof data?.totalElements === 'number' ? data.totalElements : 0,
    totalPages: typeof data?.totalPages === 'number' ? data.totalPages : 0,
    totalAdmins: typeof data?.totalAdmins === 'number' ? data.totalAdmins : 0,
    totalUsers: typeof data?.totalUsers === 'number' ? data.totalUsers : 0,
    newLast7Days: typeof data?.newLast7Days === 'number' ? data.newLast7Days : 0,
  };
}
