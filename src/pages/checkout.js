import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import YandexMapPicker, { searchAddressSuggestions } from '@/components/YandexMapPicker';
import { useCart } from '@/context/CartContext';
import { orderService } from '@/services/orderService';
import { calculateDeliveryFee } from '@/lib/deliveryPricing';
import { Check, ShieldCheck, ArrowRight, ArrowLeft, MapPin } from 'lucide-react';

export default function CheckoutPage() {
  const router = useRouter();
  const {
    items,
    subtotal,
    deliveryFee,
    discountAmount,
    totalPrice,
    promoCode,
    clearCart,
    isLoaded,
  } = useCart();

  // Form State
  const [formData, setFormData] = useState({
    name: 'Aziza',
    phone: '+998 90 123 45 67',
    street: 'Amir Temur shoh ko‘chasi',
    building: '15-uy',
    apartment: '24',
    landmark: 'Minor metrosi',
    paymentMethod: 'cash', // MVP: Cash on Delivery only; online methods coming soon
    noCallDelivery: true,
    orderNotes: '',
  });

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [deliveryLocation, setDeliveryLocation] = useState(null);
  const [addressSuggestions, setAddressSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const skipNextSuggestRef = useRef(true);

  useEffect(() => {
    if (skipNextSuggestRef.current) {
      skipNextSuggestRef.current = false;
      return;
    }

    const q = (formData.street || '').trim();
    if (q.length < 3) {
      setAddressSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearchingAddress(true);
      const results = await searchAddressSuggestions(q);
      setAddressSuggestions(results);
      setShowSuggestions(results.length > 0);
      setSearchingAddress(false);
    }, 350);

    return () => clearTimeout(timer);
  }, [formData.street]);

  const handleSelectSuggestion = (item) => {
    skipNextSuggestRef.current = true;
    setFormData((prev) => ({ ...prev, street: item.address }));
    setDeliveryLocation({ lat: item.lat, lng: item.lng });
    setAddressSuggestions([]);
    setShowSuggestions(false);
    if (errors.street) {
      setErrors((prev) => ({ ...prev, street: null }));
    }
  };

  const primaryRestaurantSlug = items[0]?.restaurantSlug || items[0]?.restaurant?.slug || null;
  const distanceCalc = calculateDeliveryFee({
    baseFee: deliveryFee,
    restaurantSlug: primaryRestaurantSlug,
    deliveryLat: deliveryLocation?.lat,
    deliveryLng: deliveryLocation?.lng,
  });
  const effectiveDeliveryFee = subtotal > 0 ? distanceCalc.deliveryFee : 0;
  const effectiveTotalPrice = Math.max(0, subtotal + effectiveDeliveryFee - discountAmount);

  const formatUz = (num) => new Intl.NumberFormat('uz-UZ').format(num) + ' so‘m';

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Ismingizni kiriting';
    if (!formData.phone.trim() || formData.phone.length < 9) {
      newErrors.phone = 'To‘g‘ri telefon raqamini kiriting';
    }
    if (!formData.street.trim()) newErrors.street = 'Ko‘cha va uy manzilini kiriting';
    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    const orderPayload = {
      customerName: formData.name,
      phoneNumber: formData.phone,
      address: `${formData.street}, ${formData.building}, ${formData.apartment} (${formData.landmark})`,
      paymentMethod: 'cash',
      noCallDelivery: formData.noCallDelivery,
      notes: formData.orderNotes,
      items: items.map((i) => ({
        id: i.id,
        name: i.name,
        price: i.price,
        quantity: i.quantity,
      })),
      promoCode,
      deliveryLocation: deliveryLocation
        ? { lat: deliveryLocation.lat, lng: deliveryLocation.lng }
        : null,
      subtotal,
      deliveryFee: effectiveDeliveryFee,
      discountAmount,
      totalPrice: effectiveTotalPrice,
    };

    const result = await orderService.createOrder(orderPayload);
    setIsSubmitting(false);

    if (result.success) {
      if (result.guestAccessToken && typeof window !== 'undefined') {
        try {
          sessionStorage.setItem(`foodly_guest_token_${result.data.id}`, result.guestAccessToken);
        } catch (e) {
          console.warn('Could not store guest token in sessionStorage', e);
        }
      }
      clearCart();
      router.push(`/orders/${result.data.id}`);
    } else {
      alert(result.error || 'Xatolik yuz berdi');
    }
  };

  if (!isLoaded) return null;

  const paymentMethodLabels = {
    card: 'Bank kartasi (Uzcard / Humo)',
    payme: 'Payme',
    click: 'Click',
    cash: 'Naqd pul (Kuryerga)',
  };

  // If order was successfully submitted, show confirmation state
  if (orderSuccess) {
    return (
      <Layout>
        <div className="max-w-[760px] mx-auto px-4 py-16 sm:py-24 text-center">
          <div className="w-20 h-20 bg-[#e8f5ee] text-[#237451] rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
            <Check className="w-10 h-10 stroke-[3]" />
          </div>
          <span className="text-[13px] font-bold text-[#237451] uppercase tracking-wider">
            BUYURTMA QABUL QILINDI
          </span>
          <h1 className="text-[32px] sm:text-[40px] font-extrabold text-[#202d28] mt-2 mb-4">
            Rahmat, {orderSuccess.customerName}!
          </h1>
          <p className="text-[15px] sm:text-[16px] text-[#748079] max-w-lg mx-auto mb-8 leading-relaxed">
            Sizning <b>#{orderSuccess.id}</b> raqamli buyurtmangiz muvaffaqiyatli qabul qilindi. Tez orada kuryerimiz taomni quyidagi manzilga yetkazadi:
          </p>

          <div className="bg-[#f7f8f5] border border-[#e9ede9] rounded-[20px] p-6 text-left max-w-md mx-auto mb-8 space-y-2 text-[14px]">
            <p><b>Manzil:</b> {orderSuccess.address}</p>
            <p><b>Telefon:</b> {orderSuccess.phoneNumber}</p>
            <p><b>To‘lov usuli:</b> {paymentMethodLabels[orderSuccess.paymentMethod] || orderSuccess.paymentMethod}</p>
            <p><b>Jami summa:</b> <span className="text-[#f35c2b] font-bold">{formatUz(orderSuccess.totalPrice)}</span></p>
            <p className="text-[12px] text-[#748079] pt-2 border-t border-[#e9ede9]">
              Taxminiy yetkazish vaqti: <b>{orderSuccess.estimatedDeliveryTime}</b>
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/"
              className="w-full sm:w-auto bg-[#f35c2b] hover:bg-[#df4d1e] text-white px-8 py-3.5 rounded-xl font-semibold text-[14px] transition"
            >
              Bosh sahifaga qaytish
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  // If cart is empty, prompt user to go to menu
  if (items.length === 0) {
    return (
      <Layout>
        <div className="max-w-[1440px] mx-auto px-4 py-20 text-center">
          <h2 className="text-[26px] font-bold text-[#202d28] mb-4">
            Savatingiz bo‘sh
          </h2>
          <p className="text-[14px] text-[#748079] mb-6">
            Buyurtma berish uchun avval savatga taom qo‘shing.
          </p>
          <Link
            href="/menu"
            className="inline-flex items-center gap-2 bg-[#f35c2b] text-white px-6 py-3 rounded-xl font-semibold text-[14px]"
          >
            Menyuga o‘tish
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      {/* Checkout Breadcrumb Header */}
      <div className="w-full bg-[#fbfcfb] border-b border-[#e9ede9] py-8 sm:py-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20">
          <p className="text-[12px] sm:text-[13px] text-[#748079] mb-2 font-medium">
            Bosh sahifa / Savat / Rasmiylashtirish
          </p>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <h1 className="text-[32px] sm:text-[38px] font-black text-[#202d28] tracking-tight">
              Buyurtmani rasmiylashtirish
            </h1>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-[13px] font-medium text-[#748079]">
              <span className="text-[#237451] font-bold">✓ Savat</span>
              <span className="hidden sm:inline">━━━━━</span>
              <span className="sm:hidden text-gray-300">/</span>
              <span className="text-[#f35c2b] font-bold">2. Rasmiylashtirish</span>
              <span className="hidden sm:inline">━━━━━</span>
              <span className="sm:hidden text-gray-300">/</span>
              <span>3. Tayyor</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-20 py-8 sm:py-12">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Form Sections (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            {/* Block 1: Contact Details */}
            <div className="bg-white border border-[#e9ede9] rounded-[22px] p-6 sm:p-8 space-y-5 shadow-sm">
              <div className="flex items-center gap-3 pb-2 border-b border-[#f7f8f5]">
                <div className="w-8 h-8 rounded-full bg-[#fff4e8] text-[#f35c2b] font-bold text-[14px] flex items-center justify-center">
                  1
                </div>
                <h2 className="text-[20px] font-bold text-[#202d28]">
                  Aloqa ma’lumotlari
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-medium text-[#748079] mb-1.5">
                    Ismingiz
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className={`w-full bg-white border ${
                      errors.name ? 'border-red-500' : 'border-[#e9ede9]'
                    } rounded-[10px] h-[48px] px-4 text-[14px] text-[#202d28] focus:outline-none focus:border-[#f35c2b]`}
                    placeholder="Ismingiz"
                  />
                  {errors.name && <p className="text-red-500 text-[11px] mt-1">{errors.name}</p>}
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#748079] mb-1.5">
                    Telefon raqamingiz
                  </label>
                  <input
                    type="text"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    className={`w-full bg-white border ${
                      errors.phone ? 'border-red-500' : 'border-[#e9ede9]'
                    } rounded-[10px] h-[48px] px-4 text-[14px] text-[#202d28] focus:outline-none focus:border-[#f35c2b]`}
                    placeholder="+998 90 123 45 67"
                  />
                  {errors.phone && <p className="text-red-500 text-[11px] mt-1">{errors.phone}</p>}
                </div>
              </div>
            </div>

            {/* Block 2: Delivery Address */}
            <div className="bg-white border border-[#e9ede9] rounded-[22px] p-6 sm:p-8 space-y-5 shadow-sm">
              <div className="flex items-center gap-3 pb-2 border-b border-[#f7f8f5]">
                <div className="w-8 h-8 rounded-full bg-[#fff4e8] text-[#f35c2b] font-bold text-[14px] flex items-center justify-center">
                  2
                </div>
                <h2 className="text-[20px] font-bold text-[#202d28]">
                  Yetkazib berish manzili
                </h2>
              </div>

              <YandexMapPicker
                value={deliveryLocation}
                distanceKm={distanceCalc.distanceKm}
                onChange={({ lat, lng, address }) => {
                  setDeliveryLocation({ lat, lng });
                  if (address) {
                    skipNextSuggestRef.current = true;
                    setFormData((prev) => ({ ...prev, street: address }));
                    setShowSuggestions(false);
                  }
                }}
              />

              <div className="relative">
                <label className="block text-[12px] font-medium text-[#748079] mb-1.5">
                  Ko‘cha va uy raqami
                </label>
                <input
                  type="text"
                  name="street"
                  autoComplete="off"
                  value={formData.street}
                  onChange={handleChange}
                  onFocus={() => {
                    if (addressSuggestions.length > 0) setShowSuggestions(true);
                  }}
                  onBlur={() => {
                    setTimeout(() => setShowSuggestions(false), 180);
                  }}
                  className={`w-full bg-white border ${
                    errors.street ? 'border-red-500' : 'border-[#e9ede9]'
                  } rounded-[10px] h-[48px] px-4 text-[14px] text-[#202d28] focus:outline-none focus:border-[#f35c2b]`}
                  placeholder="Masalan, Amir Temur shoh ko‘chasi, 15"
                />
                {searchingAddress && (
                  <p className="text-[11px] text-[#748079] mt-1">Manzillar qidirilmoqda...</p>
                )}
                {showSuggestions && addressSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-[76px] z-30 bg-white border border-[#e9ede9] rounded-[12px] shadow-lg overflow-hidden">
                    {addressSuggestions.map((item, idx) => (
                      <button
                        key={`${item.lat}-${item.lng}-${idx}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectSuggestion(item);
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#fff9f4] border-b border-[#f7f8f5] last:border-b-0 flex items-start gap-2.5 transition-colors"
                      >
                        <MapPin className="w-4 h-4 text-[#f35c2b] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[#202d28] truncate">
                            {item.label}
                          </div>
                          {item.sublabel && (
                            <div className="text-[11px] text-[#748079] truncate">
                              {item.sublabel}
                            </div>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {errors.street && <p className="text-red-500 text-[11px] mt-1">{errors.street}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[12px] font-medium text-[#748079] mb-1.5">
                    Bino / Korpus
                  </label>
                  <input
                    type="text"
                    name="building"
                    value={formData.building}
                    onChange={handleChange}
                    className="w-full bg-white border border-[#e9ede9] rounded-[10px] h-[48px] px-4 text-[14px] text-[#202d28] focus:outline-none focus:border-[#f35c2b]"
                    placeholder="15-uy"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#748079] mb-1.5">
                    Xonadon / Ofis
                  </label>
                  <input
                    type="text"
                    name="apartment"
                    value={formData.apartment}
                    onChange={handleChange}
                    className="w-full bg-white border border-[#e9ede9] rounded-[10px] h-[48px] px-4 text-[14px] text-[#202d28] focus:outline-none focus:border-[#f35c2b]"
                    placeholder="24"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#748079] mb-1.5">
                    Mo‘ljal
                  </label>
                  <input
                    type="text"
                    name="landmark"
                    value={formData.landmark}
                    onChange={handleChange}
                    className="w-full bg-white border border-[#e9ede9] rounded-[10px] h-[48px] px-4 text-[14px] text-[#202d28] focus:outline-none focus:border-[#f35c2b]"
                    placeholder="Minor metrosi"
                  />
                </div>
              </div>
            </div>

            {/* Block 3: Payment Method */}
            <div className="bg-white border border-[#e9ede9] rounded-[22px] p-6 sm:p-8 space-y-6 shadow-sm">
              <div className="flex items-center gap-3 pb-2 border-b border-[#f7f8f5]">
                <div className="w-8 h-8 rounded-full bg-[#fff4e8] text-[#f35c2b] font-bold text-[14px] flex items-center justify-center">
                  3
                </div>
                <h2 className="text-[20px] font-bold text-[#202d28]">
                  To‘lov usuli
                </h2>
              </div>

              {/* Payment Methods Options */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { id: 'cash', title: 'Naqd pul', desc: 'Kuryerga', available: true },
                  { id: 'payme', title: 'Payme', desc: 'Tez kunda', available: false },
                  { id: 'click', title: 'Click', desc: 'Tez kunda', available: false },
                  { id: 'card', title: 'Bank kartasi', desc: 'Tez kunda', available: false },
                ].map((pm) => {
                  const isChecked = pm.available && formData.paymentMethod === pm.id;
                  return (
                    <button
                      type="button"
                      key={pm.id}
                      disabled={!pm.available}
                      aria-disabled={!pm.available}
                      onClick={() => {
                        if (pm.available) {
                          setFormData({ ...formData, paymentMethod: pm.id });
                        }
                      }}
                      className={`p-3.5 rounded-[12px] border text-left transition ${
                        !pm.available
                          ? 'border-[#e9ede9] bg-[#f7f8f5] opacity-60 cursor-not-allowed'
                          : isChecked
                          ? 'border-[#f35c2b] bg-[#fff9f4] active:scale-95'
                          : 'border-[#e9ede9] bg-white hover:bg-[#f7f8f5] active:scale-95'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                              isChecked
                                ? 'border-[#f35c2b] bg-[#f35c2b]'
                                : 'border-[#748079]'
                            }`}
                          >
                            {isChecked && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                          <span
                            className={`text-[13px] font-semibold ${
                              isChecked ? 'text-[#f35c2b]' : 'text-[#202d28]'
                            }`}
                          >
                            {pm.title}
                          </span>
                        </div>
                        {!pm.available && (
                          <span className="text-[10px] font-semibold text-[#748079] bg-[#e9ede9] px-1.5 py-0.5 rounded">
                            Tez kunda
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#748079] block pl-5">
                        {pm.desc}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Delivery Preferences */}
              <div className="space-y-4 pt-2">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    name="noCallDelivery"
                    checked={formData.noCallDelivery}
                    onChange={handleChange}
                    className="w-4 h-4 rounded text-[#f35c2b] focus:ring-[#f35c2b] accent-[#f35c2b]"
                  />
                  <span className="text-[13px] font-medium text-[#202d28]">
                    Qo‘ng‘iroqsiz yetkazib berish (eshik oldida qoldirish)
                  </span>
                </label>

                <div>
                  <label className="block text-[12px] font-medium text-[#748079] mb-1">
                    Kuryer uchun izoh (ixtiyoriy)
                  </label>
                  <textarea
                    rows={2}
                    name="orderNotes"
                    value={formData.orderNotes}
                    onChange={handleChange}
                    placeholder="Masalan, domofon kodi 45, eshik qo‘ng‘irog‘ini bosmang..."
                    className="w-full bg-white border border-[#e9ede9] rounded-[10px] p-3 text-[13px] text-[#202d28] focus:outline-none focus:border-[#f35c2b]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Summary Column (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-[#e9ede9] rounded-[22px] p-6 space-y-5 shadow-sm sticky top-[120px]">
              <h3 className="font-bold text-[18px] text-[#202d28] pb-3 border-b border-[#e9ede9]">
                Buyurtma tarkibi ({items.length})
              </h3>

              {/* Items mini list */}
              <div className="max-h-[220px] overflow-y-auto divide-y divide-[#f7f8f5] space-y-2 pr-1 no-scrollbar">
                {items.map((i) => (
                  <div key={i.id} className="pt-2 flex items-center justify-between text-[13px]">
                    <div className="flex items-center gap-2">
                      <img
                        src={i.image}
                        alt={i.name}
                        className="w-9 h-9 rounded-lg object-cover"
                      />
                      <div>
                        <p className="font-semibold text-[#202d28] line-clamp-1">{i.name}</p>
                        <p className="text-[#748079] text-[11px]">{i.quantity} dona</p>
                      </div>
                    </div>
                    <span className="font-semibold text-[#202d28] shrink-0">
                      {formatUz(i.price * i.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Financial summary */}
              <div className="space-y-2.5 text-[14px] pt-3 border-t border-[#e9ede9]">
                <div className="flex justify-between text-[#748079]">
                  <span>Taomlar narxi</span>
                  <span className="font-semibold text-[#202d28]">{formatUz(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#748079]">
                  <span>
                    Yetkazib berish
                    {distanceCalc.distanceKm !== null ? ` (~${distanceCalc.distanceKm} km)` : ''}
                  </span>
                  <span className="font-semibold text-[#202d28]">{formatUz(effectiveDeliveryFee)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#237451] font-semibold">
                    <span>Chegirma</span>
                    <span>−{formatUz(discountAmount)}</span>
                  </div>
                )}
                <div className="border-t border-[#e9ede9] pt-3 flex justify-between items-baseline">
                  <span className="font-bold text-[16px] text-[#202d28]">Jami to‘lov</span>
                  <span className="font-black text-[22px] text-[#f35c2b]">
                    {formatUz(effectiveTotalPrice)}
                  </span>
                </div>
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#f35c2b] hover:bg-[#df4d1e] text-white h-[54px] rounded-[14px] flex items-center justify-center gap-2 font-semibold text-[15px] transition shadow-md shadow-[#f35c2b]/20 active:scale-95 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span>Buyurtma yuborilmoqda...</span>
                ) : (
                  <>
                    <span>Buyurtmani tasdiqlash</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-2 text-[12px] text-[#748079] pt-1">
                <ShieldCheck className="w-4 h-4 text-[#237451]" />
                <span>Ma’lumotlaringiz to‘liq himoyalangan</span>
              </div>
            </div>
          </div>
        </form>
      </div>
    </Layout>
  );
}
