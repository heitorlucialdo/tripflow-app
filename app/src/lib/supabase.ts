import { Capacitor } from "@capacitor/core";
import { createClient } from "@supabase/supabase-js";
import { notifyTableWrite } from "./table-writes";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY não configuradas");
}

// Toda gravação avisa quem está mostrando aquela tabela, sem depender do tempo real
const fetchAndNotify: typeof fetch = async (input, init) => {
  const res = await fetch(input, init);
  if (res.ok && init?.method && !["GET", "HEAD"].includes(init.method)) {
    const url = input instanceof Request ? input.url : String(input);
    const table = /\/rest\/v1\/([a-z_]+)(?:\?|$)/.exec(url)?.[1];
    if (table) notifyTableWrite(table);
  }
  return res;
};

// No app instalado o login volta por br.com.zordia.tripflow://, que outro app poderia registrar também:
// com PKCE o endereço só traz um código que não serve sem o segredo guardado neste aparelho.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: fetchAndNotify },
  auth: { flowType: Capacitor.isNativePlatform() ? "pkce" : "implicit" },
});
