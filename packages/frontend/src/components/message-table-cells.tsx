import { Show, type JSX } from 'solid-js';
import { A } from '@solidjs/router';
import { routingTierLabel, type MessageRow, type MessageColumnKey } from './message-table-types.js';
import InfoTooltip from './InfoTooltip.jsx';
import {
  formatCost,
  formatNumber,
  formatDuration,
  customProviderColor,
} from '../services/formatters.js';
import {
  inferProviderFromModel,
  inferProviderName,
  resolveProviderId,
  stripCustomPrefix,
} from '../services/routing-utils.js';
import { PROVIDERS } from '../services/providers.js';
import { formatClock, formatDay, parseTimestamp } from '../services/time-format.js';
import { getModelDisplayName } from '../services/model-display.js';
import { providerIcon, customProviderLogo } from './ProviderIcon.jsx';
import { authBadgeFor, authLabel } from './AuthBadge.js';
import { platformIcon, isSuccessStatus } from 'manifest-shared';

const MONO = 'font-family: var(--font-mono);';
const MONO_XS =
  'font-family: var(--font-mono); font-size: var(--font-size-xs); color: hsl(var(--muted-foreground));';

export function HeartbeatIcon(): JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

export function AutofixIcon(): JSX.Element {
  return (
    <span class="autofix-icon">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="12"
        height="12"
        fill="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="m21.45 11.11-3-1.5-2.68-1.34-.03-.03-1.34-2.68-1.5-3c-.34-.68-1.45-.68-1.79 0l-1.5 3-1.34 2.68-.03.03-2.68 1.34-3 1.5c-.34.17-.55.52-.55.89s.21.72.55.89l3 1.5 2.68 1.34.03.03 1.34 2.68 1.5 3c.17.34.52.55.89.55s.72-.21.89-.55l1.5-3 1.34-2.68.03-.03 2.68-1.34 3-1.5c.34-.17.55-.52.55-.89s-.21-.72-.55-.89Z" />
      </svg>
    </span>
  );
}

export function FallbackIcon(): JSX.Element {
  return (
    <span class="fallback-icon">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="12"
        height="12"
        fill="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="m7.84 13.75 1.33-1.49-2.53-2.25h8.37c2.21 0 4 1.79 4 4s-1.79 4-4 4h-3v2h3c3.31 0 6-2.69 6-6s-2.69-6-6-6H6.63l2.53-2.25-1.33-1.49-5.34 4.75 5.34 4.75Z" />
      </svg>
    </span>
  );
}

export function KeyFailoverIcon(): JSX.Element {
  return (
    <span class="key-failover-icon">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="12"
        height="12"
        fill="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M7 14a3 3 0 1 1 0-6 3 3 0 0 1 0 6m5.65-4A6 6 0 1 0 12.65 14H17v3h3v-3h2v-4z" />
      </svg>
    </span>
  );
}

const HEADER_LABELS: Record<MessageColumnKey, string> = {
  status: 'Status',
  date: 'Time',
  agent: 'Harness',
  model: 'Model',
  totalTokens: 'Tokens',
  cache: 'Cache',
  cost: 'Cost',
  duration: 'Latency',
};

const TOKENS_TOOLTIP =
  'Total tokens, with input (your prompt) and output (the response) below. More tokens = higher cost.';

export function columnHeader(key: MessageColumnKey, tooltips?: boolean): JSX.Element {
  // The status column holds only an icon: name it for screen readers alone.
  if (key === 'status') return <span class="sr-only">{HEADER_LABELS.status}</span>;
  return (
    <>
      {HEADER_LABELS[key]}
      {key === 'totalTokens' && tooltips ? <InfoTooltip text={TOKENS_TOOLTIP} /> : null}
    </>
  );
}

/** Second, quieter line of a two-line cell. */
function SubLine(props: { children: JSX.Element }): JSX.Element {
  return <div class="msg-cell__sub">{props.children}</div>;
}

export function DateCell(item: MessageRow): JSX.Element {
  const date = () => parseTimestamp(item.timestamp);
  return (
    <td style={`white-space: nowrap; ${MONO_XS}`}>
      <Show when={date()} fallback={'\u2014'}>
        {(d) => (
          <>
            <div style="color: hsl(var(--foreground));">{formatClock(d(), true)}</div>
            <SubLine>{formatDay(d())}</SubLine>
          </>
        )}
      </Show>
    </td>
  );
}

