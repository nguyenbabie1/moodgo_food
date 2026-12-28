import { apiClient, ApiResponse } from './client';

export interface UserProfile {
  id: number | string;
  email: string;
  fullName: string;
  role: string;
  reputationScore?: number;
  avatarUrl?: string | null;
  bio?: string | null;
  lastLoginAt?: string | null;
  createdAt?: string | null;
}

export interface AccessLogItem {
  id: number;
  userId?: string | null;
  email?: string | null;
  userFullName?: string | null;
  action: string;
  ipAddress?: string | null;
  deviceLabel?: string | null;
  userAgent?: string | null;
  path?: string | null;
  statusCode?: number | null;
  createdAt: string;
}

export interface UpdateMyProfileRequest {
  fullName: string;
  bio?: string | null;
  avatarUrl?: string | null;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  user: UserProfile;
}

export async function registerApi(payload: RegisterRequest): Promise<AuthResponse> {
  const res = await apiClient.post<ApiResponse<AuthResponse>>('/auth/register', payload);
  return res.data.data;
}

export async function loginApi(payload: LoginRequest): Promise<AuthResponse> {
  const res = await apiClient.post<ApiResponse<AuthResponse>>('/auth/login', payload);
  return res.data.data;
}

export async function getMeApi(): Promise<UserProfile> {
  const res = await apiClient.get<ApiResponse<UserProfile>>('/auth/me');
  return res.data.data;
}

export async function updateMyProfileApi(
  payload: UpdateMyProfileRequest
): Promise<UserProfile> {
  const res = await apiClient.patch<ApiResponse<UserProfile>>('/auth/me', payload);
  return res.data.data;
}

export async function getMyAccessLogsApi(): Promise<AccessLogItem[]> {
  const res = await apiClient.get<
    ApiResponse<AccessLogItem[] | { items?: AccessLogItem[] }>
  >('/auth/me/access-logs');
  const data = res.data.data;
  if (Array.isArray(data)) {
    return data;
  }
  if (data && typeof data === 'object' && Array.isArray(data.items)) {
    return data.items;
  }
  return [];
}
