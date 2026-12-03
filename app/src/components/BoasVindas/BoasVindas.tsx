import { Icon } from "../Icon";
import { GlobeRotas } from "../GlobeRotas/GlobeRotas";
import styles from "./BoasVindas.module.css";

interface Props {
  name: string | null;
  onCreate: () => void;
}

// Primeira tela de quem ainda não tem viagem: nada de demo fingindo ser a viagem da pessoa.
export function BoasVindas({ name, onCreate }: Props) {
  const first = name?.trim().split(" ")[0];

  return (
    <section className={styles.wrap}>
      <span className={styles.badge}>Bem-vindo{first ? `, ${first}` : ""}</span>
      <h1 className={styles.title}>Sua próxima viagem<br />começa aqui</h1>
      <div className={styles.globe}><GlobeRotas bleed={170} /></div>
      <p className={styles.lead}>
        Crie a viagem, chame o grupo pelo WhatsApp e organizem juntos roteiro, gastos e acertos por Pix.
      </p>

      <button className={styles.primary} onClick={onCreate}>
        <Icon name="plus" size={20} />
        Criar minha viagem
      </button>

      <div className={styles.invite}>
        <Icon name="link" size={18} />
        <span>Recebeu um convite? Abra o link que mandaram no grupo para entrar direto na viagem.</span>
      </div>

      <ol className={styles.steps}>
        <li><strong>Crie a viagem</strong><span>destino e datas</span></li>
        <li><strong>Chame o grupo</strong><span>um link no WhatsApp, sem cadastro para quem recebe</span></li>
        <li><strong>Planejem e dividam</strong><span>roteiro com IA, gastos e Pix</span></li>
      </ol>
    </section>
  );
}
