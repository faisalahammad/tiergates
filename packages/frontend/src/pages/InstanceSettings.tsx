import { createResource, createSignal, For, Show, type Component } from 'solid-js';
import { Title } from '@solidjs/meta';
import {
  LOG_RETENTION_DAY_OPTIONS,
  PROXY_LIMIT_BOUNDS,
  type ProxyLimitKey,
  type TimeFormat,
} from 'manifest-shared';
import {
  getInstanceSettings,
  updateInstanceSettings,
  type InstanceSettings as Settings,
} from '../services/api/admin.js';
import { resetSetupStatus } from '../services/setup-status.js';
import { setTimeFormat } from '../services/time-format.js';
import { toast } from '../services/toast-store.js';

const FOREVER = 'forever';

interface LimitField {
  key: ProxyLimitKey;
  code: string;
  title: string;
  desc: string;
}

const LIMIT_FIELDS: LimitField[] = [
  {
    key: 'concurrencyMax',
    code: 'M203',
    title: 'Requests in flight at once',
    desc: 'Shared by every harness of one account. A streaming coding-agent call holds its slot until it ends, often for minutes, so count several slots for each agent you run at the same time, more if it uses subagents.',
  },
  {
    key: 'rateMaxRequests',
    code: 'M201',
    title: 'Requests per minute, per account',
    desc: 'Every request counts, including failed ones and fallbacks.',
  },
  {
    key: 'ipRateMaxRequests',
    code: 'M202',
    title: 'Requests per minute, per IP address',
    desc: 'Catches one machine flooding the gateway, even across accounts.',
  },
];

/** Why the typed limit cannot be saved, or null when it can. */
function limitError(key: ProxyLimitKey, value: number | null): string | null {
  if (value === null) return null;
  const { min, max } = PROXY_LIMIT_BOUNDS[key];
  if (!Number.isInteger(value) || value < min || value > max) {
    return `Use a whole number from ${min} to ${max.toLocaleString('en-US')}.`;
  }
  return null;
}

function retentionLabel(days: number | null): string {
  if (days === null) return 'Keep forever';
  return days === 1 ? '1 day' : `${days} days`;
}

/**
 * Instance-wide settings of a self-hosted install. Only the super admin (the
 * first user who signed up) can load them; the backend refuses everyone else.
 */
