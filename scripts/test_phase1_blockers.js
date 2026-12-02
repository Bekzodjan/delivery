const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const path = require('path');

const prisma = new PrismaClient();
const BASE_URL = 'http://localhost:3000';
const DEV_SESSION_SECRET = process.env.SESSION_SECRET || 'foodly_super_secure_session_secret_2026_dev';

function signSession(payload, secret = DEV_SESSION_SECRET) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${signature}`;
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function runIsolatedEsm(envOverrides, script) {
  const childEnv = { ...process.env, ...envOverrides };
  for (const [k, v] of Object.entries(envOverrides)) {
    if (v === undefined) {
      delete childEnv[k];
    }
  }
  return execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    env: childEnv,
    encoding: 'utf8',
  }).trim();
}

async function testProductionSessionSecret() {
  console.log('\n[1] Testing SESSION_SECRET enforcement (sign & verify) in production mode...');
  const authModuleUrl = 'file:///' + path.resolve('src/lib/auth.js').replace(/\\/g, '/');

  // A. Missing SESSION_SECRET in production must fail safely for BOTH signSession and verifySessionToken
  const missingResult = runIsolatedEsm(
    { NODE_ENV: 'production', SESSION_SECRET: undefined },
    `import { signSession, verifySessionToken } from '${authModuleUrl}';
     const out = [];
     try { signSession({ userId: 'test' }); out.push('SIGN_UNEXPECTED'); } catch (e) { out.push('SIGN_CAUGHT:' + e.message); }
     try { verifySessionToken('abc.def'); out.push('VERIFY_UNEXPECTED'); } catch (e) { out.push('VERIFY_CAUGHT:' + e.message); }
     console.log(out.join('|'));`
  );
  assert(
    missingResult.includes('SIGN_CAUGHT:Server configuration error: SESSION_SECRET') &&
      missingResult.includes('VERIFY_CAUGHT:Server configuration error: SESSION_SECRET'),
    `Expected both sign and verify to reject missing SESSION_SECRET, got: ${missingResult}`
  );
  console.log('✓ PASS: Missing SESSION_SECRET in production rejected by both signSession and verifySessionToken');

  // B. Short SESSION_SECRET in production rejected without leaking secret
  const weakSecret = 'short_secret_123';
  const weakResult = runIsolatedEsm(
    { NODE_ENV: 'production', SESSION_SECRET: weakSecret },
    `import { signSession, verifySessionToken } from '${authModuleUrl}';
     const out = [];
     try { signSession({ userId: 'test' }); out.push('SIGN_UNEXPECTED'); } catch (e) { out.push('SIGN_CAUGHT:' + e.message); }
     try { verifySessionToken('abc.def'); out.push('VERIFY_UNEXPECTED'); } catch (e) { out.push('VERIFY_CAUGHT:' + e.message); }
     console.log(out.join('|'));`
  );
  assert(
    weakResult.includes('SIGN_CAUGHT:Server configuration error: SESSION_SECRET') &&
      weakResult.includes('VERIFY_CAUGHT:Server configuration error: SESSION_SECRET') &&
      !weakResult.includes(weakSecret),
    `Expected short secret rejection without leaking secret, got: ${weakResult}`
  );
  console.log('✓ PASS: Short SESSION_SECRET in production rejected by sign & verify without leaking value');

  // C. Dev fallback secret rejected in production
  const devFallbackResult = runIsolatedEsm(
    { NODE_ENV: 'production', SESSION_SECRET: 'foodly_super_secure_session_secret_2026_dev' },
    `import { signSession, verifySessionToken } from '${authModuleUrl}';
     const out = [];
     try { signSession({ userId: 'test' }); out.push('SIGN_UNEXPECTED'); } catch (e) { out.push('SIGN_CAUGHT:' + e.message); }
     try { verifySessionToken('abc.def'); out.push('VERIFY_UNEXPECTED'); } catch (e) { out.push('VERIFY_CAUGHT:' + e.message); }
     console.log(out.join('|'));`
  );
  assert(
    devFallbackResult.includes('SIGN_CAUGHT:Server configuration error: SESSION_SECRET') &&
      devFallbackResult.includes('VERIFY_CAUGHT:Server configuration error: SESSION_SECRET'),
    `Expected dev fallback rejection in prod, got: ${devFallbackResult}`
  );
  console.log('✓ PASS: Dev fallback SESSION_SECRET rejected by sign & verify in production');

  // D. Valid 64-char SESSION_SECRET in production succeeds for sign + verify
  const strongSecret = crypto.randomBytes(32).toString('hex');
  const validResult = runIsolatedEsm(
    { NODE_ENV: 'production', SESSION_SECRET: strongSecret },
    `import { signSession, verifySessionToken } from '${authModuleUrl}';
     const tok = signSession({ userId: 'prod-user-1', exp: Math.floor(Date.now()/1000) + 3600 });
     const decoded = verifySessionToken(tok);
     console.log(decoded && decoded.userId === 'prod-user-1' ? 'VALID_OK' : 'INVALID');`
  );
  assert(validResult === 'VALID_OK', `Expected VALID_OK with strong secret, got: ${validResult}`);
  console.log('✓ PASS: Strong SESSION_SECRET works properly in production mode');
}

async function testProductionRateLimitFailClosed() {
  console.log('\n[2] Testing Production Rate Limiter Fail-Closed & Header-Spoofing Protection...');
  const rlModuleUrl = 'file:///' + path.resolve('src/lib/rateLimit.js').replace(/\\/g, '/');

  // A. Missing Upstash config in production MUST fail closed with 503 (never fallback to memory)
  const missingUpstashResult = runIsolatedEsm(
    {
      NODE_ENV: 'production',
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
    },
    `import { applyRateLimit } from '${rlModuleUrl}';
     let status = null, body = null;
     const res = {
       setHeader() {},
       status(s) { status = s; return { json(b) { body = b; } }; }
     };
     const req = { headers: {}, socket: { remoteAddress: '203.0.113.5' } };
     const out = await applyRateLimit(req, res, { name: 'test', limit: 10, windowMs: 60000 });
     console.log(JSON.stringify({ allowed: out.allowed, status, body }));`
  );
  const parsedMissing = JSON.parse(missingUpstashResult);
  assert(
    parsedMissing.allowed === false && parsedMissing.status === 503,
    `Expected fail-closed 503 when Upstash missing in prod, got: ${missingUpstashResult}`
  );
  const missingLower = JSON.stringify(parsedMissing.body).toLowerCase();
  assert(!missingLower.includes('upstash') && !missingLower.includes('redis'), 'Internal details leaked in 503 response');
  console.log('✓ PASS: Missing Upstash config in production fails closed with HTTP 503 (no silent memory fallback)');

  // B. Non-HTTPS Upstash URL in production MUST fail closed with 503
  const httpUpstashResult = runIsolatedEsm(
    {
      NODE_ENV: 'production',
      UPSTASH_REDIS_REST_URL: 'http://insecure.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'dummy-token',
    },
    `import { applyRateLimit } from '${rlModuleUrl}';
     let status = null;
     const res = {
       setHeader() {},
       status(s) { status = s; return { json() {} }; }
     };
     const req = { headers: {}, socket: { remoteAddress: '203.0.113.6' } };
     const out = await applyRateLimit(req, res, { name: 'test', limit: 10, windowMs: 60000 });
     console.log(JSON.stringify({ allowed: out.allowed, status }));`
  );
  const parsedHttp = JSON.parse(httpUpstashResult);
  assert(
    parsedHttp.allowed === false && parsedHttp.status === 503,
    `Expected fail-closed 503 for non-HTTPS Upstash URL in prod, got: ${httpUpstashResult}`
  );
  console.log('✓ PASS: Non-HTTPS Upstash URL in production rejected and fails closed (HTTP 503)');

  // C. Upstash runtime network/server error in production MUST fail closed with 503
  const errorUpstashResult = runIsolatedEsm(
    {
      NODE_ENV: 'production',
      UPSTASH_REDIS_REST_URL: 'https://127.0.0.1:1',
      UPSTASH_REDIS_REST_TOKEN: 'dummy-token',
    },
    `import { applyRateLimit } from '${rlModuleUrl}';
     let status = null;
     const res = {
       setHeader() {},
       status(s) { status = s; return { json() {} }; }
     };
     const req = { headers: {}, socket: { remoteAddress: '203.0.113.7' } };
     const out = await applyRateLimit(req, res, { name: 'test', limit: 10, windowMs: 60000 });
     console.log(JSON.stringify({ allowed: out.allowed, status }));`
  );
  const parsedErr = JSON.parse(errorUpstashResult);
  assert(
    parsedErr.allowed === false && parsedErr.status === 503,
    `Expected fail-closed 503 on Upstash connection failure in prod, got: ${errorUpstashResult}`
  );
  console.log('✓ PASS: Upstash connection error in production fails closed with HTTP 503');

  // D. Header spoofing cannot manipulate getClientIp when not on Vercel, and on Vercel rejects invalid strings
  const ipSpoofResult = runIsolatedEsm(
    { NODE_ENV: 'production', VERCEL: undefined },
    `import { getClientIp } from '${rlModuleUrl}';
     const req = {
       headers: {
         'x-forwarded-for': '8.8.8.8',
         'x-real-ip': '9.9.9.9',
         'x-vercel-forwarded-for': '1.1.1.1'
       },
       socket: { remoteAddress: '::ffff:192.0.2.44' }
     };
     console.log(getClientIp(req));`
  );
  assert(ipSpoofResult === '192.0.2.44', `Expected socket IP 192.0.2.44 ignoring spoofed headers, got: ${ipSpoofResult}`);

  const vercelIpResult = runIsolatedEsm(
    { NODE_ENV: 'production', VERCEL: '1' },
    `import { getClientIp } from '${rlModuleUrl}';
     const req1 = {
       headers: { 'x-vercel-forwarded-for': '198.51.100.77, 10.0.0.1', 'x-forwarded-for': '8.8.8.8' },
       socket: { remoteAddress: '127.0.0.1' }
     };
     const req2 = {
       headers: { 'x-vercel-forwarded-for': 'evil:key:injection', 'x-real-ip': '203.0.113.99' },
       socket: { remoteAddress: '127.0.0.1' }
     };
     console.log(getClientIp(req1) + '|' + getClientIp(req2));`
  );
  assert(vercelIpResult === '198.51.100.77|203.0.113.99', `Unexpected Vercel IP parsing: ${vercelIpResult}`);
  console.log('✓ PASS: Client IP extraction resists header spoofing and key injection');
}

async function testSuperAdminRestaurants() {
  console.log('\n[3] Testing Super Admin Restaurant Management & Role Isolation...');

  const suffix = Date.now().toString(36);
  const createdIds = {
    superAdminId: null,
    ordinaryUserId: null,
    ownerCandidateId: null,
    restaurantId: null,
  };

  try {
    const superAdmin = await prisma.user.create({
      data: {
        email: `phase1.superadmin.${suffix}@foodly.test`,
        phone: `+99899${String(Date.now()).slice(-7)}`,
        globalRole: 'SUPER_ADMIN',
        isActive: true,
      },
    });
    createdIds.superAdminId = superAdmin.id;

    const ordinaryUser = await prisma.user.create({
      data: {
        email: `phase1.user.${suffix}@foodly.test`,
        phone: `+99898${String(Date.now()).slice(-7)}`,
        globalRole: 'USER',
        isActive: true,
      },
    });
    createdIds.ordinaryUserId = ordinaryUser.id;

    const ownerCandidate = await prisma.user.create({
      data: {
        email: `phase1.owner.${suffix}@foodly.test`,
        phone: `+99897${String(Date.now()).slice(-7)}`,
        globalRole: 'USER',
        isActive: true,
      },
    });
    createdIds.ownerCandidateId = ownerCandidate.id;

    const staffMembership = await prisma.restaurantMembership.findFirst({
      where: { isActive: true, user: { globalRole: 'USER', isActive: true } },
      include: { user: true },
    });
    assert(Boolean(staffMembership), 'Expected at least one active restaurant staff user in DB');

    const superAdminCookie = `foodly_session=${signSession({ userId: superAdmin.id })}`;
    const ordinaryCookie = `foodly_session=${signSession({ userId: ordinaryUser.id })}`;
    const staffCookie = `foodly_session=${signSession({ userId: staffMembership.user.id })}`;

    const slug = `phase1-rest-${suffix}`;
    const validPayload = {
      name: `Phase 1 Test Kitchen ${suffix}`,
      slug,
      cuisine: 'Milliy taomlar',
      address: 'Chilonzor 5-mavze, 12-uy',
      phone: '+998 71 200 99 88',
      deliveryFee: 12000,
      deliveryTime: '20–30 daq',
      ownerEmail: ordinaryUser.email,
    };

    // A. Unauthenticated blocked on GET, POST, PATCH (401)
    for (const method of ['GET', 'POST', 'PATCH']) {
      const res = await fetch(`${BASE_URL}/api/admin/restaurants`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        ...(method !== 'GET' ? { body: JSON.stringify(validPayload) } : {}),
      });
      assert(res.status === 401, `Expected 401 for unauth ${method}, got ${res.status}`);
    }
    console.log('✓ PASS: Unauthenticated GET/POST/PATCH requests blocked with 401');

    // B. Ordinary user blocked on GET, POST, PATCH (403)
    for (const method of ['GET', 'POST', 'PATCH']) {
      const res = await fetch(`${BASE_URL}/api/admin/restaurants`, {
        method,
        headers: { 'Content-Type': 'application/json', Cookie: ordinaryCookie },
        ...(method !== 'GET' ? { body: JSON.stringify(validPayload) } : {}),
      });
      assert(res.status === 403, `Expected 403 for ordinary user ${method}, got ${res.status}`);
    }
    console.log('✓ PASS: Ordinary users blocked on GET/POST/PATCH (403)');

    // C. Restaurant staff blocked on GET, POST, PATCH (including assign_owner) (403)
    const staffGetRes = await fetch(`${BASE_URL}/api/admin/restaurants`, {
      headers: { Cookie: staffCookie },
    });
    assert(staffGetRes.status === 403, `Expected 403 for staff GET, got ${staffGetRes.status}`);

    const staffPostRes = await fetch(`${BASE_URL}/api/admin/restaurants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify(validPayload),
    });
    assert(staffPostRes.status === 403, `Expected 403 for staff POST, got ${staffPostRes.status}`);

    const staffAssignRes = await fetch(`${BASE_URL}/api/admin/restaurants`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify({
        action: 'assign_owner',
        restaurantId: staffMembership.restaurantId,
        ownerUserId: ownerCandidate.id,
      }),
    });
    assert(staffAssignRes.status === 403, `Expected 403 for staff assign_owner, got ${staffAssignRes.status}`);
    console.log('✓ PASS: Restaurant staff blocked from viewing, creating restaurants, or assigning owners (403)');

    // D. Validation checks: negative deliveryFee & javascript: image URL rejected (400)
    const invalidFeeRes = await fetch(`${BASE_URL}/api/admin/restaurants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: superAdminCookie },
      body: JSON.stringify({ ...validPayload, deliveryFee: -500 }),
    });
    assert(invalidFeeRes.status === 400, `Expected 400 for negative deliveryFee, got ${invalidFeeRes.status}`);

    const invalidImgRes = await fetch(`${BASE_URL}/api/admin/restaurants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: superAdminCookie },
      body: JSON.stringify({ ...validPayload, image: 'javascript:alert(1)' }),
    });
    assert(invalidImgRes.status === 400, `Expected 400 for unsafe image URL, got ${invalidImgRes.status}`);
    console.log('✓ PASS: Invalid restaurant payload and unsafe image URL rejected with 400');

    // E. SUPER_ADMIN creates restaurant (201)
    const createRes = await fetch(`${BASE_URL}/api/admin/restaurants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: superAdminCookie },
      body: JSON.stringify(validPayload),
    });
    const createJson = await createRes.json();
    assert(createRes.status === 201 && createJson.restaurant?.id, `Expected 201, got ${createRes.status}: ${JSON.stringify(createJson)}`);
    createdIds.restaurantId = createJson.restaurant.id;
    assert(createJson.restaurant.slug === slug, 'Slug mismatch');
    console.log(`✓ PASS: SUPER_ADMIN created restaurant (${createJson.restaurant.id}, /${slug})`);

    // F. Duplicate slug rejected (409)
    const dupRes = await fetch(`${BASE_URL}/api/admin/restaurants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: superAdminCookie },
      body: JSON.stringify(validPayload),
    });
    assert(dupRes.status === 409, `Expected 409 for duplicate slug, got ${dupRes.status}`);
    console.log('✓ PASS: Duplicate slug properly rejected with 409 Conflict');

    // G. SUPER_ADMIN edits basic restaurant info (200)
    const editRes = await fetch(`${BASE_URL}/api/admin/restaurants`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: superAdminCookie },
      body: JSON.stringify({
        id: createdIds.restaurantId,
        name: `Updated Test Kitchen ${suffix}`,
        deliveryFee: 15000,
        deliveryTime: '30–40 daq',
      }),
    });
    const editJson = await editRes.json();
    assert(editRes.status === 200 && editJson.restaurant.deliveryFee === 15000, `Edit failed: ${editRes.status}`);
    console.log('✓ PASS: SUPER_ADMIN edited basic restaurant info');

    // H. SUPER_ADMIN assigns existing user as OWNER (200)
    const assignRes = await fetch(`${BASE_URL}/api/admin/restaurants`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: superAdminCookie },
      body: JSON.stringify({
        action: 'assign_owner',
        restaurantId: createdIds.restaurantId,
        ownerUserId: ownerCandidate.id,
      }),
    });
    const assignJson = await assignRes.json();
    assert(assignRes.status === 200 && assignJson.membership?.role === 'OWNER', `Assign owner failed: ${assignRes.status}`);

    const refreshedOwner = await prisma.user.findUnique({ where: { id: ownerCandidate.id } });
    assert(refreshedOwner.globalRole === 'USER', 'Owner user must remain globalRole=USER');
    console.log('✓ PASS: SUPER_ADMIN assigned existing user as OWNER without role escalation');

    // I. Prevent duplicate membership (409)
    const dupAssignRes = await fetch(`${BASE_URL}/api/admin/restaurants`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: superAdminCookie },
      body: JSON.stringify({
        action: 'assign_owner',
        restaurantId: createdIds.restaurantId,
        ownerUserId: ownerCandidate.id,
      }),
    });
    assert(dupAssignRes.status === 409, `Expected 409 for duplicate OWNER assignment, got ${dupAssignRes.status}`);
    const membershipCount = await prisma.restaurantMembership.count({
      where: { restaurantId: createdIds.restaurantId, userId: ownerCandidate.id },
    });
    assert(membershipCount === 1, `Expected 1 membership row, got ${membershipCount}`);
    console.log('✓ PASS: Duplicate OWNER membership prevented (409 Conflict, 1 DB row)');

    // J. SUPER_ADMIN views restaurants list (200)
    const listRes = await fetch(`${BASE_URL}/api/admin/restaurants`, {
      headers: { Cookie: superAdminCookie },
    });
    const listJson = await listRes.json();
    assert(listRes.status === 200 && listJson.restaurants.some((r) => r.id === createdIds.restaurantId), 'Created restaurant missing from GET list');
    console.log('✓ PASS: SUPER_ADMIN can view existing restaurants and memberships');
  } finally {
    if (createdIds.restaurantId) {
      await prisma.restaurant.delete({ where: { id: createdIds.restaurantId } }).catch(() => {});
    }
    for (const uid of [createdIds.superAdminId, createdIds.ordinaryUserId, createdIds.ownerCandidateId]) {
      if (uid) {
        await prisma.user.delete({ where: { id: uid } }).catch(() => {});
      }
    }
    console.log('✓ CLEANUP: Removed synthetic test restaurant, membership, and users');
  }
}

