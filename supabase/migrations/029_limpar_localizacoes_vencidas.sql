-- Apaga sozinho a posição de quem fechou o app sem parar de compartilhar, assim que o prazo
-- escolhido (no máximo 24 h) acaba. Antes ela ficava guardada para sempre: nada chamava a limpeza.
--
-- Só apaga depois do prazo, e não por estar parada: ao reabrir o app, ele retoma o
-- compartilhamento lendo a própria linha enquanto o prazo vale.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE OR REPLACE FUNCTION public.delete_stale_locations()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM locations WHERE share_until < now();
$$;

-- Era chamável pelo app por qualquer um; agora só o agendador do banco
REVOKE ALL ON FUNCTION public.delete_stale_locations() FROM PUBLIC, anon, authenticated;

-- A cada 15 minutos. Chamar de novo com o mesmo nome só atualiza o agendamento.
SELECT cron.schedule('apagar-localizacoes-vencidas', '*/15 * * * *', 'SELECT public.delete_stale_locations()');

COMMIT;
