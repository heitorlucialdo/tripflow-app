import { useCallback, useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { isAuthRetryableFetchError, type User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { readPendingInvite } from "../lib/trip-context";
import { siteUrl } from "../lib/site-url";
import { signInWithGoogleNative } from "../lib/native-auth";

export function useAuth() {
  const [user, setUser]       = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Há uma sessão salva no aparelho, mas não deu para renovar por falta de internet
  const [unreachable, setUnreachable] = useState(false);

  // Sem internet a pessoa continua logada: só a resposta do servidor derruba a sessão
  const loadUser = useCallback(async () => {
    const saved = await supabase.auth.getSession();
    if (!saved.data.session) {
      setUnreachable(isAuthRetryableFetchError(saved.error));
      setUser(null);
    } else {
      const { data, error } = await supabase.auth.getUser();
      setUnreachable(false);
      setUser(data.user ?? (isAuthRetryableFetchError(error) ? saved.data.session.user : null));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session) setUnreachable(false);
    });

    return () => subscription.unsubscribe();
  }, [loadUser]);

  async function signInWithGoogle() {
    if (Capacitor.isNativePlatform()) {
      await signInWithGoogleNative();
      return;
    }
    await supabase.auth.signInWithOAuth({
      provider: "google",
      // Sem isso o Google entra direto na última conta e "Trocar de conta" não troca nada
      options: { redirectTo: window.location.origin, queryParams: { prompt: "select_account" } },
    });
  }

  async function signInWithEmail(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async function signUpWithEmail(email: string, password: string, name: string): Promise<"created" | "exists"> {
    // O link de confirmação abre em outra aba, sem o sessionStorage: o convite precisa ir na URL
    const invite = readPendingInvite();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: siteUrl(invite ? `/convite/${invite}` : ""),
      },
    });
    if (error) throw error;
    // E-mail já cadastrado: o Supabase responde como sucesso, mas sem identidades e sem enviar nada
    return data.user?.identities?.length === 0 ? "exists" : "created";
  }

  async function sendOtp(email: string) {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    });
    if (error) throw error;
  }

  async function verifyOtp(email: string, token: string) {
    const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error) throw error;
  }

  async function updatePassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  return { user, loading, unreachable, signInWithGoogle, signInWithEmail, signUpWithEmail, sendOtp, verifyOtp, updatePassword, signOut };
}