export function CostCell(item: MessageRow): JSX.Element {
  // Subscription rows with a non-zero cost are per-request subscriptions
  // like OpenCode Go (docs-attributed $/request). Flat-fee subscriptions
  // (Claude Max, ChatGPT Plus, GLM Coding, Copilot) report $0 and keep the
  // "Included in subscription" treatment.
  const isPerRequestSubscription =
    item.auth_type === 'subscription' && item.cost != null && item.cost > 0;
  return (
    <td style={MONO}>
      <Show
        when={item.auth_type === 'subscription' && !isPerRequestSubscription}
        fallback={
          <span
            title={
              isPerRequestSubscription
                ? `Per-request subscription cost: $${Number(item.cost!).toFixed(6)}`
                : item.cost != null && Number(item.cost) > 0 && Number(item.cost) < 0.01
                  ? `$${Number(item.cost).toFixed(6)}`
                  : undefined
            }
          >
            {item.cost != null ? (formatCost(item.cost) ?? '\u2014') : '\u2014'}
          </span>
        }
      >
        <span style="color: hsl(var(--muted-foreground));" title="Included in subscription">
          $0.00
        </span>
      </Show>
    </td>
  );
}

/**
 * Resolve the provider ID for a message row. Prefers the stored `provider`
 * column (populated by the proxy from routing resolution) over inference from
 * the model name prefix, which is ambiguous for subscription providers like
 * Ollama Cloud whose catalog includes models named after other vendors
 * (e.g. `deepseek-v3.2`, `kimi-k2:1t`, `gemma4:31b`).
 */
function resolveMessageProvider(item: MessageRow): string | undefined {
  if (item.provider) {
    const resolved = resolveProviderId(item.provider);
    if (resolved) return resolved;
  }
  if (item.model) return inferProviderFromModel(item.model);
  return undefined;
}

function resolveMessageProviderName(item: MessageRow): string | undefined {
  const id = resolveMessageProvider(item);
  if (!id) return undefined;
  return (
    PROVIDERS.find((p) => p.id === id)?.name ?? (item.model ? inferProviderName(item.model) : id)
  );
}

/** Logo of a custom provider, or the first letter of its name. */
export function customProviderMark(
  name: string | undefined,
  model: string,
  size = 16,
): JSX.Element {
  const logo = customProviderLogo(name ?? '', size, undefined, model);
  if (logo) return logo;
  const letter = (name ?? stripCustomPrefix(model)).charAt(0).toUpperCase();
  return (
    <span
      class="provider-card__logo-letter"
      title={name}
      style={{
        background: customProviderColor(name ?? ''),
        width: `${size}px`,
        height: `${size}px`,
        'font-size': '9px',
        'flex-shrink': '0',
        'border-radius': '50%',
      }}
    >
      {letter}
    </span>
  );
}

/** Routing badge under the model name. The default tier is the norm, so it shows nothing. */
function routingBadge(item: MessageRow): JSX.Element | null {
  if (item.header_tier_name) {
    return (
      <span
        class={`tier-badge tier-badge--custom tier-color--${item.header_tier_color ?? 'indigo'}`}
        title={item.header_tier_name}
      >
        {item.header_tier_name}
      </span>
    );
  }
  if (item.specificity_category) {
    return (
      <span class="tier-badge tier-badge--specificity">
        {item.specificity_category.replace(/_/g, ' ')}
      </span>
    );
  }
  const tier = item.routing_tier;
  if (!tier || tier === 'fallback' || tier === 'default') return null;
  return (
    <span class="tier-badge-tooltip">
      <span class={`tier-badge tier-badge--${tier}`}>{routingTierLabel(tier)}</span>
      {tier === 'direct' && (
        <span class="tier-badge-tooltip__bubble">
          The caller requested a specific model. No routing applied.
        </span>
      )}
    </span>
  );
}

