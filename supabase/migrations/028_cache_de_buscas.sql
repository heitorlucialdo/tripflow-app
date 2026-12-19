-- Cache das buscas pagas (lugares e passagens na SerpApi), compartilhado entre todas as instâncias
-- do servidor. Sem ele o cache ficava na memória de cada instância da Vercel e sumia a toda hora,
-- então a mesma busca da mesma cidade era paga de novo.
--
-- Só o servidor usa: ele conecta como postgres pelo Prisma. RLS ligado e nenhuma política,
-- e sem permissão para anon e authenticated, para o app não ler nem escrever direto.
BEGIN;

CREATE TABLE public.search_cache (
  key        text        PRIMARY KEY,
  value      text        NOT NULL,
  expires_at timestamptz NOT NULL,
  CONSTRAINT search_cache_key_size   CHECK (length(key) <= 500),
  CONSTRAINT search_cache_value_size CHECK (length(value) <= 500000)
);

CREATE INDEX search_cache_expires_at_idx ON public.search_cache (expires_at);

ALTER TABLE public.search_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.search_cache FROM anon, authenticated;

COMMIT;
