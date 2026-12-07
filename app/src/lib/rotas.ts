import { distanceKm } from "./places";

export interface Point {
  lat: number;
  lng: number;
}

export interface Leg {
  mode: "pe" | "carro";
  km: number;
  min: number;
  line: [number, number][];
}

const WALK_MAX_KM  = 1.5;
const WALK_MAX_MIN = 30;

const FOOT = ["https://routing.openstreetmap.de/routed-foot/route/v1/foot"];
const CAR  = [
  "https://routing.openstreetmap.de/routed-car/route/v1/driving",
  "https://router.project-osrm.org/route/v1/driving",
];

interface OsrmResponse {
  code: string;
  routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
}

// Os servidores públicos pedem no máximo 1 consulta por segundo
let queue: Promise<void> = Promise.resolve();
function turn(): Promise<void> {
  const mine = queue;
  queue = mine.then(() => new Promise((r) => setTimeout(r, 1000)));
  return mine;
}

async function ask(servers: string[], mode: Leg["mode"], a: Point, b: Point): Promise<Leg | null> {
  for (const base of servers) {
    await turn();
    try {
      const res = await fetch(`${base}/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`,
        { signal: AbortSignal.timeout(8000) });
      if (!res.ok) continue;
      const route = ((await res.json()) as OsrmResponse).routes?.[0];
      if (!route) continue;
      return {
        mode,
        km: route.distance / 1000,
        min: Math.max(1, Math.round(route.duration / 60)),
        line: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      };
    } catch { /* fora do ar: tenta o próximo servidor */ }
  }
  return null;
}

const cache = new Map<string, Leg>();

export const legKey = (a: Point, b: Point) => `${a.lat},${a.lng};${b.lat},${b.lng}`;

export async function legBetween(a: Point, b: Point): Promise<Leg | null> {
  const key = legKey(a, b);
  const known = cache.get(key);
  if (known) return known;

  let leg = distanceKm(a, b) <= WALK_MAX_KM ? await ask(FOOT, "pe", a, b) : null;
  // Perto em linha reta pode ser longe a pé (um rio no meio, por exemplo)
  if (!leg || leg.min > WALK_MAX_MIN) leg = (await ask(CAR, "carro", a, b)) ?? leg;
  if (leg) cache.set(key, leg);
  return leg;
}

export function formatKm(km: number): string {
  return km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)} m` : `${km.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km`;
}

export function formatMin(min: number): string {
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m} min`;
}

export function directionsUrl(a: Point, b: Point, mode: Leg["mode"]): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lng}&destination=${b.lat},${b.lng}&travelmode=${mode === "pe" ? "walking" : "driving"}`;
}
