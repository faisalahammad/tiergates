import { afterEach, describe, expect, it } from 'vitest';
import { formatTime } from '../../src/services/formatters';
import {
  formatClock,
  formatDay,
  parseTimestamp,
  setTimeFormat,
} from '../../src/services/time-format';

const at = (h: number, m: number, s = 0) => new Date(2026, 11, 1, h, m, s);

describe('formatClock', () => {
  afterEach(() => setTimeFormat('24h'));

  it('uses the 24-hour clock by default', () => {
    expect(formatClock(at(21, 7, 50))).toBe('21:07');
    expect(formatClock(at(9, 5, 3), true)).toBe('09:05:03');
  });

  it.each([
    [0, '12:30 AM'],
    [9, '9:30 AM'],
    [12, '12:30 PM'],
    [21, '9:30 PM'],
  ])('writes hour %i on the 12-hour clock as %s', (hour, text) => {
    setTimeFormat('12h');
    expect(formatClock(at(hour, 30))).toBe(text);
  });

  it('drives the shared timestamp formatter', () => {
    setTimeFormat('12h');
    expect(formatTime(at(12, 0).toISOString())).toBe('Dec 1, 12:00:00 PM');
  });
});

describe('parseTimestamp', () => {
  it('reads a zone-less stored timestamp as UTC', () => {
    expect(parseTimestamp('2026-12-01 12:00:00')!.toISOString()).toBe('2026-12-01T12:00:00.000Z');
  });

  it('returns null for an unreadable value', () => {
    expect(parseTimestamp('nope')).toBeNull();
  });

  it('formats the day', () => {
    expect(formatDay(at(10, 0))).toBe('Dec 1');
  });
});
