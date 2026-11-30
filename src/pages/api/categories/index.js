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
    // Aggregation of unique category types across active restaurants
    const categories = await prisma.menuCategory.findMany({
      where: {
        isActive: true,
        isDeleted: false,
        restaurant: {
          isActive: true,
          isDeleted: false,
        },
      },
      select: {
        id: true,
        slug: true,
        name: true,
        image: true,
        sortOrder: true,
        _count: {
          select: {
            products: {
              where: {
                isAvailable: true,
                isDeleted: false,
              },
            },
          },
        },
      },
      orderBy: {
        sortOrder: 'asc',
      },
    });

    // Deduplicate categories by slug for global catalogue navigation
    const categoryMap = new Map();

    for (const cat of categories) {
      if (!categoryMap.has(cat.slug)) {
        categoryMap.set(cat.slug, {
          id: cat.slug,
          name: cat.name,
          image: cat.image,
          count: cat._count.products,
        });
      } else {
        const existing = categoryMap.get(cat.slug);
        existing.count += cat._count.products;
      }
    }

    const uniqueCategories = Array.from(categoryMap.values());
    const totalCount = uniqueCategories.reduce((acc, c) => acc + c.count, 0);

    const result = [
      {
        id: 'all',
        name: 'Barchasi',
        count: totalCount,
        image: '/assets/124dfdcb-e73b-4454-85b0-deee4241fa16.png',
      },
      ...uniqueCategories,
    ];

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('[API /api/categories] Internal error:', error.message);
    return res.status(500).json({
      success: false,
      error: 'Kategoriyalar ma’lumotini olishda xatolik yuz berdi.',
    });
  }
}
