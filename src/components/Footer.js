import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="w-full bg-white border-t border-[#e9ede9] mt-auto">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20 pt-12 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12 mb-12">
          {/* Col 1: Brand & Desc */}
          <div className="space-y-4">
            <Link href="/" className="inline-block">
              <span className="font-extrabold text-[34px] leading-none text-[#f35c2b]">
                foodly
              </span>
            </Link>
            <p className="text-[14px] leading-relaxed text-[#748079] max-w-[320px]">
              Sevimli taomingiz, eshigingizgacha. Toshkent bo‘ylab tezkor va sifatli yetkazib berish.
            </p>
          </div>

          {/* Col 2: About Links */}
          <div>
            <h4 className="text-[16px] font-semibold text-[#202d28] mb-4">
              Foodly haqida
            </h4>
            <ul className="space-y-2.5 text-[14px] text-[#748079]">
              <li>
                <Link href="#" className="hover:text-[#f35c2b] transition">
                  Biz haqimizda
                </Link>
              </li>
              <li>
                <Link href="#" className="hover:text-[#f35c2b] transition">
                  Hamkor bo‘lish
                </Link>
              </li>
              <li>
                <Link href="#" className="hover:text-[#f35c2b] transition">
                  Kuryer bo‘ling
                </Link>
              </li>
              <li>
                <Link href="#" className="hover:text-[#f35c2b] transition">
                  Vakansiyalar
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Help */}
          <div>
            <h4 className="text-[16px] font-semibold text-[#202d28] mb-4">
              Yordam
            </h4>
            <ul className="space-y-2.5 text-[14px] text-[#748079]">
              <li>
                <Link href="#" className="hover:text-[#f35c2b] transition">
                  Ko‘p beriladigan savollar
                </Link>
              </li>
              <li>
                <Link href="#" className="hover:text-[#f35c2b] transition">
                  Yetkazib berish shartlari
                </Link>
              </li>
              <li>
                <Link href="#" className="hover:text-[#f35c2b] transition">
                  Qaytarish va to‘lov
                </Link>
              </li>
              <li>
                <Link href="#" className="hover:text-[#f35c2b] transition">
                  Foydalanuvchi shartnomasi
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Contact */}
          <div>
            <h4 className="text-[16px] font-semibold text-[#202d28] mb-4">
              Biz bilan bog‘laning
            </h4>
            <div className="space-y-3">
              <a
                href="tel:+998712004040"
                className="block text-[18px] font-bold text-[#202d28] hover:text-[#f35c2b] transition"
              >
                +998 71 200 40 40
              </a>
              <a
                href="https://t.me"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#f35c2b] hover:underline"
              >
                Salom, biz Telegram’damiz ↗
              </a>
              <p className="text-[13px] text-[#748079]">
                Qo‘llab-quvvatlash xizmati tunu-kun ishlaydi
              </p>
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-[#e9ede9] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-[#748079]">
          <p>© 2025 Foodly. Barcha huquqlar himoyalangan.</p>
          <div className="flex items-center gap-6">
            <Link href="#" className="hover:text-[#202d28] transition">
              Maxfiylik siyosati
            </Link>
            <span>•</span>
            <span className="text-[#202d28] font-medium">
              O‘zbekiston uchun mehr bilan ❤️
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
