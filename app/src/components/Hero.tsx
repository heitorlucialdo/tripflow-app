import { useState } from "react";
import GlobeHero from "./GlobeHero/GlobeHero";
import { Icon } from "./Icon";
import { distanceKm } from "../lib/places";
import type { GeoResult } from "../lib/places";
import { resolverAeroporto } from "../lib/aeroportos";
import styles from "./TripHero/TripHero.module.css";

function code(city: string): string {
  return resolverAeroporto(city)?.codes[0] ?? city.slice(0, 3).toUpperCase();
}

interface TripRoute {
  origin: GeoResult;
  destination: GeoResult;
}

const TRIP_START = new Date("2026-02-16T00:00:00-03:00");
const TRIP_END   = new Date("2026-02-22T23:59:59-03:00");

function getDaysBadge() {
  const now = Date.now();
  if (now < TRIP_START.getTime()) {
    const days = Math.ceil((TRIP_START.getTime() - now) / 86_400_000);
    return { label: `Faltam ${days} dias`, tone: "soon" };
  }
  if (now <= TRIP_END.getTime()) {
    return { label: "Viagem acontecendo agora", tone: "live" };
  }
  const days = Math.floor((now - TRIP_END.getTime()) / 86_400_000);
  return { label: `Concluída há ${days} dias`, tone: "past" };
}

interface Props {
  route: TripRoute;
  onPlan: () => void;
  onChangeRoute: () => void;
}

export function Hero({ route, onPlan, onChangeRoute }: Props) {
  const { origin, destination } = route;
  // O roteiro demo (data.ts) é do Rio; para outros destinos mostramos o estado de planejamento
  const isDemo = /rio de janeiro/i.test(destination.name);
  const km = Math.round(distanceKm(origin, destination));
  const badge = isDemo ? getDaysBadge() : { label: `Planejando · ${km.toLocaleString("pt-BR")} km`, tone: "soon" };
  const [copied, setCopied] = useState(false);

  function copyLink() {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const share = `https://wa.me/?text=${encodeURIComponent(`Olha o roteiro da nossa viagem para ${destination.name}!\n` + window.location.href)}`;

  return (
    <>
      <section className={styles.stage}>
        <GlobeHero from={origin} to={destination} />
        <div className={styles.overlay}>
          <span className={styles.badge}><i data-tone={badge.tone} />{badge.label}</span>
          <h1 className={styles.brand}>Viagem<br />dos Amigos</h1>
        </div>
      </section>

      <section className={styles.hero}>
        <div className={styles.pass}>
          <div className={styles.routeCard}>
            <button className={styles.place} onClick={onChangeRoute} aria-label={`Trocar origem (${origin.name})`}>
              <small>Origem</small>
              <strong className={styles.code}>{code(origin.name)}</strong>
              <span className={styles.city}>{origin.name} · <b>trocar</b></span>
            </button>
            <div className={styles.flight} aria-hidden>
              <span className={styles.dots} />
              <Icon name="plane" size={18} />
              <small>{km.toLocaleString("pt-BR")} km</small>
            </div>
            <button className={`${styles.place} ${styles.placeEnd}`} onClick={onChangeRoute} aria-label={`Trocar destino (${destination.name})`}>
              <small>Destino</small>
              <strong className={styles.code}>{code(destination.name)}</strong>
              <span className={styles.city}>{destination.name} · <b>trocar</b></span>
            </button>
          </div>
          <div className={styles.perforation} aria-hidden />
          <dl className={styles.stub}>
            {isDemo ? (
              <>
                <div><dt>Ida</dt><dd>16 fev</dd></div>
                <div><dt>Volta</dt><dd>22 fev</dd></div>
                <div><dt>Grupo</dt><dd>4 amigos</dd></div>
              </>
            ) : (
              <div style={{ gridColumn: "1 / -1" }}><dt>Próximo passo</dt><dd>Monte o roteiro</dd></div>
            )}
          </dl>
        </div>

        <div className={styles.actions}>
          <button className={styles.primary} style={{ gridColumn: "1 / -1" }} onClick={onPlan}>
            <Icon name="sparkle" size={16} /> Criar minha viagem
          </button>
          <a className={styles.secondary} href={share} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>
            WhatsApp
          </a>
          <button className={styles.secondary} onClick={copyLink}>
            <Icon name="share" size={16} /> {copied ? "Link copiado" : "Copiar link"}
          </button>
        </div>
      </section>
    </>
  );
}
