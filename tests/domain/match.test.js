import { describe, it, expect } from '@jest/globals';
import { computeMatches, decidePicks, matchSummary, decodeMatchInvite, encodeMatchInvite, invitePayload, parseInvitePayload, pickTitles, playerName, voteStrip } from '../../src/domain/match.js';

const titles = [1, 2, 3, 4].map(id => ({ id, poster_path: `/${id}.jpg` }));

describe('computeMatches', () => {
  it('keeps only what both wanted, in order', () => {
    expect(computeMatches(titles, new Set([4, 2, 1]), new Set([2, 4])).map(t => t.id)).toEqual([2, 4]);
  });

  it('is empty when nothing matches', () => {
    expect(computeMatches(titles, new Set([1]), new Set([2]))).toEqual([]);
  });
});

describe('voteStrip', () => {
  it('shows my vote on the titles already passed, marks the current one and hides the rest', () => {
    expect(voteStrip(titles, new Set([1]), 2).map(s => s.state)).toEqual(['yes', 'no', 'current', 'next']);
  });

  it('does not reveal the posters still to come', () => {
    expect(voteStrip(titles, new Set(), 1).map(s => s.poster)).toEqual(['/1.jpg', '/2.jpg', null, null]);
  });
});

describe('pickTitles', () => {
  it('drops titles without poster and ignored ones', () => {
    const list = [...titles, { id: 5, poster_path: null }];
    expect(pickTitles(list, [1], 12).map(t => t.id).sort()).toEqual([2, 3, 4]);
  });

  it('respects the size and does not change the input', () => {
    const list = [...titles];
    expect(pickTitles(list, [], 2)).toHaveLength(2);
    expect(list).toEqual(titles);
  });
});

describe('playerName', () => {
  it('uses a default for empty names', () => {
    expect(playerName('  ', 1)).toBe('Pessoa 2');
    expect(playerName(' Ana ', 0)).toBe('Ana');
  });
});

describe('match invite link', () => {
  const invite = { type: 'tv', ids: [10, 20, 30], nameA: 'Conceição', votesA: [0, 2] };
  const encode = obj => btoa(JSON.stringify(obj));

  it('round-trips the invitation, with accents', () => {
    expect(decodeMatchInvite(encodeMatchInvite(invite))).toEqual({ ...invite, nameB: null, votesB: null });
  });

  it('round-trips the answer', () => {
    const answer = { ...invite, nameB: 'Bia', votesB: [] };
    expect(decodeMatchInvite(encodeMatchInvite(answer))).toEqual(answer);
  });

  it('is safe for URLs', () => {
    expect(encodeMatchInvite({ ...invite, nameA: '???>>>~~~ção' })).toMatch(/^[\w-]+$/);
  });

  it.each([
    ['not base64', '%%%'],
    ['not JSON', btoa('oi')],
    ['unknown type', encode({ t: 'x', i: [1, 2], a: 'A', x: [] })],
    ['too few titles', encode({ t: 'tv', i: [1], a: 'A', x: [] })],
    ['too many titles', encode({ t: 'tv', i: Array.from({ length: 50 }, (_, n) => n + 1), a: 'A', x: [] })],
    ['invalid id', encode({ t: 'tv', i: [1, '2'], a: 'A', x: [] })],
    ['vote out of range', encode({ t: 'tv', i: [1, 2], a: 'A', x: [5] })],
    ['invalid second vote', encode({ t: 'tv', i: [1, 2], a: 'A', x: [], y: 'z' })],
  ])('rejects %s', (_label, code) => {
    expect(decodeMatchInvite(code)).toBe(null);
  });

  it('limits and defaults names', () => {
    const long = decodeMatchInvite(encode({ t: 'tv', i: [1, 2], a: 'x'.repeat(99), x: [] }));
    expect(long.nameA).toHaveLength(20);
    expect(decodeMatchInvite(encode({ t: 'tv', i: [1, 2], a: 5, x: [] })).nameA).toBe('Pessoa 1');
  });
});

describe('convite pela caixa de amigos', () => {
  it('ao vivo vai com o prefixo e volta para o parâmetro ao-vivo', () => {
    expect(invitePayload({ code: 'K7Q2', live: true })).toBe('ao-vivo:K7Q2');
    expect(parseInvitePayload('ao-vivo:K7Q2')).toEqual({ live: true, code: 'K7Q2', param: 'ao-vivo' });
  });

  it('o convite por link vai só com o código e volta para o parâmetro match', () => {
    expect(invitePayload({ code: 'abc123' })).toBe('abc123');
    expect(parseInvitePayload('abc123')).toEqual({ live: false, code: 'abc123', param: 'match' });
  });
});

// Frase do "Deu Match!" (repasse da etapa 5)
describe('matchSummary', () => {
  const t = ['Um', 'Dois', 'Três', 'Quatro'].map((title, i) => ({ id: i, title }));
  it('names both people and what they want', () => {
    expect(matchSummary(['Ana', 'Bia'], t.slice(0, 1))).toBe('Ana e Bia querem ver Um.');
    expect(matchSummary(['Ana', 'Bia'], t.slice(0, 2))).toBe('Ana e Bia querem ver Um e Dois.');
  });

  it('counts the rest instead of listing everything', () => {
    expect(matchSummary(['Ana', 'Bia'], t)).toBe('Ana e Bia querem ver Um, Dois e mais 2.');
  });

  it('uses the series name too', () => {
    expect(matchSummary(['Ana', 'Bia'], [{ id: 9, name: 'Série' }])).toBe('Ana e Bia querem ver Série.');
  });
});

// "Decidir na roleta": a roda leva os matches mais bem avaliados, até o que cabe nela
describe('decidePicks', () => {
  const rated = notes => notes.map((vote_average, i) => ({ id: i + 1, vote_average }));

  it('keeps every match when they fit, best rated first', () => {
    expect(decidePicks(rated([6.1, 8.4, 7.0])).map(t => t.id)).toEqual([2, 3, 1]);
  });

  it('with more than fits on the wheel, only the best rated go in', () => {
    const matches = rated([5, 9, 6, 8, 7, 4, 3, 8.5, 7.5, 2]);
    expect(decidePicks(matches, 4).map(t => t.vote_average)).toEqual([9, 8.5, 8, 7.5]);
  });

  it('titles without a rating go last', () => {
    expect(decidePicks([{ id: 1 }, { id: 2, vote_average: 5 }]).map(t => t.id)).toEqual([2, 1]);
  });
});
