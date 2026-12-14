import { AddModelUsageDaily1803800000000 } from './1803800000000-AddModelUsageDaily';

describe('AddModelUsageDaily1803800000000', () => {
  const queryRunner = { query: jest.fn().mockResolvedValue([]) };

  beforeEach(() => queryRunner.query.mockClear());

  it('creates the table and copies already counted attempts', async () => {
    await new AddModelUsageDaily1803800000000().up(queryRunner as never);

    const [create, backfill] = queryRunner.query.mock.calls;
    expect(create[0]).toContain('CREATE TABLE IF NOT EXISTS "model_usage_daily"');
    expect(backfill[0]).toContain('INSERT INTO "model_usage_daily"');
    expect(backfill[0]).toContain('pa."agent_usage_rolled_up_at" IS NOT NULL');
    expect(backfill[1]).toEqual([expect.any(String)]);
  });

  it('drops the table', async () => {
    await new AddModelUsageDaily1803800000000().down(queryRunner as never);

    expect(queryRunner.query).toHaveBeenCalledWith('DROP TABLE IF EXISTS "model_usage_daily"');
  });
});
