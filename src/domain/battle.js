// Cine-batalha: mata-mata entre títulos, de dois em dois, até sobrar um. Lógica pura e imutável.
const BATTLE_SIZES = [8, 4]; // com menos de 8 bons títulos, uma batalha de 4

export function battleSize(available) {
  return BATTLE_SIZES.find(size => available >= size) || 0;
}

export function startBattle(items) {
  const size = battleSize(items.length);
  if (!size) return null;
  return { round: items.slice(0, size), winners: [], index: 0, size, past: [] };
}

// Dupla da vez: [a, b]
export function currentPair(battle) {
  if (!battle || isDone(battle)) return null;
  return [battle.round[battle.index], battle.round[battle.index + 1]];
}

export function choose(battle, side) {
  const pair = currentPair(battle);
  if (!pair || (side !== 0 && side !== 1)) return battle;
  const winners = [...battle.winners, pair[side]];
  const index = battle.index + 2;
  if (index < battle.round.length) return { ...battle, winners, index };
  // rodada acabou: os vencedores se enfrentam; a que passou fica para a chave
  return { ...battle, round: winners, winners: [], index: 0, past: [...battle.past, battle.round] };
}

export const isDone = battle => Boolean(battle) && battle.round.length === 1;
export const champion = battle => (isDone(battle) ? battle.round[0] : null);

const STAGE_NAMES = { 8: 'Quartas de final', 4: 'Semifinal', 2: 'Final' };
const STAGE_SHORT = { 8: 'Quartas', 4: 'Semi', 2: 'Final' };

// "Quartas de final · duelo 2 de 4", "Semifinal · duelo 1 de 2", "Final"
export function stageLabel(battle) {
  const n = battle.round.length;
  const name = STAGE_NAMES[n] || `Rodada de ${n}`;
  return n === 2 ? name : `${name} · duelo ${battle.index / 2 + 1} de ${n / 2}`;
}

// Chave do torneio, da primeira fase à final:
// [{ label: 'Quartas', duels: [{ state: 'done', slots: [{ item, result: 'won' }, { item, result: 'lost' }] }, ...] }, ...]
// state: "done" = já votado; "current" = a dupla na tela; "todo" = ainda vem.
// Vaga que ninguém ganhou ainda: { item: null, result: null }
export function bracketStages(battle) {
  const rounds = [...battle.past, battle.round, battle.winners]; // quem está em cada fase, até onde se sabe
  const { done } = progress(battle);
  const stages = [];
  let duel = 0;
  for (let n = battle.size, stage = 0; n >= 2; n /= 2, stage++) {
    const duels = Array.from({ length: n / 2 }, (_, i) => {
      const winner = rounds[stage + 1]?.[i];
      const slots = [0, 1].map(side => {
        const item = rounds[stage]?.[i * 2 + side] || null;
        return { item, result: winner ? (item === winner ? 'won' : 'lost') : null };
      });
      const state = duel < done ? 'done' : duel === done && !isDone(battle) ? 'current' : 'todo';
      duel++;
      return { state, slots };
    });
    stages.push({ label: STAGE_SHORT[n], duels });
  }
  return stages;
}

// Quem o campeão venceu, da primeira fase à final
export function beatenByChampion(battle) {
  if (!isDone(battle)) return [];
  const winner = champion(battle);
  return battle.past.map(round => round[round.indexOf(winner) ^ 1]); // o outro da dupla: 0↔1, 2↔3
}

// Quantos duelos já foram e quantos são ao todo (7 numa batalha de 8)
export function progress(battle) {
  const total = battle.size - 1;
  let done = 0;
  for (let n = battle.size; n > battle.round.length; n /= 2) done += n / 2;
  return { done: done + battle.index / 2, total };
}
