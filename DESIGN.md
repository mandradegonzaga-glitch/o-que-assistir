# DESIGN.md: O Que Assistir

Sistema visual do app. **Este arquivo decide** quando uma skill de design (`/unslop`, `/hallmark`, `frontend-design`, skills do Emil) sugerir algo diferente: o que está aqui ganha. Mudar uma regra daqui é decisão do dono do projeto, não de uma auditoria.

**Os valores moram no `:root` de `src/styles/style.css`.** Aqui ficam só os nomes dos tokens e as regras de uso, para não haver dois lugares com o mesmo número. Se um valor mudar, muda lá.

Direção decidida nas varreduras do Dribbble (2026-11-06 a 08) e nas etapas 1 a 5 do redesign.

## Produto e personalidade

- **Produto:** ajuda uma pessoa (ou um casal, ou amigos) a decidir o que assistir hoje: filme, série, dorama, anime ou novela, com sorteio, Match, listas e indicações.
- **Personalidade:** noturno, divertido e decidido. O app escolhe por você, sem cerimônia.
- **Mundo:** uma sala de cinema à noite: ingresso, canhoto, letreiro, a luz da tela no escuro.
- **Momentos** (onde a cor e o capricho moram): o pôster e o fundo ambiente com a cor dele, a revelação do sorteio (o ingresso da marca no clique e, por cima, a pilha de pôsteres, que cai sem esperar as imagens: cada um mostra o verso do ingresso até a sua chegar; o sorteado vira ingresso com o canhoto "Sessão de hoje", 2026-12-05), o ingresso gerado e o Deu Match!.
- **Assinatura:** o ingresso: cantos recortados, canhoto, picote. Aparece no sorteio e no ingresso compartilhado, e não vira enfeite em outros lugares. Saiu do perfil e da compatibilidade com um amigo (decisão do dono, 2026-12-23: o bloco cheio na cor do tipo parecia versão antiga).

## Cor

- **Fundo grafite neutro (decisão do dono, 2026-12-02, trazendo o visual do O que jogar; antes azul-noite).** `--bg-deep` (sombras e véus) → `--bg-primary` → `--bg-secondary` → `--bg-tertiary` → `--bg-card` → `--bg-elevated` formam a rampa, quase sem tom: a cor da tela vem dos pôsteres e dos botões. Transparências usam `color-mix()` sobre esses tokens, nunca a cor escrita. Exceções fora do CSS: `theme-color` no `index.html` e as cores do `manifest.json` repetem `--bg-primary`, porque ali não existe variável; o canvas (roleta, ingresso) lê os tokens por `src/ui/themeColor.js`, do `<body>` (onde fica o `data-theme`), então `--accent-primary` ali é a cor do tipo atual.
- **Texto:** `--text-primary`, `--text-secondary`, `--text-tertiary`, `--text-muted` (o muted só para metadados, sempre ≥ 4,5:1).
- **Um destaque por tipo**, trocado por `[data-theme]`: filme = amarelo de bilheteria, série = luz de tela (turquesa), dorama = flor de cerejeira (rosa), anime = neon violeta (`#b69cff`), novela = coral quente (`#ff8c69`) (2026-12-05; todos com contraste 8:1 ou mais contra o texto escuro `--accent-on`). Usar sempre `--accent-primary` / `--accent-text` / `--accent-on`, nunca a cor escrita. **O destaque só aparece no que se aperta ou no que está escolhido** (2026-12-02): botão principal, pílula/aba escolhida, traço da aba atual, barra de progresso, foco, e o número que importa. O ingresso da marca (ícone do logo) também leva o destaque. O nome do app, títulos, ícones decorativos, números de etapa, avisos e bordas ao passar o mouse ficam em branco/cinza (`--border-strong` no hover). Botão secundário = contorno neutro. Filme/Série/Dorama: ícone neutro até ser escolhido. Selos sobre o pôster (Estreia, posição do Top 10) são escuros. Erro usa `--danger`, nunca o destaque.
- **Roleta (2026-12-08):** fatias em dois tons de grafite alternados (`--bg-elevated`/`--bg-secondary`; a última de uma roda ímpar em `--bg-card`), nomes em branco. Ao parar, a fatia vencedora acende no destaque do tipo (nome em `--accent-on`) e as outras escurecem; a cor da roda é só a do resultado. "Encher com" usa as pílulas de filtro do Início (`.filter-pill`), neutras.
- **Verde** (`--accent-success`) só para estado bom ("Já vi" marcado, sucesso). Voto é botão: o "Quero" do Match vai na cor do tipo (2026-12-09).
- **Bordas:** `--border-subtle` / `--border-default` / `--border-strong`, linhas finas.
- **Brilho e degradê (decisão do dono, 2026-11-10): só no conteúdo.** Liberado no fundo ambiente com a cor do pôster, no ingresso, no sorteio e no Deu Match!. Na moldura (botões, barras, cartões, abas, gavetas) **não há brilho colorido** (`--shadow-glow`) nem degradê de uma cor para outra. Profundidade vem de degrau de fundo + linha fina + as sombras neutras `--shadow-*`.
- Nada de degradê roxo → azul, texto em degradê ou mancha de cor atrás do conteúdo.

