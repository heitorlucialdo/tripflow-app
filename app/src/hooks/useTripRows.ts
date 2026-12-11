import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { watchTables } from "../lib/watch-tables";

interface Order {
  column: string;
  ascending?: boolean;
}

// Carrega as linhas de uma tabela da viagem e recarrega a cada mudança, para todo o grupo ver na hora.
export function useTripRows<T>(table: string, tripId: string | null, order: Order[] = []) {
  const [rows, setRows]       = useState<T[]>([]);
  const [loading, setLoading] = useState(Boolean(tripId));
  const [error, setError]     = useState<string | null>(null);
  const request = useRef(0);
  const loaded  = useRef(false);
  const orderKey = JSON.stringify(order);

  const reload = useCallback(async () => {
    if (!tripId) { setRows([]); setLoading(false); return; }
    const id = ++request.current;
    let query = supabase.from(table).select("*").eq("trip_id", tripId);
    for (const o of JSON.parse(orderKey) as Order[]) {
      query = query.order(o.column, { ascending: o.ascending ?? true });
    }
    const { data, error: err } = await query;
    if (id !== request.current) return;
    // Com dados já na tela, uma recarga que falhou (celular voltando do bolso) não derruba a tela
    if (err) { if (!loaded.current) setError("Não foi possível carregar os dados."); }
    else { loaded.current = true; setRows((data ?? []) as T[]); setError(null); }
    setLoading(false);
  }, [table, tripId, orderKey]);

  useEffect(() => {
    loaded.current = false;
    setLoading(Boolean(tripId));
    reload();
    if (!tripId) return;
    const stop = watchTables([table], tripId, reload);
    return () => { request.current++; stop(); };
  }, [table, tripId, reload]);

  return { rows, loading, error, reload };
}
