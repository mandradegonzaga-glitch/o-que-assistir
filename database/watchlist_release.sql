-- Data de estreia guardada com o título salvo em Quero Assistir (Biblioteca, captação de 2026-12-08):
-- os que ainda não estrearam mostram quanto falta ("Em 12 dias") sem pedir de novo ao TMDB.
-- Opcional e sem valor padrão, como a nota (title_rating.sql): os salvos antes ficam sem data.
alter table public.watchlist add column if not exists release_date date;
