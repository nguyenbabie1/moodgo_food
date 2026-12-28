export function getUserInitials(fullName: string, email: string): string {
  const trimmed = fullName.trim();
  if (trimmed.length > 0) {
    const words = trimmed.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
    }
    return trimmed.slice(0, 2).toUpperCase();
  }
  const prefix = email.trim().split('@')[0] ?? '';
  return (prefix.slice(0, 2) || 'U').toUpperCase();
}

export function formatViDateTime(isoString?: string | null, emptyFallback = '—'): string {
  if (!isoString) return emptyFallback;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  const parts = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';

  return `${pick('day')}/${pick('month')}/${pick('year')} ${pick('hour')}:${pick('minute')}`;
}

export function formatViDate(isoString?: string | null, emptyFallback = '—'): string {
  if (!isoString) return emptyFallback;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  const parts = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);

  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';

  return `${pick('day')}/${pick('month')}/${pick('year')}`;
}

export interface AccessLogActionMeta {
  label: string;
  badgeClass: string;
}

export function getAccessLogActionMeta(action: string): AccessLogActionMeta {
  const normalized = (action || '').trim().toUpperCase();

  if (normalized === 'LOGIN_SUCCESS' || normalized === 'LOGIN') {
    return {
      label: 'Đăng nhập thành công',
      badgeClass:
        'border-status-verified-border bg-status-verified-bg text-status-verified',
    };
  }

  if (normalized === 'LOGIN_FAILED' || normalized === 'LOGIN_FAILURE') {
    return {
      label: 'Đăng nhập thất bại',
      badgeClass:
        'border-status-danger-border bg-status-danger-bg text-status-danger',
    };
  }

  if (normalized === 'REGISTER' || normalized === 'REGISTER_SUCCESS') {
    return {
      label: 'Đăng ký tài khoản',
      badgeClass:
        'border-status-info-border bg-status-info-bg text-status-info',
    };
  }

  if (
    normalized === 'PROFILE_UPDATE' ||
    normalized === 'UPDATE_PROFILE' ||
    normalized === 'PROFILE_UPDATED'
  ) {
    return {
      label: 'Cập nhật hồ sơ',
      badgeClass:
        'border-status-warning-border bg-status-warning-bg text-brand-strong',
    };
  }

  if (normalized === 'LOGOUT') {
    return {
      label: 'Đăng xuất',
      badgeClass:
        'border-line-subtle bg-white/[0.08] text-ink-secondary',
    };
  }

  return {
    label: action || 'Hoạt động khác',
    badgeClass: 'border-line-subtle bg-white/[0.08] text-ink-secondary',
  };
}
