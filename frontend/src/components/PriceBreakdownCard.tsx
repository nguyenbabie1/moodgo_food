import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  Edit3,
  Receipt,
  ThumbsUp,
} from 'lucide-react';
import {
  formatVnd,
  getEstimatedPerPerson,
  PriceBreakdown,
} from '../data/samplePlaces';

interface PriceBreakdownCardProps {
  price: PriceBreakdown;
  placeName: string;
}

export function PriceBreakdownCard({
  price,
  placeName,
}: PriceBreakdownCardProps) {
  const [confirmCount, setConfirmCount] = useState(price.verifiedConfirmCount);
  const [hasConfirmed, setHasConfirmed] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [reportNote, setReportNote] = useState('');
  const [reportSubmitted, setReportSubmitted] = useState(false);

  const estimatedTotal = getEstimatedPerPerson(price);
  const isStale = price.priceUpdatedDaysAgo > 30;

  const parkingLabel =
    price.parkingFeeMin === 0 && price.parkingFeeMax === 0
      ? 'Miễn phí'
      : price.parkingFeeMin === price.parkingFeeMax
      ? formatVnd(price.parkingFeeMax)
      : `${formatVnd(price.parkingFeeMin)} – ${formatVnd(price.parkingFeeMax)}`;

  const spendLabel = `${formatVnd(price.avgSpendMin)} – ${formatVnd(price.avgSpendMax)}`;

  const handleConfirm = () => {
    if (hasConfirmed) return;
    setConfirmCount((prev) => prev + 1);
    setHasConfirmed(true);
  };

  const handleSubmitReport = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!reportNote.trim()) return;
    setReportSubmitted(true);
    setIsReporting(false);
    setReportNote('');
  };

  return (
    <section
      aria-label={`Bảng bóc tách chi phí tại ${placeName}`}
      className="theme-transition rounded-2xl border border-line-subtle bg-surface p-5 shadow-mg-card"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
          <Receipt className="h-5 w-5 text-brand-strong" aria-hidden="true" />
          Bóc tách chi phí minh bạch
        </h2>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
            isStale
              ? 'border-status-warning-border bg-status-warning-bg text-status-warning'
              : 'border-status-verified-border bg-status-verified-bg text-status-verified'
          }`}
        >
          {isStale ? (
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Cập nhật {price.priceUpdatedDaysAgo} ngày trước
        </span>
      </div>

      {/* 2-Column Price Table */}
      <dl className="divide-y divide-line-subtle text-sm">
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-ink-secondary">Vé vào cổng</dt>
          <dd className="font-mono font-semibold text-ink-primary tabular-nums">
            {formatVnd(price.entranceFee)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-ink-secondary">Phí gửi xe</dt>
          <dd className="font-mono font-semibold text-ink-primary tabular-nums">
            {parkingLabel}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-ink-secondary">Ăn / uống trung bình</dt>
          <dd className="font-mono font-semibold text-ink-primary tabular-nums">
            {spendLabel}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="flex items-center gap-1.5 text-ink-secondary">
            <span>Phụ thu cuối tuần / lễ</span>
            {price.weekendSurcharge > 0 && (
              <AlertTriangle
                className="h-4 w-4 text-status-warning"
                aria-label="Có phụ thu cuối tuần"
              />
            )}
          </dt>
          <dd
            className={`font-mono font-semibold tabular-nums ${
              price.weekendSurcharge > 0
                ? 'text-status-warning'
                : 'text-status-success'
            }`}
          >
            {price.weekendSurcharge > 0
              ? `+${formatVnd(price.weekendSurcharge)}`
              : 'Không có'}
          </dd>
        </div>

        {/* Highlighted Total Row */}
        <div className="mt-1 flex items-center justify-between gap-4 rounded-xl bg-subtle px-3.5 py-3">
          <dt className="font-heading text-sm font-bold text-ink-primary sm:text-base">
            Tổng ước tính / người
          </dt>
          <dd className="font-mono text-base font-semibold text-brand-strong tabular-nums sm:text-lg">
            ~{formatVnd(estimatedTotal)}
          </dd>
        </div>
      </dl>

      {/* Interactive Community Price Verification */}
      <div className="mt-4 flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={hasConfirmed}
          className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] sm:text-sm ${
            hasConfirmed
              ? 'border-status-verified-border bg-status-verified-bg text-status-verified cursor-default'
              : 'border-line-subtle bg-surface text-ink-primary hover:border-line-strong hover:bg-subtle'
          }`}
        >
          {hasConfirmed ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ThumbsUp className="h-4 w-4 text-brand-strong" aria-hidden="true" />
          )}
          <span>
            {hasConfirmed ? 'Đã xác nhận giá đúng' : 'Giá vẫn đúng'} (
            <span className="font-mono tabular-nums">{confirmCount}</span>)
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setIsReporting((prev) => !prev);
            setReportSubmitted(false);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-line-subtle bg-surface px-3.5 text-xs font-semibold text-ink-secondary transition-all duration-150 hover:border-line-strong hover:bg-subtle hover:text-ink-primary active:scale-[0.98] sm:text-sm"
        >
          <Edit3 className="h-4 w-4" aria-hidden="true" />
          <span>Cập nhật giá</span>
        </button>
      </div>

      {/* Inline Price Update Form */}
      {isReporting && (
        <form
          onSubmit={handleSubmitReport}
          className="mt-3 space-y-2.5 rounded-xl border border-line-subtle bg-canvas p-3"
        >
          <label
            htmlFor="price-update-note"
            className="block text-xs font-semibold text-ink-primary"
          >
            Góp ý giá mới nhất bạn vừa trải nghiệm:
          </label>
          <input
            id="price-update-note"
            type="text"
            value={reportNote}
            onChange={(e) => setReportNote(e.target.value)}
            placeholder="Ví dụ: Gửi xe tăng lên 10k, đồ uống từ 60k..."
            className="min-h-[44px] w-full rounded-xl border border-line-subtle bg-surface px-3 text-sm text-ink-primary placeholder:text-ink-muted"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsReporting(false)}
              className="min-h-[40px] rounded-xl px-3 text-xs font-semibold text-ink-secondary hover:bg-subtle"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!reportNote.trim()}
              className="min-h-[40px] rounded-xl bg-brand-strong px-4 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Gửi cập nhật
            </button>
          </div>
        </form>
      )}

      {reportSubmitted && (
        <p
          role="status"
          className="mt-3 flex items-center gap-1.5 rounded-xl border border-status-verified-border bg-status-verified-bg px-3 py-2 text-xs font-medium text-status-verified"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          Cảm ơn bạn! Đóng góp cập nhật giá đã được ghi nhận để xác minh.
        </p>
      )}
    </section>
  );
}
