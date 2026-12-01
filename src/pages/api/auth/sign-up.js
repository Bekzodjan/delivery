import { prisma } from '../../../lib/prisma';
import { hashPassword, setSessionCookie, normalizePhone } from '../../../lib/auth';
import { applyRateLimit } from '../../../lib/rateLimit';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Faqat POST so‘rovi qabul qilinadi.' });
  }

  const rateLimit = await applyRateLimit(req, res, {
    name: 'auth-sign-up',
    limit: 10,
    windowMs: 15 * 60 * 1000,
    message: 'Juda ko‘p ro‘yxatdan o‘tish urinishlari amalga oshirildi. Iltimos, birozdan so‘ng qayta urinib ko‘ring.',
  });
  if (!rateLimit.allowed) return;

  try {
    const { fullName, phone, email, password } = req.body;

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return res.status(400).json({ error: 'Ism va familiyani to‘liq kiriting.' });
    }

    if (!phone || typeof phone !== 'string') {
      return res.status(400).json({ error: 'Telefon raqamini kiriting.' });
    }

    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone || cleanPhone.length < 9) {
      return res.status(400).json({ error: 'To‘g‘ri telefon raqamini kiriting.' });
    }

    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Parol kamida 6 belgidan iborat bo‘lishi lozim.' });
    }

    // Check if phone or email is already registered as an authentication credential
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: cleanPhone },
          ...(email && email.trim() ? [{ email: email.trim().toLowerCase() }] : []),
        ],
      },
    });

    if (existingUser) {
      return res.status(409).json({
        error: 'Ushbu telefon raqami yoki elektron pochta bilan hisob allaqachon mavjud.',
      });
    }

    const passwordHash = await hashPassword(password);

    // Create User account strictly with globalRole = USER
    const newUser = await prisma.user.create({
      data: {
        phone: cleanPhone,
        email: email && email.trim() ? email.trim().toLowerCase() : null,
        passwordHash,
        globalRole: 'USER',
        customerProfiles: {
          create: {
            fullName: fullName.trim(),
            contactPhone: cleanPhone,
            isDefault: true,
          },
        },
      },
      include: {
        customerProfiles: true,
        memberships: true,
      },
    });

    setSessionCookie(res, newUser);

    const { passwordHash: _, ...safeUser } = newUser;
    return res.status(201).json({
      success: true,
      user: safeUser,
    });
  } catch (err) {
    console.error('Sign-up error:', err);
    return res.status(500).json({ error: 'Ro‘yxatdan o‘tishda xatolik yuz berdi.' });
  }
}
