# Changelog - qualidade-a11y-seguranca

All notable changes to this feature will be documented in this file.

## [2026-12-23, Avatar, cartão de gosto e Progresso] — branch `redesign/o-que-jogar`

### Added
- Avatar da conta: montar um desenho (pele, cabelo, olhos, boca, barba, óculos, chapéu, roupa e fundo) ou usar uma foto, ajustada dentro do círculo. Aparece no topo, no perfil, em Amigos e na compatibilidade; só amigos veem.
- Banco: `database/avatars.sql` (aplicado). A função `delete-account` apaga as fotos junto com a conta (publicada, versão 6).

### Changed
- "Seu gosto" virou um cartão com uma frase e três pôsteres, no lugar do ingresso amarelo; a compatibilidade mostra as duas pessoas lado a lado.
- Avatar: cor preta em cabelo, roupa e fundo; cordão e listras visíveis em qualquer cor; o cabelo não quebra mais embaixo do chapéu.
- Progresso mais curto; a conquista nova aparece numa faixa fina no alto.

### Removed
- Banco: a view `series_in_progress` e a função `get_user_by_username`, sem uso no app e abertas a quem não tem conta (migração `remove_unused_view_and_lookup`, aplicada).

## [2026-12-09, Carimbo da reação e fileiras do Início] — branch `redesign/o-que-jogar` (local)

### Changed
- A reação escolhida voa até o "Já visto" e fica no lugar do check.
- Biblioteca: nome e nota embaixo de cada pôster, também nas listas e coleções; títulos antigos ganham a nota.
- O brilho do efeito 3D fica só sobre o pôster.
- Seus últimos sorteios e Indicações do dia com a nota no pôster; as Indicações entram em sequência e inclinam com o mouse, como as outras fileiras.

## [2026-12-09, Reações repaginadas] — branch `redesign/o-que-jogar` (local)

### Changed
- Reações: selos novos em círculo grafite; no título, os seis numa fileira só, a escolhida cresce e, ao aparecer, entram um a um.

## [2026-12-09, Match: tira de pôsteres e iniciais] — branch `redesign/o-que-jogar` (local)

### Changed
- Match: a barra de progresso virou uma tira de pôsteres com o voto de cada título; o botão "Quero" e o carimbo vão na cor do tipo; o "Deu Match!" mostra as iniciais das duas pessoas encostando no coração.

## [2026-12-09, Match: decidir na roleta] — branch `redesign/o-que-jogar` (local)

### Changed
- Match: com 2 ou mais títulos em comum, "Sortear entre os matches" virou "Decidir na roleta": uma roda só com os matches (os 8 mais bem avaliados, se passar disso) gira ali mesmo, sem sair do Match nem mexer na Roleta salva. A roda virou uma peça só (`src/ui/wheel.js`), usada pela Roleta e pelo Match (T001-160, D001-071).

## [2026-12-08, Roleta] — branch `redesign/o-que-jogar` (local)

### Added
- Roleta: "Encher com" Quero assistir e Últimos sorteios, até 8 opções (T001-159, D001-070).

### Changed
- Roleta: fatias em tons de grafite e, ao parar, a vencedora acende na cor do tipo (T001-158, D001-069).

### Fixed
- Canvas (roleta, cartão "Seu gosto") lia sempre o destaque de filme: `themeColor` agora lê do `<body>`.

## [2026-12-08, Biblioteca] — branch `redesign/o-que-jogar` (local)

### Added
- Biblioteca: resumo numa linha, "Sortear daqui" em Quero Assistir e contagem até a estreia nos salvos (T001-157, D001-068).
- Migração `database/watchlist_release.sql` (aplicada no banco).

### Changed
- Remover da Biblioteca pelo x de cada pôster (e de cada série em Em Andamento), como em Minhas Listas; o modo "Editar" saiu.
- Tocar no logo do topo volta ao Início, do alto da página.

## [2026-12-08, ideias da captação] — branch `redesign/o-que-jogar` (local, commit 4b5a14b)

