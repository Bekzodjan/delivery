import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import { orderService } from '@/services/orderService';
import {
  CheckCircle,
  Clock,
  Bike,
  Package,
  AlertCircle,
  ChevronLeft,
  Store,
  Phone,
  MapPin,
  RefreshCw,
} from 'lucide-react';

const STATUS_STEPS = [
  { key: 'PENDING', label: 'Qabul qilindi', desc: 'Buyurtmangiz tizimga kelib tushdi' },
  { key: 'ACCEPTED', label: 'Tasdiqlandi', desc: 'Restoran buyurtmangizni qabul qildi' },
  { key: 'PREPARING', label: 'Tayyorlanmoqda', desc: 'Oshpazlar taomni tayyorlamoqda' },
  { key: 'ON_THE_WAY', label: 'Kuryer yo‘lda', desc: 'Kuryer manzilingiz sari harakatlanmoqda' },
  { key: 'DELIVERED', label: 'Yetkazildi', desc: 'Yoqimli ishtaha!' },
];

const STATUS_PROGRESS = {
  PENDING: 1,
  ACCEPTED: 2,
  PREPARING: 3,
  ON_THE_WAY: 4,
  DELIVERED: 5,
  CANCELLED: -1,
};

export default function OrderTrackingPage() {
  const router = useRouter();
  const { id } = router.query;

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchOrder = async (isManual = false) => {
    if (!id) return;
    if (isManual) setIsRefreshing(true);
    try {
      const guestToken = typeof window !== 'undefined' ? sessionStorage.getItem(`foodly_guest_token_${id}`) : null;
      const res = await orderService.getOrderById(id, guestToken);
      if (res.success && res.data) {
        setOrder(res.data);
        setError(null);
      } else {
        setError(res.error || 'Buyurtma topilmadi yoki ko‘rish uchun ruxsat yo‘q.');
      }
    } catch (err) {
      setError(err.message || 'Xatolik yuz berdi');
    } finally {
      setLoading(false);
      if (isManual) setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchOrder();
    }
  }, [id]);

  // Polling for live status updates if order is active
  useEffect(() => {
    if (!id || !order) return;
    if (order.status === 'DELIVERED' || order.status === 'CANCELLED') return;

    const interval = setInterval(() => {
      fetchOrder();
    }, 10000); // Poll every 10 seconds

    return () => clearInterval(interval);
  }, [id, order?.status]);

  const formatPrice = (val) => new Intl.NumberFormat('uz-UZ').format(val || 0) + ' so‘m';

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('uz-UZ', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const paymentMethodLabels = {
    CARD: 'Bank kartasi (Uzcard / Humo)',
    PAYME: 'Payme',
    CLICK: 'Click',
    CASH: 'Naqd pul (Kuryerga)',
    card: 'Bank kartasi (Uzcard / Humo)',
    payme: 'Payme',
    click: 'Click',
    cash: 'Naqd pul (Kuryerga)',
  };

  if (loading) {
    return (
      <Layout>
        <div className="max-w-[1000px] mx-auto px-4 py-24 text-center">
          <div className="w-12 h-12 border-4 border-[#237451] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-[15px] text-[#65746b]">Buyurtma holati tekshirilmoqda...</p>
        </div>
      </Layout>
    );
  }

  if (error || !order) {
    return (
      <Layout>
        <div className="max-w-[600px] mx-auto px-4 py-24 text-center">
          <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-5">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h1 className="text-[24px] font-bold text-[#202d28] mb-2">Buyurtmani ko‘rish imkoni yo‘q</h1>
          <p className="text-[14px] text-[#65746b] mb-8 leading-relaxed">
            {error || 'Siz ushbu buyurtmani ko‘rish huquqiga ega emassiz yoki buyurtma mavjud emas.'}
          </p>
          <div className="flex justify-center gap-4">
            <Link
              href="/"
              className="bg-[#237451] text-white px-6 py-2.5 rounded-xl font-medium text-[14px] hover:bg-[#1b5e41] transition"
            >
              Bosh sahifaga qaytish
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  const currentStep = STATUS_PROGRESS[order.status] || 1;
  const isCancelled = order.status === 'CANCELLED';

  return (
    <Layout>
      <Head>
        <title>Buyurtma {order.orderNumber?.startsWith('#') ? order.orderNumber : `#${order.orderNumber}`} kuzatuvi | Foodly</title>
      </Head>

      <div className="bg-[#fbfcfb] border-b border-[#e9ede9] py-6 sm:py-8">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6">
          <Link
            href="/my-orders"
            className="inline-flex items-center text-[13px] text-[#65746b] hover:text-[#237451] mb-4 transition font-medium"
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            Buyurtmalarimga qaytish
          </Link>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-[24px] sm:text-[30px] font-bold text-[#202d28]">
                  Buyurtma {order.orderNumber?.startsWith('#') ? order.orderNumber : `#${order.orderNumber}`}
                </h1>
                {isCancelled ? (
                  <span className="px-3 py-1 rounded-full text-[12px] font-semibold bg-red-100 text-red-700">
                    Bekor qilingan
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full text-[12px] font-semibold bg-[#e8f5ee] text-[#237451]">
                    {STATUS_STEPS.find((s) => s.key === order.status)?.label || 'Jarayonda'}
                  </span>
                )}
              </div>
              <p className="text-[13px] text-[#65746b] mt-1">
                Berilgan vaqt: {formatDate(order.createdAt)}
              </p>
            </div>

            <button
              onClick={() => fetchOrder(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#e9ede9] rounded-xl text-[13px] font-medium text-[#202d28] hover:bg-gray-50 transition shadow-sm self-start sm:self-center"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#237451]' : 'text-[#65746b]'}`} />
              Yangilash
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8">
        {/* Status Tracker */}
        <div className="bg-white border border-[#e9ede9] rounded-[20px] p-6 sm:p-8 mb-8 shadow-sm">
          <h2 className="text-[17px] font-bold text-[#202d28] mb-6">Yetkazib berish holati</h2>

          {isCancelled ? (
            <div className="p-4 bg-red-50 border border-red-100 rounded-xl text-red-800 text-[14px]">
              <p className="font-semibold">Ushbu buyurtma bekor qilingan.</p>
              <p className="text-[13px] text-red-600 mt-1">Savollaringiz bo‘lsa qo‘llab-quvvatlash xizmati bilan bog‘laning.</p>
            </div>
          ) : (
            <div className="relative">
              {/* Stepper bar */}
              <div className="hidden md:grid grid-cols-5 gap-2 relative">
                {STATUS_STEPS.map((step, idx) => {
                  const stepNum = idx + 1;
                  const isDone = currentStep > stepNum;
                  const isCurrent = currentStep === stepNum;

                  return (
                    <div key={step.key} className="flex flex-col items-center text-center relative z-10">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-[14px] transition-all duration-300 ${
                          isDone
                            ? 'bg-[#237451] text-white'
                            : isCurrent
                            ? 'bg-[#f35c2b] text-white ring-4 ring-[#ffeae2]'
                            : 'bg-[#f0f3f1] text-[#748079]'
                        }`}
                      >
                        {isDone ? <CheckCircle className="w-5 h-5 stroke-[2.5]" /> : stepNum}
                      </div>
                      <span className={`text-[13px] mt-3 font-semibold ${isCurrent ? 'text-[#f35c2b]' : isDone ? 'text-[#202d28]' : 'text-[#748079]'}`}>
                        {step.label}
                      </span>
                      <span className="text-[11px] text-[#748079] mt-0.5 max-w-[140px] leading-snug">
                        {step.desc}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Mobile Stepper (Vertical) */}
              <div className="md:hidden space-y-5">
                {STATUS_STEPS.map((step, idx) => {
                  const stepNum = idx + 1;
                  const isDone = currentStep > stepNum;
                  const isCurrent = currentStep === stepNum;

                  return (
                    <div key={step.key} className="flex items-start gap-4">
                      <div
                        className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center font-bold text-[12px] ${
                          isDone
                            ? 'bg-[#237451] text-white'
                            : isCurrent
                            ? 'bg-[#f35c2b] text-white ring-4 ring-[#ffeae2]'
                            : 'bg-[#f0f3f1] text-[#748079]'
                        }`}
                      >
                        {isDone ? <CheckCircle className="w-4 h-4 stroke-[2.5]" /> : stepNum}
                      </div>
                      <div>
                        <div className={`text-[14px] font-semibold ${isCurrent ? 'text-[#f35c2b]' : isDone ? 'text-[#202d28]' : 'text-[#748079]'}`}>
                          {step.label}
                        </div>
                        <div className="text-[12px] text-[#748079] mt-0.5">{step.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Order Items & Delivery Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Restaurant Info */}
            {order.restaurant && (
              <div className="bg-white border border-[#e9ede9] rounded-[20px] p-6 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-[#e8f5ee] text-[#237451] flex items-center justify-center shrink-0">
                    <Store className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-bold text-[#202d28]">{order.restaurant.name}</h3>
                    <p className="text-[12px] text-[#65746b] flex items-center gap-1.5 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-[#65746b]" />
                      {order.restaurant.address || 'Toshkent shahri'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Items Card */}
            <div className="bg-white border border-[#e9ede9] rounded-[20px] p-6 shadow-sm">
              <h3 className="text-[16px] font-bold text-[#202d28] mb-4">Buyurtma tarkibi</h3>
              <div className="divide-y divide-[#f0f3f1]">
                {order.items?.map((item) => {
                  const unitPrice = item.priceSnapshot ?? item.unitPrice ?? 0;
                  const lineTotal = item.totalPrice ?? item.subtotalPrice ?? (unitPrice * item.quantity);
                  const itemName = item.nameSnapshot || item.productName || item.product?.name;

                  return (
                    <div key={item.id} className="py-3.5 flex items-center justify-between first:pt-0 last:pb-0">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#f7f8f5] flex items-center justify-center font-bold text-[13px] text-[#237451] shrink-0 border border-[#e9ede9]">
                          {item.quantity}×
                        </div>
                        <div>
                          <p className="text-[14px] font-medium text-[#202d28]">{itemName}</p>
                          <p className="text-[12px] text-[#65746b]">{formatPrice(unitPrice)} / dona</p>
                        </div>
                      </div>
                      <span className="text-[14px] font-semibold text-[#202d28]">
                        {formatPrice(lineTotal)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Delivery Destination */}
            <div className="bg-white border border-[#e9ede9] rounded-[20px] p-6 shadow-sm">
              <h3 className="text-[16px] font-bold text-[#202d28] mb-4">Yetkazish ma’lumotlari</h3>
              <div className="space-y-3 text-[14px]">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#f35c2b] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#202d28]">Manzil: </span>
                    <span className="text-[#65746b]">{order.deliveryAddress || order.address}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-[#237451] shrink-0" />
                  <div>
                    <span className="font-semibold text-[#202d28]">Telefon: </span>
                    <span className="text-[#65746b]">{order.phoneNumber || order.customerPhone}</span>
                  </div>
                </div>
                {order.notes && (
                  <div className="text-[13px] bg-[#f7f8f5] p-3 rounded-xl border border-[#e9ede9] text-[#65746b] mt-2">
                    <span className="font-semibold text-[#202d28]">Izoh: </span>
                    {order.notes}
                  </div>
                )}
                {order.noCallDelivery && (
                  <div className="inline-flex items-center gap-1.5 text-[12px] bg-[#e8f5ee] text-[#237451] px-2.5 py-1 rounded-md font-medium">
                    <CheckCircle className="w-3.5 h-3.5" />
                    Qo‘ng‘iroq qilinmasin (eshik oldida qoldiring)
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Cost Summary */}
          <div className="space-y-6">
            <div className="bg-white border border-[#e9ede9] rounded-[20px] p-6 shadow-sm">
              <h3 className="text-[16px] font-bold text-[#202d28] mb-4">To‘lov xulosasi</h3>
              <div className="space-y-2.5 text-[14px] text-[#65746b]">
                <div className="flex justify-between">
                  <span>Mahsulotlar:</span>
                  <span className="font-medium text-[#202d28]">
                    {formatPrice(order.subtotal ?? order.itemsPrice ?? (order.totalPrice - (order.deliveryFee ?? order.deliveryPrice ?? 0)))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Yetkazib berish:</span>
                  <span className="font-medium text-[#202d28]">
                    {formatPrice(order.deliveryFee ?? order.deliveryPrice ?? 0)}
                  </span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-[#237451]">
                    <span>Chegirma:</span>
                    <span className="font-medium">-{formatPrice(order.discountAmount)}</span>
                  </div>
                )}
                <div className="border-t border-[#e9ede9] pt-3 flex justify-between text-[16px] font-bold text-[#202d28]">
                  <span>Jami to‘lov:</span>
                  <span className="text-[#f35c2b]">{formatPrice(order.totalPrice)}</span>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#e9ede9] text-[13px] text-[#65746b]">
                <span className="font-semibold text-[#202d28]">To‘lov usuli: </span>
                {paymentMethodLabels[order.paymentMethod] || order.paymentMethod}
              </div>
            </div>

            <div className="bg-[#f7f8f5] border border-[#e9ede9] rounded-[20px] p-5 text-center">
              <Package className="w-8 h-8 text-[#237451] mx-auto mb-2" />
              <p className="text-[13px] font-semibold text-[#202d28]">Yordam kerakmi?</p>
              <p className="text-[12px] text-[#65746b] mt-0.5">
                Buyurtma bo‘yicha har qanday savol bo‘lsa, qo‘llab-quvvatlash xizmatiga murojaat qiling.
              </p>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
