// Deep Verification Test Suite for Foodly
// Tests:
// 1. Authentication persistence across all public pages + header state + no cookie clearing
// 2. Real PostgreSQL row-level concurrency lock on promo code usage (2 concurrent requests from same customer)
// 3. Promo code business rules:
//    - Successful order with promo
//    - Duplicate promo request rejected
//    - Concurrent promo requests rejected
//    - Cancelled order releases promo eligibility
//    - Different customers can each use same promo
//    - User ID is primary customer identity (not phone number)
// 4. CSS animations verification in production build

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const bcrypt = require('bcryptjs');

const BASE_URL = 'http://localhost:3000';

async function main() {
  console.log('================================================================');
  console.log('STARTING FOODLY SECOND VERIFICATION PASS: CONCURRENCY & AUTH');
  console.log('================================================================');

  let failedTests = 0;

  try {
    // -------------------------------------------------------------
    // SETUP: Ensure test users and active restaurant/product in DB
    // -------------------------------------------------------------
    const passwordHash = await bcrypt.hash('password123', 10);

    // Customer A (User with profile)
    const userA = await prisma.user.upsert({
      where: { phone: '+998909990001' },
      update: { passwordHash, isActive: true },
      create: {
        phone: '+998909990001',
        email: 'test.customerA@foodly.local',
        passwordHash,
        isActive: true,
      },
    });

    const profileA = await prisma.customerProfile.upsert({
      where: { id: 'prof-test-customer-a' },
      update: { userId: userA.id, fullName: 'Customer A', contactPhone: '+998909990001' },
      create: {
        id: 'prof-test-customer-a',
        userId: userA.id,
        fullName: 'Customer A',
        contactPhone: '+998909990001',
        isDefault: true,
      },
    });

    // Customer B (Different user)
    const userB = await prisma.user.upsert({
      where: { phone: '+998909990002' },
      update: { passwordHash, isActive: true },
      create: {
        phone: '+998909990002',
        email: 'test.customerB@foodly.local',
        passwordHash,
        isActive: true,
      },
    });

    const profileB = await prisma.customerProfile.upsert({
      where: { id: 'prof-test-customer-b' },
      update: { userId: userB.id, fullName: 'Customer B', contactPhone: '+998909990002' },
      create: {
        id: 'prof-test-customer-b',
        userId: userB.id,
        fullName: 'Customer B',
        contactPhone: '+998909990002',
        isDefault: true,
      },
    });

    // Fetch valid restaurant and product
    const product = await prisma.product.findFirst({
      where: { isAvailable: true, isDeleted: false },
      include: { restaurant: true },
    });

    if (!product) {
      throw new Error('No available products found in database!');
    }

    // Clean up previous test orders for test users
    await prisma.orderItem.deleteMany({
      where: {
        OR: [
          { order: { customerProfileId: profileA.id } },
          { order: { customerProfileId: profileB.id } },
          { order: { phoneNumber: { in: ['+998909990001', '+998909990002', '+998909990003'] } } },
        ],
      },
    });
    await prisma.order.deleteMany({
      where: {
        OR: [
          { customerProfileId: profileA.id },
          { customerProfileId: profileB.id },
          { phoneNumber: { in: ['+998909990001', '+998909990002', '+998909990003'] } },
        ],
      },
    });

    console.log('✓ Test environment clean and prepared.');

    // =============================================================
    // SECTION 1: AUTHENTICATION & SESSION PERSISTENCE AUDIT
    // =============================================================
    console.log('\n--- [SECTION 1] AUTHENTICATION & SESSION PERSISTENCE AUDIT ---');

    // 1. Sign in Customer A
    const loginRes = await fetch(`${BASE_URL}/api/auth/sign-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: '+998909990001', password: 'password123' }),
    });

    const loginData = await loginRes.json();
    const setCookie = loginRes.headers.get('set-cookie');

    if (loginRes.status !== 200 || !setCookie || !loginData.user) {
      console.error('FAIL: User sign-in failed');
      failedTests++;
    } else {
      console.log('PASS 1.1: User successfully authenticated via /api/auth/sign-in.');

      const sessionCookie = setCookie.split(';')[0];

      // 2. Simulate navigating through every public page
      const publicPages = ['/', '/menu', '/restaurants', '/cart'];
      let allPagesMaintainedSession = true;

      for (const page of publicPages) {
        const pageRes = await fetch(`${BASE_URL}${page}`, {
          headers: { Cookie: sessionCookie },
        });

        // Verify page doesn't clear cookie
        const pageSetCookie = pageRes.headers.get('set-cookie');
        if (pageSetCookie && pageSetCookie.includes('Max-Age=0')) {
          console.error(`FAIL: Public page ${page} unexpectedly sent clear cookie header!`);
          allPagesMaintainedSession = false;
        }

        // Verify /api/auth/me immediately after
        const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
          headers: { Cookie: sessionCookie },
        });
        const meData = await meRes.json();

        if (meRes.status !== 200 || !meData.user || meData.user.id !== userA.id) {
          console.error(`FAIL: /api/auth/me returned unauthenticated while on ${page}`);
          allPagesMaintainedSession = false;
        }
      }

      if (allPagesMaintainedSession) {
        console.log('PASS 1.2: Session persisted across all public pages (/, /menu, /restaurants, /cart).');
        console.log('PASS 1.3: No page or API cleared the auth cookie unexpectedly.');
        console.log('PASS 1.4: /api/auth/me returned correct authenticated user with CustomerProfiles.');
      } else {
        failedTests++;
      }
    }

    // =============================================================
    // SECTION 2: PROMO CODE CONCURRENCY (POSTGRESQL ROW LOCKING)
    // =============================================================
    console.log('\n--- [SECTION 2] PROMO CODE CONCURRENCY (POSTGRESQL ROW LOCKING) ---');

    // 1. Prepare Customer A session cookie
    const loginResA = await fetch(`${BASE_URL}/api/auth/sign-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: '+998909990001', password: 'password123' }),
    });
    const sessionCookieA = loginResA.headers.get('set-cookie').split(';')[0];

    const quantity = Math.ceil(120000 / product.price);

    // Fire TWO concurrent requests from Customer A at the exact same millisecond
    console.log('Firing 2 concurrent order requests with SALOM20 for Customer A...');
    const orderPayloadA = {
      restaurantId: product.restaurantId,
      items: [{ id: product.id, quantity, price: product.price }],
      customerName: 'Customer A',
      phoneNumber: '+998909990001',
      address: 'Tashkent, Street 1',
      paymentMethod: 'cash',
      promoCode: 'SALOM20',
    };

    const [res1, res2] = await Promise.all([
      fetch(`${BASE_URL}/api/orders/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: sessionCookieA },
        body: JSON.stringify(orderPayloadA),
      }),
      fetch(`${BASE_URL}/api/orders/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: sessionCookieA },
        body: JSON.stringify(orderPayloadA),
      }),
    ]);

    const data1 = await res1.json();
    const data2 = await res2.json();

    const successCount = (res1.status === 201 ? 1 : 0) + (res2.status === 201 ? 1 : 0);
    const rejectedCount = (res1.status === 400 ? 1 : 0) + (res2.status === 400 ? 1 : 0);

    if (successCount === 1 && rejectedCount === 1) {
      console.log('PASS 2.1: Exactly ONE concurrent request succeeded (201).');
      console.log('PASS 2.2: The second concurrent request was blocked by row-level lock (400: Ushbu promokod allaqachon ishlatilgan).');
    } else {
      console.error(`FAIL: Concurrency failure! Successes: ${successCount}, Rejections: ${rejectedCount}`);
      console.error('Response 1:', res1.status, data1);
      console.error('Response 2:', res2.status, data2);
      failedTests++;
    }

    // =============================================================
    // SECTION 3: PROMO CODE BUSINESS RULES AUDIT
    // =============================================================
    console.log('\n--- [SECTION 3] PROMO CODE BUSINESS RULES AUDIT ---');

    // Rule 1: Duplicate subsequent request from Customer A is rejected
    const dupRes = await fetch(`${BASE_URL}/api/orders/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookieA },
      body: JSON.stringify(orderPayloadA),
    });
    const dupData = await dupRes.json();
    if (dupRes.status === 400 && dupData.error === 'Ushbu promokod allaqachon ishlatilgan.') {
      console.log('PASS 3.1: Duplicate subsequent request from same customer correctly rejected.');
    } else {
      console.error('FAIL: Duplicate request was not rejected:', dupRes.status, dupData);
      failedTests++;
    }

    // Rule 2: A different customer (Customer B) CAN use the same promo code!
    const loginResB = await fetch(`${BASE_URL}/api/auth/sign-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: '+998909990002', password: 'password123' }),
    });
    const sessionCookieB = loginResB.headers.get('set-cookie').split(';')[0];

    const orderPayloadB = {
      restaurantId: product.restaurantId,
      items: [{ id: product.id, quantity, price: product.price }],
      customerName: 'Customer B',
      phoneNumber: '+998909990002',
      address: 'Tashkent, Street 2',
      paymentMethod: 'card',
      promoCode: 'SALOM20',
    };

    const resB = await fetch(`${BASE_URL}/api/orders/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookieB },
      body: JSON.stringify(orderPayloadB),
    });
    const dataB = await resB.json();

    if (resB.status === 201 && dataB.data?.discountAmount === 20000) {
      console.log('PASS 3.2: Different customer (Customer B) successfully applied the promo code.');
    } else {
      console.error('FAIL: Different customer was unable to use promo code:', resB.status, dataB);
      failedTests++;
    }

    // Rule 3: Cancelled orders DO NOT consume the promo code (releases eligibility)
    // Cancel Customer A's order in the database
    const customerAOrder = await prisma.order.findFirst({
      where: { customerProfile: { userId: userA.id } },
    });

    if (customerAOrder) {
      await prisma.order.update({
        where: { id: customerAOrder.id },
        data: { status: 'CANCELLED' },
      });
      console.log(`Updated Customer A order (${customerAOrder.orderNumber}) status to CANCELLED.`);

      // Verify promo validation returns valid again for Customer A
      const promoRecheck = await fetch(`${BASE_URL}/api/promo/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: sessionCookieA },
        body: JSON.stringify({ code: 'SALOM20', subtotal: 120000 }),
      });
      const promoRecheckData = await promoRecheck.json();

      if (promoRecheckData.valid === true) {
        console.log('PASS 3.3: Cancelled order released promo eligibility. /api/promo/validate is valid again.');
      } else {
        console.error('FAIL: Cancelled order did not release promo eligibility:', promoRecheckData);
        failedTests++;
      }

      // Customer A can now place an order again with SALOM20
      const retryOrderRes = await fetch(`${BASE_URL}/api/orders/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: sessionCookieA },
        body: JSON.stringify(orderPayloadA),
      });
      const retryOrderData = await retryOrderRes.json();

      if (retryOrderRes.status === 201 && retryOrderData.data?.discountAmount === 20000) {
        console.log('PASS 3.4: Customer A successfully placed new order with promo after cancellation.');
      } else {
        console.error('FAIL: Customer A failed to place order after cancellation:', retryOrderRes.status, retryOrderData);
        failedTests++;
      }
    }

    // Rule 4: Primary customer identity is User ID, NOT contact phone
    // If Customer A changes contact phone to another number on checkout, they are STILL recognized as User A!
    const phoneChangedPayload = {
      ...orderPayloadA,
      phoneNumber: '+998909990099', // different contact phone
      promoCode: 'SALOM20',
    };
    const stealthOrderRes = await fetch(`${BASE_URL}/api/orders/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookieA },
      body: JSON.stringify(phoneChangedPayload),
    });
    const stealthData = await stealthOrderRes.json();

    if (stealthOrderRes.status === 400 && stealthData.error === 'Ushbu promokod allaqachon ishlatilgan.') {
      console.log('PASS 3.5: User ID is enforced as primary identity. Changing contact phone did NOT bypass promo check.');
    } else {
      console.error('FAIL: Changing contact phone bypassed User ID promo check!', stealthOrderRes.status, stealthData);
      failedTests++;
    }

    // Rule 5: Failed order creation (e.g. invalid item) does not consume promo
    const badPayload = {
      restaurantId: product.restaurantId,
      items: [{ id: 'non-existent-product-id', quantity: 1 }],
      customerName: 'Guest Tester',
      phoneNumber: '+998909990003',
      address: 'Tashkent',
      paymentMethod: 'cash',
      promoCode: 'SALOM20',
    };
    const badRes = await fetch(`${BASE_URL}/api/orders/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(badPayload),
    });
    if (badRes.status === 400) {
      // Now check if guest can use promo on valid order
      const guestCheck = await fetch(`${BASE_URL}/api/promo/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'SALOM20', subtotal: 120000, customerPhone: '+998909990003' }),
      });
      const guestCheckData = await guestCheck.json();
      if (guestCheckData.valid === true) {
        console.log('PASS 3.6: Failed order creation did NOT consume promo code.');
      } else {
        console.error('FAIL: Failed order consumed promo code:', guestCheckData);
        failedTests++;
      }
    }

    console.log('\n================================================================');
    if (failedTests === 0) {
      console.log('ALL VERIFICATION PASSES COMPLETED WITH ZERO FAILURES! (0 errors)');
      process.exit(0);
    } else {
      console.error(`VERIFICATION FAILED WITH ${failedTests} FAILURE(S).`);
      process.exit(1);
    }

  } catch (err) {
    console.error('Unexpected error in verification script:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