### Added
- Página da série: barra presa no pé com o próximo episódio e o botão "Vi o T01E03"; Salvar faz o pôster voar até a Biblioteca; etiqueta "Nova temporada" nas séries em andamento (T001-156, D001-067).

## [2026-12-05, parte D: Início] — branch `redesign/o-que-jogar` (local, commit 0202227)

### Changed
- Outros jeitos de escolher na linha dos filtros, só com o nome; Histórico virou a fileira "Seus últimos sorteios"; ingresso da marca enquanto o app carrega; indicações sem gênero repetido; títulos das fileiras mais visíveis (T001-155, D001-066).

## [2026-12-05, novos tipos Anime e Novela] — branch `redesign/o-que-jogar` (local)

### Added
- Abas Animes e Novelas (só séries; novela só brasileira), com cor própria, nas fileiras, sorteio, Indicações do dia (5 cartões), Biblioteca e DNA (T001-154, D001-065).
- Migração `database/media_types_anime_novela.sql` (aplicada no banco).

## [2026-12-05, trazer o O que jogar: parte B] — branch `redesign/o-que-jogar` (local)

### Changed
- Início com conteúdo primeiro: abas Filmes · Séries · Doramas, busca com Sortear ao lado, filtros numa fileira de pílulas, fileiras Em alta e Lançamentos (T001-153, D001-064).
- Sorteio começa pelo ingresso da marca e a pilha cai sem esperar as imagens.

### Fixed
- Editar "Minhas plataformas" já escolhida agora atualiza as listas.

## [2026-12-05, trazer o O que jogar: topo no computador e parte C] — branch `redesign/o-que-jogar` (local)

### Changed
- Abas do computador no cabeçalho, na linha do logo, com o traço que desliza (T001-151, D001-062).
- Convidado sem o nome no topo; o topo não pisca "?" e Amigos ao abrir.
- Sorteio em pilha de pôsteres; o sorteado ganha o canhoto "Sessão de hoje" (T001-152, D001-063).

### Fixed
- Abrir o app sem conta não dá mais erro 403 no console.

## [2026-12-02, trazer o O que jogar: parte A2] — branch `redesign/o-que-jogar` (local)

### Changed
- Sem conta, o app abre direto no conteúdo como convidado; "Entrar" no topo (T001-150, D001-061).
- Barra de baixo como no O que jogar: só nomes, traço que desliza até a tela atual, Sortear no centro.
- Primeira visita: aviso no alto do Início em vez de tela por cima.

## [2026-12-02, trazer o O que jogar: parte A1] — branch `redesign/o-que-jogar` (local)

### Changed
- Fundo grafite neutro; a cor do tipo (filme/série/dorama) fica só nos botões, na seleção e no ingresso do logo (T001-149, D001-060).
- Títulos, botões e números na fonte do texto; a fonte estreita fica na marca e nos momentos.
- Mensagem de erro em vermelho (antes usava a cor de destaque).

## [2026-11-12, repasse do redesign: etapa 6, parte 1] — branch `redesign/repasse` (local, ainda não publicado)

### Added

- Sugestões de títulos enquanto você digita, na busca do Início e na Roleta
- "x" para apagar o que foi escrito nesses dois campos
- Roleta com pôster dos títulos, nomes de pé na roda, luzes piscando e resultado com "Ver título"

### Fixed

- Nomes de cabeça para baixo na roda da Roleta e texto de exemplo cortado no campo
- Canhoto do ingresso no sorteio dizia "Admite um"; agora "Sessão de hoje"
- Contorno do campo de ator cortado em "Mais filtros"

## [2026-11-12, repasse do redesign: etapa 5e] — branch `redesign/repasse` (local, ainda não publicado)

### Added

- Reações em selos ilustrados, com duas novas: "Não curti" e "Dormi no meio"
- O selo da reação aparece no pôster da Biblioteca e no perfil dos amigos

### Changed

- "Como foi?" em 3 colunas; o selo escolhido surge com um leve ressalto

### Fixed

