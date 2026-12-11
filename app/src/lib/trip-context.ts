import { createContext } from "react";

export interface Trip {
  id: string;
  name: string;
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  created_by: string;
  origin_lat: number | null;
  origin_lng: number | null;
  destination_lat: number | null;
  destination_lng: number | null;
  lodging: string | null;
  hours_per_day: number;
  tier: TripTier | null;
}

export type TripTier = "economico" | "medio" | "premium" | "personalizado";

export const TRIP_COLUMNS =
  "id, name, origin, destination, start_date, end_date, created_by, origin_lat, origin_lng, destination_lat, destination_lng, lodging, hours_per_day, tier";

export interface TripMember {
  user_id: string;
  role: "admin" | "member";
  name: string;
  nickname: string | null;
  avatar_url: string | null;
  pix_key: string | null;
}

export interface NewTrip {
  name: string;
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  origin_lat?: number | null;
  origin_lng?: number | null;
  destination_lat?: number | null;
  destination_lng?: number | null;
  lodging?: string | null;
  hours_per_day?: number;
}

export type TripPatch = Partial<Omit<Trip, "id" | "created_by">>;

export interface TripContextValue {
  trips: Trip[];
  activeTrip: Trip | null;
  members: TripMember[];
  // Excluíram a conta, mas ainda aparecem nos gastos do grupo
  formerMembers: TripMember[];
  isAdmin: boolean;
  loading: boolean;
  // A lista de viagens não pôde ser carregada
  loadFailed: boolean;
  // true só quando a pessoa escolheu ver a viagem de exemplo
  selectTrip: (id: string | null) => void;
  createTrip: (input: NewTrip) => Promise<Trip>;
  updateTrip: (id: string, patch: TripPatch) => Promise<void>;
  reloadTrips: () => Promise<void>;
}

export const TripContext = createContext<TripContextValue | null>(null);

export function memberLabel(m: Pick<TripMember, "name" | "nickname">): string {
  return m.nickname?.trim() || m.name.split(" ")[0] || "Viajante";
}

// Datas do banco chegam como "YYYY-MM-DD"; montar a data local evita o
// deslocamento de um dia que new Date("YYYY-MM-DD") causa no fuso do Brasil.
export function parseDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toDayString(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

export function tripDays(trip: Pick<Trip, "start_date" | "end_date">): string[] {
  const days: string[] = [];
  const end = parseDay(trip.end_date);
  for (let cur = parseDay(trip.start_date); cur <= end; cur.setDate(cur.getDate() + 1)) {
    days.push(toDayString(cur));
  }
  return days;
}

export function formatDay(day: string, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short" }): string {
  return parseDay(day).toLocaleDateString("pt-BR", opts);
}

// Guarda o convite enquanto a pessoa faz login em outra tela.
export const PENDING_INVITE_KEY = "tripflow-pending-invite";

export function readPendingInvite(): string | null {
  try { return sessionStorage.getItem(PENDING_INVITE_KEY); } catch { return null; }
}
