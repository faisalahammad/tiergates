import type { ProxyLimitKey, TimeFormat } from 'manifest-shared';
import { fetchJson, fetchMutate } from './core.js';

/** Mirrors `InstanceSettings` in `packages/backend/src/admin/instance-settings.service.ts`. */
export interface InstanceSettings {
  signupEnabled: boolean;
  /** Days to keep recorded request and response bodies; null sets no window. */
  logRetentionDays: number | null;
  timeFormat: TimeFormat;
  /** Saved gateway limits; null uses `proxyLimitDefaults`. */
  concurrencyMax: number | null;
  rateMaxRequests: number | null;
  ipRateMaxRequests: number | null;
  /** Each limit when nothing is saved: the env var or the built-in default. */
  proxyLimitDefaults: Record<ProxyLimitKey, number>;
}

export function getAdminStatus(): Promise<{ isSuperAdmin: boolean }> {
  return fetchJson<{ isSuperAdmin: boolean }>('/admin/status', undefined, {
    cache: false,
    loginRedirect: false,
  });
}

export function getInstanceSettings(): Promise<InstanceSettings> {
  return fetchJson<InstanceSettings>('/admin/settings', undefined, { cache: false });
}

export function updateInstanceSettings(
  patch: Partial<InstanceSettings>,
): Promise<InstanceSettings> {
  return fetchMutate<InstanceSettings>('/admin/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
}