- "Já visto" travado: tocar de novo tira de Já assistidos, com Desfazer
- Dois toques rápidos em cartões da Biblioteca abriam a parte errada

## [2026-11-11, repasse do redesign: etapa 5d] — branch `redesign/repasse` (local, ainda não publicado)

### Added

- Cartão "Seu gosto" no perfil: gênero favorito, década, títulos, seus gêneros acesos e 3 filmes que combinam
- Compartilhar o cartão como imagem
- Primeira visita numa tela só: escolha seus serviços e gêneros (ou pule)

### Changed

- As 4 telas de apresentação da primeira visita saíram (o guia continua em "Como usar")

## [2026-11-11, repasse do redesign: etapa 5] — branch `redesign/repasse` (local, ainda não publicado)

### Added

- Match de arrastar: o cartão segue o dedo, inclina e mostra "Quero" ou "Não quero"
- Cartão com o pôster grande; tocar vira e mostra a sinopse
- Botão Desfazer para voltar o último voto
- Tela "Deu Match!" com os pôsteres em comum, quem quer ver o quê e a onda de pontos

### Fixed

- A conquista "Par Perfeito" cobria o resultado do Match
- Elenco com poucas pessoas deixava só a primeira em destaque

## [2026-11-11, repasse do redesign: etapa 4] — branch `redesign/repasse` (local, ainda não publicado)

### Added

- Nota mínima nos filtros (★ 6+, 7+, 8+) e "Limpar filtros"
- Selo "Já vi" no pôster do que você já assistiu
- Filtros abrem e fecham em sanfona; resultados entram em sequência

### Fixed

- Clima e Onde assistir cortados na borda
- Texto de exemplo cortado em "Mais filtros"
- Busca no celular sem o nome e o ano dos títulos

## [2026-11-11, efeitos do clleancode] — branch `redesign/repasse` (local, ainda não publicado)

### Added

- Abertura do app: pilha de ingressos (com seus pôsteres) arremessados para o alto, uma vez por sessão
- "Parecidos" em carrossel: o pôster do meio em destaque, os vizinhos menores

## [2026-11-11, repasse do redesign: etapa 3] — branch `redesign/repasse` (local, ainda não publicado)

### Added

- Biblioteca abre numa visão geral: um cartão por parte, com a pilha de pôsteres que abre em leque e a contagem
- Nota embaixo do pôster na Biblioteca (títulos salvos a partir de agora)
- Filtro por tipo (Todos, Filmes, Séries, Doramas) em Quero Assistir e Já Assistidos

### Changed

- Remover da Biblioteca pelo "Editar" (os x não ficam mais por cima dos pôsteres)
- "Sair" fica no perfil; o convidado aparece com um boneco no avatar
- Grupos da Biblioteca em frase normal ("Filmes · 2")
- "Continue assistindo" com uma série só ocupa a largura

## [2026-11-11, repasse do redesign: etapa 2] — branch `redesign/repasse` (local, ainda não publicado)

### Added

- Série em andamento: "Próximo episódio" com barra no alto da página do título
- Episódios com foto da cena e data; temporadas em pílulas
- Elenco com o personagem; direção e roteiro (filme) ou criação (série)

### Changed

- Um botão só para marcar ou desmarcar a temporada; "Desmarcar série" discreto
- Sinopse antes do trailer; "Fechar" discreto no fim da página
- Quem chega pelo link de um título vê o título antes das boas-vindas

- Temporadas: todas à vista (quebram de linha); botão para recolher os episódios; sinopse em cada episódio
- "X" para fechar no alto da página do título

### Fixed

- Nome do episódio cortado
- Lista de episódios com rolagem própria dentro da gaveta

## [2026-11-11, repasse do redesign: etapa 1] — branch `redesign/repasse` (local, ainda não publicado)

### Added

- Frase de efeito do filme ou série acima da sinopse
- Nota no canto dos pôsteres e selo "Estreia" nos lançamentos recentes
- Classificação indicativa do Brasil (filmes) junto dos gêneros, em pílulas

### Fixed

- "·" sozinho no fim da linha nas Indicações do dia (e em outras linhas de informação)
- Abas da Biblioteca cortadas no celular

