# Decisions — Migration 001

**Feature:** 008-qualidade-a11y-seguranca
**Migration:** 001
**Date:** 2026-10-28

---

## D001-001 — Trabalhar na branch `004-series-tracking`

**Decisão:** Registrar a feature 008 em `.sedd/` sem criar branch nova.

**Alternativas consideradas:**
- Criar `008-qualidade-a11y-seguranca` (padrão do `/sedd.specify`) → não escolhido pelo usuário.

**Por que essa:** escolha do usuário em 2026-10-28.

**Impacto:** os hooks do SEDD continuam mostrando o contexto da 004; commits desta feature devem usar o id `008` na mensagem (`{{type}}(008): ...`).

---

## D001-002 — Escape no ponto de interpolação, não sanitizador de HTML

**Decisão:** `escapeHtml()` simples aplicada em cada `${...}` dinâmico dentro de template HTML.

**Alternativas consideradas:**
- DOMPurify → rejeitado: dependência externa para um app sem build; nenhum ponto precisa aceitar HTML do usuário.
- Reescrever tudo com `textContent`/`createElement` → adiado para FR-032/FR-033 (migração para módulos).

**Por que essa:** menor mudança que elimina o XSS hoje, e a função já fica em `src/utils/` para a migração.

---

## D001-003 — Acessibilidade dos modais via `MutationObserver`

**Decisão:** Observar o atributo `style` dos `.modal-overlay` em vez de alterar cada ponto que abre/fecha.

**Alternativas consideradas:**
- Trocar por `<dialog>` nativo → rejeitado agora: exigiria reescrever CSS e os 9 pontos de abertura/fechamento.
- Chamar `openModal()/closeModal()` em cada ponto → mais invasivo e fácil de esquecer um.

**Por que essa:** cobre os 9 pontos existentes e qualquer futuro que use `style.display`.

**Impacto:** quando FR-032 migrar para módulos, vale reavaliar `<dialog>`.

---

## D001-004 — "Madrugador" sem mudança de banco

**Decisão:** Ler `watch_history.watched_at` (já existia) e calcular a conquista no cliente.

**Alternativas consideradas:**
- Nova coluna/flag → desnecessário.

**Por que essa:** zero migração; vale também para itens marcados antes desta mudança.

**Regra:** madrugada = 0h às 4h59 no horário local do navegador.

---

## D001-005 — Rotten Tomatoes por busca com título original

**Decisão:** Link de busca `rottentomatoes.com/search?search=<original_title>`.

**Por que essa:** o RT não tem ID público no TMDB; o título original (geralmente em inglês) é o que o site reconhece. IMDb usa `imdb_id` (filmes) ou `external_ids` (séries) e fica oculto quando não existe.

---

## D001-006 — Item 37 substituído

**Decisão:** O item original ("`.gitignore` ignora `index.html`") era um erro de leitura do assistente; substituído por: versionar `package-lock.json` e ignorar `.claude/settings.local.json`.

**Por que essa:** confirmado com `git check-ignore -v`; usuário pediu "o mais recomendado".

---

## D001-040 — Séries: "Já Vi" marca tudo, "Vi até aqui" no lugar de "Marcar série"

**Decisão:** em série e dorama, "Já Vi" fica sempre ativo e marca todas as temporadas de uma vez (um pedido só, com upsert que ignora repetidos). O botão "Marcar série" saiu e cada episódio ganhou "Vi até aqui" (marca ele e todos os anteriores). O convidado acompanha episódios igual à conta, guardados no aparelho (`guest_episodes`, via `src/app/episodeStore.js`), e esses episódios vão para a conta na mesma pergunta de importação do histórico.

**Alternativas consideradas:**
- Manter "Já Vi" travado até marcar todos os episódios → era o bug: o "Como foi?" nunca aparecia.
- Manter "Marcar série" ao lado do "Já Vi" → redundante; recomendado tirar e aprovado pelo usuário ("sim").
- Esconder episódios do convidado → o usuário pediu que o convidado se comporte igual à conta.

**Por que essa:** pedidos do usuário em 2026-11-06 (T001-115 a T001-118).

**Impacto:** service worker `v24`; `episodeStore.js` entrou no cache; testes em `tests/e2e/series.spec.js`. Publicado em `c60db74` + `0b7bdba`.

---

## D001-039 — Extras: batalha em mata-mata, efeito 3D sem biblioteca

**Decisão:** Pedido do usuário em 2026-11-06: todos os extras, menos listas personalizadas, com SQL liberado (nenhum precisou). A Cine-batalha é um mata-mata de 8 títulos, sem pontuação ELO guardada: serve para escolher o que ver agora, e o gosto já é aprendido pelo DNA. O efeito 3D é código próprio (cerca de 60 linhas), não o vanilla-tilt.js. Lançamentos de filme são o que chegou ao digital no Brasil, não ao cinema.

**Por que essa:** ELO precisaria de muitas batalhas e de um lugar para guardar a pontuação, e repetiria o DNA. Uma biblioteca traria código de terceiros para um efeito que o CSS faz com 4 variáveis. Para quem escolhe o que ver em casa, a estreia que importa é a que dá para ver em casa.

**Alternativas consideradas:** batalha com ELO por gênero → rejeitada pelos motivos acima. `/movie/now_playing` → rejeitado: filmes em cartaz no cinema, que não dá para ver pelo app.

---

## D001-038 — Reação na linha do histórico, mudada só por função

**Decisão:** A reação é uma coluna `reaction` em `watch_history` (só 'fire', 'sad', 'laugh', 'mind'), mudada pela função `set_title_reaction` (SECURITY DEFINER, só nas linhas de `auth.uid()`). O `get_friend_profile` já devolve a coluna. "Já vi" deixa o título aberto para a pessoa reagir na hora.

**Por que essa:** uma reação só existe para título assistido e some junto com ele; não precisa de tabela nova nem de outra consulta para os amigos. O histórico não tem política de UPDATE, e liberar UPDATE deixaria mudar título e data; a função muda só a reação.

**Alternativas consideradas:** tabela `title_reactions` → rejeitada: mais uma tabela, RLS e junção, para guardar um campo por título. Fechar o título depois de "Já vi", como antes → rejeitado: ninguém voltaria ao título só para reagir.

---

## D001-037 — Indicações pelo DNA: rodízio pelos gêneros que pesam

**Decisão:** Com 5+ títulos com gênero, cada cartão busca no /discover um gênero favorito, com os mesmos filtros de qualidade, sem o que a pessoa já viu. O gênero do dia se reveza entre até 3 favoritos que pesem pelo menos metade do primeiro. Em série e dorama, os gêneros de filme viram os de série (Ação+Aventura somam em "Ação e aventura"); os que não existem em série são pulados. Sem gênero que sirva, ou sem resultado, aquele cartão fica com a indicação de todo mundo.

**Por que essa:** aprovado pelo usuário em 2026-11-06 ("pode continuar assim"), inclusive usar os gêneros de filmes para série e dorama de quem só vê filmes. O corte de metade do peso veio do teste com o TMDB real.

**Alternativas consideradas:** DNA por tipo (série só pelo que viu de série) → rejeitada: quem nunca viu série ficaria sempre no padrão. Rodízio igual entre os 3 primeiros → rejeitado: gênero com peso pequeno aparecia um dia sim, um não.

---

## D001-036 — Compatibilidade pela interseção dos gêneros

**Decisão:** A compatibilidade é a soma, gênero a gênero, da menor fatia entre os dois (cada título vale 1, dividido entre os seus gêneros, como no DNA). 100% = mesma mistura de gêneros; 0% = nenhum gênero em comum. Títulos vistos pelos dois aparecem à parte, sem entrar na conta. Só aparece com pelo menos 3 títulos com gênero de cada lado.

**Por que essa:** o número tem leitura direta ("58% do que cada um assiste cai nos mesmos gêneros"), é igual para os dois amigos e reaproveita o DNA. Títulos em comum quase sempre são poucos e puxariam a nota para baixo sem dizer muito.

**Alternativas consideradas:** semelhança de cosseno → rejeitada: dá números altos para quase todo mundo (Drama e Comédia estão em todo histórico) e é difícil de explicar. Contar títulos em comum → rejeitada: com históricos de tamanhos diferentes, quase sempre perto de 0%.

---

## D001-035 — "Outros" do DNA sem barra, com os nomes

**Decisão:** A linha "Outros" do DNA não tem barra: fica separada por um fio, em cor secundária, com a porcentagem e os gêneros que entraram nela, na ordem do ranking. Até 6 nomes aparecem inteiros; com 7 ou mais, os 5 primeiros e "e mais N" ("e mais 1" nunca aparece: o nome ocupa o mesmo espaço).

**Por que essa:** com poucos títulos, "Outros" passava da barra do 1º gênero (28% contra 25% no exemplo real) e parecia o destaque. Recomendado pelo assistente e aprovado pelo usuário em 2026-11-05 ("pode fazer esse ajuste").

**Alternativas consideradas:** mostrar 6 ou 7 gêneros → rejeitado: com poucos títulos sobram muitos gêneros pequenos e a lista só fica mais comprida. Tirar "Outros" → rejeitado: as porcentagens deixariam de somar 100.

