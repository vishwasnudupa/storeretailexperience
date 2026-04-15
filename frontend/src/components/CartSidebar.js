'use client';

export default function CartSidebar({ isOpen, onClose, items, total, onRemove, onUpdateQty, onAddToast }) {
  const handleCheckout = () => {
    onAddToast('Order placed! Confirming with inventory...', 'success');
    onClose();
  };

  return (
    <>
      {/* Overlay */}
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={onClose}
          style={{
            position: 'fixed', inset: 0, zIndex: 199,
            background: 'rgba(0,0,0,0.6)',
            backdropFilter: 'blur(4px)',
          }}
        />
      )}

      <aside
        className={`cart-sidebar${isOpen ? ' cart-sidebar--open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
      >
        {/* Header */}
        <div className="cart-sidebar__header">
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
            🛒 Your Cart {items.length > 0 && <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: '0.9rem' }}>({items.reduce((s, i) => s + i.quantity, 0)} items)</span>}
          </h2>
          <button
            id="close-cart-btn"
            onClick={onClose}
            aria-label="Close cart"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '0.4rem 0.75rem', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '1rem' }}
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="cart-sidebar__body">
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🛍️</div>
              <div style={{ fontWeight: 600, marginBottom: '0.5rem' }}>Your cart is empty</div>
              <div style={{ fontSize: '0.85rem' }}>Add some products to get started!</div>
            </div>
          ) : (
            items.map(item => (
              <div key={item.product_id} className="cart-item">
                <img
                  className="cart-item__img"
                  src={item.image_url}
                  alt={item.name}
                  loading="lazy"
                />
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.3rem', lineHeight: 1.3 }}>{item.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>{item.brand}</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--brand-accent)' }}>
                    ${((item.sale_price ?? item.base_price) * item.quantity).toFixed(2)}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
                  {/* Quantity Controls */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <button
                      id={`qty-dec-${item.product_id}`}
                      onClick={() => onUpdateQty(item.product_id, item.quantity - 1)}
                      aria-label={`Decrease quantity of ${item.name}`}
                      style={{ width: '28px', height: '28px', borderRadius: '50%', border: '1px solid var(--border-subtle)', background: 'var(--bg-hover)', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >−</button>
                    <span style={{ fontSize: '0.9rem', fontWeight: 700, minWidth: '1.5rem', textAlign: 'center' }}>{item.quantity}</span>
                    <button
                      id={`qty-inc-${item.product_id}`}
                      onClick={() => onUpdateQty(item.product_id, item.quantity + 1)}
                      aria-label={`Increase quantity of ${item.name}`}
                      style={{ width: '28px', height: '28px', borderRadius: '50%', border: '1px solid var(--border-subtle)', background: 'var(--bg-hover)', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >+</button>
                  </div>
                  <button
                    id={`remove-${item.product_id}`}
                    onClick={() => onRemove(item.product_id)}
                    aria-label={`Remove ${item.name} from cart`}
                    style={{ fontSize: '0.75rem', color: 'var(--brand-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer (shows only when cart has items) */}
        {items.length > 0 && (
          <div className="cart-sidebar__footer">
            {/* Inventory check notice */}
            <div style={{ background: 'rgba(0,212,170,0.08)', border: '1px solid rgba(0,212,170,0.2)', borderRadius: 'var(--radius-md)', padding: '0.75rem', fontSize: '0.8rem', color: 'var(--brand-accent)', marginBottom: '1rem', display: 'flex', gap: '0.5rem' }}>
              <span>⚡</span>
              <span>Inventory reserved via Apigee + Cloud Spanner for 10 minutes</span>
            </div>

            {/* Totals */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              <span>Subtotal</span>
              <span>${total.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.25rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              <span>Shipping</span>
              <span style={{ color: 'var(--brand-accent)' }}>{total >= 50 ? 'FREE' : '$5.99'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem', fontWeight: 800, fontSize: '1.1rem' }}>
              <span>Total</span>
              <span>${(total < 50 ? total + 5.99 : total).toFixed(2)}</span>
            </div>

            <button
              id="checkout-btn"
              className="btn btn--primary btn--lg"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={handleCheckout}
            >
              Checkout Securely →
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