## [2026-11-10, auditoria de design] — branch `refactor/untangle` (local, ainda não publicado)

### Changed

- Fundo azul-noite no lugar do roxo
- Botões e rótulos na fonte de texto; o letreiro fica nos títulos e no ingresso
- Passar o mouse só troca a cor (sem brilho nem "pulo"); menos amarelo fora da ação principal
- Textos sem exclamação fora de comemoração, em frase normal; "Filtros Inteligentes" vira "Filtros"
- Sem plataforma escolhida, o sorteio traz só o que já está em streaming no Brasil
- Aviso mostra o tipo numa bolinha; espaçamentos e cores organizados (sem mudança visível)

### Fixed

- Página do título mostrava trailer removido do YouTube
- "Onde assistir" repetia o serviço (Netflix e "Netflix Standard with Ads")

### Removed

- Links "Apoiar" e "Feedback" do rodapé, até existirem os endereços reais

## [2026-11-09, refatoração "untangle"] — branch `refactor/untangle` (local, ainda não publicado)

### Changed

- Filtros, janelas, botões ocupados e preferências passam cada um por um lugar só no código (nada muda na tela)
- Conquistas da conta: o app lê do banco uma vez por sessão, em vez de 2 pedidos por conquista a cada ação
- Falhas do Supabase (amigos, reações) agora aparecem no console

### Fixed

- Guia "Como usar": o tópico Roleta estava sem ícone

## [2026-11-09, redesign etapas 5a e 5b] — branch `redesign/etapa-5` (ainda não publicado)

### Changed

- O sorteio virou um baralho de ingressos: embaralha enquanto busca, vira no sorteado e vibra no celular
- No celular as janelas viram gavetas: sobem de baixo e fecham puxando para baixo pela alça
- Fechar uma janela (tocar fora, Esc, Fechar) agora tem animação de saída
- No celular, deslizar para o lado não fecha mais as janelas

### Fixed

- Esc logo depois de fechar uma janela por cima de outra não fechava a de baixo

## [2026-11-08, acabamento das etapas 1 a 4] — branch `redesign/etapa-4` (ainda não publicado)

### Changed

- Títulos "O que você procura?" e "Filtros Inteligentes" maiores; no celular, o SORTEAR AGORA sobe na tela
- Filme, Série e Dorama viraram 3 pílulas numa fileira (antes, 3 caixas grandes), e a escolhida fica na cor do tipo
- Animações respondem mais rápido: curva que começa veloz e assenta devagar, durações mais curtas
- Botões "afundam" ao encostar, com dedo ou mouse; saiu a "onda" ao soltar
- No celular, efeitos de passar o mouse não ficam presos depois do toque, e o toque não espera o "toque duplo"
- Título comprido na página do título usa letra menor em vez de cortar a palavra no meio
- Títulos quebram em linhas equilibradas

### Fixed

- Um aviso novo podia sumir antes da hora por causa do aviso anterior
- Com "reduzir movimento", a roleta ficava 4 segundos parada antes de mostrar o resultado

### Removed

- Aviso "Top 10 carregado!" (a lista já aparece na hora)

## [2026-11-07, redesign etapa 4] — branch `redesign/etapa-4` (commit `13f9950`)

### Changed

- Filtros em pílulas: clima, gênero, onde assistir (com os logos dos serviços) e duração; ator, parecido com, país e ano em "Mais filtros"
- Os Filtros Inteligentes podem ser recolhidos e mostram um resumo do que está valendo
- Busca, Top 10 e Lançamentos no alto do Início; a lista aberta pode ser fechada
- Abas da Biblioteca em pílulas

### Added

- Gênero Natal

### Fixed

- O botão Top 10 ficava mais branco a cada toque

## [2026-11-07, redesign etapa 3] — branch `redesign/etapa-3` (ainda não publicado)

### Changed