export function ModelCell(item: MessageRow): JSX.Element {
  const provId = resolveMessageProvider(item);
  const provName = resolveMessageProviderName(item);
  // Custom providers are identified by either the literal 'custom' (from
  // inferProviderFromModel on a `custom:...` model name) or by a stored
  // provider column of the form `custom:<uuid>` (from resolveProviderId,
  // which returns custom-prefixed IDs unchanged). Their display name arrives
  // pre-resolved from the backend as `custom_provider_name` (null when the
  // provider was deleted).
  const isCustomProvider = provId === 'custom' || provId?.startsWith('custom:') === true;
  const name = () =>
    item.model
      ? item.model.startsWith('custom:')
        ? stripCustomPrefix(item.model)
        : getModelDisplayName(item.model)
      : '\u2014';
  const badge = routingBadge(item);
  return (
    <td style={MONO_XS}>
      <div class="msg-cell__model">
        {item.model && isCustomProvider ? (
          customProviderMark(item.custom_provider_name ?? undefined, item.model)
        ) : provId ? (
          <span
            role="img"
            aria-label={`${provName ?? provId} (${authLabel(item.auth_type)})`}
            title={`${provName ?? provId} (${authLabel(item.auth_type)})`}
            style="display: inline-flex; flex-shrink: 0; position: relative; color: hsl(var(--foreground)); width: 14px; height: 14px;"
          >
            {providerIcon(provId, 14)}
            {authBadgeFor(item.auth_type, 8)}
          </span>
        ) : null}
        <span class="msg-cell__model-name" title={name()}>
          {name()}
        </span>
      </div>
      {badge && <div class="msg-cell__badge">{badge}</div>}
    </td>
  );
}

export function TokenCell(item: MessageRow): JSX.Element {
  const { total_tokens: total, input_tokens: input, output_tokens: output } = item;
  return (
    <td style={MONO}>
      <div>{total != null ? formatNumber(total) : '\u2014'}</div>
      {(input ?? 0) + (output ?? 0) > 0 && (
        <SubLine>
          <span title="Input / output tokens">
            {formatNumber(input ?? 0)} / {formatNumber(output ?? 0)}
          </span>
        </SubLine>
      )}
    </td>
  );
}

export function CacheCell(item: MessageRow): JSX.Element {
  const has = (item.cache_read_tokens ?? 0) > 0 || (item.cache_creation_tokens ?? 0) > 0;
  return (
    <td style={`white-space: nowrap; ${MONO_XS}`}>
      {has ? (
        <>
          <div title="Cache read">R {formatNumber(item.cache_read_tokens ?? 0)}</div>
          <SubLine>
            <span title="Cache write">W {formatNumber(item.cache_creation_tokens ?? 0)}</span>
          </SubLine>
        </>
      ) : (
        '\u2014'
      )}
    </td>
  );
}

export function DurationCell(item: MessageRow): JSX.Element {
  return (
    <td style={MONO_XS}>
      {item.duration_ms != null ? formatDuration(item.duration_ms) : '\u2014'}
    </td>
  );
}

export function AgentCell(
  item: MessageRow,
  platformLookup?: (
    name: string,
  ) => { platform: string | null; category: string | null } | undefined,
): JSX.Element {
  const icon = () => {
    const info = item.agent_name && platformLookup ? platformLookup(item.agent_name) : undefined;
    return info?.platform ? platformIcon(info.platform, info.category) : undefined;
  };
  return (
    <td style="white-space: nowrap; font-weight: 500; font-size: var(--font-size-xs);">
      <span style="display: inline-flex; align-items: center; gap: 5px;">
        <Show when={icon()}>
          {(src) => (
            <img
              src={src()}
              alt=""
              width="14"
              height="14"
              class="platform-icon"
              style="flex-shrink: 0;"
            />
          )}
        </Show>
        {item.agent_name ?? '\u2014'}
      </span>
    </td>
  );
}

/**
 * Compact origin descriptor appended to "Failed" (e.g. "Failed: Provider").
 */
const ERROR_DESCRIPTORS: Record<string, string> = {
  provider: 'Provider',
  transport: 'Transport',
  config: 'Setup',
  policy: 'Custom limit',
  internal: 'TierGates error',
  request: 'Bad request',
};

