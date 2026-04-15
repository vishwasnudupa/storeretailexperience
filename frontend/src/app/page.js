'use client';
import { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Hero from '../components/Hero';
import FeatureStrip from '../components/FeatureStrip';
import ProductGrid from '../components/ProductGrid';
import AnalyticsDashboard from '../components/AnalyticsDashboard';
import Footer from '../components/Footer';
import CartSidebar from '../components/CartSidebar';
import ToastContainer from '../components/ToastContainer';

export default function HomePage() {
  const [cart, setCart]         = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toasts, setToasts]     = useState([]);

  const addToCart = (product) => {
    setCart(prev => {
      const existing = prev.find(i => i.product_id === product.product_id);
      if (existing) {
        return prev.map(i => i.product_id === product.product_id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    addToast(`${product.name} added to cart`, 'success');
    setCartOpen(true);
  };

  const removeFromCart = (productId) => {
    setCart(prev => prev.filter(i => i.product_id !== productId));
  };

  const updateQuantity = (productId, qty) => {
    if (qty <= 0) return removeFromCart(productId);
    setCart(prev => prev.map(i => i.product_id === productId ? { ...i, quantity: qty } : i));
  };

  const addToast = (message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  };

  const cartTotal = cart.reduce((sum, i) => sum + (i.sale_price || i.base_price || 0) * i.quantity, 0);

  return (
    <>
      <Navbar
        cartCount={cart.reduce((s, i) => s + i.quantity, 0)}
        onCartClick={() => setCartOpen(true)}
      />
      <main>
        <Hero />
        <FeatureStrip />
        <ProductGrid onAddToCart={addToCart} />
        <AnalyticsDashboard />
      </main>
      <Footer />
      <CartSidebar
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        total={cartTotal}
        onRemove={removeFromCart}
        onUpdateQty={updateQuantity}
        onAddToast={addToast}
      />
      <ToastContainer toasts={toasts} />
    </>
  );
}
