// A roda de sortear, usada pela Roleta e pelo desempate do Match: fatias em tons de grafite com a
// vencedora acesa na cor do tipo (captação de 2026-12-08), nomes em arco sempre de pé (texto em arco
// do clleancode), aro de luzes que piscam enquanto gira (ref.: "Spin the Wheel", ScreensLab) e o
// botão de girar no centro. Quem usa decide o que fazer com a vencedora.
import { arcLetters } from '../domain/arcText.js';
import { computeSpinRotation, sliceTone } from '../domain/roulette.js';
import { on } from '../state/events.js';
import { posterImg, WHEEL_ICON } from './icons.js';
import { lettersHtml } from './letterReveal.js';
import { afterAnimations, prefersReducedMotion } from './motion.js';
import { themeColor } from './themeColor.js';

// "Reduzir movimento" no sistema: o CSS zera a transição (a roda vai direto ao vencedor);
// uma pausa curta ainda dá tempo de ver onde parou antes do resultado
const REDUCED_PAUSE_MS = 800;
const WHEEL_PX = 320;
const LABEL_RADIUS = 118;
const LABEL_FONT = "800 15px 'Big Shoulders Display', sans-serif";
const LABEL_ROOM = 0.86; // parte da fatia que o nome pode ocupar
const TONES = ['--bg-elevated', '--bg-secondary', '--bg-card'];
const DIM_ALPHA = 0.55; // quanto as perdedoras escurecem
const LIGHTS = 16;
const SPIN_LABEL = 'Girar';

// O nome cabe na fatia: corta com reticências quando passa
function fitLabel(ctx, name, maxWidth) {
    if (ctx.measureText(name).width <= maxWidth) return name;
    let text = name;
    while (text.length > 1 && ctx.measureText(`${text}…`).width > maxWidth) text = text.slice(0, -1);
    return `${text.trimEnd()}…`;
}

// A roda vista girada `turnDeg` graus: os nomes ficam de pé na tela (em cima e embaixo). Com
// `litIndex`, a fatia vencedora acende e as outras escurecem.
function wheelCanvas(items, turnDeg, litIndex) {
    const canvas = document.createElement('canvas');
    const scale = window.devicePixelRatio || 1; // nítido em telas de alta densidade
    canvas.width = WHEEL_PX * scale;
    canvas.height = WHEEL_PX * scale;

    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    const c = WHEEL_PX / 2;
    const turn = (turnDeg * Math.PI) / 180;
    const sliceAngle = (2 * Math.PI) / items.length;
    ctx.font = LABEL_FONT;

    items.forEach((item, i) => {
        const isLit = i === litIndex;
        const isDim = litIndex >= 0 && !isLit;
        const startAngle = i * sliceAngle - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(c, c, c, startAngle, startAngle + sliceAngle);
        ctx.lineTo(c, c);
        ctx.fillStyle = themeColor(isLit ? '--accent-primary' : TONES[sliceTone(i, items.length)]);
        ctx.fill();
        if (isDim) {
            ctx.globalAlpha = DIM_ALPHA;
            ctx.fillStyle = themeColor('--bg-deep');
            ctx.fill();
            ctx.globalAlpha = 1;
        }
        ctx.strokeStyle = themeColor('--bg-primary');
        ctx.lineWidth = 3;
        ctx.stroke();

        const label = fitLabel(ctx, item.name, Math.min(sliceAngle * LABEL_ROOM, Math.PI * 0.9) * LABEL_RADIUS);
        const chars = [...label];
        const letters = arcLetters(chars.map(ch => ctx.measureText(ch).width), {
            centerAngle: startAngle + sliceAngle / 2 + turn, radius: LABEL_RADIUS,
        });
        ctx.fillStyle = themeColor(isLit ? '--accent-on' : isDim ? '--text-muted' : '--text-primary');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        letters.forEach(({ angle, rotation }, k) => {
            const a = angle - turn; // de volta para o canvas, que gira junto com a roda
            ctx.save();
            ctx.translate(c + Math.cos(a) * LABEL_RADIUS, c + Math.sin(a) * LABEL_RADIUS);
            ctx.rotate(rotation - turn);
            ctx.fillText(chars[k], 0, 0);
            ctx.restore();
        });
    });
    return canvas;
}

