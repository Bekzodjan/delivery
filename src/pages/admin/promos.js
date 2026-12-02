import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import AdminLayout from '../../components/admin/AdminLayout';

export default function AdminPromosPage() {
  const router = useRouter();
  const [promos, setPromos] = useState([]);
  const [stats, setStats] = useState({ usageCount: 0, totalDiscountGiven: 0, totalRevenueWithPromo: 0 });
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/promos')
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          router.push('/sign-in');
          return;
        }
        const data = await res.json();
        setPromos(data.promos || []);
        setStats(data.stats || { usageCount: 0, totalDiscountGiven: 0, totalRevenueWithPromo: 0 });
        setRecentOrders(data.recentPromoOrders || []);
      })
      .catch((err) => console.error('Error loading promos:', err))
      .finally(() => setLoading(false));
  }, []);

  const formatPrice = (val) => new Intl.NumberFormat('uz-UZ').format(val || 0) + ' so‘m';

  return (
    <AdminLayout activePage="promos">
      <Head>
        <title>Aksiyalar · Admin Foodly</title>
      </Head>

      <div className="mb-8">
        <h1 className="font-bold text-[#202d28] text-[28px] lg:text-[30px]">Aksiyalar va promokodlar</h1>
        <p className="text-[#65746b] text-[14px] mt-1">
          Faol promokod qoidalari va chegirmalardan foydalanish statistikasi.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Ishlatilgan soni</p>
          <p className="font-bold text-[#202d28] text-[27px]">{stats.usageCount} ta</p>
        </div>
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Jami berilgan chegirma</p>
          <p className="font-bold text-[#f35c2b] text-[27px]">{formatPrice(stats.totalDiscountGiven)}</p>
        </div>
        <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
          <p className="text-[#65746b] font-medium text-[13px] mb-2">Promokodli buyurtmalar tushumi</p>
          <p className="font-bold text-[#237b52] text-[27px]">{formatPrice(stats.totalRevenueWithPromo)}</p>
        </div>
      </div>

      {/* Active Promos */}
      <div className="bg-white border border-[#e9ede9] rounded-[14px] p-6 mb-8">
        <h2 className="font-bold text-[#202d28] text-[17px] mb-4">Faol promokodlar</h2>
        <div className="space-y-3">
          {promos.map((p) => (
            <div
              key={p.code}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-[#f7f8f5] border border-[#e9ede9] rounded-[12px]"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#f35c2b] bg-[#fff4e8] px-2.5 py-1 rounded text-[13px]">
                    {p.code}
                  </span>
                  <span className="bg-[#ebf4ec] text-[#237b52] text-[11px] font-semibold px-2 py-0.5 rounded">
                    Faol
                  </span>
                </div>
                <p className="text-[13px] text-[#202d28] font-medium mt-1.5">{p.title}</p>
                <p className="text-[12px] text-[#65746b]">
                  Minimal buyurtma: {formatPrice(p.minOrderAmount)} · 1 foydalanuvchi / telefon uchun {p.limitPerUser} marta
                </p>
              </div>
              <div className="text-right font-bold text-[#237b52] text-[16px]">
                −{formatPrice(p.discountAmount)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Promo Orders */}
      <div className="bg-white border border-[#e9ede9] rounded-[12px] overflow-x-auto">
        <div className="p-4 border-b border-[#e9ede9]">
          <h3 className="font-bold text-[#202d28] text-[15px]">Promokod bilan berilgan buyurtmalar</h3>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#f7f8f5] text-[#65746b] font-semibold text-[12px] border-b border-[#e9ede9]">
              <th className="py-3.5 px-4">Buyurtma</th>
              <th className="py-3.5 px-4">Mijoz</th>
              <th className="py-3.5 px-4">Restoran</th>
              <th className="py-3.5 px-4">Chegirma</th>
              <th className="py-3.5 px-4 text-right">Jami summa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e9ede9] text-[13px] text-[#202d28]">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-[#65746b]">Yuklanmoqda...</td>
              </tr>
            ) : recentOrders.length > 0 ? (
              recentOrders.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className="py-3.5 px-4 font-semibold">{o.orderNumber}</td>
                  <td className="py-3.5 px-4">
                    <div>{o.customerName}</div>
                    <div className="text-[11px] text-[#65746b]">{o.phoneNumber}</div>
                  </td>
                  <td className="py-3.5 px-4">{o.restaurantName}</td>
                  <td className="py-3.5 px-4 font-semibold text-[#237b52]">−{formatPrice(o.discountAmount)}</td>
                  <td className="py-3.5 px-4 text-right font-semibold">{formatPrice(o.totalPrice)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="py-10 text-center text-[#65746b]">
                  Hozircha promokod ishlatilgan buyurtmalar yo‘q.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}
