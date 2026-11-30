import { apiClient } from './apiClient';

export const orderService = {
  /**
   * Submit new order to backend API with database validation and promo support
   */
  async createOrder(orderPayload) {
    try {
      const res = await fetch('/api/orders/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Buyurtma berishda xatolik yuz berdi');
      }

      // Persist to localStorage for client-side order caching
      if (typeof window !== 'undefined') {
        try {
          const pastOrders = JSON.parse(localStorage.getItem('foodly_orders') || '[]');
          pastOrders.unshift(json.data);
          localStorage.setItem('foodly_orders', JSON.stringify(pastOrders));
        } catch (e) {
          console.warn('Could not persist order to localStorage');
        }
      }

      return {
        success: true,
        data: json.data,
        message: json.message || 'Buyurtmangiz muvaffaqiyatli qabul qilindi!',
      };
    } catch (error) {
      console.error('[orderService] Error placing order:', error.message);
      return {
        success: false,
        error: error.message || 'Buyurtmani yuborishda xatolik yuz berdi',
      };
    }
  },

  async getOrderById(id) {
    try {
      await new Promise((resolve) => setTimeout(resolve, 150));
      if (typeof window !== 'undefined') {
        const pastOrders = JSON.parse(localStorage.getItem('foodly_orders') || '[]');
        const found = pastOrders.find((o) => o.id === id);
        if (found) return { success: true, data: found };
      }
      return { success: false, error: 'Buyurtma topilmadi' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },
};
