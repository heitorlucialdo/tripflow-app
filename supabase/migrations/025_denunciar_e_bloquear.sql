-- ============================================================
-- 025_denunciar_e_bloquear.sql
-- Apple (1.2) e Google Play exigem denunciar conteúdo de usuários e respostas
-- da IA, e bloquear quem incomoda. Bloquear esconde as fotos da pessoa só
-- para quem bloqueou (filtro no app); ninguém sai da viagem por isso.
-- As denúncias são lidas pela equipe no painel do Supabase.
-- ============================================================

BEGIN;

-- ── 1. Denúncias ──────────────────────────────────────────────
-- Referências em auth.users com SET NULL: a denúncia continua de pé quando a
-- conta de quem denunciou, a foto ou a viagem deixam de existir.
-- Sem CHECK amarrando kind aos campos: o SET NULL de uma foto apagada violaria
-- a regra e travaria a exclusão. A coerência é cobrada na política de INSERT.
CREATE TABLE IF NOT EXISTS reports (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id      uuid        DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  kind             text        NOT NULL CHECK (kind IN ('photo', 'user', 'ai_message')),
  trip_id          uuid        REFERENCES trips(id) ON DELETE SET NULL,
  photo_id         uuid        REFERENCES photos(id) ON DELETE SET NULL,
  reported_user_id uuid        REFERENCES auth.users(id) ON DELETE SET NULL,
  -- A conversa com a IA não fica salva: o texto denunciado vem junto
  ai_content       text        CHECK (char_length(ai_content) <= 8000),
  reason           text        NOT NULL CHECK (reason IN ('nudez', 'violencia', 'odio', 'assedio', 'spam', 'outro')),
  details          text        CHECK (char_length(details) <= 1000),
  status           text        NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'resolvida')),
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS reports_status_idx ON reports (status, created_at DESC);

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reports_select_own" ON reports;
CREATE POLICY "reports_select_own" ON reports
  FOR SELECT TO authenticated USING (reporter_id = auth.uid());

-- Só denuncia o que consegue ver: foto ou pessoa de uma viagem em que está
DROP POLICY IF EXISTS "reports_insert_own" ON reports;
CREATE POLICY "reports_insert_own" ON reports
  FOR INSERT TO authenticated WITH CHECK (
    reporter_id = auth.uid()
    AND status = 'aberta'
    AND (
      (kind = 'photo'
        AND trip_id IS NOT NULL AND is_trip_member(trip_id)
        AND EXISTS (SELECT 1 FROM photos p WHERE p.id = photo_id AND p.trip_id = reports.trip_id))
      OR (kind = 'user'
        AND reported_user_id IS NOT NULL AND reported_user_id <> auth.uid()
        AND trip_id IS NOT NULL AND is_trip_member(trip_id) AND is_trip_member(trip_id, reported_user_id))
      OR (kind = 'ai_message'
        AND ai_content IS NOT NULL
        AND (trip_id IS NULL OR is_trip_member(trip_id)))
    )
  );

-- Sem UPDATE nem DELETE para usuários: só a equipe muda a situação, pelo painel.

-- ── 2. Bloqueios ──────────────────────────────────────────────
-- CASCADE em auth.users: excluir a conta apaga os bloqueios feitos e recebidos.
CREATE TABLE IF NOT EXISTS user_blocks (
  blocker_id uuid        NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

ALTER TABLE user_blocks ENABLE ROW LEVEL SECURITY;

-- Quem foi bloqueado não enxerga a linha: o bloqueio é silencioso
DROP POLICY IF EXISTS "user_blocks_select_own" ON user_blocks;
CREATE POLICY "user_blocks_select_own" ON user_blocks
  FOR SELECT TO authenticated USING (blocker_id = auth.uid());

DROP POLICY IF EXISTS "user_blocks_insert_own" ON user_blocks;
CREATE POLICY "user_blocks_insert_own" ON user_blocks
  FOR INSERT TO authenticated WITH CHECK (blocker_id = auth.uid());

DROP POLICY IF EXISTS "user_blocks_delete_own" ON user_blocks;
CREATE POLICY "user_blocks_delete_own" ON user_blocks
  FOR DELETE TO authenticated USING (blocker_id = auth.uid());

COMMIT;
