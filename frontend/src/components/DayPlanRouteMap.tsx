import { useEffect, useMemo, useState } from 'react';
import { m } from 'framer-motion';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import {
  ExternalLink,
  Layers,
  Map as MapIcon,
  Navigation,
  Route,
  Satellite,
} from 'lucide-react';
import {
  DayPlanItem,
  resolveDayPlanGoogleMapsUrl,
  TIME_SLOT_META,
} from '../api/dayPlans';
import { formatVnd } from '../data/samplePlaces';
import { Coordinates, HANOI_DEFAULT_COORDS } from '../hooks/useGeolocation';
import { sanitizeExternalUrl } from '../utils/url';
import { SPRING_PILL } from './PageTransition';

export type DayPlanMapMode = 'satellite' | 'street';

function createStopMarkerIcon(
  orderNumber: number,
  isSelected: boolean
): L.DivIcon {
  const safeOrder = Math.max(1, Math.trunc(Number(orderNumber) || 1));
  const size = isSelected ? 40 : 32;
  const fontSize = isSelected ? 14 : 13;
  const pulseRing = isSelected
    ? `<span class="moodgo-gps-radar" style="position:absolute;inset:-6px;border-radius:9999px;background:color-mix(in srgb, var(--brand-primary) 42%, transparent);border:2px solid var(--brand-primary-strong);"></span>`
    : '';
  const shadow = isSelected
    ? '0 0 0 3px rgba(255,255,255,0.95), 0 6px 18px rgba(0,0,0,0.55)'
    : '0 2px 10px rgba(0,0,0,0.48)';

  return L.divIcon({
    className: 'moodgo-dayplan-stop-pin',
    html: `<div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
      ${pulseRing}
      <span style="position:relative;width:${size}px;height:${size}px;border-radius:9999px;background:var(--brand-primary);color:#0f172a;border:2.5px solid #FFFFFF;box-shadow:${shadow};display:flex;align-items:center;justify-content:center;font-size:${fontSize}px;font-weight:800;font-family:'Plus Jakarta Sans','Be Vietnam Pro',sans-serif;transition:transform 150ms ease;">${safeOrder}</span>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2) - 4],
  });
}

interface RouteBoundsControllerProps {
  positions: [number, number][];
  selectedPosition: [number, number] | null;
  fallbackCenter: Coordinates;
}

function RouteBoundsController({
  positions,
  selectedPosition,
  fallbackCenter,
}: RouteBoundsControllerProps) {
  const map = useMap();

  const positionsKey = positions.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join('|');

  useEffect(() => {
    if (positions.length >= 2) {
      const bounds = L.latLngBounds(positions);
      map.fitBounds(bounds, {
        padding: [48, 48],
        maxZoom: 15,
        animate: true,
        duration: 0.65,
      });
    } else if (positions.length === 1) {
      map.flyTo(positions[0], 15, { duration: 0.65 });
    } else {
      map.flyTo([fallbackCenter.lat, fallbackCenter.lng], 13, { duration: 0.65 });
    }
  }, [positionsKey, fallbackCenter.lat, fallbackCenter.lng, map]);

  useEffect(() => {
    if (selectedPosition) {
      map.panTo(selectedPosition, { animate: true, duration: 0.5 });
    }
  }, [selectedPosition?.[0], selectedPosition?.[1], map]);

  return null;
}

export interface DayPlanRouteMapProps {
  items: DayPlanItem[];
  selectedSlotOrder?: number | null;
  onSelectStop?: (slotOrder: number) => void;
  totalDistanceKm?: number | null;
  fallbackCenter?: Coordinates;
  heightClassName?: string;
}

export function DayPlanRouteMap({
  items,
  selectedSlotOrder = null,
  onSelectStop,
  totalDistanceKm,
  fallbackCenter = HANOI_DEFAULT_COORDS,
  heightClassName = 'h-[360px] lg:h-[520px]',
}: DayPlanRouteMapProps) {
  const [mapMode, setMapMode] = useState<DayPlanMapMode>('satellite');

  const validItems = useMemo(
    () =>
      items.filter(
        (item) =>
          item.place &&
          Number.isFinite(item.place.latitude) &&
          Number.isFinite(item.place.longitude)
      ),
    [items]
  );

  const polylinePositions = useMemo<[number, number][]>(
    () => validItems.map((item) => [item.place.latitude, item.place.longitude]),
    [validItems]
  );

  const selectedPosition = useMemo<[number, number] | null>(() => {
    if (selectedSlotOrder === null) return null;
    const found = validItems.find((item) => item.slotOrder === selectedSlotOrder);
    return found ? [found.place.latitude, found.place.longitude] : null;
  }, [selectedSlotOrder, validItems]);

  const initialCenter: [number, number] =
    polylinePositions[0] ?? [fallbackCenter.lat, fallbackCenter.lng];

  return (
    <section
      aria-label="Bản đồ lộ trình các chặng trong ngày"
      className="theme-transition flex flex-col overflow-hidden rounded-3xl border border-line-subtle bg-surface shadow-mg-card backdrop-blur-2xl"
    >
      {/* Map Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-line-subtle bg-white/[0.06] text-brand-strong">
            <Route className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-heading text-sm font-bold text-ink-primary">
              Bản đồ lộ trình ({validItems.length} chặng)
            </h3>
            <p className="truncate text-xs text-ink-muted">
              {typeof totalDistanceKm === 'number' && Number.isFinite(totalDistanceKm)
                ? `Tổng quãng đường di chuyển ~${totalDistanceKm.toFixed(1)} km`
                : 'Nhấn vào số thứ tự để xem nhanh từng điểm dừng'}
            </p>
          </div>
        </div>

        {/* Stop Sequence Pills */}
        {validItems.length > 0 && (
          <div className="flex items-center gap-1" aria-label="Chọn nhanh chặng trên bản đồ">
            {validItems.map((item) => {
              const isSelected = selectedSlotOrder === item.slotOrder;
              return (
                <m.button
                  key={`${item.slotOrder}-${item.place.id}`}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => onSelectStop?.(item.slotOrder)}
                  aria-label={`Xem chặng ${item.slotOrder}: ${item.place.name}`}
                  aria-pressed={isSelected}
                  className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-bold tabular-nums transition-colors ${
                    isSelected
                      ? 'btn-glass-accent text-brand-strong'
                      : 'btn-glass-light text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {item.slotOrder}
                </m.button>
              );
            })}
          </div>
        )}
      </div>

      {/* Leaflet Canvas */}
      <div className={`relative w-full bg-slate-950 ${heightClassName}`}>
        {/* Satellite / Street Mode Switcher */}
        <div
          role="group"
          aria-label="Chuyển đổi lớp bản đồ vệ tinh và bản đồ đường"
          className="absolute right-3 top-3 z-[400] inline-flex items-center rounded-full border border-white/25 bg-slate-950/85 p-1 shadow-mg-float backdrop-blur-md"
        >
          <m.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setMapMode('satellite')}
            aria-pressed={mapMode === 'satellite'}
            className={`relative inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
              mapMode === 'satellite'
                ? 'text-slate-950'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            {mapMode === 'satellite' && (
              <m.span
                layoutId="dayplan-map-mode-pill"
                transition={SPRING_PILL}
                className="absolute inset-0 rounded-full bg-white shadow-sm"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <Satellite className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vệ tinh</span>
            </span>
          </m.button>

          <m.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setMapMode('street')}
            aria-pressed={mapMode === 'street'}
            className={`relative inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
              mapMode === 'street'
                ? 'text-slate-950'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            {mapMode === 'street' && (
              <m.span
                layoutId="dayplan-map-mode-pill"
                transition={SPRING_PILL}
                className="absolute inset-0 rounded-full bg-white shadow-sm"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đường phố</span>
            </span>
          </m.button>
        </div>

        <MapContainer
          center={initialCenter}
          zoom={13}
          scrollWheelZoom={true}
          className="h-full w-full"
        >
          {mapMode === 'satellite' ? (
            <>
              <TileLayer
                key="dayplan-esri-imagery"
                attribution="Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                maxZoom={19}
              />
              <TileLayer
                key="dayplan-esri-labels"
                attribution="Labels &copy; Esri"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                maxZoom={19}
              />
            </>
          ) : (
            <TileLayer
              key="dayplan-osm-street"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              maxZoom={19}
            />
          )}

          <RouteBoundsController
            positions={polylinePositions}
            selectedPosition={selectedPosition}
            fallbackCenter={fallbackCenter}
          />

          {/* Dashed Polyline connecting stops 1 -> 2 -> 3 -> 4 */}
          {polylinePositions.length >= 2 && (
            <>
              {/* Subtle outer contrast halo for visibility on satellite imagery */}
              <Polyline
                positions={polylinePositions}
                pathOptions={{
                  color: '#0f172a',
                  weight: 6,
                  opacity: 0.55,
                  dashArray: '10 10',
                }}
              />
              <Polyline
                positions={polylinePositions}
                pathOptions={{
                  color: mapMode === 'satellite' ? '#FCD34D' : '#EA580C',
                  weight: 3.5,
                  opacity: 0.95,
                  dashArray: '10 10',
                }}
              />
            </>
          )}

          {/* Numbered Stop Markers */}
          {validItems.map((item) => {
            const isSelected = selectedSlotOrder === item.slotOrder;
            const slotMeta = TIME_SLOT_META[item.timeSlot];
            const slotDisplay = item.slotLabel?.trim() || slotMeta.label;
            const safeMapsUrl = sanitizeExternalUrl(
              resolveDayPlanGoogleMapsUrl(item.place)
            );

            return (
              <Marker
                key={`stop-${item.slotOrder}-${item.place.id}`}
                position={[item.place.latitude, item.place.longitude]}
                icon={createStopMarkerIcon(item.slotOrder, isSelected)}
                eventHandlers={{
                  click: () => onSelectStop?.(item.slotOrder),
                }}
              >
                <Popup>
                  <div className="min-w-[220px] max-w-[260px] space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                        Chặng {item.slotOrder} · {slotDisplay}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-900 tabular-nums">
                        {formatVnd(item.estimatedCost)}
                      </span>
                    </div>

                    <p className="font-heading text-sm font-bold leading-snug text-slate-900">
                      {item.place.name}
                    </p>
                    <p className="line-clamp-2 text-[11px] text-slate-600">
                      {item.place.address}
                    </p>

                    <div className="flex items-center gap-1.5 pt-1">
                      <Link
                        to={`/places/${item.place.id}`}
                        className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-800 hover:bg-slate-100"
                      >
                        Chi tiết
                      </Link>
                      {safeMapsUrl && (
                        <a
                          href={safeMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 font-semibold text-white hover:bg-emerald-800"
                        >
                          <ExternalLink
                            className="h-3 w-3 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Google Maps</span>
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

      {/* Footer Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle bg-white/[0.03] px-4 py-2.5 text-[11px] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <Navigation className="h-3 w-3 text-brand-strong" aria-hidden="true" />
          <span>Tuyến nét đứt nối theo thứ tự 1 → {Math.max(1, validItems.length)}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Layers className="h-3 w-3" aria-hidden="true" />
          <span>{mapMode === 'satellite' ? 'Esri Vệ tinh' : 'OpenStreetMap'}</span>
        </span>
      </div>
    </section>
  );
}
