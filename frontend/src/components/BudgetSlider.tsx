import { m } from 'framer-motion';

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
      className="space-y-2"
    >
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="moodgo-budget-slider"
          className="font-heading text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted"
        >
          Ngân sách / người
        </label>
        <span className="font-mono text-sm font-semibold text-ink-primary tabular-nums">
          {formattedValue}
        </span>
      </div>

      {/* Apple-slim Custom 4px Track + Interactive Range Input */}
      <div className="relative flex h-9 items-center">
        <div
          aria-hidden="true"
          className="pointer-events-none relative h-1.5 w-full overflow-hidden rounded-full bg-white/15"
        >
          <m.div
            className="h-full rounded-full bg-brand-primary"
            initial={false}
            animate={{ width: `${percent}%` }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
          />
        </div>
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
          className="moodgo-slider absolute inset-0 m-0 h-full w-full bg-transparent disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      {/* 4 Translucent Glass Presets with Spring Indicator */}
      <div
        className="grid grid-cols-4 gap-1.5"
        role="group"
        aria-label="Mức ngân sách nhanh"
      >
        {BUDGET_PRESETS.map((preset) => {
          const isActive =
            preset.value === MAX_BUDGET
              ? value >= 500000
              : value === preset.value;

          return (
            <m.button
              key={preset.label}
              type="button"
              disabled={disabled}
              aria-pressed={isActive}
              whileTap={disabled ? undefined : { scale: 0.96 }}
              onClick={() => onChange(preset.value)}
              className={`relative min-h-[36px] rounded-full font-mono text-xs tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                isActive
                  ? 'font-semibold text-brand-strong'
                  : 'btn-glass-light font-medium text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {isActive && (
                <m.span
                  layoutId="budget-preset-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="btn-glass-accent absolute inset-0 -z-10 rounded-full"
                />
              )}
              <span className="relative z-10">{preset.label}</span>
            </m.button>
          );
        })}
      </div>
    </section>
  );
}
