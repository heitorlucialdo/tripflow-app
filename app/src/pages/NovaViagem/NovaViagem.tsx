import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { reverseGeocode, geocode, cityPhoto, type GeoResult } from "../../lib/places";
import { ConvidarAmigos } from "../../components/ConvidarAmigos/ConvidarAmigos";
import { loadCandidates } from "../../components/EstiloRoteiro/EstiloRoteiro";
import { generateItinerary, type PlaceCandidate, type TripDocument } from "../../lib/api";
import { AnexoRoteiro } from "../../components/AnexoRoteiro/AnexoRoteiro";
import { useTrip } from "../../hooks/useTrip";
import { useAuth } from "../../hooks/useAuth";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { VoicePanel } from "../../components/Voz/VoicePanel";
import { Icon } from "../../components/Icon";
import { formatDay, toDayString, type Trip, type TripTier } from "../../lib/trip-context";
import styles from "./NovaViagem.module.css";

type Step = "destino" | "origem" | "datas" | "hospedagem" | "grupo" | "gostos" | "ritmo" | "estilo" | "gerando" | "pronto" | "amigos";
// Telas que contam na barra de progresso (gerando, pronto e amigos vêm depois)
const QUESTIONS: Step[] = ["destino", "origem", "datas", "hospedagem", "grupo", "gostos", "ritmo", "estilo"];

type Company = "sozinho" | "casal" | "amigos" | "familia";
const COMPANY: { id: Company; label: string; emoji: string }[] = [
  { id: "sozinho", label: "Sozinho", emoji: "🧍" },
  { id: "casal",   label: "Casal",   emoji: "💑" },
  { id: "amigos",  label: "Amigos",  emoji: "👯" },
  { id: "familia", label: "Família", emoji: "👨‍👩‍👧" },
];

const INTERESTS: { id: string; label: string; emoji: string }[] = [
  { id: "cafés",          label: "Cafés",         emoji: "☕" },
  { id: "museus",         label: "Museus",        emoji: "🖼️" },
  { id: "mirantes",       label: "Mirantes",      emoji: "🌄" },
  { id: "bares",          label: "Bares",         emoji: "🍸" },
  { id: "arquitetura",    label: "Arquitetura",   emoji: "🏛️" },
  { id: "parques",        label: "Parques",       emoji: "🌳" },
  { id: "restaurantes",   label: "Restaurantes",  emoji: "🍝" },
  { id: "compras",        label: "Compras",       emoji: "🛍️" },
  { id: "praias",         label: "Praias",        emoji: "🏖️" },
  { id: "natureza",       label: "Natureza",      emoji: "🥾" },
  { id: "vida noturna",   label: "Vida noturna",  emoji: "🪩" },
  { id: "com crianças",   label: "Com crianças",  emoji: "🧸" },
];

type Pace = "tranquilo" | "equilibrado" | "intenso";
const PACES: { id: Pace; label: string; desc: string; hours: number; bars: number }[] = [
  { id: "tranquilo",   label: "Tranquilo",   desc: "2–3 lugares por dia, sem correria",  hours: 6,  bars: 2 },
  { id: "equilibrado", label: "Equilibrado", desc: "4–5 lugares e tempo pra respirar",   hours: 8,  bars: 4 },
  { id: "intenso",     label: "Intenso",     desc: "6 ou mais. Ver tudo que der",         hours: 11, bars: 6 },
];
const STARTS = ["Cedo · 8h", "9h–10h", "Sem pressa"] as const;

const TIERS: { id: TripTier; label: string; desc: string; emoji: string }[] = [
  { id: "economico",     label: "Econômico",     desc: "Praias, mirantes e comida boa e barata", emoji: "🎒" },
  { id: "medio",         label: "Médio",         desc: "Mistura de grátis e pago, um bar à noite", emoji: "🧳" },
  { id: "premium",       label: "Premium",       desc: "Experiências, restaurantes e baladas top", emoji: "🥂" },
  { id: "personalizado", label: "Personalizado", desc: "Fale o que quer ou envie seu roteiro (PDF ou Word)",        emoji: "✨" },
];

