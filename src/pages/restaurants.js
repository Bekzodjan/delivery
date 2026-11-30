import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import RestaurantCard from '@/components/RestaurantCard';
import { restaurantService } from '@/services/restaurantService';
import { Search, MapPin } from 'lucide-react';

export default function RestaurantsPage() {
  const [restaurants, setRestaurants] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [cuisineFilter, setCuisineFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const cuisines = [
    { id: 'all', name: 'Barchasi' },
    { id: 'Burgerlar', name: 'Burgerlar' },
    { id: 'Pitsa', name: 'Pitsa' },
    { id: 'Osh', name: 'Milliy osh' },
    { id: 'Fast food', name: 'Fast food' },
    { id: 'Shirinliklar', name: 'Shirinliklar' },
  ];

  useEffect(() => {
    async function loadRestaurants() {
      setLoading(true);
      const res = await restaurantService.getRestaurants({
        search: searchTerm,
        cuisine: cuisineFilter,
      });
      if (res.success) setRestaurants(res.data);
      setLoading(false);
    }
    loadRestaurants();
  }, [searchTerm, cuisineFilter]);

  return (
    <Layout>
      {/* Top Banner */}
      <div className="w-full bg-[#fbfcfb] border-b border-[#e9ede9] py-8 sm:py-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20">
          <p className="text-[12px] sm:text-[13px] text-[#748079] mb-2 font-medium">
            Bosh sahifa / Restoranlar
          </p>
          <h1 className="text-[32px] sm:text-[44px] font-black text-[#202d28] tracking-tight">
            Sevimli restoranlaringiz
          </h1>
          <p className="text-[14px] sm:text-[16px] text-[#748079] mt-2">
            Toshkentning eng sara va ishonchli oshxonalari bir joyda
          </p>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20 py-8">
        {/* Search & Cuisine Filter pills */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {cuisines.map((c) => {
              const active = cuisineFilter === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setCuisineFilter(c.id)}
                  className={`px-4 py-2 rounded-xl text-[14px] font-semibold transition shrink-0 ${
                    active
                      ? 'bg-[#f35c2b] text-white shadow-sm'
                      : 'bg-[#f7f8f5] text-[#202d28] hover:bg-[#ffe7d2]'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>

          <div className="flex items-center bg-[#f7f8f5] border border-[#e9ede9] h-[44px] rounded-xl px-3 gap-2 min-w-[280px]">
            <Search className="w-4 h-4 text-[#748079]" />
            <input
              type="text"
              placeholder="Restoran nomini qidirish..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-transparent text-[14px] text-[#202d28] focus:outline-none"
            />
          </div>
        </div>

        {/* Restaurants Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-[280px] bg-[#f7f8f5] rounded-[20px]" />
            ))}
          </div>
        ) : restaurants.length === 0 ? (
          <div className="text-center py-16 bg-[#fbfcfb] rounded-[24px] border border-[#e9ede9]">
            <p className="text-[20px] font-bold text-[#202d28] mb-2">
              Restoran topilmadi
            </p>
            <p className="text-[14px] text-[#748079] max-w-sm mx-auto mb-4">
              Tanlangan filtrlar bo‘yicha restoran topilmadi. Qidiruvni tozalab ko‘ring.
            </p>
            <button
              onClick={() => {
                setSearchTerm('');
                setCuisineFilter('all');
              }}
              className="bg-[#f35c2b] text-white px-6 py-2.5 rounded-xl font-semibold text-[14px]"
            >
              Tozalash
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {restaurants.map((rest) => (
              <RestaurantCard key={rest.id} restaurant={rest} />
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
