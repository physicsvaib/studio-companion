export interface RateLimitOptions {
  maxRequests: number;
  windowMs: number;
  maxConcurrent?: number;
}

export interface RateLimitStats {
  active: number;
  recentCount: number;
  maxRequests: number;
  windowMs: number;
}

export class RateLimiter {
  private timestamps: number[] = [];
  private active = 0;

  constructor(private readonly opts: RateLimitOptions) {}

  private prune(now: number): void {
    const cutoff = now - this.opts.windowMs;
    while (this.timestamps.length > 0 && this.timestamps[0] <= cutoff) {
      this.timestamps.shift();
    }
  }

  tryAcquire(): boolean {
    const now = Date.now();
    this.prune(now);
    const maxConc = this.opts.maxConcurrent ?? Number.MAX_SAFE_INTEGER;
    if (this.active >= maxConc) return false;
    if (this.timestamps.length >= this.opts.maxRequests) return false;
    this.timestamps.push(now);
    this.active++;
    return true;
  }

  async acquire(signal?: AbortSignal): Promise<() => void> {
    while (!this.tryAcquire()) {
      if (signal?.aborted) throw new Error('Rate limit wait aborted.');
      await new Promise((r) => setTimeout(r, 50));
    }
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.active = Math.max(0, this.active - 1);
    };
  }

  getStats(): RateLimitStats {
    this.prune(Date.now());
    return {
      active: this.active,
      recentCount: this.timestamps.length,
      maxRequests: this.opts.maxRequests,
      windowMs: this.opts.windowMs,
    };
  }
}

export const llmRateLimiter = new RateLimiter({ maxRequests: 60, windowMs: 60_000, maxConcurrent: 4 });
export const toolRateLimiter = new RateLimiter({ maxRequests: 120, windowMs: 60_000, maxConcurrent: 6 });
