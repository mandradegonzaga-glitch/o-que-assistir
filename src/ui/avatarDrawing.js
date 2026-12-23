// O avatar montado pela pessoa: as peças (nome e desenho) e como elas se empilham. O traço é o dos
// selos das reações: cor chapada, contorno escuro grosso e rosto simples. Quadro de 120 x 120, cortado
// em círculo por quem mostra.
// Uma peça nova entra só aqui: o montador (src/app/avatarMaker.js) lista o que houver em PARTS.

const INK = '#12141c';
const WHITE = '#fbfaf6';
const brightness = hex => [0.3, 0.6, 0.1].reduce((sum, weight, i) => sum + weight * parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16), 0);
// Contorno de uma peça: em cima do preto o contorno escuro sumiria
const edgeOf = fill => (brightness(fill) < 30 ? '#565b69' : INK);
const outline = fill => `stroke="${edgeOf(fill)}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"`;

const shape = (d, fill) => `<path d="${d}" fill="${fill}" ${outline(fill)}/>`;
const line = (d, width = 3.2, color = INK) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
const flat = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const dot = (x, y, r, fill = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const disc = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${outline(fill)}/>`;
// Círculos fundidos num volume só, com o contorno apenas por fora (cachos, pipoca)
const puff = (circles, fill) =>
  circles.map(([x, y, r]) => dot(x, y, r + 1.6, edgeOf(fill))).join('') + circles.map(([x, y, r]) => dot(x, y, r - 1.6, fill)).join('');
const mirror = markup => `${markup}<g transform="matrix(-1 0 0 1 120 0)">${markup}</g>`;

const ring = (count, cx, cy, rx, ry, r, from = 0, to = Math.PI * 2) => Array.from({ length: count }, (_, i) => {
  const angle = from + ((to - from) * i) / (to - from >= Math.PI * 2 ? count : count - 1);
  return [cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry, r];
});

const HAIRLINE = 'M36 55 C35 37 45 26 60 26 C75 26 85 37 84 55 C80 46 72 41 60 41 C48 41 40 46 36 55 Z';
const CENTER_PART = 'M60 22 C43 22 33 36 35 62 C43 57 54 47 60 34 C66 47 77 57 85 62 C87 36 77 22 60 22 Z';
// A parte da frente de um cabelo que também tem a de trás: contorno só na franja. Com contorno em
// volta, o arco duplo no alto parecia uma tiara
const fringe = (fill, edge, c) => flat(fill, c) + line(edge);

// A volta do véu no rosto: top é a curva de cima, de uma lateral à outra
const scarfFace = (top, c) => shape('M36 84 C36 104 48 111 60 111 C72 111 84 104 84 84 Z', c)
  + `<path fill-rule="evenodd" d="${top} C91 82 78 98 60 98 C42 98 29 82 29 60 Z M40 60 C40 76 49 84.5 60 84.5 C71 84.5 80 76 80 60 C80 44 72 37 60 37 C48 37 40 44 40 60 Z" fill="${c}" ${outline(c)}/>`;

const BRAIDS = c => mirror([98, 86, 74, 63].map((y, i) => `<ellipse cx="${29 + i}" cy="${y}" rx="8" ry="8.5" fill="${c}" ${outline(c)}/>`).join('') + disc(27, 108, 4.5, '#ff6b6b'));

// O que aparece de um cabelo curto embaixo da aba: penteado de lado ou reto
const UNDER_HAT = {
  swept: 'M35 57 C34 49 34.5 42 36.5 36.5 L83.5 36.5 C85.5 42 86 49 85 57 C83.5 51 81.5 47.5 79 45 C66 47.5 53 46.5 45 43.5 C40.5 47 37 51 35 57 Z',
  even: 'M35.5 56 C34 48 34.5 42 36.5 36.5 L83.5 36.5 C85.5 42 86 48 84.5 56 C82 49.5 76 46 70 46 L50 46 C44 46 38 49.5 35.5 56 Z',
};

// back e front: atrás e na frente da cabeça. withHat: o mesmo cabelo embaixo de um chapéu. Ele começa
// na altura 36,5 e entre 36 e 84 de largura, que todo chapéu com covers cobre
const HAIR = {
  short: { label: 'Curto', front: c => shape('M35 56 C30 32 42 19 61 19 C81 19 90 32 85 56 C83 49 81 45 78 42 C67 44 54 43 46 38 C41 43 37 48 35 56 Z', c),
    withHat: { front: c => shape(UNDER_HAT.swept, c) } },
  quiff: { label: 'Topete', front: c => shape('M36 55 C31 42 34 33 41 29 C42 16 62 8 80 14 C92 18 91 31 84 36 C87 43 87 49 84 55 C82 47 80 43 76 40 C64 43 52 42 46 38 C40 43 38 48 36 55 Z', c) + line('M50 27 C58 20 68 19 77 22', 2.4),
    withHat: { front: c => shape(UNDER_HAT.swept, c) } },
  buzz: { label: 'Raspado', front: c => shape('M36 50 C37 33 47 25.5 60 25.5 C73 25.5 83 33 84 50 C79 40 71 36 60 36 C49 36 41 40 36 50 Z', c),
    withHat: { front: c => shape(UNDER_HAT.even, c) } },
  flat: { label: 'Quadrado', front: c => shape('M36 53 L35 25 C35 17 40 13 47 13 L73 13 C80 13 85 17 85 25 L84 53 C82 45 79 41 74 40 L46 40 C41 41 38 45 36 53 Z', c),
    withHat: { front: c => shape(UNDER_HAT.even, c) } },
  afro: { label: 'Black power', back: c => puff([[60, 44, 32], ...ring(13, 60, 42, 27, 27, 10, Math.PI * 0.9, Math.PI * 2.1)], c), front: c => `<path d="${HAIRLINE}" fill="${c}" stroke="${c}" stroke-width="8"/>` + line('M36 55 C40 46 48 41 60 41 C72 41 80 46 84 55'),
    withHat: { back: c => puff([[39, 46, 9], [81, 46, 9], [31, 51, 10], [89, 51, 10], [28, 61, 10], [92, 61, 10], [33, 70, 9], [87, 70, 9]], c), front: c => shape(UNDER_HAT.even, c) } },
  curly: { label: 'Cacheado', back: c => puff([[34, 48, 9], [86, 48, 9], [32, 60, 8], [88, 60, 8]], c), front: c => puff([[40, 38, 9], [80, 38, 9], [47, 28, 10], [73, 28, 10], [60, 25, 11], [53, 37, 8], [67, 37, 8], [60, 34, 9]], c),
    withHat: { back: c => puff([[34, 53, 8], [86, 53, 8], [32, 62, 7], [88, 62, 7]], c), front: c => puff([[40, 45, 7], [80, 45, 7], [48, 42, 6.5], [72, 42, 6.5], [56, 43, 6], [64, 43, 6]], c) } },
  waves: { label: 'Ondulado', back: c => puff([[60, 44, 30], [33, 52, 10], [87, 52, 10], [31, 68, 10], [89, 68, 10], [33, 84, 10], [87, 84, 10], [40, 92, 9], [80, 92, 9]], c), front: c => fringe('M44 24 C34 32 33 46 36 60 C43 55 48 46 50 37 C60 46 76 47 84 58 C88 40 82 22 62 20 C54 19 48 21 44 24 Z', 'M36 60 C43 55 48 46 50 37 C60 46 76 47 84 58', c),
    withHat: { back: c => puff([[60, 52, 27], [38, 45, 8], [82, 45, 8], [33, 53, 10], [87, 53, 10], [31, 68, 10], [89, 68, 10], [33, 84, 10], [87, 84, 10], [40, 92, 9], [80, 92, 9]], c), front: c => fringe('M36.5 36.5 C34.5 43 34.5 51 36 60 C43 55 48 46 50 37 C60 46 76 47 84 58 C85.5 50 85.5 43 83.5 36.5 Z', 'M36 60 C43 55 48 46 50 37 C60 46 76 47 84 58', c) } },
  long: { label: 'Liso comprido', back: c => shape('M31 54 C28 26 45 17 60 17 C75 17 92 26 89 54 L94 106 L26 106 Z', c), front: c => fringe(CENTER_PART, 'M35 62 C43 57 54 47 60 34 C66 47 77 57 85 62', c),
    withHat: { back: c => shape('M36 36.5 C31 43 31 49 31 54 L26 106 L94 106 L89 54 C89 49 89 43 84 36.5 Z', c), front: c => fringe('M36.5 36.5 C34.5 43 34.5 53 35 62 C43 57 54 47 60 36.5 C66 47 77 57 85 62 C85.5 53 85.5 43 83.5 36.5 Z', 'M35 62 C43 57 54 47 60 36.5 C66 47 77 57 85 62', c) } },
  bob: { label: 'Chanel', back: c => shape('M30 52 C27 26 45 16 60 16 C75 16 93 26 90 52 L92 78 C90 85 82 86 77 84 L43 84 C38 86 30 85 28 78 Z', c), front: c => fringe('M35 57 C33 34 45 22 60 22 C75 22 87 34 85 57 L81 49 C68 46 52 46 39 49 Z', 'M35 57 L39 49 C52 46 68 46 81 49 L85 57', c),
    withHat: { back: c => shape('M36 36.5 C30 43 30 48 30 53 L28 78 C30 85 38 86 43 84 L77 84 C82 86 90 85 92 78 L90 53 C90 48 90 43 84 36.5 Z', c), front: c => fringe('M36.5 36.5 C34.5 43 34.5 49 35 57 L39 49 C52 46 68 46 81 49 L85 57 C85.5 49 85.5 43 83.5 36.5 Z', 'M35 57 L39 49 C52 46 68 46 81 49 L85 57', c) } },
  bun: { label: 'Coque', back: c => disc(60, 16, 11, c), front: c => shape(HAIRLINE, c),
    withHat: { front: c => shape(UNDER_HAT.even, c) } },
  braids: { label: 'Tranças', back: BRAIDS, front: c => shape(CENTER_PART, c),
    withHat: { back: BRAIDS, front: c => shape('M36.5 36.5 C34.5 43 34.5 53 35 62 C43 57 54 47 60 36.5 C66 47 77 57 85 62 C85.5 53 85.5 43 83.5 36.5 Z', c) } },
  mohawk: { label: 'Moicano', front: c => shape('M51 41 C45 24 48 9 57 3 C59 8 62 8 65 4 C73 11 75 25 69 41 C63 38 57 38 51 41 Z', c),
    withHat: { front: c => shape('M49 36.5 L71 36.5 C72 41 71 45.5 68 49 C65.5 46.5 62.5 47 60 50 C57.5 47 54.5 46.5 52 49 C49 45.5 48 41 49 36.5 Z', c) } },
  scarf: { label: 'Véu', back: c => shape('M27 62 C24 28 43 14 60 14 C77 14 96 28 93 62 C93 82 99 96 102 112 L18 112 C21 96 27 82 27 62 Z', c), front: c => scarfFace('M29 60 C27 30 44 17 60 17 C76 17 93 30 91 60', c),
    withHat: { back: c => shape('M36 36.5 C28 44 27 53 27 62 C27 82 21 96 18 112 L102 112 C99 96 93 82 93 62 C93 53 92 44 84 36.5 Z', c), front: c => scarfFace('M29 60 C29 51 30 43 36 36.5 L84 36.5 C90 43 91 51 91 60', c) } },
  none: { label: 'Careca', front: () => line('M48 34 C51 31.5 54 30.5 57 30', 2.6, '#ffffff80') },
};

const eye = (x, pupil = 2.7) => `<ellipse cx="${x}" cy="59" rx="4.7" ry="5.6" fill="${WHITE}" stroke="${INK}" stroke-width="2.2"/>` + dot(x, 60, pupil) + dot(x + 1, 58.8, 0.9, WHITE);
const brows = 'M44.5 49.5 C47 47.5 51 47.5 53.5 49 M66.5 49 C69 47.5 73 47.5 75.5 49.5';
const smileEye = x => line(`M${x - 5} 61 C${x - 3} 56 ${x + 3} 56 ${x + 5} 61`);
const heart = x => `<path d="M${x} 65 C${x - 9} 59 ${x - 6} 52.5 ${x} 56.5 C${x + 6} 52.5 ${x + 9} 59 ${x} 65 Z" fill="#ff4d5e" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
const star = (x, y, r, fill, width = 2.2) => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 ? r * 0.48 : r;
    return `${(x + Math.cos(angle) * radius).toFixed(1)},${(y + Math.sin(angle) * radius).toFixed(1)}`;
  });
  return `<polygon points="${points.join(' ')}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`;
};

