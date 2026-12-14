-- ============================================================
-- 024_cpf_opcional.sql
-- CPF deixa de ser obrigatório: o app funciona sem ele, e exigir dado
-- que não é necessário contraria a LGPD e a regra 5.1.1 da App Store.
-- Nascimento continua obrigatório (18 anos ou mais).
-- Só troca a função; nenhum dado salvo muda.
-- ============================================================

CREATE OR REPLACE FUNCTION save_identity(p_cpf text, p_birth_date date)
RETURNS text AS $$
DECLARE
  v_cpf text := NULLIF(regexp_replace(COALESCE(p_cpf, ''), '\D', '', 'g'), '');
BEGIN
  IF auth.uid() IS NULL THEN RETURN 'not_authenticated'; END IF;
  IF v_cpf IS NOT NULL AND NOT is_valid_cpf(v_cpf) THEN RETURN 'invalid_cpf'; END IF;
  IF p_birth_date IS NULL OR p_birth_date < DATE '1900-01-01' OR p_birth_date > CURRENT_DATE THEN RETURN 'invalid_birth_date'; END IF;
  IF p_birth_date > CURRENT_DATE - INTERVAL '18 years' THEN RETURN 'underage'; END IF;
  IF EXISTS (SELECT 1 FROM profiles_private WHERE id = auth.uid() AND birth_date IS NOT NULL) THEN
    RETURN 'already_saved';
  END IF;

  INSERT INTO profiles_private (id, cpf, birth_date)
  VALUES (auth.uid(), v_cpf, p_birth_date)
  -- Quem já tinha CPF salvo e deixou o campo vazio não perde o dado
  ON CONFLICT (id) DO UPDATE SET cpf = COALESCE(EXCLUDED.cpf, profiles_private.cpf), birth_date = EXCLUDED.birth_date;
  RETURN 'ok';
EXCEPTION WHEN unique_violation THEN
  RETURN 'cpf_in_use';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION save_identity(text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION save_identity(text, date) TO authenticated;
