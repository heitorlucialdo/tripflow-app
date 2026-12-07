-- ============================================================
-- 018_lgpd_aceite_e_identidade.sql
-- Registro de aceite (termos, privacidade, novidades) e CPF/nascimento
-- obrigatórios, gravados só por função para ninguém pular a validação.
-- ============================================================


-- ── 1. Histórico de consentimentos ────────────────────────────
-- Só cresce: mudar de ideia gera linha nova, nunca altera a antiga.
-- Sem FK para profiles de propósito: é a prova do aceite e não pode
-- sumir em cascata junto com a conta.

CREATE TABLE IF NOT EXISTS consents (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL,
  kind       text        NOT NULL CHECK (kind IN ('terms', 'privacy', 'marketing')),
  version    text        NOT NULL CHECK (version ~ '^\d{4}-\d{2}-\d{2}(\.\d+)?$'),
  granted    boolean     NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS consents_user_kind_idx ON consents (user_id, kind, created_at DESC);

ALTER TABLE consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "consents_select_own" ON consents;
CREATE POLICY "consents_select_own" ON consents
  FOR SELECT USING (auth.uid() = user_id);

REVOKE ALL ON consents FROM anon, authenticated;
GRANT SELECT ON consents TO authenticated;


-- ── 2. Nascimento e CPF ───────────────────────────────────────

ALTER TABLE profiles_private ADD COLUMN IF NOT EXISTS birth_date date;

CREATE OR REPLACE FUNCTION is_valid_cpf(p_cpf text)
RETURNS boolean AS $$
DECLARE
  v_sum int;
BEGIN
  IF p_cpf !~ '^\d{11}$' OR p_cpf ~ '^(\d)\1{10}$' THEN RETURN false; END IF;
  FOR len IN 9..10 LOOP
    v_sum := 0;
    FOR i IN 1..len LOOP
      v_sum := v_sum + substr(p_cpf, i, 1)::int * (len + 2 - i);
    END LOOP;
    IF (v_sum * 10) % 11 % 10 <> substr(p_cpf, len + 1, 1)::int THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
END;
$$ LANGUAGE plpgsql IMMUTABLE STRICT SET search_path = public;

ALTER TABLE profiles_private DROP CONSTRAINT IF EXISTS profiles_private_cpf_valid;
ALTER TABLE profiles_private ADD CONSTRAINT profiles_private_cpf_valid CHECK (cpf IS NULL OR is_valid_cpf(cpf));

CREATE UNIQUE INDEX IF NOT EXISTS profiles_private_cpf_key ON profiles_private (cpf);

-- O app só grava telefone e contato de emergência direto; CPF e nascimento, só por save_identity.
REVOKE ALL ON profiles_private FROM anon, authenticated;
GRANT SELECT ON profiles_private TO authenticated;
GRANT INSERT (id, phone, emergency_email), UPDATE (id, phone, emergency_email) ON profiles_private TO authenticated;


-- ── 3. Funções chamadas pelo app ──────────────────────────────

CREATE OR REPLACE FUNCTION accept_terms(p_version text, p_marketing boolean)
RETURNS void AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  INSERT INTO consents (user_id, kind, version, granted) VALUES
    (auth.uid(), 'terms',     p_version, true),
    (auth.uid(), 'privacy',   p_version, true),
    (auth.uid(), 'marketing', p_version, COALESCE(p_marketing, false));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION set_marketing_consent(p_version text, p_granted boolean)
RETURNS void AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  INSERT INTO consents (user_id, kind, version, granted)
  VALUES (auth.uid(), 'marketing', p_version, p_granted);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Devolve 'ok' ou o motivo da recusa. Depois de salvo, não muda mais pelo app.
CREATE OR REPLACE FUNCTION save_identity(p_cpf text, p_birth_date date)
RETURNS text AS $$
DECLARE
  v_cpf text := regexp_replace(COALESCE(p_cpf, ''), '\D', '', 'g');
BEGIN
  IF auth.uid() IS NULL THEN RETURN 'not_authenticated'; END IF;
  IF NOT is_valid_cpf(v_cpf) THEN RETURN 'invalid_cpf'; END IF;
  IF p_birth_date IS NULL OR p_birth_date < DATE '1900-01-01' OR p_birth_date > CURRENT_DATE THEN RETURN 'invalid_birth_date'; END IF;
  IF p_birth_date > CURRENT_DATE - INTERVAL '18 years' THEN RETURN 'underage'; END IF;
  IF EXISTS (SELECT 1 FROM profiles_private WHERE id = auth.uid() AND cpf IS NOT NULL AND birth_date IS NOT NULL) THEN
    RETURN 'already_saved';
  END IF;

  INSERT INTO profiles_private (id, cpf, birth_date)
  VALUES (auth.uid(), v_cpf, p_birth_date)
  ON CONFLICT (id) DO UPDATE SET cpf = EXCLUDED.cpf, birth_date = EXCLUDED.birth_date;
  RETURN 'ok';
EXCEPTION WHEN unique_violation THEN
  RETURN 'cpf_in_use';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION accept_terms(text, boolean)          FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION set_marketing_consent(text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION save_identity(text, date)            FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION accept_terms(text, boolean)          TO authenticated;
GRANT EXECUTE ON FUNCTION set_marketing_consent(text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION save_identity(text, date)            TO authenticated;
