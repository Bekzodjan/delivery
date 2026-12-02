import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import AdminLayout from '../../components/admin/AdminLayout';

export default function AdminSettingsPage() {
  const router = useRouter();
  const [account, setAccount] = useState(null);
  const [restaurants, setRestaurants] = useState([]);
  const [integrations, setIntegrations] = useState({});
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState({
    address: '',
    phone: '',
    deliveryFee: '10000',
    deliveryTime: '',
    minOrder: '30000',
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadRestaurantIntoForm = (rest) => {
    if (!rest) return;
    setSelectedId(rest.id);
    setForm({
      address: rest.address || '',
      phone: rest.phone || '',
      deliveryFee: String(rest.deliveryFee ?? 10000),
      deliveryTime: rest.deliveryTime || '',
      minOrder: String(rest.minOrder ?? 30000),
      isActive: Boolean(rest.isActive),
    });
  };

  useEffect(() => {
    fetch('/api/admin/settings')
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          router.push('/sign-in');
          return;
        }
        const data = await res.json();
        setAccount(data.account || null);
        setRestaurants(data.restaurants || []);
        setIntegrations(data.integrations || {});
        if (data.restaurants?.length > 0) {
          loadRestaurantIntoForm(data.restaurants[0]);
        }
      })
      .catch((err) => console.error('Error loading settings:', err))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedId) return;
    setSaving(true);
    setMessage('');
    setError('');

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurantId: selectedId,
          address: form.address,
          phone: form.phone,
          deliveryFee: parseInt(form.deliveryFee, 10),
          deliveryTime: form.deliveryTime,
          minOrder: parseInt(form.minOrder, 10),
          isActive: form.isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Saqlashda xatolik yuz berdi.');

      setRestaurants((prev) => prev.map((r) => (r.id === selectedId ? { ...r, ...data.restaurant } : r)));
      setMessage('Restoran sozlamalari muvaffaqiyatli saqlandi.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout activePage="settings">
      <Head>
        <title>Sozlamalar · Admin Foodly</title>
      </Head>

      <div className="mb-8">
        <h1 className="font-bold text-[#202d28] text-[28px] lg:text-[30px]">Sozlamalar</h1>
        <p className="text-[#65746b] text-[14px] mt-1">
          Restoran ish rejimi, yetkazish narxlari va tizim integratsiyalari holati.
        </p>
      </div>

      {loading ? (
        <div className="py-20 text-center text-[#65746b]">Yuklanmoqda...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Restaurant Operational Settings */}
          <div className="lg:col-span-2 bg-white border border-[#e9ede9] rounded-[16px] p-6">
            <h2 className="font-bold text-[#202d28] text-[18px] mb-4">Restoran sozlamalari</h2>

            {restaurants.length === 0 ? (
              <p className="text-[13px] text-[#65746b]">Tahrirlash uchun restoran topilmadi.</p>
            ) : (
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">Restoranni tanlang</label>
                  <select
                    value={selectedId}
                    onChange={(e) => {
                      const found = restaurants.find((r) => r.id === e.target.value);
                      loadRestaurantIntoForm(found);
                      setMessage('');
                      setError('');
                    }}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[10px] text-[13px] bg-white outline-none"
                  >
                    {restaurants.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>

                {message && (
                  <div className="p-3 bg-[#ebf4ec] text-[#237b52] rounded-lg text-[13px]">{message}</div>
                )}
                {error && (
                  <div className="p-3 bg-red-50 text-red-600 rounded-lg text-[13px]">{error}</div>
                )}

                <div>
                  <label className="block text-[#65746b] font-medium text-[12px] mb-1">Manzil *</label>
                  <input
                    type="text"
                    required
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[10px] text-[13px] outline-none focus:border-[#f35c2b]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#65746b] font-medium text-[12px] mb-1">Telefon *</label>
                    <input
                      type="text"
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[10px] text-[13px] outline-none focus:border-[#f35c2b]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#65746b] font-medium text-[12px] mb-1">Yetkazish vaqti *</label>
                    <input
                      type="text"
                      required
                      value={form.deliveryTime}
                      onChange={(e) => setForm({ ...form, deliveryTime: e.target.value })}
                      className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[10px] text-[13px] outline-none focus:border-[#f35c2b]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#65746b] font-medium text-[12px] mb-1">Bazaviy yetkazish narxi (so‘m)</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={form.deliveryFee}
                      onChange={(e) => setForm({ ...form, deliveryFee: e.target.value })}
                      className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[10px] text-[13px] outline-none focus:border-[#f35c2b]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#65746b] font-medium text-[12px] mb-1">Minimal buyurtma (so‘m)</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={form.minOrder}
                      onChange={(e) => setForm({ ...form, minOrder: e.target.value })}
                      className="w-full h-[44px] px-3 border border-[#e9ede9] rounded-[10px] text-[13px] outline-none focus:border-[#f35c2b]"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="w-4 h-4 accent-[#f35c2b]"
                  />
                  <span className="text-[13px] text-[#202d28] font-medium">
                    Restoran faol (buyurtmalar qabul qiladi)
                  </span>
                </label>

                <div className="pt-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-[#f35c2b] hover:bg-[#e04f20] text-white px-6 py-2.5 rounded-[10px] font-semibold text-[13px] disabled:opacity-60"
                  >
                    {saving ? 'Saqlanmoqda...' : 'O‘zgarishlarni saqlash'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Account & Integrations Status */}
          <div className="space-y-6">
            {account && (
              <div className="bg-white border border-[#e9ede9] rounded-[16px] p-6">
                <h3 className="font-bold text-[#202d28] text-[16px] mb-3">Joriy hisob</h3>
                <div className="space-y-1.5 text-[13px]">
                  <p className="font-semibold text-[#202d28]">{account.fullName}</p>
                  {account.email && <p className="text-[#65746b]">{account.email}</p>}
                  {account.phone && <p className="text-[#65746b]">{account.phone}</p>}
                  <span className="inline-block mt-2 bg-[#ebf4ec] text-[#237b52] text-[11px] font-bold px-2.5 py-1 rounded">
                    {account.globalRole}
                  </span>
                </div>
              </div>
            )}

            <div className="bg-white border border-[#e9ede9] rounded-[16px] p-6">
              <h3 className="font-bold text-[#202d28] text-[16px] mb-3">Tizim integratsiyalari</h3>
              <div className="space-y-2.5 text-[13px]">
                {[
                  { label: 'Neon PostgreSQL', ok: integrations.database },
                  { label: 'Neon Object Storage', ok: integrations.objectStorage },
                  { label: 'Upstash Redis (Rate Limit)', ok: integrations.rateLimiting },
                  { label: 'Telegram Bot', ok: integrations.telegramBot },
                  { label: 'Yandex Maps', ok: integrations.yandexMaps },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between">
                    <span className="text-[#202d28]">{item.label}</span>
                    {item.ok ? (
                      <span className="text-[#237b52] font-semibold text-[12px]">● Ulangan</span>
                    ) : (
                      <span className="text-[#65746b] text-[12px]">○ Sozlanmagan</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