---

## D001-034 — Horas assistidas e ator mais visto com detalhes guardados no aparelho

**Decisão:** Para cada título visto (e cada série com episódios marcados) o app busca uma vez `/movie|tv/{id}?append_to_response=credits`, 4 pedidos por vez, e guarda um resumo pequeno em `localStorage` (`title_facts`): duração, episódios, duração do episódio e os 5 primeiros do elenco. Filmes não expiram; séries, em 30 dias (episódios novos). Horas: filme pela duração; série no histórico inteira, a não ser que tenha episódios marcados; série só em andamento conta os episódios marcados. A duração do episódio é a média de `episode_run_time` ou, sem ela, a do último episódio, com teto de 70 min. Ator mais visto: quem aparece em mais títulos vistos (no mínimo 2; empate por nome); séries só em andamento não contam. O número diz "aprox." e, se faltar algum título, "com X de Y títulos". Sem TMDB, mostra "—" e "Sem conexão com o TMDB" em vez de um número errado.

**Por que essa:** escolha do usuário em 2026-11-05 (parte 2 separada). Guardar no aparelho evita repetir dezenas de pedidos a cada abertura do perfil: no Chrome, a primeira abertura com 7 títulos levou 1,4 s e a segunda não fez nenhum pedido. Nada vai para o banco.

**Teto de 70 min:** com o TMDB real, Stranger Things não tem média e o último episódio tem 129 min. Com teto de 90 min a série sozinha dava 63 h (perto de 50 h na vida real); com 70 min, 49 h. Doramas costumam ter de 60 a 70 min por episódio e continuam certos.

**Privacidade:** as chaves de `title_facts` dizem quais títulos a conta viu; por isso são apagadas ao sair da conta e ao deletá-la, e uma busca que ainda estava rodando não grava mais nada depois disso. O convidado mantém, como já mantém a própria biblioteca no aparelho.

**Alternativas consideradas:** guardar no banco → rejeitado: precisaria de SQL e não ajuda quem é convidado. Somar o elenco de todos os episódios (`aggregate_credits`) → rejeitado: pedido pesado e fora das rotas do proxy. Buscar a duração de cada temporada → rejeitado: um pedido por temporada.

---

## D001-033 — DNA do usuário só com o histórico salvo, em duas partes

**Decisão:** A primeira parte (T001-098) usa só o que `watch_history` já guarda: gêneros, tipo, ano e data. Cada título vale 1, dividido igualmente entre os seus gêneros, e as porcentagens são arredondadas para somar 100 (maior resto). Gêneros de série que juntam dois de filme contam como os de filme ("Ação e aventura" → Ação e Aventura; "Ficção e fantasia" → Ficção científica e Fantasia; "Guerra e política" → Guerra; "Infantil" → Família). Mostra os 5 primeiros e junta o resto em "Outros". Com menos de 5 títulos com gênero, avisa que o DNA "ainda está se formando". Horas assistidas e ator mais visto ficam para a parte 2 (T001-099), que precisa buscar detalhes no TMDB.

**Por que essa:** escolha do usuário em 2026-11-05 ("Em 2 partes"). Abre na hora, funciona offline e não precisa de SQL. Dividir o peso evita que um título com cinco gêneros pese cinco vezes mais.

**Alternativas consideradas:** contar cada gênero uma vez por título (as porcentagens passariam de 100) → rejeitado. Gráfico de pizza ou barra empilhada com uma cor por gênero → rejeitado: barras horizontais numa cor só, com nome e número escritos, leem melhor no celular e não dependem de cor. Tudo de uma vez, já com horas e ator → adiado pelo usuário.

**Plural:** `Intl.PluralRules('pt-BR')` trata 0 como singular ("0 título"); nos meses sem nada o texto é "nenhum título".

---

## D001-032 — Indicações do dia em painel flutuante, aberto sozinho uma vez por dia

**Decisão:** As indicações saem do topo de Descobrir e vão para um painel no canto inferior direito, aberto por um botão redondo (ideia do usuário, "como um chatbot de ajuda"). O painel abre sozinho só na primeira entrada do dia, 1,2 s depois de entrar, e nunca por cima de login, boas-vindas, título aberto ou link de título, Match ou amigo. Depois, só pelo botão. Uma bolinha rosa marca indicações ainda não vistas no dia. O painel não é modal: aberto sozinho, não tira o foco; aberto pelo botão, o foco vai para o fechar; Esc fecha e devolve o foco ao botão.

**Por que essa:** na tela, a seção ficava grande demais ou desproporcional, e empurrava a busca para baixo. Abrir toda vez que o app abre cansaria rápido, já que as indicações são as mesmas o dia inteiro.

**Alternativas consideradas:** abrir a cada visita → rejeitado pelo motivo acima. Botão no canto esquerdo → rejeitado: o direito é onde as pessoas esperam o "chat"; o "voltar ao topo" subiu para 96px.

**Testes:** a fixture marca as indicações como vistas hoje (opção `dailySeen`), para o pop-up não cobrir o que os outros testes clicam.

---

## D001-031 — Indicações do dia escolhidas pela data, sem servidor

**Decisão:** Um filme, uma série e um dorama por dia (pedido do usuário: "um de cada"). Cada um sai de um grupo fixo de títulos bem avaliados do TMDB, ordenado por número de votos: filmes com nota 7,3+ e 3.000+ votos (200 títulos), séries com 7,8+ e 800+ votos sem animação, reality e talk show (200), doramas coreanos com 7,8+ e 100+ votos (120). A data escolhe página e posição com passo 37, então o rodízio passa pelo grupo inteiro antes de repetir. A série pula coreanas, que ficam no cartão Dorama.

**Por que essa:** todo mundo vê as mesmas três no mesmo dia, sem tabela nem rotina no servidor. Ordenar por votos (e não por popularidade) quase não muda de um dia para o outro, então recarregar não troca a indicação. Conferido no TMDB real em 2026-11-03: os grupos têm 707, 336 e 194 títulos, mais que o necessário.

**Alternativas consideradas:** curadoria à mão → rejeitado: exigiria manter uma lista. Popularidade do dia → rejeitado: a ordem muda várias vezes por dia. Tirar o que a pessoa já assistiu → adiado: faria cada um ver indicações diferentes.

---

## D001-030 — Desafio do dia por rodízio, sem servidor

**Decisão:** Um desafio por dia, escolhido pela data (`dia × 7` dentro da lista), mais uma meta semanal fixa (assistir 3 títulos, segunda a domingo). O andamento fica em `progress.challenges`, junto com o XP: metadados da conta ou aparelho do convidado. Desafio do dia vale 25 XP; a meta, 50.

**Por que essa:** o passo 7 nunca repete o desafio de ontem e passa por todos (7 não divide 9 nem 10). A mesma data dá o mesmo desafio em todos os aparelhos da pessoa. Sem tabela nova, como o XP (D001-025).

**Alternativas consideradas:** 3 desafios por dia com bônus (ideia original em FUNCIONALIDADES.md) → adiado: um só é mais fácil de entender e cabe no perfil sem poluir. Sorteio aleatório → rejeitado: poderia repetir e daria desafios diferentes em cada aparelho.

**Limitação:** como o XP, a própria pessoa consegue alterar o andamento. Não importa enquanto não houver ranking (T001-094).

---

## D001-029 — Amigos no cabeçalho; privacidade no servidor

**Decisão:** Amigos abre por um botão ao lado do perfil, sem aba própria. Quem desliga o compartilhamento não tem histórico, lista e conquistas enviados nem para amigos: a regra está em `get_friend_profile`, não na tela.

**Por que essa:** amigos pertencem à conta; as abas ficam para as ações do momento. Esconder só na interface deixaria os dados acessíveis para quem chamasse a função diretamente.

**Padrão:** compartilhamento ligado, com aviso na própria tela.

---

## D001-028 — Amigos: busca só por username exato

**Decisão:** Encontrar alguém só pelo username exato; nunca por email nem por parte do nome. Convite de Match no app só entre amigos aceitos. Perfis seguem privados: funções expõem só id, username e nome.

**Alternativas consideradas:** busca por email → rejeitada: revelaria quem tem conta. Busca parcial → rejeitada: permitiria varrer os usuários.

**Impacto:** sem o SQL aplicado, as seções ficam ocultas e o Match por link continua funcionando.

---

## D001-027 — FR-035 em duas etapas

**Decisão:** O cliente só passa a usar o proxy depois de a função estar publicada com o segredo.

**Por que essa:** gravar segredo e publicar função exigem autorização do usuário nesta máquina. Trocar o cliente antes deixaria o site sem filmes. A chave atual continua no histórico do git, então deve ser trocada no TMDB.

---

## D001-026 — Match no mesmo celular antes do tempo real

**Decisão:** Duas pessoas votam passando o aparelho; sem sessão, link nem banco.

**Alternativas consideradas:** Supabase Realtime com link (spec 006) → adiado: exige tabelas novas. A versão local testa se a ideia agrada antes desse investimento.

---

## D001-025 — Progresso e plataformas nos metadados da conta

