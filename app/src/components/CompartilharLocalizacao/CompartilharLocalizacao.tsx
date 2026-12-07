import { useState } from "react";
import { parseDay } from "../../lib/trip-context";
import styles from "./CompartilharLocalizacao.module.css";

interface Props {
  tripEnd: string;
  ready: boolean;
  // Autorização separada dos termos, pedida só na primeira vez
  consent: boolean;
  sharing: boolean;
  shareUntil: Date | null;
  othersCount: number;
  error: string | null;
  onAuthorize: () => Promise<boolean>;
  onStart: (until: Date) => void;
  onStop: () => void;
}

const HOUR = 3_600_000;

function endOfToday(): Date {
  const d = new Date();
  d.setHours(23, 59, 0, 0);
  return d;
}

export function CompartilharLocalizacao({ tripEnd, ready, consent, sharing, shareUntil, othersCount, error, onAuthorize, onStart, onStop }: Props) {
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving]     = useState(false);

  // O banco aceita no máximo 24 h por vez; depois da viagem não faz sentido.
  const tripOver = new Date() > new Date(parseDay(tripEnd).getTime() + 24 * HOUR);

  function pick(ms: number | "hoje") {
    const until = ms === "hoje" ? endOfToday() : new Date(Date.now() + ms);
    setChoosing(false);
    onStart(until);
  }

  async function authorize() {
    setSaving(true);
    await onAuthorize();
    setSaving(false);
  }

  const others = othersCount === 0
    ? "Ninguém do grupo está compartilhando agora."
    : `${othersCount} pessoa${othersCount > 1 ? "s" : ""} do grupo no mapa.`;

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <span className={styles.title}>Localização do grupo</span>
        <span className={styles.meta}>{others}</span>
      </div>

      {sharing && shareUntil ? (
        <div className={styles.row}>
          <span className={styles.live} role="status">
            <span className={styles.dot} aria-hidden="true" />
            Compartilhando até {shareUntil.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
          </span>
          <button className={styles.stopBtn} onClick={onStop}>Parar</button>
        </div>
      ) : choosing && !consent ? (
        <div className={styles.consent} role="group" aria-label="Autorização de localização">
          <strong>Mostrar onde você está para o grupo?</strong>
          <ul>
            <li>Só quem está nesta viagem vê, e só enquanto estiver ligado.</li>
            <li>Você escolhe por quanto tempo e pode parar quando quiser.</li>
            <li>Vale para todas as suas viagens. Para retirar, vá em Perfil, aba Conta.</li>
          </ul>
          <div className={styles.choices}>
            <button className={styles.cancel} onClick={() => setChoosing(false)} disabled={saving}>Agora não</button>
            <button className={styles.startBtn} onClick={authorize} disabled={saving}>{saving ? "Salvando..." : "Autorizar"}</button>
          </div>
        </div>
      ) : choosing ? (
        <div className={styles.choices} role="group" aria-label="Por quanto tempo compartilhar">
          <button onClick={() => pick(HOUR)}>1 hora</button>
          <button onClick={() => pick(4 * HOUR)}>4 horas</button>
          <button onClick={() => pick("hoje")}>Até o fim do dia</button>
          <button className={styles.cancel} onClick={() => setChoosing(false)}>Cancelar</button>
        </div>
      ) : (
        <button className={styles.startBtn} onClick={() => setChoosing(true)} disabled={!ready || tripOver}>
          {tripOver ? "A viagem já terminou" : "Compartilhar minha localização"}
        </button>
      )}

      {error && <p className={styles.error} role="alert">{error}</p>}
      <p className={styles.privacy}>
        Só os membros desta viagem veem. A posição sai do seu aparelho criptografada e para de ser compartilhada sozinha no fim do prazo.
      </p>
    </div>
  );
}