- No celular, a navegação virou uma barra embaixo (Início, Roleta, Sortear no meio, Match e Biblioteca); no computador, as abas do topo ganharam a Biblioteca
- A Biblioteca tem tela própria, em vez de ficar no fim da página
- O Início começa com "Continue assistindo" e o sorteio; as indicações do dia ficam no fim, sem o botão ✨
- Top 10, lançamentos e busca: 5 por linha no computador e 2 no celular

## [2026-11-07, pós-etapa 2] — branch `redesign/etapa-2` (ainda não publicado)

### Changed

- Ingresso novo: escuro, com a imagem do título grande no topo, grade Tipo · Ano · Nota · Duração e QR em cartão branco; sem pôster, usa uma cena do episódio, as fotos do elenco ou o ícone do tipo

### Added

- Filme sem streaming mostra "Nos cinemas" ou "Estreia nos cinemas em DD/MM" no "Onde assistir", pelas datas do Brasil

### Fixed

- A barra de rolagem de "Parecidos" ficou igual à do Elenco (fina, sem setas)

## [2026-11-07, redesign etapas 1 e 2] — branches `redesign/etapa-1` e `redesign/etapa-2` (ainda não publicado)

### Changed

- Todos os ícones do app no mesmo estilo (Phosphor), seguindo a cor do tipo escolhido; roleta com desenho próprio
- Listas e coleções com ícone colorido no lugar do emoji
- Título: linha única com nota, ano, duração ou temporadas e gêneros
- Página do título com fundo na cor do pôster, ações em ícones que acendem, "Onde assistir" no alto e abas Sobre / Elenco / Episódios / Parecidos
- "Roleta" no título põe e tira sem sair da página, com aviso "Ir para a roleta"
- Botões afundam ao tocar; pôsteres com o mesmo acabamento em todo o app

### Added

- "Parecidos": até 10 recomendações no título
- Carregamento em esqueleto no elenco, onde assistir e parecidos

### Fixed

- Um aviso de conquista não apaga mais outro que chega ao mesmo tempo

## [2026-11-06, CI] — sem mudança no site

### Fixed

- GitHub Actions voltou a passar: dois testes de navegador falhavam às vezes na máquina mais lenta do GitHub (Match ao vivo adiantava o relógio antes de a sala conectar; painel de indicações era medido no meio da animação de entrada). Só os testes mudaram.

## [2026-11-06] — site `v24` (publicado em `c60db74`)

### Fixed

- Séries: o "Já Vi" funciona mesmo sem marcar episódios, e o "Como foi?" aparece (antes ficava travado em "Assistindo" até o último episódio)
- Convidado agora vê temporadas e episódios, marca o que assistiu (salvo no aparelho) e tem a aba Em Andamento, igual a quem tem conta
- Desmarcar uma série tira o "Como foi?" da tela e atualiza "Já assistidos"
- "Já Vi" numa série ou dorama marca todas as temporadas; marcar temporada ou série grava tudo de uma vez
- Dorama aberto pela biblioteca ou por link continua dorama (antes ia para Séries ao marcar "Já Vi")
- Nomes dos episódios não somem mais depois de "Marcar série"

### Changed

- "Vi até aqui" em cada episódio: marca ele e todos os anteriores, inclusive de temporadas passadas
- Saiu o botão "Marcar série": o "Já Vi" faz o mesmo
- Ao entrar numa conta, os episódios marcados como convidado vão junto com a lista (na mesma pergunta)

## [2026-11-05] — site `v23` (ainda não publicado)

### Added

