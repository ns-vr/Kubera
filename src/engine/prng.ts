/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Deterministic Mulberry32 PRNG for fully reproducible simulation runs.
 * Recording the initial integer seed allows exact trajectory replay.
 */
export class SeededPRNG {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Returns uniform random float in [0, 1). */
  next(): number {
    this.state |= 0;
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns uniform random float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Returns uniform integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** Box-Muller transform for standard normal N(0, 1). */
  normal(): number {
    const u1 = Math.max(1e-12, this.next());
    const u2 = this.next();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  /** Knuth Poisson sampler for discrete arrival counts. */
  poisson(lambda: number): number {
    if (lambda <= 0) return 0;
    if (lambda > 30) {
      return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * this.normal()));
    }
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= this.next();
    } while (p > L);
    return k - 1;
  }

  /** Exponential sample with given mean. */
  exponential(mean: number): number {
    const u = Math.max(1e-12, this.next());
    return -mean * Math.log(u);
  }

  /** Log-normal sample parameterized by desired mean and dispersion sigma. */
  lognormal(mean: number, sigma = 0.65): number {
    const mu = Math.log(Math.max(0.1, mean)) - (sigma * sigma) / 2;
    return Math.exp(mu + sigma * this.normal());
  }

  /** Heavy-tailed Pareto-like delay sample (truncated for finite runtime). */
  heavyTail(scale: number, alpha = 1.85): number {
    const u = Math.max(1e-6, this.next());
    return Math.min(scale * 8, scale * Math.pow(u, -1 / alpha));
  }

  /** Deterministic hash string to unsigned 32-bit integer. */
  static hashSeed(input: string): number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
}
