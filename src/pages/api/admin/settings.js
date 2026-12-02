import { prisma } from '../../../lib/prisma';
import { requireAdminOrStaff } from '../../../lib/auth';

async function handler(req, res) {
  const user = req.user;
  const isSuperAdmin = user.globalRole === 'SUPER_ADMIN';
  const restaurantIds = isSuperAdmin ? [] : user.memberships.map((m) => m.restaurantId);

  if (req.method === 'GET') {
    try {
      const restaurants = await prisma.restaurant.findMany({
        where: isSuperAdmin ? { isDeleted: false } : { id: { in: restaurantIds }, isDeleted: false },
        select: {
          id: true,
          slug: true,
          name: true,
          cuisine: true,
          address: true,
          phone: true,
          deliveryFee: true,
          deliveryTime: true,
          minOrder: true,
          isActive: true,
        },
        orderBy: { name: 'asc' },
      });

      const integrations = {
        database: Boolean(process.env.DATABASE_URL),
        objectStorage: Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_ENDPOINT_URL_S3),
        rateLimiting: Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
        telegramBot: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
        yandexMaps: Boolean(process.env.NEXT_PUBLIC_YANDEX_MAPS_API_KEY),
      };

      return res.status(200).json({
        account: {
          id: user.id,
          email: user.email,
          phone: user.phone,
          globalRole: user.globalRole,
          fullName: user.customerProfiles?.[0]?.fullName || user.email || user.phone,
        },
        restaurants,
        integrations,
      });
    } catch (err) {
      console.error('[API /api/admin/settings GET] Error:', err.message);
      return res.status(500).json({ error: 'Sozlamalarni yuklashda xatolik yuz berdi.' });
    }
  }

  if (req.method === 'PATCH') {
    const { restaurantId, address, phone, deliveryFee, deliveryTime, minOrder, isActive } = req.body || {};

    if (!restaurantId) {
      return res.status(400).json({ error: 'Restoran ID kiritilishi shart.' });
    }

    if (!isSuperAdmin && !restaurantIds.includes(String(restaurantId))) {
      return res.status(403).json({ error: 'Ushbu restoran sozlamalarini o‘zgartirish huquqi yo‘q.' });
    }

    const updateData = {};
    if (address !== undefined) {
      if (typeof address !== 'string' || address.trim().length < 3) {
        return res.status(400).json({ error: 'Manzil kamida 3 belgidan iborat bo‘lishi shart.' });
      }
      updateData.address = address.trim();
    }
    if (phone !== undefined) {
      const digits = String(phone || '').replace(/\D/g, '');
      if (digits.length < 7) {
        return res.status(400).json({ error: 'To‘g‘ri telefon raqamini kiriting.' });
      }
      updateData.phone = String(phone).trim();
    }
    if (deliveryFee !== undefined) {
      const fee = Number(deliveryFee);
      if (!Number.isInteger(fee) || fee < 0 || fee > 1000000) {
        return res.status(400).json({ error: 'Yetkazish narxi noto‘g‘ri.' });
      }
      updateData.deliveryFee = fee;
    }
    if (deliveryTime !== undefined) {
      if (typeof deliveryTime !== 'string' || deliveryTime.trim().length < 2) {
        return res.status(400).json({ error: 'Yetkazish vaqtini kiriting.' });
      }
      updateData.deliveryTime = deliveryTime.trim();
    }
    if (minOrder !== undefined) {
      const min = Number(minOrder);
      if (!Number.isInteger(min) || min < 0 || min > 10000000) {
        return res.status(400).json({ error: 'Minimal buyurtma summasi noto‘g‘ri.' });
      }
      updateData.minOrder = min;
    }
    if (isActive !== undefined) {
      updateData.isActive = Boolean(isActive);
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ error: 'Yangilash uchun maydon kiritilmadi.' });
    }

    try {
      const updated = await prisma.restaurant.update({
        where: { id: String(restaurantId) },
        data: updateData,
      });

      return res.status(200).json({ success: true, restaurant: updated });
    } catch (err) {
      console.error('[API /api/admin/settings PATCH] Error:', err.message);
      return res.status(500).json({ error: 'Sozlamalarni saqlashda xatolik yuz berdi.' });
    }
  }

  return res.status(405).json({ error: 'Ruxsat etilmagan metod.' });
}

export default requireAdminOrStaff(handler);
