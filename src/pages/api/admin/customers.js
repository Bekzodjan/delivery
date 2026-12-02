import { prisma } from '../../../lib/prisma';
import { requireAdminOrStaff } from '../../../lib/auth';

async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Faqat GET so‘rovi qabul qilinadi.' });
  }

  const user = req.user;
  const isSuperAdmin = user.globalRole === 'SUPER_ADMIN';
  const restaurantIds = isSuperAdmin ? [] : user.memberships.map((m) => m.restaurantId);
  const { search } = req.query;

  try {
    const orderWhere = isSuperAdmin ? {} : { restaurantId: { in: restaurantIds } };

    const orders = await prisma.order.findMany({
      where: orderWhere,
      select: {
        id: true,
        customerName: true,
        phoneNumber: true,
        totalPrice: true,
        status: true,
        createdAt: true,
        customerProfile: {
          select: {
            fullName: true,
            contactPhone: true,
            user: {
              select: { id: true, email: true, phone: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Aggregate unique customers by registered userId or guest phone number
    const map = new Map();
    for (const ord of orders) {
      const regUser = ord.customerProfile?.user;
      const key = regUser ? `user:${regUser.id}` : `guest:${ord.phoneNumber}`;
      const existing = map.get(key);

      if (!existing) {
        map.set(key, {
          key,
          isRegistered: Boolean(regUser),
          name: ord.customerProfile?.fullName || ord.customerName || 'Mijoz',
          phone: ord.customerProfile?.contactPhone || ord.phoneNumber || '—',
          email: regUser?.email || null,
          ordersCount: 1,
          totalSpent: ord.status !== 'CANCELLED' ? ord.totalPrice : 0,
          lastOrderAt: ord.createdAt,
        });
      } else {
        existing.ordersCount += 1;
        if (ord.status !== 'CANCELLED') {
          existing.totalSpent += ord.totalPrice;
        }
        if (new Date(ord.createdAt) > new Date(existing.lastOrderAt)) {
          existing.lastOrderAt = ord.createdAt;
        }
      }
    }

    let customers = Array.from(map.values()).sort(
      (a, b) => new Date(b.lastOrderAt) - new Date(a.lastOrderAt)
    );

    if (search && typeof search === 'string' && search.trim()) {
      const q = search.trim().toLowerCase();
      customers = customers.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.email && c.email.toLowerCase().includes(q))
      );
    }

    const stats = {
      totalCustomers: customers.length,
      registeredCustomers: customers.filter((c) => c.isRegistered).length,
      guestCustomers: customers.filter((c) => !c.isRegistered).length,
    };

    return res.status(200).json({ customers, stats });
  } catch (err) {
    console.error('[API /api/admin/customers GET] Error:', err.message);
    return res.status(500).json({ error: 'Mijozlar ro‘yxatini yuklashda xatolik yuz berdi.' });
  }
}

export default requireAdminOrStaff(handler);
