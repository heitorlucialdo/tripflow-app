-- ============================================================
-- 019_excluir_conta.sql
-- Excluir a conta apaga os dados pessoais. Fica só o nome, e só se a pessoa
-- aparece em gastos ou acertos, para as contas do grupo continuarem fechando.
-- ============================================================


-- ── 1. Perfil que sobrevive ao login ──────────────────────────
-- A FK apagava o perfil em cascata e esbarrava em expenses.paid_by e
-- trips.created_by (RESTRICT). Quem cuida da limpeza agora é o gatilho abaixo.

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;


-- ── 2. Contatos que autorizaram novidades ─────────────────────
-- Só entra quem tinha a autorização ligada ao excluir a conta.
-- Sem nenhuma política: o app não lê nem grava; só o painel do Supabase.

CREATE TABLE IF NOT EXISTS marketing_contacts (
  email        text        PRIMARY KEY,
  name         text        NOT NULL,
  consented_at timestamptz NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE marketing_contacts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON marketing_contacts FROM anon, authenticated;

-- Quem volta a ter conta e recusa novidades sai também da lista antiga
CREATE OR REPLACE FUNCTION forget_marketing_contact()
RETURNS trigger AS $$
BEGIN
  DELETE FROM marketing_contacts
  WHERE email = (SELECT lower(u.email) FROM auth.users u WHERE u.id = NEW.user_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_marketing_refused ON consents;
CREATE TRIGGER on_marketing_refused
  AFTER INSERT ON consents
  FOR EACH ROW WHEN (NEW.kind = 'marketing' AND NOT NEW.granted)
  EXECUTE FUNCTION forget_marketing_contact();


-- ── 3. Limpeza ────────────────────────────────────────────────
-- Gatilho em auth.users para valer também quando a conta é excluída pelo painel.

CREATE OR REPLACE FUNCTION handle_user_deleted()
RETURNS trigger AS $$
DECLARE
  v_consent consents%ROWTYPE;
  v_trip    record;
  v_next    uuid;
BEGIN
  SELECT * INTO v_consent FROM consents
  WHERE user_id = OLD.id AND kind = 'marketing'
  ORDER BY created_at DESC LIMIT 1;

  IF v_consent.granted AND COALESCE(OLD.email, '') <> '' THEN
    INSERT INTO marketing_contacts (email, name, consented_at)
    SELECT lower(OLD.email), p.name, v_consent.created_at FROM profiles p WHERE p.id = OLD.id
    ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, consented_at = EXCLUDED.consented_at;
  END IF;

  FOR v_trip IN
    SELECT t.id, t.created_by FROM trips t
    WHERE t.created_by = OLD.id OR is_trip_member(t.id, OLD.id)
  LOOP
    SELECT tm.user_id INTO v_next
    FROM trip_members tm JOIN profiles p ON p.id = tm.user_id
    WHERE tm.trip_id = v_trip.id AND tm.user_id <> OLD.id AND p.deleted_at IS NULL
    ORDER BY (tm.role = 'admin') DESC, tm.joined_at
    LIMIT 1;

    IF v_next IS NULL THEN
      DELETE FROM trips WHERE id = v_trip.id;
      CONTINUE;
    END IF;

    -- Se já havia outro admin, v_next é ele e nada muda
    UPDATE trip_members SET role = 'admin' WHERE trip_id = v_trip.id AND user_id = v_next AND role <> 'admin'
      AND NOT EXISTS (
        SELECT 1 FROM trip_members o
        WHERE o.trip_id = v_trip.id AND o.role = 'admin' AND o.user_id <> OLD.id
      );
    IF v_trip.created_by = OLD.id THEN
      UPDATE trips SET created_by = v_next WHERE id = v_trip.id;
    END IF;

    IF EXISTS (SELECT 1 FROM expenses WHERE trip_id = v_trip.id AND (paid_by = OLD.id OR OLD.id = ANY (participants)))
       OR EXISTS (SELECT 1 FROM settlements WHERE trip_id = v_trip.id AND OLD.id IN (from_user, to_user)) THEN
      UPDATE trip_members SET role = 'member' WHERE trip_id = v_trip.id AND user_id = OLD.id;
    ELSE
      DELETE FROM trip_members WHERE trip_id = v_trip.id AND user_id = OLD.id;
    END IF;
  END LOOP;

  DELETE FROM invites          WHERE created_by  = OLD.id;
  DELETE FROM itinerary_votes  WHERE user_id     = OLD.id;
  DELETE FROM locations        WHERE user_id     = OLD.id;
  DELETE FROM photo_likes      WHERE user_id     = OLD.id;
  DELETE FROM photos           WHERE uploader_id = OLD.id;
  DELETE FROM checklist_items  WHERE user_id     = OLD.id;
  DELETE FROM profiles_private WHERE id          = OLD.id;

  IF EXISTS (SELECT 1 FROM expenses WHERE paid_by = OLD.id OR OLD.id = ANY (participants))
     OR EXISTS (SELECT 1 FROM settlements WHERE OLD.id IN (from_user, to_user)) THEN
    UPDATE profiles
    SET email = '', nickname = NULL, avatar_url = NULL, pix_key = NULL, deleted_at = now()
    WHERE id = OLD.id;
  ELSE
    DELETE FROM profiles WHERE id = OLD.id;
  END IF;

  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_deleted ON auth.users;
CREATE TRIGGER on_auth_user_deleted
  BEFORE DELETE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_user_deleted();

CREATE OR REPLACE FUNCTION delete_my_account()
RETURNS void AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION delete_my_account()        FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION handle_user_deleted()      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION forget_marketing_contact() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION delete_my_account() TO authenticated;


-- Viagem apagada: o nome de quem excluiu a conta não tem mais por que ficar guardado
CREATE OR REPLACE FUNCTION forget_deleted_profiles()
RETURNS trigger AS $$
BEGIN
  DELETE FROM profiles p
  WHERE p.deleted_at IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM expenses e WHERE e.paid_by = p.id OR p.id = ANY (e.participants))
    AND NOT EXISTS (SELECT 1 FROM settlements s WHERE p.id IN (s.from_user, s.to_user));
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION forget_deleted_profiles() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_trip_deleted ON trips;
CREATE TRIGGER on_trip_deleted
  AFTER DELETE ON trips
  FOR EACH STATEMENT EXECUTE FUNCTION forget_deleted_profiles();


-- ── 4. Convite não lista quem excluiu a conta ─────────────────

CREATE OR REPLACE FUNCTION invite_preview(p_token uuid)
RETURNS jsonb AS $$
DECLARE
  v_invite invites%ROWTYPE;
  v_trip   trips%ROWTYPE;
BEGIN
  SELECT * INTO v_invite FROM invites WHERE token = p_token;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'invalid_token');
  END IF;
  IF v_invite.expires_at < now() THEN
    RETURN jsonb_build_object('error', 'token_expired');
  END IF;
  IF NOT v_invite.multi_use AND v_invite.used_at IS NOT NULL THEN
    RETURN jsonb_build_object('error', 'token_already_used');
  END IF;

  SELECT * INTO v_trip FROM trips WHERE id = v_invite.trip_id;

  RETURN jsonb_build_object(
    'trip_id',     v_trip.id,
    'name',        v_trip.name,
    'origin',      v_trip.origin,
    'destination', v_trip.destination,
    'start_date',  v_trip.start_date,
    'end_date',    v_trip.end_date,
    'members', (
      SELECT COALESCE(jsonb_agg(COALESCE(NULLIF(p.nickname, ''), split_part(p.name, ' ', 1))), '[]'::jsonb)
      FROM trip_members tm JOIN profiles p ON p.id = tm.user_id
      WHERE tm.trip_id = v_trip.id AND p.deleted_at IS NULL
    )
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;


-- ── 5. Sair do grupo, tirar o voto e parar de compartilhar a localização
--       somem na hora para todos (mesmo motivo da 017) ──────────

ALTER TABLE trip_members    REPLICA IDENTITY FULL;
ALTER TABLE itinerary_votes REPLICA IDENTITY FULL;
ALTER TABLE locations       REPLICA IDENTITY FULL;
