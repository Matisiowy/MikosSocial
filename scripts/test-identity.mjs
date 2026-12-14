import assert from 'node:assert/strict';
import {
  randomBytes,
  randomUUID,
  createHash,
} from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const base = process.env.TEST_API_URL;
const origin = 'https://social.mikrusmusic.pl';
const issuer = 'https://id.mikrusmusic.pl/realms/mikos';

if (
  process.env.ALLOW_INTEGRATION_TESTS !== '1' ||
  base !== 'http://127.0.0.1:3001/api/v1' ||
  process.env.REDIS_URL !== 'redis://127.0.0.1:6380' ||
  new URL(process.env.DATABASE_URL).pathname !== '/mikossocial_test'
) {
  throw new Error('Unsafe integration test environment');
}

let passed = 0;
let account;
let session;
let secondSession;
let linkedTicket;
let confirmationId;
let loginSession;

const subject = randomUUID();

function redis(...args) {
  return execFileSync(
    'redis-cli',
    ['-h', '127.0.0.1', '-p', '6380', '--raw', ...args],
    { encoding: 'utf8' },
  ).trim();
}

function hash(ticket) {
  return createHash('sha256')
    .update(ticket)
    .digest('hex');
}

function issueTicket(intent, identitySubject = subject, ttl = 120) {
  const ticket = randomBytes(32).toString('hex');

  const result = redis(
    'SET',
    `oidc:ticket:${hash(ticket)}`,
    JSON.stringify({
      issuer,
      subject: identitySubject,
      username: 'identity-test',
      displayName: 'Identity Test',
      intent,
    }),
    'EX',
    String(ttl),
    'NX',
  );

  assert.equal(result, 'OK');

  return ticket;
}

function linkIntent(s = session) {
  return {
    kind: 'link',
    userId: s.user.id,
    sessionId: s.sessionId,
  };
}

function linkCookie(ticket) {
  return `mikossocial_oidc_link=${ticket}`;
}

function loginCookie(ticket) {
  return `mikossocial_oidc_login=${ticket}`;
}

