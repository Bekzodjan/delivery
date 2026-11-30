import { apiClient } from './apiClient';

export const productService = {
  /**
   * Fetch all products or filter by category / search query / sort
   */
  async getProducts(params = {}) {
    const { category, search, sort, restaurantId } = params;
    try {
      const queryParams = new URLSearchParams();
      if (category && category !== 'all') queryParams.set('category', category);
      if (search && search.trim()) queryParams.set('search', search.trim());
      if (sort && sort !== 'default') queryParams.set('sort', sort);
      if (restaurantId) queryParams.set('restaurantId', restaurantId);

      const qs = queryParams.toString();
      const endpoint = `/api/products${qs ? `?${qs}` : ''}`;
      const response = await apiClient.get(endpoint);

      if (response && response.success) {
        return { success: true, data: response.data };
      }
      return { success: false, data: [], error: response?.error || 'Noma’lum xatolik' };
    } catch (error) {
      console.error('[productService] Error fetching products from API:', error.message);
      return { success: false, data: [], error: error.message };
    }
  },

  async getFeaturedProducts() {
    try {
      const response = await apiClient.get('/api/products?featured=true');
      if (response && response.success) {
        return { success: true, data: response.data };
      }
      return { success: false, data: [], error: response?.error };
    } catch (error) {
      console.error('[productService] Error fetching featured products:', error.message);
      return { success: false, data: [], error: error.message };
    }
  },

  async getCategories() {
    try {
      const response = await apiClient.get('/api/categories');
      if (response && response.success) {
        return { success: true, data: response.data };
      }
      return { success: false, data: [], error: response?.error };
    } catch (error) {
      console.error('[productService] Error fetching categories from API:', error.message);
      return { success: false, data: [], error: error.message };
    }
  },
};
