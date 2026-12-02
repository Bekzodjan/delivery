import { prisma } from '../../../lib/prisma';
import { requireSuperAdmin, normalizePhone } from '../../../lib/auth';

const DEFAULT_RESTAURANT_IMAGE = '/assets/78338e16-5d8d-4eeb-8acb-7af279ac020f.png';
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function normalizeSlug(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function validatePhone(rawPhone) {
  if (typeof rawPhone !== 'string' || !rawPhone.trim()) {
    return { valid: false, error: 'Telefon raqami kiritilishi shart.' };
  }
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return { valid: false, error: 'To‘g‘ri telefon raqamini kiriting.' };
  }
  return { valid: true, value: rawPhone.trim() };
}

function validateRestaurantPayload(body, { isUpdate = false } = {}) {
  const errors = [];
  const data = {};

  if (!isUpdate || body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 100) {
      errors.push('Restoran nomi 2 dan 100 belgigacha bo‘lishi shart.');
    } else {
      data.name = body.name.trim();
    }
  }

  if (!isUpdate || body.slug !== undefined) {
    const cleanSlug = normalizeSlug(body.slug);
    if (!cleanSlug || cleanSlug.length < 2 || cleanSlug.length > 64 || !SLUG_REGEX.test(cleanSlug)) {
      errors.push('Slug faqat kichik lotin harflari, raqamlar va chiziqchadan iborat bo‘lishi kerak (masalan, osh-markazi).');
    } else {
      data.slug = cleanSlug;
    }
  }

  if (!isUpdate || body.cuisine !== undefined) {
    if (body.cuisine !== undefined && typeof body.cuisine !== 'string') {
      errors.push('Oshxona turi matn bo‘lishi kerak.');
    } else {
      const cuisineVal = (body.cuisine || '').trim();
      data.cuisine = cuisineVal.length >= 2 ? cuisineVal : 'Restoran';
    }
  }

  if (!isUpdate || body.address !== undefined) {
    if (typeof body.address !== 'string' || body.address.trim().length < 3 || body.address.trim().length > 250) {
      errors.push('Restoran manzili kamida 3 belgidan iborat bo‘lishi shart.');
    } else {
      data.address = body.address.trim();
    }
  }

  if (!isUpdate || body.phone !== undefined) {
    const phoneCheck = validatePhone(body.phone);
    if (!phoneCheck.valid) {
      errors.push(phoneCheck.error);
    } else {
      data.phone = phoneCheck.value;
    }
  }

  if (!isUpdate || body.deliveryFee !== undefined) {
    const rawFee = body.deliveryFee;
    if (rawFee === '' || rawFee === null || rawFee === undefined) {
      errors.push('Yetkazib berish narxi kiritilishi shart.');
    } else {
      const parsedFee = Number(rawFee);
      if (!Number.isInteger(parsedFee) || parsedFee < 0 || parsedFee > 1000000) {
        errors.push('Yetkazib berish narxi 0 yoki undan katta butun son bo‘lishi kerak.');
      } else {
        data.deliveryFee = parsedFee;
      }
    }
  }

  if (!isUpdate || body.deliveryTime !== undefined) {
    if (
      typeof body.deliveryTime !== 'string' ||
      body.deliveryTime.trim().length < 2 ||
      body.deliveryTime.trim().length > 50
    ) {
      errors.push('Yetkazib berish vaqti kiritilishi shart (masalan, 25–35 daq).');
    } else {
      data.deliveryTime = body.deliveryTime.trim();
    }
  }

  if (body.minOrder !== undefined && body.minOrder !== '' && body.minOrder !== null) {
    const parsedMinOrder = Number(body.minOrder);
    if (!Number.isInteger(parsedMinOrder) || parsedMinOrder < 0 || parsedMinOrder > 10000000) {
      errors.push('Minimal buyurtma summasi 0 yoki undan katta butun son bo‘lishi kerak.');
    } else {
      data.minOrder = parsedMinOrder;
    }
  } else if (!isUpdate) {
    data.minOrder = 30000;
  }

  if (body.image !== undefined) {
    if (body.image === '' || body.image === null) {
      if (!isUpdate) {
        data.image = DEFAULT_RESTAURANT_IMAGE;
      }
    } else if (typeof body.image !== 'string' || body.image.trim().length > 500) {
      errors.push('Rasm manzili noto‘g‘ri.');
    } else {
      const img = body.image.trim();
      const isSafeRelative = img.startsWith('/') && !img.startsWith('//');
      const isSafeHttp = img.startsWith('https://') || img.startsWith('http://');
      if (!isSafeRelative && !isSafeHttp) {
        errors.push('Rasm manzili faqat /assets/... yoki http(s):// ko‘rinishida bo‘lishi kerak.');
      } else {
        data.image = img;
      }
    }
  } else if (!isUpdate) {
    data.image = DEFAULT_RESTAURANT_IMAGE;
  }

  if (body.isActive !== undefined) {
    data.isActive = Boolean(body.isActive);
  }

  return { errors, data };
}

