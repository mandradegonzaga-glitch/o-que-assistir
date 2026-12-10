-- Nota do TMDB guardada no histórico de sorteios (2026-12-09): a fileira "Seus últimos sorteios"
-- mostra a nota no pôster, como Em alta e Lançamentos. Opcional, como em title_rating.sql: os
-- sorteios antigos ficam sem nota, e versões antigas do app que não mandam a coluna continuam funcionando.
alter table public.sorteio_history add column if not exists vote_average numeric(3,1);
