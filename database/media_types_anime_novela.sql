-- Novos tipos Anime e Novela (2026-12-05): o app ganhou as vitrines "anime" (série japonesa de
-- animação) e "novela" (gênero Novela), como o Dorama (src/domain/mediaItem.js, SHOWCASES).
-- Os títulos salvos guardam o tipo do app em media_type: as regras passam a aceitar os dois.
-- Só alarga a regra: nenhum dado muda, e versões antigas do app continuam funcionando.
begin;

alter table public.watchlist drop constraint watchlist_media_type_check;
alter table public.watchlist add constraint watchlist_media_type_check
    check (media_type in ('movie', 'tv', 'dorama', 'anime', 'novela'));

alter table public.watch_history drop constraint watch_history_media_type_check;
alter table public.watch_history add constraint watch_history_media_type_check
    check (media_type in ('movie', 'tv', 'dorama', 'anime', 'novela'));

alter table public.blacklist drop constraint blacklist_media_type_check;
alter table public.blacklist add constraint blacklist_media_type_check
    check (media_type in ('movie', 'tv', 'dorama', 'anime', 'novela'));

alter table public.sorteio_history drop constraint sorteio_history_media_type_check;
alter table public.sorteio_history add constraint sorteio_history_media_type_check
    check (media_type in ('movie', 'tv', 'dorama', 'anime', 'novela'));

alter table public.title_shares drop constraint title_shares_media_type_check;
alter table public.title_shares add constraint title_shares_media_type_check
    check (media_type in ('movie', 'tv', 'dorama', 'anime', 'novela'));

alter table public.user_list_items drop constraint user_list_items_media_type_check;
alter table public.user_list_items add constraint user_list_items_media_type_check
    check (media_type in ('movie', 'tv', 'dorama', 'anime', 'novela'));

-- Episódios: só séries (anime e novela são séries)
alter table public.episode_progress drop constraint episode_progress_media_type_check;
alter table public.episode_progress add constraint episode_progress_media_type_check
    check (media_type in ('tv', 'dorama', 'anime', 'novela'));

commit;
