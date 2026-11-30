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
        guestAccessToken: json.guestAccessToken || null,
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

  async getOrderById(id, guestToken = null) {
    try {
      const headers = {};
      const token = guestToken || (typeof window !== 'undefined' ? sessionStorage.getItem(`foodly_guest_token_${id}`) : null);
      if (token) {
        headers['x-guest-token'] = token;
      }

      const res = await fetch(`/api/orders/${id}`, {
        method: 'GET',
        headers,
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Buyurtmani yuklab bo‘lmadi');
      }

      return { success: true, data: json.order || json.data };
    } catch (error) {
      console.error('[orderService] Error fetching order:', error.message);
      return { success: false, error: error.message };
    }
  },
};