**Decisão:** Sequência, XP e plataformas ficam em `user_metadata`.

**Alternativas consideradas:** colunas novas em `profiles`/`user_preferences` → adiado: migração de banco. Metadados sincronizam entre aparelhos sem mudar o schema.

**Limitação:** a própria pessoa consegue alterar esses valores. Não importa sem ranking; um ranking futuro exigiria mover para tabela com regra no servidor.

---

## D001-024 — Minhas plataformas fica no aparelho

**Decisão:** Guardar em `localStorage`, inclusive para quem está logado.

**Alternativas consideradas:** coluna nova em `user_preferences` para sincronizar entre aparelhos → adiado: exige mudar o banco; dá para evoluir depois sem perder a tela.

**Impacto:** a escolha não acompanha a conta em outro aparelho, e a tela avisa isso.

---

## D001-023 — Migração com consentimento, sem levar contas

**Decisão:** Contas antigas não migram (eram locais, sem email): a pessoa cria uma conta e o app oferece trazer a lista. "Agora não" pergunta de novo em 7 dias. Os dados locais só saem depois de o banco confirmar; as senhas em texto puro saem em toda abertura, com ou sem importação. Vale o perfil em uso; sem ele, a soma dos perfis do navegador.

**Alternativas consideradas:** importar sozinho no login → rejeitado: o navegador pode ser compartilhado e a lista seria de outra pessoa.

**Limitação:** `localStorage` é por domínio, então só funciona se a versão nova for publicada no mesmo endereço da antiga.

---

## D001-022 — Apagar a conta só pelo servidor

**Decisão:** Edge Function `delete-account` remove o usuário de `auth.users`; o `ON DELETE CASCADE` leva o resto. O id vem do token validado. O cliente só informa sucesso com a confirmação do servidor.

**Alternativas consideradas:** criar regras de DELETE em `profiles` e demais tabelas → rejeitado: o login continuaria existindo e a pessoa poderia entrar de novo em uma conta vazia.

**Por que mudou:** o código antigo apagava só parte dos dados e dizia "sucesso" mesmo sem nenhuma linha removida, porque as tabelas não têm regra de DELETE e o Supabase não trata isso como erro. Substitui parcialmente D001-010 (autorizado pelo usuário em 2026-10-30).

---

## D001-021 — Dorama como grupo próprio na biblioteca

**Decisão:** Títulos com tipo `dorama` ganham o grupo "DORAMAS" e contam para a conquista Maratonista.

**Alternativas consideradas:** gravar dorama como `tv` → rejeitado: exigiria migrar o que já está salvo e perderia a distinção que o app oferece.

---

## D001-020 — Site abre por servidor local

**Decisão:** Sem etapa de build. `INICIAR_SITE.bat` (`npm start`) sobe o servidor e abre o navegador; aberto por `file://`, o site mostra um aviso com a instrução.

**Alternativas consideradas:** empacotar tudo em um script comum para o duplo clique voltar a funcionar → rejeitado: criaria build e um arquivo gerado a cada mudança; o service worker e o PWA também exigem servidor.

**Impacto:** o duplo clique no `index.html` deixa de funcionar (regressão de T001-037).

---

## D001-016 — Migração por script, com legacy arquivado

**Decisão:** `legacy/script.js` foi dividido por um script baseado no parser Babel, sem reescrita manual. Variáveis globais passaram a `session.*` (`src/state/appState.js`) respeitando escopo.

**Por que essa:** 2.862 linhas à mão arriscariam troca silenciosa de comportamento. O script falha se sobrar identificador sem origem ou escrita em import.

**Impacto:** `legacy/` saiu do projeto; a cópia fica em `../_arquivo-legacy/antes-modulos-2026-10-30/` (recuperável, como em D001-012).

---

## D001-017 — Conquistas: vale a lista que aparecia na tela

**Decisão:** `src/domain/badges.js` adotou as 12 conquistas do app em produção. As 4 que só existiam em `src/` e nunca apareceram (Lendário, Viciado na Roleta, Amante de Terror, Dorameiro) saíram, e os testes foram reescritos.

**Alternativas consideradas:** somar as duas listas → rejeitado: criaria conquistas novas e "Maratonista" tinha duas regras (25 títulos × 5 séries); a meta da feature é não mudar comportamento.

---

## D001-018 — Identidade "Sala escura"

**Decisão:** Base ameixa `#14101F`; âmbar `#FFC94D` (Filme), teal `#3DD6C6` (Série), rosa `#FF8FB8` (Dorama), sempre com texto escuro sobre o accent; Big Shoulders Display (títulos) + Hanken Grotesk (texto; a Atkinson Hyperlegible saiu a pedido do usuário porque o zero cortado parecia defeito); o bilhete recortado é o único elemento marcante.

**Alternativas consideradas:** manter preto com vermelho e trocar só a fonte → rejeitado: continuaria lembrando a Netflix, que era a queixa de FR-027.

**Impacto:** o vermelho de marca sai; resolve na prática a decisão pendente de D001-013 (texto escuro nos botões vale agora para os 3 temas). É decisão de gosto: o usuário pode pedir ajuste.

---

## D001-019 — URL: atualiza sem criar histórico

**Decisão:** `history.replaceState` a cada mudança; o título do link só abre depois do login/convidado.

**Alternativas consideradas:** `pushState` ao abrir título (Voltar fecha o modal) → adiado: mudaria o comportamento do botão Voltar e pede tratamento de foco próprio.

---

## D001-015 — `name` só nos campos de conta

**Decisão:** Login, cadastro e perfil têm `name`; busca, filtros e roleta ficam sem.

**Alternativas consideradas:**
- `name` em todos os campos → rejeitado: não há `<form>` nem envio, o valor é lido por `id`; nesses campos o atributo não teria efeito.

**Por que essa:** nos campos de conta o `name` ajuda gerenciadores de senha e o preenchimento automático.

---

## D001-014 — Confirmação para "limpar tudo", desfazer para item único

**Decisão:** As ações de limpar a lista inteira mantêm a confirmação (T001-023); as remoções de um item (✕) ganham "Desfazer" em vez de confirmação.

**Alternativas consideradas:**
- Confirmação + desfazer nas ações de limpar tudo → rejeitado: dupla proteção para a mesma ação.
- Confirmar cada ✕ → rejeitado: atrito alto para uma ação frequente e fácil de refazer.

**Como:** remoção adiada (a gravação só acontece depois do prazo), para que desfazer não precise reescrever dados no Supabase (D001-010).

---

## D001-013 — Accent separado para texto e para fundo, por tema

**Decisão:** Dois tokens novos por tema — `--accent-text` (accent usado como cor de texto) e `--accent-on` (cor do texto sobre o accent). Filme: `#ff4d55` / branco. Série e Dorama: a própria cor / `#111`.

**Alternativas consideradas:**
- Escurecer o dourado e o rosa até o branco passar (ex.: `#b45309`, `#db2777`) → rejeitado: muda a identidade dos temas (dourado vira marrom).
- Trocar o vermelho de marca `#e50914` → rejeitado: só o uso como texto falhava; como fundo com branco passa (4.79:1).

**Impacto:** botões/aba ativa nos temas Série e Dorama passam a ter texto escuro; hover do Filme escurece em vez de clarear. Relaciona-se com FR-027 (identidade visual).

---

## D001-011 — Network-first para os arquivos do app

**Decisão:** HTML/JS/CSS/manifest da própria origem usam network-first com fallback para cache; imagens e recursos externos seguem cache-first. Versão única `CACHE_VERSION` gera os nomes dos caches.

**Alternativas consideradas:**
- Só subir a versão do cache e manter cache-first → rejeitado: cada deploy dependeria de lembrar de trocar a versão; esquecer = usuário preso no JS antigo (foi o que aconteceu na 004).
- Stale-while-revalidate → rejeitado: a primeira abertura depois do deploy ainda mostraria a versão velha.

**Impacto:** uma requisição de rede a mais por arquivo do app quando online (arquivos pequenos, sem build); offline continua funcionando. Trocar `CACHE_VERSION` ainda é recomendado a cada deploy para limpar caches.

---

## D001-012 — Arquivos mortos movidos, não apagados

