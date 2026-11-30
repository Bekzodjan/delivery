import prisma from '@/lib/prisma';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({
      success: false,
      error: `Method ${req.method} Not Allowed`,
    });
  }

  const { slug } = req.query;

  if (!slug || typeof slug !== 'string' || !slug.trim()) {
    return res.status(400).json({
      success: false,
      error: 'Yaroqsiz restoran parametri.',
    });
  }

  try {
    const restaurant = await prisma.restaurant.findFirst({
      where: {
        slug: slug.trim(),
        isActive: true,
        isDeleted: false,
      },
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
        phone: true,
      },
    });

    if (!restaurant) {
      return res.status(404).json({
        success: false,
        error: 'Restoran topilmadi.',
      });
    }

    return res.status(200).json({
      success: true,
      data: restaurant,
    });
  } catch (error) {
    console.error(`[API /api/restaurants/${slug}] Internal error:`, error.message);
    return res.status(500).json({
      success: false,
      error: 'Restoran ma’lumotini olishda xatolik yuz berdi.',
    });
  }
}
