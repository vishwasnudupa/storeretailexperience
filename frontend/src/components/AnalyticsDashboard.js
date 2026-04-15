'use client';
import { useState, useEffect } from 'react';

const METRICS = [
  { icon: '💰', label: 'Gross Revenue Today',     value: '$1,284,620', change: '+12.4%', trend: 'up',   iconClass: 'metric-tile__icon--purple' },
  { icon: '🛒', label: 'Orders (Last 24h)',        value: '8,342',      change: '+8.1%',  trend: 'up',   iconClass: 'metric-tile__icon--teal'   },
  { icon: '📦', label: 'Low Stock SKUs',           value: '127',        change: '-3.2%',  trend: 'up',   iconClass: 'metric-tile__icon--gold'   },
  { icon: '🔄', label: 'Avg. Inventory Turnover', value: '4.8x',       change: '+0.6x',  trend: 'up',   iconClass: 'metric-tile__icon--purple' },
  { icon: '🌐', label: 'Online Revenue Share',     value: '58.3%',      change: '+2.1%',  trend: 'up',   iconClass: 'metric-tile__icon--teal'   },
  { icon: '🏪', label: 'In-Store Revenue Share',   value: '41.7%',      change: '-2.1%',  trend: 'down', iconClass: 'metric-tile__icon--red'    },
  { icon: '🎯', label: 'Promotion Redemptions',    value: '14,220',     change: '+31%',   trend: 'up',   iconClass: 'metric-tile__icon--gold'   },
  { icon: '⚡', label: 'API Throughput (req/s)',   value: '42,000',     change: '+5.8%',  trend: 'up',   iconClass: 'metric-tile__icon--purple' },
];

const CHANNEL_BREAKDOWN = [
  { channel: 'Online (Direct)', pct: 48, color: 'var(--brand-primary)', revenue: '$618,537' },
  { channel: 'Curbside Pickup', pct: 18, color: 'var(--brand-accent)',  revenue: '$231,231' },
  { channel: 'In-Store POS',    pct: 34, color: 'var(--brand-gold)',    revenue: '$434,852' },
];

const TOP_PRODUCTS = [
  { name: 'AeroMax Pro Sneakers', units: 1243, revenue: '$185,416', trend: '↑' },
  { name: 'Chronos Elite Watch',  units: 892,  revenue: '$445,108', trend: '↑' },
  { name: 'Urban Shield Jacket',  units: 741,  revenue: '$243,889', trend: '↑' },
  { name: 'Velocity Sunglasses',  units: 689,  revenue: '$88,931',  trend: '↓' },
  { name: 'Geometric Graphic Tee',units: 3102, revenue: '$120,978', trend: '↑' },
];

export default function AnalyticsDashboard() {
  const [barWidths, setBarWidths] = useState(CHANNEL_BREAKDOWN.map(() => 0));

  useEffect(() => {
    // Animate bars after mount
    const timer = setTimeout(() => setBarWidths(CHANNEL_BREAKDOWN.map(c => c.pct)), 400);
    return () => clearTimeout(timer);
  }, []);

  return (
    <section id="analytics" className="section" aria-labelledby="analytics-heading" style={{ background: 'var(--bg-card)', borderTop: '1px solid var(--border-subtle)', borderBottom: '1px solid var(--border-subtle)' }}>
      <div className="container">
        <div className="section__header">
          <span className="section__eyebrow">📊 BigQuery Analytics</span>
          <h2 id="analytics-heading" className="section__title">Supply Chain Dashboard</h2>
          <p className="section__subtitle">
            Real-time insights from streaming sales data into BigQuery. Updated every 30 seconds.
          </p>
        </div>

        {/* KPI Tiles */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem', marginBottom: '3rem' }}>
          {METRICS.map(m => (
            <div key={m.label} className="metric-tile">
              <div className={`metric-tile__icon ${m.iconClass}`}>{m.icon}</div>
              <div className="metric-tile__value">{m.value}</div>
              <div className="metric-tile__label">{m.label}</div>
              <div className={`metric-tile__change metric-tile__change--${m.trend}`}>
                {m.trend === 'up' ? '▲' : '▼'} {m.change} vs yesterday
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Row: Channel Breakdown + Top Products */}
        <div className="grid-2" style={{ gap: '2rem' }}>
          {/* Channel Breakdown */}
          <div className="card" style={{ padding: '2rem' }}>
            <h3 style={{ marginBottom: '1.5rem', fontSize: '1.1rem' }}>Revenue by Channel</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {CHANNEL_BREAKDOWN.map((c, i) => (
                <div key={c.channel}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{c.channel}</span>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 700, color: c.color }}>{c.pct}%</span>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{c.revenue}</span>
                    </div>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-bar__fill" style={{ width: `${barWidths[i]}%`, background: c.color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Products Table */}
          <div className="card" style={{ padding: '2rem' }}>
            <h3 style={{ marginBottom: '1.5rem', fontSize: '1.1rem' }}>Top Products by Revenue</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse' }} aria-label="Top products by revenue">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  {['Product', 'Units', 'Revenue', ''].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '0.5rem 0.75rem', fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TOP_PRODUCTS.map((p, i) => (
                  <tr key={p.name} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                      <span style={{ color: 'var(--text-muted)', marginRight: '0.5rem', fontSize: '0.75rem' }}>#{i + 1}</span>
                      {p.name}
                    </td>
                    <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{p.units.toLocaleString()}</td>
                    <td style={{ padding: '0.75rem', fontSize: '0.85rem', fontWeight: 700, color: 'var(--brand-accent)' }}>{p.revenue}</td>
                    <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: p.trend === '↑' ? 'var(--brand-accent)' : 'var(--brand-secondary)' }}>{p.trend}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Architecture Note */}
        <div style={{ marginTop: '2.5rem', padding: '1.5rem', background: 'rgba(108,71,255,0.06)', border: '1px solid rgba(108,71,255,0.2)', borderRadius: 'var(--radius-lg)', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
          <span style={{ fontSize: '1.5rem', flexShrink: 0 }}>🏗️</span>
          <div>
            <div style={{ fontWeight: 700, marginBottom: '0.35rem', fontSize: '0.95rem' }}>Data Pipeline Architecture</div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: 1.7 }}>
              Sales events → <strong style={{ color: 'var(--brand-primary)' }}>Cloud Pub/Sub</strong> → <strong style={{ color: 'var(--brand-accent)' }}>Dataflow</strong> (streaming ETL) → <strong style={{ color: 'var(--brand-gold)' }}>BigQuery</strong> (partitioned by date, clustered by store/product) → Dashboard refresh every 30s via BigQuery Storage Read API.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
