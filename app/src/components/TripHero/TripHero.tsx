import { useCallback, useState } from "react";
import { Icon } from "../Icon";
import { Sheet } from "../Sheet/Sheet";
import { PlaceSearch } from "../PlaceSearch";
import { useTrip } from "../../hooks/useTrip";
import { distanceKm, type GeoResult } from "../../lib/places";
import { formatDay, memberLabel, type Trip } from "../../lib/trip-context";
import { EditarViagem } from "../EditarViagem/EditarViagem";
import { useAuth } from "../../hooks/useAuth";
import { Avatar } from "../Sheet/Sheet";
import { resolverAeroporto } from "../../lib/aeroportos";
import styles from "./TripHero.module.css";

// Código de aeroporto para o cartão de embarque; cidade sem aeroporto mostra as 3 primeiras letras
function airportCode(city: string): string {
  const found = resolverAeroporto(city);
  if (found?.codes[0]) return found.codes[0];
  return city.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "---";
}

interface Props {
  trip: Trip;
  onBack: () => void;
  onInvite: () => void;
  onBudget: () => void;
  onChangeItinerary: () => void;
  onAskAI: () => void;
}

type Editing = "origin" | "destination" | null;

export function TripHero({ trip, onBack, onInvite, onBudget, onChangeItinerary, onAskAI }: Props) {
  const { user } = useAuth();
  const [editTrip, setEditTrip] = useState(false);
  const closeEditTrip = useCallback(() => setEditTrip(false), []);
  const { members, updateTrip } = useTrip();
  const [editing, setEditing] = useState<Editing>(null);
  const [error, setError]     = useState<string | null>(null);

  async function pick(r: GeoResult) {
    setError(null);
    try {
      await updateTrip(trip.id, editing === "origin"
        ? { origin: r.name, origin_lat: r.lat, origin_lng: r.lng }
        : { destination: r.name, destination_lat: r.lat, destination_lng: r.lng });
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar.");
    }
  }

  const hasCoords = trip.origin_lat !== null && trip.origin_lng !== null && trip.destination_lat !== null && trip.destination_lng !== null;
  const from = hasCoords ? { lat: trip.origin_lat as number, lng: trip.origin_lng as number } : null;
  const to   = hasCoords ? { lat: trip.destination_lat as number, lng: trip.destination_lng as number } : null;
  const km   = from && to ? Math.round(distanceKm(from, to)) : null;

  return (
    <>
      <section className={styles.hero}>
        <header className={styles.head}>
          <button type="button" className={styles.back} onClick={onBack}><Icon name="chevron" size={18} /> Início</button>
          <h1>{trip.name}</h1>
          {user?.id === trip.created_by && (
            <button type="button" className={styles.back} data-edit onClick={() => setEditTrip(true)}>Editar nome e datas</button>
          )}
        </header>
        <div className={styles.pass}>
          <div className={styles.routeCard}>
            <button className={styles.place} onClick={() => setEditing("origin")} aria-label={`Trocar partida (${trip.origin})`}>
              <small>Partida · <b>trocar</b></small>
              <strong className={styles.code}>{airportCode(trip.origin)}</strong>
              <span className={styles.city}>{trip.origin}</span>
            </button>
            <div className={styles.flight} aria-hidden>
              <span className={styles.dots} />
              <Icon name="plane" size={18} />
              {km !== null && <small>{km.toLocaleString("pt-BR")} km</small>}
            </div>
            <button className={`${styles.place} ${styles.placeEnd}`} onClick={() => setEditing("destination")} aria-label={`Trocar chegada (${trip.destination})`}>
              <small>Chegada · <b>trocar</b></small>
              <strong className={styles.code}>{airportCode(trip.destination)}</strong>
              <span className={styles.city}>{trip.destination}</span>
            </button>
          </div>

          <div className={styles.perforation} aria-hidden />

          <dl className={styles.stub}>
            <div><dt>Ida</dt><dd>{formatDay(trip.start_date, { day: "2-digit", month: "short" }).replace(".", "")}</dd></div>
            <div><dt>Volta</dt><dd>{formatDay(trip.end_date, { day: "2-digit", month: "short" }).replace(".", "")}</dd></div>
            <div><dt>Passeio</dt><dd>{trip.hours_per_day}h/dia</dd></div>
          </dl>
        </div>

        <div className={styles.members}>
          <div className={styles.avatars}>
            {members.slice(0, 6).map(m => (
              <span key={m.user_id} className={styles.avatarRing} title={memberLabel(m)}>
                <Avatar name={m.name} url={m.avatar_url} />
              </span>
            ))}
          </div>
          <span className={styles.count}>{members.length} no grupo</span>
          <button className={styles.inviteMini} onClick={onInvite}><Icon name="plus" size={14} /> Convidar</button>
        </div>

        <div className={styles.actions}>
          <button className={styles.primary} onClick={onChangeItinerary}><Icon name="sparkle" size={16} /> Mudar roteiro</button>
          <button className={styles.secondary} onClick={onAskAI}><Icon name="mic" size={16} /> Ajustar com IA</button>
          <button className={styles.ghost} onClick={onBudget}>Quanto vai custar?</button>
        </div>
      </section>

      {editTrip && <EditarViagem trip={trip} onClose={closeEditTrip} />}

      {editing && (
        <Sheet title={editing === "origin" ? "Trocar local de partida" : "Trocar local de chegada"} onClose={() => setEditing(null)}>
          <PlaceSearch
            placeholder={editing === "origin" ? "De onde vocês saem?" : "Para onde vocês vão?"}
            autoFocus
            onPick={pick}
          />
          {editing === "destination" && (
            <p className={styles.note}>Trocando o destino, use "Mudar roteiro" para a IA montar os passeios da nova cidade.</p>
          )}
          {error && <p className={styles.error}>{error}</p>}
        </Sheet>
      )}
    </>
  );
}
