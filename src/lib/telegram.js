/**
 * Telegram Bot Notification Service for Foodly.
 * Sends non-blocking HTML notifications for new orders, status updates,
 * courier assignments, and password-reset alerts.
 *
 * Reads TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID from environment variables.
 * Never throws unhandled exceptions so notification failures cannot break orders.
 */

const TELEGRAM_TIMEOUT_MS = 5000;

const STATUS_LABELS_UZ = {
  PENDING: '🆕 Yangi (Kutilmoqda)',
  ACCEPTED: '✅ Qabul qilindi',
  PREPARING: '👨‍🍳 Tayyorlanmoqda',
  ON_THE_WAY: '🛵 Kuryer yo‘lda',
  DELIVERED: '🎉 Yetkazildi',
  CANCELLED: '❌ Bekor qilingan',
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatPrice(val) {
  return new Intl.NumberFormat('uz-UZ').format(Number(val) || 0) + ' so‘m';
}

export async function sendTelegramMessage(htmlText, chatIdOverride = null) {
  const token = typeof process.env.TELEGRAM_BOT_TOKEN === 'string'
    ? process.env.TELEGRAM_BOT_TOKEN.trim()
    : '';
  const chatId = chatIdOverride || (
    typeof process.env.TELEGRAM_CHAT_ID === 'string'
      ? process.env.TELEGRAM_CHAT_ID.trim()
      : ''
  );

  if (!token || !chatId) {
    return { sent: false, reason: 'not_configured' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TELEGRAM_TIMEOUT_MS);

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error(`[Telegram] API HTTP ${res.status}:`, errText.slice(0, 200));
      return { sent: false, status: res.status };
    }

    return { sent: true };
  } catch (err) {
    console.error('[Telegram] Notification failed:', err.message);
    return { sent: false, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

export async function notifyNewOrder(order, location = null) {
  const itemsLines = (order.items || [])
    .map((item) => `  • ${escapeHtml(item.nameSnapshot || item.product?.name || 'Taom')} × ${item.quantity} — ${formatPrice(item.totalPrice)}`)
    .join('\n');

  let locationLine = '';
  if (location && Number.isFinite(location.lat) && Number.isFinite(location.lng)) {
    const lat = Number(location.lat).toFixed(6);
    const lng = Number(location.lng).toFixed(6);
    const distPart = Number.isFinite(location.distanceKm) ? ` (~${location.distanceKm} km)` : '';
    locationLine = `\n🗺 <b>Xarita${distPart}:</b> <a href="https://yandex.uz/maps/?pt=${lng},${lat}&z=16&l=map">Joylashuvni ochish</a>`;
  }

  const text = [
    `🍽 <b>YANGI BUYURTMA ${escapeHtml(order.orderNumber)}</b>`,
    `🏪 <b>Restoran:</b> ${escapeHtml(order.restaurant?.name || '—')}`,
    `👤 <b>Mijoz:</b> ${escapeHtml(order.customerName)}`,
    `📞 <b>Telefon:</b> ${escapeHtml(order.phoneNumber)}`,
    `📍 <b>Manzil:</b> ${escapeHtml(order.deliveryAddress)}${locationLine}`,
    order.notes ? `📝 <b>Izoh:</b> ${escapeHtml(order.notes)}` : null,
    order.noCallDelivery ? `🔕 <i>Qo‘ng‘iroq qilmasdan eshik oldida qoldirish</i>` : null,
    '',
    `<b>Buyurtma tarkibi:</b>`,
    itemsLines || '  • —',
    '',
    `🚚 <b>Yetkazib berish:</b> ${formatPrice(order.deliveryFee)}`,
    order.discountAmount > 0 ? `🏷 <b>Chegirma:</b> -${formatPrice(order.discountAmount)}` : null,
    `💰 <b>Jami (Naqd pul):</b> <b>${formatPrice(order.totalPrice)}</b>`,
  ]
    .filter((line) => line !== null)
    .join('\n');

  return sendTelegramMessage(text);
}

export async function notifyOrderStatusChange(order, oldStatus, newStatus, actorLabel = 'Admin') {
  const text = [
    `📦 <b>BUYURTMA HOLATI YANGILANDI</b>`,
    `🆔 <b>Buyurtma:</b> ${escapeHtml(order.orderNumber)}`,
    `🏪 <b>Restoran:</b> ${escapeHtml(order.restaurant?.name || '—')}`,
    `👤 <b>Mijoz:</b> ${escapeHtml(order.customerName)} (${escapeHtml(order.phoneNumber)})`,
    `🔄 <b>Holat:</b> ${STATUS_LABELS_UZ[oldStatus] || escapeHtml(oldStatus)} → <b>${STATUS_LABELS_UZ[newStatus] || escapeHtml(newStatus)}</b>`,
    `👷 <b>Yangiladi:</b> ${escapeHtml(actorLabel)}`,
  ].join('\n');

  return sendTelegramMessage(text);
}

export async function notifyCourierAssigned(order, courierLabel) {
  const text = [
    `🛵 <b>KURYER BIRIKTIRILDI</b>`,
    `🆔 <b>Buyurtma:</b> ${escapeHtml(order.orderNumber)}`,
    `🏪 <b>Restoran:</b> ${escapeHtml(order.restaurant?.name || '—')}`,
    `🚴 <b>Kuryer:</b> ${escapeHtml(courierLabel)}`,
    `📍 <b>Manzil:</b> ${escapeHtml(order.deliveryAddress)}`,
    `📞 <b>Mijoz telefoni:</b> ${escapeHtml(order.phoneNumber)}`,
    `💰 <b>Olinadigan summa (Naqd):</b> ${formatPrice(order.totalPrice)}`,
  ].join('\n');

  return sendTelegramMessage(text);
}

export async function notifyPasswordResetRequest(phone, userExists) {
  if (!userExists) return { sent: false, reason: 'user_not_found' };

  const text = [
    `🔐 <b>PAROLNI TIKLASH SO‘ROVI</b>`,
    `📞 <b>Telefon raqam:</b> ${escapeHtml(phone)}`,
    `ℹ️ <i>SMS shlyuzi (Eskiz/YaTT) hali ulanmagani sababli so‘rov Telegram orqali yuborildi.</i>`,
  ].join('\n');

  return sendTelegramMessage(text);
}
