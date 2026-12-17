const logger = require('../utils/logger');

const USE_REDIS = process.env.REDIS_URL && process.env.REDIS_URL !== 'redis://localhost:6379';

class MemoryStore {
  constructor() {
    this.store = new Map();
    this.queues = new Map();
    this.sets = new Map();
    logger.info('Using in-memory store');
  }

  async get(key) { return this.store.get(key) || null; }

  async set(key, value) { this.store.set(key, String(value)); return 'OK'; }

  async del(key) { this.store.delete(key); return 1; }

  async rpush(key, value) {
    if (!this.queues.has(key)) this.queues.set(key, []);
    this.queues.get(key).push(value);
    return this.queues.get(key).length;
  }

  async lpop(key) {
    const q = this.queues.get(key);
    return q && q.length ? q.shift() : null;
  }

  async llen(key) {
    const q = this.queues.get(key);
    return q ? q.length : 0;
  }

  async lrange(key, start, stop) {
    const q = this.queues.get(key);
    if (!q) return [];
    return q.slice(start, stop === -1 ? q.length : stop + 1);
  }

  async lrem(key, count, value) {
    const q = this.queues.get(key);
    if (!q) return 0;
    const idx = q.indexOf(value);
    if (idx !== -1) { q.splice(idx, 1); return 1; }
    return 0;
  }

  async sadd(key, value) {
    if (!this.sets.has(key)) this.sets.set(key, new Set());
    const set = this.sets.get(key);
    if (set.has(value)) return 0;
    set.add(value);
    return 1;
  }

  async srem(key, value) {
    const set = this.sets.get(key);
    if (!set) return 0;
    return set.delete(value) ? 1 : 0;
  }

  async scard(key) {
    const set = this.sets.get(key);
    return set ? set.size : 0;
  }
}

let client;

if (USE_REDIS) {
  try {
    const Redis = require('ioredis');
    client = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      retryStrategy: (t) => Math.min(t * 200, 2000),
      enableOfflineQueue: true,
    });
    client.on('error', (err) => logger.error('Redis error:', err.message));
    client.on('connect', () => logger.info('Connected to Redis'));
    logger.info('Redis configured');
  } catch (err) {
    logger.warn('Redis unavailable, using in-memory store');
    client = new MemoryStore();
  }
} else {
  client = new MemoryStore();
}

module.exports = client;