async function resolveOwnerUser(tx, { ownerUserId, ownerIdentifier }) {
  if (ownerUserId) {
    return tx.user.findUnique({
      where: { id: String(ownerUserId) },
      select: { id: true, phone: true, email: true, isActive: true },
    });
  }

  if (ownerIdentifier && typeof ownerIdentifier === 'string' && ownerIdentifier.trim()) {
    const trimmed = ownerIdentifier.trim();
    if (trimmed.includes('@')) {
      return tx.user.findUnique({
        where: { email: trimmed.toLowerCase() },
        select: { id: true, phone: true, email: true, isActive: true },
      });
    }
    const cleanPhone = normalizePhone(trimmed);
    if (!cleanPhone) return null;
    return tx.user.findUnique({
      where: { phone: cleanPhone },
      select: { id: true, phone: true, email: true, isActive: true },
    });
  }

  return null;
}

async function handler(req, res) {
  if (req.method === 'GET') {
    const { search, checkOwnerEmail } = req.query;

    // Live email verification endpoint for restaurant owner assignment
    if (checkOwnerEmail !== undefined) {
      const cleanEmail = String(checkOwnerEmail || '').trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ found: false, error: 'To‘g‘ri email manzilini kiriting.' });
      }
      try {
        const user = await prisma.user.findUnique({
          where: { email: cleanEmail },
          select: {
            id: true,
            email: true,
            phone: true,
            isActive: true,
            customerProfiles: {
              take: 1,
              orderBy: { isDefault: 'desc' },
              select: { fullName: true },
            },
          },
        });
        if (!user || !user.isActive) {
          return res.status(200).json({
            found: false,
            error: 'Bu email bilan faol foydalanuvchi topilmadi. Avval ro‘yxatdan o‘tishi kerak.',
          });
        }
        return res.status(200).json({
          found: true,
          user: {
            id: user.id,
            email: user.email,
            phone: user.phone,
            fullName: user.customerProfiles?.[0]?.fullName || user.email,
          },
        });
      } catch (err) {
        console.error('[API /api/admin/restaurants checkOwnerEmail] Error:', err.message);
        return res.status(500).json({ found: false, error: 'Emailni tekshirishda xatolik yuz berdi.' });
      }
    }

    const where = { isDeleted: false };
    if (search && typeof search === 'string' && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { slug: { contains: q, mode: 'insensitive' } },
        { address: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
      ];
    }

    try {
      const [restaurants, users, statusCounts] = await Promise.all([
        prisma.restaurant.findMany({
          where,
          include: {
            memberships: {
              where: { isActive: true },
              include: {
                user: {
                  select: {
                    id: true,
                    phone: true,
                    email: true,
                    customerProfiles: {
                      take: 1,
                      orderBy: { isDefault: 'desc' },
                      select: { fullName: true },
                    },
                  },
                },
              },
            },
            _count: {
              select: { products: true, orders: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.user.findMany({
          where: { isActive: true },
          select: {
            id: true,
            phone: true,
            email: true,
            globalRole: true,
            customerProfiles: {
              take: 1,
              orderBy: { isDefault: 'desc' },
              select: { fullName: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 200,
        }),
        prisma.restaurant.groupBy({
          by: ['isActive'],
          where: { isDeleted: false },
          _count: { id: true },
        }),
      ]);

      let total = 0;
      let active = 0;
      let inactive = 0;
      statusCounts.forEach((c) => {
        total += c._count.id;
        if (c.isActive) active += c._count.id;
        else inactive += c._count.id;
      });

      return res.status(200).json({
        restaurants,
        users,
        stats: { total, active, inactive },
      });
    } catch (err) {
      console.error('[API /api/admin/restaurants GET] Error:', err.message);
      return res.status(500).json({ error: 'Restoranlarni yuklashda xatolik yuz berdi.' });
    }
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    const { errors, data } = validateRestaurantPayload(body, { isUpdate: false });
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0], errors });
    }

    // Owner email (or ownerUserId/ownerIdentifier) is REQUIRED when creating a restaurant
    const rawOwnerEmail = typeof body.ownerEmail === 'string' ? body.ownerEmail.trim().toLowerCase() : '';
    const ownerIdentifier = rawOwnerEmail || (typeof body.ownerIdentifier === 'string' ? body.ownerIdentifier.trim() : '');
    const ownerUserId = body.ownerUserId || null;

    if (!ownerUserId && !ownerIdentifier) {
      return res.status(400).json({
        error: 'Restoran egasining elektron pochtasini (email) kiritish majburiy.',
      });
    }
    if (rawOwnerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawOwnerEmail)) {
      return res.status(400).json({ error: 'Restoran egasi uchun to‘g‘ri email manzilini kiriting.' });
    }

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const existingSlug = await tx.restaurant.findUnique({
            where: { slug: data.slug },
            select: { id: true },
          });
          if (existingSlug) {
            const err = new Error('Bu slug bilan restoran allaqachon mavjud.');
            err.statusCode = 409;
            throw err;
          }

          const ownerUser = await resolveOwnerUser(tx, {
            ownerUserId,
            ownerIdentifier,
          });
          if (!ownerUser || !ownerUser.isActive) {
            const err = new Error('Kiritilgan email bilan faol foydalanuvchi topilmadi. Avval tizimda ro‘yxatdan o‘tishi kerak.');
            err.statusCode = 404;
            throw err;
          }

          const restaurant = await tx.restaurant.create({
            data,
          });

          const ownerMembership = await tx.restaurantMembership.create({
            data: {
              userId: ownerUser.id,
              restaurantId: restaurant.id,
              role: 'OWNER',
              isActive: true,
            },
          });

          return { restaurant, ownerMembership };
        },
        { maxWait: 10000, timeout: 15000 }
      );

      return res.status(201).json({
        success: true,
        restaurant: result.restaurant,
        ownerMembership: result.ownerMembership,
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      if (err.code === 'P2002') {
        return res.status(409).json({ error: 'Bu slug bilan restoran allaqachon mavjud.' });
      }
      console.error('[API /api/admin/restaurants POST] Error:', err.message);
      return res.status(500).json({ error: 'Restoranni yaratishda xatolik yuz berdi.' });
    }
  }

  if (req.method === 'PATCH') {
    const body = req.body || {};

    // Action 1: Assign an existing registered user as restaurant OWNER
    if (body.action === 'assign_owner') {
      const restaurantId = body.restaurantId || body.id;
      const ownerUserId = body.ownerUserId || body.userId;
      const ownerIdentifier = body.ownerEmail || body.ownerIdentifier;

      if (!restaurantId) {
        return res.status(400).json({ error: 'Restoran ID kiritilishi shart.' });
      }
      if (!ownerUserId && (!ownerIdentifier || !String(ownerIdentifier).trim())) {
        return res.status(400).json({ error: 'Ega sifatida biriktiriladigan foydalanuvchi emailini kiriting.' });
      }

      try {
        const membership = await prisma.$transaction(
          async (tx) => {
            const restaurant = await tx.restaurant.findFirst({
              where: { id: String(restaurantId), isDeleted: false },
              select: { id: true, name: true },
            });
            if (!restaurant) {
              const err = new Error('Restoran topilmadi.');
              err.statusCode = 404;
              throw err;
            }

            const targetUser = await resolveOwnerUser(tx, { ownerUserId, ownerIdentifier });
            if (!targetUser || !targetUser.isActive) {
              const err = new Error('Foydalanuvchi topilmadi yoki faol emas.');
              err.statusCode = 404;
              throw err;
            }

            const existingMembership = await tx.restaurantMembership.findUnique({
              where: {
                userId_restaurantId: {
                  userId: targetUser.id,
                  restaurantId: restaurant.id,
                },
              },
            });

            if (existingMembership) {
              if (existingMembership.isActive && existingMembership.role === 'OWNER') {
                const err = new Error('Ushbu foydalanuvchi allaqachon bu restoran egasi (OWNER) sifatida biriktirilgan.');
                err.statusCode = 409;
                throw err;
              }

              return tx.restaurantMembership.update({
                where: { id: existingMembership.id },
                data: {
                  role: 'OWNER',
                  isActive: true,
                },
              });
            }

            return tx.restaurantMembership.create({
              data: {
                userId: targetUser.id,
                restaurantId: restaurant.id,
                role: 'OWNER',
                isActive: true,
              },
            });
          },
          { maxWait: 10000, timeout: 15000 }
        );

        return res.status(200).json({ success: true, membership });
      } catch (err) {
        if (err.statusCode) {
          return res.status(err.statusCode).json({ error: err.message });
        }
        if (err.code === 'P2002') {
          return res.status(409).json({ error: 'Ushbu foydalanuvchi allaqachon bu restoranga biriktirilgan.' });
        }
        console.error('[API /api/admin/restaurants PATCH assign_owner] Error:', err.message);
        return res.status(500).json({ error: 'Restoran egasini biriktirishda xatolik yuz berdi.' });
      }
    }

    // Action 2: Edit basic restaurant information
    const restaurantId = body.id || body.restaurantId;
    if (!restaurantId) {
      return res.status(400).json({ error: 'Tahrirlanadigan restoran ID kiritilishi shart.' });
    }

    const { errors, data } = validateRestaurantPayload(body, { isUpdate: true });
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0], errors });
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: 'Yangilash uchun kamida bitta maydon kiriting.' });
    }

    try {
      const updated = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.restaurant.findFirst({
            where: { id: String(restaurantId), isDeleted: false },
            select: { id: true, slug: true },
          });

          if (!existing) {
            const err = new Error('Restoran topilmadi.');
            err.statusCode = 404;
            throw err;
          }

          if (data.slug && data.slug !== existing.slug) {
            const duplicate = await tx.restaurant.findUnique({
              where: { slug: data.slug },
              select: { id: true },
            });
            if (duplicate && duplicate.id !== existing.id) {
              const err = new Error('Bu slug boshqa restoran tomonidan band qilingan.');
              err.statusCode = 409;
              throw err;
            }
          }

          return tx.restaurant.update({
            where: { id: existing.id },
            data,
          });
        },
        { maxWait: 10000, timeout: 15000 }
      );

      return res.status(200).json({ success: true, restaurant: updated });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      if (err.code === 'P2002') {
        return res.status(409).json({ error: 'Bu slug boshqa restoran tomonidan band qilingan.' });
      }
      console.error('[API /api/admin/restaurants PATCH] Error:', err.message);
      return res.status(500).json({ error: 'Restoran ma’lumotlarini yangilashda xatolik yuz berdi.' });
    }
  }

  return res.status(405).json({ error: 'Ruxsat etilmagan metod.' });
}

export default requireSuperAdmin(handler);
