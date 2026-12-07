import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { imageToDataUrl } from "../lib/media";
import { useAuth } from "./useAuth";
import { useTripRows } from "./useTripRows";

export const PHOTO_BUCKET = "trip-photos";
const URL_TTL_S = 3600;

export interface TripPhoto {
  id: string;
  trip_id: string;
  uploader_id: string;
  storage_path: string;
  caption: string | null;
  taken_at: string;
}

export function useTripPhotos(tripId: string) {
  const { user } = useAuth();
  const { rows, loading, error, reload } = useTripRows<TripPhoto>("photos", tripId, [{ column: "taken_at", ascending: false }]);
  const [urls, setUrls] = useState<Record<string, string>>({});

  // O bucket é privado: cada foto abre por um link que vence em 1 h
  useEffect(() => {
    const missing = rows.map(r => r.storage_path).filter(p => !urls[p]);
    if (!missing.length) return;
    let cancelled = false;
    supabase.storage.from(PHOTO_BUCKET).createSignedUrls(missing, URL_TTL_S).then(({ data }) => {
      const signed: Record<string, string> = {};
      for (const d of data ?? []) if (d.path && d.signedUrl) signed[d.path] = d.signedUrl;
      if (cancelled || !Object.keys(signed).length) return;
      setUrls(prev => ({ ...prev, ...signed }));
    });
    return () => { cancelled = true; };
  }, [rows, urls]);

  useEffect(() => {
    const renew = setInterval(() => setUrls({}), (URL_TTL_S - 300) * 1000);
    return () => clearInterval(renew);
  }, []);

  const addPhoto = useCallback(async (file: File, caption: string) => {
    if (!user) throw new Error("Entre na sua conta para enviar fotos.");
    // Redesenhar a imagem também apaga a localização que o celular grava dentro do arquivo
    const blob = await (await fetch(await imageToDataUrl(file))).blob();
    const path = `${tripId}/${user.id}/${crypto.randomUUID()}.jpg`;
    const bucket = supabase.storage.from(PHOTO_BUCKET);
    const { error: upErr } = await bucket.upload(path, blob, { contentType: "image/jpeg" });
    if (upErr) throw new Error("Não foi possível enviar a foto.");
    const { error: rowErr } = await supabase.from("photos").insert({
      trip_id: tripId, uploader_id: user.id, storage_path: path, caption: caption.trim() || null,
    });
    if (rowErr) {
      await bucket.remove([path]);
      throw new Error("Não foi possível salvar a foto.");
    }
    await reload();
  }, [tripId, user, reload]);

  const deletePhoto = useCallback(async (photo: TripPhoto) => {
    const { error: fileErr } = await supabase.storage.from(PHOTO_BUCKET).remove([photo.storage_path]);
    if (fileErr) throw new Error("Não foi possível excluir a foto.");
    const { error: rowErr } = await supabase.from("photos").delete().eq("id", photo.id);
    if (rowErr) throw new Error("Não foi possível excluir a foto.");
    await reload();
  }, [reload]);

  return { photos: rows, urls, loading, error, me: user?.id ?? null, addPhoto, deletePhoto };
}
