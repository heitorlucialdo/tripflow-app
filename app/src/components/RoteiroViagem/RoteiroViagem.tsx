import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { PrecoPasseio } from "../PrecoPasseio/PrecoPasseio";
import { HorarioPasseio } from "../HorarioPasseio/HorarioPasseio";
import { ConfirmarApagar } from "../ConfirmarApagar/ConfirmarApagar";
import { Icon, type IconName } from "../Icon";
import type { ItemCategory } from "../../lib/api";
import { useTripRows } from "../../hooks/useTripRows";
import { useExpandable } from "../../hooks/useExpandable";
import { COST_PRICE, geocode, placeDetails, type CostLevel, type GeoResult, type PlaceDetails } from "../../lib/places";
import { directionsUrl, formatKm, formatMin, type Leg } from "../../lib/rotas";
import { useDayRoute } from "../../hooks/useDayRoute";
import { supabase } from "../../lib/supabase";
import { hideKeyboard } from "../../lib/keyboard";
import { formatDay, tripDays, toDayString, type Trip } from "../../lib/trip-context";
import styles from "./RoteiroViagem.module.css";

export interface ItineraryItem {
  id: string;
  day: string;
  position: number;
  title: string;
  start_time: string | null;
  notes: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  category: ItemCategory;
  cost_level: number;
  price_per_person: number | null;
  duration_min: number | null;
  image_url: string | null;
}

export const CATEGORY_INFO: Record<ItemCategory, { label: string; icon: IconName; emoji: string }> = {
  passeio:     { label: "Passeio",     icon: "sun", emoji: "📍" },
  restaurante: { label: "Restaurante", icon: "fork", emoji: "🍽️" },
  bar:         { label: "Bar",         icon: "glass", emoji: "🍸" },
  balada:      { label: "Balada",      icon: "music", emoji: "🪩" },
  cafe:        { label: "Café",        icon: "coffee", emoji: "☕" },
  transporte:  { label: "Transporte",  icon: "plane", emoji: "✈️" },
};

const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: Number.isInteger(v) ? 0 : 2 });

export function costLabel({ cost_level, price_per_person }: Pick<ItineraryItem, "cost_level" | "price_per_person">): string {
  if (price_per_person !== null) return price_per_person === 0 ? "Grátis" : reais(price_per_person);
  return cost_level === 0 ? "Grátis" : "$".repeat(cost_level);
}

