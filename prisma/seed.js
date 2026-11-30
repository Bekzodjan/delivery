const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database with Foodly demo data...');

  // 1. Seed Restaurants (using upsert by slug for idempotency)
  const restaurantsData = [
    {
      slug: 'burger-house',
      name: 'Burger House',
      cuisine: 'Burgerlar · Fast food',
      rating: 4.9,
      deliveryTime: '25–35 daq',
      deliveryFee: 10000,
      minOrder: 40000,
      tag: 'Bepul yetkazish',
      badge: 'Mashhur tanlov',
      image: '/assets/78338e16-5d8d-4eeb-8acb-7af279ac020f.png',
      address: 'Amir Temur ko‘chasi, 15',
      phone: '+998 71 200 11 22',
      isActive: true,
      isDeleted: false,
    },
    {
      slug: 'bellissimo',
      name: 'Bellissimo Pizza',
      cuisine: 'Pitsa · Italiya taomlari',
      rating: 4.8,
      deliveryTime: '30–40 daq',
      deliveryFee: 10000,
      minOrder: 50000,
      tag: '20% chegirma',
      badge: '20% chegirma',
      image: '/assets/0b8be8b8-1f07-4925-baba-349c8de1a553.png',
      address: 'Navoiy shoh ko‘chasi, 42',
      phone: '+998 71 200 33 44',
      isActive: true,
      isDeleted: false,
    },
    {
      slug: 'besh-qozon',
      name: 'Besh Qozon',
      cuisine: 'O‘zbek taomlari · Osh',
      rating: 4.9,
      deliveryTime: '20–30 daq',
      deliveryFee: 0,
      minOrder: 45000,
      tag: 'Milliy ta’m',
      badge: 'Milliy ta’m',
      image: '/assets/b3cbc501-7429-46ac-bb04-399eb733820d.png',
      address: 'Iftixor ko‘chasi, 1 (Teleminora)',
      phone: '+998 71 200 55 66',
      isActive: true,
      isDeleted: false,
    },
  ];

  const restaurants = {};
  for (const r of restaurantsData) {
    const record = await prisma.restaurant.upsert({
      where: { slug: r.slug },
      update: {
        name: r.name,
        cuisine: r.cuisine,
        rating: r.rating,
        deliveryTime: r.deliveryTime,
        deliveryFee: r.deliveryFee,
        minOrder: r.minOrder,
        tag: r.tag,
        badge: r.badge,
        image: r.image,
        address: r.address,
        phone: r.phone,
        isActive: true,
        isDeleted: false,
      },
      create: r,
    });
    restaurants[r.slug] = record;
  }
  console.log(`✓ Upserted ${Object.keys(restaurants).length} restaurants`);

  // 2. Seed Categories per restaurant
  // Burger House categories
  const bhCategoriesData = [
    { slug: 'burgers', name: 'Burgerlar', sortOrder: 1, image: '/assets/dab4ffd2-e7c3-4dda-b703-fe1fefe67ae4.png' },
    { slug: 'drinks', name: 'Ichimliklar', sortOrder: 2, image: '/assets/7b56f22d-c45d-446e-9377-8436421ced11.png' },
  ];

  const categories = {};
  for (const c of bhCategoriesData) {
    const record = await prisma.menuCategory.upsert({
      where: {
        restaurantId_slug: {
          restaurantId: restaurants['burger-house'].id,
          slug: c.slug,
        },
      },
      update: {
        name: c.name,
        sortOrder: c.sortOrder,
        image: c.image,
        isActive: true,
        isDeleted: false,
      },
      create: {
        ...c,
        restaurantId: restaurants['burger-house'].id,
      },
    });
    categories[`burger-house:${c.slug}`] = record;
  }

  // Bellissimo categories
  const belCategoriesData = [
    { slug: 'pizza', name: 'Pitsa', sortOrder: 1, image: '/assets/855d9618-a326-43b5-81f9-ccf567db7742.png' },
    { slug: 'drinks', name: 'Ichimliklar', sortOrder: 2, image: '/assets/7b56f22d-c45d-446e-9377-8436421ced11.png' },
  ];

  for (const c of belCategoriesData) {
    const record = await prisma.menuCategory.upsert({
      where: {
        restaurantId_slug: {
          restaurantId: restaurants['bellissimo'].id,
          slug: c.slug,
        },
      },
      update: {
        name: c.name,
        sortOrder: c.sortOrder,
        image: c.image,
        isActive: true,
        isDeleted: false,
      },
      create: {
        ...c,
        restaurantId: restaurants['bellissimo'].id,
      },
    });
    categories[`bellissimo:${c.slug}`] = record;
  }

  // Besh Qozon categories
  const bqCategoriesData = [
    { slug: 'national', name: 'Milliy taomlar', sortOrder: 1, image: '/assets/ef5c6ba6-d193-42f3-b3e3-099f856a6e79.png' },
  ];

  for (const c of bqCategoriesData) {
    const record = await prisma.menuCategory.upsert({
      where: {
        restaurantId_slug: {
          restaurantId: restaurants['besh-qozon'].id,
          slug: c.slug,
        },
      },
      update: {
        name: c.name,
        sortOrder: c.sortOrder,
        image: c.image,
        isActive: true,
        isDeleted: false,
      },
      create: {
        ...c,
        restaurantId: restaurants['besh-qozon'].id,
      },
    });
    categories[`besh-qozon:${c.slug}`] = record;
  }
  console.log(`✓ Upserted ${Object.keys(categories).length} menu categories`);

  // 3. Seed Products connected to restaurants and matching categories
  const productsData = [
    {
      restaurantSlug: 'burger-house',
      categorySlug: 'burgers',
      name: 'Klassik burger',
      description: 'Mol go‘shti, cheddar pishlog‘i, maxsus sous va yangi salat barglari',
      price: 48000,
      oldPrice: null,
      rating: 4.9,
      badge: 'TOP TANLOV',
      image: '/assets/4e973d3b-c9de-4284-bb9f-e78682d31f4b.png',
      featured: true,
    },
    {
      restaurantSlug: 'burger-house',
      categorySlug: 'burgers',
      name: 'Double chizburger',
      description: 'Ikki qavat suvli mol go‘shti, erigan cheddar va yangi pomidor',
      price: 62000,
      oldPrice: 70000,
      rating: 4.9,
      badge: 'YANGI',
      image: '/assets/4e973d3b-c9de-4284-bb9f-e78682d31f4b.png',
      featured: false,
    },
    {
      restaurantSlug: 'burger-house',
      categorySlug: 'drinks',
      name: 'Limonli limonad 0.5L',
      description: 'Tabiiy limon sharbati, yalpiz va gazlangan tog‘ suvi',
      price: 18000,
      oldPrice: null,
      rating: 4.8,
      badge: 'SOVUTUVCHI',
      image: '/assets/c8747ba5-de9d-45f1-ada9-d01548406d80.png',
      featured: false,
    },
    {
      restaurantSlug: 'bellissimo',
      categorySlug: 'pizza',
      name: 'Pepperoni pitsa',
      description: 'Italyancha xamir, mozzarella, to‘yimli pepperoni va oregano',
      price: 79000,
      oldPrice: 99000,
      rating: 4.8,
      badge: '−20%',
      image: '/assets/855d9618-a326-43b5-81f9-ccf567db7742.png',
      featured: true,
    },
    {
      restaurantSlug: 'besh-qozon',
      categorySlug: 'national',
      name: 'Toshkent oshi',
      description: 'Devzira guruch, sarxil lahm mol go‘shti, qazi va bedana tuxumi',
      price: 45000,
      oldPrice: null,
      rating: 4.9,
      badge: 'MILLIY TA’M',
      image: '/assets/ef5c6ba6-d193-42f3-b3e3-099f856a6e79.png',
      featured: true,
    },
  ];

  for (const p of productsData) {
    const restaurant = restaurants[p.restaurantSlug];
    const category = categories[`${p.restaurantSlug}:${p.categorySlug}`];

    // Find existing product by name and restaurant to avoid duplicate creation
    const existing = await prisma.product.findFirst({
      where: {
        restaurantId: restaurant.id,
        name: p.name,
      },
    });

    if (existing) {
      await prisma.product.update({
        where: { id: existing.id },
        data: {
          description: p.description,
          price: p.price,
          oldPrice: p.oldPrice,
          rating: p.rating,
          badge: p.badge,
          image: p.image,
          featured: p.featured,
          isAvailable: true,
          isDeleted: false,
          categoryId: category.id,
        },
      });
    } else {
      await prisma.product.create({
        data: {
          name: p.name,
          description: p.description,
          price: p.price,
          oldPrice: p.oldPrice,
          rating: p.rating,
          badge: p.badge,
          image: p.image,
          featured: p.featured,
          isAvailable: true,
          isDeleted: false,
          restaurantId: restaurant.id,
          categoryId: category.id,
        },
      });
    }
  }
  console.log(`✓ Seeded products successfully`);

  // 4. Safe Development-Only User & Staff Memberships
  // NOTE: These are strictly non-production demo accounts with dev placeholders.
  const demoOwner = await prisma.user.upsert({
    where: { email: 'dev.owner@foodly.local' },
    update: { globalRole: 'USER', isActive: true },
    create: {
      email: 'dev.owner@foodly.local',
      globalRole: 'USER',
      isActive: true,
    },
  });

  await prisma.restaurantMembership.upsert({
    where: {
      userId_restaurantId: {
        userId: demoOwner.id,
        restaurantId: restaurants['burger-house'].id,
      },
    },
    update: { role: 'OWNER', isActive: true },
    create: {
      userId: demoOwner.id,
      restaurantId: restaurants['burger-house'].id,
      role: 'OWNER',
      isActive: true,
    },
  });
  console.log(`✓ Seeded demo owner membership for Burger House`);

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