async function testPaymentSafety() {
  console.log('\n[4] Testing Backend Checkout Payment Safety (Cash on Delivery Only)...');

  const product = await prisma.product.findFirst({ where: { isAvailable: true, isDeleted: false } });
  assert(Boolean(product), 'Need an active product for payment test');

  const basePayload = {
    customerName: 'Payment Safety Test',
    phoneNumber: '+998901119988',
    address: 'Toshkent, Test ko‘chasi 1',
    items: [{ id: product.id, name: product.name, price: product.price, quantity: 1 }],
  };

  let createdOrderId = null;
  try {
    for (const blockedMethod of ['payme', 'click', 'card', 'PAYME', 'CLICK', 'CARD', '']) {
      const res = await fetch(`${BASE_URL}/api/orders/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...basePayload, paymentMethod: blockedMethod }),
      });
      assert(res.status === 400, `Expected 400 for unsupported paymentMethod="${blockedMethod}", got ${res.status}`);
    }
    console.log('✓ PASS: Unsupported payment methods (payme, click, card, empty) independently rejected by backend (400)');

    // Verify attempting to inject paymentStatus: 'PAID' with 'cash' still creates UNPAID CASH order
    const cashRes = await fetch(`${BASE_URL}/api/orders/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        paymentMethod: 'cash',
        paymentStatus: 'PAID',
      }),
    });
    const cashJson = await cashRes.json();
    assert(cashRes.status === 201, `Expected 201 for valid cash order, got ${cashRes.status}: ${JSON.stringify(cashJson)}`);
    createdOrderId = cashJson.data.id;
    assert(cashJson.data.paymentMethod === 'CASH', `Expected paymentMethod=CASH, got ${cashJson.data.paymentMethod}`);
    assert(cashJson.data.paymentStatus === 'UNPAID', `Expected paymentStatus=UNPAID, got ${cashJson.data.paymentStatus}`);
    console.log(`✓ PASS: Cash order created (${cashJson.data.orderNumber}) with paymentStatus strictly enforced as UNPAID`);
  } finally {
    if (createdOrderId) {
      await prisma.order.delete({ where: { id: createdOrderId } }).catch(() => {});
      console.log('✓ CLEANUP: Removed synthetic payment safety test order');
    }
  }
}

