import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export default function SpecialOfferBanner() {
  const [copied, setCopied] = useState(false);
  const code = 'SALOM20';

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section id="special-offer" className="w-full bg-white py-8 sm:py-12">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20">
        <div className="bg-gradient-to-r from-[#1c2923] to-[#2b3d35] rounded-[24px] p-6 sm:p-10 lg:p-12 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 relative overflow-hidden shadow-lg">
          {/* Subtle background glow */}
          <div className="absolute -right-20 -top-20 w-80 h-80 bg-[#f35c2b]/20 rounded-full blur-3xl pointer-events-none" />

          {/* Left Text */}
          <div className="space-y-3 z-10 max-w-[650px]">
            <span className="inline-block text-[12px] sm:text-[13px] font-bold text-[#f35c2b] tracking-wider uppercase">
              BIRINCHI BUYURTMANGIZ UCHUN
            </span>
            <h3 className="text-[26px] sm:text-[34px] lg:text-[38px] font-extrabold leading-tight">
              Mazali boshlanish — 20 000 so‘m bizdan
            </h3>
            <p className="text-[14px] sm:text-[15px] text-[#b0beba]">
              100 000 so‘mdan yuqori birinchi buyurtmalar uchun maxsus chegirma promokodi.
            </p>
          </div>

          {/* Right Action: Promocode copy */}
          <div className="z-10 flex flex-col items-start lg:items-end gap-2 w-full sm:w-auto">
            <button
              onClick={handleCopy}
              className={`w-full sm:w-auto font-mono font-bold text-[18px] sm:text-[20px] tracking-wider px-8 py-3.5 rounded-[14px] flex items-center justify-center gap-3 transition-all duration-300 shadow-md active:scale-95 ${
                copied
                  ? 'bg-[#237451] text-white scale-105 shadow-lg shadow-[#237451]/30'
                  : 'bg-[#f35c2b] hover:bg-[#df4d1e] text-white hover:shadow-lg hover:shadow-[#f35c2b]/30 hover:-translate-y-0.5'
              }`}
            >
              <span>{code}</span>
              {copied ? <Check className="w-5 h-5 text-white animate-badge-pulse" /> : <Copy className="w-5 h-5 text-white/80" />}
            </button>
            <span className="text-[12px] text-[#8e9e99]">
              {copied ? 'Promokod nusxalandi!' : 'Promokodni nusxalash uchun bosing'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
