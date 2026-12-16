import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import { Crosshair, ExternalLink, Loader2, MapPin, Navigation } from 'lucide-react';
import {
  calculateDistanceKm,
  CATEGORY_META,
  formatShortVnd,
  getEstimatedPerPerson,
  Place,
  PlaceCategory,
} from '../data/samplePlaces';
import {
  Coordinates,
  GeolocationState,
  useGeolocation,
} from '../hooks/useGeolocation';
import { sanitizeExternalUrl } from '../utils/url';

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'moodgo-user-pin',
    html: `<div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;">
      <span style="position:absolute;inset:-6px;border-radius:9999px;background:rgba(3,105,161,0.22);"></span>
      <span style="width:14px;height:14px;border-radius:9999px;background:#0284C7;border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,23,42,0.35);"></span>
    </div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

function createPlaceIcon(category: PlaceCategory, isSelected: boolean): L.DivIcon {
  const color = CATEGORY_META[category].markerColor;
  const size = isSelected ? 34 : 26;
  const ring = isSelected ? '0 0 0 4px rgba(15,23,42,0.22)' : '0 2px 6px rgba(15,23,42,0.28)';
  const label = category === 'FOOD' ? 'Ăn' : category === 'DRINK' ? 'Ly' : '★';

  return L.divIcon({
    className: 'moodgo-place-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};color:#FFFFFF;border:2.5px solid #FFFFFF;box-shadow:${ring};display:flex;align-items:center;justify-content:center;font-size:${isSelected ? 11 : 10}px;font-weight:700;font-family:'Be Vietnam Pro',sans-serif;transition:transform 150ms ease;">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2) - 4],
  });
}

const userLocationIcon = createUserLocationIcon();

interface MapViewportControllerProps {
  center: Coordinates;
  zoom: number;
}

function MapViewportController({ center, zoom }: MapViewportControllerProps) {
  const map = useMap();

  useEffect(() => {
    map.flyTo([center.lat, center.lng], zoom, {
      duration: 0.75,
    });
  }, [center.lat, center.lng, zoom, map]);

  return null;
}

type MapPlace = Place & { distanceKm?: number };

export interface GpsMapProps {
  geolocation?: GeolocationState;
  places?: MapPlace[];
  selectedPlaceId?: string | null;
  onSelectPlace?: (placeId: string) => void;
  radiusMeters?: number;
  variant?: 'split' | 'embedded';
  heightClassName?: string;
}

function getZoomForRadius(radiusMeters: number): number {
  if (radiusMeters <= 1000) return 15;
  if (radiusMeters <= 3000) return 14;
  if (radiusMeters <= 5000) return 13;
  return 12;
}

interface GpsMapViewProps extends Omit<GpsMapProps, 'geolocation'> {
  geo: GeolocationState;
}

function GpsMapView({
  geo,
  places = [],
  selectedPlaceId = null,
  onSelectPlace,
  radiusMeters = 3000,
  variant = 'embedded',
  heightClassName,
}: GpsMapViewProps) {
  const { coords, source, isLocating, accuracyMeters, relocate } = geo;

  const selectedPlace = places.find((p) => p.id === selectedPlaceId) ?? null;
  const mapCenter: Coordinates = selectedPlace
    ? { lat: selectedPlace.lat, lng: selectedPlace.lng }
    : coords;
  const mapZoom = selectedPlace ? 15 : getZoomForRadius(radiusMeters);

  const isSplit = variant === 'split';
  const mapHeight =
    heightClassName ?? (isSplit ? 'h-[calc(100vh-148px)] min-h-[460px]' : 'h-[320px] sm:h-[380px]');

  return (
    <section
      id="gps-map"
      aria-label="Bản đồ địa điểm và định vị GPS"
      className="theme-transition flex flex-col overflow-hidden rounded-2xl border border-line-subtle bg-surface shadow-mg-card"
    >
      {/* Compact Map Header */}
      <div className="flex items-center justify-between gap-2 border-b border-line-subtle bg-surface px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Navigation className="h-4 w-4 shrink-0 text-brand-strong" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate font-heading text-sm font-bold text-ink-primary">
              Bản đồ Hà Nội ({places.length} địa điểm)
            </p>
            <p className="truncate font-mono text-[11px] text-ink-muted tabular-nums">
              {source === 'gps' ? 'GPS thực tế' : 'Mặc định Hà Nội'} ·{' '}
              {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
              {accuracyMeters !== null && source === 'gps' ? ` (±${accuracyMeters}m)` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={relocate}
          disabled={isLocating}
          aria-label="Định vị lại GPS"
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-line-subtle bg-subtle px-3 text-xs font-semibold text-brand-strong transition-transform duration-150 hover:border-line-strong active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLocating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {isLocating ? 'Đang định vị...' : 'Định vị lại'}
          </span>
        </button>
      </div>

      {/* Leaflet Canvas */}
      <div className={`relative w-full bg-subtle ${mapHeight}`}>
        <MapContainer
          center={[mapCenter.lat, mapCenter.lng]}
          zoom={mapZoom}
          scrollWheelZoom={true}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapViewportController center={mapCenter} zoom={mapZoom} />

          {/* Radius Circle around User GPS */}
          <Circle
            center={[coords.lat, coords.lng]}
            radius={radiusMeters}
            pathOptions={{
              color: '#0284C7',
              weight: 1.5,
              opacity: 0.45,
              fillColor: '#0EA5E9',
              fillOpacity: 0.08,
            }}
          />

          {/* User GPS Marker */}
          <Marker position={[coords.lat, coords.lng]} icon={userLocationIcon}>
            <Popup>
              <div className="min-w-[160px] text-xs leading-relaxed">
                <p className="font-heading font-bold text-slate-900">
                  {source === 'gps' ? 'Vị trí hiện tại của bạn' : 'Trung tâm Hà Nội (Mặc định)'}
                </p>
                <p className="mt-0.5 font-mono text-slate-600 tabular-nums">
                  {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                </p>
              </div>
            </Popup>
          </Marker>

          {/* Place Markers */}
          {places.map((place) => {
            const isSelected = place.id === selectedPlaceId;
            const estimated = getEstimatedPerPerson(place.price);
            const distanceKm =
              typeof place.distanceKm === 'number'
                ? place.distanceKm
                : calculateDistanceKm(coords, { lat: place.lat, lng: place.lng });
            const safeGoogleMapsUrl = sanitizeExternalUrl(place.googleMapsUrl);

            return (
              <Marker
                key={place.id}
                position={[place.lat, place.lng]}
                icon={createPlaceIcon(place.category, isSelected)}
                eventHandlers={{
                  click: () => onSelectPlace?.(place.id),
                }}
              >
                <Popup>
                  <div className="min-w-[210px] max-w-[250px] space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                        style={{
                          backgroundColor: CATEGORY_META[place.category].markerColor,
                        }}
                      >
                        {CATEGORY_META[place.category].label}
                      </span>
                      <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                        <span>{distanceKm.toFixed(1)} km</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-900">
                          {formatShortVnd(estimated)}
                        </span>
                      </div>
                    </div>

                    <p className="font-heading text-sm font-bold leading-snug text-slate-900">
                      {place.name}
                    </p>
                    <p className="line-clamp-2 text-[11px] text-slate-600">
                      {place.address}
                    </p>

                    <div className="flex items-center gap-1.5 pt-1">
                      <Link
                        to={`/places/${place.id}`}
                        className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-800 hover:bg-slate-100"
                      >
                        Chi tiết
                      </Link>
                      {safeGoogleMapsUrl && (
                        <a
                          href={safeGoogleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 font-semibold text-white hover:bg-emerald-800"
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          Chỉ đường
                        </a>
                      )}
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {/* Category Legend Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle bg-subtle/60 px-4 py-2.5 text-[11px] font-medium text-ink-secondary">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
            Ăn
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
            Uống
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7]" />
            Cảnh đẹp
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-ink-muted">
          <MapPin className="h-3 w-3" aria-hidden="true" />
          Bán kính {(radiusMeters / 1000).toFixed(0)} km
        </span>
      </div>
    </section>
  );
}

function StandaloneGpsMap(props: Omit<GpsMapProps, 'geolocation'>) {
  const geo = useGeolocation();
  return <GpsMapView geo={geo} {...props} />;
}

export function GpsMap({ geolocation, ...rest }: GpsMapProps) {
  if (geolocation) {
    return <GpsMapView geo={geolocation} {...rest} />;
  }
  return <StandaloneGpsMap {...rest} />;
}
