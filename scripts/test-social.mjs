import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

const BASE = process.env.TEST_API_URL;

if (
  process.env.ALLOW_INTEGRATION_TESTS !== '1' ||
  BASE !== 'http://127.0.0.1:3001/api/v1' ||
  new URL(process.env.DATABASE_URL).pathname !== '/mikossocial_test' ||
  new URL(process.env.DATABASE_URL).hostname !== '127.0.0.1'
) {
  throw new Error('Unsafe integration test environment');
}

let passed = 0;

async function request(method, path, token, body, expected = 200) {
  const headers = {};

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });

  const text = await response.text();

  assert.equal(
    response.status,
    expected,
    `${method} ${path}: expected ${expected}, got ${response.status}`,
  );

  return text ? JSON.parse(text) : null;
}

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`PASS ${passed}: ${name}`);
  } catch (error) {
    console.error(`FAIL: ${name}`);
    throw error;
  }
}

const suffix = randomBytes(5).toString('hex');

async function register(label) {
  const username = `social_${label}_${suffix}`;

  const result = await request(
    'POST',
    '/auth/register',
    null,
    {
      username,
      email: `${username}@example.test`,
      displayName: `Social Test ${label}`,
      password: randomBytes(24).toString('hex'),
    },
    201,
  );

  assert.ok(result.accessToken);
  assert.ok(result.user.id);

  return {
    id: result.user.id,
    token: result.accessToken,
  };
}

const a = await register('a');
const b = await register('b');
const c = await register('c');

let publicPost;
let privatePost;
let friendsPost;
let secondPost;
let comment;
let reply;

await test('Anonymous feed access rejected', async () => {
  await request('GET', '/posts/feed', null, undefined, 401);
});

await test('Create public post', async () => {
  publicPost = await request(
    'POST', '/posts', a.token,
    { content: 'Public integration post', visibility: 'PUBLIC' },
    201,
  );

  assert.equal(publicPost.authorId, a.id);
  assert.equal(publicPost.visibility, 'PUBLIC');
  assert.equal(publicPost._count.comments, 0);
  assert.equal(publicPost._count.reactions, 0);
});

await test('Author credentials are not exposed', async () => {
  assert.equal(publicPost.author.email, undefined);
  assert.equal(publicPost.author.passwordHash, undefined);
});

await test('Create private post', async () => {
  privatePost = await request(
    'POST', '/posts', a.token,
    { content: 'Private integration post', visibility: 'PRIVATE' },
    201,
  );
});

await test('Create friends-only post', async () => {
  friendsPost = await request(
    'POST', '/posts', a.token,
    { content: 'Friends integration post', visibility: 'FRIENDS' },
    201,
  );
});

await test('Reject whitespace-only post', async () => {
  await request(
    'POST', '/posts', a.token,
    { content: '   \n\t  ' }, 400,
  );
});

await test('Reject oversized post', async () => {
  await request(
    'POST', '/posts', a.token,
    { content: 'x'.repeat(10001) }, 400,
  );
});

await test('Other user can read public post', async () => {
  const post = await request(
    'GET', `/posts/${publicPost.id}`, b.token,
  );
  assert.equal(post.id, publicPost.id);
});

await test('Other user cannot read private post', async () => {
  await request(
    'GET', `/posts/${privatePost.id}`, b.token,
    undefined, 404,
  );
});

await test('Friends-only access fails closed', async () => {
  await request(
    'GET', `/posts/${friendsPost.id}`, b.token,
    undefined, 404,
  );
});

await test('Owner can read private post', async () => {
  await request('GET', `/posts/${privatePost.id}`, a.token);
});

await test('Feed excludes private and friends-only posts', async () => {
  const feed = await request(
    'GET', '/posts/feed?limit=50', b.token,
  );

  const ids = feed.items.map(post => post.id);

  assert.ok(ids.includes(publicPost.id));
  assert.ok(!ids.includes(privatePost.id));
  assert.ok(!ids.includes(friendsPost.id));
});

await test('Owner can edit post', async () => {
  const post = await request(
    'PATCH', `/posts/${publicPost.id}`, a.token,
    { content: 'Edited integration post' },
  );

  assert.equal(post.content, 'Edited integration post');
  assert.ok(post.editedAt);
});

await test('Other user cannot edit post', async () => {
  await request(
    'PATCH', `/posts/${publicPost.id}`, b.token,
    { content: 'Unauthorized edit' }, 404,
  );
});

await test('Other user cannot delete post', async () => {
  await request(
    'DELETE', `/posts/${publicPost.id}`, b.token,
    undefined, 404,
  );
});

await test('Reject malformed cursor', async () => {
  await request(
    'GET', '/posts/feed?cursor=invalid', a.token,
    undefined, 400,
  );
});

await test('Cursor pagination has no duplicate items', async () => {
  const first = await request(
    'GET', '/posts/feed?limit=1', a.token,
  );

  assert.equal(first.items.length, 1);
  assert.equal(first.hasMore, true);
  assert.ok(first.nextCursor);

  const next = await request(
    'GET',
    `/posts/feed?limit=1&cursor=${encodeURIComponent(first.nextCursor)}`,
    a.token,
  );

  assert.equal(next.items.length, 1);
  assert.notEqual(first.items[0].id, next.items[0].id);
});

await test('Create comment', async () => {
  comment = await request(
    'POST', `/posts/${publicPost.id}/comments`, b.token,
    { content: 'First integration comment' }, 201,
  );

  assert.equal(comment.authorId, b.id);
  assert.equal(comment.parentId, null);
});

