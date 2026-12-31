import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, m } from 'framer-motion';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookmarkCheck,
  CalendarRange,
  Check,
  Clock,
  Coffee,
  Copy,
  Crosshair,
  ExternalLink,
  Flame,
  Heart,
  Laptop,
  Leaf,
  Loader2,
  LogIn,
  MapPin,
  Navigation,
  RefreshCw,
  Route,
  Save,
  Search,
  Share2,
  ShieldCheck,
  Smile,
  Sparkles,
  Star,
  TableProperties,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { extractApiErrorMessage } from '../../api/client';
import {
  DAY_PLAN_MOOD_OPTIONS,
  DayPlanDraft,
  DayPlanItem,
  DayPlanMoodCode,
  DayPlanSaved,
  deleteDayPlanApi,
  generateDayPlanApi,
  getDayPlanByIdApi,
  getMoodLabel,
  getMyDayPlansApi,
  isDayPlanSavedResponse,
  recalculateDayPlanMetrics,
  resolveDayPlanGoogleMapsUrl,
  resolveDayPlanPlaceImage,
  saveDayPlanApi,
  swapDayPlanPreviewApi,
  swapSavedDayPlanItemApi,
  TIME_SLOT_META,
  TimeSlot,
} from '../../api/dayPlans';
import { PlaceItem } from '../../api/places';
import { DayPlanRouteMap } from '../../components/DayPlanRouteMap';
import { PlaceSearchBar } from '../../components/PlaceSearchBar';
import { SPRING_PILL } from '../../components/PageTransition';
import { useAuth } from '../../context/AuthContext';
import {
  CATEGORY_META,
  formatShortVnd,
  formatVnd,
  getEstimatedPerPerson,
  getFallbackPlaceImage,
} from '../../data/samplePlaces';
import { useGeolocation } from '../../hooks/useGeolocation';
import { sanitizeExternalUrl } from '../../utils/url';

const MIN_BUDGET = 100000;
const MAX_BUDGET = 2000000;
const STEP_BUDGET = 50000;

const BUDGET_PRESETS = [
  { label: '200k', value: 200000 },
  { label: '350k', value: 350000 },
  { label: '500k', value: 500000 },
  { label: '800k', value: 800000 },
  { label: '1.2M', value: 1200000 },
] as const;

const RADIUS_OPTIONS = [3, 5, 10] as const;

const MOOD_ICON_MAP: Record<DayPlanMoodCode, typeof Coffee> = {
  chill: Coffee,
  energize: Flame,
  dating: Heart,
  hangout: Users,
  deadline: Laptop,
  healing: Leaf,
  comfort: Smile,
};

interface ActivePlanState {
  id: string | null;
  shareSlug: string | null;
  title: string;
  totalBudget: number;
  estimatedTotal: number;
  overBudget: boolean;
  overBudgetAmount: number;
  totalDistanceKm: number;
  weatherContext: string | null;
  mood: string | null;
  items: DayPlanItem[];
}

function buildDefaultTitle(stopsCount: number, mood: string | null): string {
  const moodLabel = getMoodLabel(mood);
  const dateLabel = new Date().toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
  });
  if (moodLabel) {
    return `Lịch trình ${moodLabel.toLowerCase()} ${stopsCount} chặng (${dateLabel})`;
  }
  return `Lịch trình Hà Nội ${stopsCount} chặng (${dateLabel})`;
}

function toActivePlanState(
  plan: DayPlanDraft | DayPlanSaved,
  fallbackTitle?: string
): ActivePlanState {
  const recalculated = recalculateDayPlanMetrics(plan.items, plan.totalBudget);
  const estimatedTotal =
    typeof plan.estimatedTotal === 'number' && Number.isFinite(plan.estimatedTotal)
      ? plan.estimatedTotal
      : recalculated.estimatedTotal;
  const overBudget = estimatedTotal > plan.totalBudget;
  const overBudgetAmount =
    typeof plan.overBudgetAmount === 'number' && Number.isFinite(plan.overBudgetAmount)
      ? Math.max(0, plan.overBudgetAmount)
      : Math.max(0, estimatedTotal - plan.totalBudget);
  const totalDistanceKm =
    typeof plan.totalDistanceKm === 'number' && Number.isFinite(plan.totalDistanceKm)
      ? Math.round(plan.totalDistanceKm * 10) / 10
      : recalculated.totalDistanceKm;

  const isSaved = 'id' in plan && typeof plan.id === 'string';

  return {
    id: isSaved ? plan.id : null,
    shareSlug: isSaved ? plan.shareSlug : null,
    title:
      (plan.title && plan.title.trim().length > 0 ? plan.title.trim() : null) ??
      fallbackTitle ??
      buildDefaultTitle(plan.items.length || 3, plan.mood ?? null),
    totalBudget: plan.totalBudget,
    estimatedTotal,
    overBudget,
    overBudgetAmount,
    totalDistanceKm,
    weatherContext: plan.weatherContext ?? null,
    mood: plan.mood ?? null,
    items: recalculated.items,
  };
}