## Tipografia

- **Texto:** `--font-family` (Hanken Grotesk), pesos 400 e 500; 700 para títulos, botões e números de destaque.
- **Letreiro:** `--font-display` (Big Shoulders Display) **só na marca e nos momentos**: logo, splash, ingresso e canhoto do sorteio, carimbo e verso do Match, VS da Cine-batalha, miolo da roleta. **Títulos de seção e de página, botões, rótulos e números vão na fonte de texto** (decisão do dono, 2026-12-02, como no O que jogar), em frase normal, sem maiúsculas forçadas.
- Sem itálico para ênfase (hoje há 0 usos).
- Números com `font-variant-numeric: tabular-nums` quando ficam em coluna ou contam.
- Espaçamento negativo só em texto grande (`--letter-spacing-tight` a partir de ~32px). Texto pequeno fica com 0.

## Ícones

- **Phosphor**, gerados por `scripts/build-icons.mjs` em `src/ui/phosphor.js` (`ph()`, `data-ph`). Peso: duotone = destaque, regular = interface, bold = ≤16px, fill = ativo (regra no script).
- Desenhos próprios só onde o Phosphor não tem: roleta (`scripts/icons-custom/`), marca/ingresso e QR.
- **Nenhum emoji como ícone.** Exceção temporária: as reações, até a etapa 5e (selos ilustrados). O emoji que o banco guarda nas listas é traduzido por `src/ui/listIcons.js`.
- O ícone herda a cor do papel do texto; ícone colorido só quando é estado (Já vi verde, Salvar aceso).

## Espaço, raio e layout

