import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Icon } from "../Icon";
import { Avatar } from "../Sheet/Sheet";
import { CATEGORY_INFO, type ItineraryItem } from "../RoteiroViagem/RoteiroViagem";
import { useAuth } from "../../hooks/useAuth";
import { useTrip } from "../../hooks/useTrip";
import { useTripBalance } from "../../hooks/useTripBalance";
import { useTripRows } from "../../hooks/useTripRows";
import { cityPhoto, geocode } from "../../lib/places";
import { brl } from "../../lib/money";
import { formatDay, memberLabel, parseDay, toDayString, tripDays, type Trip } from "../../lib/trip-context";
import styles from "./Home.module.css";

// Three.js é pesado: só baixa quando a home da viagem aparece
const GlobeRotas = lazy(() => import("../GlobeRotas/GlobeRotas").then(m => ({ default: m.GlobeRotas })));

interface VoteRow { item_id: string; user_id: string }

interface Props {
  trip: Trip;
  onInvite: () => void;
  onRoteiro: () => void;
  onVotar: () => void;
  onGastos: () => void;
  onMontarRoteiro: () => void;
}

const DAY_MS = 86_400_000;

function countdown(trip: Trip, today: string): string {
  if (today > trip.end_date) return "Viagem concluída";
  if (today >= trip.start_date) {
    const days = tripDays(trip);
    return `Dia ${days.indexOf(today) + 1} de ${days.length}`;
  }
  const n = Math.round((parseDay(trip.start_date).getTime() - parseDay(today).getTime()) / DAY_MS);
  return n === 1 ? "É amanhã!" : `Faltam ${n} dias`;
}

const shortDate = (day: string) => formatDay(day, { day: "numeric", month: "short" }).replace(/ de /g, " ").replace(".", "");

function whenLabel(item: ItineraryItem, today: string): string {
  const day = item.day === today ? "Hoje" : formatDay(item.day, { weekday: "short", day: "numeric", month: "short" }).replace(/ de /g, " ").replace(/\./g, "");
  return item.start_time ? `${day}, ${item.start_time.slice(0, 5)}` : day;
}

