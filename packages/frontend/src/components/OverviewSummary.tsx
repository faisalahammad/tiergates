import { For, Show, createSignal, type Component } from 'solid-js';
import { A } from '@solidjs/router';
import { formatCost, formatNumber } from '../services/formatters.js';
import { recoveredSaves } from '../services/recovered-saves.js';
import type { AutofixStats } from '../services/api/analytics.js';
import { REPO_URL } from '../services/github.js';
import {
  OVERVIEW_SECTIONS,
  type OverviewPrefs,
  type OverviewSection,
} from '../services/overview-prefs.js';
import { fmtPct, trendBadge } from './AutofixKpiCards.jsx';
import ChecklistMenu from './ChecklistMenu.jsx';
import '../styles/analytics-overview.css';

const pctBadge = (pct: number) => {
  const clamped = Math.max(-999, Math.min(999, Math.round(pct)));
  if (clamped === 0) return null;
  return (
    <span class="trend trend--neutral">
      {clamped > 0 ? '+' : ''}
      {clamped}%
    </span>
  );
};

/* ── KPI row ─────────────────────────────────────────────────────────── */

export interface OverviewKpiRowProps {
  requests: { value: number; trend_pct: number };
  cost: { value: number; trend_pct: number };
  stats: AutofixStats | undefined;
  range: string;
}

export const OverviewKpiRow: Component<OverviewKpiRowProps> = (props) => (
  <div class="overview-stats overview-kpis">
    <A class="overview-stat-card overview-kpi" href={`/messages?range=${props.range}`}>
      <span class="overview-stat-card__label">Requests</span>
      <div class="overview-stat-card__value-row">
        <span class="overview-stat-card__value">{formatNumber(props.requests.value)}</span>
        {pctBadge(props.requests.trend_pct)}
      </div>
    </A>
    <div class="overview-stat-card overview-kpi" title="API key costs only">
      <span class="overview-stat-card__label">Cost</span>
      <div class="overview-stat-card__value-row">
        <span class="overview-stat-card__value">{formatCost(props.cost.value) ?? '$0.00'}</span>
        {pctBadge(props.cost.trend_pct)}
      </div>
    </div>
    <A
      class="overview-stat-card overview-kpi"
      href={`/messages?range=${props.range}&status=failed`}
      title="View failed requests"
    >
      <span class="overview-stat-card__label">Success rate</span>
      <div class="overview-stat-card__value-row">
        <span class="overview-stat-card__value">
          {props.stats ? fmtPct(props.stats.success_rate.value) : '—'}
        </span>
        {props.stats &&
          trendBadge(props.stats.success_rate.value, props.stats.success_rate.previous)}
      </div>
    </A>
    <A
      class="overview-stat-card overview-kpi"
      href={`/messages?range=${props.range}&status=ok&trigger=autofix,fallback,key_failover`}
      title="View recovered requests"
    >
      <span class="overview-stat-card__label">Recovered</span>
      <div class="overview-stat-card__value-row">
        <span class="overview-stat-card__value">
          {props.stats ? formatNumber(recoveredSaves(props.stats, 'value')) : '—'}
        </span>
        {props.stats &&
          trendBadge(recoveredSaves(props.stats, 'value'), recoveredSaves(props.stats, 'previous'))}
      </div>
      <span class="overview-kpi__hint">by fallback and Autofix</span>
    </A>
  </div>
);

/* ── Top harnesses ───────────────────────────────────────────────────── */

export interface TopHarnessRow {
  name: string;
  label: string;
  requests: number;
}

export const TopHarnessesCard: Component<{ rows: TopHarnessRow[] }> = (props) => (
  <div class="panel overview-mini">
    <div class="overview-mini__head">
      <span class="panel__title">Top harnesses</span>
      <A href="/harnesses" class="view-more-link">
        View all
      </A>
    </div>
    <Show
      when={props.rows.length > 0}
      fallback={<p class="overview-mini__empty">No requests in this range</p>}
    >
      <For each={props.rows}>
        {(row) => (
          <A class="overview-mini__row" href={`/harnesses/${encodeURIComponent(row.name)}`}>
            <span>{row.label}</span>
            <span class="overview-mini__num">{formatNumber(row.requests)}</span>
          </A>
        )}
      </For>
    </Show>
  </div>
);

/* ── Needs attention ─────────────────────────────────────────────────── */