function statusErrorDescriptor(item: MessageRow): string | null {
  return item.error_origin ? (ERROR_DESCRIPTORS[item.error_origin] ?? null) : null;
}

type StatusKind = 'success' | 'failed' | 'pending' | 'cancelled';

const STATUS_PATHS: Record<StatusKind, string> = {
  success: 'M21.8 10A10 10 0 1 1 17 3.3M9 11l3 3L22 4',
  failed: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M15 9l-6 6M9 9l6 6',
  pending: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M12 6v6l4 2',
  cancelled: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M4.9 4.9l14.2 14.2',
};

/**
 * Outcome of a request. Pending and caller-cancelled work is neutral; completed
 * outcomes remain the familiar Success/Failed binary.
 */
function describeStatus(item: MessageRow): { kind: StatusKind; label: string } {
  if (isSuccessStatus(item.status)) return { kind: 'success', label: 'Success' };
  if (item.status === 'pending') return { kind: 'pending', label: 'Pending' };
  if (item.status === 'cancelled') return { kind: 'cancelled', label: 'Cancelled' };
  return { kind: 'failed', label: 'Failed' };
}

function StatusIcon(props: { kind: StatusKind }): JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={STATUS_PATHS[props.kind]} />
    </svg>
  );
}

export function StatusCell(item: MessageRow): JSX.Element {
  const { kind, label } = describeStatus(item);
  const cls = `status-icon status-icon--${kind}`;
  // The cause (provider, setup, custom limit...) rides on the hover title, so
  // the column reads at a glance.
  const attempts = item.attempt_count ?? 1;
  const title = [
    kind === 'failed' && statusErrorDescriptor(item)
      ? `${label}: ${statusErrorDescriptor(item)}`
      : label,
    attempts > 1 ? `${attempts} attempts` : null,
  ]
    .filter(Boolean)
    .join(' \u00b7 ');
  // A Manifest software limit links to its agent's limits page.
  const limitAgent = kind === 'failed' && item.error_origin === 'policy' ? item.agent_name : null;

  return (
    <td>
      <span class="msg-cell__status">
        {limitAgent ? (
          <A
            class={cls}
            href={`/harnesses/${encodeURIComponent(limitAgent)}/limits`}
            aria-label={label}
            title="TierGates usage limit reached - open your limits"
          >
            <StatusIcon kind={kind} />
          </A>
        ) : (
          <span class={cls} role="img" aria-label={label} title={title}>
            <StatusIcon kind={kind} />
          </span>
        )}
        {item.autofix_applied && (
          <span class="status-mark" role="img" aria-label="Autofix" title="Autofix">
            <AutofixIcon />
          </span>
        )}
        {item.fallback_from_model && (
          <span class="status-mark" role="img" aria-label="Fallback" title="Fallback">
            <FallbackIcon />
          </span>
        )}
        {item.key_failover && (
          <span
            class="status-mark"
            role="img"
            aria-label="Key failover"
            title="Key failover: another key of the same provider was tried"
          >
            <KeyFailoverIcon />
          </span>
        )}
        {item.routing_reason === 'heartbeat' && (
          <span class="status-mark" role="img" aria-label="Heartbeat" title="Heartbeat">
            <HeartbeatIcon />
          </span>
        )}
      </span>
    </td>
  );
}

export interface CellRenderContext {
  agentName?: string;
  customProviderName: (model: string) => string | undefined;
  agentPlatformLookup?: (
    name: string,
  ) => { platform: string | null; category: string | null } | undefined;
  onFallbackErrorClick?: (model: string) => void;
  onTriggerClick?: (id: string) => void;
}

export function renderCell(
  key: MessageColumnKey,
  item: MessageRow,
  ctx: CellRenderContext,
): JSX.Element {
  switch (key) {
    case 'status':
      return StatusCell(item);
    case 'date':
      return DateCell(item);
    case 'agent':
      return AgentCell(item, ctx.agentPlatformLookup);
    case 'model':
      return ModelCell(item);
    case 'totalTokens':
      return TokenCell(item);
    case 'cache':
      return CacheCell(item);
    case 'cost':
      return CostCell(item);
    case 'duration':
      return DurationCell(item);
  }
}
