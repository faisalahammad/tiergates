import { createResource, type Component } from 'solid-js';
import { getOverview } from '../services/api.js';
import { listHeaderTiers } from '../services/api/header-tiers.js';
import { formatCost, formatNumber } from '../services/formatters.js';

interface StripOverview {
  summary: { messages: { value: number }; cost_today: { value: number } };
  request_reliability: { total: number; success_rate: number } | null;
}

/** Four 7-day numbers shown under the harness name in the Focus layout. */
const HarnessSummaryStrip: Component<{ agentName: string }> = (props) => {
  const [overview] = createResource(
    () => props.agentName,
    (name) => getOverview('7d', name) as Promise<StripOverview>,
  );
  const [rules] = createResource(
    () => props.agentName,
    (name) => listHeaderTiers(name).catch(() => []),
  );

  const successRate = () => {
    const r = overview()?.request_reliability;
    return r && r.total > 0 ? `${r.success_rate.toFixed(1)}%` : '—';
  };

  const stats = () => [
    {
      label: 'Requests · 7d',
      value: overview() ? formatNumber(overview()!.summary.messages.value) : '—',
    },
    {
      label: 'Cost · 7d',
      value: (overview() && formatCost(overview()!.summary.cost_today.value)) || '—',
    },
    { label: 'Success', value: successRate() },
    { label: 'Custom rules', value: rules() ? String(rules()!.length) : '—' },
  ];

  return (
    <div class="harness-summary" aria-label="Last 7 days">
      {stats().map((s) => (
        <div class="harness-summary__stat">
          <span class="harness-summary__value">{s.value}</span>
          <span class="harness-summary__label">{s.label}</span>
        </div>
      ))}
    </div>
  );
};

export default HarnessSummaryStrip;
