'use client';

const FEATURES = [
  { icon: '⚡', label: 'Real-Time Inventory via Apigee' },
  { icon: '🌐', label: 'Cloud CDN — Global Edge Caching' },
  { icon: '📦', label: 'Same-Day In-Store Pickup' },
  { icon: '💰', label: 'Unified Pricing Across Channels' },
  { icon: '🔒', label: 'Enterprise-Grade Security' },
  { icon: '🎯', label: 'AI-Powered Demand Forecasting' },
  { icon: '🚚', label: 'Free Shipping over $50' },
];

export default function FeatureStrip() {
  return (
    <div className="feature-strip" aria-label="Platform features">
      <div className="container feature-strip__inner">
        {FEATURES.map(f => (
          <div key={f.label} className="feature-strip__item">
            <span className="feature-strip__icon" aria-hidden="true">{f.icon}</span>
            <span>{f.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
