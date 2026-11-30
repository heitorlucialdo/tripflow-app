import { useEffect, useState } from "react";
import { Icon } from "../Icon";
import type { useVoiceInput } from "../../hooks/useVoiceInput";
import { Waveform } from "./Waveform";
import styles from "./Voz.module.css";

interface Props {
  voice: ReturnType<typeof useVoiceInput>;
  confirmLabel?: string;
  showTranscript?: boolean;
}

export function VoicePanel({ voice, confirmLabel = "Enviar", showTranscript = false }: Props) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className={styles.panel}>
      <div className={styles.status}>
        <span className={styles.rec}><i />{voice.transcript ? "Transcrevendo" : "Pode falar"}</span>
        <span className={styles.time}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
      </div>
      {showTranscript && (
        <p className={styles.live} aria-live="polite">{voice.transcript || "O que você falar aparece aqui."}</p>
      )}
      <Waveform analyserRef={voice.analyserRef} transcript={voice.transcript} />
      <div className={styles.actions}>
        <button type="button" className="btn btn-secondary" onClick={voice.cancel}>Cancelar</button>
        <button type="button" className={`btn btn-primary ${styles.grow}`} onClick={voice.stop} disabled={!voice.transcript}>
          <Icon name="up" size={18} /> {confirmLabel}
        </button>
      </div>
    </div>
  );
}
