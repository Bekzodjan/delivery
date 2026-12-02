import { prisma } from '../../../lib/prisma';
import { requireAdminOrStaff } from '../../../lib/auth';

const ACTIVE_PROMOS = [
  {
    code: 'SALOM20',
    title: 'Birinchi buyurtma uchun 20 000 so‘m chegirma',
    discountAmount: 20000,
    minOrderAmount: 100000,
    limitPerUser: 1,
    isActive: true,
  },
];

async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Faqat GET so‘rovi qabul qilinadi.' });
  }

  const user = req.user;
  const isSuperAdmin = user.globalRole === 'SUPER_ADMIN';
  const restaurantIds = isSuperAdmin ? [] : user.memberships.map((m) => m.restaurantId);

  const where = {
    discountAmount: { gt: 0 },
    status: { not: 'CANCELLED' },
    ...(isSuperAdmin ? {} : { restaurantId: { in: restaurantIds } }),
  };

  try {
    const [promoOrders, aggregate] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          restaurant: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.order.aggregate({
        where,
        _count: { id: true },
        _sum: { discountAmount: true, totalPrice: true },
      }),
    ]);

    return res.status(200).json({
      promos: ACTIVE_PROMOS,
      stats: {
        usageCount: aggregate._count.id || 0,
        totalDiscountGiven: aggregate._sum.discountAmount || 0,
        totalRevenueWithPromo: aggregate._sum.totalPrice || 0,
      },
      recentPromoOrders: promoOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        phoneNumber: o.phoneNumber,
        restaurantName: o.restaurant?.name || '—',
        discountAmount: o.discountAmount,
        totalPrice: o.totalPrice,
        status: o.status,
        createdAt: o.createdAt,
      })),
    });
  } catch (err) {
    console.error('[API /api/admin/promos GET] Error:', err.message);
    return res.status(500).json({ error: 'Aksiyalar ma’lumotini yuklashda xatolik yuz berdi.' });
  }
}

export default requireAdminOrStaff(handler);
