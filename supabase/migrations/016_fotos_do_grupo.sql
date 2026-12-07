-- Galeria da viagem: arquivos num bucket privado, abertos por link temporário.
-- Caminho: {trip_id}/{uploader_id}/{uuid}.jpg
-- Compara como texto: um cast para uuid quebraria com arquivos de outros buckets.

BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('trip-photos', 'trip-photos', false, 5242880, ARRAY['image/jpeg'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "trip_photos_select" ON storage.objects;
CREATE POLICY "trip_photos_select" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'trip-photos'
    AND (storage.foldername(name))[1] IN (
      SELECT tm.trip_id::text FROM public.trip_members tm WHERE tm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "trip_photos_insert" ON storage.objects;
CREATE POLICY "trip_photos_insert" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'trip-photos'
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND (storage.foldername(name))[1] IN (
      SELECT tm.trip_id::text FROM public.trip_members tm WHERE tm.user_id = auth.uid()
    )
  );

-- Igual à tabela photos: quem enviou ou o admin da viagem
DROP POLICY IF EXISTS "trip_photos_delete" ON storage.objects;
CREATE POLICY "trip_photos_delete" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'trip-photos'
    AND (
      (storage.foldername(name))[2] = auth.uid()::text
      OR (storage.foldername(name))[1] IN (
        SELECT tm.trip_id::text FROM public.trip_members tm WHERE tm.user_id = auth.uid() AND tm.role = 'admin'
      )
    )
  );

-- Sem isso o aviso de exclusão não traz trip_id e o filtro do app o descarta
ALTER TABLE photos REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'photos'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.photos;
  END IF;
END $$;

COMMIT;
