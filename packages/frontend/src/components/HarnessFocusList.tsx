import { createMemo, createSignal, For, Show, type Component, type JSX } from 'solid-js';
import { A } from '@solidjs/router';
import { CATEGORY_LABELS, platformIcon, type AgentCategory } from 'manifest-shared';
import ActionMenu, { type ActionMenuItem } from './ActionMenu.jsx';
import Sparkline from './Sparkline.jsx';
import { formatCost, formatNumber, formatTime } from '../services/formatters.js';

export interface HarnessListItem {
  agent_name: string;
  display_name?: string;
  agent_category?: string | null;
  agent_platform?: string | null;
  message_count: number;
  last_active: string;
  total_cost: number;
  total_tokens: number;
  sparkline: number[];
}

export type HarnessSort = 'active' | 'recent' | 'cost' | 'name';

export const HARNESS_SORT_OPTIONS: { value: HarnessSort; label: string }[] = [
  { value: 'active', label: 'Most active' },
  { value: 'recent', label: 'Recently used' },
  { value: 'cost', label: 'Highest cost' },
  { value: 'name', label: 'Name' },
];

const nameOf = (a: HarnessListItem) => a.display_name ?? a.agent_name;
const weekTokens = (a: HarnessListItem) => a.sparkline.reduce((sum, v) => sum + v, 0);

const COMPARE: Record<HarnessSort, (a: HarnessListItem, b: HarnessListItem) => number> = {
  active: (a, b) => weekTokens(b) - weekTokens(a) || b.message_count - a.message_count,
  recent: (a, b) => b.last_active.localeCompare(a.last_active),
  cost: (a, b) => b.total_cost - a.total_cost,
  name: (a, b) => nameOf(a).localeCompare(nameOf(b)),
};

interface Props {
  agents: HarnessListItem[];
  query: string;
  sort: HarnessSort;
  actionItems: (agentName: string) => ActionMenuItem[];
}

/** Focus layout list: one table, searchable and sortable, idle harnesses folded away. */
const HarnessFocusList: Component<Props> = (props) => {
  const [idleOpen, setIdleOpen] = createSignal(false);

  const rows = createMemo(() => {
    const q = props.query.trim().toLowerCase();
    return props.agents
      .filter((a) => !q || nameOf(a).toLowerCase().includes(q) || a.agent_name.includes(q))
      .sort(COMPARE[props.sort]);
  });
  // The sparkline only carries the last 7 days, so an empty one means idle.
  const active = () => rows().filter((a) => weekTokens(a) > 0);
  const idle = () => rows().filter((a) => weekTokens(a) <= 0);
  const showIdle = () => idleOpen() || props.query.trim() !== '';

  const row = (agent: HarnessListItem): JSX.Element => (
    <tr>
      <td>
        <A
          href={`/harnesses/${encodeURIComponent(agent.agent_name)}`}
          class="workspace-table__name"
        >
          <Show when={platformIcon(agent.agent_platform, agent.agent_category)}>
            <img
              src={platformIcon(agent.agent_platform, agent.agent_category)}
              alt=""
              width="16"
              height="16"
              class="platform-icon workspace-table__icon"
            />
          </Show>
          {nameOf(agent)}
        </A>
        <Show when={CATEGORY_LABELS[agent.agent_category as AgentCategory]}>
          <span class="harness-list__category">
            {CATEGORY_LABELS[agent.agent_category as AgentCategory]}
          </span>
        </Show>
      </td>
      <td class="harness-list__trend">
        <Show when={weekTokens(agent) > 0} fallback={<span class="harness-list__muted">—</span>}>
          <Sparkline data={agent.sparkline} width={80} height={22} />
        </Show>
      </td>
      <td>{formatNumber(agent.message_count)}</td>
      <td>{formatCost(agent.total_cost) ?? '—'}</td>
      <td class="harness-list__muted">{agent.last_active ? formatTime(agent.last_active) : '—'}</td>
      <td class="workspace-table__actions">
        <ActionMenu
          ariaLabel={`Actions for ${agent.agent_name}`}
          items={props.actionItems(agent.agent_name)}
        />
      </td>
    </tr>
  );

  return (
    <Show
      when={rows().length > 0}
      fallback={<div class="empty-state">No harnesses match "{props.query.trim()}"</div>}
    >
      <div class="panel" style="padding: 0; overflow-x: auto;">
        <table class="data-table harness-list" style="width: 100%;">
          <thead>
            <tr>
              <th>Harness</th>
              <th>Last 7 days</th>
              <th>Requests</th>
              <th>Cost</th>
              <th>Last active</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            <For each={active()}>{row}</For>
            <Show when={idle().length > 0}>
              <tr class="harness-list__idle-toggle">
                <td colspan="6">
                  <button
                    type="button"
                    class="btn btn--ghost btn--sm"
                    aria-expanded={showIdle()}
                    onClick={() => setIdleOpen(!idleOpen())}
                  >
                    {showIdle() ? 'Hide' : 'Show'} {idle().length} idle{' '}
                    {idle().length === 1 ? 'harness' : 'harnesses'}
                    <span class="harness-list__muted"> · no requests in 7 days</span>
                  </button>
                </td>
              </tr>
              <Show when={showIdle()}>
                <For each={idle()}>{row}</For>
              </Show>
            </Show>
          </tbody>
        </table>
      </div>
    </Show>
  );
};

export default HarnessFocusList;
