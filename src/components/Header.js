import Link from 'next/link';
import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { MapPin, ChevronDown, Search, ShoppingBag, Menu, X, Briefcase } from 'lucide-react';

export default function Header() {
  const router = useRouter();
  const { totalItemsCount, cartTrigger } = useCart();
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [bouncing, setBouncing] = useState(false);

  const isSuperAdmin = user?.globalRole === 'SUPER_ADMIN';
  const isRestaurantStaff = Boolean(
    user?.memberships?.some((m) => m.isActive && m.role !== 'COURIER')
  );
  const isCourier =
    user?.globalRole === 'COURIER' ||
    Boolean(user?.memberships?.some((m) => m.isActive && m.role === 'COURIER'));
  const hasWorkMode = isSuperAdmin || isRestaurantStaff || isCourier;
  const workHref = isSuperAdmin || isRestaurantStaff ? '/admin' : '/courier';

  useEffect(() => {
    if (cartTrigger > 0) {
      setBouncing(true);
      const timer = setTimeout(() => setBouncing(false), 500);
      return () => clearTimeout(timer);
    }
  }, [cartTrigger]);

  const navLinks = [
    { href: '/', label: 'Bosh sahifa' },
    { href: '/menu', label: 'Taomlar' },
    { href: '/restaurants', label: 'Restoranlar' },
    { href: '/#special-offer', label: 'Aksiyalar' },
  ];

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/menu?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header className="w-full bg-white border-b border-[#e9ede9] sticky top-0 z-50">
      {/* Top Navbar */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20 py-3 sm:py-4 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center shrink-0">
          <span className="font-extrabold text-[32px] sm:text-[34px] leading-tight text-[#f35c2b] tracking-tight">
            foodly
          </span>
        </Link>

        {/* Location Selector (Desktop/Tablet) */}
        <div className="hidden md:flex items-center gap-2 cursor-pointer py-1 px-2 hover:bg-[#f7f8f5] rounded-xl transition">
          <div className="w-[22px] h-[22px] flex items-center justify-center text-[#f35c2b]">
            <MapPin className="w-5 h-5 text-[#f35c2b]" />
          </div>
          <div className="flex flex-col text-left">
            <span className="text-[11px] leading-tight text-[#748079]">
              Yetkazib berish manzili
            </span>
            <span className="text-[13px] font-semibold text-[#202d28] leading-tight">
              Toshkent, Amir Temur 15
            </span>
          </div>
          <ChevronDown className="w-4 h-4 text-[#748079] ml-1" />
        </div>

        {/* Search Bar */}
        <form
          onSubmit={handleSearch}
          className="hidden lg:flex items-center flex-1 max-w-[414px] bg-[#f7f8f5] h-[48px] rounded-[12px] px-4 gap-3 focus-within:ring-2 focus-within:ring-[#f35c2b]/20 transition"
        >
          <Search className="w-5 h-5 text-[#748079] shrink-0" />
          <input
            type="text"
            placeholder="Taom yoki restoran qidirish"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-[14px] text-[#202d28] placeholder-[#748079] focus:outline-none"
          />
        </form>

        {/* Right Actions */}
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Language selector */}
          <div className="hidden sm:flex items-center gap-1 cursor-pointer py-2 px-1 text-[14px] font-semibold text-[#202d28]">
            <span>UZ</span>
            <ChevronDown className="w-4 h-4 text-[#748079]" />
          </div>

          {/* Cart Button with refined spring bounce on item addition */}
          <Link
            href="/cart"
            className={`bg-[#f35c2b] hover:bg-[#df4d1e] text-white h-[44px] sm:h-[48px] px-4 sm:px-6 rounded-[12px] flex items-center gap-2.5 transition-all duration-200 active:scale-95 shadow-sm shadow-[#f35c2b]/20 hover:shadow-lg hover:shadow-[#f35c2b]/30 group ${
              bouncing ? 'animate-cart-bounce' : ''
            }`}
          >
            <ShoppingBag className="w-5 h-5 transition-transform duration-200 group-hover:scale-110" />
            <span className="text-[14px] font-semibold whitespace-nowrap">
              Savat {totalItemsCount > 0 ? `· ${totalItemsCount}` : ''}
            </span>
          </Link>

          {/* Work Mode Switcher (for Super Admin, Restaurant Staff, Couriers) */}
          {hasWorkMode && (
            <Link
              href={workHref}
              className="hidden sm:inline-flex bg-[#ebf4ec] hover:bg-[#dceee0] text-[#237b52] h-[44px] sm:h-[48px] px-4 rounded-[12px] items-center gap-1.5 text-[13px] font-semibold transition-all duration-200 active:scale-95 whitespace-nowrap"
            >
              <Briefcase className="w-4 h-4" />
              <span>Ish rejimi</span>
            </Link>
          )}

          {/* Login / Account Button (always goes to personal customer /account) */}
          {user ? (
            <Link
              href="/account"
              className="hidden sm:inline-flex bg-white hover:bg-[#f7f8f5] text-[#202d28] border border-[#e9ede9] h-[44px] sm:h-[48px] px-5 sm:px-6 rounded-[12px] items-center justify-center text-[14px] font-semibold transition-all duration-200 active:scale-95 hover:border-[#f35c2b]/40 hover:-translate-y-0.5"
            >
              {user.customerProfiles?.[0]?.fullName?.split(' ')[0] || user.phone || 'Kabinet'}
            </Link>
          ) : (
            <Link
              href="/sign-in"
              className="hidden sm:inline-flex bg-white hover:bg-[#f7f8f5] text-[#202d28] border border-[#e9ede9] h-[44px] sm:h-[48px] px-5 sm:px-6 rounded-[12px] items-center justify-center text-[14px] font-semibold transition-all duration-200 active:scale-95 hover:border-[#f35c2b]/40 hover:-translate-y-0.5"
            >
              Kirish
            </Link>
          )}

          {/* Mobile menu trigger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 text-[#202d28] hover:bg-[#f7f8f5] rounded-xl"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Secondary Sub-navigation (Figma design row) */}
      <div className="border-t border-[#e9ede9] bg-white">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20 h-[48px] flex items-center justify-between">
          <nav className="flex items-center gap-6 sm:gap-10 overflow-x-auto no-scrollbar py-2">
            {navLinks.map((link) => {
              const isActive = router.asPath === link.href || (link.href !== '/' && router.asPath.startsWith(link.href));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-[14px] whitespace-nowrap transition-colors ${
                    isActive
                      ? 'text-[#f35c2b] font-medium'
                      : 'text-[#748079] hover:text-[#202d28] font-medium'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <span className="hidden sm:inline-block text-[12px] text-[#748079] whitespace-nowrap">
            Har kuni 09:00 – 23:00
          </span>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#e9ede9] bg-white px-4 py-4 space-y-3 animate-in fade-in">
          {/* Mobile Search */}
          <form onSubmit={handleSearch} className="flex items-center bg-[#f7f8f5] h-[44px] rounded-[10px] px-3 gap-2">
            <Search className="w-4 h-4 text-[#748079]" />
            <input
              type="text"
              placeholder="Taom yoki restoran qidirish..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-[14px] text-[#202d28] placeholder-[#748079] focus:outline-none"
            />
          </form>

          {/* Mobile Location */}
          <div className="flex items-center gap-2 p-2 bg-[#f7f8f5] rounded-xl text-left">
            <MapPin className="w-4 h-4 text-[#f35c2b]" />
            <div>
              <p className="text-[11px] text-[#748079]">Yetkazib berish manzili</p>
              <p className="text-[13px] font-semibold text-[#202d28]">Toshkent, Amir Temur 15</p>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap gap-2">
            {hasWorkMode && (
              <Link
                href={workHref}
                className="w-full bg-[#ebf4ec] text-[#237b52] h-[42px] rounded-[10px] text-[14px] font-semibold flex items-center justify-center gap-2"
              >
                <Briefcase className="w-4 h-4" />
                Ish rejimiga o‘tish
              </Link>
            )}
            {user ? (
              <Link
                href="/account"
                className="flex-1 bg-white border border-[#e9ede9] h-[42px] rounded-[10px] text-[14px] font-semibold text-[#202d28] flex items-center justify-center"
              >
                {user.customerProfiles?.[0]?.fullName?.split(' ')[0] || 'Kabinet'}
              </Link>
            ) : (
              <Link
                href="/sign-in"
                className="flex-1 bg-white border border-[#e9ede9] h-[42px] rounded-[10px] text-[14px] font-semibold text-[#202d28] flex items-center justify-center"
              >
                Kirish
              </Link>
            )}
            <Link
              href="/cart"
              className="flex-1 bg-[#f35c2b] text-white h-[42px] rounded-[10px] text-[14px] font-semibold flex items-center justify-center gap-2"
            >
              Savat ({totalItemsCount})
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