const EYES = {
  open: { label: 'Abertos', draw: () => eye(49) + eye(71) + line(brows, 2.6) },
  lashes: { label: 'Cílios', draw: () => eye(49) + eye(71) + line('M44.6 56 L41.4 53.6 M46.4 54 L44.4 51 M75.4 56 L78.6 53.6 M73.6 54 L75.6 51', 2.2) },
  happy: { label: 'Sorrindo', draw: () => smileEye(49) + smileEye(71) },
  wink: { label: 'Piscadela', draw: () => eye(49) + smileEye(71) + line('M44.5 49.5 C47 47 51 47 53.5 48.5', 2.6) },
  sleepy: { label: 'Com sono', draw: () => line('M44 59 C46 63 52 63 54 59 M66 59 C68 63 74 63 76 59') },
  wide: { label: 'Arregalados', draw: () => [49, 71].map(x => `<circle cx="${x}" cy="58.5" r="6.8" fill="${WHITE}" stroke="${INK}" stroke-width="2.2"/>${dot(x, 58.5, 2)}`).join('') + line('M43 47 C46 44.5 51 44.5 54 46.5 M66 46.5 C69 44.5 74 44.5 77 47', 2.6) },
  love: { label: 'Apaixonados', draw: () => heart(49) + heart(71) },
  stars: { label: 'Estrelados', draw: () => star(49, 59, 7.4, '#ffd23f') + star(71, 59, 7.4, '#ffd23f') },
};

