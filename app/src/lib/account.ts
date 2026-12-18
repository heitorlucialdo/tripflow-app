import { supabase } from "./supabase";
import { PHOTO_BUCKET } from "../hooks/useTripPhotos";

const BATCH = 200;

// O banco não consegue apagar arquivos: eles saem por aqui, antes da conta,
// enquanto a pessoa ainda tem permissão.
async function removePhotos(column: "uploader_id" | "trip_id", value: string): Promise<void> {
  for (;;) {
    const { data, error } = await supabase.from("photos").select("id, storage_path").eq(column, value).limit(BATCH);
    if (error) throw error;
    if (data.length === 0) return;
    const { error: fileErr } = await supabase.storage.from(PHOTO_BUCKET).remove(data.map(p => p.storage_path as string));
    if (fileErr) throw fileErr;
    const { data: gone, error: rowErr } = await supabase.from("photos").delete().in("id", data.map(p => p.id as string)).select("id");
    if (rowErr) throw rowErr;
    // Sem permissão o RLS não dá erro, só não apaga: sair evita repetir para sempre
    if (gone.length === 0) throw new Error("photos");
  }
}

interface MemberRow {
  trip_id: string;
  user_id: string;
  profiles: { deleted_at: string | null } | null;
}

export async function deleteAccount(userId: string): Promise<void> {
  const { data, error } = await supabase.from("trip_members").select("trip_id, user_id, profiles(deleted_at)");
  if (error) throw error;
  const rows = data as unknown as MemberRow[];
  const shared = new Set(rows.filter(r => r.user_id !== userId && !r.profiles?.deleted_at).map(r => r.trip_id));
  // Viagem sem mais ninguém é apagada junto com a conta, então saem as fotos de todos
  const alone = rows.filter(r => r.user_id === userId && !shared.has(r.trip_id)).map(r => r.trip_id);

  await removePhotos("uploader_id", userId);
  for (const tripId of alone) await removePhotos("trip_id", tripId);

  const avatars = supabase.storage.from("avatars");
  const { data: files, error: listErr } = await avatars.list(userId);
  if (listErr) throw listErr;
  if (files.length > 0) {
    const { error: avatarErr } = await avatars.remove(files.map(f => `${userId}/${f.name}`));
    if (avatarErr) throw avatarErr;
  }

  const { error: rpcErr } = await supabase.rpc("delete_my_account");
  if (rpcErr) throw rpcErr;
  // A conta já não existe no servidor: só limpa a sessão deste aparelho
  await supabase.auth.signOut({ scope: "local" });
}

export async function exportMyData(userId: string): Promise<void> {
  const results = await Promise.all([
    supabase.from("profiles").select("id, name, nickname, avatar_url, pix_key, username, created_at, updated_at").eq("id", userId),
    supabase.from("profiles_private").select("*").eq("id", userId),
    supabase.from("consents").select("kind, version, granted, created_at").eq("user_id", userId).order("created_at"),
    supabase.from("trip_members").select("role, joined_at, trips(name, origin, destination, start_date, end_date)").eq("user_id", userId),
    supabase.from("expenses").select("*").or(`paid_by.eq.${userId},participants.cs.{${userId}}`),
    supabase.from("settlements").select("*").or(`from_user.eq.${userId},to_user.eq.${userId}`),
    supabase.from("itinerary_votes").select("*").eq("user_id", userId),
    supabase.from("photos").select("trip_id, caption, taken_at, storage_path").eq("uploader_id", userId),
  ]);
  if (results.some(r => r.error)) throw new Error("export");
  const [perfil, dados_privados, aceites, viagens, gastos, acertos, votos, fotos] = results.map(r => r.data);
  // O e-mail não é lido de profiles (a coluna fica fora da API); o da conta vem do login
  const email = (await supabase.auth.getUser()).data.user?.email ?? null;

  const blob = new Blob(
    [JSON.stringify({ gerado_em: new Date().toISOString(), email, perfil, dados_privados, aceites, viagens, gastos, acertos, votos, fotos }, null, 2)],
    { type: "application/json" },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "meus-dados-tripflow.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
