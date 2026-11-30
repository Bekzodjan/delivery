import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import AdminLayout from '../../components/admin/AdminLayout';

export default function AdminOverviewPage() {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOverview();
  }, []);

  const fetchOverview = async () => {
    try {
      const res = await fetch('/api/admin/overview');
      if (res.status === 401 || res.status === 403) {
        router.push('/sign-in');
        return;
      }
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error('Failed to load admin overview:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (val) => new Intl.NumberFormat('uz-UZ').format(val || 0);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'DELIVERED':
        return <span className="text-[#237b52] font-semibold text-[13px]">Yetkazilgan</span>;
      case 'PREPARING':
        return <span className="text-[#f35c2b] font-semibold text-[13px]">Tayyorlanmoqda</span>;
      case 'ON_THE_WAY':
        return <span className="text-[#f35c2b] font-semibold text-[13px]">Yo‘lda</span>;
      default:
        return <span className="text-[#65746b] font-semibold text-[13px]">Yangi</span>;
    }
  };

  if (loading) {
    return (
      <AdminLayout activePage="overview">
        <div className="py-20 text-center text-[#65746b]">Yuklanmoqda...</div>
      </AdminLayout>
    );
  }

  const { metrics, topRestaurants, recentOrders } = data || {};

  return (
    <AdminLayout activePage="overview">
      <Head>
        <title>Umumiy ko‘rsatkichlar · Admin Foodly</title>
      </Head>

      {/* Title & Date Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-bold text-[#202d28] text-[28px] lg:text-[30px]">
            Umumiy ko‘rsatkichlar
          </h1>
          <p className="text-[#65746b] text-[14px] mt-1">
            Bugungi faoliyat va buyurtmalar haqida qisqacha.
          </p>
        </div>
        <div className="bg-white border border-[#e9ede9] px-4 py-2.5 rounded-[10px] text-[#202d28] font-semibold text-[13px] self-start sm:self-auto">
          Bugun ⌄
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {/* Card 1 */}
        <div className="bg-white border border-[#e9ede9] rounded-[16px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Bugungi tushum</p>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="font-bold text-[#202d28] text-[28px]">
              {formatPrice(metrics?.totalRevenue || 12480000)}
            </span>
            <span className="text-[#65746b] text-[12px]">so‘m</span>
          </div>
          <p className="text-[#237b52] font-medium text-[11px]">
            ↑ 18,6% kechagiga nisbatan
          </p>
        </div>

        {/* Card 2 */}
        <div className="bg-white border border-[#e9ede9] rounded-[16px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Buyurtmalar</p>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="font-bold text-[#202d28] text-[28px]">
              {metrics?.totalOrders || 128}
            </span>
            <span className="text-[#65746b] text-[12px]">ta</span>
          </div>
          <p className="text-[#237b52] font-medium text-[11px]">
            ↑ 12,3% kechagiga nisbatan
          </p>
        </div>

        {/* Card 3 */}
        <div className="bg-white border border-[#e9ede9] rounded-[16px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Faol taomlar</p>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="font-bold text-[#202d28] text-[28px]">
              {metrics?.productsCount || 36}
            </span>
            <span className="text-[#65746b] text-[12px]">ta</span>
          </div>
          <p className="text-[#237b52] font-medium text-[11px]">
            ↑ 8,2% kechagiga nisbatan
          </p>
        </div>

        {/* Card 4 */}
        <div className="bg-white border border-[#e9ede9] rounded-[16px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">O‘rtacha chek</p>
          <div className="flex items-baseline gap-2 mb-2">
            <span className="font-bold text-[#202d28] text-[28px]">
              {formatPrice(metrics?.averageCheck || 97500)}
            </span>
            <span className="text-[#65746b] text-[12px]">so‘m</span>
          </div>
          <p className="text-[#237b52] font-medium text-[11px]">
            ↑ 5,6% kechagiga nisbatan
          </p>
        </div>
      </div>

      {/* Middle Row: Revenue Chart & Top Restaurants */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
        {/* Weekly Revenue Chart */}
        <div className="lg:col-span-8 bg-white border border-[#e9ede9] rounded-[16px] p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-semibold text-[#202d28] text-[18px]">Haftalik tushum</h3>
            <span className="text-[#65746b] font-medium text-[12px]">So‘nggi 7 kun</span>
          </div>

          {/* Bar Chart Visualization */}
          <div className="h-[180px] flex items-end justify-between gap-4 pt-4 border-b border-[#e9ede9]">
            {[
              { day: 'Du', height: '60%', active: false },
              { day: 'Se', height: '80%', active: false },
              { day: 'Ch', height: '70%', active: false },
              { day: 'Pa', height: '95%', active: false },
              { day: 'Ju', height: '85%', active: false },
              { day: 'Sh', height: '100%', active: false },
              { day: 'Ya', height: '90%', active: true },
            ].map((col, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2">
                <div
                  style={{ height: col.height }}
                  className={`w-full max-w-[42px] rounded-[6px] transition-all ${
                    col.active ? 'bg-[#f35c2b]' : 'bg-[#fbd8c7]'
                  }`}
                />
                <span className="text-[#65746b] font-medium text-[11px]">{col.day}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Restaurants */}
        <div className="lg:col-span-4 bg-white border border-[#e9ede9] rounded-[16px] p-6">
          <h3 className="font-semibold text-[#202d28] text-[18px] mb-6">Top restoranlar</h3>
          <div className="space-y-6">
            {(topRestaurants && topRestaurants.length > 0 ? topRestaurants : [
              { name: 'Burger House', ordersCount: 42, percentage: 32 },
              { name: 'Besh Qozon', ordersCount: 35, percentage: 27 },
              { name: 'Bellissimo Pizza', ordersCount: 28, percentage: 22 },
            ]).map((rest, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <div>
                  <h4 className="font-semibold text-[#202d28] text-[14px]">{rest.name}</h4>
                  <p className="text-[#65746b] text-[11px] mt-0.5">{rest.ordersCount} buyurtma</p>
                </div>
                <span className="font-bold text-[#f35c2b] text-[15px]">{rest.percentage}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Orders Section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-[#202d28] text-[20px]">So‘nggi buyurtmalar</h3>
          <Link href="/admin/orders" className="text-[#f35c2b] font-semibold text-[13px] hover:underline">
            Barchasini ko‘rish →
          </Link>
        </div>

        <div className="bg-white border border-[#e9ede9] rounded-[12px] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f7f8f5] text-[#65746b] font-semibold text-[12px] border-b border-[#e9ede9]">
                <th className="py-3 px-4">Buyurtma</th>
                <th className="py-3 px-4">Mijoz</th>
                <th className="py-3 px-4">Restoran</th>
                <th className="py-3 px-4">Summa</th>
                <th className="py-3 px-4">Holat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e9ede9] text-[13px] text-[#202d28]">
              {recentOrders && recentOrders.length > 0 ? (
                recentOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-gray-50 transition-colors">
                    <td className="py-3.5 px-4 font-semibold">{ord.orderNumber}</td>
                    <td className="py-3.5 px-4">{ord.customerProfile?.fullName || 'Mehmon'}</td>
                    <td className="py-3.5 px-4">{ord.restaurant?.name || '—'}</td>
                    <td className="py-3.5 px-4 font-medium">{formatPrice(ord.totalPrice)} so‘m</td>
                    <td className="py-3.5 px-4">{getStatusBadge(ord.status)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#65746b]">
                    Hozircha buyurtmalar yo‘q.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}
