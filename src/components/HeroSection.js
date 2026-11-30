import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Star } from 'lucide-react';

export default function HeroSection() {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 12; // tilt angle max 6 deg
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * -12;
    setTilt({ x, y });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  return (
    <section className="w-full bg-[#fff5e9] overflow-hidden">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column Text */}
          <div className="lg:col-span-6 space-y-6">
            {/* Tag Badge */}
            <div className="inline-flex items-center bg-[#ffe7d2] px-4 py-1.5 rounded-full animate-hero-title">
              <span className="text-[12px] sm:text-[13px] font-bold text-[#a94320] tracking-wider uppercase">
                TOSHKENTDA MAZALI HAYOT
              </span>
            </div>

            {/* Main Title */}
            <h1 className="text-[40px] sm:text-[54px] lg:text-[64px] font-extrabold text-[#202d28] leading-[1.1] tracking-tight animate-hero-title">
              Yaxshi taom. <br />
              Yaxshi kayfiyat.
            </h1>

            {/* Description */}
            <p className="text-[16px] sm:text-[18px] text-[#65716a] leading-relaxed max-w-[540px] animate-hero-desc">
              Sevimli restoranlaringizdan yangi tayyorlangan taomlar — 30 daqiqada eshigingiz oldida.
            </p>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-4 animate-hero-cta">
              <Link
                href="/menu"
                className="bg-[#f35c2b] hover:bg-[#df4d1e] text-white h-[54px] sm:h-[56px] px-8 rounded-[14px] flex items-center justify-center gap-3 font-semibold text-[15px] transition-all duration-300 shadow-md shadow-[#f35c2b]/25 active:scale-95 hover:shadow-xl hover:shadow-[#f35c2b]/35 hover:-translate-y-1 group"
              >
                <span>Hoziroq buyurtma berish</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1.5" />
              </Link>
            </div>

            {/* Benefit Check */}
            <div className="flex items-center gap-2 pt-1 text-[13px] sm:text-[14px] font-medium text-[#237451] animate-hero-stats">
              <span className="w-5 h-5 rounded-full bg-[#237451]/10 flex items-center justify-center font-bold text-[12px]">✓</span>
              <span>Birinchi buyurtmaga bepul yetkazish</span>
            </div>
          </div>

          {/* Right Column Image & Floating Cards with Subtle 3D Parallax */}
          <div
            className="lg:col-span-6 relative mt-6 lg:mt-0 flex justify-center animate-hero-img [perspective:1000px]"
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
          >
            {/* Hero Main Image with realistic smooth spring tilt */}
            <div
              className="w-full max-w-[620px] h-[340px] sm:h-[450px] lg:h-[520px] rounded-[28px] overflow-hidden relative shadow-[0_24px_50px_-12px_rgba(40,30,20,0.18)] group transition-transform duration-500 ease-out"
              style={{
                transform: `rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)`,
              }}
            >
              <img
                src="/assets/34b47d26-00c9-46d0-bc12-3feaf5078659.png"
                alt="Delicious food feast"
                className="w-full h-full object-cover transition-transform duration-1000 ease-out group-hover:scale-106"
              />
            </div>

            {/* Floating Card: Trusted by locals (Top Left) */}
            <div
              className="absolute -top-4 -left-2 sm:left-4 bg-white/95 backdrop-blur-md p-3 sm:p-4 rounded-[16px] shadow-[0px_12px_32px_0px_rgba(51,38,26,0.14)] border border-[#e9ede9] animate-badge-float transition-transform duration-500 ease-out"
              style={{
                transform: `translate3d(${tilt.x * 1.5}px, ${-tilt.y * 1.5}px, 20px)`,
              }}
            >
              <div className="flex items-center gap-1.5 text-[15px] sm:text-[16px] font-bold text-[#202d28]">
                <Star className="w-4 h-4 fill-[#f59e0b] text-[#f59e0b]" />
                <span>4.9 / 5</span>
              </div>
              <p className="text-[11px] sm:text-[12px] text-[#748079] mt-0.5 font-medium">
                10 000+ mamnun mijoz
              </p>
            </div>

            {/* Floating Card: Delivery Promise (Bottom Right) */}
            <div
              className="absolute -bottom-4 right-2 sm:right-6 bg-white/95 backdrop-blur-md p-3 sm:p-4 rounded-[16px] shadow-[0px_12px_32px_0px_rgba(51,38,26,0.14)] border border-[#e9ede9] flex items-center gap-3 animate-float [animation-delay:1.5s] transition-transform duration-500 ease-out"
              style={{
                transform: `translate3d(${-tilt.x * 1.5}px, ${tilt.y * 1.5}px, 20px)`,
              }}
            >
              <span className="text-[32px] sm:text-[38px] font-black text-[#f35c2b] leading-none">
                30
              </span>
              <div>
                <p className="text-[13px] sm:text-[14px] font-bold text-[#202d28] leading-tight">
                  daqiqada
                </p>
                <p className="text-[11px] sm:text-[12px] text-[#748079] leading-tight mt-0.5">
                  issiq va mazali yetkazamiz
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
