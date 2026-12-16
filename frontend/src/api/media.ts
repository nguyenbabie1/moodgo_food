import { sanitizeExternalUrl } from '../utils/url';
import { apiClient, ApiResponse } from './client';

export interface UploadedMedia {
  objectKey: string;
  url: string;
  contentType: string;
  sizeBytes: number;
}

const SAFE_MEDIA_KEY_PATTERN = /^[a-zA-Z0-9._/-]+$/;

function resolveApiMediaBase(): string {
  const rawBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!rawBaseUrl) {
    return '/api/media';
  }
  const normalized = rawBaseUrl.replace(/\/+$/, '');
  if (normalized.endsWith('/api')) {
    return `${normalized}/media`;
  }
  return `${normalized}/api/media`;
}

/**
 * Resolves a MinIO/Supabase S3 object key, relative `/api/media/...` path, or external `https://` URL
 * into a safe browser-loadable image URL (works in both local Vite proxy & cross-origin Vercel/Render).
 */
export function resolveMediaUrl(keyOrUrl?: string | null): string | null {
  if (!keyOrUrl) return null;
  const trimmed = keyOrUrl.trim();
  if (!trimmed) return null;

  if (/^https:\/\//i.test(trimmed)) {
    return sanitizeExternalUrl(trimmed);
  }

  const mediaBase = resolveApiMediaBase();

  if (trimmed.startsWith('/api/media/')) {
    if (trimmed.includes('..')) return null;
    const keyPart = trimmed.slice('/api/media/'.length);
    if (!keyPart || !SAFE_MEDIA_KEY_PATTERN.test(keyPart)) return null;
    return `${mediaBase}/${keyPart}`;
  }

  // Block unsafe protocols like http:, javascript:, data:, vbscript:
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return null;
  }

  const normalizedKey = trimmed.replace(/^\/+/, '');
  if (!normalizedKey || normalizedKey.includes('..')) {
    return null;
  }

  if (!SAFE_MEDIA_KEY_PATTERN.test(normalizedKey)) {
    return null;
  }

  return `${mediaBase}/${normalizedKey}`;
}

export async function uploadMediaApi(file: File): Promise<UploadedMedia> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await apiClient.post<ApiResponse<UploadedMedia>>(
    '/media/upload',
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 30000,
    }
  );

  return res.data.data;
}
