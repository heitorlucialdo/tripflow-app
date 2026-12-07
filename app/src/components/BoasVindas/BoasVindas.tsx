import { lazy, Suspense } from "react";
import { Icon } from "../Icon";
import styles from "./BoasVindas.module.css";

// O globo 3D é pesado: só baixa para quem ainda não tem viagem
const GlobeRotas = lazy(() => import("../GlobeRotas/GlobeRotas").then(m => ({ default: m.GlobeRotas })));

interface Props {
  name: string | null;
  onCreate: () => void;
  onFlights: () => void;
}

export function BoasVindas({ name, onCreate, onFlights }: Props) {
  const first = name?.trim().split(" ")[0];

  return (
    <main className={styles.wrap}>
      <p className={styles.hello}>Oi{first ? `, ${first}` : ""}</p>
      <h1 className={styles.title}>Bora viajar, <span>para onde vamos?</span></h1>

      <section className={styles.first}>
        <div className={styles.globe}><Suspense fallback={null}><GlobeRotas /></Suspense></div>
        <div className={styles.firstText}>
          <h2>Sua primeira viagem</h2>
          <p>Escolha destino e datas. A IA monta o roteiro.</p>
          <button type="button" className={styles.primary} onClick={onCreate}>
            <Icon name="plus" size={20} /> Criar minha viagem
          </button>
        </div>
      </section>

      <div className={styles.card}>
        <span className={styles.icon}><Icon name="link" size={22} /></span>
        <span className={styles.text}><strong>Recebeu um convite?</strong><small>Abra o link que mandaram no grupo</small></span>
      </div>

      <button type="button" className={styles.card} onClick={onFlights}>
        <span className={styles.icon}><Icon name="plane" size={22} /></span>
        <span className={styles.text}><strong>Só olhando passagens?</strong><small>Compare preços de voos</small></span>
        <Icon name="chevron" size={18} />
      </button>
    </main>
  );
}
