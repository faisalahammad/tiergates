import { QueryRunner } from 'typeorm';
import { AddInstanceProxyLimits1803600000000 } from './1803600000000-AddInstanceProxyLimits';

describe('AddInstanceProxyLimits1803600000000', () => {
  const run = async (direction: 'up' | 'down') => {
    const query = jest.fn().mockResolvedValue(undefined);
    await new AddInstanceProxyLimits1803600000000()[direction]({
      query,
    } as unknown as QueryRunner);
    return query.mock.calls.map((call) => call[0] as string).join('\n');
  };

  it('adds three nullable positive integer columns', async () => {
    const sql = await run('up');
    for (const column of [
      'proxy_concurrency_max',
      'proxy_rate_max_requests',
      'proxy_ip_rate_max_requests',
    ]) {
      expect(sql).toContain(`ADD COLUMN IF NOT EXISTS "${column}" integer`);
      expect(sql).toContain(`CHECK ("${column}" IS NULL OR "${column}" > 0)`);
    }
  });

  it('drops the constraints and the columns', async () => {
    const sql = await run('down');
    expect(sql).toContain('DROP CONSTRAINT IF EXISTS "CHK_install_metadata_proxy_concurrency_max"');
    expect(sql).toContain('DROP COLUMN IF EXISTS "proxy_ip_rate_max_requests"');
  });
});
