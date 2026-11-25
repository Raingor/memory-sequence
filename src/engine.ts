export type Tone = 0 | 1 | 2 | 3;
export type Rng = () => number;
export type InputCheck = 'correct' | 'partial' | 'wrong';

export interface ToneSpec {
  id: Tone;
  name: string;
  note: string;
  frequency: number;
}

export const TONES: readonly ToneSpec[] = [
  { id: 0, name: '珊瑚', note: 'C4', frequency: 261.63 },
  { id: 1, name: '蜂蜜', note: 'E4', frequency: 329.63 },
  { id: 2, name: '青苔', note: 'G4', frequency: 392 },
  { id: 3, name: '雾蓝', note: 'C5', frequency: 523.25 },
];

export const BEST_KEY = 'memory-sequence.best.v1';
export const SOUND_KEY = 'memory-sequence.sound.v1';

export function pickTone(rng: Rng = Math.random): Tone {
  const raw = rng();
  const safe = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
  return Math.floor(safe * 4) as Tone;
}

export function createSequence(length = 1, rng: Rng = Math.random): Tone[] {
  const safeLength = Math.max(1, Math.floor(length));
  return Array.from({ length: safeLength }, () => pickTone(rng));
}

export function appendTone(sequence: readonly Tone[], rng: Rng = Math.random): Tone[] {
  return [...sequence, pickTone(rng)];
}

export function checkInput(sequence: readonly Tone[], input: readonly Tone[]): InputCheck {
  const compared = Math.min(sequence.length, input.length);
  for (let index = 0; index < compared; index += 1) {
    if (sequence[index] !== input[index]) return 'wrong';
  }
  return input.length >= sequence.length ? 'correct' : 'partial';
}

export function normalizeBest(value: unknown): number {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(9999, Math.floor(number)));
}

export function parseBest(raw: string | null): number {
  if (!raw) return 0;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && 'best' in parsed) {
      return normalizeBest((parsed as { best: unknown }).best);
    }
  } catch {
    return 0;
  }
  return 0;
}

export function serializeBest(best: number): string {
  return JSON.stringify({ best: normalizeBest(best) });
}