const CAT_EMOJI: Record<string, string> = { passeio: "📍", restaurante: "🍽️", bar: "🍸", balada: "🪩", cafe: "☕", transporte: "✈️" };
const CAT_LABEL: Record<string, string> = { passeio: "Atração", restaurante: "Restaurante", bar: "Bar", balada: "Balada", cafe: "Café", transporte: "Transporte" };

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return toDayString(new Date(y, m - 1, d + n));
}

function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

function region(r: GeoResult): string {
  return r.label.split(",").slice(1).map(s => s.trim()).filter(s => !/^\d|Região/.test(s)).slice(-2).join(", ");
}

const shortDate = (d: string) => formatDay(d, { day: "numeric", month: "short" }).replace(".", "").replace(" de ", " ");

function CheckMark({ on }: { on: boolean }) {
  return (
    <span className={styles.radio} data-on={on} aria-hidden>
      {on && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
    </span>
  );
}

function Counter({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className={styles.counter} role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Diminuir">−</button>
      <strong>{value}</strong>
      <button type="button" className={styles.counterPlus} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Aumentar">+</button>
    </div>
  );
}

const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];

function Calendar({ start, end, onPick }: { start: string | null; end: string | null; onPick: (d: string) => void }) {
  const today = toDayString(new Date());
  const [month, setMonth] = useState(() => {
    const base = start ?? today;
    const [y, m] = base.split("-").map(Number);
    return new Date(y, m - 1, 1);
  });
  const cells = useMemo(() => {
    const first = month.getDay();
    const total = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [...Array<null>(first).fill(null), ...Array.from({ length: total }, (_, i) => toDayString(new Date(month.getFullYear(), month.getMonth(), i + 1)))];
  }, [month]);
  const title = month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }).replace(" de ", " ");
  const shift = (n: number) => setMonth(m => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const canBack = month > new Date(new Date().getFullYear(), new Date().getMonth(), 1);

  return (
    <div className={styles.calendar}>
      <div className={styles.calHead}>
        <strong>{title.charAt(0).toUpperCase() + title.slice(1)}</strong>
        <div>
          <button type="button" onClick={() => shift(-1)} disabled={!canBack} aria-label="Mês anterior"><Icon name="chevron" size={16} className={styles.flip} /></button>
          <button type="button" onClick={() => shift(1)} aria-label="Próximo mês"><Icon name="chevron" size={16} /></button>
        </div>
      </div>
      <div className={styles.calGrid}>
        {WEEK.map((w, i) => <span key={i} className={styles.calWeek}>{w}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const edge = d === start || d === end;
          const inRange = start && end && d > start && d < end;
          return (
            <button
              key={d}
              type="button"
              disabled={d < today}
              className={styles.calDay}
              data-edge={edge || undefined}
              data-range={inRange || undefined}
              data-from={(d === start && end) || undefined}
              data-to={(d === end && start) || undefined}
              onClick={() => onPick(d)}
            >
              <span>{Number(d.slice(8))}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface Props {
  onClose?: () => void;
  onDone: () => void;
}

export function NovaViagem({ onClose, onDone }: Props) {
  const { createTrip } = useTrip();
  const { user } = useAuth();
  const firstName = ((user?.user_metadata?.full_name as string | undefined) ?? "").trim().split(" ")[0];

  const [step, setStep] = useState<Step>("destino");

  const [query, setQuery]             = useState("");
  const [results, setResults]         = useState<GeoResult[]>([]);
  const [searching, setSearching]     = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [destination, setDestination] = useState<GeoResult | null>(null);

  const [origin, setOrigin]           = useState<GeoResult | null>(null);
  const [locating, setLocating]       = useState(false);
  const [geoError, setGeoError]       = useState<string | null>(null);

  const [dateMode, setDateMode] = useState<"exatas" | "flexivel">("exatas");
  const [start, setStart]       = useState<string | null>(null);
  const [end, setEnd]           = useState<string | null>(null);
  const [flexDays, setFlexDays] = useState(5);

  const [lodging, setLodging]   = useState<GeoResult | null>(null);
  const [company, setCompany]   = useState<Company>("amigos");
  const [people, setPeople]     = useState(4);
  const [likes, setLikes]       = useState<string[]>([]);
  const [pace, setPace]         = useState<Pace | null>(null);
  const [startAt, setStartAt]   = useState<(typeof STARTS)[number] | null>(null);
  const [tier, setTier]         = useState<TripTier>("medio");
  const [wish, setWish]         = useState("");
  const [doc, setDoc]           = useState<TripDocument | null>(null);
  const voice = useVoiceInput(said => setWish(prev => `${prev} ${said}`.trim().slice(0, 300)));

  const [trip, setTrip]             = useState<Trip | null>(null);
  const [places, setPlaces]         = useState<PlaceCandidate[]>([]);
  const [genPhase, setGenPhase]     = useState<"lugares" | "ia" | "erro" | "ok">("lugares");
  const [genError, setGenError]     = useState<string | null>(null);
  const [itemCount, setItemCount]   = useState(0);
  const [photo, setPhoto]           = useState<string | null>(null);
  const cancelled = useRef(false);

  const qIndex = QUESTIONS.indexOf(step);
  const progress = qIndex >= 0 ? (qIndex + 1) / QUESTIONS.length : 1;

  // Só com o toque da pessoa. Duas casas decimais (cerca de 1 km) bastam para achar a cidade e
  // evitam mandar o endereço exato ao serviço de mapas e gravá-lo na viagem, que o grupo vê.
  function locate() {
    if (!("geolocation" in navigator)) { setGeoError("Seu aparelho não informa a localização. Busque sua cidade."); return; }
    setLocating(true); setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      async pos => {
        try { setOrigin(await reverseGeocode(Number(pos.coords.latitude.toFixed(2)), Number(pos.coords.longitude.toFixed(2)))); }
        catch { setGeoError("Não conseguimos identificar sua cidade. Busque abaixo."); }
        finally { setLocating(false); }
      },
      err => {
        setLocating(false);
        setGeoError(err.code === err.PERMISSION_DENIED ? "Sem permissão de localização. Busque sua cidade abaixo." : "Não conseguimos te localizar. Busque abaixo.");
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 },
    );
  }

  useEffect(() => {
    if (destination) cityPhoto(destination.name).then(setPhoto);
  }, [destination]);

  async function search(q: string, context?: string) {
    if (!q.trim()) return;
    setSearching(true); setSearchError(null);
    try {
      // O OSM devolve a mesma cidade várias vezes (município, área urbana, distrito)
      const seen = new Set<string>();
      const found = (await geocode(context ? `${q}, ${context}` : q))
        .filter(r => { const k = `${r.name}|${region(r)}`; if (seen.has(k)) return false; seen.add(k); return true; });
      setResults(found);
      if (!found.length) setSearchError("Não encontramos esse lugar. Tente escrever de outro jeito.");
    } catch {
      setSearchError("Sem conexão com o serviço de mapas. Tente de novo.");
    } finally {
      setSearching(false);
    }
  }

  function go(next: Step) {
    setQuery(""); setResults([]); setSearchError(null);
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  function back() {
    const i = QUESTIONS.indexOf(step);
    if (i > 0) go(QUESTIONS[i - 1]);
    else onClose?.();
  }

  function pickDay(d: string) {
    if (!start || (start && end) || d < start) { setStart(d); setEnd(null); return; }
    setEnd(d);
  }

  const tripStart = dateMode === "exatas" ? start : addDays(toDayString(new Date()), 30);
  const tripEnd   = dateMode === "exatas" ? (end ?? start) : tripStart && addDays(tripStart, flexDays - 1);
  const totalDays = tripStart && tripEnd ? daysBetween(tripStart, tripEnd) + 1 : 0;

  function aiNotes(): string {
    const grupo = company === "sozinho" ? "viajando sozinho" : `${COMPANY.find(c => c.id === company)?.label.toLowerCase()}, ${people} pessoas`;
    const ritmo = PACES.find(p => p.id === pace);
    const parts = [
      `Grupo: ${grupo}.`,
      likes.length ? `Gostam de: ${likes.join(", ")}.` : "",
      ritmo ? `Ritmo ${ritmo.label.toLowerCase()} (${ritmo.desc.toLowerCase()}).` : "",
      startAt ? `Começam o dia: ${startAt}.` : "",
      dateMode === "flexivel" ? "Datas ainda flexíveis." : "",
      wish.trim(),
    ];
    return parts.filter(Boolean).join(" ").slice(0, 500);
  }

  function tripName(dest: string): string {
    if (company === "casal") return `${dest} a dois`;
    if (company === "familia") return `${dest} em família`;
    if (company === "sozinho") return `Minha viagem para ${dest}`;
    return `${dest} com a galera`;
  }

  async function build(existing: Trip | null) {
    if (!origin || !destination || !tripStart || !tripEnd) return;
    cancelled.current = false;
    go("gerando");
    setGenPhase("lugares"); setGenError(null); setPlaces([]);
    try {
      const t = existing ?? await createTrip({
        name: tripName(destination.name),
        origin: origin.name,
        destination: destination.name,
        start_date: tripStart,
        end_date: tripEnd,
        origin_lat: origin.lat,
        origin_lng: origin.lng,
        destination_lat: destination.lat,
        destination_lng: destination.lng,
        lodging: lodging?.label ?? null,
        hours_per_day: PACES.find(p => p.id === pace)?.hours ?? 8,
      });
      setTrip(t);
      const candidates = await loadCandidates(t, () => {});
      if (cancelled.current) return;
      setPlaces(candidates.filter(c => c.image).slice(0, 12));
      setGenPhase("ia");
      const count = await generateItinerary(t.id, { tier, notes: aiNotes(), candidates, document: tier === "personalizado" && doc ? doc : undefined });
      if (cancelled.current) return;
      setItemCount(count);
      setGenPhase("ok");
      go("pronto");
    } catch (err) {
      if (cancelled.current) return;
      setGenError(err instanceof Error ? err.message : "Não consegui montar o roteiro agora.");
      setGenPhase("erro");
    }
  }

  function stop() {
    cancelled.current = true;
    if (trip) go("amigos");
    else go("estilo");
  }

  const hello = firstName ? `vamos, ${firstName}?` : "vamos?";

  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (step === "destino") {
    body = (
      <>
        <h1 className={styles.title}>Para onde<span>{hello}</span></h1>
        <form className={styles.search} onSubmit={e => { e.preventDefault(); search(query); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Cidade, praia ou região" enterKeyHint="search" autoFocus />
          {query && <button type="button" className={styles.clear} onClick={() => { setQuery(""); setResults([]); }} aria-label="Limpar">×</button>}
        </form>
        {searching && <p className={styles.muted}>Buscando...</p>}
        {searchError && <p className={styles.error}>{searchError}</p>}
        {(results.length > 0 || destination) && (
          <div className={styles.listHead}><span>{results.length ? "Resultados" : "Escolhido"}</span>{results.length > 0 && <span>{results.length} destinos</span>}</div>
        )}
        <div className={styles.options}>
          {(results.length ? results : destination ? [destination] : []).map(r => {
            const on = destination?.lat === r.lat && destination?.lng === r.lng;
            return (
              <button key={`${r.lat},${r.lng}`} type="button" className={styles.option} data-on={on} onClick={() => setDestination(r)}>
                <span className={styles.tile}>🇧🇷</span>
                <span className={styles.optionText}><strong>{r.name}</strong><small>{region(r) || "Brasil"}</small></span>
                <CheckMark on={on} />
              </button>
            );
          })}
        </div>
      </>
    );
    footer = <button className={styles.cta} disabled={!destination} onClick={() => go("origem")}>Continuar</button>;
  }

  if (step === "origem") {
    body = (
      <>
        <h1 className={styles.title}>De onde<span>vocês saem?</span></h1>
        <p className={styles.lead}>É daqui que o aviãozinho sai no globo da viagem.</p>
        {origin && (
          <div className={styles.option} data-on="true">
            <span className={styles.tile}>📍</span>
            <span className={styles.optionText}><strong>{origin.name}</strong><small>{region(origin) || "Sua localização"}</small></span>
            <CheckMark on />
          </div>
        )}
        <button type="button" className={styles.option} data-action onClick={locate} disabled={locating}>
          <span className={styles.tile} data-tone="sky">🧭</span>
          <span className={styles.optionText}><strong>{locating ? "Localizando..." : "Usar minha localização"}</strong><small>Só para achar sua cidade</small></span>
        </button>
        {geoError && <p className={styles.muted}>{geoError}</p>}
        <form className={styles.search} onSubmit={e => { e.preventDefault(); search(query); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Ou busque sua cidade" enterKeyHint="search" />
        </form>
        {searching && <p className={styles.muted}>Buscando...</p>}
        {searchError && <p className={styles.error}>{searchError}</p>}
        <div className={styles.options}>
          {results.map(r => (
            <button key={`${r.lat},${r.lng}`} type="button" className={styles.option} onClick={() => { setOrigin(r); setResults([]); setQuery(""); }}>
              <span className={styles.tile}>🇧🇷</span>
              <span className={styles.optionText}><strong>{r.name}</strong><small>{region(r) || "Brasil"}</small></span>
              <CheckMark on={false} />
            </button>
          ))}
        </div>
      </>
    );
    footer = <button className={styles.cta} disabled={!origin} onClick={() => go("datas")}>Continuar</button>;
  }

  if (step === "datas") {
    body = (
      <>
        <h1 className={styles.title}>Quando é<span>a viagem?</span></h1>
        <div className={styles.segment} role="tablist">
          <button role="tab" aria-selected={dateMode === "exatas"} onClick={() => setDateMode("exatas")}>Datas exatas</button>
          <button role="tab" aria-selected={dateMode === "flexivel"} onClick={() => setDateMode("flexivel")}>Sou flexível</button>
        </div>
        {dateMode === "exatas" ? (
          <>
            <Calendar start={start} end={end} onPick={pickDay} />
            <div className={styles.rangeLine}>
              <span>{start ? `${shortDate(start)} → ${end ? shortDate(end) : "volta?"}` : "Toque na ida e depois na volta"}</span>
              {totalDays > 0 && <span className={styles.pill}>{totalDays} {totalDays === 1 ? "dia" : "dias"}</span>}
            </div>
          </>
        ) : (
          <div className={styles.panelRow}>
            <span><strong>Quantos dias?</strong><small>Depois vocês fecham a data no grupo</small></span>
            <Counter value={flexDays} min={1} max={21} onChange={setFlexDays} label="Dias de viagem" />
          </div>
        )}
      </>
    );
    footer = <button className={styles.cta} disabled={dateMode === "exatas" && !start} onClick={() => go("hospedagem")}>Continuar</button>;
  }

  if (step === "hospedagem" && destination) {
    const center: GeoResult = { ...destination, name: `Centro de ${destination.name}` };
    const suggestions = lodging && lodging.name !== center.name ? [lodging, center] : [center];
    body = (
      <>
        <h1 className={styles.title}>Onde vocês<span>vão ficar?</span></h1>
        <p className={styles.lead}>O roteiro de cada dia começa a partir da hospedagem.</p>
        <form className={styles.search} onSubmit={e => { e.preventDefault(); search(query, destination.name); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Hotel, hostel, apê ou endereço" enterKeyHint="search" />
        </form>
        {searching && <p className={styles.muted}>Buscando...</p>}
        {searchError && <p className={styles.error}>{searchError}</p>}
        <div className={styles.listHead}><span>{results.length ? "Resultados" : `Sugestões em ${destination.name}`}</span></div>
        <div className={styles.options}>
          {(results.length ? results : suggestions).map(r => {
            const on = lodging?.lat === r.lat && lodging?.lng === r.lng && lodging?.name === r.name;
            return (
              <button key={`${r.name}${r.lat},${r.lng}`} type="button" className={styles.option} data-on={on} onClick={() => { setLodging(r); setResults([]); setQuery(""); }}>
                <span className={styles.tile}>🏨</span>
                <span className={styles.optionText}><strong>{r.name}</strong><small>{region(r) || destination.name}</small></span>
                <CheckMark on={on} />
              </button>
            );
          })}
        </div>
      </>
    );
    footer = (
      <>
        <button className={styles.cta} disabled={!lodging} onClick={() => go("grupo")}>Continuar</button>
        <button className={styles.link} onClick={() => { setLodging(null); go("grupo"); }}>Ainda não sei onde vou ficar</button>
      </>
    );
  }

  if (step === "grupo") {
    body = (
      <>
        <h1 className={styles.title}>Com quem<span>você vai?</span></h1>
        <div className={styles.bigGrid}>
          {COMPANY.map(c => (
            <button key={c.id} type="button" className={styles.bigCard} data-on={company === c.id} onClick={() => { setCompany(c.id); if (c.id === "sozinho") setPeople(1); else if (c.id === "casal") setPeople(2); else if (people < 2) setPeople(3); }}>
              <span className={styles.tile}>{c.emoji}</span>
              <strong>{c.label}</strong>
            </button>
          ))}
        </div>
        {company !== "sozinho" && company !== "casal" && (
          <div className={styles.panelRow}>
            <span><strong>Quantas pessoas?</strong><small>O app divide os gastos do grupo</small></span>
            <Counter value={people} min={2} max={30} onChange={setPeople} label="Pessoas" />
          </div>
        )}
      </>
    );
    footer = <button className={styles.cta} onClick={() => go("gostos")}>Continuar</button>;
  }

  if (step === "gostos") {
    body = (
      <>
        <h1 className={styles.title}>Do que vocês<span>mais gostam?</span></h1>
        <p className={styles.lead}>Escolha 3 ou mais. A IA prioriza esses lugares.</p>
        <div className={styles.likeGrid}>
          {INTERESTS.map(i => {
            const on = likes.includes(i.id);
            return (
              <button key={i.id} type="button" className={styles.likeCard} data-on={on} aria-pressed={on}
                onClick={() => setLikes(l => on ? l.filter(x => x !== i.id) : [...l, i.id])}>
                <span className={styles.tileSm}>{i.emoji}</span>
                <strong>{i.label}</strong>
              </button>
            );
          })}
        </div>
      </>
    );
    footer = (
      <button className={styles.cta} disabled={likes.length < 3} onClick={() => go("ritmo")}>
        Continuar <span className={styles.badgeCount}>{likes.length}</span>
      </button>
    );
  }

  if (step === "ritmo") {
    body = (
      <>
        <h1 className={styles.title}>Qual é o<span>ritmo de vocês?</span></h1>
        <div className={styles.options}>
          {PACES.map(p => (
            <button key={p.id} type="button" className={styles.paceCard} data-on={pace === p.id} onClick={() => setPace(p.id)}>
              <span className={styles.optionText}><strong>{p.label}</strong><small>{p.desc}</small></span>
              <span className={styles.bars} aria-hidden>
                {[1, 2, 3, 4, 5, 6].map(b => <i key={b} data-on={b <= p.bars} style={{ height: 8 + b * 4 }} />)}
              </span>
            </button>
          ))}
        </div>
        <p className={styles.label}>Vocês começam o dia</p>
        <div className={styles.segment} role="radiogroup">
          {STARTS.map(s => <button key={s} role="radio" aria-checked={startAt === s} onClick={() => setStartAt(s)}>{s}</button>)}
        </div>
      </>
    );
    footer = <button className={styles.cta} disabled={!pace || !startAt} onClick={() => go("estilo")}>Continuar</button>;
  }

  if (step === "estilo") {
    body = (
      <>
        <h1 className={styles.title}>Qual o estilo<span>do roteiro?</span></h1>
        <p className={styles.lead}>A IA monta todos os dias. Depois dá pra trocar qualquer passeio por texto, áudio ou foto.</p>
        <div className={styles.options}>
          {TIERS.map(t => (
            <button key={t.id} type="button" className={styles.option} data-on={tier === t.id} onClick={() => setTier(t.id)}>
              <span className={styles.tile}>{t.emoji}</span>
              <span className={styles.optionText}><strong>{t.label}</strong><small>{t.desc}</small></span>
              <CheckMark on={tier === t.id} />
            </button>
          ))}
        </div>
        {tier === "personalizado" && <AnexoRoteiro value={doc} onChange={setDoc} />}
        <label className={styles.wish}>
          <span className={styles.label}>{tier === "personalizado" ? (doc ? "Quer acrescentar algo? (opcional)" : "Ou conte o que vocês querem fazer") : "Algum pedido? (opcional)"}</span>
          <span className={styles.wishRow}>
            <textarea value={wish} onChange={e => setWish(e.target.value)} maxLength={300} rows={2}
              placeholder="Ex.: pôr do sol na praia, um dia de trilha, balada no sábado" />
            {voice.supported && !voice.listening && (
              <button type="button" className={styles.mic} onClick={voice.start} aria-label="Falar o pedido"><Icon name="mic" size={20} /></button>
            )}
          </span>
        </label>
        {voice.listening && <VoicePanel voice={voice} showTranscript confirmLabel="Usar texto" />}
        {voice.error && <p className={styles.error}>{voice.error}</p>}
      </>
    );
    footer = (
      <>
        <button className={styles.cta} disabled={tier === "personalizado" && !wish.trim() && !doc} onClick={() => build(trip)}>
          <Icon name="sparkle" size={18} /> Montar roteiro com IA
        </button>
        <p className={styles.fine}>{destination?.name} · {totalDays} {totalDays === 1 ? "dia" : "dias"} · {people} {people === 1 ? "pessoa" : "pessoas"}</p>
      </>
    );
  }

  if (step === "gerando") {
    body = (
      <div className={styles.genWrap}>
        <div className={styles.genCover} style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
          <span className={styles.chip}>🇧🇷 {destination?.name} · {totalDays} dias</span>
        </div>
        <div className={styles.genStatus}>
          <span className={styles.genAvatar} aria-hidden>✨</span>
          <p>
            {genPhase === "lugares" && "Procurando lugares reais na região..."}
            {genPhase === "ia" && (tier === "personalizado" && doc ? <>Lendo o seu roteiro e montando os <b>{totalDays} dias</b>.</> : <>Já tenho tudo. Montando seus <b>{totalDays} dias</b>.</>)}
            {genPhase === "erro" && (genError ?? "Não consegui montar o roteiro agora.")}
          </p>
        </div>
        <div className={styles.genMeta}><span>✓ Suas respostas</span><span>{places.length} lugares com foto</span></div>
        <ul className={styles.genList}>
          {places.map((p, i) => (
            <li key={p.name} style={{ animationDelay: `${i * 90}ms` }}>
              {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span className={styles.tile}>{CAT_EMOJI[p.category] ?? "📍"}</span>}
              <span className={styles.optionText}>
                <strong>{p.name}</strong>
                <span className={styles.tags}>
                  <b data-cat={p.category}>{CAT_EMOJI[p.category] ?? "📍"} {CAT_LABEL[p.category] ?? "Atração"}</b>
                  <span>{p.cost === 0 ? "Grátis" : "$".repeat(p.cost)}</span>
                </span>
              </span>
            </li>
          ))}
          {genPhase !== "erro" && [0, 1, 2].map(i => <li key={`sk${i}`} className={styles.skeleton}><span /><span><i /><i /></span></li>)}
        </ul>
      </div>
    );
    footer = genPhase === "erro" ? (
      <>
        <button className={styles.cta} onClick={() => build(trip)}>Tentar de novo</button>
        <button className={styles.link} onClick={() => go("amigos")}>Pular, monto o roteiro depois</button>
      </>
    ) : (
      <div className={styles.genBar}>
        <span className={styles.spinner} aria-hidden />
        <span>{genPhase === "lugares" ? "Buscando os lugares..." : "A IA está montando os dias..."}</span>
        <button type="button" onClick={stop}>■ Parar</button>
      </div>
    );
  }

  if (step === "pronto" && destination && tripStart && tripEnd) {
    const ritmo = PACES.find(p => p.id === pace)?.label ?? "";
    body = (
      <>
        <h1 className={styles.title}>Tudo pronto{firstName ? "," : "!"}<span>{firstName ? `${firstName}.` : "Boa viagem."}</span></h1>
        <div className={styles.cover} style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
          <span className={styles.coverBadge}><CheckMark on /> Roteiro completo</span>
          <div className={styles.coverText}>
            <strong>🇧🇷 {destination.name}</strong>
            <small>{shortDate(tripStart)} → {shortDate(tripEnd)} · {ritmo} · {likes.length} interesses</small>
          </div>
        </div>
        <div className={styles.stats}>
          <div><strong>{itemCount}</strong><small>lugares escolhidos pra vocês</small></div>
          <div><strong>{totalDays} {totalDays === 1 ? "dia" : "dias"}</strong><small>roteirizados dia a dia</small></div>
          <div><strong>{TIERS.find(t => t.id === tier)?.emoji} {TIERS.find(t => t.id === tier)?.label}</strong><small>estilo do roteiro</small></div>
          <div><strong>{people}</strong><small>{people === 1 ? "pessoa" : "pessoas, gastos divididos"}</small></div>
        </div>
        <p className={styles.label}>Já está tudo montado</p>
        <ul className={styles.checks}>
          <li><CheckMark on /> Roteiro dia a dia no seu ritmo</li>
          <li><CheckMark on /> Votação: quem vai em cada passeio</li>
          <li><CheckMark on /> Gastos e orçamento do grupo</li>
          <li><CheckMark on /> Mapa e IA para ajustar por voz ou foto</li>
        </ul>
      </>
    );
    footer = <button className={styles.cta} onClick={() => go("amigos")}>Continuar →</button>;
  }

  if (step === "amigos" && trip) {
    body = (
      <>
        <h1 className={styles.title}>Chama<span>a galera 👋</span></h1>
        <p className={styles.lead}>Manda o link no grupo. Quem entrar já vota nos passeios.</p>
        <div className={styles.panel}><ConvidarAmigos trip={trip} canInvite /></div>
      </>
    );
    footer = (
      <>
        <button className={styles.cta} onClick={onDone}>Ver minha viagem</button>
        <button className={styles.link} onClick={onDone}>Convido depois</button>
      </>
    );
  }

  const showTop = qIndex >= 0;

  return (
    <div className={styles.screen}>
      {showTop && (
        <header className={styles.top}>
          {(qIndex > 0 || onClose) && !trip ? (
            <button className={styles.backBtn} onClick={back} aria-label={qIndex > 0 ? "Voltar" : "Fechar"}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
            </button>
          ) : <span className={styles.backBtn} aria-hidden />}
          <div className={styles.progress} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <i style={{ width: `${progress * 100}%` }} />
          </div>
        </header>
      )}
      <main className={styles.body} key={step}>{body}</main>
      <footer className={styles.footer}>{footer}</footer>
    </div>
  );
}
