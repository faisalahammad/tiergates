import { For, Show, type Component } from 'solid-js';
import ProviderMark from './ProviderMark.jsx';
import Sparkline from './Sparkline.jsx';
import { formatCost, formatNumber, formatTimeAgo } from '../services/formatters.js';
import '../styles/agents.css';

export type ProviderTypeFilter = 'all' | 'subscription' | 'api_key' | 'local';

export interface ProviderFocusRow {
  id: string;
  /** Provider id used for the logo (a saved local server maps to its tile). */
  markId: string;
  name: string;
  label: string;
  authType: string;
  active: boolean;
  spark: number[];
  /** Usage-based connections only; null for subscription and local. */
  cost: number | null;
  successRate: number | null;
  lastUsed: string | null;
}

export interface ProviderFocusTotals {
  cost: number;
  attempts: number;
  successRate: number | null;
}

interface ProviderFocusListProps {
  rows: ProviderFocusRow[];
  totals: ProviderFocusTotals;
  filter: ProviderTypeFilter;
  onFilter: (filter: ProviderTypeFilter) => void;
  showLocal: boolean;
  loading: boolean;
  canAdd: boolean;
  onAdd: () => void;
  onAddCustom: () => void;
  onOpen: (connectionId: string) => void;
}

const TYPE_LABELS: Record<Exclude<ProviderTypeFilter, 'all'>, string> = {
  subscription: 'Subscription',
  api_key: 'Usage-based',
  local: 'Local',
};

const typeLabel = (authType: string) =>
  TYPE_LABELS[authType as keyof typeof TYPE_LABELS] ?? authType;

const pct = (rate: number | null) => (rate == null ? '—' : `${(rate * 100).toFixed(1)}%`);

/**
 * Focus layout for the provider pages: every connection in one list, with
 * type pills in place of three separate pages. The supported-provider catalog
 * lives behind "Add provider" (the connect modal) instead of on the page.
 */
const ProviderFocusList: Component<ProviderFocusListProps> = (props) => {
  const count = (filter: ProviderTypeFilter) =>
    filter === 'all'
      ? props.rows.length
      : props.rows.filter((row) => row.authType === filter).length;

  const pills = (): ProviderTypeFilter[] => [
    'all',
    'subscription',
    'api_key',
    ...(props.showLocal || count('local') > 0 ? (['local'] as const) : []),
  ];

  const visible = () =>
    props.filter === 'all' ? props.rows : props.rows.filter((row) => row.authType === props.filter);

  const showCost = () => props.filter === 'all' || props.filter === 'api_key';

  const open = (id: string, event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    props.onOpen(id);
  };

  return (
    <>
      <div class="page-header" style="border-bottom: none; padding-bottom: 0;">
        <div>
          <h1 class="page-header__title">Providers</h1>
          <p class="page-header__subtitle">Every model connection your harnesses can route to.</p>
        </div>
        <div style="display: flex; gap: var(--gap-sm);">
          <Show when={showCost()}>
            <button
              class="btn btn--outline btn--sm"
              disabled={!props.canAdd}
              onClick={() => props.onAddCustom()}
            >
              Add custom provider
            </button>
          </Show>
          <button
            class="btn btn--primary btn--sm"
            disabled={!props.canAdd}
            onClick={() => props.onAdd()}
          >
            Add provider
          </button>
        </div>
      </div>

      <nav class="harness-subnav" aria-label="Connection types" style="margin-top: 16px;">
        <For each={pills()}>
          {(filter) => (
            <button
              type="button"
              class="chart-card__filter-btn"
              classList={{ 'chart-card__filter-btn--active': props.filter === filter }}
              aria-pressed={props.filter === filter}
              onClick={() => props.onFilter(filter)}
            >
              {filter === 'all' ? 'All' : TYPE_LABELS[filter]} {count(filter)}
            </button>
          )}
        </For>
      </nav>

      <Show
        when={visible().length > 0}
        fallback={
          <div class="empty-state">
            <p>
              No {props.filter === 'all' ? '' : `${typeLabel(props.filter).toLowerCase()} `}
              connections yet.
            </p>
          </div>
        }
      >
        <div class="harness-summary" style="margin: 0 0 16px;">
          <Show when={showCost()}>
            <div class="harness-summary__stat">
              <span class="harness-summary__value">
                {props.loading ? '…' : (formatCost(props.totals.cost) ?? '$0.00')}
              </span>
              <span class="harness-summary__label">Cost · 30d</span>
            </div>
          </Show>
          <div class="harness-summary__stat">
            <span class="harness-summary__value">
              {props.loading ? '…' : formatNumber(props.totals.attempts)}
            </span>
            <span class="harness-summary__label">Attempts · 30d</span>
          </div>
          <div class="harness-summary__stat">
            <span class="harness-summary__value">
              {props.loading ? '…' : pct(props.totals.successRate)}
            </span>
            <span class="harness-summary__label">Success · 30d</span>
          </div>
        </div>

        <div class="panel" style="padding: 0; overflow-x: auto;">
          <table class="data-table harness-list" style="width: 100%;">
            <thead>
              <tr>
                <th>Connection</th>
                <th>7d trend</th>
                <Show when={showCost()}>
                  <th>Cost</th>
                </Show>
                <th>Success</th>
                <th>Last used</th>
              </tr>
            </thead>
            <tbody>
              <For each={visible()}>
                {(row) => (
                  <tr
                    style="cursor: pointer;"
                    tabindex="0"
                    onClick={() => props.onOpen(row.id)}
                    onKeyDown={(event) => open(row.id, event)}
                  >
                    <td>
                      <span style="display: flex; align-items: center; gap: 10px;">
                        <ProviderMark providerId={row.markId} name={row.name} />
                        <span style="font-weight: 500;">{row.name}</span>
                        <span class="harness-list__muted">· {row.label}</span>
                        <span class="harness-list__category">{typeLabel(row.authType)}</span>
                        <Show when={!row.active}>
                          <span class="harness-list__category">Inactive</span>
                        </Show>
                      </span>
                    </td>
                    <td class="harness-list__trend">
                      <Show
                        when={row.spark.some((value) => value > 0)}
                        fallback={<span class="harness-list__muted">—</span>}
                      >
                        <Sparkline data={row.spark} width={60} height={20} />
                      </Show>
                    </td>
                    <Show when={showCost()}>
                      <td>{row.cost == null ? '—' : (formatCost(row.cost) ?? '$0.00')}</td>
                    </Show>
                    <td>{pct(row.successRate)}</td>
                    <td class="harness-list__muted">
                      {row.lastUsed ? formatTimeAgo(row.lastUsed) : '—'}
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </Show>
    </>
  );
};

export default ProviderFocusList;
