import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

const base = process.env.TEST_API_URL;

if (
  process.env.ALLOW_INTEGRATION_TESTS !== '1' ||
  !base ||
  !['127.0.0.1', 'localhost'].includes(new URL(base).hostname)
) {
  throw new Error('Local integration tests require explicit opt-in');
}

const origin = 'https://social.mikrusmusic.pl';
const suffix = randomBytes(6).toString('hex');

const account = {
  username: `web_${suffix}`,
  email: `web_${suffix}@example.invalid`,
  displayName: 'Browser Integration Test',
  password: randomBytes(24).toString('hex'),
};

let passed = 0;
let session;
let rotated;
let temporary;

async function request(path, {
  method = 'POST',
  body,
  cookie,
  token,
  requestOrigin = origin,
} = {}) {
  const headers = {};

  if (requestOrigin) headers.Origin = requestOrigin;
  if (cookie) headers.Cookie = cookie;
  if (token) headers.Authorization = `Bearer ${token}`;

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(
    `${base.replace(/\/$/, '')}${path}`,
    {
      method,
      headers,
      body: body === undefined
        ? undefined
        : JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    },
  );

  const cookies = response.headers.getSetCookie();

  return {
    status: response.status,
    data: await response.json(),
    headers: response.headers,
    cookies,
    cookie: cookies.map(c => c.split(';')[0]).join('; '),
  };
}

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`[PASS] ${name}`);
  } catch (error) {
    console.error(`[FAIL] ${name}`);
    throw error;
  }
}

await test('Browser registration', async () => {
  session = await request('/auth/web/register', {
    body: { ...account, remember: true },
  });

  assert.equal(session.status, 201);
  assert.equal(session.data.user.username, account.username);
  assert.ok(session.data.accessToken);
  assert.equal(session.cookies.length, 2);
});

await test('Refresh token is not exposed in JSON', async () => {
  assert.equal('refreshToken' in session.data, false);
});

await test('HttpOnly and SameSite cookie protection', async () => {
  for (const cookie of session.cookies) {
    assert.match(cookie, /;\s*HttpOnly/i);
    assert.match(cookie, /;\s*SameSite=Strict/i);
    assert.match(cookie, /;\s*Path=\/api\/v1\/auth\/web/i);
  }
});

await test('Persistent login has expiration', async () => {
  for (const cookie of session.cookies) {
    assert.match(cookie, /;\s*Max-Age=\d+/i);
    assert.match(cookie, /;\s*Expires=/i);
  }
});

await test('Authentication responses are not cached', async () => {
  assert.equal(session.headers.get('cache-control'), 'no-store');
});

await test('Reject missing Origin', async () => {
  const r = await request('/auth/web/refresh', {
    cookie: session.cookie,
    requestOrigin: null,
  });

  assert.equal(r.status, 403);
});

await test('Reject untrusted Origin', async () => {
  const r = await request('/auth/web/refresh', {
    cookie: session.cookie,
    requestOrigin: 'https://example.invalid',
  });

  assert.equal(r.status, 403);
});

await test('Reject missing session cookie', async () => {
  const r = await request('/auth/web/refresh');
  assert.equal(r.status, 401);
});

await test('Browser refresh rotates cookie', async () => {
  rotated = await request('/auth/web/refresh', {
    cookie: session.cookie,
  });

  assert.equal(rotated.status, 200);
  assert.equal(rotated.data.sessionId, session.data.sessionId);
  assert.notEqual(rotated.cookie, session.cookie);
  assert.equal('refreshToken' in rotated.data, false);
});

await test('Persistent session remains persistent', async () => {
  for (const cookie of rotated.cookies) {
    assert.match(cookie, /;\s*Max-Age=\d+/i);
  }
});

await test('Old cookie is rejected', async () => {
  const r = await request('/auth/web/refresh', {
    cookie: session.cookie,
  });

  assert.equal(r.status, 401);
});

await test('Access token authenticates account', async () => {
  const r = await request('/auth/me', {
    method: 'GET',
    token: rotated.data.accessToken,
  });

  assert.equal(r.status, 200);
  assert.equal(r.data.id, session.data.user.id);
});

await test('Browser logout clears cookies', async () => {
  const r = await request('/auth/web/logout', {
    cookie: rotated.cookie,
  });

  assert.equal(r.status, 200);
  assert.equal(r.data.success, true);
  assert.equal(r.cookies.length, 2);

  for (const cookie of r.cookies) {
    assert.match(cookie, /Expires=Thu, 01 Jan 1970/i);
  }
});

await test('Logged out refresh cookie is rejected', async () => {
  const r = await request('/auth/web/refresh', {
    cookie: rotated.cookie,
  });

  assert.equal(r.status, 401);
});

await test('Logged out access token is rejected', async () => {
  const r = await request('/auth/me', {
    method: 'GET',
    token: rotated.data.accessToken,
  });

  assert.equal(r.status, 401);
});

await test('Temporary browser login', async () => {
  temporary = await request('/auth/web/login', {
    body: {
      identifier: account.username,
      password: account.password,
      remember: false,
    },
  });

  assert.equal(temporary.status, 200);

  for (const cookie of temporary.cookies) {
    assert.doesNotMatch(cookie, /;\s*Max-Age=/i);
    assert.doesNotMatch(cookie, /;\s*Expires=/i);
  }
});

await test('Temporary session refresh stays temporary', async () => {
  const r = await request('/auth/web/refresh', {
    cookie: temporary.cookie,
  });

  assert.equal(r.status, 200);

  for (const cookie of r.cookies) {
    assert.doesNotMatch(cookie, /;\s*Max-Age=/i);
    assert.doesNotMatch(cookie, /;\s*Expires=/i);
  }

  temporary = r;
});

await test('Revoke temporary session', async () => {
  const r = await request('/auth/web/logout', {
    cookie: temporary.cookie,
  });

  assert.equal(r.status, 200);
});

console.log(`\n${passed}/18 browser authentication tests passed`);
console.log(`Test account: ${account.username}`);
