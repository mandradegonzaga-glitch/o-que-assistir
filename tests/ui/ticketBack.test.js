import { describe, it, expect } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { TICKET_BACK } from '../../src/ui/ticketBack.js';

// O ingresso que aparece enquanto o app carrega precisa estar no HTML (antes de qualquer JS). É uma
// cópia de TICKET_BACK: este teste falha se as duas se separarem.
describe('ingresso da marca no HTML', () => {
  it('é igual ao TICKET_BACK', () => {
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    const flat = text => text.replace(/\s+/g, ' ').replace(/> </g, '><').trim();
    const copy = html.match(/<span class="ticket-back"[\s\S]*?Sessão de hoje<\/span>\s*<\/span>/)?.[0];
    expect(flat(copy || '')).toBe(flat(TICKET_BACK));
  });
});
