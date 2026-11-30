import prisma from '@/lib/prisma';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({
      success: false,
      error: `Method ${req.method} Not Allowed`,
    });
  }

  try {
    const { search, cuisine } = req.query;

    const where = {
      isActive: true,
      isDeleted: false,
    };

    if (search && typeof search === 'string' && search.trim()) {
      const query = search.trim();
      where.OR = [
        { name: { contains: query, mode: 'insensitive' } },
        { cuisine: { contains: query, mode: 'insensitive' } },
      ];
    }

    if (cuisine && typeof cuisine === 'string' && cuisine !== 'all' && cuisine.trim()) {
      where.cuisine = { contains: cuisine.trim(), mode: 'insensitive' };
    }

    const restaurants = await prisma.restaurant.findMany({
      where,
      select: {
        id: true,
        slug: true,
        name: true,
        cuisine: true,
        rating: true,
        deliveryTime: true,
        deliveryFee: true,
        minOrder: true,
        tag: true,
        badge: true,
        image: true,
        address: true,
      },
      orderBy: {
        rating: 'desc',
      },
    });

    return res.status(200).json({
      success: true,
      data: restaurants,
    });
  } catch (error) {
    console.error('[API /api/restaurants] Internal error:', error.message);
    return res.status(500).json({
      success: false,
      error: 'Restoranlar ma’lumotini yuklashda xatolik yuz berdi.',
    });
  }
}
