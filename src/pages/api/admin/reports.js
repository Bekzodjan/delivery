import { prisma } from '../../../lib/prisma';
import { requireAdminOrStaff } from '../../../lib/auth';

async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Faqat GET so‘rovi qabul qilinadi.' });
  }

  const user = req.user;
  const isSuperAdmin = user.globalRole === 'SUPER_ADMIN';
  const restaurantIds = isSuperAdmin ? [] : user.memberships.map((m) => m.restaurantId);
  const { range = '30d' } = req.query;

  const where = isSuperAdmin ? {} : { restaurantId: { in: restaurantIds } };

  if (range === '7d' || range === '30d') {
    const days = range === '7d' ? 7 : 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    where.createdAt = { gte: since };
  }

  try {
    const orders = await prisma.order.findMany({
      where,
      include: {
        restaurant: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const summary = {
      totalOrders: orders.length,
      deliveredOrders: 0,
      cancelledOrders: 0,
      grossRevenue: 0,
      deliveredRevenue: 0,
      totalDeliveryFees: 0,
      totalDiscounts: 0,
      averageCheck: 0,
    };

    const byRestaurantMap = new Map();
    const byDayMap = new Map();

    for (const o of orders) {
      const isCancelled = o.status === 'CANCELLED';
      const isDelivered = o.status === 'DELIVERED';

      if (isCancelled) summary.cancelledOrders += 1;
      if (isDelivered) {
        summary.deliveredOrders += 1;
        summary.deliveredRevenue += o.totalPrice;
      }
      if (!isCancelled) {
        summary.grossRevenue += o.totalPrice;
        summary.totalDeliveryFees += o.deliveryFee;
        summary.totalDiscounts += o.discountAmount;
      }

      // Per-restaurant aggregation
      const rKey = o.restaurantId;
      const rEntry = byRestaurantMap.get(rKey) || {
        restaurantId: rKey,
        restaurantName: o.restaurant?.name || '—',
        ordersCount: 0,
        deliveredCount: 0,
        revenue: 0,
      };
      rEntry.ordersCount += 1;
      if (isDelivered) rEntry.deliveredCount += 1;
      if (!isCancelled) rEntry.revenue += o.totalPrice;
      byRestaurantMap.set(rKey, rEntry);

      // Daily aggregation (YYYY-MM-DD)
      const dayKey = new Date(o.createdAt).toISOString().slice(0, 10);
      const dEntry = byDayMap.get(dayKey) || {
        date: dayKey,
        ordersCount: 0,
        deliveredCount: 0,
        revenue: 0,
      };
      dEntry.ordersCount += 1;
      if (isDelivered) dEntry.deliveredCount += 1;
      if (!isCancelled) dEntry.revenue += o.totalPrice;
      byDayMap.set(dayKey, dEntry);
    }

    const activeOrdersCount = summary.totalOrders - summary.cancelledOrders;
    summary.averageCheck =
      activeOrdersCount > 0 ? Math.round(summary.grossRevenue / activeOrdersCount) : 0;

    const byRestaurant = Array.from(byRestaurantMap.values()).sort((a, b) => b.revenue - a.revenue);
    const daily = Array.from(byDayMap.values()).sort((a, b) => b.date.localeCompare(a.date));

    return res.status(200).json({
      range,
      summary,
      byRestaurant,
      daily,
    });
  } catch (err) {
    console.error('[API /api/admin/reports GET] Error:', err.message);
    return res.status(500).json({ error: 'Hisobotlarni yuklashda xatolik yuz berdi.' });
  }
}

export default requireAdminOrStaff(handler);
