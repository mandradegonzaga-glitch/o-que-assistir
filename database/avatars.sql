-- ================================================
-- AVATAR: FOTO PRÓPRIA OU DESENHO MONTADO
-- Rodar uma vez no SQL Editor do Supabase, depois de friends.sql. Pode repetir sem erro.
--
-- profiles.avatar_url guarda a escolha (formato em src/domain/avatar.js). A foto fica no bucket
-- privado "avatars", numa pasta com o id da pessoa: só ela e os amigos aceitos conseguem baixar.
-- ================================================

ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_avatar_url_length;
ALTER TABLE profiles ADD CONSTRAINT profiles_avatar_url_length CHECK (length(avatar_url) <= 300);

-- O app já envia a foto cortada em 320 px (uns 30 KB); o limite segura quem tentar por fora
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', FALSE, 204800, ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE
    SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Ver a própria foto e a dos amigos" ON storage.objects;
CREATE POLICY "Ver a própria foto e a dos amigos" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'avatars'
        AND (
            (storage.foldername(name))[1] = (SELECT auth.uid())::text
            OR EXISTS (
                SELECT 1 FROM public.friendships f
                WHERE f.status = 'accepted'
                  AND (SELECT auth.uid()) IN (f.requester_id, f.addressee_id)
                  AND (storage.foldername(objects.name))[1] IN (f.requester_id::text, f.addressee_id::text)
            )
        )
    );

DROP POLICY IF EXISTS "Enviar a própria foto" ON storage.objects;
CREATE POLICY "Enviar a própria foto" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "Apagar a própria foto" ON storage.objects;
CREATE POLICY "Apagar a própria foto" ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
