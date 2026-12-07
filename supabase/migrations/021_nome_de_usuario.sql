-- ============================================================
-- 021_nome_de_usuario.sql
-- Nome de usuário único (@). Opcional no banco: quem já tem conta
-- escolhe o seu quando a tela existir.
-- ============================================================

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS username text;

-- Só minúsculas, para "Ana" e "ana" não serem duas pessoas
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_username_format;
ALTER TABLE profiles ADD CONSTRAINT profiles_username_format
  CHECK (username IS NULL OR username ~ '^[a-z0-9_.]{3,20}$');

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_key ON profiles (username);

-- A política de profiles só mostra quem viaja junto; sem esta função
-- o app não saberia se o nome já é de alguém de fora do grupo.
CREATE OR REPLACE FUNCTION username_available(p_username text)
RETURNS boolean AS $$
  SELECT COALESCE(p_username ~ '^[a-z0-9_.]{3,20}$', false)
     AND NOT EXISTS (SELECT 1 FROM profiles WHERE username = p_username AND id <> auth.uid());
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION username_available(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION username_available(text) TO authenticated;

-- Conta excluída que fica só com o nome nos gastos: libera o @ e não o guarda
CREATE OR REPLACE FUNCTION release_username()
RETURNS trigger AS $$
BEGIN
  NEW.username := NULL;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

REVOKE ALL ON FUNCTION release_username() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_profile_deleted_release_username ON profiles;
CREATE TRIGGER on_profile_deleted_release_username
  BEFORE UPDATE ON profiles
  FOR EACH ROW WHEN (NEW.deleted_at IS NOT NULL)
  EXECUTE FUNCTION release_username();