- Espaço: `--space-xs` … `--space-2xl` (grade de 4). Valor solto só para centralizar algo de fato.
- Raio: `--radius-sm` / `-md` / `-lg` / `-xl`; pôster `--radius-poster`. Raio interno = externo − espaço entre eles.
- **Celular primeiro.** Conteúdo centralizado e limitado em `.container` (960px); no computador as margens crescem, a grade não. (Decisão: não seguir a regra do unslop de "app ocupa a tela toda", que vale para painel de trabalho, não para este app.)
- **Barra de baixo (celular), como no O que jogar (2026-12-02):** pílula flutuante com Início · Roleta · **Sortear** (centro exato, pílula cheia na cor do tipo) · Match · Biblioteca, só com o nome (sem ícone). A tela atual fica em negrito, com fundo `--bg-tertiary` e um traço na cor do tipo que desliza até ela (250 ms, `--ease-out`; reduzir movimento: aparece). O canto inferior direito tem arranjo próprio (ver fim do `style.css` e o teste que mede os pares).
- **Abas do computador (2026-12-05):** no cabeçalho, logo depois do logo, como o menu de um site: Início · Roleta · Match · Biblioteca, só com o nome; a atual em branco e negrito, com o mesmo traço que desliza da barra de baixo (`.nav-underline`). Sem pílula (solta no meio, ficava desproporcional) e sem bloco na cor do tipo. Entre 641 e 959px as abas descem para uma fileira própria embaixo do logo; o logo nunca quebra linha. O Sortear do computador continua no botão-ingresso do Início.
- **Logo (2026-12-08):** tocar nele volta ao Início e ao alto da página, no computador e no celular; continua com a cara de título (sem fundo nem borda de botão).
- **Abre direto no conteúdo (2026-12-02):** sem conta, o app entra sozinho como convidado; "Entrar" (contorno neutro) fica no topo no lugar de Amigos, que pede conta, e o avatar do convidado é só o boneco, sem o nome "Convidado" (também no computador, 2026-12-05). Até a sessão responder, nem "Entrar" nem Amigos aparecem. A primeira visita é um aviso no alto do Início ("Escolher" abre serviços e gêneros), nunca uma tela por cima.
- **Início com conteúdo primeiro (parte B, 2026-12-05, como o "Descobrir" do O que jogar):** no alto, abas de texto **Filmes · Séries · Doramas · Animes · Novelas** (a atual em branco e negrito, com o traço que desliza na cor do tipo): o tipo escolhe o que a tela inteira mostra; no celular as 5 abas rolam de lado, sem barra, e a escolhida fica sempre inteira à vista. Depois a busca, com o **Sortear** ao lado (cheio na cor do tipo; no celular fica só na barra de baixo). Depois uma fileira de pílulas de 40px com os filtros e, logo depois de uma divisória fina, os "Outros jeitos de escolher" (Surpreenda-me, Sessão às escuras, Cine-batalha: pílulas do mesmo tamanho e cor das de filtro, só com o nome, sem ícone; a frase fica para o leitor de tela e no guia; sem espaço, quem quebra são os filtros; no celular, fileira própria logo abaixo deles). Filtros: Gênero ▾ · Onde assistir ▾ · Duração ▾ · "+ filtros" (Clima, Nota, ator, parecido, país e ano, com o número de ativos); cada ▾ abre um painel com as fichas logo embaixo, um por vez, e a pílula mostra o valor escolhido; no celular a fileira rola de lado. Depois, fileiras de pôsteres: Continue assistindo, Em alta (numerada), Lançamentos, que seguem o tipo e os filtros; no computador, 5 pôsteres inteiros por vez e setas ‹ › que passam 5, **sem barra de rolagem**; no celular, arrastar. "Ver tudo" abre a lista em grade ali mesmo, 5 por linha no computador (3 no celular), do mesmo tamanho da fileira. "Seus últimos sorteios" (fileira de pôsteres igual a Em alta, some quando vazia; "Limpar histórico" sempre à vista, pergunta antes; substitui a faixa "Histórico" e a janela) e "Indicações do dia", um de cada tipo (5 pôsteres numa linha no computador; no celular, 3 à vista e o resto com o dedo; o gênero embaixo não repete o que o tipo já diz, como Animação no anime). Sem passos ① ②, sem cartão "Filtros", sem botão-ingresso. Enquanto o app carrega (recarregar), o ingresso da marca pulsa no centro, com o nome embaixo. Títulos de seção num tamanho só (`.home-row__title`): brancos, 1,2rem, negrito (2026-12-08; em cinza e 0,85rem ficavam apagados), nota embaixo em cinza claro; os botões da direita ("Ver tudo", "Limpar histórico") não se espremem, quem quebra linha é o título. Pôster que cresce ao passar o mouse precisa de respiro no contêiner que rola (senão é cortado e aparece barra).
- Gavetas (`src/ui/sheet.js`) no lugar de janelas centrais.

## Componentes e detalhes

