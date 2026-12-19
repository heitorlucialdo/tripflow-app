import { z } from "zod";
import { cache } from "../lib/cache.js";

// SERPAPI_URL só é trocado no teste de carga (backend/loadtest), para não gastar buscas de verdade
const SERPAPI_URL = process.env.SERPAPI_URL || "https://serpapi.com/search.json";
// Lugares de uma cidade mudam pouco: uma semana poupa a mesma busca para cada grupo que vai para lá
const CACHE_SECONDS = 7 * 24 * 60 * 60;
const MAX_PLACES = 6;
const MAX_NEARBY = 20;

export const placesConfigured = Boolean(process.env.SERPAPI_KEY);

const placeSchema = z.object({
  title:           z.string(),
  type:            z.string().optional(),
  rating:          z.number().optional(),
  reviews:         z.number().optional(),
  price:           z.string().optional(),
  address:         z.string().optional(),
  operating_hours: z.record(z.string(), z.string()).optional(),
  gps_coordinates: z.object({ latitude: z.number(), longitude: z.number() }).optional(),
  types:           z.array(z.string()).optional(),
  description:     z.string().optional().catch(undefined),
  thumbnail:       z.string().url().optional().catch(undefined),
  website:         z.string().url().optional().catch(undefined),
  phone:           z.string().optional(),
});

// Busca genérica traz local_results; nome exato de um lugar traz place_results.
const responseSchema = z.object({
  local_results: z.array(placeSchema).optional(),
  place_results: placeSchema.extend({
    type:  z.union([z.string(), z.array(z.string())]).optional().transform(t => (Array.isArray(t) ? t[0] : t)),
    hours: z.array(z.record(z.string(), z.string())).optional().catch(undefined),
  }).optional(),
  error: z.string().optional(),
});

export interface RealPlace {
  name: string;
  type: string | null;
  rating: number | null;
  reviews: number | null;
  price: string | null;
  address: string | null;
  hours: Record<string, string> | null;
  lat: number | null;
  lng: number | null;
  types: string[];
  description: string | null;
  image: string | null;
  website: string | null;
  phone: string | null;
}

// Centro da busca: sem ele, o Google procura a partir de qualquer lugar do país
export interface Area { lat: number; lng: number; zoom: number }

export const searchPlaces = (query: string): Promise<RealPlace[]> => search(query, MAX_PLACES);
export const searchNearby = (query: string, area: Area): Promise<RealPlace[]> => search(query, MAX_NEARBY, area);

async function search(query: string, max: number, area?: Area): Promise<RealPlace[]> {
  const key = process.env.SERPAPI_KEY;
  if (!key) throw new Error("SERPAPI_KEY ausente");

  // Divide a cota mensal com a busca de voos; o cache evita pagar duas vezes pela mesma pergunta.
  const ll = area ? `@${area.lat.toFixed(3)},${area.lng.toFixed(3)},${area.zoom}z` : null;
  const cacheKey = `places:v2:${max}:${ll ?? "-"}:${query.toLowerCase().replace(/\s+/g, " ").trim()}`;
  const cached = await cache.get(cacheKey);
  if (cached) return JSON.parse(cached) as RealPlace[];

  const url = new URL(SERPAPI_URL);
  url.searchParams.set("engine", "google_maps");
  url.searchParams.set("type", "search");
  url.searchParams.set("q", query);
  if (ll) url.searchParams.set("ll", ll);
  url.searchParams.set("hl", "pt-br");
  url.searchParams.set("gl", "br");
  url.searchParams.set("api_key", key);

  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Busca de lugares respondeu ${res.status}`);

  const data = responseSchema.parse(await res.json());
  if (data.error && !/any results|no results/i.test(data.error)) throw new Error("Busca de lugares recusada pelo provedor");

  const exact = data.place_results;
  const found = exact
    ? [{ ...exact, operating_hours: exact.operating_hours ?? (exact.hours ? Object.assign({}, ...exact.hours) as Record<string, string> : undefined) }]
    : data.local_results ?? [];

  const places = found.slice(0, max).map(p => ({
    name:    p.title,
    type:    p.type ?? null,
    rating:  p.rating ?? null,
    reviews: p.reviews ?? null,
    price:   p.price ?? null,
    address: p.address ?? null,
    hours:   p.operating_hours ?? null,
    lat:     p.gps_coordinates?.latitude ?? null,
    lng:     p.gps_coordinates?.longitude ?? null,
    types:   p.types ?? (p.type ? [p.type] : []),
    description: p.description ?? null,
    image:   p.thumbnail ?? null,
    website: p.website ?? null,
    phone:   p.phone ?? null,
  }));
  await cache.set(cacheKey, JSON.stringify(places), CACHE_SECONDS);
  return places;
}
