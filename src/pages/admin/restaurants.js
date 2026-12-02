import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import AdminLayout from '../../components/admin/AdminLayout';

function toSlug(val) {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export default function AdminRestaurantsPage() {
  const router = useRouter();
  const [restaurants, setRestaurants] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0 });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  // Create / Edit Restaurant Modal State
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingRestaurant, setEditingRestaurant] = useState(null);
  const [formName, setFormName] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [formCuisine, setFormCuisine] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formDeliveryFee, setFormDeliveryFee] = useState('10000');
  const [formDeliveryTime, setFormDeliveryTime] = useState('25–35 daq');
  const [formMinOrder, setFormMinOrder] = useState('30000');
  const [formImage, setFormImage] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [formIsActive, setFormIsActive] = useState(true);
  const [formOwnerEmail, setFormOwnerEmail] = useState('');
  const [verifiedCreateOwner, setVerifiedCreateOwner] = useState(null);
  const [checkingCreateOwner, setCheckingCreateOwner] = useState(false);
  const [createOwnerCheckError, setCreateOwnerCheckError] = useState('');
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  // Assign Owner Modal State
  const [assignModalRestaurant, setAssignModalRestaurant] = useState(null);
  const [assignOwnerEmail, setAssignOwnerEmail] = useState('');
  const [verifiedAssignOwner, setVerifiedAssignOwner] = useState(null);
  const [checkingAssignOwner, setCheckingAssignOwner] = useState(false);
  const [assignError, setAssignError] = useState('');
  const [assignSuccess, setAssignSuccess] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);

  useEffect(() => {
    fetchRestaurants();
  }, []);

  const fetchRestaurants = async (searchOverride) => {
    try {
      const q = searchOverride !== undefined ? searchOverride : search;
      const query = q.trim() ? `?search=${encodeURIComponent(q.trim())}` : '';
      const res = await fetch(`/api/admin/restaurants${query}`);

      if (res.status === 401) {
        router.push('/sign-in');
        return;
      }
      if (res.status === 403) {
        setAccessDenied(true);
        return;
      }

      const data = await res.json();
      setRestaurants(data.restaurants || []);
      setUsers(data.users || []);
      setStats(data.stats || { total: 0, active: 0, inactive: 0 });
    } catch (err) {
      console.error('Error fetching restaurants:', err);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingRestaurant(null);
    setFormName('');
    setFormSlug('');
    setSlugTouched(false);
    setFormCuisine('');
    setFormAddress('');
    setFormPhone('');
    setFormDeliveryFee('10000');
    setFormDeliveryTime('25–35 daq');
    setFormMinOrder('30000');
    setFormImage('');
    setFormIsActive(true);
    setFormOwnerEmail('');
    setVerifiedCreateOwner(null);
    setCreateOwnerCheckError('');
    setFormError('');
    setShowFormModal(true);
  };

  const openEditModal = (rest) => {
    setEditingRestaurant(rest);
    setFormName(rest.name || '');
    setFormSlug(rest.slug || '');
    setSlugTouched(true);
    setFormCuisine(rest.cuisine || '');
    setFormAddress(rest.address || '');
    setFormPhone(rest.phone || '');
    setFormDeliveryFee(String(rest.deliveryFee ?? 10000));
    setFormDeliveryTime(rest.deliveryTime || '');
    setFormMinOrder(String(rest.minOrder ?? 30000));
    setFormImage(rest.image || '');
    setFormIsActive(Boolean(rest.isActive));
    setFormOwnerEmail('');
    setVerifiedCreateOwner(null);
    setCreateOwnerCheckError('');
    setFormError('');
    setShowFormModal(true);
  };

  const openAssignOwnerModal = (rest) => {
    setAssignModalRestaurant(rest);
    setAssignOwnerEmail('');
    setVerifiedAssignOwner(null);
    setAssignError('');
    setAssignSuccess('');
  };

  const handleVerifyOwnerEmail = async (emailVal, mode) => {
    const clean = (emailVal || '').trim().toLowerCase();
    if (!clean) return;

    if (mode === 'create') {
      setCheckingCreateOwner(true);
      setCreateOwnerCheckError('');
      setVerifiedCreateOwner(null);
    } else {
      setCheckingAssignOwner(true);
      setAssignError('');
      setVerifiedAssignOwner(null);
    }

    try {
      const res = await fetch(`/api/admin/restaurants?checkOwnerEmail=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (data.found && data.user) {
        if (mode === 'create') setVerifiedCreateOwner(data.user);
        else setVerifiedAssignOwner(data.user);
      } else {
        const msg = data.error || 'Bu email bilan foydalanuvchi topilmadi.';
        if (mode === 'create') setCreateOwnerCheckError(msg);
        else setAssignError(msg);
      }
    } catch {
      const msg = 'Emailni tekshirishda xatolik yuz berdi.';
      if (mode === 'create') setCreateOwnerCheckError(msg);
      else setAssignError(msg);
    } finally {
      if (mode === 'create') setCheckingCreateOwner(false);
      else setCheckingAssignOwner(false);
    }
  };

  const handleRestaurantImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Rasm hajmi 5 MB dan oshmasligi kerak.');
      return;
    }

    setFormError('');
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
        body: JSON.stringify({ dataUrl, folder: 'restaurants' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Rasmni yuklashda xatolik');
      setFormImage(data.url);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveRestaurant = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormLoading(true);

    try {
      const payload = {
        name: formName,
        slug: formSlug,
        cuisine: formCuisine || 'Restoran',
        address: formAddress,
        phone: formPhone,
        deliveryFee: parseInt(formDeliveryFee, 10),
        deliveryTime: formDeliveryTime,
        minOrder: formMinOrder !== '' ? parseInt(formMinOrder, 10) : 30000,
        ...(formImage ? { image: formImage } : {}),
        isActive: formIsActive,
      };

      let res;
      if (editingRestaurant) {
        res = await fetch('/api/admin/restaurants', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingRestaurant.id, ...payload }),
        });
      } else {
        if (!formOwnerEmail.trim()) {
          throw new Error('Restoran egasining email manzilini kiritish majburiy.');
        }
        payload.ownerEmail = formOwnerEmail.trim().toLowerCase();
        res = await fetch('/api/admin/restaurants', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Saqlashda xatolik yuz berdi.');
      }

      setShowFormModal(false);
      fetchRestaurants();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleAssignOwner = async (e) => {
    e.preventDefault();
    if (!assignModalRestaurant) return;
    setAssignError('');
    setAssignSuccess('');
    setAssignLoading(true);

    try {
      const res = await fetch('/api/admin/restaurants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'assign_owner',
          restaurantId: assignModalRestaurant.id,
          ownerEmail: assignOwnerEmail.trim().toLowerCase(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Ega biriktirishda xatolik yuz berdi.');
      }

      setAssignSuccess('Restoran egasi muvaffaqiyatli biriktirildi.');
      fetchRestaurants();
      setTimeout(() => {
        setAssignModalRestaurant(null);
      }, 700);
    } catch (err) {
      setAssignError(err.message);
    } finally {
      setAssignLoading(false);
    }
  };

  const formatPrice = (val) => new Intl.NumberFormat('uz-UZ').format(val || 0);

  const formatUserLabel = (u) => {
    const name = u.customerProfiles?.[0]?.fullName;
    const contact = u.phone || u.email || u.id;
    return name ? `${name} (${contact})` : contact;
  };

  if (loading) {
    return (
      <AdminLayout activePage="restaurants">
        <div className="py-20 text-center text-[#65746b]">Yuklanmoqda...</div>
      </AdminLayout>
    );
  }

  if (accessDenied) {
    return (
      <AdminLayout activePage="restaurants">
        <Head>
          <title>Ruxsat cheklangan · Admin Foodly</title>
        </Head>
        <div className="bg-white border border-[#e9ede9] rounded-[16px] p-10 text-center max-w-lg mx-auto mt-10">
          <h1 className="font-bold text-[#202d28] text-[22px] mb-2">Ruxsat berilmagan</h1>
          <p className="text-[#65746b] text-[14px] mb-6">
            Platforma restoranlarini boshqarish bo‘limiga faqat Super Admin kira oladi.
          </p>
          <Link
            href="/admin"
            className="inline-block bg-[#f35c2b] hover:bg-[#e04f20] text-white px-5 py-2.5 rounded-[10px] font-semibold text-[13px] transition-colors"
          >
            Boshqaruv paneliga qaytish
          </Link>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout activePage="restaurants">
      <Head>
        <title>Restoranlar · Admin Foodly</title>
      </Head>

      {/* Header and Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-bold text-[#202d28] text-[28px] lg:text-[30px]">
            Restoranlar
          </h1>
          <p className="text-[#65746b] text-[14px] mt-1">
            Platformadagi restoranlarni yaratish, tahrirlash va egalarini biriktirish.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="bg-[#f35c2b] hover:bg-[#e04f20] text-white px-5 py-2.5 rounded-[10px] font-semibold text-[13px] self-start sm:self-auto transition-colors"
        >
          + Yangi restoran qo‘shish
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Jami restoranlar</p>
          <p className="font-bold text-[#202d28] text-[27px]">{stats.total}</p>
        </div>
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Faol restoranlar</p>
          <p className="font-bold text-[#237b52] text-[27px]">{stats.active}</p>
        </div>
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Nofaol restoranlar</p>
          <p className="font-bold text-[#65746b] text-[27px]">{stats.inactive}</p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white border border-[#e9ede9] rounded-[12px] p-4 flex flex-col sm:flex-row items-center gap-3 mb-6">
        <input
          type="text"
          placeholder="Restoran nomi, slug, manzil yoki telefon bo‘yicha qidirish"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && fetchRestaurants()}
          className="flex-1 w-full h-[44px] px-4 rounded-[10px] border border-[#e9ede9] text-[13px] text-[#202d28] focus:outline-none focus:border-[#f35c2b]"
        />
        <button
          onClick={() => fetchRestaurants()}
          className="w-full sm:w-auto px-5 h-[44px] bg-[#f7f8f5] hover:bg-[#ebf4ec] border border-[#e9ede9] rounded-[10px] text-[13px] font-semibold text-[#202d28] transition-colors"
        >
          Qidirish
        </button>
      </div>

      {/* Restaurants Table */}
      <div className="bg-white border border-[#e9ede9] rounded-[12px] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#f7f8f5] text-[#65746b] font-semibold text-[12px] border-b border-[#e9ede9]">
              <th className="py-3.5 px-4">Restoran</th>
              <th className="py-3.5 px-4">Manzil va aloqa</th>
              <th className="py-3.5 px-4">Yetkazib berish</th>
              <th className="py-3.5 px-4">Egalari (OWNER)</th>
              <th className="py-3.5 px-4">Holat</th>
              <th className="py-3.5 px-4 text-right">Amallar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e9ede9] text-[13px] text-[#202d28]">
            {restaurants.length > 0 ? (
              restaurants.map((rest) => {
                const owners = (rest.memberships || []).filter((m) => m.role === 'OWNER');
                return (
                  <tr key={rest.id} className="hover:bg-gray-50 transition-colors">
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={rest.image || '/assets/78338e16-5d8d-4eeb-8acb-7af279ac020f.png'}
                          alt=""
                          className="w-10 h-10 rounded-lg object-cover shrink-0"
                        />
                        <div>
                          <div className="font-semibold text-[#202d28]">{rest.name}</div>
                          <div className="text-[11px] text-[#65746b]">/{rest.slug} · {rest.cuisine}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div>{rest.address}</div>
                      <div className="text-[11px] text-[#65746b]">{rest.phone || '—'}</div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="font-medium">{formatPrice(rest.deliveryFee)} so‘m</div>
                      <div className="text-[11px] text-[#65746b]">{rest.deliveryTime}</div>
                    </td>
                    <td className="py-4 px-4">
                      {owners.length > 0 ? (
                        <div className="space-y-1">
                          {owners.map((m) => (
                            <span
                              key={m.id}
                              className="inline-block bg-[#ebf4ec] text-[#237b52] text-[11px] font-semibold px-2 py-0.5 rounded-[6px] mr-1"
                            >
                              {formatUserLabel(m.user)}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[12px] text-[#65746b]">Biriktirilmagan</span>
                      )}
                    </td>
                    <td className="py-4 px-4">
                      {rest.isActive ? (
                        <span className="text-[#237b52] font-semibold text-[12px]">Faol</span>
                      ) : (
                        <span className="text-gray-400 font-semibold text-[12px]">Nofaol</span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        onClick={() => openEditModal(rest)}
                        className="px-3 py-1.5 border border-[#e9ede9] rounded-[8px] text-[12px] font-semibold text-[#202d28] hover:bg-[#f7f8f5] transition-colors"
                      >
                        Tahrirlash
                      </button>
                      <button
                        onClick={() => openAssignOwnerModal(rest)}
                        className="px-3 py-1.5 bg-[#fff4e8] text-[#f35c2b] rounded-[8px] text-[12px] font-semibold hover:bg-[#ffe8d1] transition-colors"
                      >
                        Ega biriktirish
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[#65746b]">
                  Restoranlar topilmadi.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Restaurant Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-[16px] max-w-[540px] w-full p-6 shadow-xl my-8">
            <h2 className="font-bold text-[#202d28] text-[20px] mb-4">
              {editingRestaurant ? 'Restoranni tahrirlash' : 'Yangi restoran qo‘shish'}
            </h2>

            {formError && (
              <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-lg text-[13px]">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveRestaurant} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                    Restoran nomi *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Masalan, Rayhon Milliy"
                    value={formName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormName(val);
                      if (!slugTouched) {
                        setFormSlug(toSlug(val));
                      }
                    }}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                </div>

                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                    Slug (URL manzil) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="rayhon-milliy"
                    value={formSlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setFormSlug(e.target.value);
                    }}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                    Oshxona turi
                  </label>
                  <input
                    type="text"
                    placeholder="Milliy taomlar · Fast food"
                    value={formCuisine}
                    onChange={(e) => setFormCuisine(e.target.value)}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                </div>

                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                    Telefon raqami *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="+998 71 200 11 22"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                  Manzil *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Amir Temur shoh ko‘chasi, 15"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                    Yetkazish narxi (so‘m) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={formDeliveryFee}
                    onChange={(e) => setFormDeliveryFee(e.target.value)}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                </div>

                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                    Yetkazish vaqti *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="25–35 daq"
                    value={formDeliveryTime}
                    onChange={(e) => setFormDeliveryTime(e.target.value)}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                </div>

                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                    Min. buyurtma (so‘m)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formMinOrder}
                    onChange={(e) => setFormMinOrder(e.target.value)}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                </div>
              </div>

              {!editingRestaurant && (
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                    Restoran egasining elektron pochtasi (majburiy) *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      required
                      placeholder="owner@example.com"
                      value={formOwnerEmail}
                      onChange={(e) => {
                        setFormOwnerEmail(e.target.value);
                        setVerifiedCreateOwner(null);
                        setCreateOwnerCheckError('');
                      }}
                      className="flex-1 h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                    />
                    <button
                      type="button"
                      onClick={() => handleVerifyOwnerEmail(formOwnerEmail, 'create')}
                      disabled={checkingCreateOwner || !formOwnerEmail.trim()}
                      className="px-4 h-[44px] bg-[#f7f8f5] hover:bg-[#ebf4ec] border border-[#e9ede9] rounded-[8px] text-[12px] font-semibold text-[#237b52] transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      {checkingCreateOwner ? 'Tekshirilmoqda...' : 'Tasdiqlash'}
                    </button>
                  </div>
                  {verifiedCreateOwner && (
                    <p className="text-[12px] text-[#237b52] font-medium mt-1.5">
                      ✓ Tasdiqlandi: {verifiedCreateOwner.fullName} ({verifiedCreateOwner.email})
                    </p>
                  )}
                  {createOwnerCheckError && (
                    <p className="text-[12px] text-red-600 mt-1.5">{createOwnerCheckError}</p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                  Restoran rasmi (kompyuterdan yuklash)
                </label>
                <div className="flex items-center gap-3">
                  {formImage && (
                    <img
                      src={formImage}
                      alt=""
                      className="w-12 h-12 rounded-lg object-cover border border-[#e9ede9] shrink-0"
                    />
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleRestaurantImageUpload}
                    disabled={uploadingImage}
                    className="block w-full text-[12px] text-[#65746b] file:mr-3 file:py-2 file:px-3 file:rounded-[8px] file:border-0 file:text-[12px] file:font-semibold file:bg-[#fff4e8] file:text-[#f35c2b] hover:file:bg-[#ffe8d1]"
                  />
                </div>
                {uploadingImage && (
                  <p className="text-[11px] text-[#237b52] mt-1">Rasm yuklanmoqda...</p>
                )}
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="w-4 h-4 accent-[#f35c2b]"
                />
                <span className="text-[13px] text-[#202d28] font-medium">
                  Restoran faol (mijozlarga ko‘rinadi)
                </span>
              </label>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#e9ede9]">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 border border-[#e9ede9] rounded-[8px] text-[13px] font-semibold text-[#202d28] hover:bg-gray-50"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-5 py-2 bg-[#f35c2b] hover:bg-[#e04f20] text-white rounded-[8px] text-[13px] font-semibold transition-colors disabled:opacity-60"
                >
                  {formLoading ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Owner Modal */}
      {assignModalRestaurant && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-[16px] max-w-[460px] w-full p-6 shadow-xl">
            <h2 className="font-bold text-[#202d28] text-[20px] mb-1">
              Restoran egasini biriktirish
            </h2>
            <p className="text-[13px] text-[#65746b] mb-4">
              {assignModalRestaurant.name} restoraniga mavjud foydalanuvchini OWNER sifatida biriktiring.
            </p>

            {assignError && (
              <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-lg text-[13px]">
                {assignError}
              </div>
            )}
            {assignSuccess && (
              <div className="mb-4 p-3 bg-[#ebf4ec] text-[#237b52] rounded-lg text-[13px]">
                {assignSuccess}
              </div>
            )}

            <form onSubmit={handleAssignOwner} className="space-y-4">
              <div>
                <label className="block text-[#65746b] font-medium text-[12px] mb-1">
                  Foydalanuvchi elektron pochtasi (email) *
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    placeholder="owner@example.com"
                    value={assignOwnerEmail}
                    onChange={(e) => {
                      setAssignOwnerEmail(e.target.value);
                      setVerifiedAssignOwner(null);
                      setAssignError('');
                    }}
                    className="flex-1 h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                  <button
                    type="button"
                    onClick={() => handleVerifyOwnerEmail(assignOwnerEmail, 'assign')}
                    disabled={checkingAssignOwner || !assignOwnerEmail.trim()}
                    className="px-4 h-[44px] bg-[#f7f8f5] hover:bg-[#ebf4ec] border border-[#e9ede9] rounded-[8px] text-[12px] font-semibold text-[#237b52] transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {checkingAssignOwner ? 'Tekshirilmoqda...' : 'Tasdiqlash'}
                  </button>
                </div>
                {verifiedAssignOwner && (
                  <p className="text-[12px] text-[#237b52] font-medium mt-1.5">
                    ✓ Tasdiqlandi: {verifiedAssignOwner.fullName} ({verifiedAssignOwner.email})
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#e9ede9]">
                <button
                  type="button"
                  onClick={() => setAssignModalRestaurant(null)}
                  className="px-4 py-2 border border-[#e9ede9] rounded-[8px] text-[13px] font-semibold text-[#202d28] hover:bg-gray-50"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={assignLoading || !assignOwnerEmail.trim()}
                  className="px-5 py-2 bg-[#f35c2b] hover:bg-[#e04f20] text-white rounded-[8px] text-[13px] font-semibold transition-colors disabled:opacity-60"
                >
                  {assignLoading ? 'Biriktirilmoqda...' : 'Biriktirish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
