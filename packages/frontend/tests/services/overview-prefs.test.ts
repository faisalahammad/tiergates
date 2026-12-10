import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createRoot } from 'solid-js';
import {
  OVERVIEW_PREFS_KEY,
  createOverviewPrefs,
  defaultOverviewPrefs,
  loadOverviewPrefs,
} from '../../src/services/overview-prefs';

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('overview prefs', () => {
  it('defaults to the simplified view', () => {
    const p = defaultOverviewPrefs();
    expect(p.chart).toBe(true);
    expect(p.modelUsage).toBe(false);
    expect(loadOverviewPrefs()).toEqual(p);
  });

  it('keeps saved booleans and ignores junk', () => {
    localStorage.setItem(OVERVIEW_PREFS_KEY, JSON.stringify({ chart: false, modelUsage: 'yes' }));
    const p = loadOverviewPrefs();
    expect(p.chart).toBe(false);
    expect(p.modelUsage).toBe(false);
  });

  it('falls back to defaults on invalid JSON', () => {
    localStorage.setItem(OVERVIEW_PREFS_KEY, '{nope');
    expect(loadOverviewPrefs()).toEqual(defaultOverviewPrefs());
  });

  it('saves a toggle and resets', () => {
    createRoot((dispose) => {
      const { prefs, setSection, reset } = createOverviewPrefs();
      setSection('providers', true);
      expect(prefs().providers).toBe(true);
      expect(JSON.parse(localStorage.getItem(OVERVIEW_PREFS_KEY)!).providers).toBe(true);
      reset();
      expect(prefs().providers).toBe(false);
      expect(localStorage.getItem(OVERVIEW_PREFS_KEY)).toBeNull();
      dispose();
    });
  });

  it('survives storage that throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    createRoot((dispose) => {
      const { prefs, setSection, reset } = createOverviewPrefs();
      setSection('chart', false);
      expect(prefs().chart).toBe(false);
      reset();
      expect(prefs().chart).toBe(true);
      dispose();
    });
  });
});
