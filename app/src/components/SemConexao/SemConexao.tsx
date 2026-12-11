import { useState } from "react";
import styles from "../../pages/Aceite/Aceite.module.css";

interface Props {
  message: string;
  onRetry: () => Promise<void>;
  onSignOut?: () => void;
}

export function SemConexao({ message, onRetry, onSignOut }: Props) {
  const [busy, setBusy] = useState(false);

  async function retry() {
    setBusy(true);
    await onRetry();
    setBusy(false);
  }

  return (
    <main className={styles.screen}>
      <div className={styles.retry} role="alert">
        <p>{message}</p>
        <button type="button" className={styles.cta} onClick={retry} disabled={busy}>{busy ? "Tentando..." : "Tentar de novo"}</button>
        {onSignOut && <button type="button" className={styles.leave} onClick={onSignOut}>Sair da conta</button>}
      </div>
    </main>
  );
}
