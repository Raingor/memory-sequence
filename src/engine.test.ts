import { describe, expect, it } from 'vitest';
import {
  appendTone,
  BEST_KEY,
  checkInput,
  createSequence,
  normalizeBest,
  parseBest,
  pickTone,
  serializeBest,
  TONES,
  type Rng,
} from './engine';

const seeded = (values: number[]): Rng => {
  let index = 0;
  return () => values[index++ % values.length];
};

describe('memory sequence engine', () => {
  it('builds a playable sequence of the requested length', () => {
    expect(createSequence(5, () => 0.4)).toHaveLength(5);
  });

  it('keeps every generated tone inside the four-pad range', () => {
    const sequence = createSequence(40, seeded([0, 0.25, 0.5, 0.75, 0.999999]));
    expect(sequence.every(tone => tone >= 0 && tone <= 3)).toBe(true);
  });

  it('maps deterministic random values to the expected pads', () => {
    expect(pickTone(() => 0)).toBe(0);
    expect(pickTone(() => 0.249)).toBe(0);
    expect(pickTone(() => 0.25)).toBe(1);
    expect(pickTone(() => 1)).toBe(3);
  });

  it('adds exactly one tone when the round grows', () => {
    const base = createSequence(3, () => 0.3);
    const next = appendTone(base, () => 0.8);
    expect(next).toEqual([...base, 3]);
  });

  it('accepts a correct full input', () => {
    expect(checkInput([0, 2, 1], [0, 2, 1])).toBe('correct');
  });

  it('reports a partial but still-correct prefix', () => {
    expect(checkInput([0, 2, 1], [0, 2])).toBe('partial');
  });

  it('detects the first mismatched pad', () => {
    expect(checkInput([0, 2, 1], [0, 3])).toBe('wrong');
  });

  it('normalizes stored best scores and rejects junk', () => {
    expect(normalizeBest(-8)).toBe(0);
    expect(normalizeBest(3.8)).toBe(3);
    expect(normalizeBest('12')).toBe(12);
    expect(normalizeBest(Number.NaN)).toBe(0);
  });

  it('round-trips the best score through storage JSON', () => {
    expect(parseBest(serializeBest(7))).toBe(7);
    expect(parseBest('{"best":-2}')).toBe(0);
    expect(parseBest('not-json')).toBe(0);
    expect(parseBest(null)).toBe(0);
  });

  it('keeps four distinct tone definitions and a stable storage key', () => {
    expect(TONES).toHaveLength(4);
    expect(new Set(TONES.map(tone => tone.frequency)).size).toBe(4);
    expect(BEST_KEY).toBe('memory-sequence.best.v1');
  });
});
