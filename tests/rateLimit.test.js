import test from 'node:test';
import assert from 'node:assert/strict';
import { ConcurrentLimiter } from '../src/utils/rateLimit.js';

test('ConcurrentLimiter does not exceed its configured concurrency under contention', async () => {
  const limiter = new ConcurrentLimiter(2);
  let active = 0;
  let peak = 0;
  await Promise.all(Array.from({ length: 40 }, (_, index) => limiter.run(async () => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, index % 3));
    active -= 1;
  })));
  assert.equal(peak, 2);
  assert.equal(active, 0);
  assert.equal(limiter.active, 0);
  assert.equal(limiter.queue.length, 0);
});
