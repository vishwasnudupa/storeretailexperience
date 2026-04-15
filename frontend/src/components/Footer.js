'use client';

const LINKS = {
  Shop: ['New Arrivals', 'Men', 'Women', 'Accessories', 'Sale'],
  Support: ['Track Order', 'Returns', 'Size Guide', 'Contact Us', 'FAQ'],
  Company: ['About', 'Careers', 'Press', 'Investors', 'Sustainability'],
};

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="footer" role="contentinfo">
      <div className="container">
        <div className="footer__grid">
          {/* Brand */}
          <div className="footer__brand">
            <div className="footer__brand-logo" style={{ background: 'linear-gradient(90deg, #6C47FF, #FF6B6B)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
              RetailOS
            </div>
            <p className="footer__brand-desc">
              The unified commerce platform that bridges physical retail and e-commerce.
              Powered by Google Cloud — GKE, Apigee, Cloud Spanner &amp; BigQuery.
            </p>
            {/* Tech badges */}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1.25rem' }}>
              {['GKE', 'Apigee', 'Spanner', 'BigQuery', 'Cloud CDN'].map(tech => (
                <span key={tech} style={{
                  padding: '0.25rem 0.65rem',
                  background: 'rgba(108,71,255,0.1)',
                  border: '1px solid rgba(108,71,255,0.2)',
                  borderRadius: '999px',
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  color: 'var(--brand-primary)',
                }}>
                  {tech}
                </span>
              ))}
            </div>
          </div>

          {/* Link Columns */}
          {Object.entries(LINKS).map(([col, links]) => (
            <div key={col}>
              <div className="footer__col-title">{col}</div>
              <ul className="footer__links">
                {links.map(l => (
                  <li key={l}><a href="#" aria-label={l}>{l}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Bar */}
        <div className="footer__bottom">
          <span>© {year} RetailOS. All rights reserved.</span>
          <div style={{ display: 'flex', gap: '1.5rem' }}>
            {['Privacy Policy', 'Terms of Service', 'Cookie Settings'].map(l => (
              <a key={l} href="#" style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }} aria-label={l}>{l}</a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