async function testRateLimitingHttp() {
  console.log('\n[5] Testing Live HTTP Rate Limiting (429) & Header Spoof Resistance...');

  // A. sign-in (limit 15/15m) -> exceed limit from socket IP, then attempt spoofed headers
  let signIn429 = null;
  for (let i = 1; i <= 20; i++) {
    const res = await fetch(`${BASE_URL}/api/auth/sign-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: 'nonexistent@foodly.test', password: 'wrong' }),
    });
    if (res.status === 429) {
      signIn429 = { status: res.status, retryAfter: res.headers.get('retry-after'), body: await res.json() };
      break;
    }
    assert(res.status === 401, `sign-in req #${i} expected 401 or 429, got ${res.status}`);
  }
  assert(signIn429 && signIn429.status === 429, 'Expected 429 on POST /api/auth/sign-in');
  assert(Number(signIn429.retryAfter) > 0, 'Missing Retry-After header on 429');
  const lowerSignInErr = JSON.stringify(signIn429.body).toLowerCase();
  assert(!lowerSignInErr.includes('redis') && !lowerSignInErr.includes('upstash') && !lowerSignInErr.includes('memory'), 'Rate limit leaked internal details');

  // Verify spoofing forwarding headers does NOT bypass the active 429 limit
  const spoofedRes = await fetch(`${BASE_URL}/api/auth/sign-in`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': '203.0.113.250',
      'x-real-ip': '203.0.113.251',
      'x-vercel-forwarded-for': '203.0.113.252',
    },
    body: JSON.stringify({ login: 'nonexistent@foodly.test', password: 'wrong' }),
  });
  assert(spoofedRes.status === 429, `Spoofed headers bypassed rate limit! Got ${spoofedRes.status}`);
  console.log('✓ PASS: POST /api/auth/sign-in enforces 429 and blocks header-spoofing bypasses');

  // B. sign-up (limit 10/15m)
  let signUpHit429 = false;
  for (let i = 1; i <= 15; i++) {
    const res = await fetch(`${BASE_URL}/api/auth/sign-up`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'A', phone: '1', password: '1' }),
    });
    if (res.status === 429) {
      signUpHit429 = true;
      break;
    }
    assert(res.status === 400, `sign-up req #${i} expected 400 or 429, got ${res.status}`);
  }
  assert(signUpHit429, 'Expected 429 on POST /api/auth/sign-up');
  console.log('✓ PASS: POST /api/auth/sign-up enforces HTTP 429');

  // C. orders/create (limit 20/10m) — fast 400 validation payloads, zero DB writes
  let orderHit429 = false;
  for (let i = 1; i <= 25; i++) {
    const res = await fetch(`${BASE_URL}/api/orders/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (res.status === 429) {
      orderHit429 = true;
      break;
    }
    assert(res.status === 400, `orders/create req #${i} expected 400 or 429, got ${res.status}`);
  }
  assert(orderHit429, 'Expected 429 on POST /api/orders/create');
  console.log('✓ PASS: POST /api/orders/create enforces HTTP 429');
}

async function testSecurityHeaders() {
  console.log('\n[6] Testing Security Headers on HTTP response...');
  const res = await fetch(`${BASE_URL}/`);
  assert(res.headers.get('x-content-type-options') === 'nosniff', 'Missing X-Content-Type-Options: nosniff');
  assert(res.headers.get('referrer-policy') === 'strict-origin-when-cross-origin', 'Missing Referrer-Policy');
  assert(res.headers.get('x-frame-options') === 'DENY', 'Missing X-Frame-Options: DENY');
  console.log('✓ PASS: Security headers verified (X-Content-Type-Options, Referrer-Policy, X-Frame-Options)');
}

async function main() {
  console.log('=== Starting Phase 1 Production MVP Blockers Verification Suite ===');
  await testProductionSessionSecret();
  await testProductionRateLimitFailClosed();
  await testSuperAdminRestaurants();
  await testPaymentSafety();
  await testRateLimitingHttp();
  await testSecurityHeaders();
  console.log('\n=== ALL PHASE 1 PRODUCTION BLOCKER TESTS PASSED SUCCESSFULLY ===');
}

main()
  .catch((err) => {
    console.error('\nPHASE 1 TEST SUITE FAILED:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