await test('Create reply', async () => {
  reply = await request(
    'POST', `/posts/${publicPost.id}/comments`, c.token,
    {
      content: 'Integration reply',
      parentId: comment.id,
    },
    201,
  );

  assert.equal(reply.parentId, comment.id);
});

await test('Reject nested reply', async () => {
  await request(
    'POST', `/posts/${publicPost.id}/comments`, a.token,
    { content: 'Too deep', parentId: reply.id },
    400,
  );
});

await test('List root comments', async () => {
  const result = await request(
    'GET', `/posts/${publicPost.id}/comments`, a.token,
  );

  assert.ok(result.items.some(x => x.id === comment.id));
  assert.ok(!result.items.some(x => x.id === reply.id));
});

await test('List replies', async () => {
  const result = await request(
    'GET',
    `/posts/${publicPost.id}/comments/${comment.id}/replies`,
    a.token,
  );

  assert.ok(result.items.some(x => x.id === reply.id));
});

await test('Reject comment on private post', async () => {
  await request(
    'POST', `/posts/${privatePost.id}/comments`, b.token,
    { content: 'Forbidden comment' }, 404,
  );
});

await test('Reject cross-post reply', async () => {
  secondPost = await request(
    'POST', '/posts', c.token,
    { content: 'Another public post' }, 201,
  );

  await request(
    'POST', `/posts/${secondPost.id}/comments`, c.token,
    { content: 'Invalid parent', parentId: comment.id },
    404,
  );
});

await test('Owner can edit comment', async () => {
  const result = await request(
    'PATCH', `/comments/${comment.id}`, b.token,
    { content: 'Edited comment' },
  );

  assert.equal(result.content, 'Edited comment');
  assert.ok(result.editedAt);
});

await test('Other user cannot edit comment', async () => {
  await request(
    'PATCH', `/comments/${comment.id}`, a.token,
    { content: 'Unauthorized edit' }, 404,
  );
});

await test('Other user cannot delete comment', async () => {
  await request(
    'DELETE', `/comments/${comment.id}`, a.token,
    undefined, 404,
  );
});

await test('Add reaction', async () => {
  const reaction = await request(
    'PUT', `/posts/${publicPost.id}/reaction`, b.token,
    { type: 'LIKE' },
  );

  assert.equal(reaction.type, 'LIKE');
});

await test('Change reaction without creating duplicate', async () => {
  await request(
    'PUT', `/posts/${publicPost.id}/reaction`, b.token,
    { type: 'LOVE' },
  );

  const post = await request(
    'GET', `/posts/${publicPost.id}`, b.token,
  );

  assert.equal(post._count.reactions, 1);
  assert.equal(post.reactions[0].type, 'LOVE');
});

await test('Second user adds reaction', async () => {
  await request(
    'PUT', `/posts/${publicPost.id}/reaction`, c.token,
    { type: 'HAHA' },
  );

  const post = await request(
    'GET', `/posts/${publicPost.id}`, a.token,
  );

  assert.equal(post._count.reactions, 2);
  assert.equal(post._count.comments, 2);
  assert.equal(post.reactions.length, 0);
});

await test('Reject invalid reaction', async () => {
  await request(
    'PUT', `/posts/${publicPost.id}/reaction`, b.token,
    { type: 'INVALID' }, 400,
  );
});

await test('Reject reaction on private post', async () => {
  await request(
    'PUT', `/posts/${privatePost.id}/reaction`, b.token,
    { type: 'LIKE' }, 404,
  );
});

await test('Remove reaction', async () => {
  await request(
    'DELETE', `/posts/${publicPost.id}/reaction`, b.token,
  );

  const post = await request(
    'GET', `/posts/${publicPost.id}`, b.token,
  );

  assert.equal(post._count.reactions, 1);
  assert.equal(post.reactions.length, 0);
});

await test('Removing reaction is idempotent', async () => {
  await request(
    'DELETE', `/posts/${publicPost.id}/reaction`, b.token,
  );
});

await test('Delete parent comment', async () => {
  await request(
    'DELETE', `/comments/${comment.id}`, b.token,
  );

  const post = await request(
    'GET', `/posts/${publicPost.id}`, a.token,
  );

  assert.equal(post._count.comments, 0);
});

await test('Deleted parent replies are inaccessible', async () => {
  await request(
    'GET',
    `/posts/${publicPost.id}/comments/${comment.id}/replies`,
    a.token, undefined, 404,
  );
});

await test('Visibility changes take effect immediately', async () => {
  await request(
    'PATCH', `/posts/${publicPost.id}`, a.token,
    { visibility: 'PRIVATE' },
  );

  await request(
    'GET', `/posts/${publicPost.id}`, b.token,
    undefined, 404,
  );

  await request(
    'GET', `/posts/${publicPost.id}/comments`, b.token,
    undefined, 404,
  );
});

await test('Owner deletes post', async () => {
  await request(
    'DELETE', `/posts/${publicPost.id}`, a.token,
  );

  await request(
    'GET', `/posts/${publicPost.id}`, a.token,
    undefined, 404,
  );
});

await test('Deleted post rejects interactions', async () => {
  await request(
    'POST', `/posts/${publicPost.id}/comments`, b.token,
    { content: 'Deleted post comment' }, 404,
  );

  await request(
    'PUT', `/posts/${publicPost.id}/reaction`, b.token,
    { type: 'LIKE' }, 404,
  );
});

await test('Deleted post is excluded from feed', async () => {
  const feed = await request(
    'GET', '/posts/feed?limit=50', a.token,
  );

  assert.ok(!feed.items.some(x => x.id === publicPost.id));
});

console.log(`\nSOCIAL INTEGRATION: ${passed}/${passed} PASSED`);