// edge: a cor do traço da boca (clara, em cima de barba escura)
const MOUTH = {
  smile: { label: 'Sorriso', draw: edge => line('M51 73 C54 79 66 79 69 73', 3.2, edge) },
  grin: { label: 'Risada', draw: () => shape('M49 71.5 C49 82 55 85 60 85 C65 85 71 82 71 71.5 Z', '#8c1f2f') + flat('M51.2 73 L68.8 73 L68 76.4 L52 76.4 Z', WHITE) + flat('M54 82 C56 79.5 64 79.5 66 82 C63 84 57 84 54 82 Z', '#ff7d8f') },
  smirk: { label: 'Meio sorriso', draw: edge => line('M53 76 C59 77.5 65 76 68 71.5', 3.2, edge) },
  flat: { label: 'Sério', draw: edge => line('M53 75.5 L67 75.5', 3.2, edge) },
  wow: { label: 'Uau', draw: () => `<ellipse cx="60" cy="77" rx="4.6" ry="6" fill="#8c1f2f" ${outline('#8c1f2f')}/>` },
  tongue: { label: 'Língua', draw: edge => shape('M56 75.5 L56 80 C56 86 65 86 65 80 L65 75.5 Z', '#ff7d8f') + line('M51 73 C54 77.5 66 77.5 69 73', 3.2, edge) },
  fangs: { label: 'Vampiro', draw: edge => `<path d="M54 76 L56 82 L58.4 76.8 Z M61.6 76.8 L64 82 L66 76 Z" fill="${WHITE}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>` + line('M50 73.5 C54 77.5 66 77.5 70 73.5', 3.2, edge) },
};

