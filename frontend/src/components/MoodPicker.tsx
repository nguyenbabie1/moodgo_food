import { m } from 'framer-motion';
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
    <section aria-label="Chọn tâm trạng hiện tại" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
          Tâm trạng hôm nay
        </h2>
        {selectedMood && (
          <m.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => onSelectMood(null)}
            disabled={disabled}
            className="text-xs font-medium text-brand-strong transition-opacity hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Bỏ chọn
          </m.button>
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
              <m.button
                key={mood.id}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                whileTap={disabled ? undefined : { scale: 0.97 }}
                onClick={() => onSelectMood(isSelected ? null : mood.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] disabled:cursor-not-allowed disabled:opacity-50 ${
                  isSelected
                    ? 'btn-glass-accent font-semibold'
                    : 'btn-glass-light font-medium text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Icon
                  className="h-3.5 w-3.5 shrink-0 opacity-85"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>{mood.label}</span>
              </m.button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
