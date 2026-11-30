import { prisma } from '../../../lib/prisma';
import { requireAuth } from '../../../lib/auth';

async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Faqat GET so‘rovi qabul qilinadi.' });
  }

  const userId = req.user.id;
  const { status } = req.query;

  try {
    // Orders are strictly scoped to customer profiles owned by this authenticated user
    const whereClause = {
      customerProfile: {
        userId,
      },
    };

    if (status === 'ACTIVE') {
      whereClause.status = {
        in: ['PENDING', 'ACCEPTED', 'PREPARING', 'ON_THE_WAY'],
      };
    } else if (status === 'DELIVERED') {
      whereClause.status = 'DELIVERED';
    }

    const orders = await prisma.order.findMany({
      where: whereClause,
      include: {
        restaurant: {
          select: { id: true, name: true, slug: true, image: true },
        },
        items: {
          include: {
            product: {
              select: { id: true, name: true, image: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.status(200).json({ orders });
  } catch (err) {
    console.error('Error fetching customer orders:', err);
    return res.status(500).json({ error: 'Buyurtmalarni yuklashda xatolik yuz berdi.' });
  }
}

export default requireAuth(handler);
