import { apiClient } from './apiClient';

export const restaurantService = {
  async getRestaurants(params = {}) {
    const { search, cuisine } = params;
    try {
      const queryParams = new URLSearchParams();
      if (search && search.trim()) queryParams.set('search', search.trim());
      if (cuisine && cuisine !== 'all') queryParams.set('cuisine', cuisine);

      const qs = queryParams.toString();
      const endpoint = `/api/restaurants${qs ? `?${qs}` : ''}`;
      const response = await apiClient.get(endpoint);

      if (response && response.success) {
        return { success: true, data: response.data };
      }
      return { success: false, data: [], error: response?.error || 'Noma’lum xatolik' };
    } catch (error) {
      console.error('[restaurantService] Error fetching restaurants from API:', error.message);
      return { success: false, data: [], error: error.message };
    }
  },

  async getFeaturedRestaurants() {
    try {
      const response = await apiClient.get('/api/restaurants');
      if (response && response.success) {
        return { success: true, data: response.data.slice(0, 3) };
      }
      return { success: false, data: [], error: response?.error };
    } catch (error) {
      console.error('[restaurantService] Error fetching featured restaurants:', error.message);
      return { success: false, data: [], error: error.message };
    }
  },

  async getRestaurantById(slugOrId) {
    try {
      const response = await apiClient.get(`/api/restaurants/${slugOrId}`);
      if (response && response.success) {
        return { success: true, data: response.data };
      }
      return { success: false, data: null, error: response?.error || 'Restoran topilmadi' };
    } catch (error) {
      console.error('[restaurantService] Error fetching restaurant:', error.message);
      return { success: false, data: null, error: error.message };
    }
  },
};
