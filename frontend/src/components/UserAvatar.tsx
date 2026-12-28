import { useEffect, useState } from 'react';
import { resolveMediaUrl } from '../api/media';
import { getUserInitials } from '../utils/accessLog';

interface UserAvatarProps {
  fullName?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  highlightAdmin?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-10 w-10 text-xs',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-24 w-24 text-2xl sm:h-28 sm:w-28 sm:text-3xl',
};

export function UserAvatar({
  fullName,
  email,
  avatarUrl,
  size = 'sm',
  highlightAdmin = false,
  className = '',
}: UserAvatarProps) {
  const resolvedUrl = resolveMediaUrl(avatarUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl]);

  const initials = getUserInitials(fullName ?? '', email ?? '');
  const sizeClass = SIZE_CLASSES[size];

  const fallbackTone = highlightAdmin
    ? 'border-brand-primary/50 bg-brand-primary/20 text-brand-strong'
    : 'border-line-subtle bg-white/[0.1] text-ink-primary';

  if (resolvedUrl && !imgFailed) {
    return (
      <span
        className={`relative inline-flex shrink-0 overflow-hidden rounded-full border ${
          highlightAdmin ? 'border-brand-primary/60' : 'border-white/25'
        } bg-subtle ${sizeClass} ${className}`}
      >
        <img
          src={resolvedUrl}
          alt={fullName?.trim() ? `Ảnh đại diện của ${fullName.trim()}` : 'Ảnh đại diện'}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-heading font-bold select-none ${fallbackTone} ${sizeClass} ${className}`}
    >
      {initials}
    </span>
  );
}
