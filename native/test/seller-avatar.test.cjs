const test = require('node:test');
const assert = require('node:assert/strict');
const { sellerAvatarObjectPath, validateSellerAvatar, isSellerAvatarPath, MAX_AVATAR_BYTES } = require('../lib/seller-avatar');

const user = '123e4567-e89b-12d3-a456-426614174000';

test('creates a user-scoped object path for supported image types', () => {
  assert.equal(sellerAvatarObjectPath(user, 'image/jpeg', 123), user + '/123.jpg');
  assert.equal(sellerAvatarObjectPath(user, 'image/png', 123), user + '/123.png');
  assert.equal(sellerAvatarObjectPath(user, 'image/webp', 123), user + '/123.webp');
});

test('rejects invalid user IDs, MIME types and timestamps', () => {
  assert.equal(sellerAvatarObjectPath('other/path', 'image/jpeg', 123), null);
  assert.equal(sellerAvatarObjectPath(user, 'image/svg+xml', 123), null);
  assert.equal(sellerAvatarObjectPath(user, 'image/jpeg', -1), null);
  assert.equal(sellerAvatarObjectPath(user, 'image/jpeg', 1.5), null);
});

test('validates upload URI, MIME type and size', () => {
  assert.equal(validateSellerAvatar({uri:'file://avatar.jpg',mimeType:'image/jpeg',fileSize:1024},user,123).ok, true);
  assert.equal(validateSellerAvatar(null,user,123).ok, false);
  assert.equal(validateSellerAvatar({uri:'file://x.svg',mimeType:'image/svg+xml',fileSize:100},user,123).ok, false);
  assert.equal(validateSellerAvatar({uri:'file://x.jpg',mimeType:'image/jpeg',fileSize:0},user,123).ok, false);
  assert.equal(validateSellerAvatar({uri:'file://x.jpg',mimeType:'image/jpeg',fileSize:MAX_AVATAR_BYTES+1},user,123).ok, false);
});

test('profile avatar path must belong to the exact seller account', () => {
  assert.equal(isSellerAvatarPath(user+'/123.jpg',user), true);
  assert.equal(isSellerAvatarPath(user+'/123.svg',user), false);
  assert.equal(isSellerAvatarPath('another-user/123.jpg',user), false);
  assert.equal(isSellerAvatarPath(user+'/../123.jpg',user), false);
  assert.equal(isSellerAvatarPath(user+'/123.jpg/extra',user), false);
});
