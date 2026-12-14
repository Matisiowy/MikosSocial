import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

const base = process.env.TEST_API_URL;
const allowed = process.env.ALLOW_INTEGRATION_TESTS;

if (!base || allowed !== '1') {
  throw new Error('Integration tests require explicit opt-in');
}

const url = new URL(base);

if (!['127.0.0.1', 'localhost'].includes(url.hostname)) {
  throw new Error('Only local test environments are allowed');
}

const suffix = randomBytes(6).toString('hex');

const account = {
  username: `test_${suffix}`,
  email: `test_${suffix}@example.invalid`,
  displayName: 'Integration Test',
  password: randomBytes(24).toString('hex'),
};

let passed = 0;
let registered;
let loggedIn;
let refreshed;

async function request(method, path, body, token) {
  const headers = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(
    `${base.replace(/\/$/, '')}${path}`,
    {
      method,
      headers,
      body: body === undefined
        ? undefined
        : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    },
  );

  return {
    status: response.status,
    data: await response.json(),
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

await test('Health endpoint', async () => {
  const r = await request('GET', '/health');
  assert.equal(r.status, 200);
  assert.equal(r.data.status, 'ok');
});

await test('Reject unauthenticated account request', async () => {
  const r = await request('GET', '/auth/me');
  assert.equal(r.status, 401);
});

await test('Reject invalid registration', async () => {
  const r = await request('POST', '/auth/register', {
    ...account,
    password: 'short',
  });
  assert.equal(r.status, 400);
});

await test('Register account and profile', async () => {
  const r = await request('POST', '/auth/register', account);
  assert.equal(r.status, 201);
  assert.equal(r.data.user.username, account.username);
  assert.equal(r.data.user.email, account.email);
  assert.equal(r.data.user.profile.displayName, account.displayName);
  assert.equal(r.data.user.role, 'USER');
  assert.equal(r.data.expiresIn, 900);
  assert.ok(r.data.accessToken);
  assert.match(r.data.refreshToken, /^[a-f0-9]{128}$/);
  registered = r.data;
});

await test('Password hash is not exposed', async () => {
  assert.equal('passwordHash' in registered.user, false);
});

await test('Reject duplicate registration', async () => {
  const r = await request('POST', '/auth/register', account);
  assert.equal(r.status, 409);
});

await test('Authenticated account endpoint', async () => {
  const r = await request(
    'GET', '/auth/me', undefined, registered.accessToken,
  );
  assert.equal(r.status, 200);
  assert.equal(r.data.id, registered.user.id);
  assert.equal('passwordHash' in r.data, false);
});

await test('Reject incorrect password', async () => {
  const r = await request('POST', '/auth/login', {
    identifier: account.username,
    password: 'IncorrectPassword123',
  });
  assert.equal(r.status, 401);
});

await test('Login using username', async () => {
  const r = await request('POST', '/auth/login', {
    identifier: account.username,
    password: account.password,
    deviceName: 'Integration Test',
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.id, registered.user.id);
  assert.notEqual(r.data.sessionId, registered.sessionId);
  loggedIn = r.data;
});

await test('Login using email', async () => {
  const r = await request('POST', '/auth/login', {
    identifier: account.email,
    password: account.password,
  });
  assert.equal(r.status, 200);

  const logout = await request(
    'POST', '/auth/logout', undefined, r.data.accessToken,
  );
  assert.equal(logout.status, 200);
});

await test('Refresh token rotation', async () => {
  const r = await request('POST', '/auth/refresh', {
    refreshToken: loggedIn.refreshToken,
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.sessionId, loggedIn.sessionId);
  assert.notEqual(r.data.refreshToken, loggedIn.refreshToken);
  refreshed = r.data;
});

await test('Reject previously used refresh token', async () => {
  const r = await request('POST', '/auth/refresh', {
    refreshToken: loggedIn.refreshToken,
  });
  assert.equal(r.status, 401);
});

await test('Refreshed access token works', async () => {
  const r = await request(
    'GET', '/auth/me', undefined, refreshed.accessToken,
  );
  assert.equal(r.status, 200);
});

await test('Reject malformed access token', async () => {
  const r = await request(
    'GET', '/auth/me', undefined, 'invalid.jwt.token',
  );
  assert.equal(r.status, 401);
});

await test('Logout revokes session', async () => {
  const r = await request(
    'POST', '/auth/logout', undefined, refreshed.accessToken,
  );
  assert.equal(r.status, 200);
  assert.equal(r.data.success, true);
});

await test('Reject access token after logout', async () => {
  const r = await request(
    'GET', '/auth/me', undefined, refreshed.accessToken,
  );
  assert.equal(r.status, 401);
});

await test('Reject refresh token after logout', async () => {
  const r = await request('POST', '/auth/refresh', {
    refreshToken: refreshed.refreshToken,
  });
  assert.equal(r.status, 401);
});

await test('Independent session remains active', async () => {
  const r = await request(
    'GET', '/auth/me', undefined, registered.accessToken,
  );
  assert.equal(r.status, 200);
});

await test('Concurrent refresh permits only one rotation', async () => {
  const results = await Promise.all([
    request('POST', '/auth/refresh', {
      refreshToken: registered.refreshToken,
    }),
    request('POST', '/auth/refresh', {
      refreshToken: registered.refreshToken,
    }),
  ]);

  assert.deepEqual(
    results.map(r => r.status).sort(),
    [200, 401],
  );

  registered = results.find(r => r.status === 200).data;
});

await test('Revoke remaining session', async () => {
  const r = await request(
    'POST', '/auth/logout', undefined, registered.accessToken,
  );
  assert.equal(r.status, 200);
});

console.log(`\n${passed}/20 authentication tests passed`);
console.log(`Test account: ${account.username}`);
