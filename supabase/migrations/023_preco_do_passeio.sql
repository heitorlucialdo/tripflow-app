-- ============================================================
-- 023_preco_do_passeio.sql
-- Preço por pessoa gravado em cada passeio. Vazio = o app usa a
-- média do nível de custo. As políticas de itinerary_items já
-- valem para a coluna nova: só quem é da viagem lê e altera.
-- ============================================================

ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS price_per_person numeric(10,2);

ALTER TABLE itinerary_items DROP CONSTRAINT IF EXISTS itinerary_price_range;
ALTER TABLE itinerary_items ADD CONSTRAINT itinerary_price_range
  CHECK (price_per_person IS NULL OR price_per_person BETWEEN 0 AND 100000);
