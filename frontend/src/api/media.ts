import { sanitizeExternalUrl } from '../utils/url';
import { apiClient, ApiResponse } from './client';

export interface UploadedMedia {
  objectKey: string;
  url: string;
  contentType: string;
  sizeBytes: number;
}

const SAFE_MEDIA_KEY_PATTERN = /^[a-zA-Z0-9._/-]+$/;

/**
 * Resolves a MinIO object key, relative `/api/media/...` path, or external `https://` URL
 * into a safe browser-loadable image URL.
 */
export function resolveMediaUrl(keyOrUrl?: string | null): string | null {
  if (!keyOrUrl) return null;
  const trimmed = keyOrUrl.trim();
  if (!trimmed) return null;

  if (/^https:\/\//i.test(trimmed)) {
    return sanitizeExternalUrl(trimmed);
  }

  if (trimmed.startsWith('/api/media/')) {
    if (trimmed.includes('..')) return null;
    return trimmed;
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

  return `/api/media/${normalizedKey}`;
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
