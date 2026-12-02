import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Bike,
  MapPin,
  Phone,
  Store,
  CheckCircle,
  RefreshCw,
  Package,
  LogOut,
  PlusCircle,
} from 'lucide-react';

export default function CourierDashboardPage() {
  const router = useRouter();
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({ available: 0, active: 0, onTheWay: 0, delivered: 0, total: 0 });
  const [filter, setFilter] = useState('AVAILABLE'); // AVAILABLE | ACTIVE | DELIVERED
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const initialAutoSwitchedRef = useRef(false);

  const fetchOrders = async (isManual = false, filterOverride = null) => {
    const activeFilter = filterOverride || filter;
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch(`/api/courier/orders?status=${activeFilter}`);
      if (res.status === 401) {
        router.push('/sign-in');
        return;
      }
      if (res.status === 403) {
        setAccessDenied(true);
        return;
      }
      const data = await res.json();
      const nextStats = data.stats || { available: 0, active: 0, onTheWay: 0, delivered: 0, total: 0 };
      setOrders(data.orders || []);
      setStats(nextStats);

      // On first load, if courier already has active assigned orders, switch to ACTIVE automatically
      if (!initialAutoSwitchedRef.current) {
        initialAutoSwitchedRef.current = true;
        if (activeFilter === 'AVAILABLE' && nextStats.active > 0 && nextStats.available === 0) {
          setFilter('ACTIVE');
        }
      }
    } catch (err) {
      console.error('Error loading courier orders:', err);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [filter]);

  useEffect(() => {
    const interval = setInterval(() => fetchOrders(), 15000);
    return () => clearInterval(interval);
  }, [filter]);

  const handleClaimOrder = async (orderId) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch('/api/courier/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, action: 'claim' }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Buyurtmani olishda xatolik yuz berdi.');
        fetchOrders();
      } else {
        setFilter('ACTIVE');
        fetchOrders(false, 'ACTIVE');
      }
    } catch {
      alert('Tarmoq xatoligi yuz berdi.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleStatusAction = async (orderId, nextStatus) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch('/api/courier/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Holatni yangilashda xatolik yuz berdi.');
      } else {
        fetchOrders();
      }
    } catch {
      alert('Tarmoq xatoligi yuz berdi.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/sign-out', { method: 'POST' });
    } finally {
      router.push('/sign-in');
    }
  };

  const formatPrice = (val) => new Intl.NumberFormat('uz-UZ').format(val || 0) + ' so‘m';

  const getStatusBadge = (status) => {
    switch (status) {
      case 'DELIVERED':
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#ebf4ec] text-[#237b52]">Yetkazilgan</span>;
      case 'ON_THE_WAY':
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#fff4e8] text-[#f35c2b]">Yo‘lda</span>;
      case 'PREPARING':
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700">Tayyorlanmoqda</span>;
      case 'ACCEPTED':
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700">Qabul qilindi</span>;
      case 'PENDING':
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-gray-100 text-[#65746b]">Yangi</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-gray-100 text-[#65746b]">{status}</span>;
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f8f5] flex flex-col">
      <Head>
        <title>Kuryer paneli · Foodly</title>
      </Head>

      {/* Top Bar */}
      <header className="bg-white border-b border-[#e9ede9] sticky top-0 z-30">
        <div className="max-w-[960px] mx-auto px-4 h-[72px] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="font-extrabold text-[#f35c2b] text-[28px] tracking-tight">
              foodly
            </Link>
            <span className="bg-[#fff4e8] text-[#f35c2b] px-2.5 py-1 rounded-[7px] font-semibold text-[11px] inline-flex items-center gap-1">
              <Bike className="w-3.5 h-3.5" />
              KURYER
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center px-3 py-2 text-[12px] font-semibold text-[#237b52] hover:underline"
            >
              Mijoz rejimi ↗
            </Link>
            <button
              onClick={() => fetchOrders(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#e9ede9] rounded-[10px] text-[12px] font-semibold text-[#202d28] bg-white hover:bg-gray-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#f35c2b]' : 'text-[#65746b]'}`} />
              Yangilash
            </button>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-semibold text-[#65746b] hover:text-red-600"
            >
              <LogOut className="w-4 h-4" />
              Chiqish
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[960px] w-full mx-auto px-4 py-6 flex-1">
        {loading ? (
          <div className="py-20 text-center text-[#65746b]">Yuklanmoqda...</div>
        ) : accessDenied ? (
          <div className="bg-white border border-[#e9ede9] rounded-[16px] p-10 text-center max-w-md mx-auto mt-10">
            <h1 className="font-bold text-[#202d28] text-[20px] mb-2">Ruxsat berilmagan</h1>
            <p className="text-[#65746b] text-[13px] mb-6">
              Kuryer paneliga faqat kuryer hisobiga ega xodimlar kira oladi.
            </p>
            <Link
              href="/"
              className="inline-block bg-[#f35c2b] text-white px-5 py-2.5 rounded-[10px] font-semibold text-[13px]"
            >
              Bosh sahifaga qaytish
            </Link>
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6">
              <div className="bg-white border border-[#e9ede9] rounded-[14px] p-4">
                <p className="text-[#65746b] text-[12px] font-medium">Bo‘sh zakazlar</p>
                <p className="text-[24px] font-bold text-[#f35c2b] mt-1">{stats.available}</p>
              </div>
              <div className="bg-white border border-[#e9ede9] rounded-[14px] p-4">
                <p className="text-[#65746b] text-[12px] font-medium">Mening faol</p>
                <p className="text-[24px] font-bold text-[#202d28] mt-1">{stats.active}</p>
              </div>
              <div className="bg-white border border-[#e9ede9] rounded-[14px] p-4">
                <p className="text-[#65746b] text-[12px] font-medium">Yo‘lda</p>
                <p className="text-[24px] font-bold text-[#f35c2b] mt-1">{stats.onTheWay}</p>
              </div>
              <div className="bg-white border border-[#e9ede9] rounded-[14px] p-4">
                <p className="text-[#65746b] text-[12px] font-medium">Yetkazilgan</p>
                <p className="text-[24px] font-bold text-[#237b52] mt-1">{stats.delivered}</p>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-6">
              {[
                { key: 'AVAILABLE', label: `Bo‘sh buyurtmalar (${stats.available})` },
                { key: 'ACTIVE', label: `Mening buyurtmalarim (${stats.active})` },
                { key: 'DELIVERED', label: `Yetkazilgan (${stats.delivered})` },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setFilter(t.key)}
                  className={`px-4 h-[40px] rounded-[10px] text-[13px] font-semibold whitespace-nowrap transition-colors ${
                    filter === t.key
                      ? 'bg-[#f35c2b] text-white'
                      : 'bg-white border border-[#e9ede9] text-[#202d28] hover:bg-gray-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Orders List */}
            {orders.length === 0 ? (
              <div className="bg-white border border-[#e9ede9] rounded-[16px] p-12 text-center">
                <Package className="w-10 h-10 text-[#65746b] mx-auto mb-3 opacity-60" />
                <p className="font-semibold text-[#202d28] text-[15px]">
                  {filter === 'AVAILABLE'
                    ? 'Hozircha bo‘sh buyurtmalar yo‘q'
                    : filter === 'ACTIVE'
                    ? 'Sizda faol buyurtmalar yo‘q'
                    : 'Yetkazilgan buyurtmalar yo‘q'}
                </p>
                <p className="text-[#65746b] text-[13px] mt-1">
                  {filter === 'ACTIVE' && stats.available > 0
                    ? `"Bo‘sh buyurtmalar (${stats.available})" bo‘limidan yangi zakaz olishingiz mumkin.`
                    : 'Yangi buyurtmalar kelganda sahifa avtomatik yangilanadi.'}
                </p>
                {filter === 'ACTIVE' && stats.available > 0 && (
                  <button
                    onClick={() => setFilter('AVAILABLE')}
                    className="mt-4 bg-[#f35c2b] text-white px-5 py-2.5 rounded-[10px] text-[13px] font-semibold"
                  >
                    Bo‘sh buyurtmalarni ko‘rish ({stats.available})
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white border border-[#e9ede9] rounded-[18px] p-5 shadow-sm space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#f0f3f1] pb-3">
                      <div>
                        <span className="font-bold text-[#202d28] text-[16px]">
                          Buyurtma {ord.orderNumber}
                        </span>
                        <span className="text-[12px] text-[#65746b] ml-2">
                          · {formatPrice(ord.totalPrice)} (Naqd)
                        </span>
                      </div>
                      {getStatusBadge(ord.status)}
                    </div>

                    {/* Pickup & Delivery Info */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                      <div className="bg-[#f7f8f5] rounded-[12px] p-3.5 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#237b52]">
                          <Store className="w-3.5 h-3.5" />
                          Olish manzili (Restoran)
                        </div>
                        <p className="font-semibold text-[#202d28]">{ord.restaurant?.name}</p>
                        <p className="text-[#65746b]">{ord.restaurant?.address || '—'}</p>
                        {ord.restaurant?.phone && (
                          <a
                            href={`tel:${ord.restaurant.phone}`}
                            className="inline-flex items-center gap-1 text-[#237b52] font-medium hover:underline"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            {ord.restaurant.phone}
                          </a>
                        )}
                      </div>

                      <div className="bg-[#fff9f4] rounded-[12px] p-3.5 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#f35c2b]">
                          <MapPin className="w-3.5 h-3.5" />
                          Yetkazish manzili (Mijoz)
                        </div>
                        <p className="font-semibold text-[#202d28]">{ord.customerName}</p>
                        <p className="text-[#65746b]">{ord.deliveryAddress}</p>
                        <a
                          href={`tel:${ord.phoneNumber}`}
                          className="inline-flex items-center gap-1 text-[#f35c2b] font-semibold hover:underline"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {ord.phoneNumber}
                        </a>
                      </div>
                    </div>

                    {/* Items & Notes */}
                    <div className="text-[12px] text-[#65746b] flex flex-wrap gap-2">
                      {(ord.items || []).map((item) => (
                        <span
                          key={item.id}
                          className="bg-[#f7f8f5] border border-[#e9ede9] px-2.5 py-1 rounded-lg text-[#202d28] font-medium"
                        >
                          {item.quantity}× {item.nameSnapshot}
                        </span>
                      ))}
                    </div>

                    {ord.notes && (
                      <p className="text-[12px] text-[#65746b] bg-[#f7f8f5] px-3 py-2 rounded-lg">
                        <b>Mijoz izohi:</b> {ord.notes}
                      </p>
                    )}

                    {/* Action Buttons */}
                    {filter === 'AVAILABLE' ? (
                      <button
                        onClick={() => handleClaimOrder(ord.id)}
                        disabled={updatingId === ord.id}
                        className="w-full h-[46px] bg-[#237451] hover:bg-[#1b5e41] text-white rounded-[12px] font-semibold text-[14px] flex items-center justify-center gap-2 transition disabled:opacity-50"
                      >
                        <PlusCircle className="w-4 h-4" />
                        {updatingId === ord.id ? 'Olinmoqda...' : 'Buyurtmani olish'}
                      </button>
                    ) : (
                      <>
                        {['PENDING', 'ACCEPTED', 'PREPARING'].includes(ord.status) && (
                          <button
                            onClick={() => handleStatusAction(ord.id, 'ON_THE_WAY')}
                            disabled={updatingId === ord.id}
                            className="w-full h-[46px] bg-[#f35c2b] hover:bg-[#e04f20] text-white rounded-[12px] font-semibold text-[14px] flex items-center justify-center gap-2 transition disabled:opacity-50"
                          >
                            <Bike className="w-4 h-4" />
                            {updatingId === ord.id ? 'Yangilanmoqda...' : 'Buyurtmani oldim (Yo‘lga chiqdim)'}
                          </button>
                        )}

                        {ord.status === 'ON_THE_WAY' && (
                          <button
                            onClick={() => handleStatusAction(ord.id, 'DELIVERED')}
                            disabled={updatingId === ord.id}
                            className="w-full h-[46px] bg-[#237451] hover:bg-[#1b5e41] text-white rounded-[12px] font-semibold text-[14px] flex items-center justify-center gap-2 transition disabled:opacity-50"
                          >
                            <CheckCircle className="w-4 h-4" />
                            {updatingId === ord.id ? 'Yangilanmoqda...' : 'Yetkazib berildi'}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
