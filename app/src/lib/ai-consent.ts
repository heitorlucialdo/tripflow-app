import { LEGAL_VERSION } from "./legal";
import { supabase } from "./supabase";

// A pergunta aparece na hora em que a pessoa usa a IA pela primeira vez, não no cadastro:
// assim ela sabe exatamente para que está autorizando. O backend confere de novo.

export class AiConsentDeclined extends Error {
  constructor() {
    super("Você não autorizou a IA. Dá para autorizar em Meu Perfil, aba Conta.");
  }
}

type Listener = () => void;

let granted: boolean | null = null;
// Vários pedidos podem esperar a mesma resposta: uma pergunta só, todos seguem juntos
const waiting: ((ok: boolean) => void)[] = [];
const listeners = new Set<Listener>();
const emit = () => listeners.forEach(l => l());

// Outra conta no mesmo aparelho não herda a decisão
supabase.auth.onAuthStateChange(() => { granted = null; });

export function subscribeAiConsent(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const isAskingAiConsent = () => waiting.length > 0;

export async function loadAiConsent(): Promise<boolean> {
  if (granted !== null) return granted;
  const { data, error } = await supabase.from("consents").select("granted")
    .eq("kind", "ai").order("created_at", { ascending: false }).limit(1);
  if (error) throw new Error("Não foi possível conferir a autorização da IA. Confira a internet e tente de novo.");
  granted = data[0]?.granted === true;
  return granted;
}

export async function setAiConsent(value: boolean): Promise<void> {
  const { error } = await supabase.rpc("set_ai_consent", { p_version: LEGAL_VERSION, p_granted: value });
  if (error) throw error;
  granted = value;
  emit();
}

// Chamada antes de cada pedido que vai para a OpenAI
export async function ensureAiConsent(): Promise<void> {
  if (await loadAiConsent()) return;
  const ok = await new Promise<boolean>(resolve => { waiting.push(resolve); emit(); });
  if (!ok) throw new AiConsentDeclined();
}

// Respondido pela tela de pergunta
export async function answerAiConsent(ok: boolean): Promise<void> {
  if (ok) await setAiConsent(true);
  const resolvers = waiting.splice(0);
  emit();
  resolvers.forEach(r => r(ok));
}
