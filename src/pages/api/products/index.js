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
    const { category, search, sort, featured, restaurantId } = req.query;

    const where = {
      isAvailable: true,
      isDeleted: false,
      restaurant: {
        isActive: true,
        isDeleted: false,
      },
      category: {
        isActive: true,
        isDeleted: false,
      },
    };

    if (restaurantId && typeof restaurantId === 'string') {
      where.restaurantId = restaurantId;
    }

    if (category && typeof category === 'string' && category !== 'all') {
      where.category = {
        ...where.category,
        slug: category,
      };
    }

    if (featured === 'true') {
      where.featured = true;
    }

    if (search && typeof search === 'string' && search.trim()) {
      const query = search.trim();
      where.OR = [
        { name: { contains: query, mode: 'insensitive' } },
        { description: { contains: query, mode: 'insensitive' } },
        { restaurant: { name: { contains: query, mode: 'insensitive' } } },
      ];
    }

    let orderBy = { rating: 'desc' };
    if (sort === 'price-asc') {
      orderBy = { price: 'asc' };
    } else if (sort === 'price-desc') {
      orderBy = { price: 'desc' };
    }

    const products = await prisma.product.findMany({
      where,
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        oldPrice: true,
        rating: true,
        badge: true,
        image: true,
        featured: true,
        restaurantId: true,
        restaurant: {
          select: {
            name: true,
            deliveryTime: true,
            deliveryFee: true,
          },
        },
        category: {
          select: {
            slug: true,
            name: true,
          },
        },
      },
      orderBy,
    });

    // Format for existing UI component expectations
    const formatted = products.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: p.price,
      oldPrice: p.oldPrice,
      rating: p.rating,
      badge: p.badge,
      image: p.image,
      featured: p.featured,
      restaurantId: p.restaurantId,
      restaurant: p.restaurant?.name || '',
      deliveryTime: p.restaurant?.deliveryTime || '25–35 daqiqa',
      category: p.category?.slug || '',
    }));

    return res.status(200).json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    console.error('[API /api/products] Internal error:', error.message);
    return res.status(500).json({
      success: false,
      error: 'Mahsulotlar ma’lumotini olishda xatolik yuz berdi.',
    });
  }
}
