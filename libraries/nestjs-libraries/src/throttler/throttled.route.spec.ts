import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isThrottled } from './throttled.route';

test('creating posts through the public API counts against the hour', () => {
  assert.equal(isThrottled('POST', '/api/public/v1/posts'), true);
  assert.equal(isThrottled('POST', '/public/v1/posts'), true);
  assert.equal(isThrottled('POST', '/auth/login'), true);
  assert.equal(isThrottled('POST', '/clipping/apply'), true);
});

test('marking a post as posted and reading are not throttled', () => {
  assert.equal(isThrottled('POST', '/public/v1/posts/abc123/posted'), false);
  assert.equal(isThrottled('POST', '/api/public/v1/posts/abc123/posted?x=1'), false);
  assert.equal(isThrottled('DELETE', '/public/v1/posts/abc123/posted'), false);
  assert.equal(isThrottled('GET', '/public/v1/posts'), false);
});
