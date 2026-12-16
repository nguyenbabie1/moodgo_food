import { useCallback, useEffect, useState } from 'react';

export interface Coordinates {
  lat: number;
  lng: number;
}

export type GpsSource = 'locating' | 'gps' | 'fallback';

export const HANOI_DEFAULT_COORDS: Coordinates = {
  lat: 21.0285,
  lng: 105.8542,
};

export interface GeolocationState {
  coords: Coordinates;
  source: GpsSource;
  isLocating: boolean;
  accuracyMeters: number | null;
  statusMessage: string;
  relocate: () => void;
}

export function useGeolocation(): GeolocationState {
  const [coords, setCoords] = useState<Coordinates>(HANOI_DEFAULT_COORDS);
  const [source, setSource] = useState<GpsSource>('locating');
  const [isLocating, setIsLocating] = useState<boolean>(true);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Đang xác định vị trí GPS của bạn...'
  );

  const relocate = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setCoords(HANOI_DEFAULT_COORDS);
      setSource('fallback');
      setIsLocating(false);
      setAccuracyMeters(null);
      setStatusMessage(
        'Trình duyệt không hỗ trợ định vị GPS. Đang hiển thị khu vực mặc định (Hà Nội).'
      );
      return;
    }

    setIsLocating(true);
    setStatusMessage('Đang định vị GPS...');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setSource('gps');
        setIsLocating(false);
        setAccuracyMeters(Math.round(position.coords.accuracy));
        setStatusMessage('Đã định vị thành công theo GPS thiết bị.');
      },
      (error) => {
        setCoords(HANOI_DEFAULT_COORDS);
        setSource('fallback');
        setIsLocating(false);
        setAccuracyMeters(null);

        switch (error.code) {
          case error.PERMISSION_DENIED:
            setStatusMessage(
              'Bạn đã từ chối quyền truy cập GPS. Đang hiển thị vị trí mặc định (Hà Nội).'
            );
            break;
          case error.POSITION_UNAVAILABLE:
            setStatusMessage(
              'Không thể lấy tín hiệu GPS hiện tại. Đang hiển thị vị trí mặc định (Hà Nội).'
            );
            break;
          case error.TIMEOUT:
            setStatusMessage(
              'Quá thời gian chờ tín hiệu GPS. Đang hiển thị vị trí mặc định (Hà Nội).'
            );
            break;
          default:
            setStatusMessage(
              'Không thể định vị GPS. Đang hiển thị vị trí mặc định (Hà Nội).'
            );
            break;
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  }, []);

  useEffect(() => {
    relocate();
  }, [relocate]);

  return {
    coords,
    source,
    isLocating,
    accuracyMeters,
    statusMessage,
    relocate,
  };
}