const MUSTACHE = 'M60 69.5 C56 66.5 49 67 45.5 72.5 C50 75.5 57 75 60 71.8 C63 75 70 75.5 74.5 72.5 C71 67 64 66.5 60 69.5 Z';
const BEARD = {
  none: { label: 'Sem barba', draw: () => '' },
  mustache: { label: 'Bigode', draw: c => shape(MUSTACHE, c) },
  goatee: { label: 'Cavanhaque', under: c => flat('M50 82 C54 80 66 80 70 82 C70 90 66 94.5 60 94.5 C54 94.5 50 90 50 82 Z', c) + line('M50 83 C50 90 54 94.5 60 94.5 C66 94.5 70 90 70 83'), draw: () => '' },
  full: { label: 'Barba cheia', aroundMouth: true, under: c => flat('M36 56 C37 68 43 73 49 71 C53 69.6 57 70 60 71.4 C63 70 67 69.6 71 71 C77 73 83 68 84 56 L84.5 62 C86 83 76 97 60 97 C44 97 34 83 35.5 62 Z', c) + line('M36 56 L35.5 62 C34 83 44 97 60 97 C76 97 86 83 84.5 62 L84 56'), draw: () => '' },
};

const lens = (x, fill, rx = 9.5, ry = 9) => `<rect x="${x - rx}" y="${59 - ry}" width="${rx * 2}" height="${ry * 2}" rx="4" fill="${fill}" ${outline(fill)}/>`;
const TEMPLES = 'M39.5 57 L35.5 55.5 M80.5 57 L84.5 55.5';
const GLASSES = {
  none: { label: 'Sem óculos', draw: () => '' },
  round: { label: 'Redondos', draw: () => disc(49, 59, 9.5, '#ffffff38') + disc(71, 59, 9.5, '#ffffff38') + line(`M58.5 57.5 C59.5 56.5 60.5 56.5 61.5 57.5 ${TEMPLES}`) },
  shades: { label: 'Escuros', draw: () => shape('M38 53 L58 53 L57 63 C55 68 42 68 40 62 Z', '#23262e') + shape('M62 53 L82 53 L80 62 C78 68 65 68 63 63 Z', '#23262e') + line('M56 54 L64 54') + line('M44 57.5 L48 57 M68 57.5 L72 57', 2.2, '#ffffff8c') },
  cinema: { label: '3D', draw: () => lens(49, '#ff4d5e', 11, 8.5) + lens(71, '#3fa9ff', 11, 8.5) + line('M43 55 L46 55 M65 55 L68 55', 2.2, '#ffffffb3') },
  hero: { label: 'Máscara', draw: () => `<path fill-rule="evenodd" d="M36 54 C44 47 54 49 60 53 C66 49 76 47 84 54 C84 66 76 70 70 68 C65 67 62 64 60 64 C58 64 55 67 50 68 C44 70 36 66 36 54 Z M43.5 59 C44.5 54.5 53.5 54.5 54.5 59 C53.5 63.5 44.5 63.5 43.5 59 Z M65.5 59 C66.5 54.5 75.5 54.5 76.5 59 C75.5 63.5 66.5 63.5 65.5 59 Z" fill="#e23c4b" ${outline('#e23c4b')}/>` },
};

