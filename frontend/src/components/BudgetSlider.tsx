import { Wallet } from 'lucide-react';

interface BudgetSliderProps {
  value: number;
  onChange: (nextValue: number) => void;
  disabled?: boolean;
}

const MIN_BUDGET = 30000;
const MAX_BUDGET = 600000;
const STEP_BUDGET = 10000;

const BUDGET_PRESETS = [
  { label: '50k', value: 50000 },
  { label: '150k', value: 150000 },
  { label: '300k', value: 300000 },
  { label: '500k+', value: 600000 },
];

export function BudgetSlider({
  value,
  onChange,
  disabled = false,
}: BudgetSliderProps) {
  const percent = Math.min(
    100,
    Math.max(0, ((value - MIN_BUDGET) / (MAX_BUDGET - MIN_BUDGET)) * 100)
  );

  const formattedValue =
    value >= MAX_BUDGET
      ? '500.000đ+'
      : `${value.toLocaleString('vi-VN')}đ`;

  return (
    <section
      aria-label="Lọc theo ngân sách mỗi người"
      className="theme-transition rounded-2xl border border-line-subtle bg-surface p-4 shadow-mg-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="moodgo-budget-slider"
          className="flex items-center gap-1.5 text-sm font-semibold text-ink-primary"
        >
          <Wallet className="h-4 w-4 text-brand-strong" aria-hidden="true" />
          Ngân sách / người
        </label>
        <span className="rounded-lg bg-subtle px-2.5 py-1 font-mono text-sm font-semibold text-brand-strong tabular-nums">
          {formattedValue}
        </span>
      </div>

      {/* Range Slider */}
      <div className="relative mt-1 flex items-center">
        <input
          id="moodgo-budget-slider"
          type="range"
          min={MIN_BUDGET}
          max={MAX_BUDGET}
          step={STEP_BUDGET}
          value={value}
          disabled={disabled}
          aria-valuetext={formattedValue}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{
            background: `linear-gradient(to right, var(--brand-primary-strong) 0%, var(--brand-primary-strong) ${percent}%, var(--border-subtle) ${percent}%, var(--border-subtle) 100%)`,
            backgroundSize: '100% 6px',
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'center',
          }}
          className="moodgo-slider disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      {/* 4 Quick Presets */}
      <div className="mt-1 grid grid-cols-4 gap-2" role="group" aria-label="Mức ngân sách nhanh">
        {BUDGET_PRESETS.map((preset) => {
          const isActive =
            preset.value === MAX_BUDGET
              ? value >= 500000
              : value === preset.value;

          return (
            <button
              key={preset.label}
              type="button"
              disabled={disabled}
              aria-pressed={isActive}
              onClick={() => onChange(preset.value)}
              className={`min-h-[44px] rounded-full border font-mono text-xs font-semibold tabular-nums transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
                isActive
                  ? 'border-brand-strong bg-brand-strong text-white shadow-mg-sm'
                  : 'border-line-subtle bg-subtle/70 text-ink-secondary hover:border-line-strong hover:text-ink-primary'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
