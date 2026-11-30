import { Smartphone, Download } from 'lucide-react';

export default function AppBanner() {
  return (
    <section className="w-full bg-white py-12 sm:py-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20">
        <div className="bg-[#fff5e9] rounded-[28px] border border-[#ffe7d2] p-8 sm:p-12 lg:p-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center overflow-hidden relative">
          {/* Left Text */}
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-block text-[12px] sm:text-[13px] font-bold text-[#f35c2b] tracking-wider uppercase">
              FOODLY ILOVASI
            </span>
            <h2 className="text-[32px] sm:text-[42px] font-black text-[#202d28] leading-[1.15]">
              Mazali hayot — doim yoningizda.
            </h2>
            <p className="text-[15px] sm:text-[16px] text-[#65716a] max-w-[480px] leading-relaxed">
              Buyurtma bering, kuryerni real vaqtda kuzating va har bir buyurtmangiz uchun keshbek to‘plang.
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <button
                onClick={() => alert('App Store ilovasi tez orada yuklanadi!')}
                className="bg-[#202d28] hover:bg-black text-white px-6 py-3.5 rounded-[14px] flex items-center gap-3 font-semibold text-[14px] transition active:scale-95 shadow-sm"
              >
                <span>↓ App Store</span>
              </button>
              <button
                onClick={() => alert('Google Play ilovasi tez orada yuklanadi!')}
                className="bg-white hover:bg-[#f7f8f5] text-[#202d28] border border-[#e9ede9] px-6 py-3.5 rounded-[14px] flex items-center gap-3 font-semibold text-[14px] transition active:scale-95 shadow-sm"
              >
                <span>▷ Google Play</span>
              </button>
            </div>
          </div>

          {/* Right Preview Card */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="w-full max-w-[320px] bg-white rounded-[22px] p-6 shadow-[0px_16px_36px_0px_rgba(51,38,26,0.08)] border border-[#e9ede9] space-y-4">
              <div className="flex items-center justify-between border-b border-[#f7f8f5] pb-3">
                <span className="font-extrabold text-[20px] text-[#f35c2b]">foodly</span>
                <span className="bg-[#e8f5ee] text-[#237451] text-[11px] font-bold px-2.5 py-1 rounded-full">
                  Faol
                </span>
              </div>

              <div className="bg-[#fff5e9] p-3 rounded-[12px] text-center">
                <p className="text-[14px] font-bold text-[#f35c2b]">Buyurtma yo‘lda 🛵</p>
              </div>

              <div>
                <p className="text-[12px] text-[#748079]">Tez orada eshigingiz oldida</p>
                <p className="text-[24px] font-black text-[#202d28]">12–15 daqiqa</p>
              </div>

              {/* Progress track */}
              <div className="pt-2">
                <div className="w-full bg-[#f7f8f5] h-2 rounded-full overflow-hidden">
                  <div className="bg-[#f35c2b] h-full w-3/4 rounded-full" />
                </div>
                <div className="flex justify-between text-[11px] text-[#748079] mt-2">
                  <span>Tayyorlandi</span>
                  <span className="text-[#f35c2b] font-semibold">Yo‘lda</span>
                  <span>Yetkazildi</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