function duration(min: number | null): string | null {
  if (!min) return null;
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m}min`;
}

// Faixa por pessoa a partir dos mesmos níveis que a IA usa para montar o roteiro
function priceRange(level: number): string {
  if (level <= 0) return "Grátis";
  const c = Math.min(level, 3) as CostLevel;
  if (c === 3) return `A partir de R$ ${COST_PRICE[2]} por pessoa`;
  if (c === 1) return `Até R$ ${COST_PRICE[1]} por pessoa`;
  return `R$ ${COST_PRICE[1]} a ${COST_PRICE[2]} por pessoa`;
}

interface CardProps {
  item: ItineraryItem;
  city: string;
  first: boolean;
  last: boolean;
  days: string[];
  onMove: (dir: -1 | 1) => void;
  onChangeDay: (day: string) => void;
  onRemove: () => void;
  onTime: (time: string | null) => Promise<boolean>;
}

function ItemCard({ item, city, first, last, days, onMove, onChangeDay, onRemove, onTime }: CardProps) {
  const { open, toggle, ref } = useExpandable<HTMLLIElement>(`roteiro:${item.id}`);
  const [details, setDetails] = useState<PlaceDetails | null>(null);
  const info = CATEGORY_INFO[item.category] ?? CATEGORY_INFO.passeio;

  useEffect(() => {
    if (!open || details) return;
    let alive = true;
    placeDetails(item.title, city, item.image_url).then((d) => { if (alive) setDetails(d); });
    return () => { alive = false; };
  }, [open, details, item.title, city, item.image_url]);

  // Espera a animação abrir para rolar só o necessário até o cartão inteiro aparecer
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 340);
    return () => window.clearTimeout(t);
  }, [open, ref]);

  const photos = details?.photos ?? (item.image_url ? [item.image_url] : []);

  return (
    <li ref={ref} className={styles.item} data-open={open}>
      <button type="button" className={styles.itemMain} onClick={toggle} aria-expanded={open}>
        {item.image_url
          ? <img className={styles.thumb} src={item.image_url} alt="" loading="lazy" />
          : <span className={styles.thumb} data-cat={item.category} aria-hidden>{info.emoji}</span>}
        <span className={styles.itemText}>
          <span className={styles.itemTags}>
            <i className={styles.timePill}>{item.start_time ? item.start_time.slice(0, 5) : "--:--"}</i>
            <b data-cat={item.category}>{info.label}</b>
            <span>{costLabel(item)}</span>
          </span>
          <span className={styles.itemTitle}>{item.title}</span>
          {item.address && <span className={styles.itemMeta}>{item.address}</span>}
        </span>
        <span className={styles.chevron} aria-hidden><Icon name="down" size={18} /></span>
      </button>

      <div className={styles.panel} aria-hidden={!open} inert={!open}>
        <div className={styles.panelInner}>
          {!details && <div className={styles.gallery}><span className={styles.photoSkeleton} /><span className={styles.photoSkeleton} /></div>}
          {details && photos.length > 0 && (
            <div className={styles.gallery}>
              {photos.map((src) => <img key={src} className={styles.photo} src={src} alt={item.title} loading="lazy" />)}
            </div>
          )}

          {item.notes && <p className={styles.desc}>{item.notes}</p>}
          {details?.summary && <p className={styles.about}><b>Sobre o lugar</b>{details.summary}</p>}

          <dl className={styles.facts}>
            <div>
              <dt>{item.price_per_person === null ? "💰 Valor médio" : "💰 Valor"}</dt>
              <dd>{item.price_per_person === null ? priceRange(item.cost_level) : item.price_per_person === 0 ? "Grátis" : `${reais(item.price_per_person)} por pessoa`}</dd>
            </div>
            {duration(item.duration_min) && <div><dt>⏱️ Tempo</dt><dd>{duration(item.duration_min)}</dd></div>}
            {item.start_time && <div><dt>🕒 Horário</dt><dd>{item.start_time.slice(0, 5)}</dd></div>}
          </dl>
          <HorarioPasseio title={item.title} time={item.start_time} onSave={onTime} />
          <PrecoPasseio itemId={item.id} title={item.title} price={item.price_per_person} />

          {item.lat !== null && item.lng !== null && (
            <a className={styles.mapBtn} target="_blank" rel="noopener noreferrer"
              href={`https://www.google.com/maps/search/?api=1&query=${item.lat},${item.lng}`}>
              <Icon name="pin" size={16} /> Ver no mapa
            </a>
          )}

          <div className={styles.itemActions}>
            <button className={styles.iconBtn} onClick={() => onMove(-1)} disabled={first} aria-label="Subir">
              <Icon name="up" size={16} />
            </button>
            <button className={styles.iconBtn} onClick={() => onMove(1)} disabled={last} aria-label="Descer">
              <Icon name="down" size={16} />
            </button>
            <select className={styles.daySelect} value={item.day} onChange={e => onChangeDay(e.target.value)} aria-label="Mover para outro dia">
              {days.map((d, i) => <option key={d} value={d}>Dia {i + 1}</option>)}
            </select>
            <button className={styles.iconBtn} onClick={onRemove} aria-label="Remover">
              <Icon name="trash" size={16} />
            </button>
          </div>

          {details && (photos.length > 0 || details.summary) && (
            <p className={styles.credit}>Fotos e resumo: Google, Wikimedia Commons e Wikipédia</p>
          )}
        </div>
      </div>
    </li>
  );
}

type LocatedItem = ItineraryItem & { lat: number; lng: number };
const hasPlace = (i: ItineraryItem): i is LocatedItem => i.lat !== null && i.lng !== null;

function LegRow({ from, to, leg }: { from: LocatedItem; to: LocatedItem; leg: Leg | null | undefined }) {
  if (leg === undefined) return <li className={styles.leg}><span>Calculando caminho...</span></li>;
  return (
    <li className={styles.leg}>
      <a href={directionsUrl(from, to, leg?.mode ?? "carro")} target="_blank" rel="noopener noreferrer"
        aria-label={`Abrir caminho de ${from.title} até ${to.title}`}>
        {leg
          ? <>{leg.mode === "pe" ? "🚶" : "🚗"} <b>{formatMin(leg.min)}</b> {leg.mode === "pe" ? "a pé" : "de carro"} · {formatKm(leg.km)}</>
          : "Ver caminho no Google Maps"}
      </a>
    </li>
  );
}

function sortItems(items: ItineraryItem[]): ItineraryItem[] {
  return [...items].sort((a, b) => a.position - b.position || (a.start_time ?? "").localeCompare(b.start_time ?? ""));
}