- **Bolinha de status (decisão do dono, 2026-11-10): só quando informa.** Amigo online, Match ao vivo, novidade não vista. Nunca como enfeite.
- Pílulas para filtros e tipos; cartões sem cartão dentro de cartão.
- **Pé preso (`.sheet-foot`, 2026-12-21):** janela comprida deixa "Fechar" e a ação principal sempre à vista. Com janela aberta, o aviso vai para o alto.
- **Pessoas em círculos (2026-12-21, ref. Reelmark e Weto):** 60px, inicial e nome embaixo; no celular a fileira rola de lado com o próximo cortado na borda, no computador quebra linha. Um toque faz a ação; enviado = selo verde de certo.
- **Perfil do amigo (2026-12-21):** fundo com a cor de um título em comum; no alto, você e o amigo em dois círculos que se aproximam conforme a compatibilidade (2026-12-23), a porcentagem grande na cor do tipo, que sobe uma vez, gêneros lado a lado (você na cor do tipo, o amigo em cinza) e abas de texto Em comum · Já viu · Quer ver. Um título aparece numa aba só.
- **Avatar (2026-12-23):** no círculo entram a foto, o desenho montado ou a inicial, sempre por `src/ui/avatar.js`. Os desenhos seguem o traço dos selos das reações: cor chapada, contorno escuro grosso (3,2 em 120), rosto simples; o contorno é escuro também no preto (contorno claro em volta foi recusado, 2026-12-23; o preto é `#16161a`, mais escuro que a janela para a bolinha aparecer), e detalhe claro de roupa sempre leva contorno. Cada cabelo tem o próprio desenho para usar embaixo de chapéu, nunca cortado. Peça nova entra só em `src/ui/avatarDrawing.js`. Montador: prévia no alto, partes em pílulas, opções já desenhadas no avatar da pessoa (as do rosto, de perto) e cores em bolinhas de 44px (40px no computador, para caberem numa linha); a escolhida ganha o anel na cor do tipo. A janela não muda de altura ao trocar de parte.
- **Perfil (2026-12-21):** avatar (o lápis abre o montador), nome e uma linha de resumo; abas de texto Gosto · Progresso · Ajustes (as mesmas do perfil do amigo). Formulário só em Ajustes. Contador zerado não aparece.
- **Seu gosto (2026-12-23, ref. Reelmark):** cartão grafite tingido pela cor do último título visto do gênero favorito; o gosto numa frase ("Você é de drama, com um pé na ficção científica"), a década e três pôsteres em leque do que combina. A imagem de compartilhar é a mesma composição.
- **Medalhas (2026-12-21):** disco de 56px com um anel que enche conforme o andamento; completo, anel e ícone ganham a cor da conquista. Sem brilho nem degradê. Tocar abre a explicação embaixo da linha. No perfil ficam à vista as ganhas e as três mais perto de sair; as outras, em "Ver todas as que faltam" (2026-12-23). Entram uma a uma na primeira vez que aparecem desde que o app abriu.
- **Faixa de conquista (2026-12-23):** conquista, nível e desafio numa faixa fina de grafite no alto, com a medalha na cor dela, por 3,2 s; um toque fecha. Substitui o bilhete cheio na cor dourada, que cobria o meio das janelas. Com janela aberta, o aviso comum espera embaixo dela.
- **Progresso (2026-12-23):** nível, sequência e últimos pontos num cartão só; depois os desafios e as conquistas.
- **Barras:** com trilho quando medem até um fim (nível, desafio); sem trilho quando só comparam (seus gêneros).
- **Lista por link (2026-12-21):** os pôsteres abrem em leque e se acomodam na grade (1 s, uma vez), 5 por linha no computador e 3 no celular.
- Esqueletos no formato exato da tela que vai chegar.
- Foco visível em todo elemento interativo (`:focus-visible`), sem atraso.
- **Página da série (2026-12-08, ref. CineWave):** o próximo episódio fica numa barra presa no pé (progresso à esquerda, que leva aos episódios; botão cheio na cor do tipo "Vi o T01E03" à direita, que marca e já passa ao seguinte). Série nunca vista: "Começar · N episódios" e o T01E01. Some quando a série acaba.
- **"Nova temporada" (2026-12-08):** etiqueta pequena acima do nome, borda e texto na cor do tipo, só nas séries que a pessoa segue (Continue assistindo, Em Andamento), quando a 2ª temporada em diante estreou nos últimos 60 dias. Não vai no pôster: nesses cartões ele é pequeno demais.

## Movimento

