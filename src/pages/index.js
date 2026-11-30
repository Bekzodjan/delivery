import { useEffect, useState } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import HeroSection from '@/components/HeroSection';
import CategoryRow from '@/components/CategoryRow';
import ProductCard from '@/components/ProductCard';
import RestaurantCard from '@/components/RestaurantCard';
import SpecialOfferBanner from '@/components/SpecialOfferBanner';
import HowItWorks from '@/components/HowItWorks';
import AppBanner from '@/components/AppBanner';
import { productService } from '@/services/productService';
import { restaurantService } from '@/services/restaurantService';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import { ArrowRight } from 'lucide-react';

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [popularProducts, setPopularProducts] = useState([]);
  const [featuredRestaurants, setFeaturedRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);

  const [popRef, isPopRevealed] = useScrollReveal();
  const [restRef, isRestRevealed] = useScrollReveal();

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const [catsRes, prodsRes, restsRes] = await Promise.all([
        productService.getCategories(),
        productService.getFeaturedProducts(),
        restaurantService.getFeaturedRestaurants(),
      ]);

      if (catsRes.success) setCategories(catsRes.data);
      if (prodsRes.success) setPopularProducts(prodsRes.data);
      if (restsRes.success) setFeaturedRestaurants(restsRes.data);
      setLoading(false);
    }
    loadData();
  }, []);

  return (
    <Layout>
      {/* 1. Hero */}
      <HeroSection />

      {/* 2. Categories */}
      <CategoryRow categories={categories} />

      {/* 3. Popular Food (Eng ko‘p buyurtma qilinganlar) */}
      <section ref={popRef} className={`w-full bg-white py-12 sm:py-16 reveal-on-scroll ${isPopRevealed ? 'is-revealed' : ''}`}>
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-[28px] sm:text-[34px] font-bold text-[#202d28] tracking-tight">
                Eng ko‘p buyurtma qilinganlar
              </h2>
              <p className="text-[14px] sm:text-[15px] text-[#748079] mt-1">
                Toshkentliklar sevib tanlaydigan eng xaridorgir taomlar
              </p>
            </div>
            <Link
              href="/menu"
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#f35c2b] hover:text-[#df4d1e] transition-all duration-200 hover:translate-x-0.5"
            >
              <span>Barcha taomlar</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 animate-pulse">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-[320px] bg-[#f7f8f5] rounded-[20px]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {popularProducts.map((prod, idx) => (
                <div
                  key={prod.id}
                  style={{ animationDelay: `${idx * 80}ms` }}
                  className="animate-reveal"
                >
                  <ProductCard product={prod} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Special Offer Banner */}
      <SpecialOfferBanner />

      {/* 5. Restaurants (Sevimli restoranlaringiz) */}
      <section ref={restRef} className={`w-full bg-white py-12 sm:py-16 reveal-on-scroll ${isRestRevealed ? 'is-revealed' : ''}`}>
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-[28px] sm:text-[34px] font-bold text-[#202d28] tracking-tight">
                Sevimli restoranlaringiz
              </h2>
              <p className="text-[14px] sm:text-[15px] text-[#748079] mt-1">
                Ishonchli hamkorlarimizdan eng mazali taomlar
              </p>
            </div>
            <Link
              href="/restaurants"
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#f35c2b] hover:text-[#df4d1e] transition-all duration-200 hover:translate-x-0.5"
            >
              <span>Barcha restoranlar</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-[280px] bg-[#f7f8f5] rounded-[20px]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {featuredRestaurants.map((restaurant, idx) => (
                <div
                  key={restaurant.id}
                  style={{ animationDelay: `${idx * 100}ms` }}
                  className="animate-reveal"
                >
                  <RestaurantCard restaurant={restaurant} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. How it works */}
      <HowItWorks />

      {/* 7. App banner */}
      <AppBanner />
    </Layout>
  );
}
