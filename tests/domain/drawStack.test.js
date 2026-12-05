import { describe, it, expect } from '@jest/globals';
import { stackTitles, scatter, STACK_SIZE } from '../../src/domain/drawStack.js';

// Parte C (2026-12-05): o sorteio em pilha de pôsteres, como no O que jogar
const t = (id, poster = `/${id}.jpg`) => ({ id, poster_path: poster });
const seq = (...values) => { let i = 0; return () => values[i++ % values.length]; };

describe('stackTitles', () => {
  it('puts the chosen title last, on top of the pile', () => {
    const pool = [t(1), t(2), t(3), t(4)];
    const stack = stackTitles(pool, pool[2], seq(0));
    expect(stack.at(-1)).toBe(pool[2]);
  });

  it('never repeats the chosen title among the others', () => {
    const pool = [t(1), t(2), t(3)];
    const stack = stackTitles(pool, pool[0], seq(0));
    expect(stack.filter(i => i.id === 1)).toHaveLength(1);
  });

  it('takes at most STACK_SIZE titles, even from a long list', () => {
    const pool = Array.from({ length: 20 }, (_, i) => t(i + 1));
    expect(stackTitles(pool, pool[0], Math.random)).toHaveLength(STACK_SIZE);
  });

  it('leaves out the others without a poster (an empty card mid-shuffle looks broken)', () => {
    const pool = [t(1), t(2, null), t(3)];
    const stack = stackTitles(pool, pool[0], seq(0));
    expect(stack.map(i => i.id)).toEqual([3, 1]);
  });

  it('with nothing else in the list, the pile is just the chosen one', () => {
    const chosen = t(7);
    expect(stackTitles([chosen], chosen, Math.random)).toEqual([chosen]);
  });

  it('picks the others at random', () => {
    const pool = [t(1), t(2), t(3), t(4), t(5), t(6), t(7), t(8)];
    const first = stackTitles(pool, pool[0], seq(0)).map(i => i.id);
    const last = stackTitles(pool, pool[0], seq(0.99)).map(i => i.id);
    expect(first).not.toEqual(last);
  });
});

describe('scatter', () => {
  it('stays within the spread in both directions', () => {
    expect(scatter(10, seq(0))).toBe(-10);
    expect(scatter(10, seq(1))).toBe(10);
    expect(scatter(10, seq(0.5))).toBe(0);
  });
});
