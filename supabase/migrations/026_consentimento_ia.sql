-- ============================================================
-- 026_consentimento_ia.sql
-- Apple (5.1.2) e Google pedem autorização antes de mandar dados para uma IA
-- de outra empresa. O backend confere esta autorização em toda rota que chama
-- a OpenAI; o app só pergunta.
-- ============================================================

BEGIN;

ALTER TABLE consents DROP CONSTRAINT IF EXISTS consents_kind_check;
ALTER TABLE consents ADD CONSTRAINT consents_kind_check
  CHECK (kind IN ('terms', 'privacy', 'marketing', 'location', 'ai'));

-- Cada decisão vira uma linha nova: o histórico mostra quando autorizou e quando retirou
CREATE OR REPLACE FUNCTION set_ai_consent(p_version text, p_granted boolean)
RETURNS void AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  -- clock_timestamp e não now(): duas decisões na mesma transação teriam o mesmo horário
  INSERT INTO consents (user_id, kind, version, granted, created_at)
  VALUES (auth.uid(), 'ai', p_version, p_granted, clock_timestamp());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION set_ai_consent(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION set_ai_consent(text, boolean) TO authenticated;

COMMIT;
