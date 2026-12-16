import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation } from '@tanstack/react-query';
import { AnimatePresence, m } from 'framer-motion';
import L from 'leaflet';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Link } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  Crosshair,
  Loader2,
  LogIn,
  MapPin,
  PlusCircle,
  Trash2,
  X,
} from 'lucide-react';
import { extractApiErrorMessage } from '../api/client';
import { resolveMediaUrl, uploadMediaApi } from '../api/media';
import { suggestPlaceApi } from '../api/places';
import { useAuth } from '../context/AuthContext';
import { CATEGORY_META, PlaceCategory } from '../data/samplePlaces';
import { Coordinates } from '../hooks/useGeolocation';

export interface SuggestPlaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCoords?: Coordinates;
}

const HANOI_DISTRICTS = [
  'Hoàn Kiếm',
  'Ba Đình',
  'Đống Đa',
  'Hai Bà Trưng',
  'Tây Hồ',
  'Cầu Giấy',
  'Thanh Xuân',
  'Hoàng Mai',
  'Long Biên',
  'Nam Từ Liêm',
] as const;

const CONTEXT_TAG_OPTIONS: { code: string; label: string }[] = [
  { code: 'chill', label: 'Thư giãn (Chill)' },
  { code: 'dating', label: 'Hẹn hò' },
  { code: 'rainy', label: 'Hợp trời mưa' },
  { code: 'budget_friendly', label: 'Giá sinh viên' },
  { code: 'wifi_plug', label: 'Wifi & ổ cắm' },
  { code: 'lake_view', label: 'View hồ' },
  { code: 'deadline', label: 'Chạy deadline' },
  { code: 'hangout', label: 'Tụ tập bạn bè' },
];

const DEFAULT_HANOI_COORDS: Coordinates = {
  lat: 21.0285,
  lng: 105.8542,
};

function createPickerPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'moodgo-suggest-pin',
    html: `<div style="position:relative;width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
      <span style="width:24px;height:24px;border-radius:9999px;background:#F59E0B;border:3px solid #FFFFFF;box-shadow:0 4px 14px rgba(0,0,0,0.55), 0 0 0 3px rgba(245,158,11,0.38);"></span>
    </div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

const pickerPinIcon = createPickerPinIcon();

function parseNonNegativeInt(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

interface MapPickerBridgeProps {
  coords: Coordinates;
  onChangeCoords: (next: Coordinates) => void;
  recenterSignal: number;
}

function MapPickerBridge({
  coords,
  onChangeCoords,
  recenterSignal,
}: MapPickerBridgeProps) {
  const map = useMap();

  // Fix Leaflet tile rendering inside animated modals
  useEffect(() => {
    map.invalidateSize();
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 280);
    return () => window.clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (recenterSignal > 0) {
      map.flyTo([coords.lat, coords.lng], 15, { duration: 0.55 });
    }
  }, [recenterSignal, coords.lat, coords.lng, map]);

  useMapEvents({
    click(event) {
      onChangeCoords({
        lat: Number(event.latlng.lat.toFixed(6)),
        lng: Number(event.latlng.lng.toFixed(6)),
      });
    },
  });

  return null;
}

export function SuggestPlaceModal({
  isOpen,
  onClose,
  initialCoords,
}: SuggestPlaceModalProps) {
  const { isAuthenticated } = useAuth();
  const baseCoords = initialCoords ?? DEFAULT_HANOI_COORDS;

  const [name, setName] = useState('');
  const [category, setCategory] = useState<PlaceCategory>('DRINK');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState<string>(HANOI_DISTRICTS[0]);
  const [openTime, setOpenTime] = useState('08:00');
  const [closeTime, setCloseTime] = useState('22:00');
  const [coords, setCoords] = useState<Coordinates>(baseCoords);
  const [recenterSignal, setRecenterSignal] = useState(0);

  const [avgPriceMin, setAvgPriceMin] = useState('45000');
  const [avgPriceMax, setAvgPriceMax] = useState('85000');
  const [entranceFee, setEntranceFee] = useState('0');
  const [parkingFee, setParkingFee] = useState('5000');
  const [selectedTags, setSelectedTags] = useState<string[]>(['chill']);

  const [coverImageKey, setCoverImageKey] = useState<string | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [coverUploadError, setCoverUploadError] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const markerRef = useRef<L.Marker | null>(null);

  // Sync coordinates when modal opens fresh
  useEffect(() => {
    if (!isOpen) return;
    if (!isSubmitted) {
      setCoords(initialCoords ?? DEFAULT_HANOI_COORDS);
    }
  }, [isOpen, initialCoords, isSubmitted]);

  // Lock body scroll and close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const resetForm = () => {
    setName('');
    setCategory('DRINK');
    setAddress('');
    setDistrict(HANOI_DISTRICTS[0]);
    setOpenTime('08:00');
    setCloseTime('22:00');
    setCoords(initialCoords ?? DEFAULT_HANOI_COORDS);
    setAvgPriceMin('45000');
    setAvgPriceMax('85000');
    setEntranceFee('0');
    setParkingFee('5000');
    setSelectedTags(['chill']);
    setCoverImageKey(null);
    setCoverPreviewUrl(null);
    setCoverUploadError(null);
    setFormError(null);
    setIsSubmitted(false);
  };

  const suggestMutation = useMutation({
    mutationFn: () => {
      const minVal = parseNonNegativeInt(avgPriceMin);
      const maxVal = Math.max(minVal, parseNonNegativeInt(avgPriceMax));

      return suggestPlaceApi({
        name: name.trim(),
        category,
        address: address.trim(),
        district,
        latitude: coords.lat,
        longitude: coords.lng,
        openHoursJson: {
          open: openTime || '08:00',
          close: closeTime || '22:00',
        },
        avgPriceMin: minVal,
        avgPriceMax: maxVal,
        entranceFee: parseNonNegativeInt(entranceFee),
        parkingFee: parseNonNegativeInt(parkingFee),
        coverImageKey: coverImageKey ?? undefined,
        tagCodes: selectedTags,
      });
    },
    onSuccess: () => {
      setFormError(null);
      setIsSubmitted(true);
    },
    onError: (err: unknown) => {
      setFormError(
        extractApiErrorMessage(err, 'Không thể gửi đề xuất địa điểm lúc này.')
      );
    },
  });

  const handleToggleTag = (code: string) => {
    setSelectedTags((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setCoverUploadError('Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP...).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setCoverUploadError('Ảnh tối đa 10MB. Vui lòng chọn ảnh nhẹ hơn.');
      return;
    }

    setCoverUploadError(null);
    setIsUploadingCover(true);
    try {
      const uploaded = await uploadMediaApi(file);
      setCoverImageKey(uploaded.objectKey);
      setCoverPreviewUrl(
        resolveMediaUrl(uploaded.url) ?? resolveMediaUrl(uploaded.objectKey)
      );
    } catch (err: unknown) {
      setCoverUploadError(
        extractApiErrorMessage(err, 'Tải ảnh đại diện thất bại. Vui lòng thử lại.')
      );
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (!isAuthenticated) {
      setFormError('Vui lòng đăng nhập trước khi gửi đề xuất địa điểm.');
      return;
    }

    if (!name.trim()) {
      setFormError('Vui lòng nhập tên quán / địa điểm.');
      return;
    }

    if (!address.trim()) {
      setFormError('Vui lòng nhập địa chỉ cụ thể.');
      return;
    }

    suggestMutation.mutate();
  };

  const markerEventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (marker) {
          const latlng = marker.getLatLng();
          setCoords({
            lat: Number(latlng.lat.toFixed(6)),
            lng: Number(latlng.lng.toFixed(6)),
          });
        }
      },
    }),
    []
  );

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <m.div
          key="suggest-place-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="suggest-place-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-md sm:p-5"
          onClick={onClose}
        >
          <m.div
            key="suggest-place-dialog"
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line-subtle bg-surface text-ink-primary shadow-mg-float backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="btn-glass-accent flex h-9 w-9 items-center justify-center rounded-full">
                  <PlusCircle className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="suggest-place-title"
                    className="font-heading text-base font-bold tracking-tight text-ink-primary"
                  >
                    Đóng góp địa điểm mới
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Chia sẻ quán ngon, góc chill Hà Nội cùng cộng đồng MoodGo
                  </p>
                </div>
              </div>

              <m.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={onClose}
                aria-label="Đóng hộp thoại đóng góp địa điểm"
                className="btn-glass-light inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary hover:text-ink-primary"
              >
                <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              </m.button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {isSubmitted ? (
                <m.div
                  key="suggest-success"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-4 py-8 text-center"
                >
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-status-verified-border bg-status-verified-bg text-status-verified">
                    <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-heading text-lg font-bold text-ink-primary">
                      Đã gửi đề xuất! Quán đang chờ Admin duyệt.
                    </h3>
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">
                      Cảm ơn bạn đã đóng góp cho bản đồ MoodGo. Địa điểm sẽ xuất hiện
                      công khai ngay khi quản trị viên xác minh xong.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="btn-glass-light min-h-[42px] rounded-full px-5 text-sm font-medium"
                    >
                      Đóng góp thêm quán khác
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetForm();
                        onClose();
                      }}
                      className="btn-glass-accent min-h-[42px] rounded-full px-5 text-sm font-semibold"
                    >
                      Đóng
                    </button>
                  </div>
                </m.div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Auth Notice if guest */}
                  {!isAuthenticated && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-status-warning-border bg-status-warning-bg px-4 py-3 text-xs text-status-warning">
                      <span>
                        Bạn cần đăng nhập tài khoản MoodGo để gửi đề xuất và tải ảnh.
                      </span>
                      <Link
                        to="/login"
                        onClick={onClose}
                        className="btn-glass-dark inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                      >
                        <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                        Đăng nhập ngay
                      </Link>
                    </div>
                  )}

                  {/* Name & Category */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-ink-secondary">
                        Tên quán / địa điểm <span className="text-status-danger">*</span>
                      </span>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ví dụ: Cà phê Ban Công Hồ Tây"
                        className="min-h-[42px] w-full rounded-xl border border-line-subtle bg-canvas/70 px-3.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-strong focus:outline-none"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-semibold text-ink-secondary">
                        Loại hình
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['FOOD', 'DRINK', 'SCENIC'] as PlaceCategory[]).map((cat) => {
                          const active = category === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setCategory(cat)}
                              className={`min-h-[42px] rounded-xl px-2 text-xs transition-all ${
                                active
                                  ? 'btn-glass-accent font-semibold'
                                  : 'btn-glass-light font-medium text-ink-secondary hover:text-ink-primary'
                              }`}
                            >
                              {CATEGORY_META[cat].label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Address & District */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                    <label className="block space-y-1.5 sm:col-span-7">
                      <span className="text-xs font-semibold text-ink-secondary">
                        Địa chỉ chi tiết <span className="text-status-danger">*</span>
                      </span>
                      <input
                        type="text"
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Số nhà, tên phố, phường..."
                        className="min-h-[42px] w-full rounded-xl border border-line-subtle bg-canvas/70 px-3.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-strong focus:outline-none"
                      />
                    </label>

                    <label className="block space-y-1.5 sm:col-span-5">
                      <span className="text-xs font-semibold text-ink-secondary">
                        Quận (Hà Nội)
                      </span>
                      <select
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        className="min-h-[42px] w-full rounded-xl border border-line-subtle bg-canvas px-3 text-sm text-ink-primary focus:border-brand-strong focus:outline-none"
                      >
                        {HANOI_DISTRICTS.map((item) => (
                          <option key={item} value={item}>
                            Quận {item}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Opening Hours */}
                  <div className="grid grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-ink-secondary">
                        Giờ mở cửa
                      </span>
                      <input
                        type="time"
                        value={openTime}
                        onChange={(e) => setOpenTime(e.target.value)}
                        className="min-h-[42px] w-full rounded-xl border border-line-subtle bg-canvas/70 px-3 font-mono text-sm text-ink-primary focus:border-brand-strong focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-ink-secondary">
                        Giờ đóng cửa
                      </span>
                      <input
                        type="time"
                        value={closeTime}
                        onChange={(e) => setCloseTime(e.target.value)}
                        className="min-h-[42px] w-full rounded-xl border border-line-subtle bg-canvas/70 px-3 font-mono text-sm text-ink-primary focus:border-brand-strong focus:outline-none"
                      />
                    </label>
                  </div>

                  {/* Interactive Leaflet Coordinate Picker */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                        <MapPin className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
                        Chọn ghim tọa độ trên bản đồ (chạm hoặc kéo ghim)
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-line-subtle bg-canvas/80 px-2.5 py-0.5 font-mono text-[11px] text-brand-strong tabular-nums">
                          {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                        </span>
                        {initialCoords && (
                          <button
                            type="button"
                            onClick={() => {
                              setCoords(initialCoords);
                              setRecenterSignal((prev) => prev + 1);
                            }}
                            className="btn-glass-light inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:text-ink-primary"
                          >
                            <Crosshair className="h-3 w-3" aria-hidden="true" />
                            Vị trí của tôi
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="h-52 w-full overflow-hidden rounded-2xl border border-line-subtle bg-slate-950">
                      <MapContainer
                        center={[coords.lat, coords.lng]}
                        zoom={15}
                        scrollWheelZoom
                        className="h-full w-full"
                      >
                        <TileLayer
                          attribution="&copy; OpenStreetMap"
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        <MapPickerBridge
                          coords={coords}
                          onChangeCoords={setCoords}
                          recenterSignal={recenterSignal}
                        />
                        <Marker
                          position={[coords.lat, coords.lng]}
                          icon={pickerPinIcon}
                          draggable
                          ref={markerRef}
                          eventHandlers={markerEventHandlers}
                        />
                      </MapContainer>
                    </div>
                  </div>

                  {/* 2-Tier Pricing */}
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-ink-secondary">
                      Chi phí ước tính (VNĐ / người)
                    </span>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-ink-muted">Giá tối thiểu</span>
                        <input
                          type="number"
                          min={0}
                          step={5000}
                          inputMode="numeric"
                          value={avgPriceMin}
                          onChange={(e) => setAvgPriceMin(e.target.value)}
                          className="min-h-[40px] w-full rounded-xl border border-line-subtle bg-canvas/70 px-3 font-mono text-sm text-ink-primary tabular-nums focus:border-brand-strong focus:outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-ink-muted">Giá tối đa</span>
                        <input
                          type="number"
                          min={0}
                          step={5000}
                          inputMode="numeric"
                          value={avgPriceMax}
                          onChange={(e) => setAvgPriceMax(e.target.value)}
                          className="min-h-[40px] w-full rounded-xl border border-line-subtle bg-canvas/70 px-3 font-mono text-sm text-ink-primary tabular-nums focus:border-brand-strong focus:outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-ink-muted">Vé vào cổng</span>
                        <input
                          type="number"
                          min={0}
                          step={5000}
                          inputMode="numeric"
                          value={entranceFee}
                          onChange={(e) => setEntranceFee(e.target.value)}
                          className="min-h-[40px] w-full rounded-xl border border-line-subtle bg-canvas/70 px-3 font-mono text-sm text-ink-primary tabular-nums focus:border-brand-strong focus:outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-ink-muted">Phí gửi xe</span>
                        <input
                          type="number"
                          min={0}
                          step={1000}
                          inputMode="numeric"
                          value={parkingFee}
                          onChange={(e) => setParkingFee(e.target.value)}
                          className="min-h-[40px] w-full rounded-xl border border-line-subtle bg-canvas/70 px-3 font-mono text-sm text-ink-primary tabular-nums focus:border-brand-strong focus:outline-none"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Context Tags */}
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-ink-secondary">
                      Thẻ ngữ cảnh phù hợp
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {CONTEXT_TAG_OPTIONS.map((tag) => {
                        const active = selectedTags.includes(tag.code);
                        return (
                          <button
                            key={tag.code}
                            type="button"
                            onClick={() => handleToggleTag(tag.code)}
                            className={`min-h-[34px] rounded-full px-3 text-xs transition-all ${
                              active
                                ? 'btn-glass-accent font-semibold'
                                : 'btn-glass-light font-medium text-ink-secondary hover:text-ink-primary'
                            }`}
                          >
                            {tag.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cover Photo Upload (MinIO) */}
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-ink-secondary">
                      Ảnh đại diện quán (tùy chọn)
                    </span>

                    {coverPreviewUrl ? (
                      <div className="relative overflow-hidden rounded-2xl border border-line-subtle bg-canvas">
                        <img
                          src={coverPreviewUrl}
                          alt="Xem trước ảnh đại diện quán"
                          className="h-44 w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setCoverImageKey(null);
                            setCoverPreviewUrl(null);
                          }}
                          aria-label="Xóa ảnh đại diện"
                          className="btn-glass-dark absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <label className="btn-glass-light flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-dashed px-4 text-xs font-medium text-ink-secondary hover:text-ink-primary">
                        {isUploadingCover ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            <span>Đang tải ảnh lên MinIO...</span>
                          </>
                        ) : (
                          <>
                            <Camera
                              className="h-4 w-4 text-brand-strong"
                              aria-hidden="true"
                            />
                            <span>Chọn ảnh không gian quán (JPG, PNG, WebP)</span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isUploadingCover || !isAuthenticated}
                          onChange={handleCoverUpload}
                          className="sr-only"
                        />
                      </label>
                    )}

                    {coverUploadError && (
                      <p className="text-xs text-status-danger">{coverUploadError}</p>
                    )}
                  </div>

                  {/* Form Error */}
                  {formError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-status-danger-border bg-status-danger-bg px-3.5 py-2.5 text-xs font-medium text-status-danger"
                    >
                      {formError}
                    </p>
                  )}

                  {/* Footer Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/10 pt-4">
                    <button
                      type="button"
                      onClick={onClose}
                      className="btn-glass-light min-h-[42px] rounded-xl px-4 text-sm font-medium text-ink-secondary"
                    >
                      Hủy
                    </button>
                    <m.button
                      type="submit"
                      whileTap={{ scale: 0.97 }}
                      disabled={
                        suggestMutation.isPending ||
                        isUploadingCover ||
                        !isAuthenticated
                      }
                      className="btn-glass-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {suggestMutation.isPending && (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      )}
                      <span>Gửi đề xuất quán</span>
                    </m.button>
                  </div>
                </form>
              )}
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
