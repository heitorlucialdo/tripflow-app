-- Políticas criadas fora das migrations deixavam qualquer conta logada ler o
-- e-mail e a chave Pix de todos os usuários. Continuam valendo profiles_select_own
-- e profiles_select_trip_members: cada um vê a si mesmo e quem viaja junto.

BEGIN;

DROP POLICY IF EXISTS "authenticated_read_profiles" ON profiles;

-- Estava com CHECK (true); o perfil nasce pelo trigger handle_new_user
DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
CREATE POLICY "profiles_insert_own" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Duplicadas de profiles_select_own, profiles_update_own e avatars_insert_own
DROP POLICY IF EXISTS "users_read_own_profile"   ON profiles;
DROP POLICY IF EXISTS "users_update_own_profile" ON profiles;
DROP POLICY IF EXISTS "avatars_upload_own"       ON storage.objects;

COMMIT;
