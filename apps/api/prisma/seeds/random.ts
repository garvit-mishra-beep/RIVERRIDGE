/**
 * Deterministic Pseudo-Random Number Generator (PRNG)
 * Mulberry32 implementation ensuring 100% deterministic dataset generation.
 */
export class DeterministicRNG {
  private s: number;

  constructor(seed = 424242) {
    this.s = seed | 0;
  }

  /**
   * Return a float between 0 (inclusive) and 1 (exclusive)
   */
  nextFloat(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Return integer in range [min, max]
   */
  nextInt(min: number, max: number): number {
    return Math.floor(this.nextFloat() * (max - min + 1)) + min;
  }

  /**
   * Pick one random element from an array
   */
  pickOne<T>(array: T[]): T {
    if (array.length === 0) throw new Error('Cannot pick from empty array');
    return array[this.nextInt(0, array.length - 1)];
  }

  /**
   * Pick N distinct random elements from an array
   */
  pickMany<T>(array: T[], count: number): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, Math.min(count, array.length));
  }

  /**
   * Shuffle an array in-place
   */
  shuffle<T>(array: T[]): T[] {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /**
   * Generate a deterministic date between startDate and endDate
   */
  nextDate(startDate: Date, endDate: Date): Date {
    const startMs = startDate.getTime();
    const endMs = endDate.getTime();
    const randomMs = startMs + this.nextFloat() * (endMs - startMs);
    return new Date(randomMs);
  }
}
