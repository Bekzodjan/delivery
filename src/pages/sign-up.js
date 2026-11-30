import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';

export default function SignUpPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!agreed) {
      setError('Foydalanish shartlariga rozilik bildirishingiz kerak.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/sign-up', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, phone, email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Ro‘yxatdan o‘tishda xatolik yuz berdi');
      }

      router.push('/account');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>Ro‘yxatdan o‘tish · Foodly</title>
      </Head>
      <div className="bg-white min-h-screen flex flex-col justify-between">
        {/* Auth header */}
        <header className="h-[96px] w-full border-b border-[#e9ede9] px-6 lg:px-[80px] flex items-center justify-between">
          <Link href="/" className="font-extrabold text-[#f35c2b] text-[34px] tracking-tight">
            foodly
          </Link>
          <div className="flex items-center gap-6">
            <Link href="/" className="text-[#202d28] font-medium text-[14px] hover:text-[#f35c2b] transition-colors">
              ← Bosh sahifaga qaytish
            </Link>
            <span className="font-semibold text-[#202d28] text-[14px]">UZ</span>
          </div>
        </header>

        {/* Auth body */}
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 lg:px-[80px] py-8 lg:py-12 flex flex-col lg:flex-row items-center gap-12 lg:gap-20">
          {/* Welcome Banner */}
          <div className="w-full lg:w-[576px] h-[640px] lg:h-[760px] bg-[#203e30] rounded-[24px] overflow-hidden relative flex flex-col justify-end p-8 lg:p-10 shadow-sm shrink-0">
            <div className="absolute top-0 left-0 right-0 h-[410px]">
              <img
                src="/assets/58059d6a-5a09-4245-bf71-f3419d64b289.png"
                alt="Mazali taomlar"
                className="w-full h-full object-cover pointer-events-none"
              />
            </div>
            <div className="relative z-10 pt-4">
              <p className="font-bold text-[#bfd3bd] text-[12px] tracking-wider uppercase mb-3">
                MAZALI HAYOT, HAR KUNI
              </p>
              <h2 className="font-bold text-white text-[32px] lg:text-[38px] leading-tight mb-4">
                Sevimli taomingiz.<br />Bir necha qadamda.
              </h2>
              <p className="text-[#d7e3da] text-[15px] lg:text-[16px] leading-relaxed mb-6">
                Toshkentning eng yaxshi restoranlari —<br />endi sizga yanada yaqin.
              </p>
              <div className="pt-4 border-t border-white/10 text-white/90 font-medium text-[13px]">
                48 restoran &nbsp; · &nbsp; 30 daqiqada yetkazish
              </div>
            </div>
          </div>

          {/* Form Section */}
          <div className="w-full max-w-[500px]">
            <h1 className="font-bold text-[#202d28] text-[32px] lg:text-[36px] mb-3">
              Ro‘yxatdan o‘tish
            </h1>
            <p className="text-[#65746b] text-[16px] leading-relaxed mb-8">
              Foodly oilasiga qo‘shiling va sevimli taomlaringizga oson buyurtma bering.
            </p>

            {error && (
              <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-600 text-[14px]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[#65746b] font-medium text-[13px] mb-2">
                  Ism va familiyangiz
                </label>
                <input
                  type="text"
                  required
                  placeholder="Aziza Karimova"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-[52px] px-4 rounded-[10px] border border-[#e9ede9] focus:outline-none focus:border-[#f35c2b] text-[15px] text-[#202d28]"
                />
              </div>

              <div>
                <label className="block text-[#65746b] font-medium text-[13px] mb-2">
                  Telefon raqamingiz
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+998 90 123 45 67"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-[52px] px-4 rounded-[10px] border border-[#e9ede9] focus:outline-none focus:border-[#f35c2b] text-[15px] text-[#202d28]"
                />
              </div>

              <div>
                <label className="block text-[#65746b] font-medium text-[13px] mb-2">
                  Elektron pochta (ixtiyoriy)
                </label>
                <input
                  type="email"
                  placeholder="aziza@example.uz"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-[52px] px-4 rounded-[10px] border border-[#e9ede9] focus:outline-none focus:border-[#f35c2b] text-[15px] text-[#202d28]"
                />
              </div>

              <div>
                <label className="block text-[#65746b] font-medium text-[13px] mb-2">
                  Parol
                </label>
                <input
                  type="password"
                  required
                  placeholder="Kamida 6 belgi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-[52px] px-4 rounded-[10px] border border-[#e9ede9] focus:outline-none focus:border-[#f35c2b] text-[15px] text-[#202d28]"
                />
              </div>

              <div className="flex items-start gap-2 pt-2">
                <input
                  type="checkbox"
                  id="agree"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="w-4 h-4 mt-1 rounded border-gray-300 text-[#f35c2b] focus:ring-[#f35c2b]"
                />
                <label htmlFor="agree" className="text-[#65746b] text-[13px] leading-tight">
                  Men <Link href="/" className="text-[#f35c2b] underline">foydalanish shartlari</Link> va{' '}
                  <Link href="/" className="text-[#f35c2b] underline">maxfiylik siyosatiga</Link> roziman
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-[52px] mt-2 bg-[#f35c2b] hover:bg-[#e04f20] disabled:opacity-70 text-white font-semibold text-[14px] rounded-[12px] transition-colors"
              >
                {loading ? 'Yaratilmoqda...' : 'Ro‘yxatdan o‘tish'}
              </button>
            </form>

            <div className="mt-8 text-center text-[14px] text-[#65746b]">
              Hisobingiz bormi?{' '}
              <Link href="/sign-in" className="text-[#f35c2b] font-semibold hover:underline">
                Kirish
              </Link>
            </div>
          </div>
        </main>

        {/* Auth footer */}
        <footer className="h-[80px] w-full border-t border-[#e9ede9] px-6 lg:px-[80px] flex flex-col sm:flex-row items-center justify-between text-[#65746b] text-[12px] gap-2">
          <div>© 2025 Foodly. Barcha huquqlar himoyalangan.</div>
          <div className="flex gap-4">
            <Link href="/" className="hover:underline">Maxfiylik siyosati</Link>
            <span>·</span>
            <Link href="/" className="hover:underline">Yordam markazi</Link>
          </div>
        </footer>
      </div>
    </>
  );
}
