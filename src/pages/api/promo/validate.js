import { prisma } from '../../../lib/prisma';
import { getSessionUser } from '../../../lib/auth';

/**
 * Standard promo code configurations.
 * SALOM20: First-order discount for orders >= 100,000 UZS. Single-use per customer.
 */
const AVAILABLE_PROMOS = {
  SALOM20: {
    code: 'SALOM20',
    discountAmount: 20000,
    minSubtotal: 100000,
    oneTimePerCustomer: true,
  },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Faqat POST so‘rovi qabul qilinadi.' });
  }

  try {
    const { code, subtotal, customerPhone } = req.body;

    if (!code || typeof code !== 'string') {
      return res.status(400).json({ valid: false, message: 'Promokodni kiriting.' });
    }

    const cleanCode = code.trim().toUpperCase();
    const promoConfig = AVAILABLE_PROMOS[cleanCode];

    if (!promoConfig) {
      return res.status(200).json({ valid: false, message: 'Bunday promokod mavjud emas.' });
    }

    // Check minimum order subtotal requirement
    const numSubtotal = parseInt(subtotal || 0, 10);
    if (numSubtotal < promoConfig.minSubtotal) {
      return res.status(200).json({
        valid: false,
        message: `Ushbu promokod faqat ${new Intl.NumberFormat('uz-UZ').format(promoConfig.minSubtotal)} so‘mdan yuqori buyurtmalar uchun amal qiladi.`,
      });
    }

    // Check if promo code is one-time per customer
    if (promoConfig.oneTimePerCustomer) {
      // 1. Primary customer identity: Authenticated User ID if logged in
      const sessionUser = await getSessionUser(req);
      const cleanPhone = customerPhone?.trim() || null;

      let hasUsed = false;

      if (sessionUser?.id) {
        // Authenticated customer: strictly query by User ID across all their CustomerProfiles
        const previousOrder = await prisma.order.findFirst({
          where: {
            customerProfile: {
              userId: sessionUser.id,
            },
            discountAmount: { gt: 0 },
            status: { not: 'CANCELLED' }, // Cancelled orders do NOT consume promo code
          },
        });
        if (previousOrder) hasUsed = true;
      } else if (cleanPhone) {
        // Guest customer: fallback to contact phone number
        const phoneOrder = await prisma.order.findFirst({
          where: {
            phoneNumber: cleanPhone,
            discountAmount: { gt: 0 },
            status: { not: 'CANCELLED' },
          },
        });
        if (phoneOrder) hasUsed = true;
      }

      if (hasUsed) {
        return res.status(200).json({
          valid: false,
          alreadyUsed: true,
          message: 'Ushbu promokod allaqachon ishlatilgan.',
        });
      }
    }

    return res.status(200).json({
      valid: true,
      code: promoConfig.code,
      discountAmount: promoConfig.discountAmount,
      message: `${new Intl.NumberFormat('uz-UZ').format(promoConfig.discountAmount)} so‘m chegirma qo‘llandi!`,
    });
  } catch (err) {
    console.error('Error validating promo code:', err);
    return res.status(500).json({ valid: false, message: 'Promokodni tekshirishda xatolik yuz berdi.' });
  }
}
