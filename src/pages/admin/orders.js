import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import AdminLayout from '../../components/admin/AdminLayout';

export default function AdminOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [statusCounts, setStatusCounts] = useState({});
  const [activeStatus, setActiveStatus] = useState('ALL');
  const [selectedRestaurant, setSelectedRestaurant] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrders();
  }, [activeStatus, selectedRestaurant]);

  const fetchOrders = async () => {
    try {
      const query = new URLSearchParams({
        status: activeStatus,
        restaurantId: selectedRestaurant,
        search,
      }).toString();

      const res = await fetch(`/api/admin/orders?${query}`);
      if (res.status === 401 || res.status === 403) {
        router.push('/sign-in');
        return;
      }
      const data = await res.json();
      setOrders(data.orders || []);
      setRestaurants(data.restaurants || []);
      setCouriers(data.couriers || []);
      setStatusCounts(data.statusCounts || {});
    } catch (err) {
      console.error('Error fetching admin orders:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (orderId, newStatus) => {
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status: newStatus }),
      });
      if (res.ok) {
        fetchOrders();
      } else {
        const data = await res.json().catch(() => ({}));
        if (data.error) alert(data.error);
      }
    } catch (err) {
      console.error('Error updating order:', err);
    }
  };

  const handleAssignCourier = async (orderId, courierId) => {
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, courierId: courierId || null }),
      });
      if (res.ok) {
        fetchOrders();
      } else {
        const data = await res.json().catch(() => ({}));
        if (data.error) alert(data.error);
      }
    } catch (err) {
      console.error('Error assigning courier:', err);
    }
  };

  const formatCourierLabel = (c) => {
    const name = c.customerProfiles?.[0]?.fullName;
    const contact = c.phone || c.email || c.id;
    return name ? `${name} (${contact})` : contact;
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
      case 'CANCELLED':
        return <span className="text-red-500 font-semibold text-[13px]">Bekor qilingan</span>;
      default:
        return <span className="text-[#65746b] font-semibold text-[13px]">Yangi</span>;
    }
  };

  return (
    <AdminLayout activePage="orders">
      <Head>
        <title>Buyurtmalar · Admin Foodly</title>
      </Head>

      {/* Header title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-bold text-[#202d28] text-[28px] lg:text-[30px]">
            Buyurtmalar
          </h1>
          <p className="text-[#65746b] text-[14px] mt-1">
            Barcha buyurtmalarni bir joyda kuzating va boshqaring.
          </p>
        </div>
        <button className="bg-white border border-[#e9ede9] px-4 py-2.5 rounded-[10px] text-[#202d28] font-semibold text-[13px] self-start sm:self-auto hover:bg-gray-50">
          Eksport qilish ↓
        </button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-3 overflow-x-auto pb-2 mb-6">
        {[
          { key: 'ALL', label: `Barchasi · ${statusCounts.ALL || 0}` },
          { key: 'PENDING', label: `Yangi · ${statusCounts.PENDING || 0}` },
          { key: 'PREPARING', label: `Tayyorlanmoqda · ${statusCounts.PREPARING || 0}` },
          { key: 'ON_THE_WAY', label: `Yo‘lda · ${statusCounts.ON_THE_WAY || 0}` },
          { key: 'DELIVERED', label: `Yetkazilgan · ${statusCounts.DELIVERED || 0}` },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveStatus(tab.key)}
            className={`h-[44px] px-5 rounded-[10px] font-semibold text-[13px] whitespace-nowrap transition-colors ${
              activeStatus === tab.key
                ? 'bg-[#f35c2b] text-white'
                : 'bg-white border border-[#e9ede9] text-[#202d28] hover:bg-gray-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-[#e9ede9] rounded-[12px] p-4 flex flex-col md:flex-row items-center gap-4 mb-6">
        <div className="flex-1 w-full">
          <input
            type="text"
            placeholder="Buyurtma yoki mijozni qidirish"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchOrders()}
            className="w-full h-[44px] px-4 rounded-[10px] border border-[#e9ede9] text-[13px] text-[#202d28] focus:outline-none focus:border-[#f35c2b]"
          />
        </div>

        <div className="w-full md:w-auto">
          <select
            value={selectedRestaurant}
            onChange={(e) => setSelectedRestaurant(e.target.value)}
            className="w-full md:w-[240px] h-[44px] px-3 rounded-[10px] border border-[#e9ede9] bg-white text-[13px] text-[#202d28] focus:outline-none"
          >
            <option value="ALL">Barcha restoranlar</option>
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>

        <div className="text-[#65746b] text-[12px] font-medium whitespace-nowrap">
          {orders.length} ta natija
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-[#e9ede9] rounded-[12px] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#f7f8f5] text-[#65746b] font-semibold text-[12px] border-b border-[#e9ede9]">
              <th className="py-3.5 px-4">Buyurtma</th>
              <th className="py-3.5 px-4">Mijoz</th>
              <th className="py-3.5 px-4">Restoran</th>
              <th className="py-3.5 px-4">Summa</th>
              <th className="py-3.5 px-4">Kuryer</th>
              <th className="py-3.5 px-4">Holat</th>
              <th className="py-3.5 px-4 text-right">Amal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e9ede9] text-[13px] text-[#202d28]">
            {orders.length > 0 ? (
              orders.map((ord) => (
                <tr key={ord.id} className="hover:bg-gray-50 transition-colors">
                  <td className="py-4 px-4 font-semibold">{ord.orderNumber}</td>
                  <td className="py-4 px-4">
                    <div>{ord.customerProfile?.fullName || ord.customerName || 'Mijoz'}</div>
                    <div className="text-[#65746b] text-[11px]">{ord.customerProfile?.contactPhone || ord.phoneNumber || '—'}</div>
                  </td>
                  <td className="py-4 px-4">{ord.restaurant?.name || '—'}</td>
                  <td className="py-4 px-4 font-medium">{formatPrice(ord.totalPrice)} so‘m</td>
                  <td className="py-4 px-4">
                    <select
                      value={ord.courierId || ''}
                      onChange={(e) => handleAssignCourier(ord.id, e.target.value)}
                      className="border border-[#e9ede9] rounded-[8px] px-2 py-1 text-[12px] bg-white text-[#202d28] focus:outline-none max-w-[160px]"
                    >
                      <option value="">Biriktirilmagan</option>
                      {couriers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {formatCourierLabel(c)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-4 px-4">{getStatusBadge(ord.status)}</td>
                  <td className="py-4 px-4 text-right">
                    <select
                      value={ord.status}
                      onChange={(e) => handleStatusUpdate(ord.id, e.target.value)}
                      className="border border-[#e9ede9] rounded-[8px] px-2 py-1 text-[12px] bg-white text-[#202d28] focus:outline-none"
                    >
                      <option value="PENDING">Yangi</option>
                      <option value="ACCEPTED">Qabul qilindi</option>
                      <option value="PREPARING">Tayyorlanmoqda</option>
                      <option value="ON_THE_WAY">Yo‘lda</option>
                      <option value="DELIVERED">Yetkazilgan</option>
                      <option value="CANCELLED">Bekor qilingan</option>
                    </select>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="py-12 text-center text-[#65746b]">
                  Mos keluvchi buyurtmalar topilmadi.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}
