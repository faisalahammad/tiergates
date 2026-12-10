import { Injectable, OnModuleDestroy, HttpStatus, Optional } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ManifestError } from '../../common/errors/manifest-error';
import { isSelfHosted } from '../../common/utils/detect-self-hosted';
import { optionalPositiveInteger } from '../../config/env.util';

const RATE_WINDOW_MS = 60_000;
const DEFAULT_RATE_MAX_REQUESTS = 1000;
const DEFAULT_IP_RATE_MAX_REQUESTS = 2000;
const MAX_RATE_ENTRIES = 50_000;
// One tenant's harnesses share this cap, and a streaming coding-agent call
// holds its slot for minutes, so a few agents with subagents passed 10 fast.
const DEFAULT_CONCURRENCY_MAX = 100;
const CLEANUP_INTERVAL_MS = 60_000;
/** How often saved Instance settings limits are re-read, on every replica. */
export const LIMITS_REFRESH_MS = 10_000;

export interface ProxyLimits {
  concurrencyMax: number;
  rateMaxRequests: number;
  ipRateMaxRequests: number;
}

/**
 * The limits used when the super admin saved none: the env var when it is a
 * plain positive integer, else the built-in default, so a typo in .env can
 * never disable a guardrail.
 */
export function proxyLimitDefaults(env: NodeJS.ProcessEnv = process.env): ProxyLimits {
  return {
    concurrencyMax:
      optionalPositiveInteger(env.MANIFEST_CONCURRENCY_MAX) ?? DEFAULT_CONCURRENCY_MAX,
    rateMaxRequests:
      optionalPositiveInteger(env.MANIFEST_RATE_MAX_REQUESTS) ?? DEFAULT_RATE_MAX_REQUESTS,
    ipRateMaxRequests:
      optionalPositiveInteger(env.MANIFEST_IP_RATE_MAX_REQUESTS) ?? DEFAULT_IP_RATE_MAX_REQUESTS,
  };
}

interface RateEntry {
  count: number;
  windowStart: number;
}

interface SavedLimitsRow {
  proxy_concurrency_max: number | null;
  proxy_rate_max_requests: number | null;
  proxy_ip_rate_max_requests: number | null;
}

@Injectable()
export class ProxyRateLimiter implements OnModuleDestroy {
  private readonly rates = new Map<string, RateEntry>();
  private readonly ipRates = new Map<string, RateEntry>();
  private readonly concurrency = new Map<string, number>();
  private readonly defaults = proxyLimitDefaults();
  private limits: ProxyLimits = { ...this.defaults };
  private readonly cleanupTimer: ReturnType<typeof setInterval>;
  private readonly refreshTimer?: ReturnType<typeof setInterval>;
  // One read at a time, so an older read can never overwrite a newer one.
  private refreshing = false;

  constructor(@Optional() private readonly dataSource?: DataSource) {
    this.cleanupTimer = setInterval(() => this.evictExpired(), CLEANUP_INTERVAL_MS);
    if (typeof this.cleanupTimer === 'object' && 'unref' in this.cleanupTimer) {
      this.cleanupTimer.unref();
    }
    // Only self-hosted installs have a super admin who can save limits.
    if (dataSource && isSelfHosted()) {
      this.refreshTimer = setInterval(() => void this.refreshLimits(), LIMITS_REFRESH_MS);
      if (typeof this.refreshTimer === 'object' && 'unref' in this.refreshTimer) {
        this.refreshTimer.unref();
      }
      void this.refreshLimits();
    }
  }

  onModuleDestroy(): void {
    clearInterval(this.cleanupTimer);
    if (this.refreshTimer) clearInterval(this.refreshTimer);
  }

  /** The limits in force right now. */
  currentLimits(): ProxyLimits {
    return { ...this.limits };
  }

