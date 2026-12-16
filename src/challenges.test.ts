import { describe, expect, it } from 'vitest';
import { challengeKey, dailySequence, milestones, utc8DateKey } from './challenges';

describe('sequence challenges', () => {
  it('changes day at UTC+8 midnight', () => {
    expect(utc8DateKey(new Date('2026-12-14T15:59:59Z'))).toBe('2026-12-14');
    expect(utc8DateKey(new Date('2026-12-14T16:00:00Z'))).toBe('2026-12-15');
  });
  it('retains the sequence prefix and gives every day its own full sequence', () => {
    const sequence = dailySequence(20, '2026-12-15');
    expect(sequence).toEqual(dailySequence(20, '2026-12-15'));
    expect(sequence.slice(0, 5)).toEqual(dailySequence(5, '2026-12-15'));
    expect(sequence).not.toEqual(dailySequence(20, '2026-12-16'));
    expect(sequence.every(tone => tone >= 0 && tone <= 3)).toBe(true);
  });
  it('preserves classic saves and separates daily and visual records', () => {
    expect(challengeKey('record', 'classic', '2026-12-15')).toBe('record');
    expect(new Set(['classic', 'daily', 'visual'].map(mode => challengeKey('record', mode as 'classic' | 'daily' | 'visual', '2026-12-15'))).size).toBe(3);
    expect(challengeKey('record', 'daily', '2026-12-15')).not.toBe(challengeKey('record', 'daily', '2026-12-16'));
  });
  it('only unlocks reached milestones', () => {
    expect(milestones(9).map(badge => badge.earned)).toEqual([true, false, false]);
    expect(milestones(20).every(badge => badge.earned)).toBe(true);
  });
});
