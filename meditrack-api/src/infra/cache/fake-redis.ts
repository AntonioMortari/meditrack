import { CacheService } from './cache.service';

/**
 * Minimal in-memory stand-in for ioredis, used only by unit tests.
 */
export class FakeRedis {
  store = new Map<string, string>();
  ttls = new Map<string, number>();
  fail = false;

  private check() {
    if (this.fail) throw new Error('redis down');
  }
  async get(k: string) {
    this.check();
    return this.store.get(k) ?? null;
  }
  async set(k: string, v: string, _ex?: string, ttl?: number) {
    this.check();
    this.store.set(k, v);
    if (ttl) this.ttls.set(k, ttl);
    return 'OK';
  }
  async del(...keys: string[]) {
    this.check();
    let n = 0;
    for (const k of keys) if (this.store.delete(k)) n++;
    return n;
  }
  async exists(k: string) {
    this.check();
    return this.store.has(k) ? 1 : 0;
  }
  async incr(k: string) {
    this.check();
    const v = Number(this.store.get(k) ?? 0) + 1;
    this.store.set(k, String(v));
    return v;
  }
  async expire(k: string, ttl: number) {
    this.check();
    this.ttls.set(k, ttl);
    return 1;
  }
  async ttl(k: string) {
    this.check();
    return this.ttls.get(k) ?? -1;
  }
  async scan(_cursor: string, _m: string, pattern: string) {
    this.check();
    const prefix = pattern.replace(/\*$/, '');
    return ['0', [...this.store.keys()].filter((k) => k.startsWith(prefix))] as [string, string[]];
  }
}

export function makeCache(fake = new FakeRedis()) {
  return { fake, cache: new CacheService({ client: fake } as any) };
}
