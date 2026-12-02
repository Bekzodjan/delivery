import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import AdminLayout from '../../components/admin/AdminLayout';

export default function AdminReportsPage() {
  const router = useRouter();
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/reports?range=${range}`)
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          router.push('/sign-in');
          return;
        }
        const json = await res.json();
        setData(json);
      })
      .catch((err) => console.error('Error loading reports:', err))
      .finally(() => setLoading(false));
  }, [range]);

  const formatPrice = (val) => new Intl.NumberFormat('uz-UZ').format(val || 0) + ' so‘m';

  const handleExportCsv = () => {
    if (!data?.daily?.length) return;
    const rows = [
      ['Sana', 'Buyurtmalar', 'Yetkazilgan', 'Tushum (so‘m)'],
      ...data.daily.map((d) => [d.date, d.ordersCount, d.deliveredCount, d.revenue]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `foodly-hisobot-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = data?.summary || {};

  return (
    <AdminLayout activePage="reports">
      <Head>
        <title>Hisobotlar · Admin Foodly</title>
      </Head>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-bold text-[#202d28] text-[28px] lg:text-[30px]">Hisobotlar</h1>
          <p className="text-[#65746b] text-[14px] mt-1">
            Savdo, buyurtmalar va kunlik tushum tahlili.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div className="flex bg-white border border-[#e9ede9] rounded-[10px] p-1">
            {[
              { key: '7d', label: '7 kun' },
              { key: '30d', label: '30 kun' },
              { key: 'all', label: 'Barchasi' },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setRange(t.key)}
                className={`px-3.5 py-1.5 rounded-[8px] text-[12px] font-semibold transition-colors ${
                  range === t.key ? 'bg-[#f35c2b] text-white' : 'text-[#65746b] hover:text-[#202d28]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            onClick={handleExportCsv}
            disabled={!data?.daily?.length}
            className="bg-white border border-[#e9ede9] hover:bg-gray-50 px-4 py-2 rounded-[10px] text-[13px] font-semibold text-[#202d28] disabled:opacity-50"
          >
            CSV yuklash ↓
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-[#65746b]">Yuklanmoqda...</div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
            <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
              <p className="text-[#65746b] text-[13px] font-medium mb-1">Umumiy savdo</p>
              <p className="font-bold text-[#202d28] text-[22px]">{formatPrice(summary.grossRevenue)}</p>
              <p className="text-[11px] text-[#237b52] mt-1">
                Yetkazilgan: {formatPrice(summary.deliveredRevenue)}
              </p>
            </div>
            <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
              <p className="text-[#65746b] text-[13px] font-medium mb-1">Buyurtmalar</p>
              <p className="font-bold text-[#202d28] text-[22px]">{summary.totalOrders || 0} ta</p>
              <p className="text-[11px] text-[#65746b] mt-1">
                Yetkazilgan: {summary.deliveredOrders || 0} · Bekor: {summary.cancelledOrders || 0}
              </p>
            </div>
            <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
              <p className="text-[#65746b] text-[13px] font-medium mb-1">O‘rtacha chek</p>
              <p className="font-bold text-[#f35c2b] text-[22px]">{formatPrice(summary.averageCheck)}</p>
            </div>
            <div className="bg-white border border-[#e9ede9] rounded-[14px] p-5">
              <p className="text-[#65746b] text-[13px] font-medium mb-1">Yetkazish / Chegirma</p>
              <p className="font-bold text-[#202d28] text-[18px]">{formatPrice(summary.totalDeliveryFees)}</p>
              <p className="text-[11px] text-[#237b52] mt-1">
                Chegirmalar: −{formatPrice(summary.totalDiscounts)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* By Restaurant */}
            <div className="bg-white border border-[#e9ede9] rounded-[12px] overflow-x-auto">
              <div className="p-4 border-b border-[#e9ede9]">
                <h2 className="font-bold text-[#202d28] text-[15px]">Restoranlar kesimida</h2>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#f7f8f5] text-[#65746b] font-semibold text-[12px] border-b border-[#e9ede9]">
                    <th className="py-3 px-4">Restoran</th>
                    <th className="py-3 px-4">Buyurtmalar</th>
                    <th className="py-3 px-4 text-right">Tushum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e9ede9] text-[13px] text-[#202d28]">
                  {(data?.byRestaurant || []).length > 0 ? (
                    data.byRestaurant.map((r) => (
                      <tr key={r.restaurantId} className="hover:bg-gray-50">
                        <td className="py-3.5 px-4 font-semibold">{r.restaurantName}</td>
                        <td className="py-3.5 px-4">
                          {r.ordersCount} ta ({r.deliveredCount} yetkazilgan)
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold">{formatPrice(r.revenue)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="py-10 text-center text-[#65746b]">Ma’lumot yo‘q</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Daily Breakdown */}
            <div className="bg-white border border-[#e9ede9] rounded-[12px] overflow-x-auto">
              <div className="p-4 border-b border-[#e9ede9]">
                <h2 className="font-bold text-[#202d28] text-[15px]">Kunlik hisobot</h2>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#f7f8f5] text-[#65746b] font-semibold text-[12px] border-b border-[#e9ede9]">
                    <th className="py-3 px-4">Sana</th>
                    <th className="py-3 px-4">Buyurtmalar</th>
                    <th className="py-3 px-4 text-right">Tushum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e9ede9] text-[13px] text-[#202d28]">
                  {(data?.daily || []).length > 0 ? (
                    data.daily.map((d) => (
                      <tr key={d.date} className="hover:bg-gray-50">
                        <td className="py-3.5 px-4 font-medium">{d.date}</td>
                        <td className="py-3.5 px-4">
                          {d.ordersCount} ta ({d.deliveredCount} yetkazilgan)
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold">{formatPrice(d.revenue)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="py-10 text-center text-[#65746b]">Ma’lumot yo‘q</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
