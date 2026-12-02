import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import AdminLayout from '../../components/admin/AdminLayout';

export default function AdminProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [stats, setStats] = useState({ total: 0, active: 0, outOfStock: 0 });
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedRestaurant, setSelectedRestaurant] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Add Product Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdOldPrice, setNewProdOldPrice] = useState('');
  const [newProdRestaurant, setNewProdRestaurant] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('');
  const [newProdImage, setNewProdImage] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [modalError, setModalError] = useState('');
  const [modalLoading, setModalLoading] = useState(false);

  useEffect(() => {
    fetchProducts();
  }, [selectedCategory, selectedRestaurant]);

  const fetchProducts = async () => {
    try {
      const query = new URLSearchParams({
        categoryId: selectedCategory,
        restaurantId: selectedRestaurant,
        search,
      }).toString();

      const res = await fetch(`/api/admin/products?${query}`);
      if (res.status === 401 || res.status === 403) {
        router.push('/sign-in');
        return;
      }
      const data = await res.json();
      setProducts(data.products || []);
      setCategories(data.categories || []);
      setRestaurants(data.restaurants || []);
      setStats(data.stats || { total: 0, active: 0, outOfStock: 0 });

      if (data.restaurants?.length > 0 && !newProdRestaurant) {
        setNewProdRestaurant(data.restaurants[0].id);
      }
    } catch (err) {
      console.error('Error fetching admin products:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setModalError('Rasm hajmi 5 MB dan oshmasligi kerak.');
      return;
    }

    setModalError('');
    setUploadingImage(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Faylni o‘qib bo‘lmadi'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, folder: 'products' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Rasmni yuklashda xatolik');
      setNewProdImage(data.url);
    } catch (err) {
      setModalError(err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setModalError('');
    setModalLoading(true);

    try {
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newProdName,
          description: newProdDesc,
          price: newProdPrice,
          oldPrice: newProdOldPrice || null,
          restaurantId: newProdRestaurant,
          categoryId: newProdCategory,
          image: newProdImage || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Xatolik yuz berdi');

      setShowAddModal(false);
      setNewProdName('');
      setNewProdDesc('');
      setNewProdPrice('');
      setNewProdOldPrice('');
      setNewProdImage('');
      fetchProducts();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setModalLoading(false);
    }
  };

  const formatPrice = (val) => new Intl.NumberFormat('uz-UZ').format(val || 0);

  // Filter categories compatible with chosen restaurant in modal
  const modalCompatibleCategories = categories.filter(
    (c) => c.restaurantId === newProdRestaurant
  );

  return (
    <AdminLayout activePage="products">
      <Head>
        <title>Taomlar · Admin Foodly</title>
      </Head>

      {/* Header and Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-bold text-[#202d28] text-[28px] lg:text-[30px]">
            Taomlar
          </h1>
          <p className="text-[#65746b] text-[14px] mt-1">
            Menyu, narxlar va taomlar mavjudligini boshqaring.
          </p>
        </div>
        <button
          onClick={() => {
            setShowAddModal(true);
            if (modalCompatibleCategories.length > 0) {
              setNewProdCategory(modalCompatibleCategories[0].id);
            }
          }}
          className="bg-[#f35c2b] hover:bg-[#e04f20] text-white px-5 py-2.5 rounded-[10px] font-semibold text-[13px] self-start sm:self-auto transition-colors"
        >
          + Yangi taom qo‘shish
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Jami taomlar</p>
          <p className="font-bold text-[#202d28] text-[27px]">{stats.total || products.length}</p>
        </div>
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Faol taomlar</p>
          <p className="font-bold text-[#202d28] text-[27px]">{stats.active || products.length}</p>
        </div>
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Vaqtincha yo‘q</p>
          <p className="font-bold text-[#202d28] text-[27px]">{stats.outOfStock || 0}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#e9ede9] rounded-[12px] p-4 flex flex-col md:flex-row items-center gap-4 mb-6">
        <div className="flex-1 w-full">
          <input
            type="text"
            placeholder="Taom nomi bo‘yicha qidirish"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchProducts()}
            className="w-full h-[44px] px-4 rounded-[10px] border border-[#e9ede9] text-[13px] text-[#202d28] focus:outline-none focus:border-[#f35c2b]"
          />
        </div>

        <div className="w-full md:w-auto">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full md:w-[220px] h-[44px] px-3 rounded-[10px] border border-[#e9ede9] bg-white text-[13px] text-[#202d28] focus:outline-none"
          >
            <option value="ALL">Barcha kategoriyalar</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="w-full md:w-auto">
          <select
            value={selectedRestaurant}
            onChange={(e) => setSelectedRestaurant(e.target.value)}
            className="w-full md:w-[220px] h-[44px] px-3 rounded-[10px] border border-[#e9ede9] bg-white text-[13px] text-[#202d28] focus:outline-none"
          >
            <option value="ALL">Barcha restoranlar</option>
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-[#e9ede9] rounded-[12px] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#f7f8f5] text-[#65746b] font-semibold text-[12px] border-b border-[#e9ede9]">
              <th className="py-3.5 px-4">Taom nomi</th>
              <th className="py-3.5 px-4">Kategoriya</th>
              <th className="py-3.5 px-4">Restoran</th>
              <th className="py-3.5 px-4">Narx</th>
              <th className="py-3.5 px-4">Holat</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e9ede9] text-[13px] text-[#202d28]">
            {products.length > 0 ? (
              products.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                  <td className="py-4 px-4 font-semibold flex items-center gap-3">
                    <img
                      src={p.image || '/assets/09ab4677-9f5e-429b-a188-e02547fa3a28.png'}
                      alt=""
                      className="w-10 h-10 rounded-lg object-cover"
                    />
                    <div>
                      <div>{p.name}</div>
                      <div className="text-[11px] text-[#65746b] font-normal truncate max-w-xs">{p.description}</div>
                    </div>
                  </td>
                  <td className="py-4 px-4">{p.category?.name || '—'}</td>
                  <td className="py-4 px-4">{p.restaurant?.name || '—'}</td>
                  <td className="py-4 px-4 font-medium">{formatPrice(p.price)} so‘m</td>
                  <td className="py-4 px-4">
                    {p.isAvailable ? (
                      <span className="text-[#237b52] font-semibold text-[12px]">Faol</span>
                    ) : (
                      <span className="text-gray-400 font-semibold text-[12px]">Mavjud emas</span>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="py-12 text-center text-[#65746b]">
                  Taomlar topilmadi.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add Product Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-[16px] max-w-[500px] w-full p-6 shadow-xl">
            <h2 className="font-bold text-[#202d28] text-[20px] mb-4">
              Yangi taom qo‘shish
            </h2>

            {modalError && (
              <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-lg text-[13px]">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div>
                <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                  Taom nomi *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Masalan, Klassik Burger"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                />
              </div>

              <div>
                <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                  Tavsif
                </label>
                <textarea
                  placeholder="Taom tarkibi va tafsilotlari"
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  className="w-full h-[60px] p-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                    Narxi (so‘m) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="45000"
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(e.target.value)}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                </div>
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                    Eski narxi (ixtiyoriy)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="52000"
                    value={newProdOldPrice}
                    onChange={(e) => setNewProdOldPrice(e.target.value)}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                    Restoran *
                  </label>
                  <select
                    value={newProdRestaurant}
                    onChange={(e) => {
                      const restId = e.target.value;
                      setNewProdRestaurant(restId);
                      const matching = categories.filter((c) => c.restaurantId === restId);
                      if (matching.length > 0) {
                        setNewProdCategory(matching[0].id);
                      }
                    }}
                    className="w-full h-[44px] px-2 border border-[#e9ede9] rounded-[8px] text-[13px] bg-white outline-none"
                  >
                    {restaurants.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                    Kategoriya *
                  </label>
                  <select
                    value={newProdCategory}
                    onChange={(e) => setNewProdCategory(e.target.value)}
                    className="w-full h-[44px] px-2 border border-[#e9ede9] rounded-[8px] text-[13px] bg-white outline-none"
                  >
                    {modalCompatibleCategories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                  Taom rasmi (kompyuterdan yuklash)
                </label>
                <div className="flex items-center gap-3">
                  {newProdImage && (
                    <img
                      src={newProdImage}
                      alt=""
                      className="w-12 h-12 rounded-lg object-cover border border-[#e9ede9] shrink-0"
                    />
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleImageFileChange}
                    disabled={uploadingImage}
                    className="block w-full text-[12px] text-[#65746b] file:mr-3 file:py-2 file:px-3 file:rounded-[8px] file:border-0 file:text-[12px] file:font-semibold file:bg-[#fff4e8] file:text-[#f35c2b] hover:file:bg-[#ffe8d1]"
                  />
                </div>
                {uploadingImage && (
                  <p className="text-[11px] text-[#237b52] mt-1">Rasm yuklanmoqda...</p>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#e9ede9]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-[#e9ede9] rounded-[8px] text-[13px] font-semibold text-[#202d28] hover:bg-gray-50"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 bg-[#f35c2b] hover:bg-[#e04f20] text-white rounded-[8px] text-[13px] font-semibold transition-colors disabled:opacity-60"
                >
                  {modalLoading ? 'Qo‘shilmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
