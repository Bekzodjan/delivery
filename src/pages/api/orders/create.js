import crypto from 'crypto';
import { prisma } from '../../../lib/prisma';
import { getSessionUser } from '../../../lib/auth';
import { applyRateLimit } from '../../../lib/rateLimit';
import { calculateDeliveryFee, isValidDeliveryCoords } from '../../../lib/deliveryPricing';
import { notifyNewOrder } from '../../../lib/telegram';

/**
 * Server-side order creation with atomic promo validation, database transaction,
 * price recalculation from database snapshots, and strict restaurant isolation.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Faqat POST so‘rovi qabul qilinadi.' });
  }

  const rateLimit = await applyRateLimit(req, res, {
    name: 'orders-create',
    limit: 20,
    windowMs: 10 * 60 * 1000,
    message: 'Juda ko‘p buyurtma so‘rovlari yuborildi. Iltimos, birozdan so‘ng qayta urinib ko‘ring.',
  });
  if (!rateLimit.allowed) return;

  try {
    const {
      customerName,
      phoneNumber,
      address,
      paymentMethod,
      noCallDelivery,
      notes,
      items,
      promoCode,
      deliveryLocation,
    } = req.body;

    if (!customerName || !phoneNumber || !address) {
      return res.status(400).json({ error: 'Iltimos, barcha majburiy maydonlarni to‘ldiring.' });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Savat bo‘sh, buyurtma berish mumkin emas.' });
    }

    const sessionUser = await getSessionUser(req);
    const cleanPhone = phoneNumber.trim();

    // MVP Payment Safety: Strictly allow only Cash on Delivery (CASH).
    // Reject unintegrated online payment methods (card, payme, click) on the backend
    // and always enforce paymentStatus = UNPAID until verified payment confirmation exists.
    const normalizedPaymentMethod =
      typeof paymentMethod === 'string' ? paymentMethod.trim().toUpperCase() : '';
    if (normalizedPaymentMethod !== 'CASH') {
      return res.status(400).json({
        error: 'Hozirda faqat naqd pul (kuryerga to‘lov) usuli mavjud. Onlayn to‘lov usullari tez kunda ishga tushadi.',
      });
    }
    const paymentEnum = 'CASH';

    // Execute within Prisma interactive transaction with generous timeout for serverless / pooled Neon
    const createdOrder = await prisma.$transaction(async (tx) => {
      // 1. Fetch real products from DB to ensure prices and restaurants are genuine
      const productIds = items.map((i) => i.id);
      const dbProducts = await tx.product.findMany({
        where: { id: { in: productIds }, isDeleted: false, isAvailable: true },
        include: { restaurant: true },
      });

      if (dbProducts.length !== productIds.length) {
        throw new Error('Savatdagi ba’zi taomlar mavjud emas yoki topilmadi.');
      }

      // Ensure all items belong to the same restaurant
      const targetRestaurantId = dbProducts[0].restaurantId;
      const mismatchedRestaurant = dbProducts.some((p) => p.restaurantId !== targetRestaurantId);
      if (mismatchedRestaurant) {
        throw new Error('Bitta buyurtmada faqat bitta restoran taomlari bo‘lishi mumkin.');
      }

      // 2. Server-side subtotal calculation (NEVER trust frontend prices)
      let calculatedSubtotal = 0;
      const orderItemsData = [];

      for (const item of items) {
        const dbProd = dbProducts.find((p) => p.id === item.id);
        const qty = Math.max(1, parseInt(item.quantity || 1, 10));
        const itemPrice = dbProd.price;
        const itemTotal = itemPrice * qty;

        calculatedSubtotal += itemTotal;
        orderItemsData.push({
          productId: dbProd.id,
          nameSnapshot: dbProd.name,
          priceSnapshot: itemPrice,
          quantity: qty,
          totalPrice: itemTotal,
        });
      }

      const baseDeliveryFee = dbProducts[0].restaurant.deliveryFee ?? 10000;
      const feeCalc = calculateDeliveryFee({
        baseFee: baseDeliveryFee,
        restaurantSlug: dbProducts[0].restaurant.slug,
        deliveryLat: deliveryLocation?.lat,
        deliveryLng: deliveryLocation?.lng,
      });
      const deliveryFee = feeCalc.deliveryFee;

      // 3. Server-side Promo validation with real PostgreSQL row-level concurrency lock
      let appliedDiscount = 0;
      if (promoCode && promoCode.trim().toUpperCase() === 'SALOM20') {
        if (calculatedSubtotal >= 100000) {
          // If customer is authenticated, enforce strict row lock on the User record
          if (sessionUser?.id) {
            // SELECT FOR UPDATE locks the User row until this transaction commits or rolls back
            await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${sessionUser.id} FOR UPDATE`;

            // Check if this User has already placed an active order with discount
            const existingUserOrder = await tx.order.findFirst({
              where: {
                customerProfile: { userId: sessionUser.id },
                discountAmount: { gt: 0 },
                status: { not: 'CANCELLED' },
              },
            });

            if (existingUserOrder) {
              throw new Error('Ushbu promokod allaqachon ishlatilgan.');
            }
          } else {
            // For guest checkout by phone, acquire advisory transaction lock on phone number hash
            // pg_advisory_xact_lock acquires an exclusive lock scoped strictly to this transaction
            await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${cleanPhone}))`;

            const existingPhoneOrder = await tx.order.findFirst({
              where: {
                phoneNumber: cleanPhone,
                discountAmount: { gt: 0 },
                status: { not: 'CANCELLED' },
              },
            });

            if (existingPhoneOrder) {
              throw new Error('Ushbu promokod allaqachon ishlatilgan.');
            }
          }

          appliedDiscount = Math.min(20000, calculatedSubtotal);
        }
      }

      const finalTotalPrice = calculatedSubtotal + deliveryFee - appliedDiscount;

      // 4. Find or link customer profile if user is authenticated
      let customerProfileId = null;
      if (sessionUser && sessionUser.customerProfiles?.length > 0) {
        customerProfileId = sessionUser.customerProfiles[0].id;
      }

      const orderNumber = '#FD-' + Math.floor(10000 + Math.random() * 90000);

      // Generate cryptographically secure guest token if unauthenticated
      let rawGuestToken = null;
      let guestTokenHash = null;
      if (!customerProfileId) {
        rawGuestToken = crypto.randomBytes(32).toString('hex');
        guestTokenHash = crypto.createHash('sha256').update(rawGuestToken).digest('hex');
      }

      // 5. Create Order & OrderItems atomically
      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          customerName: customerName.trim(),
          phoneNumber: cleanPhone,
          deliveryAddress: address.trim(),
          noCallDelivery: Boolean(noCallDelivery),
          notes: notes ? notes.trim() : null,
          paymentMethod: paymentEnum,
          paymentStatus: 'UNPAID',
          subtotal: calculatedSubtotal,
          deliveryFee,
          discountAmount: appliedDiscount,
          totalPrice: finalTotalPrice,
          restaurantId: targetRestaurantId,
          customerProfileId,
          guestTokenHash,
          items: {
            create: orderItemsData,
          },
        },
        include: {
          restaurant: { select: { id: true, name: true, deliveryTime: true } },
          items: { include: { product: { select: { name: true } } } },
        },
      });

      return {
        order: newOrder,
        guestAccessToken: rawGuestToken,
        distanceKm: feeCalc.distanceKm,
      };
    }, {
      maxWait: 10000, // 10s max wait for connection from Neon pooler
      timeout: 15000, // 15s execution timeout
    });

    // Send non-blocking Telegram notification for the new order
    const locationMeta =
      deliveryLocation && isValidDeliveryCoords(deliveryLocation.lat, deliveryLocation.lng)
        ? {
            lat: Number(deliveryLocation.lat),
            lng: Number(deliveryLocation.lng),
            distanceKm: createdOrder.distanceKm,
          }
        : null;
    await notifyNewOrder(createdOrder.order, locationMeta);

    return res.status(201).json({
      success: true,
      data: createdOrder.order,
      guestAccessToken: createdOrder.guestAccessToken,
      distanceKm: createdOrder.distanceKm,
      message: 'Buyurtmangiz muvaffaqiyatli qabul qilindi!',
    });
  } catch (err) {
    console.error('Order creation error:', err.message);
    return res.status(400).json({ error: err.message || 'Buyurtma yaratishda xatolik yuz berdi.' });
  }
}