export function Home({ trip, onInvite, onRoteiro, onVotar, onGastos, onMontarRoteiro }: Props) {
  const { user } = useAuth();
  const { members, updateTrip } = useTrip();
  const me = user?.id ?? "";
  const [photo, setPhoto] = useState<string | null>(null);

  const now = new Date();
  const today = toDayString(now);
  const clock = now.toTimeString().slice(0, 5);

  const itinerary   = useTripRows<ItineraryItem>("itinerary_items", trip.id, [{ column: "day" }, { column: "position" }]);
  const votes       = useTripRows<VoteRow>("itinerary_votes", trip.id);
  const money       = useTripBalance(trip.id);
  const sources = [itinerary, votes];
  const loading = !user || sources.some(s => s.loading);
  const failed  = sources.some(s => s.error);

  useEffect(() => {
    let alive = true;
    setPhoto(null);
    cityPhoto(trip.destination).then(src => { if (alive) setPhoto(src); });
    return () => { alive = false; };
  }, [trip.destination]);

  // Viagens criadas antes das coordenadas existirem: descobre pelo nome uma vez e salva
  useEffect(() => {
    if (trip.origin_lat !== null && trip.destination_lat !== null) return;
    let alive = true;
    (async () => {
      try {
        const [o] = trip.origin_lat === null ? await geocode(trip.origin) : [null];
        const [d] = trip.destination_lat === null ? await geocode(trip.destination) : [null];
        if (!alive || (!o && !d)) return;
        await updateTrip(trip.id, {
          ...(o ? { origin_lat: o.lat, origin_lng: o.lng } : {}),
          ...(d ? { destination_lat: d.lat, destination_lng: d.lng } : {}),
        });
      } catch { /* sem coordenadas, o resto da tela funciona */ }
    })();
    return () => { alive = false; };
  }, [trip.id, trip.origin, trip.destination, trip.origin_lat, trip.destination_lat, updateTrip]);

  const ahead = useMemo(() => itinerary.rows
    .filter(i => i.day > today || (i.day === today && (!i.start_time || i.start_time.slice(0, 5) >= clock)))
    .sort((a, b) => a.day.localeCompare(b.day) || (a.start_time ?? "99").localeCompare(b.start_time ?? "99") || a.position - b.position),
  [itinerary.rows, today, clock]);

  const balance = money.balance?.people.find(p => p.userId === me)?.balance ?? 0;
  const voted = new Set(votes.rows.filter(v => v.user_id === me).map(v => v.item_id));
  const toVote = ahead.filter(i => !voted.has(i.id)).length;
  const next = ahead[0];
  const hasItinerary = itinerary.rows.length > 0;
  const over = today > trip.end_date;
  const cover = photo ?? itinerary.rows.find(i => i.image_url)?.image_url ?? null;
  // O mesmo globo da tela sem viagem, agora com a rota da partida até o destino.
  // Viagem antiga ainda sem coordenadas mostra a foto do destino até elas serem salvas.
  const route = trip.origin_lat !== null && trip.origin_lng !== null && trip.destination_lat !== null && trip.destination_lng !== null
    ? { from: { lat: trip.origin_lat, lng: trip.origin_lng }, to: { lat: trip.destination_lat, lng: trip.destination_lng } }
    : null;
  const owing = balance < 0, owed = balance > 0;

  return (
    <main className={styles.home}>
      <header className={`${styles.cover} ${route ? styles.globeCover : ""}`}>
        {route
          ? <Suspense fallback={null}><GlobeRotas route={route} /></Suspense>
          : cover && <img src={cover} alt="" onError={() => setPhoto(null)} />}
        <div className={styles.coverText}>
          <span className={styles.badge}>{countdown(trip, today)}</span>
          <h1>{trip.destination}</h1>
          {route && <p className={styles.route}>{trip.origin} → {trip.destination}</p>}
          <p>{trip.name}{"\u00a0· "}<span className={styles.dates}>{shortDate(trip.start_date)} a {shortDate(trip.end_date)}</span></p>
        </div>
      </header>

      <div className={styles.content}>
        <div className={styles.group}>
          <div className={styles.avatars}>
            {members.slice(0, 4).map(m => <span key={m.user_id} title={memberLabel(m)}><Avatar name={m.name} url={m.avatar_url} /></span>)}
          </div>
          <span className={styles.count}>{members.length === 1 ? "Só você por enquanto" : `${members.length} no grupo`}</span>
          <button type="button" className={styles.invite} onClick={onInvite}><Icon name="plus" size={16} /> Convidar</button>
        </div>

        {loading ? (
          <div className={styles.skeletons} aria-busy="true" aria-label="Carregando a viagem"><i /><i /><i /></div>
        ) : failed ? (
          <div className={styles.failed} role="alert">
            <p>Não foi possível carregar a viagem. Confira a internet.</p>
            <button type="button" onClick={() => sources.forEach(s => s.reload())}>Tentar de novo</button>
          </div>
        ) : (
          <>
            {next && (
              <button type="button" className={styles.card} onClick={onRoteiro}>
                {next.image_url
                  ? <img className={styles.thumb} src={next.image_url} alt="" />
                  : <span className={styles.thumb} aria-hidden="true">{(CATEGORY_INFO[next.category] ?? CATEGORY_INFO.passeio).emoji}</span>}
                <span className={styles.text}><small>Próximo passeio</small><strong>{next.title}</strong><small>{whenLabel(next, today)}</small></span>
                <Icon name="chevron" size={18} />
              </button>
            )}

            {!hasItinerary && !over && (
              <button type="button" className={styles.card} onClick={onMontarRoteiro}>
                <span className={styles.thumb} aria-hidden="true">✨</span>
                <span className={styles.text}><strong>Montar o roteiro com a IA</strong><small>Ela sugere os passeios de cada dia</small></span>
                <Icon name="chevron" size={18} />
              </button>
            )}

            {toVote > 0 && (
              <button type="button" className={`${styles.card} ${styles.vote}`} onClick={onVotar}>
                <span className={styles.thumb} aria-hidden="true"><Icon name="checklist" size={24} /></span>
                <span className={styles.text}><strong>{toVote === 1 ? "1 passeio sem seu voto" : `${toVote} passeios sem seu voto`}</strong><small>Diga ao grupo se você vai</small></span>
                <b>Votar</b>
              </button>
            )}

            <button type="button" className={styles.card} onClick={onGastos}>
              <span className={styles.thumb} data-tone={owing ? "bad" : "good"} aria-hidden="true"><Icon name="wallet" size={24} /></span>
              {!money.balance ? (
                <span className={styles.text}><strong>Gastos do grupo</strong><small>{money.loading ? "Calculando seu saldo..." : "Não consegui calcular seu saldo agora"}</small></span>
              ) : money.balance.total === 0 ? (
                <span className={styles.text}><strong>Nenhum gasto ainda</strong><small>Lance o primeiro e o app divide</small></span>
              ) : owing || owed ? (
                <span className={styles.text}><small>{owing ? "Você deve" : "Você tem a receber"}</small><strong className={styles.money} data-tone={owing ? "bad" : "good"}>{brl(Math.abs(balance))}</strong></span>
              ) : (
                <span className={styles.text}><strong>Contas em dia</strong><small>Você não deve nem tem a receber</small></span>
              )}
              <Icon name="chevron" size={18} />
            </button>
          </>
        )}

        <button type="button" className={styles.cta} onClick={onRoteiro}>Ver roteiro completo</button>
        {photo && !route && <p className={styles.credit}>Foto: Wikimedia Commons</p>}
      </div>
    </main>
  );
}