- DNA do usuário no perfil: "Você é 40% Terror, 30% Comédia…", barras dos 5 gêneros que mais assiste (e Outros), quantos filmes, séries e doramas, década favorita e títulos por mês nos últimos 6 meses
- Cine-batalha: trilha com as fases (Quartas, Semi, Final) no lugar da barra, "duelo 4 de 4" no texto e botão Voltar para desfazer o último voto
- Cine-batalha mostra a sinopse: passando o mouse no pôster ou, no celular, no botão "Sinopse" (que não vota)
- Guia "Como usar" com todas as funcionalidades: no ? do topo, no rodapé e nos "Como funciona?" das seções. Batalha e Sessão às escuras mostram quais filtros estão valendo
- Lançamentos: botão ao lado do Top 10 com o que chegou ao streaming e ao aluguel (filmes, 45 dias) ou estreou (séries e doramas, 60 dias), com os seus filtros
- "Outros jeitos de escolher": Surpreenda-me (um gênero que você quase nunca vê, só bem avaliados), Sessão às escuras (só sinopse e nota, sem título nem pôster) e Cine-batalha (8 títulos em mata-mata até sobrar um)
- Filtro por país de origem (15 países), também no link
- Pôsteres inclinam em 3D seguindo o mouse, com brilho (no computador; desligado com "reduzir movimento")
- Reações rápidas: depois de "Já vi", "Como foi?" com 🔥 Amei, 😢 Chorei, 😂 Ri muito e 🤯 Explodiu minha cabeça; a reação aparece no pôster em "Já assistidos" e os amigos a veem no seu perfil
- Indicações do dia pelo seu gosto: com 5 títulos assistidos ou mais, o filme, a série e o dorama do dia vêm dos gêneros que você mais assiste ("Porque você curte Terror"), sem o que você já viu; com menos, continuam as de todo mundo
- Comparar gostos: no perfil de um amigo, a compatibilidade em % pelos gêneros que cada um assiste, o que os dois curtem, quem assiste mais o quê e os títulos que os dois já viram (precisa do SQL novo de `get_friend_profile`)
- Horas assistidas (aproximadas) e ator mais visto no DNA, com os detalhes de cada título buscados no TMDB uma vez e guardados no aparelho (apagados ao sair da conta)

### Fixed

- No celular, o avatar do topo ficava espremido; agora é o logo que diminui
- Uma ponta do aviso já escondido ficava aparecendo na borda direita da tela (celulares maiores e avisos compridos)

### Changed

- No DNA, "Outros" não tem barra: mostra a porcentagem e quais gêneros entraram nele
- No perfil, "Filmes Assistidos" virou "Títulos assistidos" (o número sempre contou filmes, séries e doramas)

## [2026-11-03, correção] — site `v22`

### Fixed

- Aviso (toast) e faixa "Instalar App" não ficam mais por cima do botão das indicações do dia; no celular, "voltar ao topo" e conquista também não se cobrem com ele

## [2026-11-03, segunda entrega] — site `v21`

### Added

- Indicações do dia: um filme, uma série e um dorama bem avaliados, iguais para todos no mesmo dia, num painel flutuante aberto por um botão no canto; o painel abre sozinho só na primeira entrada do dia, mostra gêneros e sinopse, e some se o TMDB não responder
- Desafio do dia (+25 XP) e meta da semana (assistir 3 títulos, +50 XP): aparecem no perfil com barra de andamento, o desafio é avisado ao entrar e a conclusão é comemorada
- Conquistas bloqueadas mostram quanto falta ("4 de 10", "12 de 30") com uma barrinha; as de "fez ou não fez" (meta 1) seguem só com a descrição

## [2026-11-03] — publicado em `8b09a23` e `2a72f05` (site `v20`)

### Added (ingresso e compartilhar)

- "Gerar ingresso" separado de "Compartilhar", que abre um modal com as opções
- Ingresso na cor do tipo (âmbar Filme, teal Série, rosa Dorama), com sinopse, elenco e logos de onde assistir
- Celular: compartilhar do sistema com ingresso, texto e link; computador: baixa o ingresso e copia o texto, ou abre o WhatsApp Web com o ingresso copiado para colar (Ctrl/Cmd+V)
- Indicar título para amigos do app (`database/title_shares.sql`) e caixa "Indicações para você"

### Added (social e Match)

- 6 conquistas na categoria Social (Turma, Popular, Indicador, Curador, Bilheteiro, Par Perfeito)
- Match ao vivo: cada um no seu celular, ao mesmo tempo, pelo Supabase Realtime; link, código ou convite de amigo; votos só trocados quando os dois terminam
- A sala ao vivo sobrevive a recarregar a página
- Lista do Match ("Seus matches") com salvar em Quero Assistir
- Avisos de pedido, aceite, indicação e convite (dentro do app e, opcionalmente, no aparelho); `database/realtime_inbox.sql` para chegarem na hora

