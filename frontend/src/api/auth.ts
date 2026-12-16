import { apiClient, ApiResponse } from './client';

export interface UserProfile {
  id: number | string;
  email: string;
  fullName: string;
  role: string;
  reputationScore: number;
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
