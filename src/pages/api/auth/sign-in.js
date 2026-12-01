import { prisma } from '../../../lib/prisma';
import { verifyPassword, setSessionCookie, normalizePhone } from '../../../lib/auth';
import { applyRateLimit } from '../../../lib/rateLimit';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Faqat POST so‘rovi qabul qilinadi.' });
  }

  const rateLimit = await applyRateLimit(req, res, {
    name: 'auth-sign-in',
    limit: 15,
    windowMs: 15 * 60 * 1000,
    message: 'Juda ko‘p kirish urinishlari amalga oshirildi. Iltimos, 15 daqiqadan so‘ng qayta urinib ko‘ring.',
  });
  if (!rateLimit.allowed) return;

  try {
    const { login, password } = req.body;

    if (!login || !password) {
      return res.status(400).json({ error: 'Telefon/pochta va parolni kiriting.' });
    }

    const trimmedLogin = login.trim();
    const cleanPhone = normalizePhone(trimmedLogin);

    // Allow signing in by phone or email
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          ...(cleanPhone ? [{ phone: cleanPhone }] : []),
          { email: trimmedLogin.toLowerCase() },
        ],
      },
      include: {
        customerProfiles: {
          orderBy: { isDefault: 'desc' },
        },
        memberships: {
          where: { isActive: true },
          include: {
            restaurant: {
              select: { id: true, name: true, slug: true },
            },
          },
        },
      },
    });

    if (!user || !user.isActive || !user.passwordHash) {
      return res.status(401).json({ error: 'Telefon/pochta yoki parol noto‘g‘ri.' });
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ error: 'Telefon/pochta yoki parol noto‘g‘ri.' });
    }

    setSessionCookie(res, user);

    const { passwordHash: _, ...safeUser } = user;
    return res.status(200).json({
      success: true,
      user: safeUser,
    });
  } catch (err) {
    console.error('Sign-in error:', err);
    return res.status(500).json({ error: 'Kirishda xatolik yuz berdi.' });
  }
}