function formatDateVi(iso?: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function DayPlannerPage() {
  const { isAuthenticated } = useAuth();
  const geolocation = useGeolocation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  // Generator controls
  const [totalBudget, setTotalBudget] = useState<number>(500000);
  const [selectedMood, setSelectedMood] = useState<DayPlanMoodCode | null>('chill');
  const [stopsCount, setStopsCount] = useState<3 | 4>(4);
  const [radiusKm, setRadiusKm] = useState<number>(5);

  // Active plan (draft or loaded saved plan)
  const [activePlan, setActivePlan] = useState<ActivePlanState | null>(null);
  const [planTitle, setPlanTitle] = useState<string>('');
  const [selectedSlotOrder, setSelectedSlotOrder] = useState<number | null>(null);
  const [swappingSlotOrder, setSwappingSlotOrder] = useState<number | null>(null);
  const [skippedBySlot, setSkippedBySlot] = useState<Record<number, string[]>>({});
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [loadingSavedId, setLoadingSavedId] = useState<string | null>(null);

  // Feedback toast & errors
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Load saved plans list when authenticated
  const myPlansQuery = useQuery({
    queryKey: ['my-day-plans'],
    queryFn: getMyDayPlansApi,
    enabled: isAuthenticated,
    staleTime: 30 * 1000,
  });

  // Load specific saved plan if ?planId= is passed (e.g. after cloning a shared plan)
  const requestedPlanId = searchParams.get('planId');
  useEffect(() => {
    if (!requestedPlanId || !isAuthenticated) return;
    let cancelled = false;
    setLoadingSavedId(requestedPlanId);
    getDayPlanByIdApi(requestedPlanId)
      .then((saved) => {
        if (cancelled) return;
        const nextState = toActivePlanState(saved);
        setActivePlan(nextState);
        setPlanTitle(nextState.title);
        setSelectedSlotOrder(nextState.items[0]?.slotOrder ?? null);
        setSkippedBySlot({});
        setSearchParams({}, { replace: true });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          showToast('error', extractApiErrorMessage(error, 'Không thể tải lịch trình đã lưu.'));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingSavedId(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestedPlanId, isAuthenticated, setSearchParams, showToast]);

  // Generate day plan mutation
  const generateMutation = useMutation({
    mutationFn: () =>
      generateDayPlanApi({
        lat: geolocation.coords.lat,
        lng: geolocation.coords.lng,
        totalBudget,
        mood: selectedMood ?? undefined,
        stopsCount,
        radiusKm,
      }),
    onSuccess: (draft) => {
      const nextState = toActivePlanState(
        draft,
        buildDefaultTitle(draft.items.length || stopsCount, selectedMood)
      );
      setActivePlan(nextState);
      setPlanTitle(nextState.title);
      setSelectedSlotOrder(nextState.items[0]?.slotOrder ?? null);
      setSkippedBySlot({});
      showToast(
        'success',
        `Đã tạo lịch trình ${nextState.items.length} chặng phù hợp với ngân sách của bạn!`
      );
    },
    onError: (error: unknown) => {
      showToast(
        'error',
        extractApiErrorMessage(
          error,
          'Không thể tạo lịch trình lúc này. Hãy thử tăng bán kính hoặc ngân sách.'
        )
      );
    },
  });

  // Save day plan mutation
  const saveMutation = useMutation({
    mutationFn: () => {
      if (!activePlan) {
        throw new Error('Chưa có lịch trình để lưu.');
      }
      const trimmedTitle =
        planTitle.trim() ||
        buildDefaultTitle(activePlan.items.length, activePlan.mood);
      return saveDayPlanApi({
        title: trimmedTitle,
        totalBudget: activePlan.totalBudget,
        weatherContext: activePlan.weatherContext ?? undefined,
        mood: activePlan.mood ?? undefined,
        items: activePlan.items.map((item, idx) => ({
          placeId: item.place.id,
          slotOrder: idx + 1,
          timeSlot: item.timeSlot,
          estimatedCost: item.estimatedCost,
        })),
      });
    },
    onSuccess: (saved) => {
      const nextState = toActivePlanState(saved);
      setActivePlan(nextState);
      setPlanTitle(nextState.title);
      queryClient.invalidateQueries({ queryKey: ['my-day-plans'] });
      showToast('success', 'Đã lưu lịch trình! Bạn có thể sao chép link để chia sẻ ngay.');
    },
    onError: (error: unknown) => {
      showToast(
        'error',
        extractApiErrorMessage(error, 'Không thể lưu lịch trình. Vui lòng thử lại.')
      );
    },
  });

  // Swap stop handler (supports both draft preview and saved plan)
  const handleSwapStop = async (item: DayPlanItem) => {
    if (!activePlan || swappingSlotOrder !== null) return;

    const slotOrder = item.slotOrder;
    const prevSkipped = skippedBySlot[slotOrder] ?? [];
    const currentPlanPlaceIds = activePlan.items.map((i) => i.place.id);
    const excludePlaceIds = Array.from(
      new Set([...prevSkipped, ...currentPlanPlaceIds])
    );

    // Determine anchor coordinates: previous stop if available, otherwise GPS coords
    const currentIndex = activePlan.items.findIndex(
      (i) => i.slotOrder === slotOrder
    );
    const prevStop = currentIndex > 0 ? activePlan.items[currentIndex - 1] : null;
    const anchorLat = prevStop?.place.latitude ?? geolocation.coords.lat;
    const anchorLng = prevStop?.place.longitude ?? geolocation.coords.lng;

    const defaultCap = Math.round(
      activePlan.totalBudget / Math.max(1, activePlan.items.length)
    );
    const budgetCap =
      typeof item.budgetCap === 'number' && item.budgetCap > 0
        ? item.budgetCap
        : defaultCap;

    setSwappingSlotOrder(slotOrder);

    try {
      if (activePlan.id && item.id) {
        // Saved plan item swap
        const response = await swapSavedDayPlanItemApi(activePlan.id, item.id, {
          radiusKm,
          excludePlaceIds,
        });

        setSkippedBySlot((prev) => ({
          ...prev,
          [slotOrder]: Array.from(new Set([...(prev[slotOrder] ?? []), item.place.id])),
        }));

        if (isDayPlanSavedResponse(response)) {
          const updated = toActivePlanState(response);
          setActivePlan(updated);
        } else {
          const nextItems = activePlan.items.map((existing) =>
            existing.slotOrder === slotOrder
              ? { ...response, slotOrder, timeSlot: item.timeSlot }
              : existing
          );
          const metrics = recalculateDayPlanMetrics(nextItems, activePlan.totalBudget);
          setActivePlan({
            ...activePlan,
            ...metrics,
          });
        }
        queryClient.invalidateQueries({ queryKey: ['my-day-plans'] });
        showToast('success', `Đã đổi quán mới cho chặng ${slotOrder}!`);
      } else {
        // Draft preview swap
        const swappedItem = await swapDayPlanPreviewApi({
          anchorLat,
          anchorLng,
          timeSlot: item.timeSlot,
          budgetCap,
          mood: activePlan.mood ?? selectedMood ?? undefined,
          radiusKm,
          excludePlaceIds,
        });

        setSkippedBySlot((prev) => ({
          ...prev,
          [slotOrder]: Array.from(new Set([...(prev[slotOrder] ?? []), item.place.id])),
        }));

        const nextItems = activePlan.items.map((existing) =>
          existing.slotOrder === slotOrder
            ? {
                ...swappedItem,
                slotOrder,
                timeSlot: item.timeSlot,
                budgetCap: swappedItem.budgetCap ?? item.budgetCap,
              }
            : existing
        );
        const metrics = recalculateDayPlanMetrics(nextItems, activePlan.totalBudget);
        setActivePlan({
          ...activePlan,
          ...metrics,
        });
        showToast('success', `Đã đổi sang "${swappedItem.place.name}" cho chặng ${slotOrder}.`);
      }
    } catch (error: unknown) {
      showToast(
        'error',
        extractApiErrorMessage(
          error,
          'Không còn quán thay thế phù hợp trong bán kính hiện tại.'
        )
      );
    } finally {
      setSwappingSlotOrder(null);
    }
  };

  // Load saved plan into editor
  const handleLoadSavedPlan = async (plan: DayPlanSaved) => {
    setLoadingSavedId(plan.id);
    try {
      const fullPlan = await getDayPlanByIdApi(plan.id);
      const nextState = toActivePlanState(fullPlan);
      setActivePlan(nextState);
      setPlanTitle(nextState.title);
      setSelectedSlotOrder(nextState.items[0]?.slotOrder ?? null);
      setSkippedBySlot({});
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast('success', `Đã mở lịch trình "${nextState.title}".`);
    } catch (error: unknown) {
      showToast(
        'error',
        extractApiErrorMessage(error, 'Không thể mở chi tiết lịch trình này.')
      );
    } finally {
      setLoadingSavedId(null);
    }
  };

  // Delete saved plan
  const handleDeleteSavedPlan = async (planId: string) => {
    setDeletingPlanId(planId);
    try {
      await deleteDayPlanApi(planId);
      if (activePlan?.id === planId) {
        setActivePlan(null);
        setPlanTitle('');
        setSelectedSlotOrder(null);
      }
      setConfirmDeleteId(null);
      queryClient.invalidateQueries({ queryKey: ['my-day-plans'] });
      showToast('success', 'Đã xóa lịch trình.');
    } catch (error: unknown) {
      showToast(
        'error',
        extractApiErrorMessage(error, 'Không thể xóa lịch trình. Vui lòng thử lại.')
      );
    } finally {
      setDeletingPlanId(null);
    }
  };

  // Copy share URL helper
  const handleCopyShareLink = async (slug: string, key = 'active') => {
    const shareUrl = `${window.location.origin}/plans/${slug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedKey(key);
      showToast('success', 'Đã sao chép liên kết chia sẻ lịch trình!');
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      showToast('error', 'Không thể tự động sao chép. Hãy copy link trực tiếp.');
    }
  };

  const [copiedSummary, setCopiedSummary] = useState(false);

  const handleAddSearchedPlace = useCallback(
    (place: PlaceItem) => {
      const slotSequence: TimeSlot[] = ['MORNING', 'LUNCH', 'AFTERNOON', 'EVENING'];
      const estimatedCost = getEstimatedPerPerson(place.price);
      const existingItems = activePlan?.items ?? [];

      if (existingItems.some((item) => item.place.id === place.id)) {
        showToast('error', `"${place.name}" đã có trong lịch trình rồi.`);
        return;
      }

      const nextOrder = existingItems.length + 1;
      const nextSlot = slotSequence[(nextOrder - 1) % slotSequence.length];
      const newItem: DayPlanItem = {
        slotOrder: nextOrder,
        timeSlot: nextSlot,
        slotLabel: TIME_SLOT_META[nextSlot].label,
        place: {
          id: place.id,
          name: place.name,
          category: place.category,
          latitude: place.lat,
          longitude: place.lng,
          address: place.address,
          district: place.district,
          coverImageUrl: place.imageUrl,
          avgRating: place.rating,
          reviewCount: place.reviewCount,
          googleMapsUrl: place.googleMapsUrl,
          openHoursLabel: place.openHours,
          entranceFee: place.price.entranceFee,
          parkingFee: place.price.parkingFeeMin,
        },
        estimatedCost,
        reason: 'Thêm thủ công từ tìm kiếm',
      };

      const nextItems = [...existingItems, newItem];
      const planBudget = activePlan?.totalBudget ?? totalBudget;
      const metrics = recalculateDayPlanMetrics(nextItems, planBudget);

      setActivePlan((prev) => ({
        id: prev?.id ?? null,
        shareSlug: prev?.shareSlug ?? null,
        title: prev?.title ?? buildDefaultTitle(nextItems.length, selectedMood),
        totalBudget: planBudget,
        weatherContext: prev?.weatherContext ?? null,
        mood: prev?.mood ?? selectedMood,
        ...metrics,
      }));
      setSelectedSlotOrder(nextOrder);
      showToast('success', `Đã thêm "${place.name}" vào lịch trình!`);
    },
    [activePlan, selectedMood, showToast, totalBudget]
  );

  const handleRemoveStopFromTable = useCallback(
    (slotOrder: number) => {
      if (!activePlan || activePlan.items.length <= 1) {
        showToast('error', 'Lịch trình cần có ít nhất 1 chặng.');
        return;
      }
      const remaining = activePlan.items
        .filter((item) => item.slotOrder !== slotOrder)
        .map((item, idx) => ({ ...item, slotOrder: idx + 1 }));
      const metrics = recalculateDayPlanMetrics(remaining, activePlan.totalBudget);
      setActivePlan((prev) => (prev ? { ...prev, ...metrics } : prev));
      setSelectedSlotOrder(1);
    },
    [activePlan, showToast]
  );

  const fullRouteGoogleMapsUrl = useMemo(() => {
    if (!activePlan || activePlan.items.length === 0) {
      return null;
    }
    const validItems = activePlan.items.filter(
      (i) => Number.isFinite(i.place.latitude) && Number.isFinite(i.place.longitude)
    );
    if (validItems.length === 0) {
      return null;
    }
    if (validItems.length === 1) {
      return sanitizeExternalUrl(resolveDayPlanGoogleMapsUrl(validItems[0].place));
    }
    const origin = `${validItems[0].place.latitude},${validItems[0].place.longitude}`;
    const destination = `${validItems[validItems.length - 1].place.latitude},${validItems[validItems.length - 1].place.longitude}`;
    const waypoints = validItems
      .slice(1, -1)
      .map((i) => `${i.place.latitude},${i.place.longitude}`)
      .join('|');
    const url = waypoints
      ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&waypoints=${encodeURIComponent(waypoints)}`
      : `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}`;
    return sanitizeExternalUrl(url);
  }, [activePlan]);

  const handleCopySummaryTable = useCallback(async () => {
    if (!activePlan || activePlan.items.length === 0) {
      return;
    }
    const lines = [
      `LỊCH TRÌNH MOODGO (${activePlan.items.length} chặng)`,
      ...activePlan.items.map((item) => {
        const slot = TIME_SLOT_META[item.timeSlot];
        const mapsUrl = sanitizeExternalUrl(resolveDayPlanGoogleMapsUrl(item.place)) ?? '';
        return `${item.slotOrder}. [${slot.shortLabel} ${slot.timeRange}] ${item.place.name} — ${formatVnd(item.estimatedCost)}/người\n   Địa chỉ: ${item.place.address}${mapsUrl ? `\n   Google Maps: ${mapsUrl}` : ''}`;
      }),
      `Tổng dự kiến: ${formatVnd(activePlan.estimatedTotal)}/người (Ngân sách: ${formatVnd(activePlan.totalBudget)})`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      showToast('success', 'Đã sao chép bảng thống kê lịch trình!');
      window.setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      showToast('error', 'Không thể sao chép tự động trên trình duyệt này.');
    }
  }, [activePlan, showToast]);

  const budgetPercent = useMemo(
    () =>
      Math.min(
        100,
        Math.max(0, ((totalBudget - MIN_BUDGET) / (MAX_BUDGET - MIN_BUDGET)) * 100)
      ),
    [totalBudget]
  );

  const summaryProgressPercent = useMemo(() => {
    if (!activePlan || activePlan.totalBudget <= 0) return 0;
    return Math.min(
      100,
      Math.round((activePlan.estimatedTotal / activePlan.totalBudget) * 100)
    );
  }, [activePlan]);

  const isSevereOverBudget =
    activePlan !== null &&
    activePlan.overBudget &&
    activePlan.overBudgetAmount > activePlan.totalBudget * 0.15;

  return (
    <div className="space-y-6 pb-8">
      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toast && (
          <m.div
            key="dayplan-toast"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className={`fixed right-4 top-20 z-[60] flex max-w-sm items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium shadow-mg-float backdrop-blur-2xl ${
              toast.type === 'error'
                ? 'border-status-danger-border bg-slate-950/90 text-status-danger'
                : 'border-status-success-border bg-slate-950/90 text-status-success'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </m.div>
        )}
      </AnimatePresence>

      {/* Page Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-line-subtle bg-white/[0.06] px-3 py-1 text-xs font-semibold text-brand-strong backdrop-blur-md">
            <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Trợ lý lên lịch trọn ngày</span>
          </div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            Lịch trình trọn ngày thông minh
          </h1>
          <p className="max-w-2xl text-sm text-ink-secondary">
            Chọn ngân sách, tâm trạng và số chặng — MoodGo tự động ghép lộ trình ăn uống, cà phê &amp; dạo chơi tối ưu khoảng cách di chuyển kèm cảnh báo ngân sách trực tiếp.
          </p>
        </div>

        {/* GPS Status Pill */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex items-center gap-2 rounded-full border border-line-subtle bg-surface px-3.5 py-2 text-xs text-ink-secondary backdrop-blur-xl">
            <span
              className={`h-2 w-2 rounded-full ${
                geolocation.source === 'gps'
                  ? 'bg-status-success'
                  : 'bg-status-warning'
              }`}
            />
            <span className="font-medium text-ink-primary">
              {geolocation.source === 'gps' ? 'Vị trí thực tế' : 'Trung tâm Hà Nội'}
            </span>
          </div>
          <m.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={geolocation.relocate}
            disabled={geolocation.isLocating}
            aria-label="Định vị lại GPS"
            className="btn-glass-light inline-flex h-9 w-9 items-center justify-center rounded-full text-brand-strong disabled:opacity-50"
          >
            {geolocation.isLocating ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Crosshair className="h-4 w-4" aria-hidden="true" />
            )}
          </m.button>
        </div>
      </header>

      {/* 1. GENERATOR CONTROL PANEL */}
      <section
        aria-label="Bảng tùy chỉnh tạo lịch trình"
        className="divide-y divide-white/10 overflow-hidden rounded-3xl border border-line-subtle bg-surface text-ink-primary shadow-mg-card backdrop-blur-2xl"
      >
        {/* Direct Search Bar for Adding Places into Itinerary */}
        <div className="bg-white/[0.02]">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 sm:px-6">
            <span className="inline-flex items-center gap-1.5 font-heading text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
              <Search className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
              <span>Tìm &amp; thêm quán vào lịch trình</span>
            </span>
            <span className="text-[11px] text-ink-muted">
              Gõ tên quán để gợi ý nhanh hoặc tìm trực tiếp từ Google Maps
            </span>
          </div>
          <PlaceSearchBar
            coords={geolocation.coords}
            locationLabel={geolocation.locationLabel}
            onSelectPlace={handleAddSearchedPlace}
            selectActionLabel="+ Thêm vào lịch trình"
          />
        </div>
        <div className="grid grid-cols-1 divide-y divide-white/10 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* Left: Budget + Stops Count */}
          <div className="space-y-5 p-5 sm:p-6 lg:col-span-6">
            {/* Budget Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="dayplan-budget-slider"
                  className="inline-flex items-center gap-1.5 font-heading text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted"
                >
                  <Wallet className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
                  <span>Tổng ngân sách cả ngày / người</span>
                </label>
                <span className="font-mono text-base font-bold text-brand-strong tabular-nums">
                  {formatVnd(totalBudget)}
                </span>
              </div>

              {/* Custom Slider */}
              <div className="relative flex h-9 items-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none relative h-1.5 w-full overflow-hidden rounded-full bg-white/15"
                >
                  <m.div
                    className="h-full rounded-full bg-brand-primary"
                    initial={false}
                    animate={{ width: `${budgetPercent}%` }}
                    transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                  />
                </div>
                <input
                  id="dayplan-budget-slider"
                  type="range"
                  min={MIN_BUDGET}
                  max={MAX_BUDGET}
                  step={STEP_BUDGET}
                  value={totalBudget}
                  disabled={generateMutation.isPending}
                  aria-valuetext={formatVnd(totalBudget)}
                  onChange={(e) => setTotalBudget(Number(e.target.value))}
                  className="moodgo-slider absolute inset-0 m-0 h-full w-full bg-transparent disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>

              {/* Quick Budget Presets */}
              <div
                role="group"
                aria-label="Mức ngân sách nhanh cho lịch trình"
                className="grid grid-cols-5 gap-1.5"
              >
                {BUDGET_PRESETS.map((preset) => {
                  const isSelected = totalBudget === preset.value;
                  return (
                    <m.button
                      key={preset.label}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      aria-pressed={isSelected}
                      onClick={() => setTotalBudget(preset.value)}
                      className={`relative min-h-[36px] rounded-full font-mono text-xs tabular-nums transition-colors ${
                        isSelected
                          ? 'font-semibold text-brand-strong'
                          : 'btn-glass-light font-medium text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      {isSelected && (
                        <m.span
                          layoutId="dayplan-budget-preset-pill"
                          transition={SPRING_PILL}
                          className="btn-glass-accent absolute inset-0 -z-10 rounded-full"
                        />
                      )}
                      <span className="relative z-10">{preset.label}</span>
                    </m.button>
                  );
                })}
              </div>
            </div>

            {/* Stops Count Toggle */}
            <div className="space-y-2">
              <span className="font-heading text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                Số chặng trong ngày
              </span>
              <div
                role="radiogroup"
                aria-label="Chọn số chặng trong ngày"
                className="grid grid-cols-2 gap-2.5"
              >
                {([
                  {
                    count: 3 as const,
                    title: '3 chặng gọn nhẹ',
                    subtitle: 'Sáng · Trưa · Chiều',
                  },
                  {
                    count: 4 as const,
                    title: '4 chặng trọn ngày',
                    subtitle: 'Sáng · Trưa · Chiều · Tối',
                  },
                ] as const).map((option) => {
                  const isSelected = stopsCount === option.count;
                  return (
                    <m.button
                      key={option.count}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setStopsCount(option.count)}
                      className={`flex flex-col items-start rounded-2xl px-3.5 py-2.5 text-left transition-all ${
                        isSelected
                          ? 'btn-glass-accent'
                          : 'btn-glass-light text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      <span
                        className={`font-heading text-sm font-bold ${
                          isSelected ? 'text-brand-strong' : 'text-ink-primary'
                        }`}
                      >
                        {option.title}
                      </span>
                      <span className="text-[11px] text-ink-muted">
                        {option.subtitle}
                      </span>
                    </m.button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Mood Picker + Radius + Primary CTA */}
          <div className="flex flex-col justify-between gap-5 p-5 sm:p-6 lg:col-span-6">
            {/* Mood 1-tap Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Tâm trạng lịch trình
                </span>
                {selectedMood && (
                  <button
                    type="button"
                    onClick={() => setSelectedMood(null)}
                    className="text-xs font-medium text-brand-strong hover:opacity-80"
                  >
                    Bỏ chọn
                  </button>
                )}
              </div>

              <div
                role="group"
                aria-label="Chọn tâm trạng cho lịch trình"
                className="flex flex-wrap gap-2"
              >
                {DAY_PLAN_MOOD_OPTIONS.map((mood) => {
                  const Icon = MOOD_ICON_MAP[mood.code];
                  const isSelected = selectedMood === mood.code;
                  return (
                    <m.button
                      key={mood.code}
                      type="button"
                      aria-pressed={isSelected}
                      whileTap={{ scale: 0.96 }}
                      onClick={() =>
                        setSelectedMood(isSelected ? null : mood.code)
                      }
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs transition-colors ${
                        isSelected
                          ? 'btn-glass-accent font-semibold text-brand-strong'
                          : 'btn-glass-light font-medium text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{mood.label}</span>
                    </m.button>
                  );
                })}
              </div>
            </div>

            {/* Radius & CTA Row */}
            <div className="flex flex-col gap-4 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <span className="font-heading text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Bán kính
                </span>
                <div
                  role="radiogroup"
                  aria-label="Chọn bán kính tìm kiếm"
                  className="flex items-center gap-1.5"
                >
                  {RADIUS_OPTIONS.map((km) => {
                    const isSelected = radiusKm === km;
                    return (
                      <m.button
                        key={km}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setRadiusKm(km)}
                        className={`relative min-h-[34px] rounded-full px-3 font-mono text-xs tabular-nums transition-colors ${
                          isSelected
                            ? 'font-semibold text-brand-strong'
                            : 'btn-glass-light font-medium text-ink-secondary hover:text-ink-primary'
                        }`}
                      >
                        {isSelected && (
                          <m.span
                            layoutId="dayplan-radius-pill"
                            transition={SPRING_PILL}
                            className="btn-glass-accent absolute inset-0 -z-10 rounded-full"
                          />
                        )}
                        <span className="relative z-10">{km} km</span>
                      </m.button>
                    );
                  })}
                </div>
              </div>

              <m.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={generateMutation.isPending}
                onClick={() => generateMutation.mutate()}
                className="btn-glass-accent inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl px-6 font-heading text-sm font-bold text-brand-strong shadow-mg-card disabled:cursor-not-allowed disabled:opacity-60"
              >
                {generateMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Đang ghép lộ trình...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Tạo lịch trình trọn ngày</span>
                  </>
                )}
              </m.button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ACTIVE DAY PLAN RESULT (LOADING / EMPTY / LIVE TIMELINE + MAP) */}
      {generateMutation.isPending && !activePlan ? (
        <div
          aria-label="Đang tạo lịch trình"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <div className="space-y-4 lg:col-span-7">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-40 animate-pulse rounded-3xl border border-line-subtle bg-surface p-5"
              />
            ))}
          </div>
          <div className="h-[420px] animate-pulse rounded-3xl border border-line-subtle bg-surface lg:col-span-5" />
        </div>
      ) : activePlan ? (
        <div className="space-y-6">
          {/* LIVE BUDGET SUMMARY BAR + OVER-BUDGET WARNING */}
          <section
            aria-label="Tổng quan ngân sách lịch trình"
            className="space-y-3 rounded-3xl border border-line-subtle bg-surface p-5 shadow-mg-card backdrop-blur-2xl"
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    Dự toán tổng
                  </p>
                  <p
                    className={`font-mono text-xl font-bold tabular-nums ${
                      activePlan.overBudget
                        ? isSevereOverBudget
                          ? 'text-status-danger'
                          : 'text-status-warning'
                        : 'text-status-success'
                    }`}
                  >
                    {formatVnd(activePlan.estimatedTotal)}
                  </p>
                </div>

                <div className="h-8 w-px bg-white/10" aria-hidden="true" />

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    Ngân sách mục tiêu
                  </p>
                  <p className="font-mono text-xl font-bold text-ink-primary tabular-nums">
                    {formatVnd(activePlan.totalBudget)}
                  </p>
                </div>

                <div className="h-8 w-px bg-white/10" aria-hidden="true" />

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    Tổng quãng đường
                  </p>
                  <p className="inline-flex items-center gap-1.5 font-mono text-base font-bold text-ink-primary tabular-nums">
                    <Route className="h-4 w-4 text-brand-strong" aria-hidden="true" />
                    <span>{activePlan.totalDistanceKm.toFixed(1)} km</span>
                  </p>
                </div>
              </div>

              {/* Context Chips */}
              <div className="flex flex-wrap items-center gap-2">
                {activePlan.mood && (
                  <span className="rounded-full border border-line-subtle bg-white/[0.06] px-3 py-1 text-xs font-medium text-ink-secondary">
                    Tâm trạng: <strong className="text-ink-primary">{getMoodLabel(activePlan.mood)}</strong>
                  </span>
                )}
                {activePlan.weatherContext && (
                  <span className="rounded-full border border-status-info-border bg-status-info-bg px-3 py-1 text-xs font-medium text-status-info">
                    {activePlan.weatherContext}
                  </span>
                )}
              </div>
            </div>

            {/* Animated Budget Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Tỉ lệ sử dụng ngân sách</span>
                <span className="font-mono font-semibold text-ink-primary tabular-nums">
                  {activePlan.totalBudget > 0
                    ? `${Math.round((activePlan.estimatedTotal / activePlan.totalBudget) * 100)}%`
                    : '0%'}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <m.div
                  initial={{ width: 0 }}
                  animate={{ width: `${summaryProgressPercent}%` }}
                  transition={{ type: 'spring', stiffness: 280, damping: 30 }}
                  className={`h-full rounded-full ${
                    activePlan.overBudget
                      ? isSevereOverBudget
                        ? 'bg-status-danger'
                        : 'bg-status-warning'
                      : 'bg-status-success'
                  }`}
                />
              </div>
            </div>

            {/* Over-budget Warning Banner */}
            <AnimatePresence>
              {activePlan.overBudget && activePlan.overBudgetAmount > 0 && (
                <m.div
                  key="over-budget-banner"
                  role="alert"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
                    isSevereOverBudget
                      ? 'border-status-danger-border bg-status-danger-bg text-status-danger'
                      : 'border-status-warning-border bg-status-warning-bg text-status-warning'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Dự toán đang <strong>vượt ngân sách {formatVnd(activePlan.overBudgetAmount)}</strong>. Bạn có thể bấm{' '}
                      <strong>&ldquo;Đổi quán khác&rdquo;</strong> ở từng chặng để tối ưu chi phí.
                    </span>
                  </div>
                </m.div>
              )}
            </AnimatePresence>
          </section>

          {/* SAVE & SHARE BAR */}
          <section
            aria-label="Lưu và chia sẻ lịch trình"
            className="flex flex-col gap-3 rounded-3xl border border-line-subtle bg-surface p-4 shadow-mg-card backdrop-blur-2xl sm:p-5 lg:flex-row lg:items-center lg:justify-between"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <label
                htmlFor="dayplan-title-input"
                className="shrink-0 font-heading text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted"
              >
                Tên lịch trình
              </label>
              <input
                id="dayplan-title-input"
                type="text"
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                maxLength={120}
                placeholder="Nhập tên lịch trình của bạn..."
                className="min-h-[42px] w-full rounded-xl border border-line-subtle bg-white/[0.06] px-3.5 text-sm font-medium text-ink-primary placeholder:text-ink-muted focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isAuthenticated ? (
                <m.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                  className="btn-glass-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-bold text-brand-strong disabled:opacity-60 sm:text-sm"
                >
                  {saveMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {activePlan.id ? 'Lưu thành bản mới' : 'Lưu lịch trình'}
                  </span>
                </m.button>
              ) : (
                <Link
                  to="/login"
                  className="btn-glass-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-bold text-brand-strong sm:text-sm"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Đăng nhập để lưu &amp; chia sẻ</span>
                </Link>
              )}

              {activePlan.shareSlug && (
                <>
                  <m.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() =>
                      handleCopyShareLink(activePlan.shareSlug!, 'active')
                    }
                    className="btn-glass-light inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-ink-primary"
                  >
                    {copiedKey === 'active' ? (
                      <Check
                        className="h-4 w-4 text-status-success"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="h-4 w-4 text-brand-strong" aria-hidden="true" />
                    )}
                    <span>
                      {copiedKey === 'active'
                        ? 'Đã sao chép link'
                        : 'Sao chép link chia sẻ'}
                    </span>
                  </m.button>

                  <Link
                    to={`/plans/${activePlan.shareSlug}`}
                    className="btn-glass-light inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Trang công khai</span>
                  </Link>
                </>
              )}
            </div>
          </section>

          {/* SPLIT LAYOUT: INTERACTIVE TIMELINE + ROUTE MAP */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Left: Vertical Numbered Timeline */}
            <section
              aria-label="Chi tiết các chặng trong lịch trình"
              className="space-y-4 lg:col-span-7"
            >
              {activePlan.items.map((item, idx) => {
                const slotMeta = TIME_SLOT_META[item.timeSlot];
                const slotLabel = item.slotLabel?.trim() || slotMeta.label;
                const isSelected = selectedSlotOrder === item.slotOrder;
                const isSwapping = swappingSlotOrder === item.slotOrder;
                const categoryMeta =
                  CATEGORY_META[item.place.category] ?? CATEGORY_META.FOOD;
                const imageUrl = resolveDayPlanPlaceImage(item.place);
                const safeMapsUrl = sanitizeExternalUrl(
                  resolveDayPlanGoogleMapsUrl(item.place)
                );
                const isCommunityPrice =
                  item.priceSource === 'COMMUNITY_MEDIAN';
                const isStopOverCap =
                  typeof item.budgetCap === 'number' &&
                  item.budgetCap > 0 &&
                  item.estimatedCost > item.budgetCap;

                return (
                  <div
                    key={`${item.slotOrder}-${item.place.id}`}
                    className="relative flex gap-3.5 sm:gap-4"
                  >
                    {/* Vertical Stepper Rail */}
                    <div className="flex flex-col items-center">
                      <m.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => setSelectedSlotOrder(item.slotOrder)}
                        aria-label={`Chọn chặng ${item.slotOrder} trên bản đồ`}
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 font-heading text-sm font-bold transition-all ${
                          isSelected
                            ? 'border-white bg-brand-primary text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.45)]'
                            : 'border-line-strong bg-surface text-brand-strong hover:border-brand-primary'
                        }`}
                      >
                        {item.slotOrder}
                      </m.button>
                      {idx < activePlan.items.length - 1 && (
                        <div
                          aria-hidden="true"
                          className="my-1.5 w-0.5 flex-1 rounded-full bg-gradient-to-b from-brand-primary/60 via-white/15 to-white/10"
                        />
                      )}
                    </div>

                    {/* Timeline Stop Card */}
                    <m.article
                      layout
                      onClick={() => setSelectedSlotOrder(item.slotOrder)}
                      className={`group flex-1 cursor-pointer overflow-hidden rounded-3xl border bg-surface shadow-mg-card backdrop-blur-2xl transition-all ${
                        isSelected
                          ? 'border-brand-primary/70 ring-1 ring-brand-primary/40'
                          : 'border-line-subtle hover:border-line-strong'
                      }`}
                    >
                      {/* Slot Header Strip */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.04] px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-brand-primary/35 bg-brand-primary/15 px-2.5 py-0.5 font-heading text-xs font-bold text-brand-strong">
                            {slotLabel}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-muted tabular-nums">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {slotMeta.timeRange}
                          </span>
                        </div>

                        {typeof item.legDistanceKm === 'number' &&
                          Number.isFinite(item.legDistanceKm) && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-line-subtle bg-white/[0.05] px-2.5 py-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
                              <Navigation
                                className="h-3 w-3 text-brand-strong"
                                aria-hidden="true"
                              />
                              {idx === 0
                                ? `Cách bạn ${item.legDistanceKm.toFixed(1)} km`
                                : `+${item.legDistanceKm.toFixed(1)} km từ chặng ${idx}`}
                            </span>
                          )}
                      </div>

                      {/* Card Body */}
                      <div className="flex flex-col gap-4 p-4 sm:flex-row">
                        {/* Thumbnail */}
                        <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-slate-900 sm:h-32 sm:w-32">
                          <img
                            src={imageUrl}
                            alt={item.place.name}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.src = getFallbackPlaceImage(
                                item.place.category,
                                item.place.id
                              );
                            }}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          <span
                            className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold backdrop-blur-md ${categoryMeta.badgeBg}`}
                          >
                            {categoryMeta.label}
                          </span>
                        </div>

                        {/* Details */}
                        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <Link
                                to={`/places/${item.place.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="font-heading text-base font-bold leading-snug text-ink-primary transition-colors hover:text-brand-strong"
                              >
                                {item.place.name}
                              </Link>

                              {typeof item.place.avgRating === 'number' &&
                                Number.isFinite(item.place.avgRating) && (
                                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line-subtle bg-white/[0.06] px-2 py-0.5 font-mono text-xs font-semibold text-amber-300 tabular-nums">
                                    <Star
                                      className="h-3 w-3 fill-amber-300 text-amber-300"
                                      aria-hidden="true"
                                    />
                                    {item.place.avgRating.toFixed(1)}
                                  </span>
                                )}
                            </div>

                            <p className="flex items-start gap-1.5 text-xs text-ink-muted">
                              <MapPin
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted"
                                aria-hidden="true"
                              />
                              <span className="line-clamp-2">
                                {item.place.address}
                              </span>
                            </p>

                            {item.reason && item.reason.trim().length > 0 && (
                              <p className="pt-0.5 text-xs leading-relaxed text-ink-secondary">
                                {item.reason}
                              </p>
                            )}
                          </div>

                          {/* Cost & Source Row */}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span
                              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
                                isStopOverCap
                                  ? 'border-status-warning-border bg-status-warning-bg text-status-warning'
                                  : 'border-line-subtle bg-white/[0.06] text-ink-primary'
                              }`}
                            >
                              Dự kiến: {formatVnd(item.estimatedCost)}
                            </span>

                            {typeof item.budgetCap === 'number' &&
                              item.budgetCap > 0 && (
                                <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                                  (Hạn mức chặng: {formatShortVnd(item.budgetCap)})
                                </span>
                              )}

                            {isCommunityPrice && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-status-verified-border bg-status-verified-bg px-2.5 py-0.5 text-[11px] font-semibold text-status-verified">
                                <ShieldCheck
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Giá cộng đồng
                              </span>
                            )}
                          </div>

                          {/* Action Buttons */}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <m.button
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              disabled={isSwapping || swappingSlotOrder !== null}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSwapStop(item);
                              }}
                              className="btn-glass-accent inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-brand-strong disabled:cursor-not-allowed disabled:opacity-55"
                            >
                              {isSwapping ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <RefreshCw
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                              <span>
                                {isSwapping ? 'Đang đổi...' : 'Đổi quán khác'}
                              </span>
                            </m.button>

                            <Link
                              to={`/places/${item.place.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="btn-glass-light inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-ink-primary"
                            >
                              <span>Chi tiết</span>
                            </Link>

                            {safeMapsUrl && (
                              <a
                                href={safeMapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="btn-glass-light inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
                              >
                                <ExternalLink
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Chỉ đường</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </m.article>
                  </div>
                );
              })}
            </section>

            {/* Right: Sticky Route Map */}
            <div className="lg:sticky lg:top-20 lg:col-span-5">
              <DayPlanRouteMap
                items={activePlan.items}
                selectedSlotOrder={selectedSlotOrder}
                onSelectStop={setSelectedSlotOrder}
                totalDistanceKm={activePlan.totalDistanceKm}
                fallbackCenter={geolocation.coords}
              />
            </div>
          </div>

          {/* 2B. SUMMARY STATISTICS TABLE (Place Name, Price, Address & Google Maps Link) */}
          <section
            aria-label="Bảng thống kê lịch trình và chi phí"
            className="overflow-hidden rounded-3xl border border-line-subtle bg-surface shadow-mg-card backdrop-blur-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line-subtle bg-white/[0.06] text-brand-strong">
                  <TableProperties className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-heading text-base font-bold text-ink-primary">
                    Bảng thống kê lịch trình
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Tổng hợp tên quán, chi phí dự kiến và đường dẫn Google Maps từng chặng
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopySummaryTable()}
                  className="btn-glass-light inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-ink-primary"
                >
                  {copiedSummary ? (
                    <Check className="h-3.5 w-3.5 text-status-verified" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
                  )}
                  <span>{copiedSummary ? 'Đã sao chép' : 'Copy bảng thống kê'}</span>
                </button>

                {fullRouteGoogleMapsUrl && (
                  <a
                    href={fullRouteGoogleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-glass-accent inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold"
                  >
                    <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mở lộ trình Google Maps</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table
                aria-label="Bảng thống kê các chặng trong lịch trình"
                className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm"
              >
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th scope="col" className="px-4 py-3 sm:px-6">Chặng / Giờ</th>
                    <th scope="col" className="px-4 py-3">Tên quán</th>
                    <th scope="col" className="px-4 py-3">Địa chỉ &amp; Google Maps</th>
                    <th scope="col" className="px-4 py-3 text-right">Giá / người</th>
                    {activePlan.items.length > 1 && (
                      <th scope="col" className="px-4 py-3 text-right sm:px-6">Thao tác</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {activePlan.items.map((item) => {
                    const slotMeta = TIME_SLOT_META[item.timeSlot];
                    const categoryMeta =
                      CATEGORY_META[item.place.category] ?? CATEGORY_META.FOOD;
                    const safeMapsUrl = sanitizeExternalUrl(
                      resolveDayPlanGoogleMapsUrl(item.place)
                    );
                    return (
                      <tr
                        key={`summary-${item.slotOrder}-${item.place.id}`}
                        className="transition-colors hover:bg-white/[0.04]"
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 align-top sm:px-6">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-strong bg-white/10 font-mono text-[11px] font-bold text-brand-strong">
                              {item.slotOrder}
                            </span>
                            <div>
                              <div className="font-semibold text-ink-primary">
                                {slotMeta.label}
                              </div>
                              <div className="font-mono text-[11px] text-ink-muted">
                                {slotMeta.timeRange}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <Link
                            to={`/places/${item.place.id}`}
                            className="font-heading font-semibold text-ink-primary transition-colors hover:text-brand-strong"
                          >
                            {item.place.name}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full border border-line-subtle bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-ink-secondary">
                              {categoryMeta.label}
                            </span>
                            {typeof item.place.avgRating === 'number' &&
                              Number.isFinite(item.place.avgRating) && (
                                <span className="inline-flex items-center gap-0.5 font-mono text-[11px] text-amber-300">
                                  <Star className="h-3 w-3 fill-amber-300" aria-hidden="true" />
                                  {item.place.avgRating.toFixed(1)}
                                </span>
                              )}
                          </div>
                        </td>
                        <td className="max-w-xs px-4 py-3.5 align-top">
                          <p className="line-clamp-2 text-xs text-ink-secondary">
                            {item.place.address}
                          </p>
                          {safeMapsUrl && (
                            <a
                              href={safeMapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-400/25"
                            >
                              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>Mở Google Maps</span>
                              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                            </a>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right align-top font-mono font-semibold text-ink-primary tabular-nums">
                          {formatVnd(item.estimatedCost)}
                        </td>
                        {activePlan.items.length > 1 && (
                          <td className="whitespace-nowrap px-4 py-3.5 text-right align-top sm:px-6">
                            <button
                              type="button"
                              onClick={() => handleRemoveStopFromTable(item.slotOrder)}
                              title={`Bỏ "${item.place.name}" khỏi lịch trình`}
                              aria-label={`Bỏ ${item.place.name} khỏi lịch trình`}
                              className="inline-flex items-center gap-1 rounded-lg border border-status-danger-border/50 bg-status-danger-bg/60 px-2.5 py-1 text-[11px] font-semibold text-status-danger transition hover:bg-status-danger-bg"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              <span>Xóa</span>
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-white/15 bg-white/[0.05]">
                    <td
                      colSpan={3}
                      className="px-4 py-3.5 text-xs font-semibold text-ink-primary sm:px-6"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span>Tổng cộng ({activePlan.items.length} chặng)</span>
                        {typeof activePlan.totalDistanceKm === 'number' && (
                          <span className="rounded-full border border-line-subtle bg-white/[0.06] px-2.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                            Tổng quãng đường: {activePlan.totalDistanceKm.toFixed(1)} km
                          </span>
                        )}
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            activePlan.overBudget
                              ? 'border-status-warning-border bg-status-warning-bg text-status-warning'
                              : 'border-status-verified-border bg-status-verified-bg text-status-verified'
                          }`}
                        >
                          {activePlan.overBudget
                            ? `Vượt ngân sách ${formatVnd(activePlan.overBudgetAmount ?? Math.max(0, activePlan.estimatedTotal - activePlan.totalBudget))}`
                            : `Trong ngân sách (${formatVnd(activePlan.totalBudget)})`}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-sm font-bold text-brand-strong tabular-nums">
                      {formatVnd(activePlan.estimatedTotal)}
                    </td>
                    {activePlan.items.length > 1 && <td className="px-4 py-3.5 sm:px-6" />}
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </div>
      ) : (
        /* Empty Initial State */
        <section
          aria-label="Hướng dẫn tạo lịch trình"
          className="flex flex-col items-center justify-center rounded-3xl border border-line-subtle bg-surface px-6 py-12 text-center shadow-mg-card backdrop-blur-2xl"
        >
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-line-subtle bg-white/[0.06] text-brand-strong">
            <CalendarRange className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="font-heading text-lg font-bold text-ink-primary">
            Sẵn sàng cho một ngày trọn vẹn tại Hà Nội?
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-ink-secondary">
            Chọn ngân sách, tâm trạng và số chặng ở bảng điều khiển phía trên, sau đó nhấn{' '}
            <strong className="text-brand-strong">&ldquo;Tạo lịch trình trọn ngày&rdquo;</strong>{' '}
            để MoodGo gợi ý lộ trình tối ưu theo thời tiết &amp; khoảng cách.
          </p>
        </section>
      )}

      {/* 3. MY SAVED DAY PLANS SECTION */}
      <section
        aria-label="Lịch trình đã lưu của tôi"
        className="space-y-4 rounded-3xl border border-line-subtle bg-surface p-5 shadow-mg-card backdrop-blur-2xl sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line-subtle bg-white/[0.06] text-brand-strong">
              <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-heading text-base font-bold text-ink-primary sm:text-lg">
                Lịch trình của tôi
              </h2>
              <p className="text-xs text-ink-muted">
                Quản lý, chỉnh sửa hoặc chia sẻ các lịch trình bạn đã lưu.
              </p>
            </div>
          </div>

          {isAuthenticated && myPlansQuery.data && (
            <span className="rounded-full border border-line-subtle bg-white/[0.06] px-3 py-1 font-mono text-xs font-semibold text-ink-secondary tabular-nums">
              {myPlansQuery.data.length} lịch trình
            </span>
          )}
        </div>

        {!isAuthenticated ? (
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-line-subtle bg-white/[0.04] p-4 sm:flex-row">
            <p className="text-sm text-ink-secondary">
              Đăng nhập để lưu lịch trình, đổi quán trực tiếp trên lịch đã lưu và tạo link chia sẻ công khai cho bạn bè.
            </p>
            <Link
              to="/login"
              className="btn-glass-accent inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl px-4 text-xs font-bold text-brand-strong"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Đăng nhập ngay</span>
            </Link>
          </div>
        ) : myPlansQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-32 animate-pulse rounded-2xl border border-line-subtle bg-white/[0.04]"
              />
            ))}
          </div>
        ) : myPlansQuery.isError ? (
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-status-danger-border bg-status-danger-bg p-4 text-xs text-status-danger sm:flex-row">
            <span>
              {extractApiErrorMessage(
                myPlansQuery.error,
                'Không thể tải danh sách lịch trình đã lưu.'
              )}
            </span>
            <button
              type="button"
              onClick={() => myPlansQuery.refetch()}
              className="btn-glass-light rounded-xl px-3 py-1.5 font-semibold text-ink-primary"
            >
              Thử lại
            </button>
          </div>
        ) : myPlansQuery.data && myPlansQuery.data.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {myPlansQuery.data.map((plan) => {
              const isCurrent = activePlan?.id === plan.id;
              const isLoadingThis = loadingSavedId === plan.id;
              const isConfirmingDelete = confirmDeleteId === plan.id;
              const isDeletingThis = deletingPlanId === plan.id;

              return (
                <article
                  key={plan.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-all ${
                    isCurrent
                      ? 'border-brand-primary/60 bg-white/[0.08]'
                      : 'border-line-subtle bg-white/[0.04] hover:border-line-strong'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        disabled={isLoadingThis}
                        onClick={() => handleLoadSavedPlan(plan)}
                        className="text-left font-heading text-sm font-bold text-ink-primary transition-colors hover:text-brand-strong"
                      >
                        {plan.title}
                      </button>
                      {isCurrent && (
                        <span className="shrink-0 rounded-full border border-brand-primary/40 bg-brand-primary/15 px-2 py-0.5 text-[10px] font-bold text-brand-strong">
                          Đang mở
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      <span className="font-mono font-semibold text-ink-secondary tabular-nums">
                        {formatShortVnd(plan.estimatedTotal)} / {formatShortVnd(plan.totalBudget)}
                      </span>
                      <span>·</span>
                      <span>{plan.items?.length ?? 0} chặng</span>
                      {plan.createdAt && (
                        <>
                          <span>·</span>
                          <span>{formatDateVi(plan.createdAt)}</span>
                        </>
                      )}
                    </div>

                    {plan.overBudget && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-status-warning-border bg-status-warning-bg px-2 py-0.5 text-[10px] font-semibold text-status-warning">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        Vượt ngân sách
                      </span>
                    )}
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-3">
                    <button
                      type="button"
                      disabled={isLoadingThis}
                      onClick={() => handleLoadSavedPlan(plan)}
                      className="btn-glass-light inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-ink-primary disabled:opacity-50"
                    >
                      {isLoadingThis ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <span>Mở sửa</span>
                      )}
                    </button>

                    {plan.shareSlug && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyShareLink(plan.shareSlug, plan.id)
                          }
                          aria-label={`Sao chép link chia sẻ ${plan.title}`}
                          className="btn-glass-light inline-flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-ink-secondary hover:text-ink-primary"
                        >
                          {copiedKey === plan.id ? (
                            <Check
                              className="h-3.5 w-3.5 text-status-success"
                              aria-hidden="true"
                            />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>Copy</span>
                        </button>

                        <Link
                          to={`/plans/${plan.shareSlug}`}
                          aria-label={`Mở trang công khai của ${plan.title}`}
                          className="btn-glass-light inline-flex min-h-[34px] items-center justify-center rounded-xl px-2.5 text-xs text-ink-secondary hover:text-ink-primary"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </>
                    )}

                    {isConfirmingDelete ? (
                      <button
                        type="button"
                        disabled={isDeletingThis}
                        onClick={() => handleDeleteSavedPlan(plan.id)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-status-danger-border bg-status-danger-bg px-2.5 text-xs font-bold text-status-danger"
                      >
                        {isDeletingThis ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <span>Xác nhận xóa</span>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(plan.id)}
                        aria-label={`Xóa lịch trình ${plan.title}`}
                        className="btn-glass-light inline-flex min-h-[34px] items-center justify-center rounded-xl px-2.5 text-xs text-ink-muted hover:text-status-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-line-subtle bg-white/[0.03] px-4 py-6 text-center text-sm text-ink-muted">
            Bạn chưa lưu lịch trình nào. Tạo lịch trình ở trên và bấm{' '}
            <strong className="text-ink-primary">&ldquo;Lưu lịch trình&rdquo;</strong> để lưu lại nhé!
          </div>
        )}
      </section>
    </div>
  );
}
