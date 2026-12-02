import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import AdminLayout from '../../components/admin/AdminLayout';

export default function AdminCouriersPage() {
  const router = useRouter();
  const [couriers, setCouriers] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [stats, setStats] = useState({ total: 0, active: 0, deliveredTotal: 0 });
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Add Courier Modal
  const [showModal, setShowModal] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [scope, setScope] = useState('RESTAURANT');
  const [restaurantId, setRestaurantId] = useState('');
  const [modalError, setModalError] = useState('');
  const [modalLoading, setModalLoading] = useState(false);

  useEffect(() => {
    fetchCouriers();
  }, []);

  const fetchCouriers = async () => {
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await fetch(`/api/admin/couriers${q}`);
      if (res.status === 401 || res.status === 403) {
        router.push('/sign-in');
        return;
      }
      const data = await res.json();
      setCouriers(data.couriers || []);
      setRestaurants(data.restaurants || []);
      setStats(data.stats || { total: 0, active: 0, deliveredTotal: 0 });
      setIsSuperAdmin(Boolean(data.isSuperAdmin));
      if (data.restaurants?.length > 0 && !restaurantId) {
        setRestaurantId(data.restaurants[0].id);
      }
      if (data.isSuperAdmin) {
        setScope('PLATFORM');
      }
    } catch (err) {
      console.error('Error fetching couriers:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCourier = async (e) => {
    e.preventDefault();
    setModalError('');
    setModalLoading(true);

    try {
      const res = await fetch('/api/admin/couriers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          phone,
          email: email.trim() || null,
          password,
          scope: isSuperAdmin ? scope : 'RESTAURANT',
          restaurantId: scope === 'PLATFORM' && isSuperAdmin ? null : restaurantId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Kuryer yaratishda xatolik yuz berdi.');

      setShowModal(false);
      setFullName('');
      setPhone('');
      setEmail('');
      setPassword('');
      fetchCouriers();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setModalLoading(false);
    }
  };

  const handleToggleActive = async (courier) => {
    try {
      const body = courier.isPlatformCourier
        ? { courierId: courier.id, isActive: !courier.isActive }
        : courier.restaurants?.[0]
        ? { membershipId: courier.restaurants[0].membershipId, isActive: !courier.restaurants[0].isActive }
        : { courierId: courier.id, isActive: !courier.isActive };

      const res = await fetch('/api/admin/couriers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) fetchCouriers();
    } catch (err) {
      console.error('Error toggling courier:', err);
    }
  };

  return (
    <AdminLayout activePage="couriers">
      <Head>
        <title>Kuryerlar · Admin Foodly</title>
      </Head>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-bold text-[#202d28] text-[28px] lg:text-[30px]">Kuryerlar</h1>
          <p className="text-[#65746b] text-[14px] mt-1">
            Yangi kuryerlar yarating va buyurtmalarni yetkazib berishni boshqaring.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start sm:self-auto">
          <Link
            href="/courier"
            className="bg-white border border-[#e9ede9] hover:bg-gray-50 text-[#202d28] px-4 py-2.5 rounded-[10px] font-semibold text-[13px] transition-colors"
          >
            Kuryer paneli ↗
          </Link>
          <button
            onClick={() => {
              setModalError('');
              setShowModal(true);
            }}
            className="bg-[#f35c2b] hover:bg-[#e04f20] text-white px-5 py-2.5 rounded-[10px] font-semibold text-[13px] transition-colors"
          >
            + Yangi kuryer qo‘shish
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Jami kuryerlar</p>
          <p className="font-bold text-[#202d28] text-[27px]">{stats.total}</p>
        </div>
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Faol kuryerlar</p>
          <p className="font-bold text-[#237b52] text-[27px]">{stats.active}</p>
        </div>
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Yetkazilgan buyurtmalar</p>
          <p className="font-bold text-[#f35c2b] text-[27px]">{stats.deliveredTotal}</p>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white border border-[#e9ede9] rounded-[12px] p-4 flex flex-col sm:flex-row gap-3 mb-6">
        <input
          type="text"
          placeholder="Ism, telefon yoki email bo‘yicha qidirish"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && fetchCouriers()}
          className="flex-1 h-[44px] px-4 rounded-[10px] border border-[#e9ede9] text-[13px] text-[#202d28] outline-none focus:border-[#f35c2b]"
        />
        <button
          onClick={fetchCouriers}
          className="px-5 h-[44px] bg-[#f7f8f5] hover:bg-[#ebf4ec] border border-[#e9ede9] rounded-[10px] text-[13px] font-semibold text-[#202d28]"
        >
          Qidirish
        </button>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#e9ede9] rounded-[12px] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#f7f8f5] text-[#65746b] font-semibold text-[12px] border-b border-[#e9ede9]">
              <th className="py-3.5 px-4">Kuryer</th>
              <th className="py-3.5 px-4">Aloqa</th>
              <th className="py-3.5 px-4">Turi / Restoran</th>
              <th className="py-3.5 px-4">Faol / Yetkazilgan</th>
              <th className="py-3.5 px-4">Holat</th>
              <th className="py-3.5 px-4 text-right">Amal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e9ede9] text-[13px] text-[#202d28]">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[#65746b]">Yuklanmoqda...</td>
              </tr>
            ) : couriers.length > 0 ? (
              couriers.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                  <td className="py-4 px-4 font-semibold">{c.fullName}</td>
                  <td className="py-4 px-4">
                    <div>{c.phone || '—'}</div>
                    <div className="text-[11px] text-[#65746b]">{c.email || '—'}</div>
                  </td>
                  <td className="py-4 px-4">
                    {c.isPlatformCourier && (
                      <span className="inline-block bg-[#fff4e8] text-[#f35c2b] text-[11px] font-semibold px-2 py-0.5 rounded mr-1">
                        Platforma kuryeri
                      </span>
                    )}
                    {c.restaurants?.map((r) => (
                      <span
                        key={r.membershipId}
                        className="inline-block bg-[#ebf4ec] text-[#237b52] text-[11px] font-semibold px-2 py-0.5 rounded mr-1"
                      >
                        {r.restaurantName}
                      </span>
                    ))}
                  </td>
                  <td className="py-4 px-4">
                    <span className="font-semibold text-[#f35c2b]">{c.activeOrders}</span>
                    <span className="text-[#65746b]"> / </span>
                    <span className="font-semibold text-[#237b52]">{c.deliveredOrders}</span>
                  </td>
                  <td className="py-4 px-4">
                    {c.isActive ? (
                      <span className="text-[#237b52] font-semibold text-[12px]">Faol</span>
                    ) : (
                      <span className="text-gray-400 font-semibold text-[12px]">Nofaol</span>
                    )}
                  </td>
                  <td className="py-4 px-4 text-right">
                    <button
                      onClick={() => handleToggleActive(c)}
                      className="px-3 py-1.5 border border-[#e9ede9] rounded-[8px] text-[12px] font-semibold text-[#202d28] hover:bg-[#f7f8f5]"
                    >
                      {c.isActive ? 'To‘xtatish' : 'Faollashtirish'}
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[#65746b]">
                  Hozircha kuryerlar yo‘q. Yuqoridagi &quot;+ Yangi kuryer qo‘shish&quot; tugmasi orqali qo‘shing.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add Courier Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-[16px] max-w-[480px] w-full p-6 shadow-xl">
            <h2 className="font-bold text-[#202d28] text-[20px] mb-1">Yangi kuryer qo‘shish</h2>
            <p className="text-[12px] text-[#65746b] mb-4">
              Kuryer yaratilgach, u telefon/email va parol bilan kirib <b>/courier</b> panelidan ishlay oladi.
            </p>

            {modalError && (
              <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-lg text-[13px]">{modalError}</div>
            )}

            <form onSubmit={handleCreateCourier} className="space-y-4">
              <div>
                <label className="block text-[#65746b] font-medium text-[12px] mb-1">Ism va familiya *</label>
                <input
                  type="text"
                  required
                  placeholder="Masalan, Jasur Karimov"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">Telefon raqami *</label>
                  <input
                    type="text"
                    required
                    placeholder="+998 90 123 45 67"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                </div>
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">Email (ixtiyoriy)</label>
                  <input
                    type="email"
                    placeholder="kuryer@foodly.uz"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#65746b] font-medium text-[12px] mb-1">Parol (kamida 6 belgi) *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[8px] text-[13px] outline-none focus:border-[#f35c2b]"
                />
              </div>

              {isSuperAdmin && (
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">Kuryer turi</label>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value)}
                    className="w-full h-[44px] px-2 border border-[#e9ede9] rounded-[8px] text-[13px] bg-white outline-none"
                  >
                    <option value="PLATFORM">Platforma kuryeri (barcha restoranlar)</option>
                    <option value="RESTAURANT">Restoran kuryeri (bitta restoran)</option>
                  </select>
                </div>
              )}

              {(!isSuperAdmin || scope === 'RESTAURANT') && (
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">Restoran *</label>
                  <select
                    required
                    value={restaurantId}
                    onChange={(e) => setRestaurantId(e.target.value)}
                    className="w-full h-[44px] px-2 border border-[#e9ede9] rounded-[8px] text-[13px] bg-white outline-none"
                  >
                    {restaurants.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-[#e9ede9]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-[#e9ede9] rounded-[8px] text-[13px] font-semibold text-[#202d28] hover:bg-gray-50"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 bg-[#f35c2b] hover:bg-[#e04f20] text-white rounded-[8px] text-[13px] font-semibold disabled:opacity-60"
                >
                  {modalLoading ? 'Saqlanmoqda...' : 'Yaratish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
