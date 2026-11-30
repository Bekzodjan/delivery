import crypto from 'crypto';
import { prisma } from '../../../lib/prisma';
import { getSessionUser } from '../../../lib/auth';

/**
 * GET /api/orders/[id]
 * Secure Order Retrieval & Tracking Endpoint
 *
 * Authorization rules:
 * 1. SUPER_ADMIN: Can access any order.
 * 2. Restaurant Staff/Owner: Can access order ONLY if it belongs to their authorized restaurant.
 * 3. Authenticated Customer: Can access order ONLY if it belongs to their own CustomerProfile.
 * 4. Guest Customer: Can access order ONLY if providing valid, cryptographically matching guest token
 *    sent via 'x-guest-token' header or request authorization.
 * 5. Anyone else / missing token / invalid token: 403 Forbidden. Never leak order details by guessable ID!
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Faqat GET so‘rovi qabul qilinadi.' });
  }

  const { id } = req.query;
  if (!id) {
    return res.status(400).json({ error: 'Buyurtma identifikatori kiritilishi shart.' });
  }

  try {
    // 1. Fetch order from database
    const order = await prisma.order.findFirst({
      where: {
        OR: [
          { id: String(id) },
          { orderNumber: String(id) },
        ],
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            slug: true,
            phone: true,
            address: true,
            deliveryTime: true,
            image: true,
          },
        },
        customerProfile: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            contactPhone: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                image: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      return res.status(404).json({ error: 'Buyurtma topilmadi.' });
    }

    // 2. Authorization Verification
    const sessionUser = await getSessionUser(req);
    let isAuthorized = false;

    if (sessionUser) {
      // Rule 1: SUPER_ADMIN
      if (sessionUser.globalRole === 'SUPER_ADMIN') {
        isAuthorized = true;
      }

      // Rule 2: Restaurant Staff
      if (!isAuthorized && sessionUser.memberships?.length > 0) {
        const staffRestaurantIds = sessionUser.memberships.map((m) => m.restaurantId);
        if (staffRestaurantIds.includes(order.restaurantId)) {
          isAuthorized = true;
        }
      }

      // Rule 3: Authenticated Customer owning this order
      if (!isAuthorized && order.customerProfile?.userId === sessionUser.id) {
        isAuthorized = true;
      }
    }

    // Rule 4: Guest token authorization via secure header (x-guest-token)
    if (!isAuthorized) {
      const guestToken = req.headers['x-guest-token'] || req.headers['authorization']?.replace(/^Bearer\s+/i, '');

      if (guestToken && order.guestTokenHash) {
        const suppliedHash = crypto.createHash('sha256').update(String(guestToken)).digest('hex');
        // Timing-safe comparison to prevent timing attacks
        if (
          suppliedHash.length === order.guestTokenHash.length &&
          crypto.timingSafeEqual(Buffer.from(suppliedHash), Buffer.from(order.guestTokenHash))
        ) {
          isAuthorized = true;
        }
      }
    }

    if (!isAuthorized) {
      return res.status(403).json({ error: 'Ushbu buyurtmani ko‘rish uchun ruxsat berilmagan.' });
    }

    // 3. Return sanitized order details (Never leak guestTokenHash to client)
    const { guestTokenHash, ...safeOrder } = order;

    return res.status(200).json({
      success: true,
      order: safeOrder,
    });
  } catch (err) {
    console.error('Error fetching order by ID:', err);
    return res.status(500).json({ error: 'Buyurtma ma’lumotlarini olishda xatolik yuz berdi.' });
  }
}
