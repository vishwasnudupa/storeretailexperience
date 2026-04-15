'use client';

export default function Hero() {
  return (
    <section className="hero" aria-label="Hero banner" style={{ paddingTop: '80px' }}>
      {/* Background elements */}
      <div className="hero__bg-grid" aria-hidden="true" />
      <div className="hero__bg-glow" aria-hidden="true" />

      {/* Floating orbs */}
      <div aria-hidden="true" style={{
        position: 'absolute', top: '20%', right: '10%',
        width: '300px', height: '300px', borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(0,212,170,0.12) 0%, transparent 70%)',
        filter: 'blur(40px)', pointerEvents: 'none',
      }} />
      <div aria-hidden="true" style={{
        position: 'absolute', bottom: '20%', right: '25%',
        width: '200px', height: '200px', borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(255,107,107,0.10) 0%, transparent 70%)',
        filter: 'blur(35px)', pointerEvents: 'none',
      }} />

      <div className="container">
        <div className="hero__content">
          {/* Eyebrow */}
          <div className="hero__eyebrow">
            <span>🛍️</span>
            <span>Unified Retail Experience Platform</span>
          </div>

          {/* Headline */}
          <h1 className="hero__title">
            One Platform.<br />
            <span className="highlight">Every Channel.</span><br />
            Zero Silos.
          </h1>

          {/* Subtitle */}
          <p className="hero__subtitle">
            Powered by GKE, Apigee &amp; Cloud Spanner — delivering real-time inventory,
            consistent pricing, and personalized promotions across 500+ stores and e-commerce globally.
          </p>

          {/* CTAs */}
          <div className="hero__actions">
            <a href="#products" id="hero-shop-btn" className="btn btn--primary btn--lg">
              Shop Now →
            </a>
            <a href="#analytics" id="hero-analytics-btn" className="btn btn--outline btn--lg">
              View Analytics
            </a>
          </div>

          {/* Stats */}
          <div className="hero__stats" role="list" aria-label="Platform statistics">
            {[
              { value: '500+', label: 'Physical Stores' },
              { value: '2.4M', label: 'Products' },
              { value: '99.99%', label: 'Uptime SLA' },
              { value: '<50ms', label: 'API Latency' },
            ].map(stat => (
              <div key={stat.label} role="listitem" style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <div className="hero__stat-value">{stat.value}</div>
                <div className="hero__stat-label">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
