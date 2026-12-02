import { prisma } from '../../../lib/prisma';
import { requireAdminOrStaff } from '../../../lib/auth';
import { notifyOrderStatusChange, notifyCourierAssigned } from '../../../lib/telegram';

async function handler(req, res) {
  const user = req.user;
  const isSuperAdmin = user.globalRole === 'SUPER_ADMIN';

  let restaurantIds = [];
  if (!isSuperAdmin) {
    restaurantIds = user.memberships.map((m) => m.restaurantId);
  }

  const baseWhere = isSuperAdmin ? {} : { restaurantId: { in: restaurantIds } };

  if (req.method === 'GET') {
    const { status, restaurantId, search } = req.query;

    const where = { ...baseWhere };

    if (restaurantId && restaurantId !== 'ALL') {
      if (!isSuperAdmin && !restaurantIds.includes(restaurantId)) {
        return res.status(403).json({ error: 'Ushbu restoranga kirish huquqi yo‘q.' });
      }
      where.restaurantId = restaurantId;
    }

    if (status && status !== 'ALL') {
      where.status = status;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { customerProfile: { fullName: { contains: q, mode: 'insensitive' } } },
        { customerProfile: { contactPhone: { contains: q, mode: 'insensitive' } } },
      ];
    }

    try {
      const [orders, restaurants, counts, couriers] = await Promise.all([
        prisma.order.findMany({
          where,
          include: {
            restaurant: { select: { id: true, name: true } },
            customerProfile: { select: { fullName: true, contactPhone: true } },
            courier: {
              select: {
                id: true,
                phone: true,
                email: true,
                customerProfiles: {
                  take: 1,
                  orderBy: { isDefault: 'desc' },
                  select: { fullName: true },
                },
              },
            },
            items: {
              include: {
                product: { select: { name: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.restaurant.findMany({
          where: isSuperAdmin ? {} : { id: { in: restaurantIds } },
          select: { id: true, name: true },
        }),
        prisma.order.groupBy({
          by: ['status'],
          where: baseWhere,
          _count: { id: true },
        }),
        prisma.user.findMany({
          where: {
            isActive: true,
            OR: [
              { globalRole: 'COURIER' },
              {
                memberships: {
                  some: {
                    isActive: true,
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
            customerProfiles: {
              take: 1,
              orderBy: { isDefault: 'desc' },
              select: { fullName: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      const statusCounts = {
        ALL: 0,
        PENDING: 0,
        PREPARING: 0,
        ON_THE_WAY: 0,
        DELIVERED: 0,
        CANCELLED: 0,
      };

      counts.forEach((c) => {
        statusCounts[c.status] = c._count.id;
        statusCounts.ALL += c._count.id;
      });

      return res.status(200).json({ orders, restaurants, statusCounts, couriers });
    } catch (err) {
      console.error('Error fetching admin orders:', err);
      return res.status(500).json({ error: 'Buyurtmalarni olishda xatolik yuz berdi.' });
    }
  }

  if (req.method === 'PATCH') {
    const { orderId, status, courierId } = req.body || {};

    if (!orderId || (!status && courierId === undefined)) {
      return res.status(400).json({ error: 'Buyurtma ID va yangilanadigan ma’lumot (holat yoki kuryer) kiritilishi shart.' });
    }

    const VALID_TRANSITIONS = {
      PENDING: ['ACCEPTED', 'CANCELLED'],
      ACCEPTED: ['PREPARING', 'CANCELLED'],
      PREPARING: ['ON_THE_WAY', 'CANCELLED'],
      ON_THE_WAY: ['DELIVERED', 'CANCELLED'],
      DELIVERED: [],
      CANCELLED: [],
    };

    try {
      const existingOrder = await prisma.order.findUnique({
        where: { id: orderId },
        include: {
          restaurant: { select: { id: true, name: true } },
        },
      });

      if (!existingOrder) {
        return res.status(404).json({ error: 'Buyurtma topilmadi.' });
      }

      if (!isSuperAdmin && !restaurantIds.includes(existingOrder.restaurantId)) {
        return res.status(403).json({ error: 'Bu buyurtmani o‘zgartirish huquqi yo‘q.' });
      }

      const updateData = {};
      let assignedCourierLabel = null;

      if (courierId !== undefined) {
        if (courierId === null || courierId === '') {
          updateData.courierId = null;
        } else {
          const courierUser = await prisma.user.findFirst({
            where: {
              id: String(courierId),
              isActive: true,
              OR: [
                { globalRole: 'COURIER' },
                {
                  memberships: {
                    some: {
                      isActive: true,
                      role: 'COURIER',
                      restaurantId: existingOrder.restaurantId,
                    },
                  },
                },
              ],
            },
            include: {
              customerProfiles: { take: 1, select: { fullName: true } },
            },
          });

          if (!courierUser) {
            return res.status(400).json({ error: 'Tanlangan kuryer topilmadi yoki ushbu restoran uchun faol emas.' });
          }
          updateData.courierId = courierUser.id;
          assignedCourierLabel =
            courierUser.customerProfiles?.[0]?.fullName || courierUser.phone || courierUser.email || courierUser.id;
        }
      }

      if (status) {
        if (existingOrder.status !== status) {
          const allowedNext = VALID_TRANSITIONS[existingOrder.status] || [];
          if (!allowedNext.includes(status)) {
            return res.status(400).json({
              error: `Noto‘g‘ri holat o‘tishi: '${existingOrder.status}' holatidan '${status}' holatiga o‘tkazib bo‘lmaydi.`,
            });
          }
          updateData.status = status;
        }
      }

      if (Object.keys(updateData).length === 0) {
        return res.status(200).json({ success: true, order: existingOrder });
      }

      const updated = await prisma.order.update({
        where: { id: orderId },
        data: updateData,
        include: {
          restaurant: { select: { id: true, name: true } },
        },
      });

      if (updateData.status) {
        await notifyOrderStatusChange(updated, existingOrder.status, updateData.status, 'Admin');
      }
      if (assignedCourierLabel) {
        await notifyCourierAssigned(updated, assignedCourierLabel);
      }

      return res.status(200).json({ success: true, order: updated });
    } catch (err) {
      console.error('Error updating order:', err);
      return res.status(500).json({ error: 'Buyurtma holatini yangilashda xatolik yuz berdi.' });
    }
  }

  return res.status(405).json({ error: 'Ruxsat etilmagan metod.' });
}

export default requireAdminOrStaff(handler);
