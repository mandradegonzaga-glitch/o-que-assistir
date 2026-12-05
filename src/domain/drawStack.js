// Quem entra na pilha do sorteio (src/ui/drawStack.js) e quanto cada pôster sai do centro

export const STACK_SIZE = 6;

// O sorteado entra por último (fica por cima); os outros são alguns da mesma lista, só os com
// pôster: um cartão vazio no meio da pilha parece defeito
export function stackTitles(pool, chosen, random = Math.random) {
    const others = pool.filter(item => item.id !== chosen.id && item.poster_path);
    const picked = [];
    while (picked.length < STACK_SIZE - 1 && others.length) {
        picked.push(others.splice(Math.floor(random() * others.length), 1)[0]);
    }
    return [...picked, chosen];
}

// Deslocamento aleatório entre -max e +max (pilha jogada, não arrumada)
export const scatter = (max, random = Math.random) => Math.round((random() * 2 - 1) * max);
