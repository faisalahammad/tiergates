import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@solidjs/testing-library';

vi.mock('@solidjs/router', () => ({
  A: (props: any) => <a href={props.href}>{props.children}</a>,
}));
vi.mock('../../src/components/Sparkline.jsx', () => ({
  default: () => <div data-testid="sparkline" />,
}));

import HarnessFocusList, { type HarnessListItem } from '../../src/components/HarnessFocusList';

const item = (name: string, extra: Partial<HarnessListItem> = {}): HarnessListItem => ({
  agent_name: name,
  message_count: 1,
  last_active: '2024-01-01T00:00:00Z',
  total_cost: 1,
  total_tokens: 10,
  sparkline: [1],
  ...extra,
});

const AGENTS = [
  item('bravo', { sparkline: [5], message_count: 3, last_active: '2024-01-03', total_cost: 2 }),
  item('alpha', { sparkline: [9], message_count: 1, last_active: '2024-01-01', total_cost: 7 }),
  item('charlie', {
    display_name: 'Charlie Bot',
    agent_category: 'coding',
    agent_platform: 'claude-code',
    sparkline: [5],
    message_count: 8,
    last_active: '2024-01-02',
    total_cost: 1,
  }),
  item('idle-one', { sparkline: [], last_active: '', total_cost: -1 }),
];

const names = (c: HTMLElement) => [...c.querySelectorAll('tbody a')].map((a) => a.textContent);
const setup = (props: Partial<{ query: string; sort: any }> = {}) =>
  render(() => (
    <HarnessFocusList
      agents={AGENTS}
      query={props.query ?? ''}
      sort={props.sort ?? 'active'}
      actionItems={() => [{ label: 'Delete', onClick: () => {} }]}
    />
  ));

describe('HarnessFocusList', () => {
  it.each([
    ['active', ['alpha', 'Charlie Bot', 'bravo']],
    ['recent', ['bravo', 'Charlie Bot', 'alpha']],
    ['cost', ['alpha', 'bravo', 'Charlie Bot']],
    ['name', ['alpha', 'bravo', 'Charlie Bot']],
  ])('sorts by %s', (sort, expected) => {
    const { container } = setup({ sort });
    expect(names(container)).toEqual(expected);
  });

  it('folds idle harnesses away until opened', () => {
    const { container } = setup();
    const toggle = screen.getByRole('button', { name: /Show 1 idle harness/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(names(container)).not.toContain('idle-one');

    fireEvent.click(toggle);
    expect(names(container)).toContain('idle-one');
    const idleRow = container.querySelector('a[href="/harnesses/idle-one"]')!.closest('tr')!;
    expect(idleRow.textContent).toContain('—');
    expect(idleRow.querySelector('[data-testid="sparkline"]')).toBeNull();
    expect(screen.getByRole('button', { name: /Hide 1 idle harness/ })).toBeTruthy();
  });

  it('pluralises the idle label', () => {
    render(() => (
      <HarnessFocusList
        agents={[item('a', { sparkline: [0] }), item('b', { sparkline: [] })]}
        query=""
        sort="name"
        actionItems={() => []}
      />
    ));
    expect(screen.getByRole('button', { name: /Show 2 idle harnesses/ })).toBeTruthy();
  });

  it('matches search on display name and agent name, and shows idle matches', () => {
    const a = setup({ query: 'charlie' });
    expect(names(a.container)).toEqual(['Charlie Bot']);
    expect(a.container.textContent).toContain('Coding Assistant');
    a.unmount();

    const b = setup({ query: 'idle' });
    expect(names(b.container)).toEqual(['idle-one']);
  });

  it('says when nothing matches', () => {
    const { container } = setup({ query: '  zzz ' });
    expect(container.textContent).toContain('No harnesses match "zzz"');
  });
});
