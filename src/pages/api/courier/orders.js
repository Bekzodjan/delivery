import { prisma } from '../../../lib/prisma';
import { requireCourier } from '../../../lib/auth';
import { notifyOrderStatusChange } from '../../../lib/telegram';

const COURIER_ALLOWED_TRANSITIONS = {
  ACCEPTED: ['ON_THE_WAY'],
  PREPARING: ['ON_THE_WAY'],
  ON_THE_WAY: ['DELIVERED'],
};

async function handler(req, res) {
  const user = req.user;
  const isSuperAdmin = user.globalRole === 'SUPER_ADMIN';

  if (req.method === 'GET') {
    const { status } = req.query;

    const baseWhere = isSuperAdmin
      ? { courierId: { not: null } }
      : { courierId: user.id };

    const where = { ...baseWhere };
    if (status === 'ACTIVE') {
      where.status = { in: ['ACCEPTED', 'PREPARING', 'ON_THE_WAY'] };
    } else if (status === 'DELIVERED') {
      where.status = 'DELIVERED';
    }

    try {
      const [orders, counts] = await Promise.all([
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
          where: baseWhere,
          _count: { id: true },
        }),
      ]);

      const stats = { active: 0, onTheWay: 0, delivered: 0, total: 0 };
      counts.forEach((c) => {
        stats.total += c._count.id;
        if (c.status === 'DELIVERED') stats.delivered += c._count.id;
        if (c.status === 'ON_THE_WAY') stats.onTheWay += c._count.id;
        if (['ACCEPTED', 'PREPARING', 'ON_THE_WAY'].includes(c.status)) {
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
    const { orderId, status } = req.body || {};

    if (!orderId || !status) {
      return res.status(400).json({ error: 'Buyurtma ID va yangi holat kiritilishi shart.' });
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
        return res.status(403).json({ error: 'Siz faqat o‘zingizga biriktirilgan buyurtmalarni boshqara olasiz.' });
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

      const courierName =
        user.customerProfiles?.[0]?.fullName || user.phone || user.email || 'Kuryer';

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