export interface AttentionItem {
  label: string;
  detail: string;
  href: string;
}

interface ConnectionGroup {
  provider: string;
  auth_type: string;
  display_name?: string | null;
  connections: Array<{ id: string; label: string }>;
}

interface ConnectionReliability {
  provider: string;
  auth_type: string;
  key_label: string | null;
  attempts: number;
  succeeded: number | null;
}

/** Connections with failed attempts in the range, worst first. Same matching as the table. */
export function attentionItems(
  groups: ConnectionGroup[],
  reliability: ConnectionReliability[],
  range: string,
  providerName: (id: string) => string,
): AttentionItem[] {
  const items: Array<AttentionItem & { failed: number }> = [];
  for (const group of groups) {
    const pKey = group.provider.startsWith('custom:') ? 'custom' : group.provider;
    for (const connection of group.connections) {
      const label = connection.label || 'Default';
      const rel = reliability.find(
        (r) =>
          r.provider === pKey &&
          r.auth_type === group.auth_type &&
          (r.key_label ?? 'Default').toLowerCase() === label.toLowerCase(),
      );
      const failed = rel && rel.succeeded != null ? rel.attempts - rel.succeeded : 0;
      if (failed <= 0) continue;
      const name = group.display_name ?? providerName(group.provider);
      items.push({
        failed,
        label: label === 'Default' ? name : `${name} · ${label}`,
        detail: `${formatNumber(failed)} failed`,
        href: `/messages?connections=${encodeURIComponent(connection.id)}&range=${range}&attempts=has_failed`,
      });
    }
  }
  return items
    .sort((a, b) => b.failed - a.failed)
    .slice(0, 3)
    .map(({ failed: _failed, ...item }) => item);
}

export const NeedsAttentionCard: Component<{ items: AttentionItem[]; range: string }> = (props) => (
  <div class="panel overview-mini">
    <div class="overview-mini__head">
      <span class="panel__title">Needs attention</span>
      <A href={`/messages?range=${props.range}&status=failed`} class="view-more-link">
        Failed requests
      </A>
    </div>
    <Show
      when={props.items.length > 0}
      fallback={<p class="overview-mini__empty">All connections are healthy</p>}
    >
      <For each={props.items}>
        {(item) => (
          <A class="overview-mini__row" href={item.href}>
            <span>{item.label}</span>
            <span class="overview-mini__num overview-mini__num--bad">{item.detail}</span>
          </A>
        )}
      </For>
    </Show>
  </div>
);

/* ── GitHub star nudge ───────────────────────────────────────────────── */

export const STAR_CARD_DISMISSED_KEY = 'tiergates_star_card_dismissed';
export const STAR_CARD_MIN_REQUESTS = 100;

export const StarNudgeCard: Component<{ requests: number }> = (props) => {
  const [dismissed, setDismissed] = createSignal(
    localStorage.getItem(STAR_CARD_DISMISSED_KEY) === '1',
  );
  const dismiss = () => {
    localStorage.setItem(STAR_CARD_DISMISSED_KEY, '1');
    setDismissed(true);
  };
  return (
    <Show when={!dismissed() && props.requests >= STAR_CARD_MIN_REQUESTS}>
      <div class="star-nudge" role="note">
        <svg class="star-nudge__icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14l-5-4.87 6.91-1.01z"
          />
        </svg>
        <div class="star-nudge__text">
          <strong>You've routed {formatNumber(props.requests)} requests with TierGates</strong>
          <span>It's free and open source. A star helps other builders find it.</span>
        </div>
        <a
          class="btn btn--outline btn--sm"
          href={REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          Star on GitHub
        </a>
        <button class="star-nudge__close" onClick={dismiss} aria-label="Dismiss star card">
          ×
        </button>
      </div>
    </Show>
  );
};

/* ── Customize popover ───────────────────────────────────────────────── */

export interface OverviewCustomizeProps {
  prefs: OverviewPrefs;
  onToggle: (key: OverviewSection, on: boolean) => void;
  onReset: () => void;
}

export const OverviewCustomize: Component<OverviewCustomizeProps> = (props) => (
  <ChecklistMenu
    label="Customize"
    menuLabel="Overview sections"
    items={OVERVIEW_SECTIONS}
    checked={(key) => props.prefs[key as OverviewSection]}
    onToggle={(key, on) => props.onToggle(key as OverviewSection, on)}
    onReset={props.onReset}
  />
);
