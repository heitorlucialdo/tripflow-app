import GlobeHero from "./GlobeHero/GlobeHero";
import { Icon } from "./Icon";
import { distanceKm, type GeoResult } from "../lib/places";
import styles from "./TripHero/TripHero.module.css";

interface TripRoute {
  origin: GeoResult;
  destination: GeoResult;
}

interface Props {
  route: TripRoute;
  onPlan: () => void;
  onChangeRoute: () => void;
}

// Cabeçalho da viagem de exemplo: mesmo visual da viagem real, mas tudo leva a criar a sua
export function Hero({ route, onPlan, onChangeRoute }: Props) {
  const { origin, destination } = route;
  const km = Math.round(distanceKm(origin, destination));

  return (
    <>
      <section className={styles.stage}>
        <GlobeHero from={origin} to={destination} />
        <div className={styles.overlay}>
          <span className={styles.badge}><i />Viagem de exemplo</span>
          <h1 className={styles.brand}>Trip<em>Flow</em></h1>
        </div>
      </section>

      <section className={styles.hero}>
        <div className={styles.routeCard}>
          <button className={styles.place} onClick={onChangeRoute}>
            <small>Partida</small>
            <strong>{origin.name}</strong>
            <span className={styles.swap}>Trocar</span>
          </button>
          <div className={styles.flight} aria-hidden>
            <span className={styles.dots} />
            <Icon name="plane" size={18} />
            <small>{km.toLocaleString("pt-BR")} km</small>
          </div>
          <button className={`${styles.place} ${styles.placeEnd}`} onClick={onChangeRoute}>
            <small>Chegada</small>
            <strong>{destination.name}</strong>
            <span className={styles.swap}>Trocar</span>
          </button>
        </div>

        <p className={styles.note}>Este é um roteiro de exemplo. Crie o seu e a IA monta os passeios para o seu grupo.</p>

        <button className="btn btn-primary btn-lg btn-block" onClick={onPlan}>
          <Icon name="sparkle" size={18} /> Criar minha viagem
        </button>
      </section>
    </>
  );
}
