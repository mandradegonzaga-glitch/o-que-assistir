// Cor de um token (src/styles/style.css) para quem desenha em canvas, que não lê CSS. Lê do <body>,
// onde fica o tema do tipo escolhido (`data-theme`, src/ui/navigation.js): assim `--accent-primary`
// é a cor do tipo atual, e os tokens do :root chegam por herança.
// Só para tokens com valor simples (hex); os montados com color-mix voltam como texto.
export function themeColor(name) {
    return getComputedStyle(document.body).getPropertyValue(name).trim();
}
