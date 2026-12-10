import { QueryRunner } from 'typeorm';
import { AddInstanceTimeFormat1803500000000 } from './1803500000000-AddInstanceTimeFormat';

describe('AddInstanceTimeFormat1803500000000', () => {
  const run = async (direction: 'up' | 'down') => {
    const query = jest.fn().mockResolvedValue(undefined);
    await new AddInstanceTimeFormat1803500000000()[direction]({
      query,
    } as unknown as QueryRunner);
    return query.mock.calls.map((call) => call[0] as string).join('\n');
  };

  it('adds the column with a 24-hour default and a check constraint', async () => {
    const sql = await run('up');
    expect(sql).toContain(`"time_format" varchar NOT NULL DEFAULT '24h'`);
    expect(sql).toContain(`CHECK ("time_format" IN ('24h', '12h'))`);
  });

  it('drops the constraint and the column', async () => {
    const sql = await run('down');
    expect(sql).toContain('DROP CONSTRAINT IF EXISTS "CHK_install_metadata_time_format"');
    expect(sql).toContain('DROP COLUMN IF EXISTS "time_format"');
  });
});
