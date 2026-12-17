import { supabase } from "./supabase";

export type ReportReason = "nudez" | "violencia" | "odio" | "assedio" | "spam" | "outro";

export const REPORT_REASONS: { id: ReportReason; label: string }[] = [
  { id: "nudez",     label: "Nudez ou conteúdo sexual" },
  { id: "violencia", label: "Violência ou ameaça" },
  { id: "odio",      label: "Ódio ou preconceito" },
  { id: "assedio",   label: "Assédio ou bullying" },
  { id: "spam",      label: "Spam ou golpe" },
  { id: "outro",     label: "Outro motivo" },
];

// O que está sendo denunciado. A política do banco confere se a pessoa está na viagem.
export type ReportTarget =
  | { kind: "photo"; tripId: string; photoId: string }
  | { kind: "user"; tripId: string; userId: string }
  | { kind: "ai_message"; tripId: string | null; content: string };

export async function sendReport(target: ReportTarget, reason: ReportReason, details: string): Promise<void> {
  const row = {
    kind: target.kind,
    reason,
    details: details.trim() || null,
    trip_id: target.tripId,
    photo_id: target.kind === "photo" ? target.photoId : null,
    reported_user_id: target.kind === "user" ? target.userId : null,
    // A conversa não fica salva: a equipe só consegue avaliar com o texto junto
    ai_content: target.kind === "ai_message" ? target.content.slice(0, 8000) : null,
  };
  const { error } = await supabase.from("reports").insert(row);
  if (error) throw error;
}

export async function blockUser(userId: string): Promise<void> {
  const { error } = await supabase.from("user_blocks").insert({ blocked_id: userId });
  // Já estava bloqueado: para quem tocou, o resultado é o mesmo
  if (error && error.code !== "23505") throw error;
}

export async function unblockUser(userId: string): Promise<void> {
  const { error } = await supabase.from("user_blocks").delete().eq("blocked_id", userId);
  if (error) throw error;
}
