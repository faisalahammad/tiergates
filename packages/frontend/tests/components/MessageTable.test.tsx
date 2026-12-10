import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@solidjs/testing-library';
import type { MessageRow } from '../../src/components/message-table-types';
import { REQUEST_COLUMNS, withAgentColumn } from '../../src/components/message-table-types';

vi.mock('@solidjs/router', () => ({
  A: (props: any) => (
    <a href={props.href} class={props.class}>
      {props.children}
    </a>
  ),
}));

vi.mock('../../src/services/formatters.js', () => ({
  formatCost: (v: number) => (v < 0 ? null : `$${v.toFixed(2)}`),
  formatNumber: (v: number) => String(v),
  formatStatus: (s: string) => s,
  formatErrorOrigin: (o: string | null | undefined) => o ?? null,
  formatTime: (t: string) => t,
  formatDuration: (ms: number) => `${ms}ms`,
  formatErrorMessage: (s: string) => s,
  customProviderColor: () => '#6366f1',
}));

vi.mock('../../src/services/routing-utils.js', () => ({
  inferProviderFromModel: (m: string) => {
    if (m.startsWith('gpt')) return 'openai';
    if (m.startsWith('claude')) return 'anthropic';
    if (m.startsWith('custom:')) return 'custom';
    // Mirror the real heuristic: tagless Ollama models have a colon
    if (!m.includes('/') && /:/.test(m)) return 'ollama';
    if (m.startsWith('deepseek-')) return 'deepseek';
    return null;
  },
  inferProviderName: (m: string) => {
    if (m.startsWith('gpt')) return 'OpenAI';
    if (m.startsWith('claude')) return 'Anthropic';
    return m;
  },
  resolveProviderId: (dbProvider: string) => {
    if (!dbProvider) return undefined;
    // Mirror the real helper: custom:<uuid> is returned unchanged so the
    // caller can bucket per-custom-provider.
    if (dbProvider.startsWith('custom:')) return dbProvider;
    const map: Record<string, string> = {
      openai: 'openai',
      anthropic: 'anthropic',
      'ollama-cloud': 'ollama-cloud',
      ollama: 'ollama',
    };
    return map[dbProvider.toLowerCase()];
  },
  stripCustomPrefix: (m: string) => m.replace(/^custom:[^/]+\//, ''),
}));

vi.mock('../../src/services/providers.js', () => ({
  PROVIDERS: [
    { id: 'openai', name: 'OpenAI' },
    { id: 'anthropic', name: 'Anthropic' },
    { id: 'ollama-cloud', name: 'Ollama Cloud' },
    { id: 'ollama', name: 'Ollama' },
  ],
}));

vi.mock('../../src/services/model-display.js', () => ({
  getModelDisplayName: (slug: string) => slug,
}));

vi.mock('../../src/components/ProviderIcon.jsx', () => ({
  providerIcon: (id: string) => <span data-testid={`icon-${id}`} />,
  customProviderLogo: () => null,
}));

vi.mock('../../src/components/AuthBadge.js', () => ({
  authBadgeFor: (authType: string | null | undefined) =>
    authType ? <span data-testid={`auth-${authType}`} /> : null,
  authLabel: (authType: string | null | undefined) =>
    authType === 'subscription' ? 'Subscription' : 'API Key',
}));

vi.mock('../../src/components/InfoTooltip.jsx', () => ({
  default: (props: any) => <span data-testid="info-tooltip" title={props.text} />,
}));

vi.mock('../../src/components/MessageDetails.jsx', () => ({
  // Reads `onOpenMessage` so the lazy prop getter that threads it through
  // MessageTable is exercised.
  default: (props: any) => (
    <div
      data-testid="message-details"
      data-id={props.messageId}
      data-has-open={props.onOpenMessage ? 'yes' : 'no'}
    />
  ),
}));

import MessageTable from '../../src/components/MessageTable';

function makeRow(overrides: Partial<MessageRow> = {}): MessageRow {
  return {
    id: 'abc12345-6789',
    timestamp: '2026-02-16 10:00:00',
    agent_name: 'test-agent',
    model: 'gpt-4o',
    input_tokens: 100,
    output_tokens: 50,
    total_tokens: 150,
    cost: 0.05,
    status: 'ok',
    ...overrides,
  };
}

describe('MessageTable', () => {
  describe('column configuration', () => {
    it('renders the request columns, naming the icon-only status column for screen readers', () => {
      const { container } = render(() => (
        <MessageTable items={[]} columns={REQUEST_COLUMNS} agentName="agent-1" />
      ));
      const headers = [...container.querySelectorAll('th')];
      expect(headers.map((h) => h.textContent)).toEqual([
        'Status',
        'Time',
        'Model',
        'Tokens',
        'Cache',
        'Cost',
        'Latency',
      ]);
      expect(headers[0]!.querySelector('.sr-only')).not.toBeNull();
      expect(container.querySelector('[data-testid="info-tooltip"]')).toBeNull();
    });

    it('explains the tokens column when header tooltips are on', () => {
      const { container } = render(() => (
        <MessageTable items={[]} columns={REQUEST_COLUMNS} agentName="agent-1" showHeaderTooltips />
      ));
      expect(container.querySelectorAll('[data-testid="info-tooltip"]').length).toBe(1);
    });

    it('puts the harness column after the model', () => {
      expect(withAgentColumn(REQUEST_COLUMNS).slice(2, 4)).toEqual(['model', 'agent']);
    });

    it('renders same number of columns for each row as headers', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow()]}
          columns={withAgentColumn(REQUEST_COLUMNS)}
          agentName="agent-1"
        />
      ));
      expect(container.querySelectorAll('tbody td').length).toBe(
        container.querySelectorAll('th').length,
      );
    });
  });

  describe('data rendering', () => {
    it('renders the time above the date', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ timestamp: new Date(2026, 1, 16, 10).toISOString() })]}
          columns={['date']}
          agentName="agent-1"
        />
      ));
      expect(container.querySelector('td')!.textContent).toMatch(/10:00:00Feb 16/);
    });

    it('renders a dash for an unreadable timestamp', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow({ timestamp: '' })]} columns={['date']} />
      ));
      expect(container.querySelector('td')!.textContent).toBe('\u2014');
    });

    it('renders heartbeat icon when routing_reason is heartbeat', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ routing_reason: 'heartbeat' })]}
          columns={['status']}
          agentName="agent-1"
        />
      ));
      expect(container.querySelector('[title="Heartbeat"]')).not.toBeNull();
    });

    it('renders cost value', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow({ cost: 1.5 })]} columns={['cost']} agentName="agent-1" />
      ));
      expect(container.textContent).toContain('$1.50');
    });

    it('renders flat-fee subscription cost as $0.00 when cost is null', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ auth_type: 'subscription', cost: null })]}
          columns={['cost']}
          agentName="agent-1"
        />
      ));
      expect(container.textContent).toContain('$0.00');
      expect(container.querySelector('[title="Included in subscription"]')).not.toBeNull();
    });

    it('renders the per-request cost for OpenCode-Go-style subscriptions', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ auth_type: 'subscription', cost: 0.013636 })]}
          columns={['cost']}
          agentName="agent-1"
        />
      ));
      expect(container.textContent).toContain('$0.01');
      expect(container.querySelector('[title^="Per-request subscription cost:"]')).not.toBeNull();
    });

    it('renders em dash for null cost', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow({ cost: null })]} columns={['cost']} agentName="agent-1" />
      ));
      expect(container.textContent).toContain('\u2014');
    });

    it('renders total tokens', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ total_tokens: 1500 })]}
          columns={['totalTokens']}
          agentName="agent-1"
        />
      ));
      expect(container.textContent).toContain('1500');
    });

    it('renders input and output tokens under the total', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ total_tokens: 280, input_tokens: 200, output_tokens: 80 })]}
          columns={['totalTokens']}
          agentName="agent-1"
        />
      ));
      expect(container.querySelector('[title="Input / output tokens"]')!.textContent).toBe(
        '200 / 80',
      );
    });

    it('omits the input / output line when no tokens were used', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ total_tokens: null, input_tokens: null, output_tokens: null })]}
          columns={['totalTokens']}
          agentName="agent-1"
        />
      ));
      expect(container.querySelector('[title="Input / output tokens"]')).toBeNull();
      expect(container.querySelector('td')!.textContent).toBe('\u2014');
    });

    it.each([
      [{ input_tokens: 5, output_tokens: null }, '5 / 0'],
      [{ input_tokens: null, output_tokens: 7 }, '0 / 7'],
    ])('treats a missing side as zero: %o', (tokens, text) => {
      const { container } = render(() => (
        <MessageTable items={[makeRow(tokens)]} columns={['totalTokens']} />
      ));
      expect(container.querySelector('[title="Input / output tokens"]')!.textContent).toBe(text);
    });

    it('renders cache read above cache write', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ cache_read_tokens: 500, cache_creation_tokens: 100 })]}
          columns={['cache']}
          agentName="agent-1"
        />
      ));
      expect(container.querySelector('[title="Cache read"]')!.textContent).toBe('R 500');
      expect(container.querySelector('[title="Cache write"]')!.textContent).toBe('W 100');
    });

    it.each([
      [{ cache_read_tokens: 3 }, 'R 3W 0'],
      [{ cache_creation_tokens: 4 }, 'R 0W 4'],
    ])('treats a missing cache side as zero: %o', (cache, text) => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ cache_read_tokens: null, cache_creation_tokens: null, ...cache })]}
          columns={['cache']}
        />
      ));
      expect(container.querySelector('td')!.textContent).toBe(text);
    });

    it('renders em dash for zero cache tokens', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ cache_read_tokens: 0, cache_creation_tokens: 0 })]}
          columns={['cache']}
          agentName="agent-1"
        />
      ));
      expect(container.textContent).toContain('\u2014');
    });

    it('renders duration', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ duration_ms: 450 })]}
          columns={['duration']}
          agentName="agent-1"
        />
      ));
      expect(container.textContent).toContain('450ms');
    });
  });

  describe('model column', () => {
    it('renders known provider icon and model name', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ model: 'gpt-4o' })]}
          columns={['model']}
          agentName="agent-1"
        />
      ));
      expect(container.querySelector('[data-testid="icon-openai"]')).not.toBeNull();
      expect(container.textContent).toContain('gpt-4o');
    });

    it('uses getModelDisplayName over display_name', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ model: 'gpt-4o', display_name: 'GPT-4o' })]}
          columns={['model']}
          agentName="agent-1"
        />
      ));
      // getModelDisplayName is mocked to strip custom prefix; for gpt-4o it returns as-is
      expect(container.textContent).toContain('gpt-4o');
    });

    it('uses stored provider over model-name inference for ollama-cloud tagged models', () => {
      const { container } = render(() => (
        <MessageTable
          items={[
            makeRow({ id: 'm1', model: 'gemma4:31b', provider: 'ollama-cloud' }),
            makeRow({ id: 'm2', model: 'deepseek-v3.2', provider: 'ollama-cloud' }),
            makeRow({ id: 'm3', model: 'kimi-k2:1t', provider: 'ollama-cloud' }),
          ]}
          columns={['model']}
          agentName="agent-1"
        />
      ));
      // All three rows should render the ollama-cloud icon, not ollama (colon
      // heuristic) or deepseek (prefix match).
      const cloudIcons = container.querySelectorAll('[data-testid="icon-ollama-cloud"]');
      expect(cloudIcons.length).toBe(3);
      expect(container.querySelector('[data-testid="icon-ollama"]')).toBeNull();
      expect(container.querySelector('[data-testid="icon-deepseek"]')).toBeNull();
    });

    it('falls back to model-name inference when provider field is absent (legacy rows)', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ model: 'gpt-4o', provider: null })]}
          columns={['model']}
          agentName="agent-1"
        />
      ));
      expect(container.querySelector('[data-testid="icon-openai"]')).not.toBeNull();
    });

    it('renders the custom avatar when the stored provider is a custom:<id> prefix', () => {
      // Regression guard: a row with stored provider = 'custom:abc' and
      // model = 'custom:abc/my-model' must render the custom letter avatar,
      // NOT the generic provider-icon branch. Without the isCustomProvider
      // check, provId becomes 'custom:abc' (from resolveProviderId) which
      // does not equal 'custom', so the custom branch would be skipped.
      const { container } = render(() => (
        <MessageTable
          items={[
            makeRow({
              model: 'custom:abc/my-model',
              provider: 'custom:abc',
              custom_provider_name: 'MyProvider',
            }),
          ]}
          columns={['model']}
          agentName="agent-1"
        />
      ));
      const avatar = container.querySelector('.provider-card__logo-letter');
      expect(avatar).not.toBeNull();
      expect(avatar!.textContent).toBe('M');
      // The text shows just the raw model — no `custom:` prefix, no name echo.
      expect(container.textContent).toContain('my-model');
      expect(container.textContent).not.toContain('custom:');
    });

    it('renders custom provider letter avatar', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ model: 'custom:abc/my-model', custom_provider_name: 'MyProvider' })]}
          columns={['model']}
          agentName="agent-1"
        />
      ));
      const avatar = container.querySelector('.provider-card__logo-letter');
      expect(avatar).not.toBeNull();
      expect(avatar!.textContent).toBe('M');
    });

    it('renders em dash for null model', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow({ model: null })]} columns={['model']} agentName="agent-1" />
      ));
      expect(container.textContent).toContain('\u2014');
    });

    it('renders routing tier badge', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ routing_tier: 'fast' })]}
          columns={['model']}
          agentName="agent-1"
        />
      ));
      const badge = container.querySelector('.tier-badge--fast');
      expect(badge).not.toBeNull();
      expect(badge!.textContent).toBe('fast');
    });

    it.each(['default', 'fallback', undefined])('shows no badge for the %s tier', (tier) => {
      const { container } = render(() => (
        <MessageTable items={[makeRow({ routing_tier: tier })]} columns={['model']} />
      ));
      expect(container.querySelector('.tier-badge')).toBeNull();
      expect(container.querySelector('.msg-cell__badge')).toBeNull();
    });

    it('renders direct routing tier badge in uppercase', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ routing_tier: 'direct' })]}
          columns={['model']}
          agentName="agent-1"
        />
      ));
      const badge = container.querySelector('.tier-badge--direct');
      expect(badge).not.toBeNull();
      expect(badge!.textContent).toBe('DIRECT');
    });

    it('renders specificity category badge (with underscores replaced) over tier badge', () => {
      const { container } = render(() => (
        <MessageTable
          items={[
            makeRow({
              routing_tier: 'fast',
              specificity_category: 'data_analysis',
            }),
          ]}
          columns={['model']}
          agentName="agent-1"
        />
      ));
      const specBadge = container.querySelector('.tier-badge--specificity');
      expect(specBadge).not.toBeNull();
      // underscores replaced with spaces
      expect(specBadge!.textContent).toBe('data analysis');
      // When specificity is set, the tier badge is NOT rendered alongside it.
      expect(container.querySelector('.tier-badge--fast')).toBeNull();
    });

    it('no longer renders a fallback badge in the model column (moved to Trigger)', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ fallback_from_model: 'claude-opus-4-6' })]}
          columns={['model']}
          agentName="agent-1"
        />
      ));
      expect(container.querySelector('.tier-badge--fallback')).toBeNull();
    });
  });

  describe('status column', () => {
    it.each([
      ['ok', 'Success', 'success'],
      ['error', 'Failed', 'failed'],
      ['rate_limited', 'Failed', 'failed'],
      ['fallback_error', 'Failed', 'failed'],
      ['pending', 'Pending', 'pending'],
      ['cancelled', 'Cancelled', 'cancelled'],
    ])('renders %s as the %s icon', (status, label, kind) => {
      const { container } = render(() => (
        <MessageTable items={[makeRow({ status })]} columns={['status']} agentName="agent-1" />
      ));
      const icon = container.querySelector('.status-icon')!;
      expect(icon.getAttribute('aria-label')).toBe(label);
      expect(icon.className).toContain(`status-icon--${kind}`);
      expect(icon.querySelector('svg')).not.toBeNull();
      expect(container.querySelector('td')!.textContent).toBe('');
      expect(container.querySelector('a')).toBeNull();
    });
  });

  describe('row configuration', () => {
    it('sets row id with rowIdPrefix', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ id: 'test-id-123' })]}
          columns={['date']}
          agentName="agent-1"
          rowIdPrefix="msg-"
        />
      ));
      const row = container.querySelector('tr[id="msg-test-id-123"]');
      expect(row).not.toBeNull();
    });

    it('does not set row id when rowIdPrefix is omitted', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow()]} columns={['date']} agentName="agent-1" />
      ));
      const bodyRow = container.querySelector('tbody tr');
      expect(bodyRow!.getAttribute('id')).toBeNull();
    });
  });

  describe('expand details', () => {
    it('renders chevron button for each row when expandable', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow(), makeRow({ id: 'row-2' })]}
          columns={['date']}
          agentName="agent-1"
          expandable
        />
      ));
      const buttons = container.querySelectorAll('.msg-detail__chevron-btn');
      expect(buttons.length).toBe(2);
    });

    it('has as many headers as cells when rows open a drawer', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow()]} columns={['date']} expandable onRowSelect={vi.fn()} />
      ));
      expect(container.querySelectorAll('th').length).toBe(1);
      expect(container.querySelectorAll('tbody td').length).toBe(1);
    });

    it('does not render chevron when expandable is false', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow()]} columns={['date']} agentName="agent-1" />
      ));
      expect(container.querySelector('.msg-detail__chevron-btn')).toBeNull();
      expect(container.querySelector('.msg-detail__chevron-th')).toBeNull();
    });

    it('expands details panel when chevron is clicked', async () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow()]} columns={['date']} agentName="agent-1" expandable />
      ));
      expect(container.querySelector('[data-testid="message-details"]')).toBeNull();
      const btn = container.querySelector('.msg-detail__chevron-btn') as HTMLButtonElement;
      fireEvent.click(btn);
      expect(container.querySelector('[data-testid="message-details"]')).not.toBeNull();
    });

    it('collapses details panel on second click', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow()]} columns={['date']} agentName="agent-1" expandable />
      ));
      const btn = container.querySelector('.msg-detail__chevron-btn') as HTMLButtonElement;
      fireEvent.click(btn);
      expect(container.querySelector('[data-testid="message-details"]')).not.toBeNull();
      fireEvent.click(btn);
      expect(container.querySelector('[data-testid="message-details"]')).toBeNull();
    });

    it('adds open class to chevron button when expanded', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow()]} columns={['date']} agentName="agent-1" expandable />
      ));
      const btn = container.querySelector('.msg-detail__chevron-btn') as HTMLElement;
      expect(btn.classList.contains('msg-detail__chevron-btn--open')).toBe(false);
      fireEvent.click(btn);
      expect(btn.classList.contains('msg-detail__chevron-btn--open')).toBe(true);
    });

    it('passes correct messageId to MessageDetails', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ id: 'specific-msg-id' })]}
          columns={['date']}
          agentName="agent-1"
          expandable
        />
      ));
      const btn = container.querySelector('.msg-detail__chevron-btn') as HTMLButtonElement;
      fireEvent.click(btn);
      const details = container.querySelector('[data-testid="message-details"]');
      expect(details).not.toBeNull();
      expect(details!.getAttribute('data-id')).toBe('specific-msg-id');
    });

    it('threads onOpenMessage through to the expanded MessageDetails', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow()]}
          columns={['date']}
          agentName="agent-1"
          expandable
          onOpenMessage={vi.fn()}
        />
      ));
      const btn = container.querySelector('.msg-detail__chevron-btn') as HTMLButtonElement;
      fireEvent.click(btn);
      const details = container.querySelector('[data-testid="message-details"]');
      expect(details!.getAttribute('data-has-open')).toBe('yes');
    });

    it('sets aria-label on chevron button', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow()]} columns={['date']} agentName="agent-1" expandable />
      ));
      const btn = container.querySelector('.msg-detail__chevron-btn') as HTMLElement;
      expect(btn.getAttribute('aria-label')).toBe('Expand details');
      fireEvent.click(btn);
      expect(btn.getAttribute('aria-label')).toBe('Collapse details');
    });

    it('expands the panel when the row body (a non-interactive cell) is clicked', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow()]} columns={['date']} agentName="agent-1" expandable />
      ));
      expect(container.querySelector('[data-testid="message-details"]')).toBeNull();
      // Click a plain cell — the click bubbles to the row handler and toggles.
      const cell = container.querySelector('.msg-row--clickable td') as HTMLElement;
      fireEvent.click(cell);
      expect(container.querySelector('[data-testid="message-details"]')).not.toBeNull();
    });

    it('does not expand when an interactive element inside the row is clicked', () => {
      // A Manifest policy-limit row renders an <a> link to the limits page.
      // Clicking it must NOT toggle the row (the handler bails on
      // button/a/[role=button]).
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ status: 'error', error_origin: 'policy', agent_name: 'my-agent' })]}
          columns={['status']}
          agentName="my-agent"
          expandable
        />
      ));
      const link = container.querySelector('.msg-row--clickable a') as HTMLElement;
      expect(link).not.toBeNull();
      fireEvent.click(link);
      expect(container.querySelector('[data-testid="message-details"]')).toBeNull();
    });
  });

  describe('consistency guarantees', () => {
    it('supports custom column subsets for future pages', () => {
      const { container } = render(() => (
        <MessageTable
          items={[makeRow({ duration_ms: 300 })]}
          columns={['date', 'cost', 'totalTokens', 'duration', 'status']}
          agentName="agent-1"
        />
      ));
      const headers = container.querySelectorAll('th');
      expect(headers.length).toBe(5);
      expect(headers[0]!.textContent).toContain('Time');
      expect(headers[1]!.textContent).toContain('Cost');
      expect(headers[2]!.textContent).toContain('Tokens');
      expect(headers[3]!.textContent).toContain('Latency');
      expect(headers[4]!.textContent).toContain('Status');
    });
  });

  describe('agent column (global mode)', () => {
    it('renders Agent column header when agent column is in columns list', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow({ agent_name: 'my-agent' })]} columns={['agent', 'date']} />
      ));
      const headers = container.querySelectorAll('th');
      expect(headers[0]!.textContent).toContain('Harness');
      expect(headers[1]!.textContent).toContain('Time');
    });

    it('renders agent_name value in agent cell', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow({ agent_name: 'my-agent' })]} columns={['agent']} />
      ));
      expect(container.textContent).toContain('my-agent');
    });

    it('renders em dash when agent_name is null', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow({ agent_name: null })]} columns={['agent']} />
      ));
      expect(container.textContent).toContain('—');
    });

    it('works without agentName prop (global mode)', () => {
      const { container } = render(() => (
        <MessageTable items={[makeRow()]} columns={['date', 'status']} />
      ));
      expect(container.querySelector('.data-table')).not.toBeNull();
    });
  });
});
