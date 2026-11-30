const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const users = await prisma.user.findMany({
    include: { customerProfiles: true },
  });
  console.log('--- USERS IN DATABASE --- (Total:', users.length, ')');
  users.forEach((u) => {
    console.log(`- ID: ${u.id} | Phone: ${u.phone} | Email: ${u.email} | Profiles: ${u.customerProfiles.map(p => `${p.fullName} (${p.contactPhone})`).join(', ') || 'none'}`);
  });

  const orders = await prisma.order.findMany({
    include: { customerProfile: true },
    orderBy: { createdAt: 'desc' },
  });
  console.log('\n--- ORDERS IN DATABASE --- (Total:', orders.length, ')');
  orders.forEach((o) => {
    console.log(`- ID: ${o.id} | Number: ${o.orderNumber} | Status: ${o.status} | Customer: ${o.customerName} | Phone: ${o.phoneNumber} | Total: ${o.totalPrice} UZS | ProfileId: ${o.customerProfileId}`);
  });

  await prisma.$disconnect();
}

check();
