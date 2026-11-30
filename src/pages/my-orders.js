import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';

export default function MyOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'DELIVERED'
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInitialData();
  }, [filter]);

  const fetchInitialData = async () => {
    try {
      // Fetch profile
      const profRes = await fetch('/api/account/profile');
      if (profRes.status === 401) {
        router.push('/sign-in');
        return;
      }
      const profData = await profRes.json();
      if (profData.user) setProfile(profData.user);

      // Fetch orders
      const ordersRes = await fetch(`/api/account/orders?status=${filter}`);
      const ordersData = await ordersRes.json();
      if (ordersData.orders) setOrders(ordersData.orders);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/sign-out', { method: 'POST' });
      router.push('/sign-in');
    } catch {
      router.push('/sign-in');
    }
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('uz-UZ').format(price) + ' so‘m';
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('uz-UZ', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'DELIVERED':
        return <span className="text-[#237b52] font-semibold text-[13px]">Yetkazilgan</span>;
      case 'ON_THE_WAY':
        return <span className="text-[#f35c2b] font-semibold text-[13px]">Yo‘lda</span>;
      case 'PREPARING':
        return <span className="text-[#f35c2b] font-semibold text-[13px]">Tayyorlanmoqda</span>;
      case 'ACCEPTED':
        return <span className="text-[#f35c2b] font-semibold text-[13px]">Qabul qilindi</span>;
      case 'CANCELLED':
        return <span className="text-red-500 font-semibold text-[13px]">Bekor qilingan</span>;
      default:
        return <span className="text-[#65746b] font-semibold text-[13px]">Kutilmoqda</span>;
    }
  };

  const getPaymentName = (method) => {
    switch (method) {
      case 'CARD':
        return 'Bank kartasi';
      case 'PAYME':
        return 'Payme';
      case 'CLICK':
        return 'Click';
      case 'CASH':
        return 'Naqd pul';
      default:
        return 'To‘lov';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-[#65746b]">
        Yuklanmoqda...
      </div>
    );
  }

  const fullNameDisplay = profile
    ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || profile.fullName || 'Foydalanuvchi'
    : 'Foydalanuvchi';

  return (
    <>
      <Head>
        <title>Buyurtmalarim · Foodly</title>
      </Head>
      <div className="bg-white min-h-screen flex flex-col justify-between">
        {/* Navigation */}
        <header className="w-full border-b border-[#e9ede9]">
          <div className="max-w-[1440px] mx-auto px-6 lg:px-[80px] h-[95px] flex items-center justify-between">
            <div className="flex items-center gap-8">
              <Link href="/" className="font-extrabold text-[#f35c2b] text-[34px] tracking-tight">
                foodly
              </Link>
              <div className="hidden md:flex items-center gap-2 text-left">
                <img src="/assets/c0e8a949-8aec-48ad-88a1-dd5075a89457.svg" alt="" className="w-[22px] h-[22px]" />
                <div>
                  <p className="text-[#748079] text-[11px]">Yetkazib berish manzili</p>
                  <p className="font-semibold text-[#202d28] text-[13px] flex items-center gap-1">
                    Toshkent, Amir Temur 15
                    <img src="/assets/c1d38608-cb4a-4c6c-a52d-4f0e1f20396e.svg" alt="" className="w-4 h-4 inline" />
                  </p>
                </div>
              </div>
            </div>

            <div className="hidden lg:flex items-center bg-[#f7f8f5] rounded-[12px] h-[48px] px-4 w-[414px]">
              <img src="/assets/3401d99a-deb8-4bfe-8513-3dbf3dad80f0.svg" alt="" className="w-[22px] h-[22px] mr-3" />
              <input
                type="text"
                placeholder="Taom yoki restoran qidirish"
                className="bg-transparent border-none outline-none text-[14px] text-[#202d28] placeholder-[#748079] w-full"
              />
            </div>

            <div className="flex items-center gap-5">
              <span className="font-semibold text-[#202d28] text-[14px] flex items-center gap-1 cursor-pointer">
                UZ <img src="/assets/c1d38608-cb4a-4c6c-a52d-4f0e1f20396e.svg" alt="" className="w-4 h-4" />
              </span>
              <Link
                href="/cart"
                className="bg-[#f35c2b] hover:bg-[#e04f20] text-white px-5 h-[48px] rounded-[12px] flex items-center gap-2 font-semibold text-[14px] transition-colors"
              >
                <img src="/assets/083dd4ec-362f-414e-b570-9289d9b90348.svg" alt="" className="w-[22px] h-[22px]" />
                Savat
              </Link>
              <Link
                href="/account"
                className="h-[48px] px-5 rounded-[12px] border border-[#e9ede9] flex items-center justify-center font-semibold text-[#202d28] text-[14px] hover:border-[#f35c2b] transition-colors"
              >
                {profile?.firstName || 'Kabinet'}
              </Link>
            </div>
          </div>

          <div className="max-w-[1440px] mx-auto px-6 lg:px-[80px] h-[48px] flex items-center justify-between text-[14px]">
            <nav className="flex items-center gap-8 font-medium">
              <Link href="/" className="text-[#f35c2b]">Bosh sahifa</Link>
              <Link href="/menu" className="text-[#748079] hover:text-[#202d28]">Taomlar</Link>
              <Link href="/restaurants" className="text-[#748079] hover:text-[#202d28]">Restoranlar</Link>
              <Link href="/menu?category=deals" className="text-[#748079] hover:text-[#202d28]">Aksiyalar</Link>
            </nav>
            <div className="text-[#748079] text-[12px] hidden sm:block">
              Har kuni 09:00 – 23:00
            </div>
          </div>
        </header>

        {/* Orders Content */}
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 lg:px-[80px] py-8">
          <div className="text-[#65746b] text-[12px] mb-3">
            <Link href="/" className="hover:underline">Bosh sahifa</Link> &nbsp; / &nbsp; Shaxsiy kabinet
          </div>
          <h1 className="font-bold text-[#202d28] text-[32px] lg:text-[38px] mb-8">
            Buyurtmalarim
          </h1>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Account Navigation Sidebar */}
            <div className="lg:col-span-3 bg-[#f7f8f5] rounded-[18px] p-6 space-y-6">
              <div>
                <h3 className="font-semibold text-[#202d28] text-[20px]">{fullNameDisplay}</h3>
                <p className="text-[#65746b] text-[13px] mt-1">{profile?.phone || '+998 -- --- -- --'}</p>
              </div>

              <div className="space-y-1">
                <Link
                  href="/account"
                  className="flex items-center px-4 py-3 rounded-[10px] text-[#202d28] font-medium text-[14px] hover:bg-white transition-colors"
                >
                  Shaxsiy ma’lumotlar
                </Link>
                <Link
                  href="/my-orders"
                  className="flex items-center px-4 py-3 rounded-[10px] bg-[#fff4e8] text-[#f35c2b] font-semibold text-[14px]"
                >
                  Buyurtmalarim
                </Link>
                <div className="flex items-center px-4 py-3 rounded-[10px] text-[#202d28] font-medium text-[14px] hover:bg-white cursor-pointer transition-colors">
                  Saqlangan manzillar
                </div>
                <div className="flex items-center px-4 py-3 rounded-[10px] text-[#202d28] font-medium text-[14px] hover:bg-white cursor-pointer transition-colors">
                  Sevimlilar
                </div>
              </div>

              <div className="pt-4 border-t border-[#e9ede9]">
                <button
                  onClick={handleSignOut}
                  className="text-[#f35c2b] font-medium text-[14px] hover:underline"
                >
                  Hisobdan chiqish
                </button>
              </div>
            </div>

            {/* Orders List Section */}
            <div className="lg:col-span-9 space-y-6">
              {/* Filter Tabs */}
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setFilter('ALL')}
                  className={`h-[46px] px-6 rounded-[12px] font-semibold text-[13px] transition-colors ${
                    filter === 'ALL'
                      ? 'bg-[#f35c2b] text-white'
                      : 'bg-[#f7f8f5] text-[#202d28] hover:bg-gray-100'
                  }`}
                >
                  Barchasi
                </button>
                <button
                  onClick={() => setFilter('ACTIVE')}
                  className={`h-[46px] px-6 rounded-[12px] font-semibold text-[13px] transition-colors ${
                    filter === 'ACTIVE'
                      ? 'bg-[#f35c2b] text-white'
                      : 'bg-[#f7f8f5] text-[#202d28] hover:bg-gray-100'
                  }`}
                >
                  Faol buyurtmalar
                </button>
                <button
                  onClick={() => setFilter('DELIVERED')}
                  className={`h-[46px] px-6 rounded-[12px] font-semibold text-[13px] transition-colors ${
                    filter === 'DELIVERED'
                      ? 'bg-[#f35c2b] text-white'
                      : 'bg-[#f7f8f5] text-[#202d28] hover:bg-gray-100'
                  }`}
                >
                  Yetkazilgan
                </button>
              </div>

              {/* Order Cards */}
              {orders.length === 0 ? (
                <div className="bg-white border border-[#e9ede9] rounded-[16px] p-12 text-center text-[#65746b]">
                  <p className="text-[16px] font-medium mb-2">Hozircha buyurtmalar yo‘q</p>
                  <p className="text-[14px] mb-6">Restoranlarimizning mazali taomlaridan buyurtma berishingiz mumkin.</p>
                  <Link
                    href="/menu"
                    className="inline-block bg-[#f35c2b] text-white px-6 py-3 rounded-[12px] font-semibold text-[14px]"
                  >
                    Menyuni ko‘rish
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => {
                    const totalItemsCount = order.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
                    return (
                      <div
                        key={order.id}
                        className="bg-white border border-[#e9ede9] rounded-[16px] p-5 lg:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-gray-300 transition-colors"
                      >
                        <div>
                          <div className="flex items-center gap-3 mb-2">
                            <span className="font-semibold text-[#202d28] text-[15px]">
                              {order.orderNumber}
                            </span>
                            <span className="text-[#65746b] text-[12px]">
                              {formatDate(order.createdAt)}
                            </span>
                          </div>
                          <h3 className="font-semibold text-[#202d28] text-[18px]">
                            {order.restaurant?.name || 'Restoran'}
                          </h3>
                          <p className="text-[#65746b] text-[12px] mt-1">
                            {totalItemsCount} ta taom &nbsp;·&nbsp; {getPaymentName(order.paymentMethod)}
                          </p>
                        </div>

                        <div className="flex items-center justify-between md:justify-end gap-8 pt-3 md:pt-0 border-t md:border-none border-gray-100">
                          <div className="text-left md:text-right">
                            <div className="mb-1">{getStatusBadge(order.status)}</div>
                            <div className="font-bold text-[#202d28] text-[19px]">
                              {formatPrice(order.totalPrice)}
                            </div>
                          </div>

                          <div>
                            {order.status === 'DELIVERED' ? (
                              <button className="text-[#f35c2b] font-semibold text-[13px] hover:underline whitespace-nowrap">
                                Qayta buyurtma →
                              </button>
                            ) : (
                              <button className="text-[#f35c2b] font-semibold text-[13px] hover:underline whitespace-nowrap">
                                Buyurtmani kuzatish →
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Global Footer */}
        <footer className="bg-[#f7f8f5] border-t border-[#e9ede9] mt-16 pt-12 pb-8">
          <div className="max-w-[1440px] mx-auto px-6 lg:px-[80px]">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-12">
              <div>
                <p className="font-extrabold text-[#f35c2b] text-[34px] tracking-tight mb-3">
                  foodly
                </p>
                <p className="text-[#748079] text-[14px] leading-relaxed">
                  Sevimli taomingiz, eshigingizgacha.<br />
                  Toshkent bo‘ylab tez va mazali yetkazamiz.
                </p>
              </div>
              <div>
                <h4 className="font-semibold text-[#202d28] text-[15px] mb-3">Foodly haqida</h4>
                <div className="space-y-2 text-[#748079] text-[14px]">
                  <p className="hover:text-[#202d28] cursor-pointer">Biz haqimizda</p>
                  <p className="hover:text-[#202d28] cursor-pointer">Hamkor bo‘lish</p>
                  <p className="hover:text-[#202d28] cursor-pointer">Kuryer bo‘lish</p>
                </div>
              </div>
              <div>
                <h4 className="font-semibold text-[#202d28] text-[15px] mb-3">Yordam</h4>
                <div className="space-y-2 text-[#748079] text-[14px]">
                  <p className="hover:text-[#202d28] cursor-pointer">Ko‘p beriladigan savollar</p>
                  <p className="hover:text-[#202d28] cursor-pointer">Yetkazib berish</p>
                  <p className="hover:text-[#202d28] cursor-pointer">Foydalanish shartlari</p>
                </div>
              </div>
              <div>
                <h4 className="font-semibold text-[#202d28] text-[15px] mb-3">Biz bilan bog‘laning</h4>
                <p className="font-semibold text-[#202d28] text-[18px] mb-2">+998 71 200 40 40</p>
                <p className="font-medium text-[#237451] text-[13px] hover:underline cursor-pointer">
                  Salom, biz Telegram’damiz ↗
                </p>
              </div>
            </div>

            <div className="border-t border-[#e9ede9] pt-6 flex flex-col sm:flex-row items-center justify-between text-[#748079] text-[12px] gap-2">
              <div>© 2025 Foodly. Barcha huquqlar himoyalangan.</div>
              <div className="flex gap-6">
                <span>Maxfiylik siyosati</span>
                <span>O‘zbekiston uchun mehr bilan</span>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
