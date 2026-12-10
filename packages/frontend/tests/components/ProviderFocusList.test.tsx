import { fireEvent, render, screen } from '@solidjs/testing-library';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/components/ProviderIcon.jsx', () => ({ providerIcon: () => null }));
vi.mock('../../src/components/Sparkline.jsx', () => ({
  default: (props: { data: number[] }) => <span data-testid="spark">{props.data.length}</span>,
}));
vi.mock('../../src/services/formatters.js', () => ({
  customProviderColor: () => '#123456',
  formatNumber: (value: number) => String(value),
  formatCost: (value: number) => (value < 0 ? null : `$${value.toFixed(2)}`),
  formatTimeAgo: () => '2m ago',
}));

import ProviderFocusList, {
  type ProviderFocusRow,
  type ProviderTypeFilter,
} from '../../src/components/ProviderFocusList';

const row = (over: Partial<ProviderFocusRow>): ProviderFocusRow => ({
  id: 'c1',
  markId: 'anthropic',
  name: 'Anthropic',
  label: 'main',
  authType: 'api_key',
  active: true,
  spark: [0, 2, 3],
  cost: 31.4,
  successRate: 0.991,
  lastUsed: '2026-12-10T00:00:00Z',
  ...over,
});

const rows = [
  row({}),
  row({
    id: 'c2',
    name: 'OpenAI',
    label: 'Codex',
    authType: 'subscription',
    cost: null,
    successRate: null,
    spark: [0, 0],
    lastUsed: null,
    active: false,
  }),
];

const setup = (over: Record<string, unknown> = {}) => {
  const props = {
    rows,
    totals: { cost: 31.4, attempts: 120, successRate: 0.95 },
    filter: 'all' as ProviderTypeFilter,
    onFilter: vi.fn(),
    showLocal: false,
    loading: false,
    canAdd: true,
    onAdd: vi.fn(),
    onAddCustom: vi.fn(),
    onOpen: vi.fn(),
    ...over,
  };
  render(() => <ProviderFocusList {...props} />);
  return props;
};

const pillLabels = () =>
  Array.from(
    screen.getByRole('navigation', { name: 'Connection types' }).querySelectorAll('button'),
    (b) => b.textContent,
  );

describe('ProviderFocusList', () => {
  it('lists every connection with totals, type, trend, cost and success', () => {
    setup();
    expect(pillLabels()).toEqual(['All 2', 'Subscription 1', 'Usage-based 1']);
    expect(screen.getByText('$31.40', { selector: '.harness-summary__value' })).toBeDefined();
    expect(screen.getByText('120')).toBeDefined();
    expect(screen.getByText('95.0%')).toBeDefined();
    expect(screen.getByText('99.1%')).toBeDefined();
    expect(screen.getByText('Inactive')).toBeDefined();
    expect(screen.getAllByTestId('spark')).toHaveLength(1);
    expect(screen.getByText('2m ago')).toBeDefined();
    // The subscription row: no trend, no cost, no success rate, never used.
    expect(screen.getAllByText('—')).toHaveLength(4);
  });

  it('shows the Local pill when self-hosted, and passes clicks up', () => {
    const props = setup({ showLocal: true });
    expect(pillLabels()).toContain('Local 0');
    fireEvent.click(screen.getByText('Subscription 1'));
    expect(props.onFilter).toHaveBeenCalledWith('subscription');
    fireEvent.click(screen.getByText('Add provider'));
    fireEvent.click(screen.getByText('Add custom provider'));
    expect(props.onAdd).toHaveBeenCalled();
    expect(props.onAddCustom).toHaveBeenCalled();
  });

  it('opens a connection by click, Enter or Space, and ignores other keys', () => {
    const props = setup();
    const rowEl = screen.getByText('Anthropic').closest('tr')!;
    fireEvent.click(rowEl);
    fireEvent.keyDown(rowEl, { key: 'Enter' });
    fireEvent.keyDown(rowEl, { key: ' ' });
    fireEvent.keyDown(rowEl, { key: 'a' });
    expect(props.onOpen).toHaveBeenCalledTimes(3);
    expect(props.onOpen).toHaveBeenCalledWith('c1');
  });

  it('filters to one type and hides cost outside usage-based', () => {
    setup({ filter: 'subscription' });
    expect(screen.queryByText('Anthropic')).toBeNull();
    expect(screen.getByText('OpenAI')).toBeDefined();
    expect(screen.queryByText('Cost · 30d')).toBeNull();
    expect(screen.queryByText('Add custom provider')).toBeNull();
  });

  it('shows the Local pill when a local connection exists, even in cloud', () => {
    setup({ rows: [...rows, row({ id: 'c3', authType: 'local', name: 'Ollama' })] });
    expect(pillLabels()).toContain('Local 1');
  });

  it('shows placeholders while usage loads and $0.00 for an unformattable cost', () => {
    setup({
      loading: true,
      rows: [row({ cost: -1 })],
      totals: { cost: -1, attempts: 0, successRate: null },
    });
    expect(screen.getAllByText('…')).toHaveLength(3);
    expect(screen.getByText('$0.00')).toBeDefined();
  });

  it('falls back to $0.00 for the cost total once loaded', () => {
    setup({ rows: [row({})], totals: { cost: -1, attempts: 0, successRate: null } });
    expect(screen.getByText('$0.00', { selector: '.harness-summary__value' })).toBeDefined();
  });

  it('shows an empty state for a type with no connections', () => {
    setup({ filter: 'local', showLocal: true });
    expect(screen.getByText(/No local connections yet/)).toBeDefined();
  });

  it('shows a plain empty state when there are no connections at all', () => {
    setup({ rows: [], canAdd: false });
    expect(screen.getByText(/No connections yet/)).toBeDefined();
    expect((screen.getByText('Add provider') as HTMLButtonElement).disabled).toBe(true);
  });

  it('keeps an unknown type label as is', () => {
    setup({ rows: [row({ authType: 'other' })] });
    expect(screen.getByText('other')).toBeDefined();
  });
});
