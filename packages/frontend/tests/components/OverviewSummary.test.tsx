import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';

vi.mock('@solidjs/router', () => ({
  A: (props: { href: string; class?: string; title?: string; children: unknown }) => (
    <a href={props.href} class={props.class} title={props.title}>
      {props.children as never}
    </a>
  ),
}));

import {
  OverviewKpiRow,
  TopHarnessesCard,
  NeedsAttentionCard,
  StarNudgeCard,
  OverviewCustomize,
  attentionItems,
  STAR_CARD_DISMISSED_KEY,
} from '../../src/components/OverviewSummary';
import { defaultOverviewPrefs } from '../../src/services/overview-prefs';
import type { AutofixStats } from '../../src/services/api/analytics';

const stats = {
  success_rate: { value: 0.98, previous: 0.96 },
  autofix_saves: { value: 3, previous: 1 },
  fallback_saves: { value: 5, previous: 2 },
  key_failover_saves: { value: 0, previous: 0 },
  total_requests: { value: 100, previous: 80 },
} as unknown as AutofixStats;

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe('OverviewKpiRow', () => {
  it('renders the four KPIs with links', () => {
    render(() => (
      <OverviewKpiRow
        requests={{ value: 1200, trend_pct: 8 }}
        cost={{ value: 4.5, trend_pct: -3 }}
        stats={stats}
        range="7d"
      />
    ));
    expect(screen.getByText('Requests')).toBeDefined();
    expect(screen.getByText('+8%')).toBeDefined();
    expect(screen.getByText('-3%')).toBeDefined();
    expect(screen.getByText('98.0%')).toBeDefined();
    expect(screen.getByText('8')).toBeDefined();
    expect(screen.getByText('Recovered').closest('a')!.getAttribute('href')).toContain('trigger=');
  });

  it('shows dashes and no trend while stats are missing', () => {
    render(() => (
      <OverviewKpiRow
        requests={{ value: 0, trend_pct: 0 }}
        cost={{ value: 0, trend_pct: 0 }}
        stats={undefined}
        range="24h"
      />
    ));
    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(document.querySelector('.trend')).toBeNull();
  });
});

describe('TopHarnessesCard', () => {
  it('lists rows and links each harness', () => {
    render(() => <TopHarnessesCard rows={[{ name: 'a b', label: 'Agent B', requests: 12 }]} />);
    expect(screen.getByText('Agent B').closest('a')!.getAttribute('href')).toBe('/harnesses/a%20b');
  });

  it('shows the empty line', () => {
    render(() => <TopHarnessesCard rows={[]} />);
    expect(screen.getByText('No requests in this range')).toBeDefined();
  });
});

describe('attentionItems', () => {
  const groups = [
    {
      provider: 'openai',
      auth_type: 'api_key',
      connections: [
        { id: 'c1', label: 'Default' },
        { id: 'c2', label: 'backup' },
        { id: 'c3', label: '' },
      ],
    },
    {
      provider: 'custom:123',
      auth_type: 'api_key',
      display_name: 'My Gateway',
      connections: [{ id: 'c4', label: 'Default' }],
    },
  ];
  const rel = [
    { provider: 'openai', auth_type: 'api_key', key_label: null, attempts: 10, succeeded: 8 },
    { provider: 'openai', auth_type: 'api_key', key_label: 'Backup', attempts: 10, succeeded: 5 },
    {
      provider: 'custom',
      auth_type: 'api_key',
      key_label: 'Default',
      attempts: 4,
      succeeded: null,
    },
  ];

  it('keeps failing connections, worst first, with readable names', () => {
    const items = attentionItems(groups, rel, '7d', (id) => (id === 'openai' ? 'OpenAI' : id));
    expect(items.map((i) => i.label)).toEqual(['OpenAI · backup', 'OpenAI', 'OpenAI']);
    expect(items[0]!.detail).toBe('5 failed');
    expect(items[0]!.href).toBe('/messages?connections=c2&range=7d&attempts=has_failed');
  });

  it('caps the list at three', () => {
    const many = Array.from({ length: 5 }, (_, n) => ({ id: `x${n}`, label: `k${n}` }));
    const r = many.map((c) => ({
      provider: 'openai',
      auth_type: 'api_key',
      key_label: c.label,
      attempts: 2,
      succeeded: 1,
    }));
    expect(
      attentionItems(
        [{ provider: 'openai', auth_type: 'api_key', connections: many }],
        r,
        '7d',
        (i) => i,
      ),
    ).toHaveLength(3);
  });
});

describe('NeedsAttentionCard', () => {
  it('renders items and the empty state', () => {
    const { unmount } = render(() => (
      <NeedsAttentionCard
        items={[{ label: 'OpenAI', detail: '2 failed', href: '/x' }]}
        range="7d"
      />
    ));
    expect(screen.getByText('2 failed').closest('a')!.getAttribute('href')).toBe('/x');
    unmount();
    render(() => <NeedsAttentionCard items={[]} range="7d" />);
    expect(screen.getByText('All connections are healthy')).toBeDefined();
  });
});

describe('StarNudgeCard', () => {
  it('hides below the threshold', () => {
    render(() => <StarNudgeCard requests={99} />);
    expect(screen.queryByText('Star on GitHub')).toBeNull();
  });

  it('shows the count and stays hidden once dismissed', () => {
    const { unmount } = render(() => <StarNudgeCard requests={1500} />);
    expect(screen.getByText(/requests with TierGates/)).toBeDefined();
    fireEvent.click(screen.getByLabelText('Dismiss star card'));
    expect(screen.queryByText('Star on GitHub')).toBeNull();
    expect(localStorage.getItem(STAR_CARD_DISMISSED_KEY)).toBe('1');
    unmount();
    render(() => <StarNudgeCard requests={1500} />);
    expect(screen.queryByText('Star on GitHub')).toBeNull();
  });
});

describe('OverviewCustomize', () => {
  it('opens, toggles, resets, and closes on outside click and Escape', () => {
    const onToggle = vi.fn();
    const onReset = vi.fn();
    render(() => (
      <OverviewCustomize prefs={defaultOverviewPrefs()} onToggle={onToggle} onReset={onReset} />
    ));
    const btn = screen.getByText('Customize');
    fireEvent.click(btn);
    const box = screen.getByText('Model usage').closest('label')!.querySelector('input')!;
    fireEvent.click(box);
    expect(onToggle).toHaveBeenCalledWith('modelUsage', true);
    fireEvent.click(screen.getByText('Reset to default'));
    expect(onReset).toHaveBeenCalled();
    fireEvent.mouseDown(screen.getByText('Model usage'));
    expect(screen.queryByText('Reset to default')).not.toBeNull();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByText('Reset to default')).toBeNull();
    fireEvent.click(btn);
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(screen.queryByText('Reset to default')).not.toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('Reset to default')).toBeNull();
  });
});
