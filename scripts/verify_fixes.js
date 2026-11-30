// Automated Verification Suite for Foodly Bug Fixes (1-4)
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const BASE_URL = 'http://localhost:3000';

async function runTests() {
  console.log('--- Starting Foodly Bug Fixes Automated Verification ---');
  let failures = 0;

  try {
    // ----------------------------------------------------
    // TEST 1: Bug 1 - Auth Persistence & Session Me Endpoint
    // ----------------------------------------------------
    console.log('\n[TEST 1] Testing Auth Session Persistence across endpoints...');
    
    // Sign in demo customer
    const loginRes = await fetch(`${BASE_URL}/api/auth/sign-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        login: '+998901234567',
        password: 'password123',
      }),
    });

    const loginData = await loginRes.json();
    const setCookie = loginRes.headers.get('set-cookie');
    
    if (loginRes.status !== 200 || !setCookie || !loginData.user) {
      console.error('FAIL: Login failed or no session cookie set:', loginData);
      failures++;
    } else {
      console.log('PASS: Login successful and session cookie set.');

      // Extract session cookie
      const sessionCookie = setCookie.split(';')[0];

      // Request /api/auth/me with session cookie (simulating public page load)
      const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
        headers: { Cookie: sessionCookie },
      });
      const meData = await meRes.json();

      if (meRes.status === 200 && meData.user && meData.user.phone === '+998901234567') {
        console.log('PASS: Session persists across page requests via /api/auth/me.');
      } else {
        console.error('FAIL: /api/auth/me failed to validate session:', meData);
        failures++;
      }
    }

    // ----------------------------------------------------
    // TEST 2: Bug 2 & 3 - Promo Code Validation Endpoint
    // ----------------------------------------------------
    console.log('\n[TEST 2] Testing Promo Code Validation Logic...');

    // A. Invalid Promo Code
    const invalidPromoRes = await fetch(`${BASE_URL}/api/promo/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'FAKECODE123', subtotal: 120000 }),
    });
    const invalidData = await invalidPromoRes.json();
    if (!invalidData.valid && invalidData.message === 'Bunday promokod mavjud emas.') {
      console.log('PASS: Correctly rejected non-existent promo code.');
    } else {
      console.error('FAIL: Invalid promo test failed:', invalidData);
      failures++;
    }

    // B. Under minimum subtotal (< 100,000 UZS)
    const lowSubtotalRes = await fetch(`${BASE_URL}/api/promo/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'SALOM20', subtotal: 50000 }),
    });
    const lowData = await lowSubtotalRes.json();
    if (!lowData.valid && lowData.message.includes('100')) {
      console.log('PASS: Correctly rejected SALOM20 when subtotal < 100,000 UZS.');
    } else {
      console.error('FAIL: Low subtotal promo test failed:', lowData);
      failures++;
    }

    // ----------------------------------------------------
    // TEST 3: Bug 3 - Single-Use Promo Enforcement & Order Creation
    // ----------------------------------------------------
    console.log('\n[TEST 3] Testing Server-side Single-Use Promo & Order Creation...');

    // Fetch existing product and restaurant
    const product = await prisma.product.findFirst({
      where: { isAvailable: true },
      include: { restaurant: true },
    });

    if (!product) {
      console.error('FAIL: No products found in database to test orders.');
      failures++;
    } else {
      const testPhone = '+998991112233'; // dedicated test customer phone

      // Clean up previous test orders for this phone to ensure repeatable test
      await prisma.orderItem.deleteMany({
        where: { order: { phoneNumber: testPhone } },
      });
      await prisma.order.deleteMany({
        where: { phoneNumber: testPhone },
      });

      // 1. First order with promo code SALOM20 (Subtotal >= 100,000 UZS)
      // product price * qty >= 100,000
      const quantity = Math.ceil(120000 / product.price);
      const expectedSubtotal = product.price * quantity;
      const expectedDiscount = 20000;
      const deliveryFee = 10000;
      const expectedTotal = expectedSubtotal + deliveryFee - expectedDiscount;

      const order1Res = await fetch(`${BASE_URL}/api/orders/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurantId: product.restaurantId,
          items: [{ id: product.id, quantity, price: product.price }],
          customerName: 'Test Promo User',
          phoneNumber: testPhone,
          address: 'Tashkent, Chilonzor',
          paymentMethod: 'cash',
          promoCode: 'SALOM20',
          notes: 'Test order 1',
        }),
      });

      const order1Data = await order1Res.json();
      const order1 = order1Data.data || order1Data.order;

      if (order1Res.status === 201 && order1) {
        console.log(`PASS: Order 1 placed with SALOM20. Discount: ${order1.discountAmount} UZS, Total: ${order1.totalPrice} UZS.`);
        if (order1.discountAmount !== expectedDiscount || order1.totalPrice !== expectedTotal) {
          console.error(`FAIL: Price calculation mismatch! Expected total ${expectedTotal}, got ${order1.totalPrice}`);
          failures++;
        }
      } else {
        console.error('FAIL: Order 1 creation failed:', order1Data);
        failures++;
      }

      // 2. Validate endpoint should now report already used for this phone!
      const checkUsedRes = await fetch(`${BASE_URL}/api/promo/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: 'SALOM20',
          subtotal: 150000,
          customerPhone: testPhone,
        }),
      });
      const checkUsedData = await checkUsedRes.json();
      if (!checkUsedData.valid && checkUsedData.message === 'Ushbu promokod allaqachon ishlatilgan.') {
        console.log('PASS: /api/promo/validate confirms SALOM20 is already used for this customer.');
      } else {
        console.error('FAIL: /api/promo/validate failed to detect used promo:', checkUsedData);
        failures++;
      }

      // 3. Second order attempt with SALOM20 must be REJECTED by order creation API!
      const order2Res = await fetch(`${BASE_URL}/api/orders/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurantId: product.restaurantId,
          items: [{ id: product.id, quantity, price: product.price }],
          customerName: 'Test Promo User',
          phoneNumber: testPhone,
          address: 'Tashkent, Chilonzor',
          paymentMethod: 'cash',
          promoCode: 'SALOM20',
        }),
      });

      const order2Data = await order2Res.json();
      if (order2Res.status === 400 && order2Data.error === 'Ushbu promokod allaqachon ishlatilgan.') {
        console.log('PASS: Server transaction strictly prevented duplicate promo usage on order 2.');
      } else {
        console.error('FAIL: Server allowed duplicate promo code usage on order 2!', order2Data);
        failures++;
      }
    }

    // ----------------------------------------------------
    // TEST 4: Bug 4 - Animation Classes
    // ----------------------------------------------------
    console.log('\n[TEST 4] Testing Animation keyframes in CSS / Tailwind...');
    const tailwindConfig = require('../tailwind.config.js');
    if (
      tailwindConfig.theme?.extend?.keyframes?.float &&
      tailwindConfig.theme?.extend?.animation?.float &&
      tailwindConfig.theme?.extend?.animation?.['fade-in']
    ) {
      console.log('PASS: Tailwind float and fade-in animations correctly configured.');
    } else {
      console.error('FAIL: Animation keyframes missing from tailwind.config.js');
      failures++;
    }

  } catch (err) {
    console.error('Unexpected error during test suite:', err);
    failures++;
  } finally {
    await prisma.$disconnect();
    console.log('\n----------------------------------------------------');
    if (failures === 0) {
      console.log('ALL TESTS PASSED SUCCESSFULLY! (0 failures)');
      process.exit(0);
    } else {
      console.error(`TEST SUITE COMPLETED WITH ${failures} FAILURE(S)`);
      process.exit(1);
    }
  }
}

runTests();