// Liga a roda que está em `root` (.roulette-wheel-wrapper com .roulette-wheel e o botão
// .roulette-center). `setItems` troca as opções e volta ao começo; `spin` gira até uma opção
// sorteada e devolve o índice dela (ou -1 se não deu para girar).
export function mountWheel(root) {
    const disc = root.querySelector('.roulette-wheel');
    const center = root.querySelector('.roulette-center');
    root.querySelector('.roulette-lights').innerHTML = Array.from({ length: LIGHTS }, (_, i) => `<i style="--i:${i}"></i>`).join('');

    let items = [];
    let spinning = false;
    let drawn = { turnDeg: 0, litIndex: -1 }; // como está desenhada, para refazer na cor de outro tipo

    // Depois de girar, a roda é redesenhada na posição em que parou (o nome do vencedor de pé sob o
    // ponteiro) e ganha por cima a camada com a vencedora acesa, que aparece aos poucos pelo CSS
    function draw(turnDeg = 0, litIndex = -1) {
        drawn = { turnDeg, litIndex };
        disc.innerHTML = '';
        if (items.length === 0) return;
        disc.appendChild(wheelCanvas(items, turnDeg, -1));
        if (litIndex >= 0) {
            const lit = wheelCanvas(items, turnDeg, litIndex);
            lit.classList.add('is-lit');
            disc.appendChild(lit);
        }
    }

    const setCenter = content => { center.firstElementChild.innerHTML = content; };
    const refreshButton = () => { center.disabled = spinning || items.length < 2; };

    // Volta ao início sem animar; o reflow aplica o giro antes de reativar a transição
    function reset() {
        disc.style.transition = 'none';
        disc.style.transform = 'rotate(0deg)';
        void disc.offsetWidth;
        disc.style.transition = '';
        draw(0);
        setCenter(SPIN_LABEL);
    }

    async function spin() {
        if (spinning || items.length < 2) return -1;
        const winnerIndex = Math.floor(Math.random() * items.length);
        spinning = true;
        refreshButton();
        reset(); // a roda ficou parada no vencedor anterior
        root.classList.add('is-spinning');
        setCenter(WHEEL_ICON);

        const reduce = prefersReducedMotion();
        const rotation = computeSpinRotation(winnerIndex, items.length, reduce ? 1 : 5 + Math.random() * 3);
        disc.style.transform = `rotate(${rotation}deg)`;
        // O giro dura o que a transição do CSS disser
        await (reduce ? new Promise(resolve => setTimeout(resolve, REDUCED_PAUSE_MS)) : afterAnimations(disc));

        root.classList.remove('is-spinning');
        draw(rotation, winnerIndex);
        setCenter(SPIN_LABEL);
        spinning = false;
        refreshButton();
        return winnerIndex;
    }

    on('type:changed', () => draw(drawn.turnDeg, drawn.litIndex));

    return {
        setItems(list) {
            items = [...list];
            reset();
            refreshButton();
        },
        spin,
        isSpinning: () => spinning,
    };
}

// Resultado em `box`: o pôster (quando há), o nome em letras que surgem uma a uma (clleancode) e as
// ações que quem usa a roda passar (ex.: "Ver título" e "Girar de novo"); rola até as ações, para
// não ficarem atrás da barra de baixo
export function showWinner(box, item, actions) {
    box.innerHTML = `
        ${item.poster ? posterImg(item.poster, { cls: 'roulette-winner__poster', lazy: false }) : ''}
        <p class="roulette-winner__label">Hoje é dia de</p>
        <p class="roulette-winner__name">${lettersHtml(item.name)}</p>
        <div class="roulette-winner__actions">${actions}</div>`;
    box.hidden = false;
    box.lastElementChild.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
}