export function RoteiroViagem({ trip, onAskAI }: { trip: Trip; onAskAI?: () => void }) {
  const days = useMemo(() => tripDays(trip), [trip]);
  const today = toDayString(new Date());
  const [day, setDay] = useState(days.includes(today) ? today : days[0]);
  const { rows, loading } = useTripRows<ItineraryItem>("itinerary_items", trip.id, [
    { column: "day" }, { column: "position" },
  ]);

  const [removing, setRemoving] = useState<ItineraryItem | null>(null);
  const closeRemoving = useCallback(() => setRemoving(null), []);
  const [adding, setAdding]     = useState(false);
  const [title, setTitle]       = useState("");
  const [time, setTime]         = useState("");
  const [notes, setNotes]       = useState("");
  const [place, setPlace]       = useState<GeoResult | null>(null);
  const [results, setResults]   = useState<GeoResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError]       = useState<string | null>(null);

  const items = sortItems(rows.filter(r => r.day === day));
  const stops = items.filter(hasPlace);
  const { legs, total } = useDayRoute(stops);
  const countByDay = (d: string) => rows.filter(r => r.day === d).length;

  function resetForm() {
    setTitle(""); setTime(""); setNotes(""); setPlace(null); setResults([]); setAdding(false);
  }

  async function search() {
    if (!title.trim()) return;
    hideKeyboard();
    setSearching(true); setError(null);
    try {
      const near = trip.destination_lat !== null && trip.destination_lng !== null
        ? { lat: trip.destination_lat, lng: trip.destination_lng } : undefined;
      const found = await geocode(`${title.trim()}, ${trip.destination}`, near);
      setResults(found);
      if (found.length === 0) setError("Nenhum lugar encontrado. Você pode salvar só com o nome.");
    } catch {
      setError("Busca indisponível agora. Você pode salvar só com o nome.");
    } finally {
      setSearching(false);
    }
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setError(null);
    const nextPos = items.reduce((m, i) => Math.max(m, i.position), -1) + 1;
    const { error: err } = await supabase.from("itinerary_items").insert({
      trip_id: trip.id,
      day,
      position: nextPos,
      title: title.trim(),
      start_time: time || null,
      notes: notes.trim() || null,
      address: place?.label ?? null,
      lat: place?.lat ?? null,
      lng: place?.lng ?? null,
    });
    if (err) { setError("Não foi possível adicionar."); return; }
    resetForm();
  }

  async function move(item: ItineraryItem, dir: -1 | 1) {
    const idx = items.findIndex(i => i.id === item.id);
    const other = items[idx + dir];
    if (!other) return;
    // Reatribui posições sequenciais para não depender de valores repetidos.
    const reordered = [...items];
    reordered[idx] = other;
    reordered[idx + dir] = item;
    const changes = reordered
      .map((it, pos) => ({ it, pos }))
      .filter(({ it, pos }) => it.position !== pos);
    const results2 = await Promise.all(changes.map(({ it, pos }) =>
      supabase.from("itinerary_items").update({ position: pos }).eq("id", it.id),
    ));
    if (results2.some(r => r.error)) setError("Não foi possível reordenar.");
  }

  // O dia segue o relógio: quem mudou de horário vai para o lugar certo na lista
  async function changeTime(item: ItineraryItem, next: string | null): Promise<boolean> {
    const { data, error: err } = await supabase.from("itinerary_items").update({ start_time: next }).eq("id", item.id).select("id");
    if (err || !data?.length) return false;
    const key = (i: ItineraryItem) => i.start_time?.slice(0, 5) ?? "99";
    const ordered = items.map(i => (i.id === item.id ? { ...i, start_time: next } : i)).sort((a, b) => key(a).localeCompare(key(b)));
    const saved = await Promise.all(ordered
      .map((it, pos) => ({ it, pos }))
      .filter(({ it, pos }) => it.position !== pos)
      .map(({ it, pos }) => supabase.from("itinerary_items").update({ position: pos }).eq("id", it.id)));
    if (saved.some(r => r.error)) setError("O horário foi salvo, mas não foi possível reordenar o dia.");
    return true;
  }

  async function changeDay(item: ItineraryItem, newDay: string) {
    const target = rows.filter(r => r.day === newDay);
    const pos = target.reduce((m, i) => Math.max(m, i.position), -1) + 1;
    const { error: err } = await supabase.from("itinerary_items").update({ day: newDay, position: pos }).eq("id", item.id);
    if (err) setError("Não foi possível mover.");
  }

  async function remove(item: ItineraryItem) {
    const { error: err } = await supabase.from("itinerary_items").delete().eq("id", item.id);
    if (err) setError("Não foi possível remover.");
  }

  return (
    <section className={styles.section}>
      <h2 className="section-title">O roteiro</h2>

      <div className={styles.days} role="tablist" aria-label="Dias da viagem">
        {days.map((d, i) => (
          <button
            key={d}
            role="tab"
            aria-selected={d === day}
            className={`${styles.day} ${d === day ? styles.dayActive : ""}`}
            onClick={() => setDay(d)}
          >
            <span className={styles.dayNum}>Dia {i + 1}</span>
            <span className={styles.dayDate}>{formatDay(d, { weekday: "short", day: "2-digit", month: "2-digit" })}</span>
            {countByDay(d) > 0 && <span className={styles.dayCount}>{countByDay(d)}</span>}
          </button>
        ))}
      </div>

      {loading && <p className={styles.empty}>Carregando roteiro...</p>}
      {!loading && rows.length === 0 && onAskAI && (
        <p className={styles.empty}>Ainda não tem roteiro. Toque em "Mudar roteiro" lá em cima e a IA monta todos os dias.</p>
      )}
      {!loading && rows.length > 0 && items.length === 0 && !adding && (
        <p className={styles.empty}>Nada planejado para este dia ainda. Qualquer pessoa do grupo pode adicionar.</p>
      )}

      {total && (
        <p className={styles.routeTotal}>
          Deslocamento do dia: <b>{formatMin(total.min)}</b> · {formatKm(total.km)}
          {stops.length < items.length && <span>Sem contar {items.length - stops.length === 1 ? "1 passeio" : `${items.length - stops.length} passeios`} sem local no mapa.</span>}
        </p>
      )}

      <ol className={styles.list}>
        {items.map((item, idx) => {
          const stop = stops.findIndex(s => s.id === item.id);
          return (
            <Fragment key={item.id}>
              {stop > 0 && <LegRow from={stops[stop - 1]} to={stops[stop]} leg={legs[stop - 1]} />}
              <ItemCard
                item={item}
                city={trip.destination}
                first={idx === 0}
                last={idx === items.length - 1}
                days={days}
                onMove={(dir) => move(item, dir)}
                onChangeDay={(d) => changeDay(item, d)}
                onRemove={() => setRemoving(item)}
                onTime={(t) => changeTime(item, t)}
              />
            </Fragment>
          );
        })}
      </ol>

      {removing && (
        <ConfirmarApagar
          title={`Apagar "${removing.title}"?`}
          text="O passeio e os votos dele somem para o grupo todo. Não dá para desfazer."
          onConfirm={() => remove(removing)}
          onClose={closeRemoving}
        />
      )}

      {adding ? (
        <form className={styles.form} onSubmit={addItem}>
          <div className={styles.row}>
            <input className={styles.input} value={title} onChange={e => { setTitle(e.target.value); setPlace(null); }}
              placeholder="Lugar ou atividade" maxLength={120} autoFocus required enterKeyHint="search"
              onKeyDown={e => { if (e.key === "Enter" && !place) { e.preventDefault(); search(); } }} />
            <button type="button" className={styles.secondaryBtn} onClick={search} disabled={!title.trim() || searching}>
              {searching ? "..." : "Buscar"}
            </button>
          </div>

          {results.length > 0 && !place && (
            <ul className={styles.results}>
              {results.map(r => (
                <li key={`${r.lat},${r.lng}`}>
                  <button type="button" className={styles.result} onClick={() => { setPlace(r); setResults([]); }}>
                    {r.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {place && <p className={styles.picked}><Icon name="pin" size={14} /> {place.label}</p>}

          <div className={styles.row}>
            <input className={styles.input} type="time" value={time} onChange={e => setTime(e.target.value)} aria-label="Horário" style={{ maxWidth: 130 }} />
            <input className={styles.input} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Observação (opcional)" maxLength={200} />
          </div>
          <div className={styles.row}>
            <button type="button" className={styles.secondaryBtn} onClick={resetForm}>Cancelar</button>
            <button type="submit" className={styles.primaryBtn} disabled={!title.trim()}>Adicionar ao dia</button>
          </div>
        </form>
      ) : (
        <div className={styles.addRow}>
          {onAskAI && (
            <button className={styles.aiBtn} onClick={onAskAI}>
              <Icon name="sparkle" size={18} /> Pedir à IA
            </button>
          )}
          <button className={styles.addBtn} onClick={() => setAdding(true)}>
            <Icon name="plus" size={18} /> Adicionar manual
          </button>
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}
      <p className={styles.credit}>Lugares e rotas: © OpenStreetMap. Tempos sem contar o trânsito.</p>
    </section>
  );
}
