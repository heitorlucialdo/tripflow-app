import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { LEGAL_VERSION } from "../lib/legal";

export type OnboardingStep = "loading" | "error" | "terms" | "identity" | "done";

// O que falta para a conta poder usar o app: aceite da versão atual e CPF/nascimento.
export function useOnboarding(userId: string | null) {
  // Guarda de quem é o resultado: ao trocar de conta, o "done" da anterior não vale.
  const [result, setResult] = useState<{ userId: string; step: OnboardingStep } | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const [accepted, identity] = await Promise.all([
      supabase.from("consents").select("id").eq("user_id", userId).eq("kind", "terms").eq("version", LEGAL_VERSION).limit(1),
      supabase.from("profiles_private").select("cpf, birth_date").eq("id", userId).maybeSingle(),
    ]);
    const step: OnboardingStep =
      accepted.error || identity.error ? "error"
      : accepted.data.length === 0 ? "terms"
      : !identity.data?.cpf || !identity.data.birth_date ? "identity"
      : "done";
    setResult({ userId, step });
  }, [userId]);

  useEffect(() => { refresh(); }, [refresh]);

  const step: OnboardingStep = result && result.userId === userId ? result.step : "loading";
  return { step, refresh };
}
