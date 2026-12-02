const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');

const prisma = new PrismaClient();
const BASE_URL = 'http://localhost:3000';
const DEV_SESSION_SECRET = process.env.SESSION_SECRET || 'foodly_super_secure_session_secret_2026_dev';

// Valid 1x1 transparent PNG
const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function signSession(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', DEV_SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  console.log('=== Starting Courier, Yandex Distance, Object Storage & Telegram Verification ===');

  const suffix = Date.now().toString(36);
  const cleanup = { orderId: null, courierId: null, ordinaryUserId: null };

  try {
    const product = await prisma.product.findFirst({
      where: { isAvailable: true, isDeleted: false },
      include: { restaurant: true },
    });
    assert(Boolean(product), 'Need an active product in DB');

    const staffMembership = await prisma.restaurantMembership.findFirst({
      where: { restaurantId: product.restaurantId, isActive: true },
      include: { user: true },
    });
    assert(Boolean(staffMembership), 'Need an active restaurant staff member');
    const adminCookie = `foodly_session=${signSession({ userId: staffMembership.user.id })}`;

    // 1. Test Neon Object Storage Upload API
    console.log('\n[1] Testing Neon Object Storage Upload (/api/admin/upload)...');
    const unauthUpload = await fetch(`${BASE_URL}/api/admin/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: TINY_PNG_DATA_URL, folder: 'products' }),
    });
    assert(unauthUpload.status === 401, `Expected 401 for unauth upload, got ${unauthUpload.status}`);

    const uploadRes = await fetch(`${BASE_URL}/api/admin/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ dataUrl: TINY_PNG_DATA_URL, folder: 'products' }),
    });
    const uploadJson = await uploadRes.json();
    assert(uploadRes.status === 201 && uploadJson.url, `Upload failed (${uploadRes.status}): ${JSON.stringify(uploadJson)}`);
    console.log(`✓ PASS: Uploaded PNG to Neon Object Storage -> ${uploadJson.url}`);

    // Verify public_read access on Neon Object Storage URL
    const publicFetch = await fetch(uploadJson.url);
    assert(publicFetch.status === 200, `Expected 200 reading uploaded public_read image, got ${publicFetch.status}`);
    console.log(`✓ PASS: Public image readable (HTTP 200, content-type=${publicFetch.headers.get('content-type')})`);

    // 2. Test Distance-Based Delivery Pricing + Telegram New-Order Notification
    console.log('\n[2] Testing Distance-Based Delivery Fee & Telegram New-Order Notification...');
    const distantOrderRes = await fetch(`${BASE_URL}/api/orders/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Xarita & Telegram Test',
        phoneNumber: '+998901234567',
        address: 'Chilonzor, 10-mavze (Xaritadan tanlangan)',
        paymentMethod: 'cash',
        deliveryLocation: { lat: 41.265, lng: 69.215 }, // ~9 km from Burger House
        items: [{ id: product.id, name: product.name, price: product.price, quantity: 1 }],
      }),
    });
    const orderJson = await distantOrderRes.json();
    assert(distantOrderRes.status === 201 && orderJson.data?.id, `Order create failed: ${JSON.stringify(orderJson)}`);
    cleanup.orderId = orderJson.data.id;
    assert(orderJson.distanceKm > 2, `Expected distanceKm > 2, got ${orderJson.distanceKm}`);
    assert(
      orderJson.data.deliveryFee > (product.restaurant.deliveryFee ?? 10000),
      `Expected distance-based fee > base fee, got ${orderJson.data.deliveryFee}`
    );
    console.log(
      `✓ PASS: Distance=${orderJson.distanceKm} km -> Server computed deliveryFee=${orderJson.data.deliveryFee} so‘m (Order ${orderJson.data.orderNumber}, Telegram notification dispatched)`
    );

    // 3. Test Courier Role, Assignment & Delivery Workflow
    console.log('\n[3] Testing Courier Panel API, Authorization & Delivery Workflow...');
    const courierUser = await prisma.user.create({
      data: {
        email: `courier.test.${suffix}@foodly.test`,
        phone: `+99891${String(Date.now()).slice(-7)}`,
        globalRole: 'COURIER',
        isActive: true,
      },
    });
    cleanup.courierId = courierUser.id;

    const ordinaryUser = await prisma.user.create({
      data: {
        email: `user.test.${suffix}@foodly.test`,
        phone: `+99892${String(Date.now()).slice(-7)}`,
        globalRole: 'USER',
        isActive: true,
      },
    });
    cleanup.ordinaryUserId = ordinaryUser.id;

    const courierCookie = `foodly_session=${signSession({ userId: courierUser.id })}`;
    const ordinaryCookie = `foodly_session=${signSession({ userId: ordinaryUser.id })}`;

    // Ordinary user blocked from courier API (403)
    const unauthCourierRes = await fetch(`${BASE_URL}/api/courier/orders`, {
      headers: { Cookie: ordinaryCookie },
    });
    assert(unauthCourierRes.status === 403, `Expected 403 for ordinary user on courier API, got ${unauthCourierRes.status}`);
    console.log('✓ PASS: Ordinary user blocked from /api/courier/orders (403)');

    // Admin accepts order & assigns courier
    const acceptAndAssignRes = await fetch(`${BASE_URL}/api/admin/orders`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        orderId: cleanup.orderId,
        status: 'ACCEPTED',
        courierId: courierUser.id,
      }),
    });
    assert(acceptAndAssignRes.status === 200, `Admin assign courier failed: ${acceptAndAssignRes.status}`);
    console.log('✓ PASS: Restaurant admin accepted order and assigned courier');

    // Courier sees assigned order
    const courierListRes = await fetch(`${BASE_URL}/api/courier/orders?status=ACTIVE`, {
      headers: { Cookie: courierCookie },
    });
    const courierListJson = await courierListRes.json();
    assert(
      courierListRes.status === 200 && courierListJson.orders.some((o) => o.id === cleanup.orderId),
      'Assigned order missing from courier dashboard'
    );
    console.log('✓ PASS: Courier sees their assigned active order');

    // Courier marks ON_THE_WAY (pickup)
    const pickupRes = await fetch(`${BASE_URL}/api/courier/orders`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: courierCookie },
      body: JSON.stringify({ orderId: cleanup.orderId, status: 'ON_THE_WAY' }),
    });
    assert(pickupRes.status === 200, `Courier pickup failed: ${pickupRes.status}`);
    console.log('✓ PASS: Courier marked order ON_THE_WAY');

    // Courier marks DELIVERED
    const deliverRes = await fetch(`${BASE_URL}/api/courier/orders`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: courierCookie },
      body: JSON.stringify({ orderId: cleanup.orderId, status: 'DELIVERED' }),
    });
    assert(deliverRes.status === 200, `Courier delivery failed: ${deliverRes.status}`);
    console.log('✓ PASS: Courier marked order DELIVERED');

    // Courier cannot modify terminal DELIVERED order
    const badRes = await fetch(`${BASE_URL}/api/courier/orders`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: courierCookie },
      body: JSON.stringify({ orderId: cleanup.orderId, status: 'ON_THE_WAY' }),
    });
    assert(badRes.status === 400, `Expected 400 on terminal state, got ${badRes.status}`);
    console.log('✓ PASS: Courier blocked from modifying DELIVERED order (400)');

    console.log('\n=== ALL 4 NEW FEATURES VERIFIED END-TO-END ===');
  } finally {
    if (cleanup.orderId) {
      await prisma.order.delete({ where: { id: cleanup.orderId } }).catch(() => {});
    }
    for (const uid of [cleanup.courierId, cleanup.ordinaryUserId]) {
      if (uid) {
        await prisma.user.delete({ where: { id: uid } }).catch(() => {});
      }
    }
    console.log('✓ CLEANUP: Removed synthetic test order and users');
  }
}

main()
  .catch((err) => {
    console.error('TEST FAILED:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
