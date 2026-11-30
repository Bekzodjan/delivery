import { prisma } from '../../../lib/prisma';
import { requireAdminOrStaff } from '../../../lib/auth';

async function handler(req, res) {
  const user = req.user;
  const isSuperAdmin = user.globalRole === 'SUPER_ADMIN';

  let restaurantIds = [];
  if (!isSuperAdmin) {
    restaurantIds = user.memberships.map((m) => m.restaurantId);
  }

  const baseWhere = isSuperAdmin ? { isDeleted: false } : { restaurantId: { in: restaurantIds }, isDeleted: false };

  if (req.method === 'GET') {
    const { categoryId, restaurantId, search } = req.query;

    const where = { ...baseWhere };

    if (restaurantId && restaurantId !== 'ALL') {
      if (!isSuperAdmin && !restaurantIds.includes(restaurantId)) {
        return res.status(403).json({ error: 'Ushbu restoranga kirish huquqi yo‘q.' });
      }
      where.restaurantId = restaurantId;
    }

    if (categoryId && categoryId !== 'ALL') {
      where.categoryId = categoryId;
    }

    if (search && search.trim()) {
      where.name = { contains: search.trim(), mode: 'insensitive' };
    }

    try {
      const [products, categories, restaurants, counts] = await Promise.all([
        prisma.product.findMany({
          where,
          include: {
            category: { select: { id: true, name: true } },
            restaurant: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.menuCategory.findMany({
          where: isSuperAdmin ? { isDeleted: false } : { restaurantId: { in: restaurantIds }, isDeleted: false },
          select: { id: true, name: true, restaurantId: true },
        }),
        prisma.restaurant.findMany({
          where: isSuperAdmin ? {} : { id: { in: restaurantIds } },
          select: { id: true, name: true },
        }),
        prisma.product.groupBy({
          by: ['isAvailable'],
          where: baseWhere,
          _count: { id: true },
        }),
      ]);

      let totalProducts = 0;
      let activeProducts = 0;
      let outOfStockProducts = 0;

      counts.forEach((c) => {
        totalProducts += c._count.id;
        if (c.isAvailable) activeProducts += c._count.id;
        else outOfStockProducts += c._count.id;
      });

      return res.status(200).json({
        products,
        categories,
        restaurants,
        stats: {
          total: totalProducts,
          active: activeProducts,
          outOfStock: outOfStockProducts,
        },
      });
    } catch (err) {
      console.error('Error fetching admin products:', err);
      return res.status(500).json({ error: 'Taomlarni olishda xatolik yuz berdi.' });
    }
  }

  if (req.method === 'POST') {
    const { name, description, price, oldPrice, restaurantId, categoryId, image, isAvailable } = req.body;

    if (!name || !price || !restaurantId || !categoryId) {
      return res.status(400).json({ error: 'Barcha majburiy maydonlarni to‘ldiring.' });
    }

    if (!isSuperAdmin && !restaurantIds.includes(restaurantId)) {
      return res.status(403).json({ error: 'Ushbu restoranga mahsulot qo‘shish huquqi yo‘q.' });
    }

    try {
      // Validate that category belongs to the exact same restaurant
      const category = await prisma.menuCategory.findUnique({
        where: {
          id_restaurantId: {
            id: categoryId,
            restaurantId,
          },
        },
      });

      if (!category) {
        return res.status(400).json({ error: 'Tanlangan kategoriya ushbu restoranga tegishli emas.' });
      }

      const product = await prisma.product.create({
        data: {
          name: name.trim(),
          description: (description || '').trim(),
          price: parseInt(price, 10),
          oldPrice: oldPrice ? parseInt(oldPrice, 10) : null,
          image: image || '/assets/09ab4677-9f5e-429b-a188-e02547fa3a28.png',
          restaurantId,
          categoryId,
          isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
        },
      });

      return res.status(201).json({ success: true, product });
    } catch (err) {
      console.error('Error creating product:', err);
      return res.status(500).json({ error: 'Taomni qo‘shishda xatolik yuz berdi.' });
    }
  }

  return res.status(405).json({ error: 'Ruxsat etilmagan metod.' });
}

export default requireAdminOrStaff(handler);
