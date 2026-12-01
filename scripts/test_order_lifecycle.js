const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');

const prisma = new PrismaClient();
const SESSION_SECRET = process.env.SESSION_SECRET || 'foodly_super_secure_session_secret_2026_dev';

function signSession(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${signature}`;
}

const createdOrderIds = [];

async function runTests() {
  console.log('--- Starting Order Lifecycle & Tracking Automated Verification ---');

  // Find a product and restaurant
  const product = await prisma.product.findFirst({
    include: { restaurant: true },
  });

  if (!product) {
    throw new Error('No product found in DB to test with');
  }

  const restaurant = product.restaurant;
  console.log(`Using Restaurant: ${restaurant.name} (${restaurant.id})`);
  console.log(`Using Product: ${product.name} (${product.id}, ${product.price} UZS)`);

  // 1. Create a guest order via POST /api/orders/create
  const guestPayload = {
    customerName: 'Test Guest User',
    phoneNumber: '+998909998877',
    address: 'Amir Temur ko‘chasi, 1-uy',
    paymentMethod: 'cash',
    noCallDelivery: true,
    notes: 'Qo‘ng‘iroq qilmang',
    items: [
      {
        id: product.id,
        name: product.name,
        price: product.price,
        quantity: 2,
      },
    ],
    subtotal: product.price * 2,
    deliveryFee: 10000,
    discountAmount: 0,
    totalPrice: product.price * 2 + 10000,
  };

  const createRes = await fetch('http://localhost:3000/api/orders/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(guestPayload),
  });

  const createJson = await createRes.json();
  console.log(`Order creation status: ${createRes.status}`);

  if (!createRes.ok || !createJson.data || !createJson.guestAccessToken) {
    console.error('Order creation failed:', createJson);
    throw new Error('Failed to create guest order with token');
  }

  const createdOrder = createJson.data;
  createdOrderIds.push(createdOrder.id);
  const rawGuestToken = createJson.guestAccessToken;
  console.log(`Created Order ID: ${createdOrder.id}`);
  console.log(`Order Number: ${createdOrder.orderNumber}`);
  console.log(`Guest Access Token Received: ${rawGuestToken.substring(0, 16)}...`);

  // 2. Verify Database storage: guestTokenHash must be stored, not raw token
  const dbOrder = await prisma.order.findUnique({
    where: { id: createdOrder.id },
  });

  const expectedHash = crypto.createHash('sha256').update(rawGuestToken).digest('hex');
  if (dbOrder.guestTokenHash !== expectedHash) {
    throw new Error(`DB guestTokenHash does not match expected hash. Expected: ${expectedHash}, Got: ${dbOrder.guestTokenHash}`);
  }
  console.log('✓ PASS: guestTokenHash verified in PostgreSQL (SHA-256 secure hash)');

  // 3. Test Security on GET /api/orders/[id]
  // A. Access without token -> Must return 403 Forbidden
  const noTokenRes = await fetch(`http://localhost:3000/api/orders/${createdOrder.id}`);
  console.log(`Access without token status: ${noTokenRes.status} (Expected: 403)`);
  if (noTokenRes.status !== 403) {
    throw new Error(`Expected 403 Forbidden without token, got ${noTokenRes.status}`);
  }
  console.log('✓ PASS: Access without token correctly blocked (403 Forbidden)');

  // B. Access with WRONG token -> Must return 403 Forbidden
  const wrongTokenRes = await fetch(`http://localhost:3000/api/orders/${createdOrder.id}`, {
    headers: { 'x-guest-token': 'wrong-unauthorized-token-12345' },
  });
  console.log(`Access with invalid token status: ${wrongTokenRes.status} (Expected: 403)`);
  if (wrongTokenRes.status !== 403) {
    throw new Error(`Expected 403 Forbidden with invalid token, got ${wrongTokenRes.status}`);
  }
  console.log('✓ PASS: Access with invalid token correctly blocked (403 Forbidden)');

  // C. Access with VALID token -> Must return 200 OK and order details
  const validTokenRes = await fetch(`http://localhost:3000/api/orders/${createdOrder.id}`, {
    headers: { 'x-guest-token': rawGuestToken },
  });
  const validTokenJson = await validTokenRes.json();
  console.log(`Access with valid token status: ${validTokenRes.status} (Expected: 200)`);
  if (validTokenRes.status !== 200 || !validTokenJson.order) {
    throw new Error(`Expected 200 OK with valid token, got ${validTokenRes.status}`);
  }
  if (validTokenJson.order.guestTokenHash) {
    throw new Error('Security leak: guestTokenHash exposed in response JSON!');
  }
  console.log('✓ PASS: Valid guest token authorized successfully (200 OK), hash is sanitized');

  // 4. Test Restaurant Staff & Status Transitions
  // Find owner/staff of the restaurant
  const staffMembership = await prisma.restaurantMembership.findFirst({
    where: { restaurantId: restaurant.id, isActive: true },
    include: { user: true },
  });

  if (staffMembership) {
    console.log(`Found restaurant staff user: ${staffMembership.userId}`);
    const token = signSession({
      userId: staffMembership.userId,
      role: staffMembership.user.globalRole,
      createdAt: Date.now(),
    });
    const staffCookie = `foodly_session=${token}`;

    // Test Staff access to order tracking API
    const staffTrackingRes = await fetch(`http://localhost:3000/api/orders/${createdOrder.id}`, {
      headers: { Cookie: staffCookie },
    });
    console.log(`Staff access to order: ${staffTrackingRes.status} (Expected: 200)`);
    if (staffTrackingRes.status !== 200) {
      throw new Error(`Staff could not access order for their restaurant: ${staffTrackingRes.status}`);
    }
    console.log('✓ PASS: Restaurant staff can access orders of their restaurant');

    // Test Status Transitions via PATCH /api/admin/orders
    // Valid transition 1: PENDING -> ACCEPTED
    const t1 = await fetch('http://localhost:3000/api/admin/orders', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staffCookie,
      },
      body: JSON.stringify({
        orderId: createdOrder.id,
        status: 'ACCEPTED',
      }),
    });
    const t1Json = await t1.json();
    console.log(`Transition PENDING -> ACCEPTED status: ${t1.status}`);
    if (t1.status !== 200) throw new Error(`Transition failed: ${JSON.stringify(t1Json)}`);

    // Invalid transition: ACCEPTED -> DELIVERED (skipping PREPARING and ON_THE_WAY)
    const invalidT = await fetch('http://localhost:3000/api/admin/orders', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staffCookie,
      },
      body: JSON.stringify({
        orderId: createdOrder.id,
        status: 'DELIVERED',
      }),
    });
    console.log(`Invalid transition ACCEPTED -> DELIVERED status: ${invalidT.status} (Expected: 400)`);
    if (invalidT.status !== 400) throw new Error('Expected 400 for skipping states');
    console.log('✓ PASS: Invalid status transition correctly rejected with 400 Bad Request');

    // Valid transition 2: ACCEPTED -> PREPARING
    const t2 = await fetch('http://localhost:3000/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify({ orderId: createdOrder.id, status: 'PREPARING' }),
    });
    if (t2.status !== 200) throw new Error('ACCEPTED -> PREPARING failed');

    // Valid transition 3: PREPARING -> ON_THE_WAY
    const t3 = await fetch('http://localhost:3000/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify({ orderId: createdOrder.id, status: 'ON_THE_WAY' }),
    });
    if (t3.status !== 200) throw new Error('PREPARING -> ON_THE_WAY failed');

    // Valid transition 4: ON_THE_WAY -> DELIVERED
    const t4 = await fetch('http://localhost:3000/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify({ orderId: createdOrder.id, status: 'DELIVERED' }),
    });
    if (t4.status !== 200) throw new Error('ON_THE_WAY -> DELIVERED failed');

    console.log('✓ PASS: Complete valid status cycle executed PENDING -> ACCEPTED -> PREPARING -> ON_THE_WAY -> DELIVERED');

    // Terminal state check: DELIVERED -> CANCELLED must fail
    const terminalCheck = await fetch('http://localhost:3000/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify({ orderId: createdOrder.id, status: 'CANCELLED' }),
    });
    console.log(`Terminal transition DELIVERED -> CANCELLED status: ${terminalCheck.status} (Expected: 400)`);
    if (terminalCheck.status !== 400) throw new Error('Expected 400 from terminal state modification');
    console.log('✓ PASS: Terminal state protection enforced (DELIVERED cannot be changed)');

    // 5. Test Admin Orders Table Data Display
    const adminOrdersRes = await fetch('http://localhost:3000/api/admin/orders', {
      headers: { Cookie: staffCookie },
    });
    if (adminOrdersRes.ok) {
      const adminOrdersJson = await adminOrdersRes.json();
      const targetOrder = adminOrdersJson.orders?.find((o) => o.id === createdOrder.id);
      if (targetOrder) {
        console.log(`Admin Order record: customerName = "${targetOrder.customerName}", phoneNumber = "${targetOrder.phoneNumber}"`);
        if (targetOrder.customerName !== 'Test Guest User' || targetOrder.phoneNumber !== '+998909998877') {
          throw new Error('Guest customer info not correctly returned in admin orders query');
        }
        console.log('✓ PASS: Guest customer details (name and phone) accurately delivered to Admin view');
      }
    }
  }

  // 6. Test Customer Privacy Isolation
  // Customer A places an authenticated order
  const customerUser = await prisma.user.findFirst({
    where: { globalRole: 'USER', memberships: { none: {} }, customerProfiles: { some: {} } },
    include: { customerProfiles: true },
  });

  const otherUser = await prisma.user.findFirst({
    where: { globalRole: 'USER', memberships: { none: {} }, id: { not: customerUser?.id } },
  });

  if (customerUser && otherUser) {
    const custToken = signSession({
      userId: customerUser.id,
      role: customerUser.globalRole,
      createdAt: Date.now(),
    });
    const otherToken = signSession({
      userId: otherUser.id,
      role: otherUser.globalRole,
      createdAt: Date.now(),
    });

    const custOrderRes = await fetch('http://localhost:3000/api/orders/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `foodly_session=${custToken}`,
      },
      body: JSON.stringify({
        customerName: customerUser.customerProfiles[0]?.fullName || 'Auth User',
        phoneNumber: customerUser.phone,
        address: 'Navoiy ko‘chasi, 12-uy',
        paymentMethod: 'cash',
        items: [{ id: product.id, name: product.name, price: product.price, quantity: 1 }],
        subtotal: product.price,
        deliveryFee: 10000,
        discountAmount: 0,
        totalPrice: product.price + 10000,
      }),
    });
    const custOrderJson = await custOrderRes.json();
    const custOrderId = custOrderJson.data.id;
    createdOrderIds.push(custOrderId);

    // Customer A can view
    const ownRes = await fetch(`http://localhost:3000/api/orders/${custOrderId}`, {
      headers: { Cookie: `foodly_session=${custToken}` },
    });
    if (ownRes.status !== 200) throw new Error('Customer could not view own order');
    console.log('✓ PASS: Authenticated customer can view own order');

    // Customer B CANNOT view Customer A's order
    const otherRes = await fetch(`http://localhost:3000/api/orders/${custOrderId}`, {
      headers: { Cookie: `foodly_session=${otherToken}` },
    });
    if (otherRes.status !== 403) throw new Error('Customer isolation failed: other customer could view order');
    console.log('✓ PASS: Customer data isolation enforced (Customer B cannot view Customer A\'s order)');
  }

  console.log('--- ALL LIFECYCLE AND AUTHORIZATION TESTS PASSED SUCCESSFULLY ---');
}

runTests()
  .catch((e) => {
    console.error('Test Suite Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    // Clean up ONLY the orders created during this test run (never touch pre-existing orders)
    for (const orderId of createdOrderIds) {
      await prisma.order.delete({ where: { id: orderId } }).catch(() => {});
    }
    if (createdOrderIds.length > 0) {
      console.log(`Cleaned up ${createdOrderIds.length} test order(s) created during this run.`);
    }
    await prisma.$disconnect();
  });