// covers: cobre o alto da cabeça (de 36 a 84 de largura, na altura 36,5); o cabelo usa o withHat
const HAT = {
  none: { label: 'Sem chapéu', draw: () => '' },
  beret: { label: 'Boina', covers: true, draw: () => shape('M31 37 C24 22 44 9 64 11 C86 13 97 25 89 36 C74 42 46 43 31 37 Z', '#d63f4c') + line('M62 11 L63 5') },
  fedora: { label: 'Aventura', covers: true, draw: () => shape('M40 33 C40 16 47 10 53 12 C58 15 62 15 67 12 C73 10 80 16 80 33 Z', '#9a6a3f') + shape('M40 27 L80 27 L81 35 L39 35 Z', '#4b3021') + shape('M22 37 C34 31 86 31 98 37 C94 45 26 45 22 37 Z', '#9a6a3f') },
  wizard: { label: 'Magia', covers: true, draw: () => shape('M38 34 C46 22 50 8 70 1 C68 12 76 22 82 34 Z', '#5a4bc4') + star(60, 22, 5, '#ffd23f', 1.8) + shape('M24 37 C36 30 84 30 96 37 C90 45 30 45 24 37 Z', '#5a4bc4') },
  popcorn: { label: 'Pipoca', covers: true, draw: () => puff([[40, 15, 8], [51, 10, 8], [69, 10, 8], [80, 15, 8], [60, 9, 9], [60, 16, 8]], '#ffeeb8') + shape('M28 18 L92 18 L89 41 L31 41 Z', WHITE) + flat('M40 19.6 L50.4 19.6 L51.4 39.4 L42 39.4 Z M69.6 19.6 L80 19.6 L78 39.4 L68.6 39.4 Z', '#e23c4b') + line('M28 18 L92 18 L89 41 L31 41 Z') },
  crown: { label: 'Coroa', covers: true, draw: () => shape('M32 39 L28 14 L44 25 L60 9 L76 25 L92 14 L88 39 Z', '#ffc94d') + dot(60, 30, 3.2, '#e23c4b') + dot(45, 32, 2.4, '#3fa9ff') + dot(75, 32, 2.4, '#3fa9ff') },
  headphones: { label: 'Fones', draw: () => line('M33 56 C29 16 91 16 87 56', 8) + line('M33 56 C29 16 91 16 87 56', 2.6, '#e8eaf0') + mirror(`<rect x="26" y="50" width="12" height="20" rx="6" fill="#ff6b6b" ${outline('#ff6b6b')}/>`) },
};