**Decisão:** `script.js.backup` e `script-migrations.js` foram para `E:\Trabalhos\O que assistir\_arquivo-legacy\`.

**Por que essa:** escolha do usuário; os arquivos não estão no git, então apagar seria irreversível.

---

## D001-010 — Nada no Supabase por enquanto

**Decisão:** Não alterar o Supabase (schema, dados, funções, Edge Functions) nesta fase.

**Por que essa:** decisão do usuário em 2026-10-28.

**Impacto:** FR-040 (migração `localStorage` → Supabase) e FR-035 (proxy da chave TMDB via Edge Function) ficam adiados. Mudanças só no cliente que *leem* o que já existe (ex.: `watched_at` na T001-009) continuam permitidas.

---

## D001-009 — Commit único ao final da feature

**Decisão:** Nenhum commit até todo o backlog da 008 estar finalizado.

**Por que essa:** decisão do usuário em 2026-10-28.

**Impacto:** o trabalho fica sem commit na branch `004-series-tracking` até o fim; o registro de progresso fica nos arquivos desta migration. Mensagem seguirá o padrão `{{type}}(008): ...`.

---

## D001-007 — Setas com ativação automática nas abas e no seletor de tipo

**Decisão:** Um único listener (`initRovingGroups`) para todo `[role=tablist]`/`[role=radiogroup]`: setas/Home/End movem o foco **e ativam** o item.

**Alternativas consideradas:**
- Deixar todos com `tabindex=0` (sem setas) → rejeitado: foge do padrão ARIA de abas/radio e enche a ordem do Tab.
- Ativação manual (setas só movem, Enter ativa) → rejeitado: trocar de aba/tipo é barato e o padrão de radio já ativa ao mover.

**Impacto:** cobre também as abas de login, sem código específico. Implementar FR-003 sem isso deixaria "Série", "Dorama" e "Roleta" inalcançáveis — por isso FR-004 foi feito junto.

---

## D001-008 — Card "Em Andamento": título como botão com área estendida

**Decisão:** O `<article>` deixa de ser clicável; o título vira `<button>` e um `::after` cobre o card. "Episódios" fica acima (`z-index: 1`).

**Alternativas consideradas:**
- Card inteiro como `<button>` → rejeitado: teria outro botão ("Episódios") dentro, o que é HTML inválido.

**Impacto:** clique em qualquer parte do card continua abrindo os detalhes (verificado com mouse real).

## D001-041 — Listas personalizadas em 2 partes, independentes das outras listas

**Decisão:** pedido do usuário em 2026-11-06, escolhendo as recomendações. Parte 1: criar, renomear e apagar listas, emoji, "Salvar em uma lista" no título e a aba "Minhas Listas". Parte 2 (depois): ordem arrastando e link público. O convidado também tem listas, no aparelho, levadas para a conta na pergunta de importação. Um título pode estar em várias listas, e entrar numa lista não mexe em "Quero Assistir" nem em "Já assistidos". O emoji é escolhido entre 16 fixos (o app não aceita texto livre ali). Nome único por pessoa, sem diferenciar maiúsculas; na importação, a lista do convidado com o nome de uma que a conta já tem junta os títulos nela.

**Alternativas consideradas:**
- Tudo de uma vez → maior e mais demorado; dividido como o DNA.
- Só com conta → o resto do app funciona para convidado.
- Salvar numa lista também pôr em "Quero Assistir" → misturaria as duas coisas.

**Complemento (T001-121):** o usuário pediu pré-listas e escolheu os dois tipos: modelos vazios com um toque e coleções prontas com títulos. As coleções não ficam guardadas no banco: são buscas fixas no TMDB (mais bem avaliados do tema), e só a cópia vira lista da pessoa. Criar listas sozinhas em toda conta nova foi descartado (encheria a aba de quem não quer).

## D001-042 — Redesign geral da UX/UI em 5 etapas, publicado só no fim

**Decisão:** pedido do usuário em 2026-11-06 ("mudar o layout ux e ui do site e deixar algo mais profissional"), a partir de 3 varreduras no Dribbble e de um brainstorming com o Gemini. Ordem aprovada:
1. Base: ícones Phosphor no lugar de emojis e SVGs à mão, linha única do título, toques de app, pôsteres padronizados. ✅ (T001-124)
2. Página do título: fundo com a cor do pôster, ações em ícones que acendem (estilo Letterboxd/Reelmark), abas, "Parecidos", esqueletos. ✅ (T001-125)
3. Navegação: barra flutuante embaixo com Sortear no centro, biblioteca em grade de pôsteres, "Continue assistindo" e indicações no início.
4. Filtros em pílulas com logos dos serviços (no lugar dos 6 `<select>`), busca junto dos filtros.
5. Gavetas que sobem de baixo no lugar das janelas, sorteio animado com vibração, Match com cartão de arrastar e tela "Deu Match!", reações ilustradas (6, com "Não curti" e "Dormi no meio": muda o CHECK de `watch_history.reaction` em `database/reactions.sql`), DNA como "Perfil de gosto". Primeira visita com perguntas de serviços e gêneros e "Pular".

Regras combinadas: cada etapa numa branch `redesign/etapa-N`, com commit e envio ao GitHub; **nada vai para `main`/`004-series-tracking`/produção até as 5 etapas estarem prontas**; **antes das etapas 3, 4 e 5, fazer a captação de referências no Dribbble** (uma página por vez, com pausas: a conta do usuário levou bloqueio temporário por excesso de buscas). Ícones: Phosphor (traço, preenchido e duotone) e reações como selos ilustrados próprios (gerados no Gemini, revisados e aprovados pelo usuário antes de usar). As prévias da Vercel não carregam títulos (o proxy do TMDB só aceita o domínio oficial e localhost) e o usuário decidiu não liberar.

**Referências escolhidas (Dribbble):** Reelmark/Callour Studio (27212048), Movie discovery app/Yaroslav H. (26894339), PrimeVision/Bato (26628290), Letterboxd redesenhado/Matthew Buchanan, AstraFlix/Kites Design (26872729), UIGREAT (fundo na cor do pôster), barras em pílula (Onix, strangehelix), "Deu Match!" (Artur Lopato), reações em selos (Tatiana O'Toole).

**Alternativas consideradas:**
- Publicar cada etapa → o app ficaria "meio reformado" por um tempo; o usuário preferiu tudo junto.
- Lucide em vez de Phosphor → menos variações de peso (sem duotone/preenchido para estados ativos).
- Abas que escondem as partes do título → quem só rola perderia conteúdo e vários testes teriam de mudar; ficaram abas que levam até a parte.

## D001-043 — "Nos cinemas" pelo calendário do Brasil, com limite de 75 dias

**Decisão:** pedido do usuário em 2026-11-07. Filme sem streaming no Brasil mostra, no "Onde assistir", "Estreia nos cinemas em DD/MM" (estreia futura) ou "Nos cinemas" (em cartaz). Fonte: `release_dates` do TMDB, país BR, tipo 3 (cinema) ou, sem ele, tipo 2 (limitado). O TMDB não diz quando um filme sai de cartaz, então "em cartaz" = estreou há no máximo 75 dias **e** nenhum lançamento digital (4), físico (5) ou na TV (6) no Brasil com data até hoje. Data em outro ano leva o ano (DD/MM/AAAA). Sem dados do Brasil, nada muda.

**Por quê:** a janela entre cinema e streaming no Brasil costuma ficar entre 45 e 90 dias; 75 dias evita dizer "nos cinemas" para filmes que já saíram, e a data digital, quando existe, corta antes. Ajustável em `IN_THEATERS_DAYS` (`src/domain/cinemaRelease.js`) se o usuário preferir outro prazo.

## D001-044 — Ingresso: imagem do topo em cadeia, sem fontes de fora do TMDB

**Decisão:** pedido do usuário em 2026-11-07, ao ver o ingresso novo (T001-127). O topo usa, nesta ordem: imagem de paisagem (da lista ou dos detalhes) → pôster inteiro ao lado do título (nunca cortado, para não aparecer só o letreiro) → cena de episódio da 1ª temporada (série e dorama) → mosaico com fotos do elenco → topo menor com o ícone do tipo.

**Por quê:** o app já tira os títulos sem pôster do sorteio, da roleta, do Match, da batalha, das indicações, das coleções e dos "Parecidos"; o caso sem imagem fica para a busca e links diretos. Tudo na cadeia usa dados que o app já carrega e caminhos que o proxy já libera.

**Alternativas consideradas:**
- Galeria `/images` do TMDB (pôsteres sem letreiro) → exigiria liberar e publicar o proxy de novo, que é o mesmo da produção; ficou para depois.
- Wikipédia, OMDb ou Fanart.tv → mais uma fonte e regra de segurança (as duas últimas com chave) para um caso raro.
- Cortar o pôster no topo → mostrava o letreiro em inglês de alguns pôsteres.

## D001-045 — Etapa 3: barra de baixo no celular, Biblioteca própria e Início com o sorteio em primeiro

**Decisão:** escolhas do usuário em 2026-11-07, depois da captação no Dribbble.
- Celular: barra flutuante com Início · Roleta · Sortear (centro) · Match · Biblioteca; perfil e amigos ficam no topo. No computador, sem barra: as abas do topo ganham a Biblioteca.
- O nome aparece embaixo de todos os ícones (e não só no ativo, como aprovado no começo): com o nome só no ativo, o Sortear saía do centro quando a Biblioteca estava aberta.
- Início: "Continue assistindo" compacto no alto; o sorteio logo depois, na primeira tela; Indicações do dia como último tópico (o usuário achou que no alto, e depois no meio, elas tiravam o lugar do sorteio e ficavam desproporcionais). O botão ✨ e o painel flutuante saíram.
- Top 10, Lançamentos e busca em 5 por linha no computador e 2 no celular (com 3, o 10º ficava sozinho).

**Alternativas consideradas:**
- Início · Biblioteca · Sortear · Amigos · Perfil na barra (Roleta e Match como cartões no Início) → o usuário preferiu manter Roleta e Match na barra.
- Indicações no alto em faixa compacta, ou de volta ao botão ✨ → preferiu no fim.
- Top 10 rolando para o lado no celular → a mesma área mostra a busca; fica para a etapa 4, quando a busca for para junto dos filtros.

## D001-046 — Etapa 4: filtros em pílulas sobre os selects, recolhíveis, e busca no alto

**Decisão:** escolhas do usuário em 2026-11-07, depois da captação no Dribbble.
- À vista: Clima, Gênero (8 principais + Natal + "Ver todos"), Onde assistir com logos e Duração; ator, parecido com, país e ano em "Mais filtros", com contador.
- A seção inteira recolhe (pedido depois da primeira versão: "fica muito poluído"); começa recolhida e mostra um resumo do que vale.
- Busca no alto do Início, com Top 10 e Lançamentos como pílulas que abrem e fecham a lista, e um "Fechar".
- Natal como "gênero": o TMDB não tem; usa a palavra-chave christmas (207317). Pega também filmes que só se passam no Natal (ex.: Terrifier 3).

**Por que as pílulas ficam sobre os `<select>` escondidos:** a busca, o link (urlSync), as regras entre filtros e "Minhas plataformas" já liam e escreviam os selects; manter os selects como fonte do valor evitou reescrever tudo isso.

**Alternativas consideradas:**
- Tudo à vista (país com bandeiras, ano por décadas) → página longa demais.
- Busca junto dos filtros ou onde estava → o usuário preferiu no alto.
- Tocar de novo no Top 10 sempre fechar → se o tipo ou um filtro mudou, o toque atualiza a lista (fechar seria estranho).

**Combinado para a próxima sessão:** Filme, Série e Dorama em 3 pílulas numa fileira (prévia aprovada em 2026-11-07, ver progress.md).

## D001-047 — Acabamento das etapas 1 a 4 pelas regras do Emil Kowalski

**Data:** 2026-11-08 · **Tarefa:** T001-130

**Contexto:** o usuário indicou o repositório `emilkowalski/skills` (regras de animação e acabamento de interface) e pediu uma repassada nas etapas 1 a 4 antes da etapa 5, que é a mais cheia de movimento.

**Decisão:**
- Curva de saída forte em todo o app pela troca do valor dos tokens (`--ease-smooth`/`--ease-out`), sem mexer nas 83 transições uma a uma.
- Tirar a "onda" (ripple) em vez de corrigi-la: era o estilo Material antigo e já tinha causado o bug do Top 10 branco. O "afunda" no aperto dá a resposta na hora certa (ao encostar, não ao soltar).
- Proteger **todo** `:hover` (não só os 22 que mexiam o elemento): um hover de cor preso depois do toque também denuncia "site".
- "Reduzir movimento": manter a regra geral que já existia (zera tudo); a ideia do Emil ("mais suave, não zero") fica para a etapa 5, ao criar as animações novas. Só a espera da roleta foi encurtada.
- Título da página do título: letra menor conforme o tamanho do texto e da maior palavra, em vez de cortar (o título é a informação principal).

**Alternativas consideradas:**
- Instalar as skills com `npx skills add` → bloqueado pela proteção automática; os arquivos (só Markdown, sem comandos) foram lidos e copiados direto do GitHub.
- Trocar o "reduzir movimento" geral por regras só de esmaecer → exigiria revisar cada animação; adiado para a etapa 5.
- Manter o aviso "Top 10 carregado!" → redundante (a lista aparece sob o dedo) e cobria os botões no celular.

## D001-048 — Etapa 5a: gavetas próprias (sem biblioteca) e só a faixa do alto puxa

**Data:** 2026-11-08 · **Tarefa:** T001-133

**Contexto:** a skill `gestures` recomenda o Vaul para gavetas, mas ele é para React; o app é JavaScript puro.

**Decisão:**
- Gaveta própria e pequena (`src/ui/sheet.js`), seguindo as regras do Vaul: curva `cubic-bezier(0.32, 0.72, 0, 1)` em 500 ms, 1:1 durante o arraste, fecha por distância ou velocidade, fundo ligado ao progresso.
- Abertura por transição + `@starting-style` em vez de `@keyframes`: o que o dedo pode tocar precisa ser interrompível.
- Só a faixa do alto puxa. Arrastar a gaveta inteira exigiria `touch-action: none` no conteúdo (impede rolar) ou `touchmove` com `preventDefault` (que a skill mobile-native proíbe).
- No celular, deslizar para o lado deixa de fechar janelas: a gaveta entra por baixo e deve sair por baixo.

**Alternativas consideradas:**
- Vaul via React só para as gavetas → peso e uma segunda forma de montar a interface.
- Pôster do título como área de puxar → impedia rolar a página começando o gesto no pôster.

## D001-049 — Refatoração pelas regras do untangle, e essas regras valem para todo código novo

**Data:** 2026-11-09 · **Tarefa:** T001-135

**Contexto:** o código acumulou regras copiadas (filtros, janelas, conquistas), remendos (`setTimeout(0)`, propriedade `value` do `<select>` reescrita, MutationObserver lendo `style.display`) e ordens de chamada que só se sabiam de cabeça em `main.js`.

**Decisão:**
- Refatorar com a skill `untangle-codebase` na branch `refactor/untangle` (a partir de `redesign/etapa-5`). Problemas e correções em `docs/untangle-decisoes.md`.
- Cada coisa tem um dono só: filtros em `state.filters` via `setFilters`; janelas por `openModal`/`closeModal`; botão ocupado por `whileBusy`; aparelho por `storage`; telas e abas em `domain/screens.js`.
- A pedido do usuário, as regras da skill passam a valer para **todo código novo ou ajuste, em qualquer projeto** (CLAUDE.md global). A rodada de revisores com subagentes só roda quando ele pedir.
- `closeLive` ao receber `bye` foi descartado: o `bye` também sai ao recarregar, e a outra pessoa volta (`partner-back`).

**Alternativas consideradas:**
- Seguir corrigindo cada caso especial no lugar → o mesmo tipo de bug voltaria em cada tela nova.

## D001-059 — Sugestões de títulos enquanto se digita e a Roleta com pôster

**Data:** 2026-11-12 · **Tarefa:** T001-148

**Decisão (aprovada pelo usuário):**
- Sugestões numa peça só (`titleSuggest.js`) para a busca do Início e a Roleta; Enter sem sugestão escolhida mantém a busca completa.
- Os mais conhecidos (mais votos) primeiro: a ordem do TMDB favorecia títulos obscuros com a palavra exata.
- Na Roleta, os itens guardam o título (id, tipo, pôster) quando vêm de uma sugestão; texto livre continua valendo.

**Alternativas consideradas:**
- `/search/multi` → recusado pelo intermediário do TMDB (lista de caminhos permitidos); duas pesquisas em paralelo.

## D001-058 — Reações em selos ilustrados (Flow) e duas negativas

**Data:** 2026-11-12 · **Tarefa:** T001-146

**Decisão (aprovada pelo usuário):**
- Selos ilustrados próprios no lugar dos emojis (cada sistema desenhava um emoji diferente e eles destoavam dos ícones Phosphor). Gerados no Flow do Google Labs (pedido do usuário, em vez do Gemini), revisados por ele.
- Seis reações: as quatro de antes e "Não curti" e "Dormi no meio".
- A lista de reações tem um dono só (`src/domain/reactions.js`): os botões saem dela, e um teste confere que o banco aceita exatamente os mesmos ids.

**Alternativas consideradas:**
- Animação contínua em cada selo (como no ILLO) → numa lista de escolha distrai; fica só o ressalto ao escolher.

## D001-057 — Perfil de gosto em ingresso e primeira visita numa tela só

**Data:** 2026-11-11 · **Tarefa:** T001-145

**Decisão (aprovada pelo usuário):**
- O DNA ganha um resumo que cabe num relance e dá para compartilhar: o cartão-ingresso, no mesmo formato do ingresso do título (a imagem usa o mesmo módulo de desenho).
- Terceiro dado do cartão = quantos títulos (não as horas): as horas chegam depois, do TMDB, e o cartão não pode mudar enquanto a pessoa olha.
- Primeira visita pergunta só duas coisas, opcionais; o que as 4 telas antigas apresentavam já está em "Como usar". Os serviços reaproveitam "Minhas plataformas"; os gêneros só guiam as Indicações enquanto o histórico não basta.
- Logos dos serviços têm um dono só (`src/api/providerLogos.js`), usado pelos filtros e pela primeira visita.

**Alternativas consideradas:**
- Quiz de "escolha 3 títulos" (Netflix/Mondaysys) → mais um pedido ao TMDB e mais uma decisão antes de usar; fora.
- Cartão vazio para quem não viu nada → repetiria o convite do DNA; fica escondido.

## D001-056 — Match de arrastar e "Deu Match!" com a onda do clleancode

**Data:** 2026-11-11 · **Tarefa:** T001-144

**Decisão (aprovada pelo usuário):**
- O cartão é o dedo (skill gestures): segue 1:1, vota por distância (35% da largura) ou por arremesso, senão volta com mola. Botões e setas usam o mesmo voo, para o voto sempre "sair" do cartão.
- Nenhum toque se perde: um voto durante o voo termina o voo anterior na hora.
- "Deu Match!" é um passo próprio, antes da grade, e segura os avisos de conquista até ser fechado (antes, a conquista e os confetes cobriam os pôsteres em comum).
- A onda de pontos (clleancode) substitui os confetes no Match; as contas da onda ficam no domínio (`waveCells`) e o tempo no CSS.
- Desfazer volta só na vez de quem está votando (no mesmo celular, a vez da segunda pessoa não mexe nos votos da primeira).

**Alternativas consideradas:**
- "Deu Match!" no alto da tela de resultado → a conquista cobriria a lista do mesmo jeito; fora.
- Ignorar votos durante o voo → toques rápidos se perderiam; fora.
- Botão "Já vi" entre os votos (Pickr) → fica para depois; o selo "Já vi" já existe nas grades.

## D001-055 — Filtros sempre à vista, nota mínima, "Já vi" no pôster e a sanfona do clleancode

**Data:** 2026-11-11 · **Tarefa:** T001-143

**Decisão (aprovada pelo usuário):**
- Nenhuma fileira de pílulas rola escondida: tudo quebra de linha (o mesmo defeito das temporadas).
- Nome e ano sempre embaixo do pôster nas grades (no toque não há "passar o mouse").
- "Já vi" avisa no pôster em vez de esconder o título (o sorteio já deixa de fora o que foi visto).
- Sanfona animando até `auto` com `interpolate-size`/`::details-content`, sem medir altura no JS; quem não suporta abre na hora. Só anima depois do primeiro toque, para o estado lembrado não "fechar sozinho" ao abrir o app.

**Alternativas consideradas:**
- "N títulos encontrados" ao vivo → uma chamada a mais ao TMDB por filtro trocado; fora.
- Filtros numa gaveta com abas (MasterClass) e atalhos em blocos (Showcase) → repetiriam o que já existe.

## D001-054 — Efeitos do clleancode na abertura e no "Parecidos"

**Data:** 2026-11-11 · **Tarefa:** T001-142

**Contexto:** o usuário notou que as etapas 1 e 2 do repasse não usaram o clleancode e pediu para voltar a elas.

**Decisão:**
- Abertura curta (~1,45 s) e uma vez por sessão: o app carrega em menos de 1 s, então esperar "o carregamento" como o site seria atraso artificial. Tocar pula; com "reduzir movimento" não aparece.
- Cartões = verso do ingresso (a assinatura do app, DESIGN.md) com pôsteres reais do aparelho por cima; sem o contador de % (número inventado).
- "Parecidos" em disco com os números do site (12% por posição), mas sem sumir os vizinhos (é para escolher).

**Alternativas consideradas:**
- Abertura a cada carregamento → repetiria ao recarregar.
- Carrossel guiado pela rolagem da página (como no site, com a seção presa) → brigaria com a rolagem da gaveta no celular.

## D001-053 — Biblioteca com abertura em cartões, nota guardada e "Sair" no perfil

**Data:** 2026-11-11 · **Tarefa:** T001-141

**Contexto:** a Biblioteca abria direto em "Quero Assistir", sem visão geral; os x de remover ficavam sempre por cima dos pôsteres; a nota não era guardada com o título; o topo do celular mostrava "?" (avatar do convidado) e "Sair" com o mesmo peso de Amigos e Ajuda.

**Decisão (aprovada pelo usuário):**
- Abertura em 4 cartões (modelo do Binge) com a pilha de pôsteres que abre em leque (clleancode, escolhido pelo usuário). Aparece ao chegar na Biblioteca vindo de outra tela; abrir uma parte por código (aba lembrada, "Ver tudo", lista por link) vai direto à lista.
- Nota do TMDB guardada com o título (coluna opcional `vote_average`); os títulos salvos antes ficam sem nota. Versões antigas do app seguem funcionando (a coluna é opcional).
- Os cartões usam os mesmos nomes das abas e dos avisos ("Quero Assistir", "Já Assistidos"); renomear em todo o app ficou fora.
- "Sair" no perfil.

**Alternativas consideradas:**
- Contagem nas abas, sem cartões → mais simples, mas sem visão geral.
- Atalhos no Início no modelo do Showcase → repetiriam Top 10, Lançamentos e os filtros.

**Próximo (pedido do usuário):** voltar às etapas 1 e 2 com o clleancode: tela de abertura com a pilha de pôsteres que embaralha e "Parecidos" em carrossel em disco.

## D001-052 — Repasse da página do título: episódios no modelo do Showcase e progresso no alto

**Data:** 2026-11-11 · **Tarefa:** T001-139

**Contexto:** a página do título cortava nomes de episódio, tinha uma lista com rolagem dentro da gaveta, um seletor nativo de temporada, três botões empilhados para a temporada, elenco sem personagem e um "FECHAR" amarelo redundante com a alça. Quem chegava pela primeira vez por um link via as boas-vindas por cima do título.

**Decisão (aprovada pelo usuário):**
- Temporadas em pílulas; episódio com foto, nome inteiro, data e o "visto" à direita (verde = estado bom, DESIGN.md); "Vi até aqui" continua, embaixo do texto.
- Um botão só para a temporada, que alterna: "Marcar temporada como vista" ou, com ela toda vista, "Desmarcar temporada". Desmarcar uma temporada vista pela metade passa a ser episódio por episódio ou "Desmarcar série".
- "Próximo episódio" no alto, com o mesmo cálculo (`seriesUpNext`) do Continue assistindo e de Em Andamento.
- Elenco com personagem; "Direção/Roteiro" dos créditos (filme) e "Criação" dos detalhes (série).
- Boas-vindas depois de fechar o título aberto pelo link (a decisão fica no `main.js`; as boas-vindas não conhecem links).

**Alternativas consideradas:**
- Limitar o nome do episódio a 2 linhas → um nome longo ainda cortava na coluna estreita.
- "Parte da coleção" (franquia) → exige liberar `/collection` no proxy do TMDB; ficou para depois.

## D001-051 — Repasse do redesign: separador que não fica sozinho, abas sempre à vista e selos do pôster

**Data:** 2026-11-11 · **Tarefa:** T001-138

**Contexto:** o usuário pediu para repassar todas as etapas do redesign com a captação nova (Dribbble + galerias + clone de sites). Na etapa 1 o app mostrava "2012 · ★ 8,2 ·" com o ponto sozinho no fim da linha e a Biblioteca com a 2ª aba cortada no celular.

**Decisão:**
- Toda linha de informações usa `joinMeta` (um dono só): o espaço depois do "·" não quebra, então a quebra só pode acontecer antes do "·". Rótulos lidos por leitor de tela (`aria-label`), o texto de compartilhar e o desenho do ingresso no canvas ficaram como estavam (não quebram na tela).
- Abas da Biblioteca em grade `auto-fit` (mín. 150px): 2 colunas no celular, uma fileira quando cabem.
- Nota no canto de cima do pôster (o número do Top 10 fica à esquerda) e "Estreia" no de baixo, na cor do tipo; "Estreia" usa o período da lista de Lançamentos (45 dias filme, 60 série) pela data do próprio título.
- Classificação indicativa só do Brasil e só para filme (já vem em `release_dates`); a de outro país não vale.
- Aprovado pelo usuário e deixado de fora: notas do IMDb/Rotten Tomatoes em pílulas (só o TMDB dá nota, e o OMDb segue fora), "Nova temporada" em todo pôster (uma chamada a mais por título), histograma e números do Letterboxd (sem dados).

**Alternativas consideradas:**
- Esmaecer a borda das abas para indicar rolagem → a última aba ficaria sempre meio apagada; a grade mostra tudo.
- Classificação de série → precisaria de `content_ratings`, ainda não conferido no proxy.

## D001-050 — DESIGN.md como árbitro do visual, fundo azul-noite e sorteio só com streaming

**Data:** 2026-11-10 · **Tarefa:** T001-137

**Contexto:** duas skills de design novas (`unslop`, `hallmark`) auditam a tela e se contradizem (bolinha de status, largura, itálico, carimbo no CSS), e cada uma quer impor a própria direção. A auditoria achou pouca "cara de IA" (modo polimento). O sorteio sem filtro trazia 44 de 100 títulos estreados nos últimos 90 dias, muitos só no cinema.

**Decisão:**
- `DESIGN.md` na raiz guarda a direção e decide os conflitos; os valores ficam no `:root` do `style.css` (o arquivo só cita os tokens).
- Decisões do usuário: fundo **azul-noite** (comparou roxo, grafite e azul no app; preferiu cinza ou azul ao roxo, e o azul mantém personalidade sem a "cara de template" do cinza puro); letreiro só nos momentos; brilho e degradê só no conteúdo; bolinha só quando informa.
- Sem plataforma escolhida, os pedidos ao `/discover` trazem só o que está em streaming no Brasil (`with_watch_monetization_types=flatrate|free|ads`); Top 10 desliga, Lançamentos tem a regra própria.
- O ingresso (SORTEAR AGORA e Sortear da barra) fica como estava: a forma única testada foi recusada pelo usuário.

**Alternativas consideradas:**
- Grafite (cinza neutro) → a própria lista do unslop chama de "cara de template".
- Juntar os 137 brancos/pretos translúcidos em tokens → troca texto por texto sem ganho; ficaram só as cores com significado.

## D001-060 — Cor "clean" e uma letra só, como no O que jogar

**Data:** 2026-12-02 · **Tarefa:** T001-149

**Decisão (aprovada pelo usuário):**
- Fundo grafite neutro no lugar do azul-noite (revoga a escolha de 2026-11-10): o O que jogar mostrou que, com a tela neutra, os pôsteres e os botões ganham destaque e o app parece mais profissional.
- O destaque continua trocando com o tipo (filme amarelo, série turquesa, dorama rosa), mas só no que se aperta ou está escolhido; o ingresso do logo também (o usuário pediu de volta ao vê-lo cinza).
- Big Shoulders só na marca e nos momentos; o resto na fonte do texto.

**Alternativas consideradas:**
- Um destaque só (amarelo) em tudo → recusado: o usuário quer a cor mudando com o tipo.
- Manter o azul-noite e só tirar o excesso de amarelo → o tom do fundo também competia com os pôsteres.

## D001-061 — Abrir direto no conteúdo e a barra do O que jogar

**Data:** 2026-12-02 · **Tarefa:** T001-150

**Decisão (plano aprovado pelo usuário):**
- Sem conta, o app entra sozinho como convidado; entrar numa conta é opcional, pelo "Entrar" do topo. Sair da conta volta ao convidado.
- A primeira visita vira um aviso no Início, em vez de uma tela por cima.
- Barra de baixo só com nomes, traço que desliza e Sortear no centro exato.

**Decidido no caminho (avisado ao usuário):**
- Para o convidado, "Entrar" fica no lugar de Amigos: amigos pedem conta, o botão só levava ao aviso "crie uma conta", e com os três botões o logo saía cortado no celular de 320-390px com a fonte reserva.
- Barra sem ícones, como no O que jogar.

**Alternativas consideradas:**
- Diminuir espaço e letra do topo para caber os três botões → resolvia só numa largura de cada vez.

## D001-062 — Topo do computador: abas no cabeçalho

**Data:** 2026-12-05 · **Tarefa:** T001-151

**Decisão (escolhida pelo usuário):**
- As abas do computador sobem para a linha do logo, como o menu de um site, só com o nome e o traço que desliza.
- Convidado: só o boneco no avatar, sem o nome "Convidado" (o "Entrar" ao lado já diz que não há conta).

**Alternativas consideradas:**
- Pílula centrada embaixo do topo (feita primeiro) → o usuário achou desproporcional: pequena e solta perto do resto, que ocupa a largura toda.
- Linha de abas na largura toda, ou pílula esticada → mais uma faixa inteira só para navegar.

## D001-063 — Sorteio em pilha de pôsteres

**Data:** 2026-12-05 · **Tarefa:** T001-152

**Decisão (parte C aprovada em 2026-12-02):**
- Pôsteres da mesma lista caem numa pilha e o sorteado fica por cima, como o .draw-shot do O que jogar; o baralho de ingressos sai.
- O canhoto "Sessão de hoje" continua: desliza de trás do sorteado, que vira um ingresso.

**Decidido no caminho (avisado ao usuário):**
- A pilha não mostra títulos da blacklist (mesma regra de quem pode ser sorteado).
- Os detalhes do sorteado carregam durante a animação e há um cartão vazio no clique: o usuário achou que demorava a aparecer.

**Alternativas consideradas:**
- Esperar todos os dados antes de animar → até 0,8 s de tela escura parada.

## D001-064 — Início com conteúdo primeiro

**Data:** 2026-12-05 · **Tarefa:** T001-153

**Decisão (plano aprovado e ajustado pelo usuário depois de ver):**
- Busca no alto, uma fileira de filtros em pílulas com painéis, e fileiras de pôsteres (Em alta, Lançamentos) no lugar das pílulas Top 10/Lançamentos.
- O tipo vira abas de texto acima da busca e o Sortear fica ao lado dela: na fileira, os dois pareciam soltos.
- Fileiras de 5 com setas que passam 5, sem barra de rolagem; "Ver tudo" em grade de 5.
- Sorteio começa pelo ingresso da marca e não espera as imagens.

**Alternativas consideradas:**
- Tipo e Sortear dentro da fileira de filtros (feito primeiro) → o usuário achou sem sentido e solto.
- Fileira com barra de rolagem → o usuário não gostou das barras.

## D001-065 — Anime e Novela como tipos próprios

**Data:** 2026-12-05 · **Tarefa:** T001-154

**Decisão (do usuário):**
- Anime e Novela entram como abas, só séries, iguais ao Dorama (série + origem/gênero).
- Novela só brasileira (pedido no meio do trabalho); como novela brasileira tem poucos votos no TMDB, o mínimo de votos nela vai até 10.
- Cores: anime violeta, novela coral. Indicações do dia: um de cada tipo (5 cartões).
- Banco: migração dos CHECK de media_type aplicada em produção (autorizada).

**Alternativas consideradas:**
- Novela de vários países (BR, MX, CO, AR, PT, TR) → o usuário preferiu só BR.
- Anime com filmes → mais trabalho no sorteio, Roleta e Match; ficou só série.
- Desenho → em stand-by (provavelmente só série animada).

## D001-066 — Parte D: alinhar o resto à identidade do próprio O que assistir

**Data:** 2026-12-05 · **Tarefa:** T001-155

**Decisão (do usuário):**
- A referência agora é a identidade nova do O que assistir (DESIGN.md, partes A-C), não o O que jogar (que não tem a maioria dessas telas). Ordem: Início → Biblioteca → Roleta → Match, cada uma com aprovação. Busca de referências fora só para Match e Roleta (interação).
- Roleta continua sendo a roda (rolo vertical descartado).
- Início: outros jeitos na linha dos filtros, sem ícones; histórico em fileira de pôsteres com "Limpar histórico" à vista; ingresso da marca enquanto carrega.

**Alternativas consideradas:**
- Pílulas grandes com ícone embaixo das fileiras (feito primeiro) → usuário pediu sem ícones e lá em cima.
- Fileira própria para os outros jeitos ou menu no Sortear → preferiu a linha dos filtros.
- Histórico na Biblioteca ou como link → preferiu a fileira de pôsteres.
- Esqueleto do Início ao carregar → preferiu o ingresso da marca.

## D001-067 — Ideias da captação de revisão (Dribbble + galerias novas)

**Data:** 2026-12-08 · **Tarefa:** T001-156

**Decisão (do usuário):**
- Captação de Início/filtros, barra/topo, sorteio/ingresso e página do título; das 7 ideias, fazer agora: botão fixo da série (CineWave, dribbble 27452095), pôster que voa ao Salvar (60fps) e selo "Nova temporada".
- O botão fixo MARCA o próximo episódio (o app não toca vídeo); série nunca vista mostra o T01E01.
- "Nova temporada" só nas séries que a pessoa segue (Continue assistindo, Em Andamento): o app já busca os detalhes delas; nas listas do TMDB custaria ~20 pedidos a mais por carga.

**Alternativas consideradas:**
- Botão fixo que só leva aos episódios → preferiu marcar de uma vez.
- Selo também em Em alta → recusado pelo custo.
- Carrossel de pôsteres grandes no topo do Início (Grand Home) → recusado: desfaz o "conteúdo primeiro" da parte B.
- Galeria de cenas (/images do TMDB) e brilho no ingresso → ficaram para depois.
- Barra de baixo e sorteio em pilha: nada melhor achado; ficam como estão.

## D001-068 — Biblioteca (parte D): ideias da captação

**Data:** 2026-12-08 · **Tarefa:** T001-157

**Decisão (do usuário):**
- Captação (Dribbble: Watchlist Central, Reelmark; Refero: Binge, HBO Max; inspora e theinternetdesigns sem nada de biblioteca): fazer 1) sortear da lista, 2) quanto falta para os salvos estrearem, 3) resumo numa linha.
- "Por mais que tenhamos feito captação, devemos seguir a identidade do site/app": das referências vem só a ideia; o visual usa as peças que já existem (pílula do Sortear, selo "Estreia" dos pôsteres, linha de apoio das fileiras do Início).
- Data de estreia guardada com o salvo (coluna nova, como a nota em title_rating.sql), em vez de pedir ao TMDB cada título da lista a cada visita; os salvos antes da coluna ficam sem selo.
- "Sortear outro" depois do sorteio da lista continua na lista; os outros sorteios não mudam.
- Depois de conferir: o x de Minhas Listas também em Quero Assistir, Já Assistidos e Em Andamento, e o modo "Editar" (etapa 3) sai. Em Andamento, tirar a série apaga os episódios marcados, com "Desfazer".

**Alternativas consideradas:**
- Menu no pôster (segurar / botão direito) no lugar do "Editar" (HBO Max) → recusado.
- Buscar a data no TMDB para os salvos antigos → custo de um pedido por título; fica de fora.
- Efeito novo do clleancode → nenhum cabe sem tomar o reservado ao Perfil e à primeira visita (a pilha em leque já está na Biblioteca).

## D001-069 — Roleta (parte D): roda em grafite e vencedora acesa

**Data:** 2026-12-08 · **Tarefa:** T001-158

**Decisão (do usuário):**
- Captação (Dribbble: spinChoice de Duygu Can, Spin the Wheel de Chamberlain Adaeze, Vote or Spin de ZI YUAN; inspora sem busca; clleancode sem efeito livre que coubesse): fazer só 1) roda em tons de grafite, com a cor do tipo no ponteiro e no miolo, e 2) a fatia vencedora acende na cor do tipo e as outras escurecem.
- A roda continua (rolo vertical descartado antes).

**Alternativas consideradas:**
- Nome sorteado no lugar do título da tela → recusado.
- Pílulas para encher a roda (Quero assistir, últimos sorteios, Indicações) → recusado.
- Opções entrando uma a uma (clleancode) → recusado.
- Desempate do Match na roleta → recusado por agora.

## D001-070 — Roleta: encher a roda sem digitar

**Data:** 2026-12-08 · **Tarefa:** T001-159

**Decisão:** o usuário pediu "faça as que você recomenda" entre as ideias deixadas de fora na D001-069. Recomendado e feito: pílulas "Quero assistir" e "Últimos sorteios" (sem "Indicações": são títulos que a pessoa ainda não escolheu). Até 8 opções, para os nomes caberem nas fatias. O desempate do Match na roleta fica para a etapa do Match (primeiro item dela). Nome no topo e entrada uma a uma: fora (repetem o resultado / só enfeite).

## D001-071 — Match: decidir na roleta, ali mesmo

**Data:** 2026-12-09 · **Tarefa:** T001-160

**Decisão:** o desempate do Match usa a mesma roda da Roleta, mas num passo do próprio Match: não sai da tela nem mexe na lista salva da Roleta. Entram os matches mais bem avaliados, até 8 (o que cabe nas fatias), com aviso quando corta. No ao vivo, cada aparelho gira a sua. Para isso a roda virou uma peça só (`src/ui/wheel.js`), usada pelas duas telas. O usuário deixou a escolha comigo ("faça o que acha melhor").

**Alternativas consideradas:**
- Abrir a tela da Roleta num "modo Match" (tentativa de outro agente, guardada em stash): descartado; enchia a Roleta de casos especiais e tirava a pessoa do Match.
- Manter o sorteio direto entre os matches: a roleta faz o mesmo sorteio, com mais graça e mostrando as opções.
- Sincronizar o giro no ao vivo: fora; é só um desempate e pediria mensagens novas na sala.

## D001-072: Match com tira de pôsteres e iniciais no Deu Match

**Data:** 2026-12-09 · **Tarefa:** T001-161

**Decisão:** da captação de Match + reações (Tring Plus, Flick/Artspire, Swami Malode, inspora "Split"), o usuário aceitou a recomendação M1, M2, M4 (Match) e R1-R3 (reações, a fazer). A tira mostra só os votos de quem está votando (no mesmo aparelho, a segunda pessoa começa limpa) e não mostra os pôsteres que faltam. O verde de "Já visto" FICA: é estado bom (DESIGN.md, Cor; testado em reactions.spec.js); só o voto "Quero" muda, por ser botão.

**Alternativas consideradas:**
- M3 (voto "Tanto faz" e lista "Quase match") e R4 (até 2 reações, migração no banco): deixados para depois, mudam regra e dados.
- Iniciais se fundindo dentro do coração: perderia quem deu match; ficam encostadas nele.

## D001-081: No preto, o avatar usa o mesmo contorno escuro das outras cores

**Data:** 2026-12-23 · **Tarefa:** T001-172

**Decisão:** preto chapado, sem borda clara. Detalhes de dentro (gola, divisões das tranças) quase não aparecem; quem quer vê-los usa o grafite. O tom é mais escuro que a janela, para a bolinha aparecer no seletor.

**Alternativas consideradas:** contorno cinza em volta do preto (feito e recusado pelo usuário: "achei muito feio"); preto mais claro que o traço (a bolinha parecia um círculo vazio).

## D001-080: A foto fica num espaço privado e o nome do arquivo muda a cada envio

**Data:** 2026-12-23 · **Tarefa:** T001-171

**Decisão:** bucket `avatars` privado, uma pasta por pessoa; só ela e os amigos aceitos baixam. A foto é redesenhada em 320 px no aparelho antes de ir (some a localização escondida no arquivo). Depois de salvar, tudo que não estiver em uso na pasta é apagado.

**Alternativas consideradas:** bucket público (quem tivesse o endereço veria a foto para sempre); link assinado com prazo (vence com a tela aberta); sempre o mesmo nome de arquivo (o amigo continuaria vendo a foto antiga guardada).

## D001-079: Avatar desenhado por código, em peças, no traço dos selos

**Data:** 2026-12-23 · **Tarefa:** T001-171

**Decisão:** as peças são SVG nosso, com o traço dos selos das reações, e o perfil guarda só a lista de escolhas ("cabelo=afro…"). Peça que uma versão não conhece vira a padrão. Barba usa a cor do cabelo.

**Alternativas consideradas:** 12 avatares prontos (o usuário pediu para montar); biblioteca ou serviço de avatares (dependência externa e traço diferente do app); guardar o desenho pronto (não daria para editar depois).

## D001-078: O ingresso fica só no sorteio

**Data:** 2026-12-23 · **Tarefa:** T001-169

**Decisão:** o ingresso amarelo saiu do perfil e da compatibilidade ("ficou parecendo algo das versões antigas", usuário). Continua no sorteio e na imagem do título.

## D001-077: A sequência mostra os últimos 7 dias, não a semana nem o mês

**Data:** 2026-12-21 · **Tarefa:** T001-168

**Decisão:** sete círculos, hoje por último. O app guarda só o tamanho da sequência e a última visita, então só se sabe dos dias dela.

**Alternativas consideradas:** semana de segunda a domingo (toda segunda-feira mostraria um dia só, mesmo com sequência longa); calendário do mês (pediria guardar cada dia de visita).

## D001-076: Com uma janela aberta, o aviso aparece no alto

**Data:** 2026-12-21 · **Tarefa:** T001-167

**Decisão:** o aviso comum (`#toast`) sobe para o alto da tela enquanto houver janela aberta. As janelas compridas agora têm a ação principal presa no pé, e era ali que o aviso caía ("Desafio de hoje" cobria "Copiar para minhas listas"). O "Desfazer" continua embaixo, perto do dedo.

