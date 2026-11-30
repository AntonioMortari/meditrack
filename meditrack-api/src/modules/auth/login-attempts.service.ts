import { Injectable } from '@nestjs/common';

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_SECONDS = 15 * 60;

interface Entry {
  count: number;
  resetAt: number;
}

/**
 * Failed-login counter kept in process memory (fixed window per ip+email).
 * Resets on restart and is not shared between instances: fine for a single API
 * instance; move to a shared store if the API is ever scaled horizontally.
 */
@Injectable()
export class LoginAttemptsService {
  private readonly entries = new Map<string, Entry>();

  private key(ip: string, email: string) {
    return `${ip}:${email.toLowerCase()}`;
  }

  private current(key: string, now: number): Entry | undefined {
    const entry = this.entries.get(key);
    if (entry && entry.resetAt <= now) {
      this.entries.delete(key);
      return undefined;
    }
    return entry;
  }

  /** Seconds until the lock expires, or 0 when login is allowed. */
  retryAfter(ip: string, email: string, now = Date.now()): number {
    const entry = this.current(this.key(ip, email), now);
    if (!entry || entry.count < LOGIN_MAX_FAILURES) return 0;
    return Math.max(Math.ceil((entry.resetAt - now) / 1000), 1);
  }

  registerFailure(ip: string, email: string, now = Date.now()): void {
    this.prune(now);
    const key = this.key(ip, email);
    const entry = this.current(key, now);
    if (entry) entry.count += 1;
    else
      this.entries.set(key, {
        count: 1,
        resetAt: now + LOGIN_WINDOW_SECONDS * 1000,
      });
  }

  reset(ip: string, email: string): void {
    this.entries.delete(this.key(ip, email));
  }

  private prune(now: number) {
    if (this.entries.size < 1000) return;
    for (const [k, v] of this.entries)
      if (v.resetAt <= now) this.entries.delete(k);
  }
}
