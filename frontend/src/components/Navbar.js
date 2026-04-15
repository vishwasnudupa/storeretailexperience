'use client';

export default function Navbar({ cartCount = 0, onCartClick }) {
  return (
    <nav className="navbar" role="navigation" aria-label="Main navigation">
      <div className="container navbar__inner">
        {/* Logo */}
        <a href="/" className="navbar__logo" aria-label="RetailOS Home">
          RetailOS
        </a>

        {/* Nav Links */}
        <ul className="navbar__nav">
          <li><a href="#products">Products</a></li>
          <li><a href="#analytics">Analytics</a></li>
          <li><a href="#stores">Stores</a></li>
          <li><a href="#promotions">Promotions</a></li>
        </ul>

        {/* Actions */}
        <div className="navbar__actions">
          <button id="search-btn" className="btn btn--ghost btn--sm" aria-label="Search">
            🔍 Search
          </button>
          <button
            id="cart-btn"
            className="btn btn--primary btn--sm"
            aria-label={`Shopping cart with ${cartCount} items`}
            onClick={onCartClick}
          >
            🛒 Cart {cartCount > 0 && <span style={{ background: 'rgba(255,255,255,0.2)', borderRadius: '999px', padding: '0.1rem 0.4rem', fontSize: '0.75rem' }}>{cartCount}</span>}
          </button>
        </div>
      </div>
    </nav>
  );
}
