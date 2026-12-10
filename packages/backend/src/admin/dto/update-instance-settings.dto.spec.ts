import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateInstanceSettingsDto } from './update-instance-settings.dto';

async function errorsFor(body: Record<string, unknown>) {
  const errors = await validate(plainToInstance(UpdateInstanceSettingsDto, body));
  return errors.map((error) => error.property);
}

describe('UpdateInstanceSettingsDto', () => {
  it('accepts every listed retention window and null', async () => {
    for (const days of [1, 7, 15, 30, 60, 90, null]) {
      expect(await errorsFor({ logRetentionDays: days })).toEqual([]);
    }
  });

  it('rejects other windows', async () => {
    expect(await errorsFor({ logRetentionDays: 14 })).toEqual(['logRetentionDays']);
    expect(await errorsFor({ logRetentionDays: '7' })).toEqual(['logRetentionDays']);
  });

  it('accepts only the two clocks, and never null', async () => {
    expect(await errorsFor({ timeFormat: '12h' })).toEqual([]);
    expect(await errorsFor({ timeFormat: '24h' })).toEqual([]);
    expect(await errorsFor({})).toEqual([]);
    expect(await errorsFor({ timeFormat: 'am' })).toEqual(['timeFormat']);
    expect(await errorsFor({ timeFormat: null })).toEqual(['timeFormat']);
  });

  it('requires a boolean for signupEnabled', async () => {
    expect(await errorsFor({ signupEnabled: false })).toEqual([]);
    expect(await errorsFor({ signupEnabled: 'no' })).toEqual(['signupEnabled']);
  });

  it('accepts gateway limits inside their bounds, and null to reset', async () => {
    expect(
      await errorsFor({ concurrencyMax: 250, rateMaxRequests: 5000, ipRateMaxRequests: 1 }),
    ).toEqual([]);
    expect(
      await errorsFor({ concurrencyMax: null, rateMaxRequests: null, ipRateMaxRequests: null }),
    ).toEqual([]);
  });

  it('rejects gateway limits that are not whole numbers in range', async () => {
    expect(await errorsFor({ concurrencyMax: 0 })).toEqual(['concurrencyMax']);
    expect(await errorsFor({ concurrencyMax: 10_001 })).toEqual(['concurrencyMax']);
    expect(await errorsFor({ rateMaxRequests: 1.5 })).toEqual(['rateMaxRequests']);
    expect(await errorsFor({ ipRateMaxRequests: '100' })).toEqual(['ipRateMaxRequests']);
    expect(await errorsFor({ ipRateMaxRequests: 1_000_001 })).toEqual(['ipRateMaxRequests']);
  });
});