**Alternativas consideradas:** não mostrar o desafio quando se entra por um link (caso especial, e os outros avisos continuariam cobrindo); subir o aviso só o tamanho do pé (cobriria o conteúdo no meio).

## D001-075: O voto da Cine-batalha não espera a animação

**Data:** 2026-12-21 · **Tarefa:** T001-166

**Decisão:** o voto muda o estado e mostra a dupla seguinte na hora; o vencedor voando e o perdedor apagando são cópias da imagem por cima. Travar o toque até a animação acabar somaria uns 4 s em 7 votos e perderia toques de quem vota rápido.

**Alternativas consideradas:** animar os próprios cartões e só então trocar a dupla (perde toques); segurar o botão para revelar na Sessão às escuras (gesto escondido); escolher entre 3 cartas no Surpreenda-me (mais uma escolha num botão que existe para decidir).

## D001-074: Carimbo no botão "Já visto", não na imagem do topo

**Data:** 2026-12-09 · **Tarefa:** T001-163

**Decisão:** o carimbo foi feito primeiro no canto da imagem do topo, mas no celular, ao marcar "Já vi", o foco leva o painel até as reações e a imagem sai da tela (medido em 390 px: 3 de 4 aberturas com ela até 290 px acima). O voo quase nunca seria visto. No "Já visto", logo acima do "Como foi?", ele fica sempre à vista e junta "vi" e "como foi". O botão continua verde (estado bom); só o ícone vira o selo.

**Alternativas consideradas:** imagem do topo (bonito no computador, invisível no celular); aba da Biblioteca (coberta pelo título aberto, D001-073).

## D001-073: Selos do dono e fileira compacta; voo do selo em aberto

**Data:** 2026-12-09 · **Tarefa:** T001-162

**Decisão:** depois de três rodadas no Flow (traço branco, colorido flat, expressões exageradas), o usuário fez os selos ele mesmo: os desenhos antigos, que ele achava bem representados, num círculo grafite. R1 e R3 feitos. R2 (selo voando até a Biblioteca, como o Salvar) NÃO feito: com o título aberto a aba fica coberta (medido: elementFromPoint dá `m-poster` no computador e o painel no celular), então o voo iria para um lugar invisível; perguntar ao usuário.

**Alternativas consideradas:**
- Selos gerados no Flow (3 versões): o usuário preferiu a própria solução.
- Anéis desiguais nas imagens (Não curti fino, Dormi duplo): resolvido tirando o anel das imagens e desenhando no CSS, a pedido do usuário.
