import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import ProductCard from '@/components/ProductCard';
import { productService } from '@/services/productService';
import { Filter, SlidersHorizontal, Search } from 'lucide-react';

export default function MenuPage() {
  const router = useRouter();
  const { q, category: initialCat } = router.query;

  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(initialCat || 'all');
  const [searchTerm, setSearchTerm] = useState(q || '');
  const [sortBy, setSortBy] = useState('default');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Load categories
  useEffect(() => {
    async function loadCats() {
      const res = await productService.getCategories();
      if (res.success) setCategories(res.data);
    }
    loadCats();
  }, []);

  // Update query params if URL changed
  useEffect(() => {
    if (q !== undefined) setSearchTerm(q);
    if (initialCat !== undefined) setSelectedCategory(initialCat);
  }, [q, initialCat]);

  // Load products based on filters with smooth coordinated transition
  useEffect(() => {
    let isCancelled = false;

    async function loadProducts() {
      // 1. Initiate gentle fade-out of current items
      setIsTransitioning(true);

      const res = await productService.getProducts({
        category: selectedCategory,
        search: searchTerm,
        sort: sortBy,
      });

      if (!isCancelled) {
        // Small graceful pause (120ms) so user perceives the category shift rather than an instant swap
        setTimeout(() => {
          if (!isCancelled) {
            if (res.success) setProducts(res.data);
            setLoading(false);
            setIsTransitioning(false);
          }
        }, 120);
      }
    }

    loadProducts();

    return () => {
      isCancelled = true;
    };
  }, [selectedCategory, searchTerm, sortBy]);

  const resetFilters = () => {
    setSelectedCategory('all');
    setSearchTerm('');
    setSortBy('default');
  };

  return (
    <Layout>
      {/* Menu Heading */}
      <div className="w-full bg-[#fbfcfb] border-b border-[#e9ede9] py-8 sm:py-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20">
          <p className="text-[12px] sm:text-[13px] text-[#748079] mb-2 font-medium">
            Bosh sahifa / Taomlar
          </p>
          <h1 className="text-[32px] sm:text-[44px] font-black text-[#202d28] tracking-tight">
            Har qanday ishtahaga mos taom
          </h1>
          <p className="text-[14px] sm:text-[16px] text-[#748079] mt-2">
            Yangi tayyorlanadi. Tez yetkaziladi. Mazasi og‘zingizda qoladi.
          </p>
        </div>
      </div>

      {/* Categories Horizontal Selector */}
      <div className="border-b border-[#e9ede9] bg-white sticky top-[110px] z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20 py-3 flex items-center gap-3 overflow-x-auto no-scrollbar">
          {categories.map((c) => {
            const isSelected = selectedCategory === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setSelectedCategory(c.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[14px] font-semibold transition shrink-0 active:scale-95 ${
                  isSelected
                    ? 'bg-[#f35c2b] text-white shadow-sm'
                    : 'bg-[#f7f8f5] text-[#202d28] hover:bg-[#ffe7d2]/60'
                }`}
              >
                {c.image && (
                  <img
                    src={c.image}
                    alt={c.name}
                    className="w-5 h-5 rounded-md object-cover"
                  />
                )}
                <span>{c.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Catalogue Grid with Sidebar Filter */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sidebar Filters (Desktop) */}
          <aside className="hidden lg:block lg:col-span-3 bg-white border border-[#e9ede9] rounded-[20px] p-6 sticky top-[180px]">
            <div className="flex items-center justify-between pb-4 border-b border-[#e9ede9]">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-[#202d28]" />
                <h3 className="font-bold text-[18px] text-[#202d28]">Filtrlar</h3>
              </div>
              <button
                onClick={resetFilters}
                className="text-[13px] font-semibold text-[#f35c2b] hover:underline"
              >
                Tozalash
              </button>
            </div>

            {/* Filter: Search input */}
            <div className="py-5 border-b border-[#e9ede9]">
              <label className="block text-[13px] font-semibold text-[#202d28] mb-2">
                Taom nomi bo‘yicha
              </label>
              <div className="flex items-center bg-[#f7f8f5] h-[42px] rounded-[10px] px-3 gap-2">
                <Search className="w-4 h-4 text-[#748079]" />
                <input
                  type="text"
                  placeholder="Masalan, Pitsa"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-transparent text-[13px] text-[#202d28] focus:outline-none"
                />
              </div>
            </div>

            {/* Filter: Category list */}
            <div className="py-5 border-b border-[#e9ede9] space-y-2">
              <label className="block text-[13px] font-semibold text-[#202d28] mb-3">
                Taom turi
              </label>
              {categories.map((c) => {
                const isSelected = selectedCategory === c.id;
                const count = c.id === 'all'
                  ? products.length
                  : products.filter(p => p.category === c.id).length;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCategory(c.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-[10px] text-[13px] transition ${
                      isSelected
                        ? 'bg-[#fff5e9] text-[#f35c2b] font-semibold'
                        : 'text-[#202d28] hover:bg-[#f7f8f5]'
                    }`}
                  >
                    <span>{c.name}</span>
                    <span className="text-[11px] text-[#748079] bg-white px-2 py-0.5 rounded-full border border-[#e9ede9]">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Filter: Sorting */}
            <div className="pt-5">
              <label className="block text-[13px] font-semibold text-[#202d28] mb-2">
                Saralash
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full bg-[#f7f8f5] border border-[#e9ede9] rounded-[10px] h-[42px] px-3 text-[13px] text-[#202d28] focus:outline-none"
              >
                <option value="default">Ommabopligi bo‘yicha</option>
                <option value="price-asc">Avval arzonlari</option>
                <option value="price-desc">Avval qimmatlari</option>
                <option value="rating">Reyting bo‘yicha</option>
              </select>
            </div>
          </aside>

          {/* Product Items Catalogue */}
          <div className="lg:col-span-9">
            {/* Header info bar */}
            <div className="flex items-center justify-between mb-6">
              <p className="text-[14px] text-[#748079]">
                Jami <span className="font-bold text-[#202d28]">{products.length}</span> ta taom topildi
              </p>

              {/* Mobile sorting */}
              <div className="lg:hidden flex items-center gap-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-[#f7f8f5] border border-[#e9ede9] rounded-[10px] h-[38px] px-3 text-[12px] text-[#202d28]"
                >
                  <option value="default">Ommabop</option>
                  <option value="price-asc">Arzon</option>
                  <option value="price-desc">Qimmat</option>
                  <option value="rating">Reyting</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="h-[320px] bg-[#f7f8f5] rounded-[20px]" />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-16 bg-[#fbfcfb] rounded-[24px] border border-[#e9ede9]">
                <p className="text-[20px] font-bold text-[#202d28] mb-2">
                  Taom topilmadi
                </p>
                <p className="text-[14px] text-[#748079] max-w-sm mx-auto mb-6">
                  Qidiruv so‘rovingiz yoki tanlangan filtrlar bo‘yicha hech qanday taom mavjud emas.
                </p>
                <button
                  onClick={resetFilters}
                  className="bg-[#f35c2b] text-white px-6 py-2.5 rounded-xl font-semibold text-[14px]"
                >
                  Filtrlarni tozalash
                </button>
              </div>
            ) : (
              <div
                key={selectedCategory}
                className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 transition-all duration-350 ease-out ${
                  isTransitioning
                    ? 'opacity-40 translate-y-2 scale-[0.99]'
                    : 'opacity-100 translate-y-0 scale-100'
                }`}
              >
                {products.map((prod, idx) => (
                  <div
                    key={prod.id}
                    style={{ animationDelay: `${idx * 40}ms` }}
                    className="animate-reveal"
                  >
                    <ProductCard product={prod} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