const BODY = 'M14 126 C14 104 30 97 47 93 L73 93 C90 97 106 104 106 126 Z';
const COLLAR = 'M46 93 C50 103 70 103 74 93';
const CORD = 'M55 108 L54 116 M65 108 L66 116';
const STRIPES = 'M22 107 C34 101 40 104 60 104 C80 104 86 101 98 107 L101 112 L19 112 Z M16.4 117.5 L103.6 117.5 L105 123 L15 123 Z';
// Detalhe claro sempre com contorno: na roupa branca ele sumia
const CLOTHES = {
  tee: { label: 'Camiseta', draw: c => shape(BODY, c) + line(COLLAR, 3.2, edgeOf(c)) },
  stripes: { label: 'Listrada', draw: c => shape(BODY, WHITE) + flat(STRIPES, c) + line(STRIPES, 1.8) + line(BODY) + line(COLLAR) },
  hoodie: { label: 'Moletom', draw: c => shape(BODY, c) + shape('M40 96 C38 88 48 87 60 95 C72 87 82 88 80 96 C76 104 66 107 60 108 C54 107 44 104 40 96 Z', c) + line(CORD, 6) + line(CORD, 2.6, WHITE) },
  turtleneck: { label: 'Gola alta', draw: c => shape(BODY, c) + shape('M46 84 C54 89 66 89 74 84 L75 98 C66 103 54 103 45 98 Z', c) },
  shirt: { label: 'Camisa', draw: c => shape(BODY, c) + shape('M47 91 L60 103 L51 110 L42 95 Z', WHITE) + shape('M73 91 L60 103 L69 110 L78 95 Z', WHITE) + line('M60 104 L60 124', 3.2, edgeOf(c)) },
  tux: { label: 'Gala', draw: c => shape(BODY, c) + shape('M46 93 L60 124 L74 93 C66 98 54 98 46 93 Z', WHITE) + shape('M60 102 L50 96.5 L50 107.5 Z M60 102 L70 96.5 L70 107.5 Z', '#e23c4b') + dot(60, 112, 1.6) },
};

const colors = list => Object.fromEntries(list.map(([id, label, value]) => [id, { label, value }]));
const SKIN = colors([
  ['a', 'Muito clara', '#ffe1cb'], ['b', 'Clara', '#fbc9a2'], ['c', 'Clara dourada', '#edb487'], ['d', 'Média', '#d79b68'],
  ['e', 'Morena', '#b87c4c'], ['f', 'Escura', '#94603a'], ['g', 'Muito escura', '#6f452c'], ['z', 'Alienígena', '#8fd17a'],
]);
const HAIR_COLOR = colors([
  ['black', 'Preto', '#17171c'], ['graphite', 'Grafite', '#3d3b46'], ['dark', 'Castanho-escuro', '#54362a'], ['brown', 'Castanho', '#87532f'], ['red', 'Ruivo', '#cf5d30'],
  ['blond', 'Loiro', '#f0c264'], ['gray', 'Grisalho', '#c3c8d1'], ['pink', 'Rosa', '#ff8fb8'], ['blue', 'Azul', '#4d8df0'], ['green', 'Verde', '#3fbf94'], ['purple', 'Roxo', '#9a70e6'],
]);
const CLOTHES_COLOR = colors([
  ['yellow', 'Amarelo', '#ffc94d'], ['teal', 'Turquesa', '#3ecfc0'], ['pink', 'Rosa', '#ff8fb8'], ['purple', 'Roxo', '#9a7cf0'], ['coral', 'Coral', '#ff8c69'],
  ['red', 'Vermelho', '#e23c4b'], ['blue', 'Azul', '#3f7fe0'], ['green', 'Verde', '#3aa66f'], ['white', 'Branco', '#f1efe8'], ['graphite', 'Grafite', '#434752'], ['black', 'Preto', '#17171c'],
]);
const BACKGROUND = colors([
  ['graphite', 'Grafite', '#30343b'], ['yellow', 'Amarelo', '#ffc94d'], ['teal', 'Turquesa', '#2fb5a7'], ['pink', 'Rosa', '#f27fa9'], ['purple', 'Roxo', '#7d63d6'],
  ['coral', 'Coral', '#f47a57'], ['blue', 'Azul', '#3a74cc'], ['green', 'Verde', '#2f8f62'], ['cream', 'Creme', '#efe4cd'], ['night', 'Noite', '#1c2240'], ['black', 'Preto', '#0b0c0e'],
]);

