import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@solidjs/testing-library';

const mockGetOverview = vi.fn();
const mockListHeaderTiers = vi.fn();
vi.mock('../../src/services/api.js', () => ({
  getOverview: (...a: unknown[]) => mockGetOverview(...a),
}));
vi.mock('../../src/services/api/header-tiers.js', () => ({
  listHeaderTiers: (...a: unknown[]) => mockListHeaderTiers(...a),
}));

import HarnessSummaryStrip from '../../src/components/HarnessSummaryStrip';

const overview = (messages: number, cost: number, reliability: unknown) => ({
  summary: { messages: { value: messages }, cost_today: { value: cost } },
  request_reliability: reliability,
});

const values = () =>
  Array.from(document.querySelectorAll('.harness-summary__value')).map((v) => v.textContent);

describe('HarnessSummaryStrip', () => {
  beforeEach(() => {
    mockGetOverview.mockReset();
    mockListHeaderTiers.mockReset();
  });

  it('shows 7-day requests, cost, success rate and rule count', async () => {
    mockGetOverview.mockResolvedValue(overview(1234, 9.561, { total: 10, success_rate: 98.24 }));
    mockListHeaderTiers.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
    render(() => <HarnessSummaryStrip agentName="demo" />);
    await waitFor(() => expect(values()).toEqual(['1.2k', '$9.56', '98.2%', '2']));
    expect(mockGetOverview).toHaveBeenCalledWith('7d', 'demo');
    expect(screen.getByText('Requests · 7d')).toBeDefined();
  });

  it('shows dashes when there is no traffic, no cost and rules fail to load', async () => {
    mockGetOverview.mockResolvedValue(overview(0, -1, { total: 0, success_rate: 0 }));
    mockListHeaderTiers.mockRejectedValue(new Error('nope'));
    render(() => <HarnessSummaryStrip agentName="demo" />);
    await waitFor(() => expect(values()).toEqual(['0', '—', '—', '0']));
  });

  it('shows dashes while loading and when reliability is missing', async () => {
    let resolve!: (v: unknown) => void;
    mockGetOverview.mockReturnValue(new Promise((r) => (resolve = r)));
    mockListHeaderTiers.mockReturnValue(new Promise(() => {}));
    render(() => <HarnessSummaryStrip agentName="demo" />);
    expect(values()).toEqual(['—', '—', '—', '—']);
    resolve(overview(5, 0, null));
    await waitFor(() => expect(values()).toEqual(['5', '$0.00', '—', '—']));
  });
});
