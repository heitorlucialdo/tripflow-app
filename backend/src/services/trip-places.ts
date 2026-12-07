import { searchNearby, placesConfigured, type RealPlace } from "./serpapi-places.js";

export type PlaceCategory = "passeio" | "restaurante" | "bar" | "balada" | "cafe";

export interface TripPlace {
  name: string;
  category: PlaceCategory;
  cost: number;
  lat: number;
  lng: number;
  address?: string;
  image?: string;
  description?: string;
  rating?: number;
  reviews?: number;
  price?: string;
  hours?: Record<string, string>;
  website?: string;
  phone?: string;
}

export interface Lodging {
  name: string;
  label: string;
  lat: number;
  lng: number;
  kind: string;
  address: string | null;
  rating: number | null;
  price: string | null;
  image: string | null;
}

interface Point { lat: number; lng: number }
type Located = RealPlace & Point;

const REGION_KM  = 45;
const LODGING_KM = 30;

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function distanceKm(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const within = (center: Point, km: number) => (p: RealPlace): p is Located =>
  p.lat !== null && p.lng !== null && distanceKm(center, { lat: p.lat, lng: p.lng }) <= km;

// ─── Lugares para o roteiro ───────────────────────────────────────────────────

// O Google mistura serviços no meio das atrações; vale o tipo principal do lugar
const NOT_A_VISIT = /(reparticao|secretaria|prefeitura|agencia|imobiliaria|hotel|pousada|hostel|albergue|loja|supermercado|posto|escola|hospital|aeroporto|rodoviaria|empresa|condominio|estacionamento|igreja evangelica)/;
const FREE_VISIT  = /(praia|parque|praca|mirante|panoramic|molhe|calcadao|trilha|igreja|santuario|religios|monumento|escultura|reserva|vegetacao|lagoa|cachoeira)/;
const PAID_VISIT  = /(parque de diversoes|parque tematico|parque aquatico|aquario|zoologico|teleferico|roda.gigante|passeio de barco)/;

function categoryOf(p: RealPlace, fallback: PlaceCategory): PlaceCategory {
  const t = fold(p.type ?? "");
  if (/(boate|casa noturna|danceteria|discoteca)/.test(t)) return "balada";
  if (/(^bar\b|\bbar\b|pub|cervejaria|choperia)/.test(t)) return "bar";
  if (/(cafe|cafeteria|padaria|confeitaria|sorvete)/.test(t)) return "cafe";
  if (/(restaurante|pizzaria|churrascaria|lanchonete|hamburgueria)/.test(t)) return "restaurante";
  return fallback;
}

// O Google às vezes responde em dólar, conforme de onde sai a busca
const inReais = (price: string | null) => (price && !/US\$|USD|€/.test(price) ? price : null);

// Nível 0 a 3, com os mesmos cortes do app: até R$ 40, até R$ 120, acima disso
function costOf(p: RealPlace, category: PlaceCategory): number {
  const price = inReais(p.price) ?? "";
  const numbers = price.replace(/\./g, "").match(/\d+/g)?.map(Number);
  if (numbers?.length) {
    const avg = numbers.reduce((a, b) => a + b, 0) / numbers.length;
    return avg <= 40 ? 1 : avg <= 120 ? 2 : 3;
  }
  const signs = price.match(/\$/g)?.length;
  if (signs) return Math.min(3, signs);
  if (category !== "passeio") return category === "cafe" ? 1 : 2;
  const text = fold(`${p.name} ${p.types.join(" ")}`);
  if (PAID_VISIT.test(text)) return 3;
  return FREE_VISIT.test(text) ? 0 : 1;
}

// Nota alta com poucas avaliações diz pouco: o volume pesa junto
const relevance = (p: RealPlace) => (p.rating ?? 0) * Math.log10((p.reviews ?? 0) + 1);

function toTripPlace(p: Located, fallback: PlaceCategory): TripPlace {
  const category = categoryOf(p, fallback);
  return {
    name: p.name.slice(0, 120),
    category,
    cost: costOf(p, category),
    lat: p.lat,
    lng: p.lng,
    address:     p.address?.slice(0, 200),
    // O original tem 1000 px e passa de 300 KB por foto
    image:       p.image && p.image.length <= 500 ? p.image.replace(/=w\d+-h\d+/, "=w640-h480") : undefined,
    description: p.description?.slice(0, 300),
    rating:  p.rating ?? undefined,
    reviews: p.reviews ?? undefined,
    price:   inReais(p.price) ?? undefined,
    hours:   p.hours ?? undefined,
    website: p.website ?? undefined,
    phone:   p.phone ?? undefined,
  };
}

// Cada busca gasta 1 da cota mensal: são 2 por roteiro, mais 1 em viagem longa e 1 para cada extra (bares, cafés) que o grupo pediu.
export async function placesForTrip(center: Point, city: string, days: number, extras: { night: boolean; cafes: boolean }): Promise<TripPlace[]> {
  if (!placesConfigured) return [];
  const searches: { q: string; zoom: number; fallback: PlaceCategory }[] = [
    { q: `pontos turísticos em ${city}`, zoom: 13, fallback: "passeio" },
    { q: `melhores restaurantes em ${city}`, zoom: 13, fallback: "restaurante" },
  ];
  if (days > 3) searches.push({ q: `atrações e passeios perto de ${city}`, zoom: 10, fallback: "passeio" });
  if (extras.night) searches.push({ q: `bares e baladas em ${city}`, zoom: 13, fallback: "bar" });
  if (extras.cafes) searches.push({ q: `cafeterias em ${city}`, zoom: 13, fallback: "cafe" });

  const results = await Promise.allSettled(searches.map(s => searchNearby(s.q, { ...center, zoom: s.zoom })));
  for (const r of results) if (r.status === "rejected") console.error("[places]", r.reason instanceof Error ? r.reason.message : "falha");

  const seen = new Set<string>();
  return results.flatMap((r, i) => r.status !== "fulfilled" ? [] : r.value
    .filter(within(center, REGION_KM))
    .filter(p => (p.rating ?? 0) >= 4 && (p.reviews ?? 0) >= 20 && !NOT_A_VISIT.test(fold(p.type ?? "")))
    .filter(p => { const k = fold(p.name); if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => relevance(b) - relevance(a))
    .map(p => toTripPlace(p, searches[i].fallback)));
}

// ─── Hospedagem: só onde dá para dormir, e na cidade da viagem ────────────────

const LODGING_TYPE = /(hotel|pousada|hostel|albergue|hospedaria|hospedagem|motel|resort|apart|flat|chale|cabana|camping|casa de temporada|casa de ferias|aluguel por temporada|alojamento|acomodac|bed and breakfast)/;
const ADDRESS      = /^(r\.|rua|av\.?|avenida|travessa|tv\.|alameda|al\.|estrada|rodovia|rod\.|praca|servidao|beco|largo)\s|\d{5}-?\d{3}/;
const OSM_LODGING  = ["hotel", "hostel", "guest_house", "apartment", "motel", "chalet", "camp_site"];
const OSM_KIND: Record<string, string> = {
  hotel: "Hotel", hostel: "Hostel", guest_house: "Pousada", apartment: "Apartamento", motel: "Motel", chalet: "Chalé", camp_site: "Camping",
};

interface PhotonFeature {
  properties: {
    name?: string; street?: string; housenumber?: string; district?: string; city?: string; state?: string;
    osm_key?: string; osm_value?: string;
  };
  geometry: { coordinates: [number, number] };
}

// Mapa aberto, sem cota: acha endereços e serve de reserva quando a busca do Google falha
async function openMap(query: string, center: Point, tags: string[]): Promise<Lodging[]> {
  const d = LODGING_KM / 111;
  const params = new URLSearchParams({
    q: query, limit: "15", lang: "default", lat: String(center.lat), lon: String(center.lng),
    bbox: [center.lng - d, center.lat - d, center.lng + d, center.lat + d].join(","),
  });
  for (const t of tags) params.append("osm_tag", t);
  const res = await fetch(`https://photon.komoot.io/api/?${params}`, {
    headers: { "User-Agent": "TripFlow/1.0" }, signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Mapa aberto respondeu ${res.status}`);
  const { features } = await res.json() as { features: PhotonFeature[] };
  const seen = new Set<string>();
  return features.flatMap(({ properties: p, geometry }) => {
    const street = [p.street, p.housenumber].filter(Boolean).join(", ");
    const name = p.name || street;
    const address = [p.name ? street : "", p.district, p.city, p.state].filter(Boolean).join(", ");
    const key = fold(`${name}|${address}`);
    if (!name || seen.has(key)) return [];
    seen.add(key);
    const [lng, lat] = geometry.coordinates;
    const kind = p.osm_key === "tourism" ? OSM_KIND[p.osm_value ?? ""] ?? "Hospedagem" : "Endereço";
    return [{ name, label: [name, address].filter(Boolean).join(", "), lat, lng, kind, address: address || null, rating: null, price: null, image: null }];
  });
}

function inCityFirst(list: Lodging[], city: string): Lodging[] {
  const name = fold(city);
  const local = list.filter(l => fold(l.address ?? "").includes(name));
  // Cidade pequena pode não ter quase nada: só então entram as vizinhas
  return local.length >= 3 ? local : [...local, ...list.filter(l => !local.includes(l))];
}

async function googleLodging(query: string, center: Point, city: string): Promise<Lodging[]> {
  const q = query ? `${query}, hospedagem em ${city}` : `hotéis e pousadas em ${city}`;
  return (await searchNearby(q, { ...center, zoom: 13 }))
    .filter(within(center, LODGING_KM))
    .filter(p => p.types.some(t => LODGING_TYPE.test(fold(t))))
    .map(p => ({
      name: p.name, label: [p.name, p.address].filter(Boolean).join(", ").slice(0, 300), lat: p.lat, lng: p.lng,
      kind: p.type ?? "Hospedagem", address: p.address, rating: p.rating, price: inReais(p.price), image: p.image?.replace(/=w\d+-h\d+/, "=w200-h200") ?? null,
    }));
}

export async function searchLodging(query: string, center: Point, city: string): Promise<Lodging[]> {
  const addresses = () => openMap(`${query}, ${city}`, center, ["highway", "building", "place:house"]);
  if (ADDRESS.test(fold(query))) return inCityFirst(await addresses(), city).slice(0, 10);

  if (placesConfigured) {
    try {
      const found = await googleLodging(query, center, city);
      if (found.length) return inCityFirst(found, city).slice(0, 10);
    } catch (err) {
      console.error("[lodging]", err instanceof Error ? err.message : "falha");
    }
  }
  const open = await openMap(query || "hotel", center, OSM_LODGING.map(t => `tourism:${t}`));
  return inCityFirst(open.length || !query ? open : await addresses(), city).slice(0, 10);
}
