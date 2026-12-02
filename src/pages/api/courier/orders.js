import { prisma } from '../../../lib/prisma';
import { requireCourier } from '../../../lib/auth';
import { notifyOrderStatusChange, notifyCourierAssigned } from '../../../lib/telegram';

const COURIER_ALLOWED_TRANSITIONS = {
  PENDING: ['ON_THE_WAY'],
  ACCEPTED: ['ON_THE_WAY'],
  PREPARING: ['ON_THE_WAY'],
  ON_THE_WAY: ['DELIVERED'],
};

async function handler(req, res) {
  const user = req.user;
  const isSuperAdmin = user.globalRole === 'SUPER_ADMIN';
  const isPlatformCourier = user.globalRole === 'COURIER';
  const courierRestaurantIds = (user.memberships || [])
    .filter((m) => m.isActive && m.role === 'COURIER')
    .map((m) => m.restaurantId);

  const availableBaseWhere = {
    courierId: null,
    status: { in: ['PENDING', 'ACCEPTED', 'PREPARING'] },
    ...(!isSuperAdmin && !isPlatformCourier
      ? { restaurantId: { in: courierRestaurantIds } }
      : {}),
  };

  if (req.method === 'GET') {
    const { status = 'ACTIVE' } = req.query;

    const assignedBaseWhere = isSuperAdmin
      ? { courierId: { not: null } }
      : { courierId: user.id };

    let where;
    if (status === 'AVAILABLE') {
      where = availableBaseWhere;
    } else if (status === 'ACTIVE') {
      where = {
        ...assignedBaseWhere,
        status: { in: ['PENDING', 'ACCEPTED', 'PREPARING', 'ON_THE_WAY'] },
      };
    } else if (status === 'DELIVERED') {
      where = { ...assignedBaseWhere, status: 'DELIVERED' };
    } else {
      where = assignedBaseWhere;
    }

    try {
      const [orders, assignedCounts, availableCount] = await Promise.all([
        prisma.order.findMany({
          where,
          include: {
            restaurant: {
              select: {
                id: true,
                name: true,
                address: true,
                phone: true,
              },
            },
            items: {
              select: {
                id: true,
                nameSnapshot: true,
                quantity: true,
                totalPrice: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.order.groupBy({
          by: ['status'],
          where: assignedBaseWhere,
          _count: { id: true },
        }),
        prisma.order.count({
          where: availableBaseWhere,
        }),
      ]);

      const stats = {
        available: availableCount,
        active: 0,
        onTheWay: 0,
        delivered: 0,
        total: 0,
      };
      assignedCounts.forEach((c) => {
        stats.total += c._count.id;
        if (c.status === 'DELIVERED') stats.delivered += c._count.id;
        if (c.status === 'ON_THE_WAY') stats.onTheWay += c._count.id;
        if (['PENDING', 'ACCEPTED', 'PREPARING', 'ON_THE_WAY'].includes(c.status)) {
          stats.active += c._count.id;
        }
      });

      return res.status(200).json({ orders, stats });
    } catch (err) {
      console.error('[API /api/courier/orders GET] Error:', err.message);
      return res.status(500).json({ error: 'Kuryer buyurtmalarini yuklashda xatolik yuz berdi.' });
    }
  }

  if (req.method === 'PATCH') {
    const { orderId, status, action } = req.body || {};

    if (!orderId) {
      return res.status(400).json({ error: 'Buyurtma ID kiritilishi shart.' });
    }

    const courierName =
      user.customerProfiles?.[0]?.fullName || user.phone || user.email || 'Kuryer';

    // Action 1: Claim an unassigned available order atomically
    if (action === 'claim') {
      try {
        const claimed = await prisma.order.updateMany({
          where: {
            id: String(orderId),
            ...availableBaseWhere,
          },
          data: {
            courierId: user.id,
          },
        });

        if (claimed.count === 0) {
          return res.status(409).json({
            error: 'Bu buyurtma topilmadi yoki boshqa kuryer allaqachon olib bo‘lgan.',
          });
        }

        const updatedOrder = await prisma.order.findUnique({
          where: { id: String(orderId) },
          include: { restaurant: { select: { id: true, name: true } } },
        });

        if (updatedOrder) {
          await notifyCourierAssigned(updatedOrder, courierName);
        }

        return res.status(200).json({ success: true, order: updatedOrder });
      } catch (err) {
        console.error('[API /api/courier/orders PATCH claim] Error:', err.message);
        return res.status(500).json({ error: 'Buyurtmani olishda xatolik yuz berdi.' });
      }
    }

    // Action 2: Update delivery status of assigned order
    if (!status) {
      return res.status(400).json({ error: 'Yangi holat kiritilishi shart.' });
    }

    try {
      const existingOrder = await prisma.order.findUnique({
        where: { id: String(orderId) },
        include: {
          restaurant: { select: { id: true, name: true } },
        },
      });

      if (!existingOrder) {
        return res.status(404).json({ error: 'Buyurtma topilmadi.' });
      }

      if (!isSuperAdmin && existingOrder.courierId !== user.id) {
        return res.status(403).json({
          error: 'Siz faqat o‘zingizga biriktirilgan buyurtmalarni boshqara olasiz.',
        });
      }

      const allowedNext = COURIER_ALLOWED_TRANSITIONS[existingOrder.status] || [];
      if (!allowedNext.includes(status)) {
        return res.status(400).json({
          error: `Kuryer '${existingOrder.status}' holatidan '${status}' holatiga o‘tkaza olmaydi.`,
        });
      }

      const updated = await prisma.order.update({
        where: { id: existingOrder.id },
        data: { status },
        include: {
          restaurant: { select: { id: true, name: true } },
        },
      });

      await notifyOrderStatusChange(
        updated,
        existingOrder.status,
        status,
        `Kuryer (${courierName})`
      );

      return res.status(200).json({ success: true, order: updated });
    } catch (err) {
      console.error('[API /api/courier/orders PATCH] Error:', err.message);
      return res.status(500).json({ error: 'Buyurtma holatini yangilashda xatolik yuz berdi.' });
    }
  }

  return res.status(405).json({ error: 'Ruxsat etilmagan metod.' });
}

export default requireCourier(handler);
