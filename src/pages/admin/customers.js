import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import AdminLayout from '../../components/admin/AdminLayout';

export default function AdminCustomersPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState([]);
  const [stats, setStats] = useState({ totalCustomers: 0, registeredCustomers: 0, guestCustomers: 0 });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchCustomers = async () => {
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await fetch(`/api/admin/customers${q}`);
      if (res.status === 401 || res.status === 403) {
        router.push('/sign-in');
        return;
      }
      const data = await res.json();
      setCustomers(data.customers || []);
      setStats(data.stats || { totalCustomers: 0, registeredCustomers: 0, guestCustomers: 0 });
    } catch (err) {
      console.error('Error fetching customers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const formatPrice = (val) => new Intl.NumberFormat('uz-UZ').format(val || 0) + ' so‘m';
  const formatDate = (d) =>
    d
      ? new Date(d).toLocaleDateString('uz-UZ', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '—';

  return (
    <AdminLayout activePage="customers">
      <Head>
        <title>Mijozlar · Admin Foodly</title>
      </Head>

      <div className="mb-8">
        <h1 className="font-bold text-[#202d28] text-[28px] lg:text-[30px]">Mijozlar</h1>
        <p className="text-[#65746b] text-[14px] mt-1">
          Buyurtma bergan ro‘yxatdan o‘tgan va mehmon mijozlar tarixi.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Jami mijozlar</p>
          <p className="font-bold text-[#202d28] text-[27px]">{stats.totalCustomers}</p>
        </div>
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Ro‘yxatdan o‘tgan</p>
          <p className="font-bold text-[#237b52] text-[27px]">{stats.registeredCustomers}</p>
        </div>
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Mehmon mijozlar</p>
          <p className="font-bold text-[#f35c2b] text-[27px]">{stats.guestCustomers}</p>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white border border-[#e9ede9] rounded-[12px] p-4 flex flex-col sm:flex-row gap-3 mb-6">
        <input
          type="text"
          placeholder="Ism, telefon yoki email bo‘yicha qidirish"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && fetchCustomers()}
          className="flex-1 h-[44px] px-4 rounded-[10px] border border-[#e9ede9] text-[13px] text-[#202d28] outline-none focus:border-[#f35c2b]"
        />
        <button
          onClick={fetchCustomers}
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
              <th className="py-3.5 px-4">Mijoz</th>
              <th className="py-3.5 px-4">Aloqa</th>
              <th className="py-3.5 px-4">Turi</th>
              <th className="py-3.5 px-4">Buyurtmalar</th>
              <th className="py-3.5 px-4">Jami xarid</th>
              <th className="py-3.5 px-4 text-right">Oxirgi buyurtma</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e9ede9] text-[13px] text-[#202d28]">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[#65746b]">Yuklanmoqda...</td>
              </tr>
            ) : customers.length > 0 ? (
              customers.map((c) => (
                <tr key={c.key} className="hover:bg-gray-50 transition-colors">
                  <td className="py-4 px-4 font-semibold">{c.name}</td>
                  <td className="py-4 px-4">
                    <div>{c.phone}</div>
                    {c.email && <div className="text-[11px] text-[#65746b]">{c.email}</div>}
                  </td>
                  <td className="py-4 px-4">
                    {c.isRegistered ? (
                      <span className="bg-[#ebf4ec] text-[#237b52] text-[11px] font-semibold px-2 py-0.5 rounded">
                        Hisobli
                      </span>
                    ) : (
                      <span className="bg-[#f7f8f5] text-[#65746b] text-[11px] font-semibold px-2 py-0.5 rounded">
                        Mehmon
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-4 font-semibold">{c.ordersCount} ta</td>
                  <td className="py-4 px-4 font-medium">{formatPrice(c.totalSpent)}</td>
                  <td className="py-4 px-4 text-right text-[#65746b]">{formatDate(c.lastOrderAt)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[#65746b]">
                  Mijozlar topilmadi.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}
