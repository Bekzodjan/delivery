import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '@/context/AuthContext';

export default function AccountPage() {
  const router = useRouter();
  const { user: authUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notifyPromos, setNotifyPromos] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const res = await fetch('/api/account/profile');
      if (res.status === 401) {
        router.push('/sign-in');
        return;
      }
      const data = await res.json();
      if (data.user) {
        setProfile(data.user);
        setFirstName(data.user.firstName || '');
        setLastName(data.user.lastName || '');
        setPhone(data.user.phone || '');
        setEmail(data.user.email || '');
      }
    } catch (err) {
      setError('Ma’lumotlarni yuklab bo‘lmadi.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);
    setError('');

    try {
      const res = await fetch('/api/account/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, phone, email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Saqlashda xatolik');
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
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

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-[#65746b]">
        Yuklanmoqda...
      </div>
    );
  }

  const fullNameDisplay = `${firstName} ${lastName}`.trim() || 'Foydalanuvchi';
  const isSuperAdmin = authUser?.globalRole === 'SUPER_ADMIN';
  const staffMemberships = (authUser?.memberships || []).filter((m) => m.isActive && m.role !== 'COURIER');
  const isRestaurantStaff = staffMemberships.length > 0;
  const isCourier =
    authUser?.globalRole === 'COURIER' ||
    Boolean((authUser?.memberships || []).some((m) => m.isActive && m.role === 'COURIER'));
  const hasWorkRole = isSuperAdmin || isRestaurantStaff || isCourier;

  return (
    <>
      <Head>
        <title>Shaxsiy kabinet · Foodly</title>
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
                <img src="/assets/43237fce-b74f-4392-a417-7107e1530feb.svg" alt="" className="w-[22px] h-[22px]" />
                <div>
                  <p className="text-[#748079] text-[11px]">Yetkazib berish manzili</p>
                  <p className="font-semibold text-[#202d28] text-[13px] flex items-center gap-1">
                    Toshkent, Amir Temur 15
                    <img src="/assets/481f556d-1e23-4721-abc2-1508bad45a4f.svg" alt="" className="w-4 h-4 inline" />
                  </p>
                </div>
              </div>
            </div>

            <div className="hidden lg:flex items-center bg-[#f7f8f5] rounded-[12px] h-[48px] px-4 w-[414px]">
              <img src="/assets/bcba5c8a-b544-4f28-88c8-52a30dcd78d1.svg" alt="" className="w-[22px] h-[22px] mr-3" />
              <input
                type="text"
                placeholder="Taom yoki restoran qidirish"
                className="bg-transparent border-none outline-none text-[14px] text-[#202d28] placeholder-[#748079] w-full"
              />
            </div>

            <div className="flex items-center gap-5">
              <span className="font-semibold text-[#202d28] text-[14px] flex items-center gap-1 cursor-pointer">
                UZ <img src="/assets/481f556d-1e23-4721-abc2-1508bad45a4f.svg" alt="" className="w-4 h-4" />
              </span>
              <Link
                href="/cart"
                className="bg-[#f35c2b] hover:bg-[#e04f20] text-white px-5 h-[48px] rounded-[12px] flex items-center gap-2 font-semibold text-[14px] transition-colors"
              >
                <img src="/assets/4f9741f4-6419-42b8-bb59-88759a1945ee.svg" alt="" className="w-[22px] h-[22px]" />
                Savat
              </Link>
              <Link
                href="/account"
                className="h-[48px] px-5 rounded-[12px] border border-[#e9ede9] flex items-center justify-center font-semibold text-[#202d28] text-[14px] hover:border-[#f35c2b] transition-colors"
              >
                {firstName || 'Kabinet'}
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

        {/* Profile Content */}
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 lg:px-[80px] py-8">
          <div className="text-[#65746b] text-[12px] mb-3">
            <Link href="/" className="hover:underline">Bosh sahifa</Link> &nbsp; / &nbsp; Shaxsiy kabinet
          </div>
          <h1 className="font-bold text-[#202d28] text-[32px] lg:text-[38px] mb-8">
            Shaxsiy kabinet
          </h1>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Account Navigation Sidebar */}
            <div className="lg:col-span-3 bg-[#f7f8f5] rounded-[18px] p-6 space-y-6">
              <div>
                <h3 className="font-semibold text-[#202d28] text-[20px]">{fullNameDisplay}</h3>
                <p className="text-[#65746b] text-[13px] mt-1">{phone || '+998 -- --- -- --'}</p>
              </div>

              <div className="space-y-1">
                <Link
                  href="/account"
                  className="flex items-center px-4 py-3 rounded-[10px] bg-[#fff4e8] text-[#f35c2b] font-semibold text-[14px]"
                >
                  Shaxsiy ma’lumotlar
                </Link>
                <Link
                  href="/my-orders"
                  className="flex items-center px-4 py-3 rounded-[10px] text-[#202d28] font-medium text-[14px] hover:bg-white transition-colors"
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

              {/* Ishlash bo'limi (Work Mode) */}
              <div className="pt-4 border-t border-[#e9ede9] space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#65746b]">
                  Ishlash bo‘limi
                </p>
                {hasWorkRole ? (
                  <div className="space-y-2">
                    {(isSuperAdmin || isRestaurantStaff) && (
                      <Link
                        href="/admin"
                        className="block w-full bg-[#237b52] hover:bg-[#1c6443] text-white px-4 py-2.5 rounded-[10px] text-[13px] font-semibold text-center transition-colors"
                      >
                        {isSuperAdmin
                          ? 'Platforma boshqaruvi →'
                          : `${staffMemberships[0]?.restaurant?.name || 'Restoran'} boshqaruvi →`}
                      </Link>
                    )}
                    {(isCourier || isSuperAdmin) && (
                      <Link
                        href="/courier"
                        className="block w-full bg-white hover:bg-[#fff4e8] border border-[#f35c2b] text-[#f35c2b] px-4 py-2.5 rounded-[10px] text-[13px] font-semibold text-center transition-colors"
                      >
                        Kuryer rejimi →
                      </Link>
                    )}
                  </div>
                ) : (
                  <p className="text-[12px] text-[#65746b] leading-relaxed">
                    Restoran egasi yoki kuryer sifatida ulanganingizda ish rejimi shu yerda avtomatik ochiladi.
                  </p>
                )}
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

            {/* Personal Details Form */}
            <div className="lg:col-span-6 bg-white border border-[#e9ede9] rounded-[18px] p-6 lg:p-8">
              <h2 className="font-semibold text-[#202d28] text-[22px] mb-6">
                Shaxsiy ma’lumotlar
              </h2>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-600 text-[13px]">
                  {error}
                </div>
              )}
              {saveSuccess && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-50 text-emerald-700 text-[13px]">
                  Ma’lumotlar muvaffaqiyatli saqlandi!
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#65746b] font-medium text-[12px] mb-2">
                      Ism
                    </label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full h-[48px] px-4 rounded-[10px] border border-[#e9ede9] focus:outline-none focus:border-[#f35c2b] text-[14px] text-[#202d28]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#65746b] font-medium text-[12px] mb-2">
                      Familiya
                    </label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full h-[48px] px-4 rounded-[10px] border border-[#e9ede9] focus:outline-none focus:border-[#f35c2b] text-[14px] text-[#202d28]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#65746b] font-medium text-[12px] mb-2">
                      Telefon raqami
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full h-[48px] px-4 rounded-[10px] border border-[#e9ede9] focus:outline-none focus:border-[#f35c2b] text-[14px] text-[#202d28]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#65746b] font-medium text-[12px] mb-2">
                      Elektron pochta
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-[48px] px-4 rounded-[10px] border border-[#e9ede9] focus:outline-none focus:border-[#f35c2b] text-[14px] text-[#202d28]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="promo"
                    checked={notifyPromos}
                    onChange={(e) => setNotifyPromos(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-[#f35c2b] focus:ring-[#f35c2b]"
                  />
                  <label htmlFor="promo" className="text-[#65746b] text-[13px]">
                    Aksiyalar va yangiliklardan xabardor bo‘lish
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full sm:w-[250px] h-[46px] bg-[#f35c2b] hover:bg-[#e04f20] disabled:opacity-70 text-white font-semibold text-[13px] rounded-[12px] transition-colors"
                >
                  {saving ? 'Saqlanmoqda...' : 'O‘zgarishlarni saqlash'}
                </button>
              </form>
            </div>

            {/* Side Information Cards */}
            <div className="lg:col-span-3 space-y-6">
              {/* Saved Address Card */}
              <div className="bg-[#f7f8f5] rounded-[18px] p-6">
                <h3 className="font-semibold text-[#202d28] text-[18px] mb-4">
                  Asosiy manzil
                </h3>
                <p className="font-semibold text-[#202d28] text-[14px] mb-1">Uy</p>
                <div className="text-[#65746b] text-[14px] leading-relaxed mb-4">
                  <p>Toshkent, Amir Temur 15</p>
                  <p>24-xonadon, 3-qavat</p>
                  <p>Mo‘ljal: Minor metrosi</p>
                </div>
                <button className="text-[#f35c2b] font-semibold text-[13px] hover:underline">
                  Manzilni tahrirlash →
                </button>
              </div>

              {/* Account Safety Card */}
              <div className="bg-[#fff4e8] rounded-[18px] p-6">
                <h3 className="font-semibold text-[#202d28] text-[18px] mb-3">
                  Hisob xavfsizligi
                </h3>
                <p className="text-[#65746b] text-[13px] leading-relaxed mb-4">
                  Hisobingizni himoyalash uchun parolni muntazam yangilang.
                </p>
                <Link href="/forgot-password" className="text-[#f35c2b] font-semibold text-[13px] hover:underline">
                  Parolni o‘zgartirish →
                </Link>
              </div>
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
