import { useCallback, useEffect, useRef, useState } from "react";
import { watchTables } from "../lib/watch-tables";

interface Calc<T> {
  load: (tripId: string) => Promise<T>;
  tables: string[];
  wait: number;
  failed: string;
}

// A conta é do backend; aqui só pede de novo quando o grupo muda algo nessas tabelas.
// `calc` precisa ser uma constante do módulo, senão a conta recarrega a cada renderização.
export function useTripCalc<T>(tripId: string, calc: Calc<T>) {
  const [data, setData]       = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);
  const request = useRef(0);

  const reload = useCallback(async () => {
    const id = ++request.current;
    try {
      const result = await calc.load(tripId);
      if (id !== request.current) return;
      setData(result);
      setError(null);
    } catch {
      if (id === request.current) setError(calc.failed);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [tripId, calc]);

  useEffect(() => {
    setData(null);
    setLoading(true);
    reload();

    const stop = watchTables(calc.tables, tripId, reload, calc.wait);
    return () => { request.current++; stop(); };
  }, [tripId, calc, reload]);

  return { data, loading, error, reload };
}
