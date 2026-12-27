/**
 * Simple in-memory rate limit and cooldown helpers.
 */

export class CooldownMap {
  constructor(cooldownMs) {
    this.cooldownMs = cooldownMs;
    this.map = new Map();
  }

  ready(key) {
    const last = this.map.get(key) || 0;
    return Date.now() - last >= this.cooldownMs;
  }

  touch(key) {
    this.map.set(key, Date.now());
  }

  remaining(key) {
    const last = this.map.get(key) || 0;
    const left = this.cooldownMs - (Date.now() - last);
    return left > 0 ? left : 0;
  }

  prune(maxAgeMs = this.cooldownMs * 10) {
    const cutoff = Date.now() - maxAgeMs;
    for (const [k, t] of this.map) {
      if (t < cutoff) this.map.delete(k);
    }
  }
}

export class SlidingWindowRateLimit {
  constructor(max, windowMs) {
    this.max = max;
    this.windowMs = windowMs;
    this.map = new Map();
  }

  allow(key) {
    const now = Date.now();
    let arr = this.map.get(key);
    if (!arr) {
      arr = [];
      this.map.set(key, arr);
    }
    const cutoff = now - this.windowMs;
    while (arr.length && arr[0] < cutoff) arr.shift();
    if (arr.length >= this.max) return false;
    arr.push(now);
    return true;
  }

  prune() {
    const cutoff = Date.now() - this.windowMs;
    for (const [k, arr] of this.map) {
      while (arr.length && arr[0] < cutoff) arr.shift();
      if (!arr.length) this.map.delete(k);
    }
  }
}

export class ConcurrentLimiter {
  constructor(max) {
    this.max = Math.max(1, max);
    this.active = 0;
    this.queue = [];
  }

  async run(fn) {
    if (this.active >= this.max) {
      await new Promise((resolve) => this.queue.push(resolve));
    }
    this.active++;
    try {
      return await fn();
    } finally {
      this.active--;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}
