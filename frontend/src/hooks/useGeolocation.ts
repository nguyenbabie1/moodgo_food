import { useCallback, useEffect, useState } from 'react';
import { GeoLocationOption, reverseGeocodeApi } from '../api/geo';

export interface Coordinates {
  lat: number;
  lng: number;
}

export type GpsSource = 'locating' | 'gps' | 'manual' | 'fallback';

export const HANOI_DEFAULT_COORDS: Coordinates = {
  lat: 21.0285,
  lng: 105.8542,
};

const STORAGE_KEY = 'moodgo_selected_location_v1';
const LOCATION_SYNC_EVENT = 'moodgo:location-changed';

interface StoredLocation {
  coords: Coordinates;
  label: string;
  source: 'manual' | 'gps';
}

function readStoredLocation(): StoredLocation | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredLocation;
    if (
      parsed &&
      parsed.coords &&
      typeof parsed.coords.lat === 'number' &&
      typeof parsed.coords.lng === 'number' &&
      typeof parsed.label === 'string'
    ) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeStoredLocation(data: StoredLocation | null) {
  try {
    if (data) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent(LOCATION_SYNC_EVENT));
  } catch {
    // ignore storage errors
  }
}

export interface GeolocationState {
  coords: Coordinates;
  source: GpsSource;
  isLocating: boolean;
  accuracyMeters: number | null;
  statusMessage: string;
  locationLabel: string;
  relocate: () => void;
  setManualLocation: (location: GeoLocationOption) => void;
}

export function useGeolocation(): GeolocationState {
  const initialStored = typeof window !== 'undefined' ? readStoredLocation() : null;

  const [coords, setCoords] = useState<Coordinates>(
    initialStored?.coords ?? HANOI_DEFAULT_COORDS
  );
  const [source, setSource] = useState<GpsSource>(
    initialStored?.source === 'manual' ? 'manual' : 'locating'
  );
  const [isLocating, setIsLocating] = useState<boolean>(
    initialStored?.source !== 'manual'
  );
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>(
    initialStored?.label ?? 'Hà Nội, Việt Nam'
  );
  const [statusMessage, setStatusMessage] = useState<string>(
    initialStored?.source === 'manual'
      ? `Đang khám phá khu vực ${initialStored.label}`
      : 'Đang xác định vị trí GPS của bạn tại Việt Nam...'
  );

  const resolveLabelAsync = useCallback(async (lat: number, lng: number, mode: 'gps' | 'manual') => {
    try {
      const geo = await reverseGeocodeApi(lat, lng);
      if (geo?.shortLabel) {
        setLocationLabel(geo.shortLabel);
        if (mode === 'gps') {
          writeStoredLocation({
            coords: { lat, lng },
            label: geo.shortLabel,
            source: 'gps',
          });
        }
      }
    } catch {
      // Keep coordinate fallback label silently
    }
  }, []);

  const relocate = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setCoords(HANOI_DEFAULT_COORDS);
      setSource('fallback');
      setIsLocating(false);
      setAccuracyMeters(null);
      setLocationLabel('Hà Nội (Mặc định)');
      setStatusMessage(
        'Trình duyệt không hỗ trợ GPS. Hãy chọn tỉnh/thành phố bất kỳ ở Việt Nam.'
      );
      return;
    }

    setIsLocating(true);
    setStatusMessage('Đang định vị GPS...');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextCoords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setCoords(nextCoords);
        setSource('gps');
        setIsLocating(false);
        setAccuracyMeters(Math.round(position.coords.accuracy));
        setLocationLabel(
          `GPS (${nextCoords.lat.toFixed(3)}, ${nextCoords.lng.toFixed(3)})`
        );
        setStatusMessage('Đã định vị thành công theo GPS thiết bị.');
        void resolveLabelAsync(nextCoords.lat, nextCoords.lng, 'gps');
      },
      (error) => {
        const stored = readStoredLocation();
        if (stored) {
          setCoords(stored.coords);
          setLocationLabel(stored.label);
          setSource(stored.source);
        } else {
          setCoords(HANOI_DEFAULT_COORDS);
          setLocationLabel('Hà Nội (Mặc định)');
          setSource('fallback');
        }
        setIsLocating(false);
        setAccuracyMeters(null);

        switch (error.code) {
          case error.PERMISSION_DENIED:
            setStatusMessage(
              'Bạn đã từ chối GPS. Bạn có thể chọn bất kỳ tỉnh/thành phố nào ở Việt Nam.'
            );
            break;
          case error.POSITION_UNAVAILABLE:
            setStatusMessage(
              'Không lấy được tín hiệu GPS. Hãy chọn tỉnh/thành phố ở Việt Nam.'
            );
            break;
          case error.TIMEOUT:
            setStatusMessage(
              'Quá thời gian chờ GPS. Hãy chọn tỉnh/thành phố ở Việt Nam.'
            );
            break;
          default:
            setStatusMessage(
              'Không thể định vị GPS. Hãy chọn tỉnh/thành phố ở Việt Nam.'
            );
            break;
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 120000,
      }
    );
  }, [resolveLabelAsync]);

  const setManualLocation = useCallback((location: GeoLocationOption) => {
    const nextCoords = { lat: location.latitude, lng: location.longitude };
    setCoords(nextCoords);
    setSource('manual');
    setIsLocating(false);
    setAccuracyMeters(null);
    setLocationLabel(location.shortLabel);
    setStatusMessage(`Đang khám phá khu vực ${location.shortLabel}`);
    writeStoredLocation({
      coords: nextCoords,
      label: location.shortLabel,
      source: 'manual',
    });
  }, []);

  useEffect(() => {
    const stored = readStoredLocation();
    if (stored?.source === 'manual') {
      return;
    }
    relocate();
  }, [relocate]);

  useEffect(() => {
    const handleSync = () => {
      const stored = readStoredLocation();
      if (!stored) return;
      setCoords(stored.coords);
      setLocationLabel(stored.label);
      setSource(stored.source);
      setIsLocating(false);
    };
    window.addEventListener(LOCATION_SYNC_EVENT, handleSync);
    return () => window.removeEventListener(LOCATION_SYNC_EVENT, handleSync);
  }, []);

  return {
    coords,
    source,
    isLocating,
    accuracyMeters,
    statusMessage,
    locationLabel,
    relocate,
    setManualLocation,
  };
}