async function request(path, {
  method = 'POST',
  body,
  token,
  cookie,
  requestOrigin = origin,
} = {}) {
  const headers = {};

  if (requestOrigin) headers.Origin = requestOrigin;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined
      ? undefined
      : JSON.stringify(body),
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
  });

  const text = await response.text();

  let data;

  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }

  return {
    status: response.status,
    data,
    headers: response.headers,
    cookies: response.headers.getSetCookie(),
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

async function preview(ticket, s = session) {
  return request('/auth/oidc/link/pending', {
    method: 'GET',
    token: s.accessToken,
    cookie: linkCookie(ticket),
  });
}

async function confirm(ticket, id, options = {}) {
  return request('/auth/oidc/link/confirm', {
    token: session.accessToken,
    cookie: linkCookie(ticket),
    body: {
      password: account.password,
      confirmationId: id,
    },
    ...options,
  });
}

async function status(s = session) {
  return request('/auth/oidc/status', {
    method: 'GET',
    token: s.accessToken,
  });
}

await test('Isolated test API and Redis available', async () => {
  assert.equal(redis('PING'), 'PONG');

  const r = await request('/health', { method: 'GET' });
  assert.equal(r.status, 200);
});

await test('Create local integration account', async () => {
  const suffix = randomBytes(6).toString('hex');

  account = {
    username: `oidc_${suffix}`,
    email: `oidc_${suffix}@example.invalid`,
    displayName: 'OIDC Integration Test',
    password: randomBytes(24).toString('hex'),
  };

  const r = await request('/auth/register', {
    body: account,
  });

  assert.equal(r.status, 201);
  session = r.data;
});

await test('Identity status requires authentication', async () => {
  const r = await request('/auth/oidc/status', {
    method: 'GET',
  });

  assert.equal(r.status, 401);
});

await test('New account is not linked', async () => {
  const r = await status();

  assert.equal(r.status, 200);
  assert.equal(r.data.linked, false);
});

await test('Create independent local session', async () => {
  const r = await request('/auth/login', {
    body: {
      identifier: account.username,
      password: account.password,
    },
  });

  assert.equal(r.status, 200);
  secondSession = r.data;

  assert.notEqual(
    secondSession.sessionId,
    session.sessionId,
  );
});

await test('Reject missing identity ticket', async () => {
  const r = await request('/auth/oidc/link/pending', {
    method: 'GET',
    token: session.accessToken,
  });

  assert.equal(r.status, 401);
});

await test('Preview verified identity', async () => {
  linkedTicket = issueTicket(linkIntent());

  const r = await preview(linkedTicket);

  assert.equal(r.status, 200);
  assert.equal(r.data.subject, subject);
  assert.equal(r.data.username, 'identity-test');
  assert.equal(r.data.confirmationId, hash(linkedTicket));
  assert.equal(r.headers.get('cache-control'), 'no-store');

  confirmationId = r.data.confirmationId;
});

await test('Preview does not consume ticket', async () => {
  const r = await preview(linkedTicket);

  assert.equal(r.status, 200);
  assert.equal(r.data.confirmationId, confirmationId);
});

await test('Reject preview from another session', async () => {
  const r = await preview(linkedTicket, secondSession);

  assert.equal(r.status, 401);
});

await test('Reject login ticket at link endpoint', async () => {
  const ticket = issueTicket({ kind: 'login' });
  const r = await preview(ticket);

  assert.equal(r.status, 401);
});

await test('Reject expired ticket', async () => {
  const ticket = issueTicket(linkIntent(), subject, 1);

  await sleep(1500);

  const r = await preview(ticket);
  assert.equal(r.status, 401);
});

await test('Reject incorrect local password', async () => {
  const r = await confirm(linkedTicket, confirmationId, {
    body: {
      password: 'IncorrectPassword123',
      confirmationId,
    },
  });

  assert.equal(r.status, 401);
});

await test('Reject substituted confirmation ID', async () => {
  const r = await confirm(
    linkedTicket,
    randomBytes(32).toString('hex'),
  );

  assert.equal(r.status, 401);
});

await test('Reject untrusted Origin', async () => {
  const r = await confirm(linkedTicket, confirmationId, {
    requestOrigin: 'https://example.invalid',
  });

  assert.equal(r.status, 403);
});

await test('Rejected requests did not link account', async () => {
  const r = await status();

  assert.equal(r.status, 200);
  assert.equal(r.data.linked, false);
});

await test('Confirm verified identity', async () => {
  const r = await confirm(linkedTicket, confirmationId);

  assert.equal(r.status, 200);
  assert.equal(r.data.accountLinked, true);
});

await test('Identity persisted in PostgreSQL', async () => {
  const r = await status();

  assert.equal(r.status, 200);
  assert.equal(r.data.linked, true);
  assert.ok(r.data.linkedAt);
});

await test('Consumed ticket cannot be previewed', async () => {
  const r = await preview(linkedTicket);

  assert.equal(r.status, 401);
});

await test('Reject confirmation replay', async () => {
  const r = await confirm(linkedTicket, confirmationId);

  assert.equal(r.status, 401);
});

console.log('[WAIT] Resetting confirmation rate limit');
await sleep(65000);

await test('Reject identity already owned by another user', async () => {
  const suffix = randomBytes(6).toString('hex');

  const other = {
    username: `other_${suffix}`,
    email: `other_${suffix}@example.invalid`,
    displayName: 'Other Integration Account',
    password: randomBytes(24).toString('hex'),
  };

  const registration = await request('/auth/register', {
    body: other,
  });

  assert.equal(registration.status, 201);

  const s = registration.data;
  const ticket = issueTicket(linkIntent(s));

  const r = await confirm(ticket, hash(ticket), {
    token: s.accessToken,
    body: {
      password: other.password,
      confirmationId: hash(ticket),
    },
  });

  assert.equal(r.status, 409);

  const check = await status(s);
  assert.equal(check.data.linked, false);
});

await test('Reject exchange of a linking ticket', async () => {
  const ticket = issueTicket(linkIntent());

  const r = await request('/auth/web/oidc/exchange', {
    cookie: loginCookie(ticket),
  });

  assert.equal(r.status, 401);
});

await test('Reject unlinked identity login', async () => {
  const ticket = issueTicket(
    { kind: 'login' },
    randomUUID(),
  );

  const r = await request('/auth/web/oidc/exchange', {
    cookie: loginCookie(ticket),
  });

  assert.equal(r.status, 401);
});

await test('Exchange identity ticket for local session', async () => {
  const ticket = issueTicket({ kind: 'login' });

  const r = await request('/auth/web/oidc/exchange', {
    cookie: [
      loginCookie(ticket),
      `mikossocial_refresh=${session.refreshToken}`,
    ].join('; '),
  });

  assert.equal(r.status, 200);
  assert.equal(r.data.user.id, session.user.id);
  assert.notEqual(r.data.sessionId, session.sessionId);
  assert.equal('refreshToken' in r.data, false);

  loginSession = r;
});

await test('Identity login issues secure session cookies', async () => {
  const cookie = loginSession.cookies.find(
    c => c.startsWith('mikossocial_refresh='),
  );

  assert.ok(cookie);
  assert.match(cookie, /;\s*HttpOnly/i);
  assert.match(cookie, /;\s*Secure/i);
  assert.match(cookie, /;\s*SameSite=Strict/i);
  assert.match(cookie, /;\s*Path=\/api\/v1\/auth\/web/i);
});

await test('Previous session was revoked', async () => {
  const r = await request('/auth/me', {
    method: 'GET',
    token: session.accessToken,
  });

  assert.equal(r.status, 401);
});

await test('Identity access token authenticates account', async () => {
  const r = await request('/auth/me', {
    method: 'GET',
    token: loginSession.data.accessToken,
  });

  assert.equal(r.status, 200);
  assert.equal(r.data.id, session.user.id);
});

await test('Concurrent exchange permits one success', async () => {
  const ticket = issueTicket({ kind: 'login' });

  const results = await Promise.all([
    request('/auth/web/oidc/exchange', {
      cookie: loginCookie(ticket),
    }),
    request('/auth/web/oidc/exchange', {
      cookie: loginCookie(ticket),
    }),
  ]);

  assert.deepEqual(
    results.map(r => r.status).sort(),
    [200, 401],
  );
});

await test('Logout revokes identity session', async () => {
  const cookie = loginSession.cookies
    .filter(c =>
      c.startsWith('mikossocial_refresh=') ||
      c.startsWith('mikossocial_remember='),
    )
    .map(c => c.split(';')[0])
    .join('; ');

  const r = await request('/auth/web/logout', { cookie });

  assert.equal(r.status, 200);

  const me = await request('/auth/me', {
    method: 'GET',
    token: loginSession.data.accessToken,
  });

  assert.equal(me.status, 401);
});

console.log(`\n${passed}/28 identity integration tests passed`);