- Curvas: `--ease-out` (padrão, saída forte), `--ease-in-out` (algo que já está na tela muda de lugar), `--ease-drawer` (gavetas). `--ease-bounce` só em celebração (Deu Match!, conquista).
- Durações: `--duration-fast` / `-normal` / `-slow`. Entradas grandes (sorteio, abertura) podem passar disso, porque são momentos.
- Animar só `transform`, `opacity`, cor e filtro curto. Nunca `transition: all`, nunca largura/altura/top/left.
- `:hover` só dentro de `(hover: hover) and (pointer: fine)`. Apertar = `scale(0.97)`.
- **Reduzir movimento:** mais suave, não zero; o sorteio abre direto.
- Nada que pisca ou pulsa sem estar "ao vivo".
- **Salvar (2026-12-08, ref. 60fps):** o pôster sai do botão, sobe num arco, gira e encolhe até a aba Biblioteca à vista (topo no computador, barra de baixo no celular), que dá um pulinho. 650 ms, `--ease-in-out`. Tirar da lista não voa; reduzir movimento só salva.
- **Reações "Como foi?" (2026-12-09):** selos ilustrados coloridos num miolo grafite `#272a2f` (a imagem é só o miolo, feito pelo dono a partir dos desenhos da etapa 5e); o anel é do CSS (`--seal-ring`), igual nos seis, e na cor do tipo no escolhido. No título, os seis numa fileira só, sem bloco em volta, nome pequeno embaixo; a escolhida cresce (`scale`), as outras apagam; ao aparecer, entram um a um. Carimbo: a escolhida voa até o "Já visto" e toma o lugar do check (o botão segue verde).
- **Cine-batalha (2026-12-21, ref. Duels e Bracket tree):** chave de torneio no alto (final em cima, primeira fase embaixo, miniaturas dos pôsteres, "?" no que falta); o vencedor sobe e a linha dele se desenha na cor do tipo, o perdedor fica cinza e apagado. Os dois pôsteres quase colados, sem moldura, com o VS num círculo sobre a emenda (some enquanto se lê a sinopse). A dupla entra em diagonal e o VS carimba; o voto vale na hora, a animação nunca segura o próximo. Campeão com letras que surgem e "Passou por A, B e C".
- **Sessão às escuras (2026-12-21):** ao revelar, uma sombra cobre a luz na cor do tipo até sobrar o anel (eclipse), e o pôster se abre de dentro dele (`clip-path`, exceção à regra de só animar `transform` e `opacity`, como as linhas da chave).
- **Surpreenda-me (2026-12-21):** o ingresso da marca vira a carta com o motivo ("Fora da sua zona de conforto" e o gênero), fica o tempo de ler e gira para mostrar o pôster. Sem a carta (reduzir movimento), o motivo vai no aviso.
- As três revelações (sorteio, eclipse, carta) usam o mesmo palco: `src/ui/revealStage.js`.
- **Biblioteca (2026-12-08, captação Binge/Watchlist Central):** linha de resumo embaixo do título ("12 para ver, 48 vistos, 3 listas"), no estilo da linha de apoio das fileiras do Início. Em Quero Assistir, a pílula "Sortear daqui" (a mesma do Sortear da barra de baixo, em 32px) no alto da lista, com 2+ títulos à vista. Salvos que ainda não estrearam levam no pôster o selo "Estreia" do Início com quanto falta ("Amanhã", "Em 12 dias", depois a data). Remover: o x de Minhas Listas em todas as partes (ao passar o mouse no computador, sempre à vista no toque); em Em Andamento ele fecha a fileira do cartão, depois de "Episódios". Sem modo "Editar".

## Texto (pt-BR)

- Frases curtas e concretas; o título diz o contexto, sem saudação.
- Sem ponto final em rótulo, botão e título curto.
- Exclamação só em celebração (Deu Match!, conquista).
- Sem número ou depoimento inventado; dados de exemplo plausíveis.
- Toda funcionalidade nova entra no guia "Como usar" (`#modal-help`).

## Regras para as skills

- **`/unslop`:** usar em tela que já existe, sempre no **modo polimento** (manter esta direção). Mostrar a auditoria antes de editar.
- **`/hallmark`:** usar `audit` (relatório) ou em tela nova. **Sem o carimbo no CSS**, sem tema sorteado e sem `tokens.css` próprio: os tokens são os do `style.css`.
- **Achado que contradiz este arquivo:** recusar e anotar o motivo, sem aplicar. Se parecer que a regra daqui está errada, levar ao dono.
- Antes de mudar algo visual: perguntar sobre captação no Dribbble.
