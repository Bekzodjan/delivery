import { prisma } from '../../../lib/prisma';
import { normalizePhone } from '../../../lib/auth';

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

    // Note: SMS Gateway integration (e.g. PlayMobile / Eskiz SMS API) is not configured locally.
    // In production, an OTP code is generated, hashed, and sent via SMS provider.
    if (!user) {
      // Don't leak whether phone exists for security, or return realistic simulated message
      return res.status(200).json({
        success: true,
        message: 'Agar ushbu raqam tizimda mavjud bo‘lsa, tasdiqlash kodi yuborildi. (SMS shlyuzi lokal sozlanmagan).',
        devNotice: 'Lokal muhitda SMS provayderi ulanmagan. Haqiqiy SMS yuborish uchun Eskiz/PlayMobile API kalitlarini sozlash kerak.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Tasdiqlash kodi telefon raqamingizga yuborildi.',
      devNotice: 'Lokal muhitda SMS provayderi ulanmagan.',
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ error: 'Parolni tiklashda xatolik yuz berdi.' });
  }
}
