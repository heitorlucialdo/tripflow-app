import { useCallback, useEffect, useRef, useState } from "react";
import { tripEstimate, type TripEstimate } from "../lib/api";
import { watchTables } from "../lib/watch-tables";

const TABLES = ["itinerary_items", "itinerary_votes", "budget_items", "trip_members"];

// O cálculo é do backend; aqui só pede de novo quando o grupo muda passeio, voto ou custo
export function useTripEstimate(tripId: string) {
  const [estimate, setEstimate] = useState<TripEstimate | null>(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState<string | null>(null);
  const request = useRef(0);

  const reload = useCallback(async () => {
    const id = ++request.current;
    try {
      const data = await tripEstimate(tripId);
      if (id !== request.current) return;
      setEstimate(data);
      setError(null);
    } catch {
      if (id === request.current) setError("Não consegui calcular a estimativa agora.");
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    setEstimate(null);
    setLoading(true);
    reload();

    const stop = watchTables(TABLES, tripId, reload, 500);
    return () => { request.current++; stop(); };
  }, [tripId, reload]);

  return { estimate, loading, error, reload };
}