// As escolhas, na ordem do montador. colors: as opções são cores (value); as outras têm desenho.
// color: a cor que pinta a peça. closeUp: detalhe do rosto, que o montador mostra de perto.
export const PARTS = {
  skin: { label: 'Pele', options: SKIN, colors: true },
  hair: { label: 'Cabelo', options: HAIR, color: 'hairColor' },
  hairColor: { label: 'Cor do cabelo e da barba', options: HAIR_COLOR, colors: true },
  eyes: { label: 'Olhos', options: EYES, closeUp: true },
  mouth: { label: 'Boca', options: MOUTH, closeUp: true },
  beard: { label: 'Barba', options: BEARD, color: 'hairColor', closeUp: true },
  glasses: { label: 'Óculos', options: GLASSES, closeUp: true },
  hat: { label: 'Chapéu', options: HAT },
  clothes: { label: 'Roupa', options: CLOTHES, color: 'clothesColor' },
  clothesColor: { label: 'Cor da roupa', options: CLOTHES_COLOR, colors: true },
  background: { label: 'Fundo', options: BACKGROUND, colors: true },
};

const DEFAULT_LOOK = {
  skin: 'c', hair: 'short', hairColor: 'dark', eyes: 'open', mouth: 'smile', beard: 'none',
  glasses: 'none', hat: 'none', clothes: 'tee', clothesColor: 'blue', background: 'graphite',
};

// look: { skin: 'c', hair: 'short', ... }. O que faltar ou esta versão não conhecer vira o padrão.
export const completeLook = look => Object.fromEntries(Object.entries(PARTS).map(([key, { options }]) =>
  [key, Object.hasOwn(options, look[key]) ? look[key] : DEFAULT_LOOK[key]]));

const HEAD = 'M36 50 C36 34 46 25 60 25 C74 25 84 34 84 50 L84 63 C84 80 73 89.5 60 89.5 C47 89.5 36 80 36 63 Z';

export function avatarSvg(look) {
  const known = completeLook(look);
  const part = key => PARTS[key].options[known[key]];
  const skin = part('skin').value;
  const hairColor = part('hairColor').value;
  const hair = part('hair');
  const hat = part('hat');
  const beard = part('beard');
  const worn = (hat.covers && hair.withHat) || hair;
  return `<svg class="avatar-drawing" viewBox="0 0 120 120" aria-hidden="true" focusable="false">`
    + `<rect width="120" height="120" fill="${part('background').value}"/>`
    + (worn.back?.(hairColor) || '')
    + shape('M49 78 L49 97 C54 103 66 103 71 97 L71 78 Z', skin)
    + flat('M50.6 88 C56 92 64 92 69.4 88 L69.4 92 C64 97 56 97 50.6 92 Z', `${INK}40`)
    + part('clothes').draw(part('clothesColor').value)
    + disc(35.5, 61, 6, skin) + disc(84.5, 61, 6, skin)
    + shape(HEAD, skin)
    + dot(43, 69, 3.6, '#ff5d6e4d') + dot(77, 69, 3.6, '#ff5d6e4d')
    + (beard.under?.(hairColor) || '')
    + line('M58.4 66.5 C59.4 67.8 61 67.8 62 66.5', 2.6)
    + part('mouth').draw(beard.aroundMouth && brightness(hairColor) < 70 ? '#e0998c' : INK)
    + beard.draw(hairColor)
    + part('eyes').draw()
    + worn.front(hairColor)
    + part('glasses').draw()
    + hat.draw()
    + '</svg>';
}

// Um avatar ao acaso. Barba, óculos e chapéu saem em um terço das vezes: todos juntos, sempre, viravam
// fantasia e escondiam o rosto
const SPARE = ['beard', 'glasses', 'hat'];
export function randomLook(random = Math.random) {
  const pick = ids => ids[Math.floor(random() * ids.length)];
  return Object.fromEntries(Object.entries(PARTS).map(([key, { options }]) =>
    [key, SPARE.includes(key) && random() > 1 / 3 ? 'none' : pick(Object.keys(options))]));
}
