// Roda database/friends.sql e database/avatars.sql em um Postgres real, descartável (PGlite), com o
// mínimo do schema storage do Supabase, e testa quem vê, envia e apaga cada foto.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const ANA = '00000000-0000-4000-8000-00000000000a';
const BIA = '00000000-0000-4000-8000-00000000000b';
const CAU = '00000000-0000-4000-8000-00000000000c';
const photo = id => `${id}/foto.jpg`;

let db;
const rows = async (sql, params) => (await db.query(sql, params)).rows;
const denied = promise => assert.rejects(promise, /row-level security|permission denied/);

async function as(userId, fn) {
  await db.exec(`SET ROLE ${userId ? 'authenticated' : 'anon'}; SELECT set_config('app.uid', '${userId || ''}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec('RESET ROLE;');
  }
}

const visible = user => as(user, () => rows('SELECT name FROM storage.objects ORDER BY name')).then(list => list.map(o => o.name));
const upload = (user, name, bucket = 'avatars') => as(user, () => rows('INSERT INTO storage.objects (bucket_id, name) VALUES ($1, $2)', [bucket, name]));

before(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.uid', true), '')::uuid $$;
    CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT USAGE ON SCHEMA auth, storage, public TO anon, authenticated;
    GRANT ALL ON storage.objects TO anon, authenticated;
    CREATE TABLE profiles (id uuid PRIMARY KEY, username text UNIQUE NOT NULL, display_name text, avatar_url text);
    ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
    CREATE TABLE watch_history (user_id uuid, tmdb_id int, title text, poster_path text, media_type text, release_year text, genres int[], watched_at timestamptz);
    CREATE TABLE watchlist (user_id uuid, tmdb_id int, title text, poster_path text, media_type text, added_at timestamptz);
    CREATE TABLE user_badges (user_id uuid, badge_name text);
    INSERT INTO profiles VALUES ('${ANA}', 'ana', 'Ana', 'photo:${photo(ANA)}'), ('${BIA}', 'bia', 'Bia', 'photo:${photo(BIA)}'), ('${CAU}', 'cau', NULL, 'photo:${photo(CAU)}');
  `);
  for (const file of ['friends.sql', 'avatars.sql', 'friends.sql', 'avatars.sql']) { // podem rodar de novo sem erro
    await db.exec(readFileSync(new URL(`../../database/${file}`, import.meta.url), 'utf8'));
  }
  // Ana e Bia são amigas; Cau só pediu amizade para a Ana
  await db.exec(`INSERT INTO friendships (requester_id, addressee_id, status) VALUES ('${ANA}', '${BIA}', 'accepted'), ('${CAU}', '${ANA}', 'pending')`);
  for (const id of [ANA, BIA, CAU]) await upload(id, photo(id));
});

after(() => db.close());

test('o bucket é privado, só de JPEG e com limite de tamanho', async () => {
  assert.deepEqual(await rows('SELECT public, file_size_limit::int AS size, allowed_mime_types AS types FROM storage.buckets'), [{ public: false, size: 204800, types: ['image/jpeg'] }]);
});

test('cada um vê a própria foto e a dos amigos aceitos', async () => {
  assert.deepEqual(await visible(ANA), [photo(ANA), photo(BIA)]);
  assert.deepEqual(await visible(BIA), [photo(ANA), photo(BIA)]);
  assert.deepEqual(await visible(CAU), [photo(CAU)], 'pedido pendente não mostra a foto');
  assert.deepEqual(await visible(null), [], 'sem conta não vê nenhuma');
});

test('só envia para a própria pasta e só neste bucket', async () => {
  await denied(upload(ANA, `${BIA}/outra.jpg`));
  await denied(upload(ANA, 'solta.jpg'));
  await denied(upload(ANA, `${ANA}/x.jpg`, 'outro'));
  await denied(upload(null, `${ANA}/x.jpg`));
});

test('só apaga a própria foto', async () => {
  await as(ANA, () => rows('DELETE FROM storage.objects WHERE name = $1', [photo(BIA)]));
  assert.deepEqual(await visible(BIA), [photo(ANA), photo(BIA)]);
  await as(BIA, () => rows('DELETE FROM storage.objects WHERE name = $1', [photo(BIA)]));
  assert.deepEqual(await visible(BIA), [photo(ANA)]);
});

test('lista de amigos: avatar só de quem já aceitou; perfil do amigo leva o avatar', async () => {
  const friends = await as(ANA, () => rows('SELECT username, avatar_url FROM list_friends() ORDER BY username'));
  assert.deepEqual(friends, [{ username: 'bia', avatar_url: `photo:${photo(BIA)}` }, { username: 'cau', avatar_url: null }]);
  const [{ profile }] = await as(ANA, () => rows('SELECT get_friend_profile($1) AS profile', [BIA]));
  assert.equal(profile.avatar_url, `photo:${photo(BIA)}`);
});

test('texto comprido demais não entra', async () => {
  await assert.rejects(rows(`UPDATE profiles SET avatar_url = repeat('x', 301) WHERE id = $1`, [ANA]), /profiles_avatar_url_length/);
});
