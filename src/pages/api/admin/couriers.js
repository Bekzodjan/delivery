import { prisma } from '../../../lib/prisma';
import { requireAdminOrStaff, hashPassword, normalizePhone } from '../../../lib/auth';

async function handler(req, res) {
  const user = req.user;
  const isSuperAdmin = user.globalRole === 'SUPER_ADMIN';
  const restaurantIds = isSuperAdmin ? [] : user.memberships.map((m) => m.restaurantId);

  if (req.method === 'GET') {
    const { search } = req.query;

    try {
      const [courierUsers, restaurants] = await Promise.all([
        prisma.user.findMany({
          where: {
            OR: [
              { globalRole: 'COURIER' },
              {
                memberships: {
                  some: {
                    role: 'COURIER',
                    ...(isSuperAdmin ? {} : { restaurantId: { in: restaurantIds } }),
                  },
                },
              },
            ],
          },
          select: {
            id: true,
            phone: true,
            email: true,
            globalRole: true,
            isActive: true,
            createdAt: true,
            customerProfiles: {
              take: 1,
              orderBy: { isDefault: 'desc' },
              select: { fullName: true },
            },
            memberships: {
              where: {
                role: 'COURIER',
                ...(isSuperAdmin ? {} : { restaurantId: { in: restaurantIds } }),
              },
              include: {
                restaurant: { select: { id: true, name: true } },
              },
            },
            courierOrders: {
              select: { id: true, status: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.restaurant.findMany({
          where: isSuperAdmin ? { isDeleted: false } : { id: { in: restaurantIds }, isDeleted: false },
          select: { id: true, name: true },
          orderBy: { name: 'asc' },
        }),
      ]);

      let list = courierUsers.map((c) => {
        const fullName = c.customerProfiles?.[0]?.fullName || c.phone || c.email || 'Kuryer';
        const activeOrders = c.courierOrders.filter((o) =>
          ['ACCEPTED', 'PREPARING', 'ON_THE_WAY'].includes(o.status)
        ).length;
        const deliveredOrders = c.courierOrders.filter((o) => o.status === 'DELIVERED').length;

        return {
          id: c.id,
          fullName,
          phone: c.phone,
          email: c.email,
          globalRole: c.globalRole,
          isPlatformCourier: c.globalRole === 'COURIER',
          isActive: c.isActive,
          restaurants: c.memberships.map((m) => ({
            membershipId: m.id,
            restaurantId: m.restaurantId,
            restaurantName: m.restaurant?.name || '—',
            isActive: m.isActive,
          })),
          activeOrders,
          deliveredOrders,
          createdAt: c.createdAt,
        };
      });

      if (search && typeof search === 'string' && search.trim()) {
        const q = search.trim().toLowerCase();
        list = list.filter(
          (c) =>
            c.fullName.toLowerCase().includes(q) ||
            (c.phone && c.phone.toLowerCase().includes(q)) ||
            (c.email && c.email.toLowerCase().includes(q))
        );
      }

      const stats = {
        total: list.length,
        active: list.filter((c) => c.isActive).length,
        deliveredTotal: list.reduce((acc, c) => acc + c.deliveredOrders, 0),
      };

      return res.status(200).json({
        couriers: list,
        restaurants,
        stats,
        isSuperAdmin,
      });
    } catch (err) {
      console.error('[API /api/admin/couriers GET] Error:', err.message);
      return res.status(500).json({ error: 'Kuryerlarni yuklashda xatolik yuz berdi.' });
    }
  }

  if (req.method === 'POST') {
    const { fullName, phone, email, password, scope, restaurantId } = req.body || {};

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return res.status(400).json({ error: 'Kuryer ismi kamida 2 belgidan iborat bo‘lishi shart.' });
    }

    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone || cleanPhone.length < 9) {
      return res.status(400).json({ error: 'To‘g‘ri telefon raqamini kiriting.' });
    }

    const cleanEmail = email && typeof email === 'string' && email.trim()
      ? email.trim().toLowerCase()
      : null;
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'To‘g‘ri email manzilini kiriting.' });
    }

    const isPlatformScope = scope === 'PLATFORM';
    if (isPlatformScope && !isSuperAdmin) {
      return res.status(403).json({ error: 'Platforma kuryerini faqat Super Admin yarata oladi.' });
    }

    if (!isPlatformScope) {
      if (!restaurantId) {
        return res.status(400).json({ error: 'Kuryer biriktiriladigan restoranni tanlang.' });
      }
      if (!isSuperAdmin && !restaurantIds.includes(restaurantId)) {
        return res.status(403).json({ error: 'Ushbu restoranga kuryer qo‘shish huquqi yo‘q.' });
      }
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.user.findFirst({
            where: {
              OR: [
                { phone: cleanPhone },
                ...(cleanEmail ? [{ email: cleanEmail }] : []),
              ],
            },
          });

          let courierUser;
          if (existing) {
            if (isPlatformScope && existing.globalRole !== 'SUPER_ADMIN') {
              courierUser = await tx.user.update({
                where: { id: existing.id },
                data: { globalRole: 'COURIER', isActive: true },
              });
            } else {
              courierUser = existing;
            }
          } else {
            if (!password || typeof password !== 'string' || password.length < 6) {
              const err = new Error('Yangi kuryer uchun parol kamida 6 belgidan iborat bo‘lishi shart.');
              err.statusCode = 400;
              throw err;
            }
            const passwordHash = await hashPassword(password);
            courierUser = await tx.user.create({
              data: {
                phone: cleanPhone,
                email: cleanEmail,
                passwordHash,
                globalRole: isPlatformScope ? 'COURIER' : 'USER',
                isActive: true,
                customerProfiles: {
                  create: {
                    fullName: fullName.trim(),
                    contactPhone: cleanPhone,
                    isDefault: true,
                  },
                },
              },
            });
          }

          if (!isPlatformScope) {
            await tx.restaurantMembership.upsert({
              where: {
                userId_restaurantId: {
                  userId: courierUser.id,
                  restaurantId: String(restaurantId),
                },
              },
              update: {
                role: 'COURIER',
                isActive: true,
              },
              create: {
                userId: courierUser.id,
                restaurantId: String(restaurantId),
                role: 'COURIER',
                isActive: true,
              },
            });
          }

          return courierUser;
        },
        { maxWait: 10000, timeout: 15000 }
      );

      return res.status(201).json({
        success: true,
        courier: {
          id: result.id,
          phone: result.phone,
          email: result.email,
          globalRole: result.globalRole,
        },
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      if (err.code === 'P2002') {
        return res.status(409).json({ error: 'Ushbu telefon raqami yoki email band.' });
      }
      console.error('[API /api/admin/couriers POST] Error:', err.message);
      return res.status(500).json({ error: 'Kuryer yaratishda xatolik yuz berdi.' });
    }
  }

  if (req.method === 'PATCH') {
    const { courierId, isActive, membershipId } = req.body || {};

    if (!courierId && !membershipId) {
      return res.status(400).json({ error: 'Kuryer ID kiritilishi shart.' });
    }

    try {
      if (membershipId) {
        const mem = await prisma.restaurantMembership.findUnique({
          where: { id: String(membershipId) },
        });
        if (!mem) return res.status(404).json({ error: 'A’zolik topilmadi.' });
        if (!isSuperAdmin && !restaurantIds.includes(mem.restaurantId)) {
          return res.status(403).json({ error: 'Bu kuryerni o‘zgartirish huquqi yo‘q.' });
        }
        await prisma.restaurantMembership.update({
          where: { id: mem.id },
          data: { isActive: Boolean(isActive) },
        });
        return res.status(200).json({ success: true });
      }

      if (!isSuperAdmin) {
        return res.status(403).json({ error: 'Platforma kuryerini faqat Super Admin o‘zgartira oladi.' });
      }

      await prisma.user.update({
        where: { id: String(courierId) },
        data: { isActive: Boolean(isActive) },
      });

      return res.status(200).json({ success: true });
    } catch (err) {
      console.error('[API /api/admin/couriers PATCH] Error:', err.message);
      return res.status(500).json({ error: 'Kuryer holatini yangilashda xatolik yuz berdi.' });
    }
  }

  return res.status(405).json({ error: 'Ruxsat etilmagan metod.' });
}

export default requireAdminOrStaff(handler);
