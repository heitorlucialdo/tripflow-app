import { useMemo, useState } from "react";
import { Sheet } from "../Sheet/Sheet";
import { Icon, type IconName } from "../Icon";
import type { ItemCategory } from "../../lib/api";
import { useTripRows } from "../../hooks/useTripRows";
import { supabase } from "../../lib/supabase";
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
  duration_min: number | null;
  image_url: string | null;
}

export const CATEGORY_INFO: Record<ItemCategory, { label: string; icon: IconName }> = {
  passeio:     { label: "Passeio",     icon: "sun" },
  restaurante: { label: "Restaurante", icon: "fork" },
  bar:         { label: "Bar",         icon: "glass" },
  balada:      { label: "Balada",      icon: "music" },
  cafe:        { label: "Café",        icon: "coffee" },
  transporte:  { label: "Transporte",  icon: "plane" },
};

export const costLabel = (c: number) => (c === 0 ? "Grátis" : "$".repeat(c));

function duration(min: number | null): string | null {
  if (!min) return null;
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m}min`;
}

interface Place {
  display_name: string;
  lat: string;
  lon: string;
}

function sortItems(items: ItineraryItem[]): ItineraryItem[] {
  return [...items].sort((a, b) => a.position - b.position || (a.start_time ?? "").localeCompare(b.start_time ?? ""));
}

// Busca gratuita do OpenStreetMap; só roda quando a pessoa toca em "Buscar",
// para respeitar o limite de 1 consulta por segundo do serviço.
async function searchPlaces(query: string): Promise<Place[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=pt-BR&q=${encodeURIComponent(query)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("busca");
  return await res.json() as Place[];
}

export function RoteiroViagem({ trip, onAskAI }: { trip: Trip; onAskAI?: () => void }) {
  const days = useMemo(() => tripDays(trip), [trip]);
  const today = toDayString(new Date());
  const [day, setDay] = useState(days.includes(today) ? today : days[0]);
  const { rows, loading } = useTripRows<ItineraryItem>("itinerary_items", trip.id, [
    { column: "day" }, { column: "position" },
  ]);

  const [adding, setAdding]     = useState(false);
  const [title, setTitle]       = useState("");
  const [time, setTime]         = useState("");
  const [notes, setNotes]       = useState("");
  const [place, setPlace]       = useState<Place | null>(null);
  const [results, setResults]   = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const [menuFor, setMenuFor]   = useState<ItineraryItem | null>(null);

  const items = sortItems(rows.filter(r => r.day === day));

  function resetForm() {
    setTitle(""); setTime(""); setNotes(""); setPlace(null); setResults([]); setAdding(false);
  }

  async function search() {
    if (!title.trim()) return;
    setSearching(true); setError(null);
    try {
      const found = await searchPlaces(`${title.trim()}, ${trip.destination}`);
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
      address: place?.display_name ?? null,
      lat: place ? Number(place.lat) : null,
      lng: place ? Number(place.lon) : null,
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
      <div className={styles.head}>
        <h2 className={styles.title}>Roteiro</h2>
        <span className={styles.count}>{items.length} {items.length === 1 ? "parada" : "paradas"} no dia</span>
      </div>

      <div className={styles.days} role="tablist" aria-label="Dias da viagem">
        {days.map((d, i) => (
          <button key={d} role="tab" aria-selected={d === day} className="chip" onClick={() => setDay(d)}>
            Dia {i + 1}
            <span className={styles.dayDate}>{formatDay(d, { weekday: "short" })}</span>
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

      <ol className={styles.list}>
        {items.map((item, idx) => (
          <li key={item.id} className={styles.item}>
            <div className={styles.itemMain} data-first={idx === 0 || undefined}>
              {item.image_url
                ? <img className={styles.thumb} src={item.image_url} alt="" loading="lazy" />
                : <span className={styles.thumb} data-cat={item.category}><Icon name={CATEGORY_INFO[item.category]?.icon ?? "pin"} size={20} /></span>}
              <div className={styles.itemText}>
                <span className={styles.itemTags}>
                  {item.start_time && <b data-cat={item.category}>{item.start_time.slice(0, 5)}</b>}
                  <span className={styles.first}>{CATEGORY_INFO[item.category]?.label ?? "Passeio"}</span>
                  <span>{costLabel(item.cost_level)}</span>
                  {duration(item.duration_min) && <span>{duration(item.duration_min)}</span>}
                </span>
                <span className={styles.itemTitle}>{item.title}</span>
                                {item.notes && <span className={styles.itemNotes}>{item.notes}</span>}
              </div>
            </div>
            <button className={styles.more} onClick={() => setMenuFor(item)} aria-label={`Opções de ${item.title}`}>
              <Icon name="more" size={22} />
            </button>
          </li>
        ))}
      </ol>

      {adding ? (
        <form className={styles.form} onSubmit={addItem}>
          <div className={styles.row}>
            <input className="input" value={title} onChange={e => { setTitle(e.target.value); setPlace(null); }}
              placeholder="Lugar ou atividade" maxLength={120} autoFocus required />
            <button type="button" className="btn btn-secondary" onClick={search} disabled={!title.trim() || searching}>
              {searching ? "..." : "Buscar"}
            </button>
          </div>

          {results.length > 0 && !place && (
            <ul className={styles.results}>
              {results.map(r => (
                <li key={`${r.lat},${r.lon}`}>
                  <button type="button" className={styles.result} onClick={() => { setPlace(r); setResults([]); }}>
                    {r.display_name}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {place && <p className={styles.picked}><Icon name="pin" size={14} /> {place.display_name}</p>}

          <div className={styles.row}>
            <input className="input" type="time" value={time} onChange={e => setTime(e.target.value)} aria-label="Horário" style={{ maxWidth: 130 }} />
            <input className="input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Observação (opcional)" maxLength={200} />
          </div>
          <div className={styles.row}>
            <button type="button" className="btn btn-secondary" onClick={resetForm}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={!title.trim()}>Adicionar ao dia</button>
          </div>
        </form>
      ) : (
        <div className={styles.addRow}>
          {onAskAI && (
            <button className="btn btn-primary" onClick={onAskAI}>
              <Icon name="sparkle" size={18} /> Pedir à IA
            </button>
          )}
          <button className="btn btn-secondary" onClick={() => setAdding(true)}>
            <Icon name="plus" size={18} /> Adicionar
          </button>
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}
      {adding && <p className={styles.credit}>Busca de lugares: © OpenStreetMap</p>}

      {menuFor && (
        <Sheet title={menuFor.title} onClose={() => setMenuFor(null)}>
          <div className={styles.menu}>
            {menuFor.lat !== null && menuFor.lng !== null && (
              <a className={styles.menuItem} target="_blank" rel="noopener noreferrer"
                href={`https://www.google.com/maps/search/?api=1&query=${menuFor.lat},${menuFor.lng}`}>
                <Icon name="pin" size={22} /> Abrir no mapa
              </a>
            )}
            <button className={styles.menuItem} disabled={items[0]?.id === menuFor.id}
              onClick={() => { move(menuFor, -1); setMenuFor(null); }}>
              <Icon name="up" size={22} /> Subir
            </button>
            <button className={styles.menuItem} disabled={items[items.length - 1]?.id === menuFor.id}
              onClick={() => { move(menuFor, 1); setMenuFor(null); }}>
              <Icon name="down" size={22} /> Descer
            </button>
            <label className={styles.menuItem}>
              <Icon name="calendar" size={22} /> Mover para
              <select className={styles.menuSelect} value={menuFor.day}
                onChange={e => { changeDay(menuFor, e.target.value); setMenuFor(null); }}>
                {days.map((d, i) => <option key={d} value={d}>Dia {i + 1}</option>)}
              </select>
            </label>
            <button className={`${styles.menuItem} ${styles.danger}`} onClick={() => { remove(menuFor); setMenuFor(null); }}>
              <Icon name="trash" size={22} /> Remover do roteiro
            </button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
