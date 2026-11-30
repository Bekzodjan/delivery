import { useState } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import { useCart } from '@/context/CartContext';
import { Trash2, ArrowRight, ShieldCheck, Tag, ShoppingBag } from 'lucide-react';

export default function CartPage() {
  const {
    items,
    totalItemsCount,
    subtotal,
    deliveryFee,
    discountAmount,
    totalPrice,
    updateQuantity,
    removeFromCart,
    clearCart,
    promoCode,
    applyPromo,
    removePromo,
    isLoaded,
  } = useCart();

  const [promoInput, setPromoInput] = useState('');
  const [promoMessage, setPromoMessage] = useState({ text: '', isError: false });

  const formatUz = (num) => new Intl.NumberFormat('uz-UZ').format(num) + ' so‘m';

  const handleApplyPromo = async (e) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    const res = await applyPromo(promoInput);
    setPromoMessage({ text: res.message, isError: !res.success });
  };

  if (!isLoaded) {
    return (
      <Layout>
        <div className="max-w-[1440px] mx-auto px-4 py-24 text-center">
          <p className="text-[#748079]">Savat yuklanmoqda...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      {/* Heading */}
      <div className="w-full bg-[#fbfcfb] border-b border-[#e9ede9] py-8 sm:py-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20">
          <p className="text-[12px] sm:text-[13px] text-[#748079] mb-2 font-medium">
            Bosh sahifa / Savat
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h1 className="text-[32px] sm:text-[40px] font-black text-[#202d28] tracking-tight">
              Savat ({totalItemsCount} ta taom)
            </h1>
            {items.length > 0 && (
              <button
                onClick={clearCart}
                className="text-[13px] font-medium text-[#748079] hover:text-[#f35c2b] flex items-center gap-1.5 self-start sm:self-auto"
              >
                <Trash2 className="w-4 h-4" />
                <span>Savatni tozalash</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20 py-8 sm:py-12">
        {items.length === 0 ? (
          <div className="text-center py-20 bg-[#fbfcfb] border border-[#e9ede9] rounded-[24px] max-w-xl mx-auto p-8">
            <div className="w-20 h-20 bg-[#fff5e9] text-[#f35c2b] rounded-full flex items-center justify-center mx-auto mb-5">
              <ShoppingBag className="w-10 h-10" />
            </div>
            <h2 className="text-[24px] font-bold text-[#202d28] mb-2">
              Savatingiz hozircha bo‘sh
            </h2>
            <p className="text-[14px] text-[#748079] mb-6">
              Siz hali hech narsa tanlamadingiz. Mazali taomlar menyusini ko‘rib chiqing va buyurtma bering!
            </p>
            <Link
              href="/menu"
              className="inline-flex items-center gap-2 bg-[#f35c2b] hover:bg-[#df4d1e] text-white px-8 py-3.5 rounded-xl font-semibold text-[14px] transition shadow-md"
            >
              <span>Taomlar menyusiga o‘tish</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Items Column (8 cols) */}
            <div className="lg:col-span-8 bg-white border border-[#e9ede9] rounded-[22px] p-5 sm:p-7 space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#e9ede9]">
                <span className="font-bold text-[18px] text-[#202d28]">
                  Buyurtma tarkibi
                </span>
                <span className="text-[13px] text-[#748079]">
                  Yetkazish vaqti: ~30 daq
                </span>
              </div>

              {/* Items List */}
              <div className="divide-y divide-[#e9ede9]">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                  >
                    {/* Image and Title */}
                    <div className="flex items-center gap-4">
                      <div className="w-[84px] h-[76px] sm:w-[96px] sm:h-[84px] rounded-[14px] overflow-hidden bg-[#f7f8f5] shrink-0">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div>
                        <h4 className="font-semibold text-[16px] sm:text-[17px] text-[#202d28]">
                          {item.name}
                        </h4>
                        {item.subtitle && (
                          <p className="text-[12px] text-[#748079] mt-0.5">
                            {item.subtitle}
                          </p>
                        )}
                        <p className="text-[12px] font-medium text-[#748079] mt-1">
                          {formatUz(item.price)} / dona
                        </p>
                      </div>
                    </div>

                    {/* Quantity + Item Total Price + Remove */}
                    <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto pt-2 sm:pt-0">
                      {/* Counter */}
                      <div className="flex items-center bg-[#f7f8f5] border border-[#e9ede9] rounded-[10px] h-[38px] px-2 gap-3 text-[#202d28]">
                        <button
                          onClick={() => updateQuantity(item.id, -1)}
                          className="w-6 h-6 flex items-center justify-center text-[18px] font-medium hover:text-[#f35c2b] transition active:scale-90"
                        >
                          −
                        </button>
                        <span className="text-[14px] font-semibold w-4 text-center transition-transform duration-150">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.id, 1)}
                          className="w-6 h-6 flex items-center justify-center text-[18px] font-medium hover:text-[#f35c2b] transition active:scale-90"
                        >
                          +
                        </button>
                      </div>

                      {/* Line sum */}
                      <span className="font-bold text-[16px] sm:text-[17px] text-[#202d28] min-w-[90px] text-right transition-all duration-200">
                        {formatUz(item.price * item.quantity)}
                      </span>

                      {/* Remove Button */}
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="text-[#748079] hover:text-red-500 p-1 text-[20px] leading-none transition"
                        title="O‘chirish"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Free delivery promo tip */}
              <div className="p-4 bg-[#fff9f4] border border-[#ffe7d2] rounded-xl flex items-center gap-3">
                <Tag className="w-5 h-5 text-[#f35c2b] shrink-0" />
                <p className="text-[13px] text-[#202d28]">
                  {subtotal >= 100000 ? (
                    <span className="text-[#237451] font-semibold">
                      Tabriklaymiz! 100 000 so‘mdan oshdi — SALOM20 promokodi orqali 20 000 so‘m chegirma faol.
                    </span>
                  ) : (
                    <span>
                      Yana <b>{formatUz(100000 - subtotal)}</b> lik xarid qiling va <b>20 000 so‘m</b> chegirmaga ega bo‘ling!
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Right Summary Column (4 cols) */}
            <div className="lg:col-span-4 space-y-6">
              {/* Order Calculation Card */}
              <div className="bg-white border border-[#e9ede9] rounded-[22px] p-6 space-y-5 shadow-sm">
                <h3 className="font-bold text-[18px] text-[#202d28] pb-3 border-b border-[#e9ede9]">
                  Buyurtma xulosasi
                </h3>

                <div className="space-y-3 text-[14px]">
                  <div className="flex justify-between text-[#748079]">
                    <span>Taomlar narxi</span>
                    <span className="font-semibold text-[#202d28]">{formatUz(subtotal)}</span>
                  </div>

                  <div className="flex justify-between text-[#748079]">
                    <span>Yetkazib berish</span>
                    <span className="font-semibold text-[#202d28]">
                      {deliveryFee > 0 ? formatUz(deliveryFee) : 'Bepul'}
                    </span>
                  </div>

                  {discountAmount > 0 && (
                    <div className="flex justify-between text-[#237451] font-semibold">
                      <span>Chegirma ({promoCode})</span>
                      <span>−{formatUz(discountAmount)}</span>
                    </div>
                  )}

                  <div className="border-t border-[#e9ede9] pt-3 flex justify-between items-baseline">
                    <span className="font-bold text-[16px] text-[#202d28]">Jami to‘lov</span>
                    <span className="font-black text-[22px] text-[#f35c2b]">
                      {formatUz(totalPrice)}
                    </span>
                  </div>
                </div>

                {/* Promo Code Input */}
                <form onSubmit={handleApplyPromo} className="pt-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Promokod"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      className="flex-1 bg-[#f7f8f5] border border-[#e9ede9] rounded-xl px-3 text-[13px] text-[#202d28] focus:outline-none uppercase font-mono"
                    />
                    <button
                      type="submit"
                      className="bg-[#202d28] hover:bg-black text-white px-4 py-2.5 rounded-xl text-[13px] font-semibold transition"
                    >
                      Qo‘llash
                    </button>
                  </div>
                  {promoMessage.text && (
                    <p
                      className={`text-[12px] mt-1.5 font-medium ${
                        promoMessage.isError ? 'text-red-500' : 'text-[#237451]'
                      }`}
                    >
                      {promoMessage.text}
                    </p>
                  )}
                </form>

                {/* Checkout CTA */}
                <Link
                  href="/checkout"
                  className="w-full bg-[#f35c2b] hover:bg-[#df4d1e] text-white h-[52px] rounded-[14px] flex items-center justify-center gap-2 font-semibold text-[15px] transition shadow-md shadow-[#f35c2b]/20 active:scale-95"
                >
                  <span>Rasmiylashtirishga o‘tish</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <div className="flex items-center justify-center gap-2 text-[12px] text-[#748079] pt-1">
                  <ShieldCheck className="w-4 h-4 text-[#237451]" />
                  <span>Xavfsiz va kafolatlangan to‘lov</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
