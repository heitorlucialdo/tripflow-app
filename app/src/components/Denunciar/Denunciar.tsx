import { useState } from "react";
import { Sheet } from "../Sheet/Sheet";
import styles from "../Sheet/Sheet.module.css";
import { REPORT_REASONS, sendReport, type ReportReason, type ReportTarget } from "../../lib/moderation";

const TITLES: Record<ReportTarget["kind"], string> = {
  photo: "Denunciar foto",
  user: "Denunciar pessoa",
  ai_message: "Denunciar resposta da IA",
};

export function Denunciar({ target, onClose }: { target: ReportTarget; onClose: () => void }) {
  const [reason, setReason]   = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent]       = useState(false);
  const [error, setError]     = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason) return;
    setSending(true); setError(null);
    try {
      await sendReport(target, reason, details);
      setSent(true);
    } catch {
      setError("Não foi possível enviar a denúncia. Confira a internet e tente de novo.");
    } finally {
      setSending(false);
    }
  }

  if (sent) return (
    <Sheet title={TITLES[target.kind]} onClose={onClose}>
      <div className={styles.card}>
        <span className={styles.cardTitle}>Denúncia enviada</span>
        <span className={styles.cardMeta}>
          Obrigado por avisar. A equipe analisa em até 24 horas e remove o que for contra as regras. Quem foi denunciado não fica sabendo que foi você.
        </span>
      </div>
      <button className={styles.primaryBtn} onClick={onClose}>Fechar</button>
    </Sheet>
  );

  return (
    <Sheet title={TITLES[target.kind]} onClose={onClose}>
      <form className={styles.form} onSubmit={submit}>
        <span className={styles.label} id="motivo-denuncia">Qual o problema?</span>
        <ul className={styles.list} role="radiogroup" aria-labelledby="motivo-denuncia">
          {REPORT_REASONS.map(r => (
            <li key={r.id}>
              <button
                type="button"
                role="radio"
                aria-checked={reason === r.id}
                className={`${styles.listItem} ${reason === r.id ? styles.listItemActive : ""}`}
                onClick={() => setReason(r.id)}
              >
                <span className={styles.itemName}>{r.label}</span>
              </button>
            </li>
          ))}
        </ul>

        <label className={styles.label} htmlFor="detalhe-denuncia">Quer contar mais? (opcional)</label>
        <textarea
          id="detalhe-denuncia"
          className={styles.input}
          rows={3}
          maxLength={1000}
          value={details}
          onChange={e => setDetails(e.target.value)}
        />

        {error && <p className={styles.error} role="alert">{error}</p>}
        <button type="submit" className={styles.primaryBtn} disabled={!reason || sending}>
          {sending ? "Enviando..." : "Enviar denúncia"}
        </button>
      </form>
    </Sheet>
  );
}
