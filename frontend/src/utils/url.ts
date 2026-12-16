/**
 * Sanitizes external URLs to prevent XSS / unsafe protocol navigation
 * (e.g. blocks javascript:, data:, vbscript:, http:, file:, etc.).
 * Only allows valid https:// URLs.
 */
export function sanitizeExternalUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Returns a sanitized https:// Google Maps URL, falling back to a safe
 * coordinate-based Google Maps search URL if the provided URL is missing or unsafe.
 */
export function buildSafeGoogleMapsUrl(
  lat: number,
  lng: number,
  candidateUrl?: string | null
): string {
  const sanitized = sanitizeExternalUrl(candidateUrl);
  if (sanitized) {
    return sanitized;
  }
  const safeLat = Number.isFinite(lat) ? lat : 21.0285;
  const safeLng = Number.isFinite(lng) ? lng : 105.8542;
  return `https://www.google.com/maps/search/?api=1&query=${safeLat},${safeLng}`;
}
