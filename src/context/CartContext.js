'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext(null);

const DEFAULT_INITIAL_ITEMS = [
  {
    id: 'prod-1',
    name: 'Klassik burger',
    subtitle: 'Mol go‘shti, cheddar, salat',
    price: 48000,
    quantity: 2,
    image: '/assets/4e973d3b-c9de-4284-bb9f-e78682d31f4b.png',
  },
  {
    id: 'prod-2',
    name: 'Double chizburger',
    subtitle: 'Ikki qavat mol go‘shti va cheddar',
    price: 62000,
    quantity: 1,
    image: '/assets/4e973d3b-c9de-4284-bb9f-e78682d31f4b.png',
  },
  {
    id: 'prod-8',
    name: 'Limonli limonad',
    subtitle: 'Muzdek, yalpizli 0.5L',
    price: 18000,
    quantity: 1,
    image: '/assets/c8747ba5-de9d-45f1-ada9-d01548406d80.png',
  },
];

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [cartTrigger, setCartTrigger] = useState(0);
  const deliveryFee = 10000;

  // Initialize from localStorage or fallback to Figma design default demo items
  useEffect(() => {
    try {
      const stored = localStorage.getItem('foodly_cart');
      if (stored) {
        setItems(JSON.parse(stored));
      } else {
        setItems(DEFAULT_INITIAL_ITEMS);
      }
    } catch (e) {
      setItems(DEFAULT_INITIAL_ITEMS);
    }
    setIsLoaded(true);
  }, []);

  // Sync to localStorage
  useEffect(() => {
    if (isLoaded) {
      try {
        localStorage.setItem('foodly_cart', JSON.stringify(items));
      } catch (e) {
        console.error('Failed to save cart to localStorage', e);
      }
    }
  }, [items, isLoaded]);

  const addToCart = (product, quantity = 1) => {
    setCartTrigger((prev) => prev + 1);
    setItems((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.id === product.id ? { ...i, quantity: i.quantity + quantity } : i
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          subtitle: product.subtitle || product.description?.slice(0, 32) || '',
          price: product.price,
          quantity,
          image: product.image,
        },
      ];
    });
  };

  const updateQuantity = (id, delta) => {
    setItems((prev) =>
      prev
        .map((i) => {
          if (i.id === id) {
            const nextQty = i.quantity + delta;
            return nextQty > 0 ? { ...i, quantity: nextQty } : null;
          }
          return i;
        })
        .filter(Boolean)
    );
  };

  const removeFromCart = (id) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const clearCart = () => {
    setItems([]);
  };

  const applyPromo = async (code, phone = null) => {
    if (!code || !code.trim()) {
      return { success: false, message: 'Promokodni kiriting' };
    }
    try {
      const res = await fetch('/api/promo/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: code.trim(),
          subtotal,
          customerPhone: phone,
        }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setPromoCode(data.code);
        setDiscountAmount(data.discountAmount);
        return { success: true, message: data.message };
      }
      return { success: false, message: data.message || 'Yaroqsiz promokod' };
    } catch (err) {
      console.error('Failed to validate promo:', err);
      return { success: false, message: 'Promokodni tekshirishda xatolik yuz berdi' };
    }
  };

  const removePromo = () => {
    setPromoCode('');
    setDiscountAmount(0);
  };

  const totalItemsCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const effectiveDiscount = subtotal >= 100000 && promoCode ? discountAmount : 0;
  const totalPrice = Math.max(0, subtotal - effectiveDiscount + (subtotal > 0 ? deliveryFee : 0));

  return (
    <CartContext.Provider
      value={{
        items,
        totalItemsCount,
        subtotal,
        deliveryFee: subtotal > 0 ? deliveryFee : 0,
        discountAmount: effectiveDiscount,
        totalPrice,
        promoCode,
        cartTrigger,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        applyPromo,
        removePromo,
        isLoaded,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
