import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Capacitor } from "@capacitor/core";
import { supabase } from "./supabase";

// Precisa estar em Authentication > URL Configuration > Redirect URLs no Supabase,
// e o esquema é o mesmo registrado no Info.plist (iOS) e no AndroidManifest.xml (Android).
const NATIVE_AUTH_CALLBACK = "br.com.zordia.tripflow://login";

// O Google recusa login dentro do WebView do app ("disallowed_useragent"):
// a tela de login abre no navegador do sistema e volta para o app pelo esquema próprio.
export async function signInWithGoogleNative(): Promise<void> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: NATIVE_AUTH_CALLBACK,
      skipBrowserRedirect: true,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) throw error;
  await Browser.open({ url: data.url, presentationStyle: "popover" });
}

export function listenForNativeAuth(): void {
  if (!Capacitor.isNativePlatform()) return;

  App.addListener("appUrlOpen", async ({ url }) => {
    if (!url.startsWith(NATIVE_AUTH_CALLBACK)) return;
    await Browser.close().catch(() => undefined);

    // Sem código é porque a pessoa cancelou no Google: fica na tela de login.
    const code = new URL(url).searchParams.get("code");
    if (!code) return;

    // O onAuthStateChange do useAuth recebe a sessão e leva para dentro do app.
    await supabase.auth.exchangeCodeForSession(code);
  });
}