  /** Re-reads the limits saved in Instance settings; NULL falls back to the defaults. */
  async refreshLimits(): Promise<void> {
    if (this.refreshing) return;
    this.refreshing = true;
    try {
      const rows = (await this.dataSource!.query(
        `SELECT "proxy_concurrency_max", "proxy_rate_max_requests", "proxy_ip_rate_max_requests" FROM "install_metadata" WHERE "id" = 'singleton'`,
      )) as SavedLimitsRow[];
      const row = rows[0];
      this.limits = {
        concurrencyMax: row?.proxy_concurrency_max ?? this.defaults.concurrencyMax,
        rateMaxRequests: row?.proxy_rate_max_requests ?? this.defaults.rateMaxRequests,
        ipRateMaxRequests: row?.proxy_ip_rate_max_requests ?? this.defaults.ipRateMaxRequests,
      };
    } catch {
      // Keep the last known limits: the columns may not be migrated yet at boot.
    } finally {
      this.refreshing = false;
    }
  }

  /**
   * Check if the tenant is over the rate limit and increment the counter.
   * All requests count toward the limit (both successful and failed).
   */
  checkLimit(tenantId: string): void {
    const now = Date.now();
    let entry = this.rates.get(tenantId);

    if (!entry || now - entry.windowStart >= RATE_WINDOW_MS) {
      entry = { count: 0, windowStart: now };
    }

    if (entry.count >= this.limits.rateMaxRequests) {
      throw new ManifestError('M201', HttpStatus.TOO_MANY_REQUESTS);
    }

    entry.count++;
    // LRU touch: delete-then-set re-inserts at tail of insertion order so
    // evictLruIfNeeded() drops genuinely-stale entries instead of arbitrary
    // long-lived ones during overflow.
    this.rates.delete(tenantId);
    this.rates.set(tenantId, entry);
    this.evictLruIfNeeded();
  }

  /**
   * Check if the IP is over the per-IP rate limit and increment the counter.
   * This catches abuse even when many requests share a single tenantId (e.g. dev).
   */
  checkIpLimit(ip: string): void {
    const now = Date.now();
    let entry = this.ipRates.get(ip);

    if (!entry || now - entry.windowStart >= RATE_WINDOW_MS) {
      entry = { count: 0, windowStart: now };
    }

    if (entry.count >= this.limits.ipRateMaxRequests) {
      throw new ManifestError('M202', HttpStatus.TOO_MANY_REQUESTS);
    }

    entry.count++;
    // LRU touch — see checkLimit().
    this.ipRates.delete(ip);
    this.ipRates.set(ip, entry);
    this.evictIpLruIfNeeded();
  }

  acquireSlot(tenantId: string): void {
    const current = this.concurrency.get(tenantId) ?? 0;
    if (current >= this.limits.concurrencyMax) {
      throw new ManifestError('M203', HttpStatus.TOO_MANY_REQUESTS);
    }
    this.concurrency.set(tenantId, current + 1);
  }

  releaseSlot(tenantId: string): void {
    const current = this.concurrency.get(tenantId) ?? 0;
    if (current <= 1) {
      this.concurrency.delete(tenantId);
    } else {
      this.concurrency.set(tenantId, current - 1);
    }
  }

  private evictExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.rates) {
      if (now - entry.windowStart >= RATE_WINDOW_MS) {
        this.rates.delete(key);
      }
    }
    for (const [key, entry] of this.ipRates) {
      if (now - entry.windowStart >= RATE_WINDOW_MS) {
        this.ipRates.delete(key);
      }
    }
  }

  private evictLruIfNeeded(): void {
    while (this.rates.size > MAX_RATE_ENTRIES) {
      const oldest = this.rates.keys().next().value as string;
      this.rates.delete(oldest);
    }
  }

  private evictIpLruIfNeeded(): void {
    while (this.ipRates.size > MAX_RATE_ENTRIES) {
      const oldest = this.ipRates.keys().next().value as string;
      this.ipRates.delete(oldest);
    }
  }
}
