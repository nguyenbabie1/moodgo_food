import { ChangeEvent, FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { m } from 'framer-motion';
import {
  BadgeCheck,
  Camera,
  ExternalLink,
  Loader2,
  MessageSquare,
  Send,
  Star,
  Trash2,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import { resolveMediaUrl, uploadMediaApi } from '../api/media';
import {
  deletePlaceReviewApi,
  getPlaceReviewsApi,
  upsertPlaceReviewApi,
} from '../api/reviews';
import { useAuth } from '../context/AuthContext';
import { formatVnd } from '../data/samplePlaces';
import { sanitizeExternalUrl } from '../utils/url';
import { UserAvatar } from './UserAvatar';

interface PlaceReviewsSectionProps {
  placeId: string;
  placeName: string;
  fallbackGoogleMapsUrl?: string | null;
}

type ReviewTab = 'moodgo' | 'google';

export function PlaceReviewsSection({
  placeId,
  placeName,
  fallbackGoogleMapsUrl,
}: PlaceReviewsSectionProps) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<ReviewTab>('moodgo');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [actualSpentInput, setActualSpentInput] = useState('');
  const [receiptImageKey, setReceiptImageKey] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [formFeedback, setFormFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const reviewsQuery = useQuery({
    queryKey: ['place-reviews', placeId],
    queryFn: () => getPlaceReviewsApi(placeId),
    enabled: Boolean(placeId),
    staleTime: 60 * 1000,
    retry: 1,
  });

  const submitMutation = useMutation({
    mutationFn: () => {
      const parsedSpent = actualSpentInput.trim()
        ? Math.max(0, Number.parseInt(actualSpentInput.replace(/[^\d]/g, ''), 10) || 0)
        : undefined;
      return upsertPlaceReviewApi(placeId, {
        rating,
        comment: comment.trim() || undefined,
        actualSpent: parsedSpent,
        receiptImageKey: receiptImageKey ?? undefined,
      });
    },
    onSuccess: () => {
      setComment('');
      setActualSpentInput('');
      setReceiptImageKey(null);
      setFormFeedback({
        type: 'success',
        text: 'Cảm ơn bạn đã gửi đánh giá! Điểm trung bình quán đã được cập nhật.',
      });
      void queryClient.invalidateQueries({ queryKey: ['place-reviews', placeId] });
      void queryClient.invalidateQueries({ queryKey: ['place', placeId] });
    },
    onError: (err) => {
      setFormFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Không thể gửi đánh giá lúc này.'),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (reviewId: string) => deletePlaceReviewApi(placeId, reviewId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['place-reviews', placeId] });
      void queryClient.invalidateQueries({ queryKey: ['place', placeId] });
    },
  });

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setFormFeedback(null);
    try {
      const uploaded = await uploadMediaApi(file);
      setReceiptImageKey(uploaded.url);
    } catch (err) {
      setFormFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Tải ảnh thất bại. Chỉ hỗ trợ JPG/PNG/WebP tối đa 5MB.'),
      });
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);
    submitMutation.mutate();
  };

  const bundle = reviewsQuery.data;
  const moodgoReviews = bundle?.moodgoReviews ?? [];
  const googleReviews = bundle?.googleReviews ?? [];
  const safeGoogleWriteUrl = sanitizeExternalUrl(
    bundle?.googleWriteReviewUrl ?? fallbackGoogleMapsUrl ?? null
  );
  const displayStars = hoverRating ?? rating;

  return (
    <section
      aria-label="Đánh giá cộng đồng và Google Maps"
      className="rounded-3xl border border-line-subtle bg-surface p-5 text-ink-primary shadow-mg-card backdrop-blur-2xl sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-ink-primary">
            <MessageSquare className="h-5 w-5 text-brand-strong" />
            <span>Đánh giá về {placeName}</span>
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Đánh giá trực tiếp trên MoodGo hoặc xem đánh giá thực tế từ Google Maps
          </p>
        </div>

        {safeGoogleWriteUrl && (
          <m.a
            href={safeGoogleWriteUrl}
            target="_blank"
            rel="noopener noreferrer"
            whileTap={{ scale: 0.96 }}
            className="btn-glass-light inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-brand-strong hover:text-ink-primary"
          >
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>Viết đánh giá trên Google Maps</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </m.a>
        )}
      </div>

      {/* Direct Review Composer */}
      <div className="mt-5 rounded-2xl border border-white/10 bg-white/5 p-4">
        {isAuthenticated ? (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Chấm điểm của bạn
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(null)}
                    onClick={() => setRating(star)}
                    aria-label={`Chấm ${star} sao`}
                    className="p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-6 w-6 ${
                        star <= displayStars
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-white/25'
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-1.5 text-sm font-semibold text-amber-300">
                  {displayStars}/5
                </span>
              </div>
            </div>

            <textarea
              rows={3}
              maxLength={1000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Chia sẻ trải nghiệm thật của bạn về đồ ăn, đồ uống, không gian hoặc phục vụ..."
              className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-strong focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Wallet className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={actualSpentInput}
                    onChange={(e) => setActualSpentInput(e.target.value)}
                    placeholder="Chi phí/người (VNĐ)"
                    className="w-44 rounded-xl border border-white/15 bg-white/5 py-2 pl-8 pr-3 text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand-strong focus:outline-none"
                  />
                </div>

                <label className="btn-glass-light inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-ink-secondary hover:text-ink-primary">
                  {isUploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  <span>{receiptImageKey ? 'Đã đính kèm ảnh' : 'Thêm ảnh thực tế'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageUpload}
                    className="hidden"
                    disabled={isUploading}
                  />
                </label>
              </div>

              <m.button
                type="submit"
                whileTap={{ scale: 0.96 }}
                disabled={submitMutation.isPending || isUploading}
                className="btn-glass-accent inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold disabled:opacity-60"
              >
                {submitMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Gửi đánh giá</span>
              </m.button>
            </div>

            {receiptImageKey && (
              <div className="flex items-center gap-3 pt-1">
                <img
                  src={resolveMediaUrl(receiptImageKey) ?? undefined}
                  alt="Ảnh đính kèm đánh giá"
                  className="h-14 w-14 rounded-lg object-cover border border-white/15"
                />
                <button
                  type="button"
                  onClick={() => setReceiptImageKey(null)}
                  className="text-xs text-rose-300 hover:underline"
                >
                  Xóa ảnh
                </button>
              </div>
            )}

            {formFeedback && (
              <p
                className={`text-xs ${
                  formFeedback.type === 'success' ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {formFeedback.text}
              </p>
            )}
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ink-secondary">
              Đăng nhập tài khoản MoodGo để viết đánh giá trực tiếp và chia sẻ ảnh thực tế của quán.
            </p>
            <Link
              to="/login"
              className="btn-glass-accent inline-flex min-h-[34px] items-center rounded-xl px-3.5 text-xs font-semibold"
            >
              Đăng nhập để đánh giá
            </Link>
          </div>
        )}
      </div>

      {/* Tabs: MoodGo vs Google Maps Reviews */}
      <div className="mt-5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('moodgo')}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
            activeTab === 'moodgo'
              ? 'btn-glass-accent'
              : 'btn-glass-light text-ink-secondary hover:text-ink-primary'
          }`}
        >
          Cộng đồng MoodGo ({moodgoReviews.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('google')}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
            activeTab === 'google'
              ? 'btn-glass-accent'
              : 'btn-glass-light text-ink-secondary hover:text-ink-primary'
          }`}
        >
          Đánh giá từ Google Maps ({googleReviews.length})
        </button>
      </div>

      {/* Reviews List */}
      <div className="mt-4 space-y-3">
        {reviewsQuery.isLoading ? (
          <div className="flex items-center gap-2 py-6 text-xs text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Đang tải đánh giá...</span>
          </div>
        ) : activeTab === 'moodgo' ? (
          moodgoReviews.length === 0 ? (
            <p className="rounded-2xl border border-white/10 bg-white/5 px-4 py-5 text-center text-xs text-ink-muted">
              Chưa có đánh giá nào trên MoodGo cho quán này. Hãy là người đầu tiên chia sẻ trải nghiệm!
            </p>
          ) : (
            moodgoReviews.map((item) => {
              const photoUrl = resolveMediaUrl(item.receiptImageKey);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar
                        fullName={item.authorName}
                        avatarUrl={item.authorAvatarUrl}
                        size="sm"
                      />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-ink-primary">
                            {item.authorName}
                          </span>
                          {item.verifiedVisit && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                              <BadgeCheck className="h-3 w-3" />
                              Có ảnh thật
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-muted">
                          <span className="inline-flex items-center gap-0.5 text-amber-300 font-semibold">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {item.rating}/5
                          </span>
                          <span>·</span>
                          <span>
                            {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                          </span>
                          {typeof item.actualSpent === 'number' && item.actualSpent > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-emerald-300">
                                Đã chi {formatVnd(item.actualSpent)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {item.canDelete && (
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(item.id)}
                        disabled={deleteMutation.isPending}
                        aria-label="Xóa đánh giá"
                        className="rounded-lg p-1.5 text-ink-muted hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {item.comment && (
                    <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
                      {item.comment}
                    </p>
                  )}

                  {photoUrl && (
                    <img
                      src={photoUrl}
                      alt={`Ảnh đánh giá từ ${item.authorName}`}
                      loading="lazy"
                      className="mt-3 max-h-48 rounded-xl border border-white/10 object-cover"
                    />
                  )}
                </div>
              );
            })
          )
        ) : googleReviews.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-5 text-center text-xs text-ink-muted">
            <p>Chưa có đánh giá đồng bộ từ Google Maps cho địa điểm này.</p>
            {safeGoogleWriteUrl && (
              <a
                href={safeGoogleWriteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 font-medium text-amber-300 hover:underline"
              >
                <span>Xem & viết đánh giá trực tiếp trên Google Maps</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        ) : (
          <>
            {googleReviews.map((rev, idx) => {
              const safeAuthorUri = sanitizeExternalUrl(rev.authorUri);
              return (
                <div
                  key={`${rev.authorName}-${idx}`}
                  className="rounded-2xl border border-white/10 bg-white/5 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar
                        fullName={rev.authorName}
                        avatarUrl={rev.authorAvatarUrl}
                        size="sm"
                      />
                      <div>
                        <div className="flex items-center gap-1.5">
                          {safeAuthorUri ? (
                            <a
                              href={safeAuthorUri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-semibold text-ink-primary hover:underline"
                            >
                              {rev.authorName}
                            </a>
                          ) : (
                            <span className="text-sm font-semibold text-ink-primary">
                              {rev.authorName}
                            </span>
                          )}
                          <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-200">
                            Google Maps
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-muted">
                          <span className="inline-flex items-center gap-0.5 font-semibold text-amber-300">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {rev.rating}/5
                          </span>
                          {rev.relativeTime && (
                            <>
                              <span>·</span>
                              <span>{rev.relativeTime}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  {rev.text && (
                    <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
                      {rev.text}
                    </p>
                  )}
                </div>
              );
            })}
            <p className="pt-1 text-right text-[11px] text-ink-muted">
              Nguồn đánh giá: Google Maps
            </p>
          </>
        )}
      </div>
    </section>
  );
}
