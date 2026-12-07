-- ============================================================
-- 020_consentimento_localizacao.sql
-- Autorização própria para compartilhar a localização com o grupo,
-- separada dos termos. Sem ela o banco recusa qualquer posição.
-- ============================================================

ALTER TABLE consents DROP CONSTRAINT IF EXISTS consents_kind_check;
ALTER TABLE consents ADD CONSTRAINT consents_kind_check
  CHECK (kind IN ('terms', 'privacy', 'marketing', 'location'));

-- Vale a decisão mais recente
CREATE OR REPLACE FUNCTION has_location_consent()
RETURNS boolean AS $$
  SELECT COALESCE((
    SELECT granted FROM consents
    WHERE user_id = auth.uid() AND kind = 'location'
    ORDER BY created_at DESC LIMIT 1
  ), false);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Retirar a autorização apaga na hora a posição de todas as viagens
CREATE OR REPLACE FUNCTION set_location_consent(p_version text, p_granted boolean)
RETURNS void AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  INSERT INTO consents (user_id, kind, version, granted)
  VALUES (auth.uid(), 'location', p_version, p_granted);
  IF NOT p_granted THEN
    DELETE FROM locations WHERE user_id = auth.uid();
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION has_location_consent()              FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION set_location_consent(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION has_location_consent()              TO authenticated;
GRANT EXECUTE ON FUNCTION set_location_consent(text, boolean) TO authenticated;

DROP POLICY IF EXISTS "locations_insert" ON locations;
CREATE POLICY "locations_insert" ON locations
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = user_id
    AND is_trip_member(trip_id)
    AND share_until <= now() + interval '24 hours'
    AND has_location_consent()
  );

DROP POLICY IF EXISTS "locations_update" ON locations;
CREATE POLICY "locations_update" ON locations
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND is_trip_member(trip_id)
    AND share_until <= now() + interval '24 hours'
    AND has_location_consent()
  );
