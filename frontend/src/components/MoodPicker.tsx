import {
  Coffee,
  Flame,
  Heart,
  Laptop,
  Leaf,
  Smile,
  Users,
} from 'lucide-react';
import { MOOD_OPTIONS, MoodId } from '../data/samplePlaces';

interface MoodPickerProps {
  selectedMood: MoodId | null;
  onSelectMood: (mood: MoodId | null) => void;
  disabled?: boolean;
}

const MOOD_ICONS: Record<MoodId, typeof Coffee> = {
  relax: Coffee,
  energize: Flame,
  date: Heart,
  hangout: Users,
  deadline: Laptop,
  healing: Leaf,
  casual: Smile,
};

export function MoodPicker({
  selectedMood,
  onSelectMood,
  disabled = false,
}: MoodPickerProps) {
  return (
    <section aria-label="Chọn tâm trạng hiện tại" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-[15px] font-semibold text-ink-primary sm:text-base">
          Tâm trạng hôm nay của bạn
        </h2>
        {selectedMood && (
          <button
            type="button"
            onClick={() => onSelectMood(null)}
            disabled={disabled}
            className="text-xs font-semibold text-brand-strong hover:underline disabled:cursor-not-allowed disabled:opacity-50"
          >
            Bỏ chọn
          </button>
        )}
      </div>

      <div className="relative">
        <div
          role="group"
          aria-label="7 tâm trạng gợi ý"
          className="no-scrollbar flex gap-2 overflow-x-auto pb-1 pr-6 sm:flex-wrap sm:overflow-visible sm:pr-0"
        >
          {MOOD_OPTIONS.map((mood) => {
            const Icon = MOOD_ICONS[mood.id];
            const isSelected = selectedMood === mood.id;

            return (
              <button
                key={mood.id}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                onClick={() => onSelectMood(isSelected ? null : mood.id)}
                className={`theme-transition inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] font-medium transition-transform duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm ${
                  isSelected
                    ? 'border-brand-strong bg-brand-strong text-white shadow-mg-sm'
                    : 'border-line-subtle bg-surface text-ink-primary shadow-mg-sm hover:border-line-strong hover:bg-subtle'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{mood.label}</span>
              </button>
            );
          })}
        </div>
        {/* Subtle right fade-edge on mobile */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[var(--bg-canvas)] to-transparent sm:hidden"
        />
      </div>
    </section>
  );
}
