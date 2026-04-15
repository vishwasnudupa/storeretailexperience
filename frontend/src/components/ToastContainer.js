'use client';

const ICONS = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
const COLORS = {
  success: 'rgba(0,212,170,0.15)',
  error:   'rgba(255,107,107,0.15)',
  info:    'rgba(108,71,255,0.15)',
  warning: 'rgba(255,182,39,0.15)',
};

export default function ToastContainer({ toasts }) {
  return (
    <div className="toast-container" role="region" aria-label="Notifications" aria-live="polite">
      {toasts.map(t => (
        <div
          key={t.id}
          className="toast"
          role="alert"
          style={{ background: COLORS[t.type] || COLORS.info, borderColor: 'var(--border-strong)' }}
        >
          <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>{ICONS[t.type]}</span>
          <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: 1.4 }}>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
