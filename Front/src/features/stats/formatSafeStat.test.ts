import { describe, expect, it } from 'vitest';
import { formatSafeStat } from './formatSafeStat';

describe('formatSafeStat', () => {
  it('formats valid numbers for each metric kind', () => {
    expect(formatSafeStat(142, 'integer')).toEqual({
      valid: true,
      display: '142',
      corrupt: false,
    });
    expect(formatSafeStat(18450, 'integerPlus')).toEqual({
      valid: true,
      display: '18,450+',
      corrupt: false,
    });
    expect(formatSafeStat(98.6, 'percent')).toEqual({
      valid: true,
      display: '98.6%',
      corrupt: false,
    });
    expect(formatSafeStat(14, 'minutes')).toEqual({
      valid: true,
      display: '14 min',
      corrupt: false,
    });
  });

  it('treats real 0 as valid', () => {
    expect(formatSafeStat(0, 'integer')).toEqual({
      valid: true,
      display: '0',
      corrupt: false,
    });
    expect(formatSafeStat(0, 'minutes')).toEqual({
      valid: true,
      display: '0 min',
      corrupt: false,
    });
  });

  it('returns em-dash without corrupt flag for null/undefined', () => {
    expect(formatSafeStat(null, 'percent')).toEqual({
      valid: false,
      display: '—',
      srLabel: 'temporarily unavailable',
      corrupt: false,
    });
    expect(formatSafeStat(undefined, 'integer')).toEqual({
      valid: false,
      display: '—',
      srLabel: 'temporarily unavailable',
      corrupt: false,
    });
  });

  it('marks non-numeric, NaN, negative, or >100% values as corrupt', () => {
    expect(formatSafeStat('abc', 'integer').corrupt).toBe(true);
    expect(formatSafeStat('abc', 'integer').display).toBe('—');
    expect(formatSafeStat(Number.NaN, 'integer').corrupt).toBe(true);
    expect(formatSafeStat(-5, 'minutes').corrupt).toBe(true);
    expect(formatSafeStat(105, 'percent').corrupt).toBe(true);
  });
});
