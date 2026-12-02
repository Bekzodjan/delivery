import { prisma } from '../../../lib/prisma';
import { normalizePhone } from '../../../lib/auth';
import { notifyPasswordResetRequest } from '../../../lib/telegram';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Faqat POST so‘rovi qabul qilinadi.' });
  }

  try {
    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ error: 'Telefon raqamini kiriting.' });
    }

    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone) {
      return res.status(400).json({ error: 'To‘g‘ri telefon raqami kiriting.' });
    }

    const user = await prisma.user.findFirst({
      where: { phone: cleanPhone },
    });

    if (user) {
      await notifyPasswordResetRequest(cleanPhone, true);
    }

    // Never leak whether phone exists in DB; respond uniformly
    return res.status(200).json({
      success: true,
      message: 'Agar ushbu raqam tizimda mavjud bo‘lsa, tiklash so‘rovi Telegram qo‘llab-quvvatlash botiga yuborildi.',
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ error: 'Parolni tiklashda xatolik yuz berdi.' });
  }
}
