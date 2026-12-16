import { createSequence, type Tone } from './engine';

export type PracticeMode = 'classic' | 'daily' | 'visual';
export function utc8DateKey(date = new Date()): string {
  return new Date(date.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
export function challengeKey(base: string, mode: PracticeMode, day: string): string {
  return mode === 'classic' ? base : `${base}:${mode}${mode === 'daily' ? `:${day}` : ''}`;
}
export function dailySequence(length: number, day = utc8DateKey()): Tone[] {
  let seed = 2166136261;
  for (const character of `sequence:${day}`) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
  return createSequence(length, () => {
    seed += 0x6d2b79f5;
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  });
}
export function milestones(best: number): { round: number; earned: boolean }[] {
  return [5, 10, 20].map(round => ({ round, earned: best >= round }));
}
