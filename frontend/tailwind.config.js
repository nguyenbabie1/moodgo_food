/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        heading: [
          'Plus Jakarta Sans',
          'Be Vietnam Pro',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
        sans: [
          'Be Vietnam Pro',
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        subtle: 'var(--bg-subtle)',
        brand: {
          primary: 'var(--brand-primary)',
          strong: 'var(--brand-primary-strong)',
          accent: 'var(--brand-accent)',
        },
        ink: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
        },
        line: {
          subtle: 'var(--border-subtle)',
          strong: 'var(--border-strong)',
        },
        status: {
          success: 'var(--status-success)',
          'success-bg': 'var(--status-success-bg)',
          'success-border': 'var(--status-success-border)',
          verified: 'var(--status-verified)',
          'verified-bg': 'var(--status-verified-bg)',
          'verified-border': 'var(--status-verified-border)',
          warning: 'var(--status-warning)',
          'warning-bg': 'var(--status-warning-bg)',
          'warning-border': 'var(--status-warning-border)',
          danger: 'var(--status-danger)',
          'danger-bg': 'var(--status-danger-bg)',
          'danger-border': 'var(--status-danger-border)',
          info: 'var(--status-info)',
          'info-bg': 'var(--status-info-bg)',
          'info-border': 'var(--status-info-border)',
        },
      },
      boxShadow: {
        'mg-sm': 'var(--shadow-sm)',
        'mg-card': 'var(--shadow-card)',
        'mg-float': 'var(--shadow-float)',
      },
    },
  },
  plugins: [],
};
