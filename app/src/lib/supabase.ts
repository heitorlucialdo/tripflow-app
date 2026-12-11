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

export const supabase = createClient(supabaseUrl, supabaseAnonKey, { global: { fetch: fetchAndNotify } });
