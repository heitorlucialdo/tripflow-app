import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { onTableWrite } from "../lib/table-writes";
import { useAuth } from "./useAuth";

// Quem a pessoa bloqueou. Bloquear num lugar (grupo, perfil) atualiza os outros sem recarregar.
export function useBlocks() {
  const { user } = useAuth();
  const [blocked, setBlocked] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!user) { setBlocked(new Set()); return; }
    const { data, error } = await supabase.from("user_blocks").select("blocked_id");
    // Sem a lista, mostrar tudo é melhor do que esconder o app inteiro
    if (error) return;
    setBlocked(new Set(data.map(r => r.blocked_id as string)));
  }, [user]);

  useEffect(() => {
    load();
    return onTableWrite(table => { if (table === "user_blocks") load(); });
  }, [load]);

  return blocked;
}
