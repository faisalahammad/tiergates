import { render, screen } from '@solidjs/testing-library';
import { describe, expect, it, vi } from 'vitest';
import MessageTable from '../../src/components/MessageTable';
import type { MessageRow } from '../../src/components/message-table-types';

vi.mock('@solidjs/router', () => ({
  A: (props: any) => (
    <a href={props.href} aria-label={props['aria-label']} title={props.title}>
      {props.children}
    </a>
  ),
}));

const baseRow: MessageRow = {
  id: 'msg-1',
  timestamp: '2026-07-08T16:10:25.191Z',
  agent_name: 'demo-agent',
  model: 'auto',
  input_tokens: 0,
  output_tokens: 0,
  total_tokens: 0,
  cost: 0,
  status: 'error',
};

function renderStatus(row: Partial<MessageRow>) {
  render(() => (
    <MessageTable
      items={[{ ...baseRow, ...row }]}
      columns={['status']}
      customProviderName={() => undefined}
    />
  ));
}

describe('MessageTable status labels', () => {
  it('keeps other TierGates policy failures labelled as custom limits', () => {
    renderStatus({
      error_origin: 'policy',
      error_class: 'limit_exceeded',
      error_http_status: null,
    });

    const link = screen.getByLabelText('Failed') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/harnesses/demo-agent/limits');
    expect(link.getAttribute('title')).toBe('TierGates usage limit reached - open your limits');
  });
});