### Fixed / Changed

- Contador da aba Amigos anunciado ao leitor de tela; apagar indicação tem desfazer; botões ocupados não perdem o foco; conquistas dizem "desbloqueada/bloqueada"
- Linhas de campo + botão não estouram a largura no celular

### Tests

- Jest 268, banco 17, Playwright 126; Realtime simulado com `BroadcastChannel` entre duas abas (fixture `openPage`)

## [Unreleased] - 2026-10-30

### Added (amigos)

- Botão de Amigos no cabeçalho, com contador de pedidos e janela própria
- Convite de amizade por link
- Perfil do amigo com assistidos, lista, conquistas e títulos em comum
- Opção de ocultar a atividade dos amigos, aplicada no servidor

### Changed (marca)

- Mesmo bilhete âmbar com play em todas as telas
- Números das etapas maiores e com mais contraste

### Changed (rodada final — T001-026…T001-043)

- App migrado para módulos ES (`src/main.js`); `legacy/` retirado do projeto
- Eventos por delegação: nenhum handler inline
- Cliente TMDB único com cache, erros e cancelamento de pedidos obsoletos
- Nova identidade "Sala escura": cores, fontes, marca de bilhete e ícone do app
- Estilos inline trocados por classes; ícones só em SVG; emojis removidos dos filtros
- Filtros e título aberto ficam na URL; link compartilhado abre o título
- Notas e contagens no formato brasileiro (8,5)

### Added

- Bilhete de conquista, vencedor da roleta em destaque e progresso de conquistas no perfil
- `safe-area`, `color-scheme`, `overscroll-behavior`, `preconnect` e alvos de toque de 44px

### Fixed

- Banner "Instalar App" cobria o botão FECHAR
- Filtro "Até (ano)" era ignorado em séries
- Busca de ator disparava uma requisição por letra
- Dois cliques seguidos em títulos podiam abrir o primeiro
- "Marcar série" trocava o texto do botão errado
- Cabeçalho passava da tela em celulares; ✕ da biblioteca invisível em telas de toque

### Tests

- 125 → 145 testes (12 suítes); lista de conquistas unificada (D001-017)

## 2026-10-28

### Security

- `src/utils/escapeHtml.js` (+ espelho em `legacy/script.js`) — escape aplicado em 13 interpolações de `innerHTML` (roleta, busca, resultados, Up Next, histórico, blacklist, elenco, plataformas, episódios)
- Buscas de ator e direta com `encodeURIComponent`

### Fixed

- Zoom liberado no viewport; campos com 16px em telas de toque (sem zoom automático do iOS)
- Filtro "De (ano)" sem "Até": ano final era fixo em 2025 → lançamentos de 2026 não apareciam
- `switchMode()`, `sortearFilme()`, `mostrarTop10()` não dependem mais do `event` global (clique no ícone e chamadas por código funcionavam errado)
- Esc no modal de detalhes agora limpa o estado de episódios
- Elenco/plataformas do título anterior ficavam na tela quando a requisição falhava

### Added

- Modais com `role="dialog"`, `aria-modal`, foco preso, fundo `inert` e retorno de foco (`initModalA11y`)
- Botões "Ver no IMDb" e "Ver no Rotten Tomatoes" no modal (reaproveitado de `temp/`)
- Conquista "Madrugador" 🌙 usando `watch_history.watched_at` (reaproveitado de `v3/`) + 5 testes
- Textos de ajuda nos filtros "Parecido com…" e período (reaproveitado de `React/`)
- Avisos "Não foi possível carregar…" nas seções do modal
- Navegação por setas/Home/End em abas e no seletor de tipo (`initRovingGroups`) — "Série", "Dorama", "Roleta" e abas da biblioteca passam a ser alcançáveis por teclado

### Changed (acessibilidade — T001-012)