const InstanceSettings: Component = () => {
  const [settings, { mutate }] = createResource(getInstanceSettings);
  const [draft, setDraft] = createSignal<Partial<Settings>>({});
  const [saving, setSaving] = createSignal(false);

  const ready = () => !settings.loading && !settings.error && settings() !== undefined;
  const busy = () => saving() || !ready();
  /** What the form shows: the saved settings with the unsaved edits on top. */
  const form = (): Settings | undefined => (ready() ? { ...settings()!, ...draft() } : undefined);

  /** The edits that differ from what is saved. */
  const changes = (): Partial<Settings> => {
    if (!ready()) return {};
    const saved = settings()!;
    return Object.fromEntries(
      Object.entries(draft()).filter(([key, value]) => saved[key as keyof Settings] !== value),
    );
  };
  const dirty = () => Object.keys(changes()).length > 0;
  const invalid = () => LIMIT_FIELDS.some((f) => limitError(f.key, form()?.[f.key] ?? null));

  /** The limits being raised above what they are now. */
  const raisedLimits = () => {
    if (!ready()) return [];
    const saved = settings()!;
    const current = (key: ProxyLimitKey) => saved[key] ?? saved.proxyLimitDefaults[key];
    return LIMIT_FIELDS.filter((f) => {
      const next = changes()[f.key];
      if (next === undefined) return false;
      // Clearing a field goes back to the default, which can be higher.
      return (next ?? saved.proxyLimitDefaults[f.key]) > current(f.key);
    });
  };

  /** The new, shorter retention window when saving would delete recorded logs. */
  const shorterRetention = () => {
    const next = changes().logRetentionDays;
    if (next === undefined || next === null) return null;
    const current = settings()!.logRetentionDays;
    return current === null || next < current ? next : null;
  };

  const edit = (patch: Partial<Settings>) => setDraft((d) => ({ ...d, ...patch }));

  const save = async (event: Event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const saved = await updateInstanceSettings(changes());
      mutate(saved);
      setDraft({});
      setTimeFormat(saved.timeFormat);
      resetSetupStatus();
      toast.success('Settings saved');
    } catch {
      // fetchMutate already shows the backend error.
    } finally {
      setSaving(false);
    }
  };

  return (
    <div class="container--sm">
      <Title>Instance settings - TierGates</Title>
      <div class="page-header">
        <div>
          <h1 class="page-header__title">Instance settings</h1>
          <p class="page-header__subtitle">
            Settings for this whole TierGates install. Only the super admin can see this page.
          </p>
        </div>
      </div>

      <Show when={settings.error}>
        <div class="panel">
          <div class="panel__title">Not available</div>
          <p class="integration-panel__desc" style="margin-bottom: 0;">
            Only the super admin of a self-hosted TierGates install can manage instance settings.
            The super admin is the first person who signed up.
          </p>
        </div>
      </Show>

      <Show when={!settings.error}>
        <form onSubmit={save}>
          <h2 class="settings-section__title">Sign-up</h2>
          <div class="settings-card">
            <div class="settings-card__row">
              <div class="settings-card__label">
                <span class="settings-card__label-title">Allow new sign-ups</span>
                <span class="settings-card__label-desc">
                  When off, nobody new can create an account, with email or with a Google, GitHub or
                  Discord login. People who already have an account can still sign in.
                </span>
              </div>
              <div class="settings-card__control settings-card__control--end">
                <button
                  type="button"
                  role="switch"
                  aria-checked={form()?.signupEnabled ?? false}
                  aria-label="Allow new sign-ups"
                  class="settings-switch"
                  classList={{ 'settings-switch--on': form()?.signupEnabled ?? false }}
                  disabled={busy()}
                  onClick={() => edit({ signupEnabled: !form()!.signupEnabled })}
                >
                  <span class="settings-switch__track">
                    <span class="settings-switch__thumb" />
                  </span>
                </button>
              </div>
            </div>
          </div>

          <h2 class="settings-section__title">Log retention</h2>
          <div class="settings-card">
            <div class="settings-card__row">
              <div class="settings-card__label">
                <label class="settings-card__label-title" for="log-retention-select">
                  Keep request logs for
                </label>
                <span class="settings-card__label-desc">
                  Recorded request and response bodies older than this are deleted every night at 2
                  AM server time and cannot be recovered. The requests, their error messages, stats
                  and charts are kept.
                </span>
              </div>
              <div class="settings-card__control settings-card__control--end">
                <select
                  id="log-retention-select"
                  class="select"
                  value={String(form()?.logRetentionDays ?? FOREVER)}
                  disabled={busy()}
                  onChange={(e) => {
                    const value = e.currentTarget.value;
                    edit({ logRetentionDays: value === FOREVER ? null : Number(value) });
                  }}
                >
                  <option value={FOREVER}>{retentionLabel(null)}</option>
                  <For each={LOG_RETENTION_DAY_OPTIONS}>
                    {(days) => <option value={String(days)}>{retentionLabel(days)}</option>}
                  </For>
                </select>
              </div>
            </div>
          </div>

          <h2 class="settings-section__title">Display</h2>
          <div class="settings-card">
            <div class="settings-card__row">
              <div class="settings-card__label">
                <label class="settings-card__label-title" for="time-format-select">
                  Time format
                </label>
                <span class="settings-card__label-desc">
                  The clock used for times in the dashboard, for everyone on this install.
                </span>
              </div>
              <div class="settings-card__control settings-card__control--end">
                <select
                  id="time-format-select"
                  class="select"
                  value={form()?.timeFormat ?? '24h'}
                  disabled={busy()}
                  onChange={(e) => edit({ timeFormat: e.currentTarget.value as TimeFormat })}
                >
                  <option value="24h">24-hour (21:07)</option>
                  <option value="12h">12-hour (9:07 PM)</option>
                </select>
              </div>
            </div>
          </div>

          <h2 class="settings-section__title">Gateway limits</h2>
          <div class="settings-card">
            <For each={LIMIT_FIELDS}>
              {(field) => {
                const id = `limit-${field.key}`;
                const fallback = () => settings()?.proxyLimitDefaults[field.key];
                const error = () => limitError(field.key, form()?.[field.key] ?? null);
                return (
                  <div class="settings-card__row">
                    <div class="settings-card__label">
                      <label class="settings-card__label-title" for={id}>
                        {field.title} ({field.code})
                      </label>
                      <span class="settings-card__label-desc">{field.desc}</span>
                      <span class="settings-card__label-desc settings-card__label-desc--meta">
                        Leave empty to use the default ({fallback()?.toLocaleString('en-US')}).
                      </span>
                      <Show when={error()}>
                        {(message) => (
                          <span
                            class="settings-card__label-desc settings-card__label-desc--error"
                            role="alert"
                          >
                            {message()}
                          </span>
                        )}
                      </Show>
                    </div>
                    <div class="settings-card__control settings-card__control--end">
                      <input
                        id={id}
                        class="settings-number"
                        type="number"
                        inputmode="numeric"
                        min={PROXY_LIMIT_BOUNDS[field.key].min}
                        max={PROXY_LIMIT_BOUNDS[field.key].max}
                        step="1"
                        placeholder={fallback() === undefined ? '' : String(fallback())}
                        value={form()?.[field.key] ?? ''}
                        aria-invalid={error() ? 'true' : 'false'}
                        disabled={busy()}
                        onInput={(e) => {
                          const raw = e.currentTarget.value.trim();
                          edit({ [field.key]: raw === '' ? null : Number(raw) });
                        }}
                      />
                    </div>
                  </div>
                );
              }}
            </For>
          </div>
          <div class="settings-note">
            <strong>What higher limits mean.</strong> These limits protect this server, not just one
            account. Raise them when your agents get "Too many concurrent requests" or "Too many
            requests" errors and the server still has room.
            <ul>
              <li>
                More requests at once use more memory. Each one keeps its request and response in
                memory until it ends, and large agent contexts can be several MB each. Watch the
                container's memory after raising the in-flight limit.
              </li>
              <li>
                A stuck or looping agent can send far more requests, and run up provider costs,
                before anything stops it.
              </li>
              <li>
                Your providers have rate limits of their own. Above them you get provider 429 errors
                instead of TierGates ones.
              </li>
              <li>
                Each server process counts on its own, so with several replicas the real total is
                the limit times the number of replicas.
              </li>
            </ul>
            Changes apply on every replica within 10 seconds, without a restart.
          </div>

          <Show when={raisedLimits().length > 0}>
            <p class="settings-warning" role="alert">
              You are raising{' '}
              {raisedLimits()
                .map((f) => f.code)
                .join(', ')}
              . Make sure this server has the memory and your providers have the rate limits for it.
            </p>
          </Show>

          <Show when={shorterRetention()}>
            {(days) => (
              <p class="settings-warning" role="alert">
                Saving will delete recorded request and response bodies older than{' '}
                {retentionLabel(days())} in the next nightly cleanup. This cannot be undone.
              </p>
            )}
          </Show>

          <div class="settings-actions">
            <Show when={dirty()}>
              <span class="settings-actions__hint">Unsaved changes</span>
            </Show>
            <button
              type="submit"
              class="btn btn--primary btn--sm"
              disabled={busy() || !dirty() || invalid()}
            >
              {saving() ? 'Saving\u2026' : 'Save changes'}
            </button>
          </div>
        </form>
      </Show>
    </div>
  );
};

export default InstanceSettings;
