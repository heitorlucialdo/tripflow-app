import { useCallback, useEffect, useRef, useState } from "react";
import { tripEstimate, type TripEstimate } from "../lib/api";
import { supabase } from "../lib/supabase";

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

    // Um roteiro novo mexe em dezenas de linhas de uma vez: espera assentar e pede uma vez só
    let timer = 0;
    const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(reload, 500); };
    let channel = supabase.channel(`estimate:${tripId}:${Math.random().toString(36).slice(2)}`);
    for (const table of TABLES) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table, filter: `trip_id=eq.${tripId}` }, soon);
    }
    channel.subscribe();

    return () => {
      request.current++;
      window.clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [tripId, reload]);

  return { estimate, loading, error, reload };
}
