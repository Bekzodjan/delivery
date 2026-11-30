import { prisma } from '../../../lib/prisma';
import { requireAdminOrStaff } from '../../../lib/auth';

async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Faqat GET so‘rovi qabul qilinadi.' });
  }

  try {
    const user = req.user;
    const isSuperAdmin = user.globalRole === 'SUPER_ADMIN';

    // If staff, scope to their restaurants; if SUPER_ADMIN, include all
    let restaurantIds = [];
    if (!isSuperAdmin) {
      restaurantIds = user.memberships.map((m) => m.restaurantId);
    }

    const orderWhere = isSuperAdmin ? {} : { restaurantId: { in: restaurantIds } };
    const restaurantWhere = isSuperAdmin ? {} : { id: { in: restaurantIds } };

    // Real DB aggregations
    const [totalOrders, pendingOrders, restaurantsCount, productsCount, orders] = await Promise.all([
      prisma.order.count({ where: orderWhere }),
      prisma.order.count({ where: { ...orderWhere, status: { in: ['PENDING', 'ACCEPTED'] } } }),
      prisma.restaurant.count({ where: restaurantWhere }),
      prisma.product.count({ where: isSuperAdmin ? {} : { restaurantId: { in: restaurantIds } } }),
      prisma.order.findMany({
        where: orderWhere,
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          restaurant: { select: { name: true } },
          customerProfile: { select: { fullName: true } },
        },
      }),
    ]);

    const revenueResult = await prisma.order.aggregate({
      where: {
        ...orderWhere,
        paymentStatus: 'PAID',
      },
      _sum: {
        totalPrice: true,
      },
    });

    const totalRevenue = revenueResult._sum.totalPrice || 0;
    const averageCheck = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

    // Top restaurants by order volume
    const topRestaurantsRaw = await prisma.order.groupBy({
      by: ['restaurantId'],
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 3,
    });

    const topRestaurants = await Promise.all(
      topRestaurantsRaw.map(async (item) => {
        const rest = await prisma.restaurant.findUnique({
          where: { id: item.restaurantId },
          select: { name: true },
        });
        const pct = totalOrders > 0 ? Math.round((item._count.id / totalOrders) * 100) : 0;
        return {
          id: item.restaurantId,
          name: rest?.name || 'Noma’lum restoran',
          ordersCount: item._count.id,
          percentage: pct,
        };
      })
    );

    return res.status(200).json({
      metrics: {
        totalRevenue,
        totalOrders,
        pendingOrders,
        averageCheck,
        restaurantsCount,
        productsCount,
      },
      topRestaurants,
      recentOrders: orders,
    });
  } catch (err) {
    console.error('Error fetching admin overview:', err);
    return res.status(500).json({ error: 'Umumiy ma’lumotlarni olishda xatolik yuz berdi.' });
  }
}

export default requireAdminOrStaff(handler);
