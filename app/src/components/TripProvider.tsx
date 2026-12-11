import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "../lib/supabase";
import { watchTables } from "../lib/watch-tables";
import { useAuth } from "../hooks/useAuth";
import { TripContext, TRIP_COLUMNS, type NewTrip, type Trip, type TripMember, type TripPatch } from "../lib/trip-context";

// Só guarda qual viagem a pessoa estava vendo neste aparelho; os dados
// da viagem em si ficam no Supabase.
const ACTIVE_KEY = "tripflow-active-trip";

function readActive(): string | null {
  try { return localStorage.getItem(ACTIVE_KEY); } catch { return null; }
}

function writeActive(id: string | null) {
  try {
    if (id) localStorage.setItem(ACTIVE_KEY, id);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch { /* armazenamento indisponível */ }
}

interface MemberRow {
  user_id: string;
  role: "admin" | "member";
  profiles: { name: string; nickname: string | null; avatar_url: string | null; pix_key: string | null; deleted_at: string | null } | null;
}

export function TripProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [trips, setTrips]       = useState<Trip[]>([]);
  const [activeId, setActiveId] = useState<string | null>(readActive);
  const [members, setMembers]   = useState<TripMember[]>([]);
  const [formerMembers, setFormer] = useState<TripMember[]>([]);
  const [loading, setLoading]   = useState(true);

  const [loadFailed, setLoadFailed] = useState(false);

  const reloadTrips = useCallback(async () => {
    if (!user) { setTrips([]); setLoadFailed(false); setLoading(false); return; }
    const { data, error } = await supabase
      .from("trips")
      .select(TRIP_COLUMNS)
      .order("start_date", { ascending: false });
    // Falha não é "nenhuma viagem": a tela de boas-vindas faria parecer que tudo sumiu
    setLoadFailed(Boolean(error));
    if (data) setTrips(data as Trip[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { reloadTrips(); }, [reloadTrips]);

  // Alguém do grupo pode ter mudado as datas com o app em segundo plano
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") reloadTrips(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reloadTrips]);

  // Sem escolha válida guardada (ex.: viagem apagada), abre a mais recente
  const activeTrip = useMemo(
    () => trips.find(t => t.id === activeId) ?? trips[0] ?? null,
    [trips, activeId],
  );

  const loadMembers = useCallback(async (tripId: string) => {
    const { data, error } = await supabase
      .from("trip_members")
      .select("user_id, role, profiles(name, nickname, avatar_url, pix_key, deleted_at)")
      .eq("trip_id", tripId)
      .order("joined_at");
    if (error) return;
    const rows = (data ?? []) as unknown as MemberRow[];
    const toMember = (r: MemberRow): TripMember => ({
      user_id:    r.user_id,
      role:       r.role,
      name:       r.profiles?.name ?? "Viajante",
      nickname:   r.profiles?.nickname ?? null,
      avatar_url: r.profiles?.avatar_url ?? null,
      pix_key:    r.profiles?.pix_key ?? null,
    });
    setMembers(rows.filter(r => !r.profiles?.deleted_at).map(toMember));
    setFormer(rows.filter(r => r.profiles?.deleted_at).map(toMember));
  }, []);

  useEffect(() => {
    if (!activeTrip) { setMembers([]); setFormer([]); return; }
    const tripId = activeTrip.id;
    loadMembers(tripId);
    return watchTables(["trip_members"], tripId, () => { loadMembers(tripId); });
  }, [activeTrip, loadMembers]);

  const selectTrip = useCallback((id: string | null) => {
    writeActive(id);
    setActiveId(id);
  }, []);

  const createTrip = useCallback(async (input: NewTrip): Promise<Trip> => {
    if (!user) throw new Error("Entre na sua conta para criar uma viagem.");
    const { data, error } = await supabase
      .from("trips")
      .insert({ ...input, created_by: user.id })
      .select(TRIP_COLUMNS)
      .single();
    if (error || !data) throw new Error("Não foi possível criar a viagem.");
    const trip = data as Trip;
    setTrips(prev => [trip, ...prev]);
    selectTrip(trip.id);
    return trip;
  }, [user, selectTrip]);

  const updateTrip = useCallback(async (id: string, patch: TripPatch) => {
    const { data, error } = await supabase.from("trips").update(patch).eq("id", id).select("id");
    if (error) throw new Error("Não foi possível salvar a viagem.");
    // Sem permissão, o RLS não dá erro: só não altera nada
    if (!data?.length) throw new Error("Só quem criou a viagem pode mudar isso.");
    setTrips(prev => prev.map(t => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const isAdmin = Boolean(user && members.some(m => m.user_id === user.id && m.role === "admin"));

  const value = useMemo(() => ({
    trips, activeTrip, members, formerMembers, isAdmin, loading, loadFailed, selectTrip, createTrip, updateTrip, reloadTrips,
  }), [trips, activeTrip, members, formerMembers, isAdmin, loading, loadFailed, selectTrip, createTrip, updateTrip, reloadTrips]);

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}
