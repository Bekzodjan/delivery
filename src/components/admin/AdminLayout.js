import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../../context/AuthContext';

export default function AdminLayout({ activePage, children }) {
  const router = useRouter();
  const { user } = useAuth();
  const isSuperAdmin = user?.globalRole === 'SUPER_ADMIN';
  const restaurantName = user?.memberships?.[0]?.restaurant?.name;
  const roleLabel = isSuperAdmin
    ? 'Super Admin'
    : restaurantName || 'Restoran boshqaruvi';

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/sign-out', { method: 'POST' });
      router.push('/sign-in');
    } catch {
      router.push('/sign-in');
    }
  };

  return (
    <div className="bg-[#f7f8f5] min-h-screen flex flex-col">
      {/* Admin Header */}
      <header className="bg-white h-[88px] border-b border-[#e9ede9] px-6 lg:px-8 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-4">
          <Link href="/admin" className="font-extrabold text-[#f35c2b] text-[34px] tracking-tight">
            foodly
          </Link>
          <div className="bg-[#ebf4ec] px-3 py-1 rounded-[7px] text-[#237b52] font-semibold text-[11px] tracking-wide">
            ADMIN
          </div>
          <span className="font-semibold text-[#202d28] text-[16px] ml-4 hidden sm:inline">
            Boshqaruv markazi
          </span>
        </div>

        <div className="flex items-center gap-6">
          <Link href="/" className="text-[#237b52] font-semibold text-[13px] hover:underline">
            Mijoz rejimiga o‘tish ↗
          </Link>
          <Link href="/account" className="flex items-center gap-2 text-[#202d28] font-semibold text-[13px] hover:text-[#f35c2b]">
            <span>{roleLabel}</span>
          </Link>
        </div>
      </header>

      {/* Admin Content Area with Sidebar */}
      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        {/* Sidebar */}
        <aside className="w-[264px] bg-white border-r border-[#e9ede9] p-4 lg:p-6 flex flex-col justify-between shrink-0 hidden md:flex">
          <div>
            <p className="font-semibold text-[#65746b] text-[11px] uppercase tracking-wider mb-4 px-3">
              ASOSIY MENYU
            </p>

            <nav className="space-y-1">
              <Link
                href="/admin"
                className={`flex items-center px-4 h-[46px] rounded-[10px] text-[14px] font-semibold transition-colors ${
                  activePage === 'overview'
                    ? 'bg-[#fff4e8] text-[#f35c2b]'
                    : 'text-[#202d28] hover:bg-gray-50'
                }`}
              >
                Umumiy ko‘rsatkichlar
              </Link>
              <Link
                href="/admin/orders"
                className={`flex items-center px-4 h-[46px] rounded-[10px] text-[14px] font-semibold transition-colors ${
                  activePage === 'orders'
                    ? 'bg-[#fff4e8] text-[#f35c2b]'
                    : 'text-[#202d28] hover:bg-gray-50'
                }`}
              >
                Buyurtmalar
              </Link>
              <Link
                href="/admin/products"
                className={`flex items-center px-4 h-[46px] rounded-[10px] text-[14px] font-semibold transition-colors ${
                  activePage === 'products'
                    ? 'bg-[#fff4e8] text-[#f35c2b]'
                    : 'text-[#202d28] hover:bg-gray-50'
                }`}
              >
                Taomlar
              </Link>
              {isSuperAdmin && (
                <Link
                  href="/admin/restaurants"
                  className={`flex items-center px-4 h-[46px] rounded-[10px] text-[14px] font-semibold transition-colors ${
                    activePage === 'restaurants'
                      ? 'bg-[#fff4e8] text-[#f35c2b]'
                      : 'text-[#202d28] hover:bg-gray-50'
                  }`}
                >
                  Restoranlar
                </Link>
              )}
              <Link
                href="/admin/couriers"
                className={`flex items-center px-4 h-[46px] rounded-[10px] text-[14px] font-semibold transition-colors ${
                  activePage === 'couriers'
                    ? 'bg-[#fff4e8] text-[#f35c2b]'
                    : 'text-[#202d28] hover:bg-gray-50'
                }`}
              >
                Kuryerlar
              </Link>
              <Link
                href="/admin/customers"
                className={`flex items-center px-4 h-[46px] rounded-[10px] text-[14px] font-semibold transition-colors ${
                  activePage === 'customers'
                    ? 'bg-[#fff4e8] text-[#f35c2b]'
                    : 'text-[#202d28] hover:bg-gray-50'
                }`}
              >
                Mijozlar
              </Link>
              <Link
                href="/admin/promos"
                className={`flex items-center px-4 h-[46px] rounded-[10px] text-[14px] font-semibold transition-colors ${
                  activePage === 'promos'
                    ? 'bg-[#fff4e8] text-[#f35c2b]'
                    : 'text-[#202d28] hover:bg-gray-50'
                }`}
              >
                Aksiyalar
              </Link>
              <Link
                href="/admin/reports"
                className={`flex items-center px-4 h-[46px] rounded-[10px] text-[14px] font-semibold transition-colors ${
                  activePage === 'reports'
                    ? 'bg-[#fff4e8] text-[#f35c2b]'
                    : 'text-[#202d28] hover:bg-gray-50'
                }`}
              >
                Hisobotlar
              </Link>
              <Link
                href="/admin/settings"
                className={`flex items-center px-4 h-[46px] rounded-[10px] text-[14px] font-semibold transition-colors ${
                  activePage === 'settings'
                    ? 'bg-[#fff4e8] text-[#f35c2b]'
                    : 'text-[#202d28] hover:bg-gray-50'
                }`}
              >
                Sozlamalar
              </Link>
            </nav>
          </div>

          <div>
            <div className="bg-[#f7f8f5] rounded-[12px] p-4 mb-4">
              <h4 className="font-semibold text-[#202d28] text-[15px] mb-1">Yordam kerakmi?</h4>
              <p className="text-[#65746b] text-[12px] leading-relaxed mb-3">
                Qo‘llab-quvvatlash xizmati har kuni 09:00–23:00.
              </p>
              <span className="text-[#f35c2b] font-semibold text-[12px] hover:underline cursor-pointer">
                Bog‘lanish →
              </span>
            </div>

            <button
              onClick={handleSignOut}
              className="w-full text-left px-3 text-[#65746b] hover:text-red-600 font-medium text-[13px] transition-colors"
            >
              Hisobdan chiqish
            </button>
          </div>
        </aside>

        {/* Main Content Pane */}
        <main className="flex-1 p-6 lg:p-8 overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
