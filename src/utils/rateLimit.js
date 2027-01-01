/**
 * Simple in-memory rate limit and cooldown helpers.
 */
export class CooldownMap {
  constructor(cooldownMs) { this.cooldownMs = cooldownMs; this.map = new Map(); }
  ready(key) { return Date.now() - (this.map.get(key) || 0) >= this.cooldownMs; }
  touch(key) { this.map.set(key, Date.now()); }
  remaining(key) {
    const left = this.cooldownMs - (Date.now() - (this.map.get(key) || 0));
    return left > 0 ? left : 0;
  }
  prune(maxAgeMs = this.cooldownMs * 10) {
    const cutoff = Date.now() - maxAgeMs;
    for (const [key, timestamp] of this.map) if (timestamp < cutoff) this.map.delete(key);
  }
}

export class SlidingWindowRateLimit {
  constructor(max, windowMs) { this.max = max; this.windowMs = windowMs; this.map = new Map(); }
  allow(key) {
    const now = Date.now();
    let timestamps = this.map.get(key);
    if (!timestamps) { timestamps = []; this.map.set(key, timestamps); }
    const cutoff = now - this.windowMs;
    while (timestamps.length && timestamps[0] < cutoff) timestamps.shift();
    if (timestamps.length >= this.max) return false;
    timestamps.push(now);
    return true;
  }
  prune() {
    const cutoff = Date.now() - this.windowMs;
    for (const [key, timestamps] of this.map) {
      while (timestamps.length && timestamps[0] < cutoff) timestamps.shift();
      if (!timestamps.length) this.map.delete(key);
    }
  }
}

/**
 * Reserve a slot before waking a queued task. This closes a race where a new
 * request could take a released slot before the queued task resumed.
 */
export class ConcurrentLimiter {
  constructor(max) {
    this.max = Math.max(1, Math.floor(Number(max) || 1));
    this.active = 0;
    this.queue = [];
  }
  async run(fn) {
    await this.acquire();
    try { return await fn(); }
    finally { this.release(); }
  }
  acquire() {
    if (this.active < this.max) {
      this.active += 1;
      return Promise.resolve();
    }
    return new Promise((resolve) => this.queue.push(resolve));
  }
  release() {
    const next = this.queue.shift();
    if (next) next(); // transfer the existing slot; active stays unchanged
    else this.active -= 1;
  }
}