- 12 controles do HTML e 4 templates dinâmicos trocados de `div`/`span`/`article` clicáveis para `<button>` (perfil, abas, cards de tipo, pessoa selecionada, biblioteca, histórico, "Em Andamento", ✕ da roleta)
- Rótulo dos cards de tipo: `<h3>` → `<span class="card__label">`
- `aria-labelledby` corrigidos nos painéis (apontavam para ids inexistentes)
- Removidos `handleTabKey` e `handleCardKey`

### Changed (acessibilidade — T001-013)

- `aria-label` nos controles só com ícone: anterior/próximo do histórico, "×" do banner de instalação, ✕ da lista de ignorados, logos de streaming
- Símbolos/SVGs decorativos desses controles com `aria-hidden`; `rel="noopener"` nos logos

### Fixed (service worker — T001-014)

- Atualizações não chegavam a quem já tinha o app: o `CACHE_NAME` que era trocado a cada deploy nunca era usado e os arquivos eram servidos cache-first. Agora `CACHE_VERSION` gera os nomes dos caches e os arquivos do app são network-first (offline continua funcionando)

### Changed (acessibilidade — T001-015)

- `<label>` visível + `name`/`autocomplete` nos campos de perfil e troca de senha

### Changed (acessibilidade — T001-016)

- 81 SVGs decorativos com `aria-hidden="true"`; `<h1>` do login ganhou nome ("O Que Assistir?")

### Changed (formulários — T001-025)

- `name` nos campos de login e cadastro; `spellcheck="false"` em email e usuário

### Added (desfazer — T001-024)

- "Desfazer" (botão ou Ctrl+Z) por 5 s ao remover um item da biblioteca, da roleta ou da lista de ignorados

### Changed (diálogos — T001-023)

- Confirmações (sair, deletar conta, limpar listas, esqueci a senha, nova versão) agora usam um diálogo do app em vez do `confirm()` do navegador
- Erros fatais de conexão aparecem na página em vez de `alert()`
- Esc fecha só o diálogo do topo; ao fechar um diálogo empilhado o foco volta ao botão que o abriu

### Changed (imagens — T001-022)

- Todas as imagens com `alt`, `width`/`height` e `loading="lazy"` (exceto o fundo do modal, prioritário)
- Foto padrão de pessoa agora é local (SVG); o app não chama mais `via.placeholder.com`

### Changed (performance — T001-021)

- 19 `transition: all` trocados pelas propriedades que realmente mudam em cada estado

### Fixed (foco — T001-020)

- Ao dar a volta com Tab num diálogo, o foco ia para uma aba inativa; agora vai para a aba ativa

### Fixed (foco — T001-019)

- Telas de login e de boas-vindas viraram diálogos: o Tab não escapa mais para a página de trás

### Fixed (foco — T001-018)

- Campos do login/cadastro e seletor de temporada mostravam só borda de 1px ao receber foco; agora têm o outline de 2px
- Elementos não mudam mais de forma (raio) ao receber foco

### Fixed (contraste — T001-017)

- Todos os textos passam WCAG AA (4.5:1) nos temas Filme, Série e Dorama — antes havia até 1.38:1
- Texto branco sobre dourado (Série, 2.15:1) e rosa (Dorama, 3.53:1) trocado por texto escuro
- Tokens `--accent-text` / `--accent-on`; `--text-secondary/tertiary/muted` mais fortes; conquistas bloqueadas legíveis

### Fixed (texto — T001-015)

- Cadastro dizia "Mínimo 4 caracteres", mas a validação exige 6

### Removed

- Widget Up Next do topo (JS + CSS), retirado do HTML na feature 004
- `legacy/script.js.backup` e `legacy/script-migrations.js` movidos para `../_arquivo-legacy/`

### Changed

- `.gitignore`: `package-lock.json` versionado; `.claude/settings.local.json` ignorado
- Botões de sortear/Top 10 ganharam ids (`btn-sortear`, `btn-top10`) e ignoram cliques repetidos

### Tests

- 120 → 125 testes (9 suítes), todos passando
