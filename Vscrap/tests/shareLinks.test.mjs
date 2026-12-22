import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractSharedUrl, supportsShareUrl } from '../node_modules/.cache/share-tests/shareLinks.js';

test('recognizes platform links and user hosts without accepting lookalikes', () => {
  for (const url of [
    'https://youtu.be/abc?si=123', 'https://m.youtube.com/shorts/abc',
    'https://www.instagram.com/reel/abc/', 'https://www.facebook.com/share/r/token/',
    'https://fb.watch/token/', 'https://vm.tiktok.com/token/', 'https://x.com/user/status/42',
  ]) assert.equal(supportsShareUrl(url), true, url);
  assert.equal(supportsShareUrl('https://files.example.org/share', ['example.org']), true);
  for (const url of [
    'http://youtube.com/watch?v=test', 'https://notyoutube.com/watch',
    'https://instagram.com.example.org/reel/test', 'https://user@facebook.com/', 'invalid',
  ]) assert.equal(supportsShareUrl(url), false, url);
});

test('extracts a single shared URL and keeps query parameters intact', () => {
  const link = 'https://www.youtube.com/watch?v=abc&list=123';
  assert.equal(extractSharedUrl('Watch this! (' + link + ').'), link);
  assert.equal(extractSharedUrl('  ' + link + '!  '), link + '!');
  const multiple = link + ' https://fb.watch/test/';
  assert.equal(extractSharedUrl(multiple), multiple);
});
