import { ReleaseInfronCustomAlias1803900000000 } from './1803900000000-ReleaseInfronCustomAlias';

describe('ReleaseInfronCustomAlias1803900000000', () => {
  const migration = new ReleaseInfronCustomAlias1803900000000();

  it('clears only the aliases Infron now reserves', async () => {
    const query = jest.fn();
    await migration.up({ query } as never);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][0]).toContain("IN ('infron', 'infron-ai', 'onerouter')");
  });

  it('has nothing to restore', async () => {
    await expect(migration.down()).resolves.toBeUndefined();
  });
});
