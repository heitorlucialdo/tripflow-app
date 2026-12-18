-- ============================================================
-- 027_esconder_email_e_limitar_avatares.sql
-- Achados da revisão de segurança de 17/12/2026.
--
-- 1. profiles é visível para todos os membros das viagens da pessoa (nome, foto,
--    apelido e Pix, que o acerto de contas usa). O e-mail vinha junto: quem entrasse
--    por um link de convite via o e-mail de todo o grupo. O app não precisa dele
--    (o e-mail da própria pessoa vem do login), então a coluna sai da API.
--    O backend usa o Prisma, que entra como postgres, e não é afetado.
-- 2. O bucket de avatares é público e aceitava qualquer arquivo de qualquer tamanho:
--    dava para hospedar HTML ou arquivos grandes no endereço do projeto.
-- ============================================================

BEGIN;

-- RLS escolhe linhas, não colunas: para esconder uma coluna, a permissão vira por coluna
REVOKE SELECT ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, name, avatar_url, nickname, pix_key, username, deleted_at, created_at, updated_at)
  ON public.profiles TO authenticated;

-- Foto de celular sem redução passa de 3 MB; 5 MB é o mesmo teto das fotos da viagem
UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'avatars';

COMMIT;
