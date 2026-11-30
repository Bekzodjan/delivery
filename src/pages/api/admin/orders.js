import { prisma } from '../../../lib/prisma';
import { requireAdminOrStaff } from '../../../lib/auth';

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
      const [orders, restaurants, counts] = await Promise.all([
        prisma.order.findMany({
          where,
          include: {
            restaurant: { select: { id: true, name: true } },
            customerProfile: { select: { fullName: true, contactPhone: true } },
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

      return res.status(200).json({ orders, restaurants, statusCounts });
    } catch (err) {
      console.error('Error fetching admin orders:', err);
      return res.status(500).json({ error: 'Buyurtmalarni olishda xatolik yuz berdi.' });
    }
  }

  if (req.method === 'PATCH') {
    const { orderId, status } = req.body;

    if (!orderId || !status) {
      return res.status(400).json({ error: 'Buyurtma ID va yangi holat kiritilishi shart.' });
    }

    // Allowed status lifecycle transitions
    // PENDING -> ACCEPTED or CANCELLED
    // ACCEPTED -> PREPARING or CANCELLED
    // PREPARING -> ON_THE_WAY or CANCELLED
    // ON_THE_WAY -> DELIVERED or CANCELLED
    // DELIVERED -> Terminal state (no transitions allowed)
    // CANCELLED -> Terminal state (no transitions allowed)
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
      });

      if (!existingOrder) {
        return res.status(404).json({ error: 'Buyurtma topilmadi.' });
      }

      if (!isSuperAdmin && !restaurantIds.includes(existingOrder.restaurantId)) {
        return res.status(403).json({ error: 'Bu buyurtmani o‘zgartirish huquqi yo‘q.' });
      }

      // If status is identical, no-op
      if (existingOrder.status === status) {
        return res.status(200).json({ success: true, order: existingOrder });
      }

      const allowedNext = VALID_TRANSITIONS[existingOrder.status] || [];
      if (!allowedNext.includes(status)) {
        return res.status(400).json({
          error: `Noto‘g‘ri holat o‘tishi: '${existingOrder.status}' holatidan '${status}' holatiga o‘tkazib bo‘lmaydi.`,
        });
      }

      const updated = await prisma.order.update({
        where: { id: orderId },
        data: { status },
      });

      return res.status(200).json({ success: true, order: updated });
    } catch (err) {
      console.error('Error updating order:', err);
      return res.status(500).json({ error: 'Buyurtma holatini yangilashda xatolik yuz berdi.' });
    }
  }

  return res.status(405).json({ error: 'Ruxsat etilmagan metod.' });
}

export default requireAdminOrStaff(handler);
