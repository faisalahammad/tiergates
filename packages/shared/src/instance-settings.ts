/**
 * How many days a self-hosted install keeps recorded request and response
 * bodies. `null` (the default) sets no window. Request rows are always kept.
 */
export const LOG_RETENTION_DAY_OPTIONS = [1, 7, 15, 30, 60, 90] as const;

export type LogRetentionDays = (typeof LOG_RETENTION_DAY_OPTIONS)[number];

/** Clock used for every time of day the dashboard prints. */
export const TIME_FORMAT_OPTIONS = ['24h', '12h'] as const;

export type TimeFormat = (typeof TIME_FORMAT_OPTIONS)[number];

export function isLogRetentionDays(value: unknown): value is LogRetentionDays {
  return (LOG_RETENTION_DAY_OPTIONS as readonly unknown[]).includes(value);
}

/**
 * Accepted range for each gateway limit a super admin can save. The upper
 * bounds stop a typo (an extra zero or two) from switching a guardrail off.
 */
export const PROXY_LIMIT_BOUNDS = {
  concurrencyMax: { min: 1, max: 10_000 },
  rateMaxRequests: { min: 1, max: 1_000_000 },
  ipRateMaxRequests: { min: 1, max: 1_000_000 },
} as const;

export type ProxyLimitKey = keyof typeof PROXY_LIMIT_BOUNDS;
