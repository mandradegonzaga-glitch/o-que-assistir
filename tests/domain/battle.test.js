import { describe, it, expect } from '@jest/globals';
import { battleSize, beatenByChampion, bracketStages, champion, choose, currentPair, isDone, progress, stageLabel, startBattle } from '../../src/domain/battle.js';

const items = n => Array.from({ length: n }, (_, i) => ({ id: i + 1 }));

describe('Cine-batalha', () => {
  it('uses 8 titles, or 4 when there are fewer, or none', () => {
    expect(battleSize(12)).toBe(8);
    expect(battleSize(7)).toBe(4);
    expect(battleSize(3)).toBe(0);
    expect(startBattle(items(3))).toBeNull();
    expect(startBattle(items(10)).round).toHaveLength(8);
  });

  it('runs quarterfinals, semifinal and final: 7 choices for 8 titles', () => {
    let b = startBattle(items(8));
    expect(currentPair(b).map(i => i.id)).toEqual([1, 2]);
    expect(stageLabel(b)).toBe('Quartas de final · duelo 1 de 4');
    expect(progress(b)).toEqual({ done: 0, total: 7 });

    // Sempre o da direita nas quartas: 2, 4, 6, 8
    for (let i = 0; i < 4; i++) b = choose(b, 1);
    expect(b.round.map(i => i.id)).toEqual([2, 4, 6, 8]);
    expect(stageLabel(b)).toBe('Semifinal · duelo 1 de 2');
    expect(progress(b)).toEqual({ done: 4, total: 7 });

    b = choose(b, 0); // 2
    b = choose(b, 1); // 8
    expect(stageLabel(b)).toBe('Final');
    expect(currentPair(b).map(i => i.id)).toEqual([2, 8]);
    expect(progress(b)).toEqual({ done: 6, total: 7 });

    b = choose(b, 1);
    expect(isDone(b)).toBe(true);
    expect(champion(b).id).toBe(8);
    expect(currentPair(b)).toBeNull();
    expect(choose(b, 0)).toBe(b);
  });

  it('a battle of 4 starts at the semifinal', () => {
    const b = startBattle(items(5));
    expect(stageLabel(b)).toBe('Semifinal · duelo 1 de 2');
    expect(progress(b).total).toBe(3);
  });

  it('ignores invalid choices', () => {
    const b = startBattle(items(8));
    expect(choose(b, 2)).toBe(b);
    expect(choose(null, 0)).toBeNull();
  });
});

describe('bracketStages', () => {
  const states = b => bracketStages(b).map(s => s.duels.map(d => d.state));
  const ids = b => bracketStages(b).map(s => s.duels.map(d => d.slots.map(slot => slot.item?.id ?? '?')));

  it('starts with the 8 titles in the first stage and "?" in the others', () => {
    const b = startBattle(items(8));
    expect(bracketStages(b).map(s => s.label)).toEqual(['Quartas', 'Semi', 'Final']);
    expect(ids(b)).toEqual([[[1, 2], [3, 4], [5, 6], [7, 8]], [['?', '?'], ['?', '?']], [['?', '?']]]);
    expect(states(b)).toEqual([['current', 'todo', 'todo', 'todo'], ['todo', 'todo'], ['todo']]);
  });

  it('moves each winner up as soon as the duel ends, and marks who won and who lost', () => {
    const b = choose(startBattle(items(8)), 1); // o 2 vence o 1
    expect(bracketStages(b)[0].duels[0].slots.map(s => s.result)).toEqual(['lost', 'won']);
    expect(bracketStages(b)[0].duels[1].slots.map(s => s.result)).toEqual([null, null]);
    expect(ids(b)[1]).toEqual([[2, '?'], ['?', '?']]);
    expect(states(b)[0]).toEqual(['done', 'current', 'todo', 'todo']);
  });

  it('keeps the whole path until the champion', () => {
    let b = startBattle(items(8));
    for (let i = 0; i < 4; i++) b = choose(b, 1); // 2, 4, 6, 8
    expect(states(b)).toEqual([['done', 'done', 'done', 'done'], ['current', 'todo'], ['todo']]);
    b = choose(b, 0); // 2
    b = choose(b, 1); // 8
    expect(beatenByChampion(b)).toEqual([]); // ainda não acabou
    b = choose(b, 1); // 8
    expect(ids(b).slice(1)).toEqual([[[2, 4], [6, 8]], [[2, 8]]]);
    expect(bracketStages(b)[2].duels[0].slots.map(s => s.result)).toEqual(['lost', 'won']);
    expect(states(b).flat()).toEqual(Array(7).fill('done'));
    expect(beatenByChampion(b).map(i => i.id)).toEqual([7, 6, 2]);
  });

  it('a battle of 4 has only semifinal and final', () => {
    expect(bracketStages(startBattle(items(4))).map(s => s.label)).toEqual(['Semi', 'Final']);
  });
});
